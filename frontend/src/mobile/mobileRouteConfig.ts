/**
 * 목적: 모바일 화면(/kiwi8/m/*)의 라우트 정의.
 *       MobileApp이 이 목록으로 라우트를 만들고, MobileHeader(제목)·MobileBottomNav(하단 탭)가 여기서 읽는다.
 * 사용법: 모바일 페이지를 추가할 때 MOBILE_ROUTES에 한 줄 추가한다.
 *   { path: 'ipo', title: '공모주', Component: MIpoPage }
 * 필드:
 *   - path: /m 기준 상대 경로. '' 이면 /m 자체(홈)
 *   - title: 상단 헤더 제목
 *   - Component: 화면 컴포넌트
 *   - navTab: 하단 탭에 노출할 때만 지정. 하단 탭 화면은 헤더에 뒤로가기 버튼이 없다
 * 주의: 'stocks/:stkCd' 처럼 동적 경로는 같은 접두어의 고정 경로보다 뒤에 둔다 (findMobileRoute가 순서대로 찾음)
 */
import type { ComponentType } from 'react'
import { matchPath } from 'react-router-dom'
import { House, LineChart, ArrowLeftRight, Menu, type LucideIcon } from 'lucide-react'
import MobileHomePage from '@/mobile/pages/MobileHomePage'
import MobileAccountPage from '@/mobile/pages/MobileAccountPage'
import MobileStocksPage from '@/mobile/pages/MobileStocksPage'
import MobileStockDetailPage from '@/mobile/pages/MobileStockDetailPage'
import MobileOrderPage from '@/mobile/pages/MobileOrderPage'
import MobileMorePage from '@/mobile/pages/MobileMorePage'

/** react-router basename. 설치 앱(manifest start_url)도 여기서 시작한다 */
export const MOBILE_BASENAME = `${import.meta.env.BASE_URL}m`

/** 현재 브라우저 경로가 모바일 화면인지 (/kiwi8/m 또는 /kiwi8/m/...) */
export function isMobilePath(pathname: string = window.location.pathname): boolean {
  return pathname === MOBILE_BASENAME || pathname.startsWith(`${MOBILE_BASENAME}/`)
}

export interface MobileRoute {
  path: string
  title: string
  Component: ComponentType
  navTab?: { label: string; icon: LucideIcon }
}

export const MOBILE_ROUTES: MobileRoute[] = [
  { path: '', title: 'KIWI8', Component: MobileHomePage, navTab: { label: '홈', icon: House } },
  { path: 'account/:broker', title: '계좌 잔고', Component: MobileAccountPage },
  { path: 'stocks', title: '종목', Component: MobileStocksPage, navTab: { label: '종목', icon: LineChart } },
  { path: 'stocks/:stkCd', title: '종목 상세', Component: MobileStockDetailPage },
  { path: 'order', title: '주문', Component: MobileOrderPage, navTab: { label: '주문', icon: ArrowLeftRight } },
  { path: 'more', title: '더보기', Component: MobileMorePage, navTab: { label: '더보기', icon: Menu } },
]

/** basename 기준 pathname('/stocks/005930')에 맞는 라우트 */
export function findMobileRoute(pathname: string): MobileRoute | undefined {
  return MOBILE_ROUTES.find((r) => matchPath({ path: `/${r.path}`, end: true }, pathname))
}
