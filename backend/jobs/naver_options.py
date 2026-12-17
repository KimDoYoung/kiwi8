# backend/jobs/naver_options.py
"""
네이버 종목토론방 일별 의견 집계 Job

매일 새벽 2시에 my_stock 테이블의 모든 종목(보유+관심)에 대해
전날 게시물을 수집, 제목+본문을 하나의 텍스트로 합쳐 stk_options에 저장.
종목+날짜 기준 UPSERT이므로 재실행해도 중복 없음.

2026-12 네이버증권 개편으로 finance.naver.com/item/board.naver 가
stock.naver.com(CSR)으로 redirect 되어 HTML 테이블 스크래핑 불가.
→ m.stock.naver.com/front-api/discussion/list 를 offset 페이징으로 호출.
  목록 응답에 본문(contentSwReplaced)이 포함되므로 상세 API 호출 불필요.
"""
from __future__ import annotations

import asyncio
import random
import re
import sqlite3
import time
from datetime import datetime, timedelta

import requests

from backend.core.config import config
from backend.core.logger import get_logger
from backend.domains.kscheduler.k_scheduler import job_registry

logger = get_logger(__name__)

_DISCUSS_LIST_API = "https://m.stock.naver.com/front-api/discussion/list"
_HEADERS = {
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
        'AppleWebKit/537.36 (KHTML, like Gecko) '
        'Chrome/130.0.0.0 Safari/537.36'
    ),
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
    'Referer': 'https://m.stock.naver.com/',
}


# ==============================================================
# 헬퍼
# ==============================================================

def _make_session() -> requests.Session:
    s = requests.Session()
    s.headers.update(_HEADERS)
    return s


def _get_yesterday() -> tuple[str, str]:
    """(YYYY-MM-DD, YYYYMMDD) 형식의 어제 날짜를 반환"""
    yest = datetime.now() - timedelta(days=1)
    return yest.strftime('%Y-%m-%d'), yest.strftime('%Y%m%d')


_BR_RE = re.compile(r'<br\s*/?>', re.IGNORECASE)
_TAG_RE = re.compile(r'<[^>]+>')


def _clean_body(text: str) -> str:
    """본문의 <br> → 줄바꿈, 나머지 태그 제거"""
    text = _TAG_RE.sub('', _BR_RE.sub('\n', text))
    return '\n'.join(line.strip() for line in text.splitlines() if line.strip())


def _get_stock_codes() -> list[str]:
    """my_stock에서 보유 또는 관심 종목 코드 목록 반환"""
    with sqlite3.connect(config.DB_PATH) as conn:
        cur = conn.execute(
            "SELECT stk_cd FROM my_stock WHERE is_hold = 1 OR is_watch = 1"
        )
        return [row[0] for row in cur.fetchall()]


# ==============================================================
# 수집
# ==============================================================

def _fetch_posts(
    stk_cd: str, target_date: str, max_posts: int = 40, max_pages: int = 30, page_size: int = 100
) -> list[dict]:
    """
    target_date('YYYY-MM-DD') 날짜의 게시물만 수집 (최신순 목록을 offset으로 페이징).
    반환: [{'id': ..., 'title': ..., 'body': ...}, ...]
    """
    session = _make_session()
    posts: list[dict] = []
    offset: str | None = None

    for page_no in range(1, max_pages + 1):
        params = {
            'discussionType': 'domesticStock',
            'itemCode': stk_cd,
            'pageSize': page_size,
        }
        if offset:
            params['offset'] = offset
        try:
            time.sleep(0.5)
            resp = session.get(_DISCUSS_LIST_API, params=params, timeout=10)
            resp.raise_for_status()
            data = resp.json()
        except (requests.RequestException, ValueError) as e:
            logger.warning(f"[naver_options] {stk_cd} 페이지 {page_no} 요청 실패: {e}")
            break

        if not data.get('isSuccess'):
            logger.warning(f"[naver_options] {stk_cd} API 실패: {data.get('message')}")
            break

        result = data.get('result') or {}
        items = result.get('posts') or []
        if not items:
            break

        done = False
        for item in items:
            date_part = (item.get('writtenAt') or '')[:10]
            if date_part < target_date:
                done = True
                break
            if date_part != target_date or not item.get('isCleanbotPassed', True):
                continue
            title = (item.get('title') or '').strip()
            if not title:
                continue
            posts.append({
                'id': item.get('id'),
                'title': title,
                'body': _clean_body(item.get('contentSwReplaced') or ''),
            })
            if len(posts) >= max_posts:
                done = True
                break

        next_offset = result.get('lastOffset')
        if done or not next_offset or next_offset == offset:
            break
        offset = next_offset

    logger.info(f"[naver_options] {stk_cd} {target_date} 게시물 {len(posts)}건 수집")
    return posts


# ==============================================================
# DB 저장
# ==============================================================

_UPSERT_SQL = """
INSERT INTO stk_options (stk_cd, date, options)
VALUES (?, ?, ?)
ON CONFLICT(stk_cd, date) DO UPDATE SET
    options = excluded.options
"""


def _save_options(stk_cd: str, date_ymd: str, options_text: str) -> None:
    with sqlite3.connect(config.DB_PATH) as conn:
        conn.execute(_UPSERT_SQL, (stk_cd, date_ymd, options_text))
        conn.commit()


# ==============================================================
# 메인 수집 함수 (동기)
# ==============================================================

def collect_naver_options() -> int:
    """
    my_stock의 모든 종목에 대해 어제 네이버 종목토론방 게시물을 수집·집계.

    Returns:
        stk_options에 저장된 종목 수
    """
    logger.info("[naver_options] 수집 시작")
    yest_date, yest_ymd = _get_yesterday()
    stk_codes = _get_stock_codes()

    if not stk_codes:
        logger.warning("[naver_options] my_stock에 대상 종목 없음 — 종료")
        return 0

    logger.info(f"[naver_options] 대상 종목 {len(stk_codes)}개, 날짜: {yest_date}")

    saved_count = 0

    for stk_cd in stk_codes:
        posts = _fetch_posts(stk_cd, yest_date)
        if not posts:
            logger.info(f"[naver_options] {stk_cd}: 어제 게시물 없음 — 스킵")
            continue

        parts: list[str] = []
        for idx, post in enumerate(posts, 1):
            body = post['body']
            if body:
                parts.append(f"[{idx}] {post['title']}\n{body}")
            else:
                parts.append(f"[{idx}] {post['title']}")

        options_text = '\n\n'.join(parts)
        try:
            _save_options(stk_cd, yest_ymd, options_text)
            logger.info(f"[naver_options] {stk_cd} 저장 완료 ({len(posts)}건)")
            saved_count += 1
        except Exception as e:
            logger.error(f"[naver_options] {stk_cd} DB 저장 실패: {e}")

        wait = random.uniform(2, 5)
        logger.debug(f"[naver_options] 다음 종목까지 {wait:.1f}초 대기")
        time.sleep(wait)

    logger.info(f"[naver_options] 완료 — {saved_count}/{len(stk_codes)} 종목 저장")
    return saved_count


# ==============================================================
# Scheduler Job 등록
# ==============================================================

@job_registry.register("scrap_naver_options")
async def scrap_naver_options_job(_payload: dict):
    """
    매일 02:00 네이버 종목토론방 수집 → stk_options 저장.

    수집 대상(my_stock)은 sync_my_stock job(01:30)이 미리 동기화해둔다.
    requests/time.sleep 동기 코드이므로 run_in_executor로 감싸
    FastAPI 이벤트 루프 블로킹을 방지한다.
    """
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, collect_naver_options)
