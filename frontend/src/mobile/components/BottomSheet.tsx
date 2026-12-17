/**
 * BottomSheet
 *
 * 목적: 모바일 화면 아래에서 올라오는 시트. 확인(주문·로그아웃), 선택 목록 등에 쓴다.
 *       Radix Dialog 위에 만들어 포커스 가두기, 바깥 탭/Esc로 닫기가 그대로 동작한다.
 * 사용법:
 *   <BottomSheet open={open} onClose={() => setOpen(false)} title="주문 확인"
 *     footer={<button onClick={submit}>확인</button>}>
 *     본문
 *   </BottomSheet>
 * props:
 *   - open: boolean - 열림 여부
 *   - onClose: () => void - 닫기 콜백
 *   - title?: ReactNode - 상단 제목 (없으면 화면읽기 전용 제목만)
 *   - footer?: ReactNode - 하단 고정 영역(버튼 등). 본문만 스크롤된다
 *   - children: ReactNode - 본문
 */
import type { ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
  title?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

export default function BottomSheet({ open, onClose, title, footer, children }: Props) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] flex flex-col rounded-t-2xl bg-white shadow-xl outline-none pb-[env(safe-area-inset-bottom)] data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom duration-200"
        >
          <div className="mx-auto mt-2 mb-1 h-1.5 w-10 rounded-full bg-gray-300" />
          <DialogPrimitive.Title className={cn('px-5 pt-1 pb-2 text-base font-bold text-gray-800 truncate', !title && 'sr-only')}>
            {title ?? 'sheet'}
          </DialogPrimitive.Title>
          <div className="flex-1 overflow-y-auto pb-2">{children}</div>
          {footer && <div className="border-t border-gray-100 px-4 py-3">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
