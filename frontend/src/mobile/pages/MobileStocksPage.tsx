/**
 * MobileStocksPage (/m/stocks)
 *
 * 목적: 종목 검색 + 내 종목(보유/관심) 목록. 종목을 누르면 상세(/m/stocks/:stkCd)로 이동한다.
 *       - 검색: 2글자 이상 입력하면 300ms 뒤 자동 검색 (6자리 숫자면 바로 상세로 이동 가능)
 *       - 목록: 현재가와 기준가 대비 등락률
 * 데이터: GET /api/v1/mystock/, GET /api/v1/mystock/current-prices, POST /api/v1/stock/find
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Search, X } from 'lucide-react'
import { cn, fmt, signedFmt, signColorClass } from '@/lib/utils'
import { getMyStocks, getCurrentPrices, type MyStock } from '@/services/myStockService'
import { findStock } from '@/services/stockService'
import Loading from '@/shared/components/Loading'
import LoadingFail from '@/shared/components/LoadingFail'

const TABS = [
  { key: 'hold', label: '보유' },
  { key: 'watch', label: '관심' },
] as const
type TabKey = (typeof TABS)[number]['key']

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function SearchResults({ keyword }: { keyword: string }) {
  const { data, isFetching, isError } = useQuery({
    queryKey: ['mobile-stock-find', keyword],
    queryFn: () => findStock(keyword),
    enabled: keyword.length >= 2,
    staleTime: 60_000,
  })

  if (keyword.length < 2) return <div className="p-6 text-center text-sm text-gray-400">2글자 이상 입력하세요.</div>
  if (isFetching && !data) return <Loading message="검색 중..." />
  if (isError) return <LoadingFail message="검색에 실패했습니다." />
  if (!data?.length) return <div className="p-6 text-center text-sm text-gray-400">검색 결과가 없습니다.</div>

  return (
    <ul className="mx-4 mt-2 rounded-xl bg-white shadow-sm divide-y divide-gray-100">
      {data.map((s) => (
        <li key={s.stk_cd}>
          <Link to={`/stocks/${s.stk_cd}`} className="flex items-center gap-2 px-4 py-3 active:bg-gray-50">
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-gray-900 truncate">{s.stk_nm}</div>
              <div className="text-xs text-gray-400">
                {s.stk_cd} · {s.market_name} · {s.up_name}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function MyStockRow({ s, price }: { s: MyStock; price?: number }) {
  // 기준가가 있으면 기준가 대비 등락률을 보여준다
  const rate = price && s.base_price ? ((price - s.base_price) / s.base_price) * 100 : null
  return (
    <Link to={`/stocks/${s.stk_cd}`} className="flex items-center gap-2 px-4 py-3 active:bg-gray-50">
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-gray-900 truncate">{s.stk_nm}</div>
        <div className="text-xs text-gray-400 truncate">{s.stk_cd}{s.sector ? ` · ${s.sector.split('/')[0]}` : ''}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="font-bold tabular-nums">{price ? fmt(price) : '-'}</div>
        {rate !== null && (
          <div className={cn('text-xs tabular-nums', signColorClass(rate))}>기준 {signedFmt(rate, 2)}%</div>
        )}
      </div>
      <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
    </Link>
  )
}

export default function MobileStocksPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<TabKey>('hold')
  const [input, setInput] = useState('')
  const keyword = useDebounced(input.trim(), 300)

  const { data: stocks, isLoading, isError } = useQuery({
    queryKey: ['mystock', 'mobile'],
    queryFn: () => getMyStocks(),
    staleTime: 60_000,
  })
  const { data: prices } = useQuery({
    queryKey: ['mystock', 'current-prices'],
    queryFn: getCurrentPrices,
    refetchInterval: 60_000,
  })

  const list = useMemo(
    () => (stocks ?? []).filter((s) => (tab === 'hold' ? s.is_hold : s.is_watch)),
    [stocks, tab],
  )

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const k = input.trim()
    if (/^\d{6}$/.test(k)) navigate(`/stocks/${k}`)
  }

  return (
    <div className="pb-4">
      <form onSubmit={onSubmit} className="sticky top-0 z-10 bg-gray-50 px-4 pt-3 pb-2">
        <div className="flex items-center gap-2 rounded-xl bg-white px-3 h-11 shadow-sm border border-gray-200">
          <Search className="w-4 h-4 text-gray-400 shrink-0" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="종목명 또는 6자리 코드"
            enterKeyHint="search"
            className="flex-1 min-w-0 bg-transparent text-[15px] outline-none"
          />
          {input && (
            <button type="button" onClick={() => setInput('')} aria-label="지우기" className="p-1 -m-1 text-gray-400">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>

      {input.trim() ? (
        <SearchResults keyword={keyword} />
      ) : (
        <>
          <div className="flex gap-1 px-4 pb-2">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-sm',
                  tab === t.key ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 border border-gray-200',
                )}
              >
                {t.label} {stocks ? stocks.filter((s) => (t.key === 'hold' ? s.is_hold : s.is_watch)).length : ''}
              </button>
            ))}
          </div>
          {isLoading ? (
            <Loading message="종목을 불러오는 중..." />
          ) : isError ? (
            <LoadingFail message="종목을 불러오는데 실패했습니다." />
          ) : list.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-400">종목이 없습니다.</div>
          ) : (
            <ul className="mx-4 rounded-xl bg-white shadow-sm divide-y divide-gray-100">
              {list.map((s) => (
                <li key={s.stk_cd}>
                  <MyStockRow s={s} price={prices?.[s.stk_cd]} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
