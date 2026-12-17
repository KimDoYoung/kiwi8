/**
 * MobileBottomNav
 *
 * 목적: 모바일 하단 탭바. mobileRouteConfig에서 navTab이 지정된 라우트만 순서대로 보여주고 현재 탭을 강조한다.
 *       하위 화면(예: /stocks/005930)에서는 상위 탭(종목)을 강조한다.
 * 사용법: MobileLayout 안에서 <MobileBottomNav />
 * props: 없음
 */
import { NavLink } from 'react-router-dom'
import { MOBILE_ROUTES } from '@/mobile/mobileRouteConfig'
import { cn } from '@/lib/utils'

export default function MobileBottomNav() {
  const tabs = MOBILE_ROUTES.filter((r) => r.navTab)

  return (
    <nav className="shrink-0 bg-white border-t border-gray-200 pb-[env(safe-area-inset-bottom)]">
      <ul className="flex">
        {tabs.map((r) => {
          const { label, icon: Icon } = r.navTab!
          return (
            <li key={r.path} className="flex-1">
              <NavLink
                to={`/${r.path}`}
                // 홈('/')은 모든 경로의 접두어이므로 정확히 일치할 때만 활성
                end={r.path === ''}
                className={({ isActive }) =>
                  cn(
                    'w-full h-14 flex flex-col items-center justify-center gap-0.5 text-[11px]',
                    isActive ? 'text-green-600 font-semibold' : 'text-gray-500',
                  )
                }
              >
                <Icon className="w-5 h-5" />
                {label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
