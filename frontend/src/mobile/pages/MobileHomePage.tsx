/**
 * MobileHomePage (/m)
 *
 * 목적: 모바일 첫 화면. 지수(KOSPI/KOSDAQ/KOSPI200), 3개 계좌 합산 자산·손익, 증권사별 카드.
 *       증권사 카드를 누르면 해당 계좌 잔고(/m/account/:broker)로 이동한다.
 * 데이터: GET /api/v1/market/jisu, GET /api/v1/market/status, GET /api/v1/stkcompany/summary
 *         (데스크톱 AccountSummaryPage와 같은 queryKey 'accountSummary'를 써서 캐시를 공유)
 */
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, RefreshCw } from 'lucide-react'
import api from '@/lib/api'
import { cn, fmt, toNum, signedFmt, signColorClass } from '@/lib/utils'
import { getMarketJisu, getMarketStatus } from '@/services/stockService'
import { BROKERS } from '@/lib/brokers'
import Loading from '@/shared/components/Loading'
import LoadingFail from '@/shared/components/LoadingFail'

interface AccountData {
  id: string
  증권사명: string
  계좌번호: string
  총자산: number
  매입금액: number
  평가손익: number
  수익률: string
  주문가능금액: number
  보유종목수: number
}

interface AccountSummaryResponse {
  summary: {
    전체자산: number
    전체매입금액: number
    전체평가손익: number
    전체수익률: string
    계좌개수: number
  }
  accounts: Record<string, AccountData>
}

function JisuStrip() {
  const { data } = useQuery({
    queryKey: ['marketJisu'],
    queryFn: getMarketJisu,
    refetchInterval: 60_000,
  })
  const { data: status } = useQuery({
    queryKey: ['marketStatus'],
    queryFn: getMarketStatus,
    refetchInterval: 60_000,
  })

  const items = data
    ? [
        { name: 'KOSPI', value: data.kospi, diff: data.kospi_diff, rate: data.kospi_rate },
        { name: 'KOSDAQ', value: data.kosdaq, diff: data.kosdaq_diff, rate: data.kosdaq_rate },
        { name: 'KOSPI200', value: data.kospi200, diff: data.kospi200_diff, rate: data.kospi200_rate },
      ]
    : []

  return (
    <section className="mx-4 mt-3">
      <div className="mb-1.5 flex items-center justify-between text-xs text-gray-500">
        <span>시장 지수</span>
        <span className={cn('rounded-full px-2 py-0.5 font-semibold', status?.is_open ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500')}>
          {status?.is_open ? `장중 ${status.trade_market ?? ''}` : '장마감'}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {items.map((j) => (
          <div key={j.name} className="rounded-xl bg-white p-2.5 shadow-sm">
            <div className="text-[11px] text-gray-500">{j.name}</div>
            <div className={cn('text-[15px] font-bold tabular-nums', signColorClass(j.diff))}>{fmt(j.value)}</div>
            <div className={cn('text-[11px] tabular-nums', signColorClass(j.diff))}>
              {signedFmt(j.diff)} ({signedFmt(j.rate, 2)}%)
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function MobileHomePage() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<AccountSummaryResponse>({
    queryKey: ['accountSummary'],
    queryFn: async () => (await api.get('/api/v1/stkcompany/summary')).data,
  })

  return (
    <div className="pb-4">
      <JisuStrip />

      {isLoading ? (
        <Loading message="계좌 정보를 불러오는 중..." />
      ) : isError || !data?.summary ? (
        <LoadingFail message="계좌 정보를 불러오는데 실패했습니다." />
      ) : (
        <>
          {/* 합산 */}
          <section className="mx-4 mt-4 rounded-2xl bg-gradient-to-br from-green-600 to-emerald-500 p-5 text-white shadow">
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>총 자산 ({data.summary.계좌개수}개 계좌)</span>
              <button type="button" onClick={() => refetch()} aria-label="새로고침" className="p-1 -m-1">
                <RefreshCw className={cn('w-4 h-4', isFetching && 'animate-spin')} />
              </button>
            </div>
            <div className="mt-1 text-[28px] font-extrabold tabular-nums tracking-tight">
              {fmt(data.summary.전체자산)}
              <span className="ml-1 text-base font-semibold">원</span>
            </div>
            <div className="mt-2 flex gap-4 text-sm">
              <div>
                <div className="text-white/70 text-xs">평가손익</div>
                <div className="font-bold tabular-nums">{signedFmt(data.summary.전체평가손익)}원</div>
              </div>
              <div>
                <div className="text-white/70 text-xs">수익률</div>
                <div className="font-bold tabular-nums">{data.summary.전체수익률}</div>
              </div>
              <div>
                <div className="text-white/70 text-xs">매입금액</div>
                <div className="font-bold tabular-nums">{fmt(data.summary.전체매입금액)}</div>
              </div>
            </div>
          </section>

          {/* 증권사별 (한투 → LS → 키움) */}
          <section className="mx-4 mt-4 space-y-2.5">
            {BROKERS.map((b) => {
              const acc = data.accounts[b.id]
              if (!acc) return null
              return (
                <Link
                  key={b.id}
                  to={`/account/${b.id}`}
                  className="flex items-center rounded-xl bg-white p-4 shadow-sm active:bg-gray-50"
                  style={{ borderLeft: `4px solid ${b.color}` }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-bold" style={{ color: b.color }}>{b.name}</span>
                      <span className="text-[11px] text-gray-400 truncate">{acc.계좌번호}</span>
                    </div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-gray-900">{fmt(acc.총자산)}원</div>
                    <div className="mt-0.5 flex gap-3 text-xs text-gray-500">
                      <span className={cn('font-semibold', signColorClass(acc.평가손익))}>
                        {signedFmt(acc.평가손익)} ({acc.수익률})
                      </span>
                      <span>{acc.보유종목수}종목</span>
                      <span>주문가능 {fmt(toNum(acc.주문가능금액))}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 shrink-0" />
                </Link>
              )
            })}
          </section>
        </>
      )}
    </div>
  )
}
