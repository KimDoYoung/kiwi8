/**
 * MobileApp
 *
 * 목적: 모바일 화면(/kiwi8/m/*)의 진입점. 데스크톱(MainLayout, 탭 워크스페이스)과 완전히 분리된 라우터를 쓴다.
 *       로그인 여부 판단·세션 만료 모달은 App.tsx가 데스크톱과 똑같이 처리하므로 여기서는 라우팅만 한다.
 * 사용법: App.tsx 에서 isMobilePath() 일 때 <MobileApp /> 렌더링
 * props: 없음
 */
import { useMemo } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import MobileLayout from '@/mobile/MobileLayout'
import { MOBILE_BASENAME, MOBILE_ROUTES } from '@/mobile/mobileRouteConfig'

export default function MobileApp() {
  const router = useMemo(
    () =>
      createBrowserRouter(
        [
          {
            path: '/',
            element: <MobileLayout />,
            children: [
              ...MOBILE_ROUTES.map(({ path, Component }) =>
                path === '' ? { index: true, element: <Component /> } : { path, element: <Component /> },
              ),
              // 없는 모바일 경로는 홈으로
              { path: '*', element: <Navigate to="/" replace /> },
            ],
          },
        ],
        { basename: MOBILE_BASENAME },
      ),
    [],
  )

  return <RouterProvider router={router} />
}
