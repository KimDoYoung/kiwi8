/**
 * MobileAccountPage (/m/account/:broker)
 *
 * 목적: 한 증권사 계좌의 보유종목을 카드 목록으로 보여준다. 정렬(평가금액/수익률/이름) 선택 가능.
 *       종목을 누르면 종목 상세(/m/stocks/:stkCd)로 이동한다.
 * 데이터: GET /api/v1/stkcompany/total/account/list (3사 통합·정규화된 목록을 '브로커'로 필터)
 *         (데스크톱 TotalBalancePage는 응답 원본을 캐시하므로 queryKey를 따로 쓴다)
 */
import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { fetchTotalHoldings } from '@/services/accountService'
import { cn, fmt, signedFmt, signColorClass } from '@/lib/utils'
import { findBroker } from '@/lib/brokers'
import Loading from '@/shared/components/Loading'
import LoadingFail from '@/shared/components/LoadingFail'

const SORTS = [
  { key: 'eval', label: '평가금액' },
  { key: 'rate', label: '수익률' },
  { key: 'name', label: '이름' },
] as const
type SortKey = (typeof SORTS)[number]['key']

export default function MobileAccountPage() {
  const { broker: brokerParam } = useParams()
  const broker = findBroker(brokerParam)
  const [sort, setSort] = useState<SortKey>('eval')

  const { data, isLoading, isError } = useQuery({
    queryKey: ['stkcompany', 'total', 'account', 'mobile'],
    queryFn: fetchTotalHoldings,
    staleTime: 1000 * 30,
  })

  const items = useMemo(() => {
    if (!data || !broker) return []
    const list = data.filter((s) => s.브로커?.toLowerCase() === broker.id)
    return [...list].sort((a, b) =>
      sort === 'eval' ? b.평가금액 - a.평가금액
        : sort === 'rate' ? b.손익율 - a.손익율
        : a.종목명.localeCompare(b.종목명, 'ko'),
    )
  }, [data, broker, sort])

  if (!broker) return <Navigate to="/" replace />
  if (isLoading) return <Loading message="잔고를 불러오는 중..." />
  if (isError || !data) return <LoadingFail message="잔고를 불러오는데 실패했습니다." />

  const totalEval = items.reduce((s, i) => s + i.평가금액, 0)
  const totalPl = items.reduce((s, i) => s + i.손익금액, 0)
  const totalBuy = items.reduce((s, i) => s + i.매입금액, 0)
  const totalRate = totalBuy ? (totalPl / totalBuy) * 100 : 0

  return (
    <div className="pb-4">
      <section className="bg-white px-4 py-4 border-b border-gray-200" style={{ borderTop: `3px solid ${broker.color}` }}>
        <div className="font-bold" style={{ color: broker.color }}>{broker.name}</div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums">{fmt(totalEval)}원</div>
        <div className={cn('text-sm font-semibold tabular-nums', signColorClass(totalPl))}>
          {signedFmt(totalPl)}원 ({signedFmt(totalRate, 2)}%)
        </div>
      </section>

      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <span className="text-xs text-gray-500">보유 {items.length}종목</span>
        <div className="flex gap-1">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSort(s.key)}
              className={cn(
                'rounded-full px-2.5 py-1 text-xs',
                sort === s.key ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 border border-gray-200',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-400">보유 종목이 없습니다.</div>
      ) : (
        <ul className="mx-4 space-y-2">
          {items.map((s) => (
            <li key={`${s.브로커}-${s.종목코드}`}>
              <Link
                to={`/stocks/${s.종목코드}`}
                className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-sm active:bg-gray-50"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-gray-900 truncate">{s.종목명}</span>
                    <span className="text-[15px] font-bold tabular-nums">{fmt(s.평가금액)}</span>
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-gray-500 tabular-nums">
                      {fmt(s.수량)}주 · 평단 {fmt(s.평단가)} · 현재 <span className={signColorClass(s.전일대비)}>{fmt(s.현재가)}</span>
                    </span>
                    <span className={cn('font-semibold tabular-nums whitespace-nowrap', signColorClass(s.손익금액))}>
                      {signedFmt(s.손익율, 2)}%
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
