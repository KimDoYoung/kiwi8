/**
 * MobileLayout
 *
 * 목적: 모바일 화면 전체 틀. 상단 MobileHeader + 스크롤 본문(<Outlet/>) + 하단 MobileBottomNav.
 *       - 새 화면은 맨 위에서 시작하고, 뒤로가기로 돌아오면 보던 스크롤 위치로 되돌린다
 *       - 알림 메시지(MessageBox)는 하단 탭을 가리지 않도록 화면 위쪽에 띄운다
 * 사용법: MobileApp 라우터의 최상위 element
 * props: 없음
 */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import MobileHeader from '@/mobile/MobileHeader'
import MobileBottomNav from '@/mobile/MobileBottomNav'
import MessageBox from '@/shared/components/MessageBox'
import OrderToastListener from '@/shared/components/OrderToastListener'
import { useMessageStore } from '@/store/messageStore'

function useScrollRestore() {
  const { key, pathname } = useLocation()
  const navigationType = useNavigationType()
  const scrollRef = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, number>())
  const prevPathname = useRef(pathname)

  useLayoutEffect(() => {
    if (prevPathname.current === pathname) return
    prevPathname.current = pathname
    if (scrollRef.current) {
      scrollRef.current.scrollTop = navigationType === 'POP' ? positions.current.get(key) ?? 0 : 0
    }
  }, [key, pathname, navigationType])

  const onScroll = () => {
    positions.current.set(key, scrollRef.current?.scrollTop ?? 0)
  }
  return { scrollRef, onScroll }
}

export default function MobileLayout() {
  const { scrollRef, onScroll } = useScrollRestore()

  useEffect(() => {
    useMessageStore.getState().setPosition('top-center')
  }, [])

  return (
    <div className="flex flex-col h-dvh bg-gray-50">
      <MobileHeader />
      <main ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto overscroll-contain">
        <Outlet />
      </main>
      <MobileBottomNav />
      <MessageBox />
      <OrderToastListener />
    </div>
  )
}
