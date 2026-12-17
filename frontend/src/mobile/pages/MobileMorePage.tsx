/**
 * MobileMorePage (/m/more)
 *
 * 목적: 사용자 정보, 데스크톱 화면 이동, 로그아웃.
 *       로그아웃은 잘못 누르기 쉬워 BottomSheet로 한 번 더 확인한다.
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { LogOut, Monitor, UserRound } from 'lucide-react'
import api from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import BottomSheet from '@/mobile/components/BottomSheet'

export default function MobileMorePage() {
  const { username, logout } = useAuthStore()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  // TopBar와 같은 queryKey → 캐시 공유
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => fetch('/kiwi8/health').then((r) => r.json()) as Promise<{ version: string }>,
    staleTime: Infinity,
  })

  const handleLogout = async () => {
    try {
      await api.get('/logout')
    } finally {
      // 다시 로그인하면 현재 URL로 돌아오므로, 로그아웃 전에 홈으로 옮겨 둔다
      navigate('/', { replace: true })
      logout()
    }
  }

  const rowClass = 'w-full min-h-14 flex items-center gap-4 px-5 text-left text-[15px] text-gray-700 active:bg-gray-100'

  return (
    <div className="py-3">
      <div className="mx-4 mb-4 flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm">
        <div className="w-11 h-11 rounded-full bg-green-100 flex items-center justify-center text-green-600">
          <UserRound className="w-6 h-6" />
        </div>
        <div>
          <div className="font-bold text-gray-800">{username || '-'}</div>
          <div className="text-xs text-gray-400">kiwi8 {health?.version ? `v${health.version}` : ''}</div>
        </div>
      </div>

      <div className="mx-4 rounded-xl bg-white shadow-sm overflow-hidden divide-y divide-gray-100">
        <a href={import.meta.env.BASE_URL} className={rowClass}>
          <Monitor className="w-5 h-5 text-gray-500" />
          데스크톱 화면으로
        </a>
        <button type="button" onClick={() => setConfirmOpen(true)} className={`${rowClass} text-red-500`}>
          <LogOut className="w-5 h-5" />
          로그아웃
        </button>
      </div>

      <BottomSheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="로그아웃 하시겠습니까?"
        footer={
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirmOpen(false)} className="flex-1 h-12 rounded-xl bg-gray-100 font-semibold text-gray-700">
              취소
            </button>
            <button type="button" onClick={handleLogout} className="flex-1 h-12 rounded-xl bg-red-500 font-semibold text-white">
              로그아웃
            </button>
          </div>
        }
      >
        <p className="px-5 text-sm text-gray-500">다시 사용하려면 로그인해야 합니다.</p>
      </BottomSheet>
    </div>
  )
}
