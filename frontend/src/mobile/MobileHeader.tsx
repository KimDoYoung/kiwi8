/**
 * MobileHeader
 *
 * 목적: 모바일 상단 헤더. 현재 경로의 제목을 mobileRouteConfig에서 찾아 보여준다.
 *       하단 탭 화면이 아니면 왼쪽에 뒤로가기 버튼을 둔다.
 *       뒤로가기는 앱 안에서 이동한 기록이 있으면 history back, 없으면(딥링크로 바로 들어온 경우) 홈으로 간다.
 * 사용법: MobileLayout 안에서 <MobileHeader />
 * props: 없음
 */
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { findMobileRoute } from '@/mobile/mobileRouteConfig'

export default function MobileHeader() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const route = findMobileRoute(pathname)
  const showBack = !route?.navTab

  const goBack = () => {
    // react-router는 history.state.idx 에 앱 내 이동 순번을 기록한다
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  }

  return (
    <header className="shrink-0 z-40 bg-white border-b border-gray-200 pt-[env(safe-area-inset-top)]">
      <div className="h-12 flex items-center px-2">
        {showBack ? (
          <button
            type="button"
            onClick={goBack}
            className="w-11 h-11 flex items-center justify-center rounded-full text-gray-600 active:bg-gray-100"
            aria-label="뒤로가기"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        ) : (
          <div className="w-3" />
        )}
        <h1 className={`flex-1 truncate text-base font-bold ${route?.path === '' ? 'text-green-600' : 'text-gray-800'}`}>
          {route?.title ?? 'KIWI8'}
        </h1>
      </div>
    </header>
  )
}
