# naver_utils.py
"""
모듈 설명:
    - 네이버증권에서 정보를 가져온다.
    - 2026-12 네이버증권 개편(finance.naver.com → stock.naver.com, Next.js CSR)으로
      HTML 스크래핑이 불가능해져 JSON API 및 wisereport 페이지를 사용한다.
주요 기능:
    - get_jisu_from_naver   : KOSPI/KOSDAQ/KOSPI200 지수 (m.stock.naver.com/api/index)
    - get_summary_from_naver: 기업개요 (navercomp.wisereport.co.kr)
    - get_stock_info        : 종목명/기업개요/시가총액/상장주식수
    - get_name_by_code      : 종목명

작성자: 김도영
버전: 2.0
"""

import requests
from bs4 import BeautifulSoup

_HEADERS = {
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
        'AppleWebKit/537.36 (KHTML, like Gecko) '
        'Chrome/130.0.0.0 Safari/537.36'
    ),
    'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
    'Referer': 'https://stock.naver.com/',
}
_TIMEOUT = 10

_INDEX_API = "https://m.stock.naver.com/api/index/{code}/basic"
_STOCK_BASIC_API = "https://m.stock.naver.com/api/stock/{code}/basic"
_STOCK_INTEGRATION_API = "https://m.stock.naver.com/api/stock/{code}/integration"
_WISEREPORT_URL = "https://navercomp.wisereport.co.kr/v2/company/c1010001.aspx?cmp_cd={code}"

# compareToPreviousPrice.name 값
_FALLING = {"FALLING", "LOWER_LIMIT"}
_RISING = {"RISING", "UPPER_LIMIT"}


def _get_json(url: str) -> dict:
    resp = requests.get(url, headers=_HEADERS, timeout=_TIMEOUT)
    resp.raise_for_status()
    return resp.json()


def _signed(value: str, direction: str) -> str:
    value = value.lstrip('+-')
    if direction in _FALLING:
        return '-' + value
    if direction in _RISING:
        return '+' + value
    return value


def get_name_by_code(code: str):
    '''주식 코드로부터 주식 이름을 가져온다.'''
    try:
        return _get_json(_STOCK_BASIC_API.format(code=code)).get('stockName')
    except Exception as e:
        print(f"Error fetching stock name from Naver: {e}")
        return None


def _fetch_index(code: str):
    """지수, 전일대비, 등락률을 추출 (부호 포함 문자열)"""
    try:
        d = _get_json(_INDEX_API.format(code=code))
    except Exception as e:
        print(f"Error fetching index {code} from Naver: {e}")
        return None
    direction = (d.get('compareToPreviousPrice') or {}).get('name', '')
    return {
        "index": d.get('closePrice', ''),
        "diff": _signed(d.get('compareToPreviousClosePrice', ''), direction),
        "rate": _signed(d.get('fluctuationsRatio', ''), direction),
    }


def get_jisu_from_naver():
    '''네이버에서 지수를 가져온다.'''
    return {
        "KOSPI": _fetch_index("KOSPI"),
        "KOSDAQ": _fetch_index("KOSDAQ"),
        "KOSPI200": _fetch_index("KPI200"),
    }


def _fetch_wisereport(stk_code: str) -> dict:
    """wisereport 기업현황 페이지에서 기업개요, 발행주식수, 시가총액을 추출"""
    result = {'company_summary': '', 'num_of_shares': '', 'market_cap': ''}
    resp = requests.get(_WISEREPORT_URL.format(code=stk_code), headers=_HEADERS, timeout=_TIMEOUT)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, 'html.parser')

    items = [li.get_text(strip=True) for li in soup.select('.cmp_comment li')]
    result['company_summary'] = "\n".join(t for t in items if t)

    for th in soup.select('#cTB11 th'):
        label = th.get_text(strip=True)
        td = th.find_next('td')
        if not td:
            continue
        value = ' '.join(td.get_text(' ', strip=True).split())
        if label.startswith('발행주식수'):
            # "5,846,278,608주 / 77.97%" → "5,846,278,608"
            result['num_of_shares'] = value.split('/')[0].strip().rstrip('주').strip()
        elif label == '시가총액':
            result['market_cap'] = value
    return result


def get_summary_from_naver(stk_code: str):
    '''주식 코드로부터 주식 요약 정보(기업개요)를 가져온다.'''
    try:
        return _fetch_wisereport(stk_code)['company_summary']
    except Exception as e:
        print(f"Error fetching summary from Naver: {e}")
        return ""


def get_stock_info(stk_code: str):
    '''주식 코드로부터 주식 정보를 가져온다.

    market_cap_rank 는 개편 후 제공처가 없어 항상 "" 이다.
    '''
    stock_info = {
        'stk_code': stk_code,
        'stk_name': None,
        'company_summary': "",
        'market_cap': "",
        'market_cap_rank': "",
        'num_of_shares': "",
    }
    try:
        integ = _get_json(_STOCK_INTEGRATION_API.format(code=stk_code))
        stock_info['stk_name'] = integ.get('stockName')
        for info in integ.get('totalInfos', []):
            if info.get('code') == 'marketValue':
                stock_info['market_cap'] = info.get('value', '')
    except Exception as e:
        print(f"Error fetching stock info from Naver: {e}")

    try:
        wr = _fetch_wisereport(stk_code)
        stock_info['company_summary'] = wr['company_summary']
        stock_info['num_of_shares'] = wr['num_of_shares']
        if not stock_info['market_cap']:
            stock_info['market_cap'] = wr['market_cap']
    except Exception as e:
        print(f"Error fetching wisereport info: {e}")

    return stock_info
