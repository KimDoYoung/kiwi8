/**
 * MobileStockDetailPage (/m/stocks/:stkCd)
 *
 * 목적: 종목 시세·주요 지표·기업개요와 내 보유 현황(증권사별)을 보여주고, 매수/매도 주문 화면으로 연결한다.
 * 데이터: GET /api/v1/stock/info/:stkCd (키움 ka10001+ka10100 + 네이버 기업개요)
 *         GET /api/v1/stkcompany/total/account/list (보유 현황, 계좌 잔고 화면과 캐시 공유)
 */
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { cn, fmt, toNum, signedFmt, signColorClass, formatEok } from '@/lib/utils'
import { BROKERS, findBroker } from '@/lib/brokers'
import { fetchTotalHoldings } from '@/services/accountService'
import Loading from '@/shared/components/Loading'
import LoadingFail from '@/shared/components/LoadingFail'

type StockInfo = Record<string, string | undefined>

async function fetchStockInfo(stkCd: string): Promise<StockInfo | null> {
  const res = await api.get(`/api/v1/stock/info/${stkCd}`)
  return res.data?.success ? res.data.data : null
}

/** 키움 가격 필드는 '+179300' / '-120200' 처럼 부호가 붙어 온다 */
const price = (v: unknown) => fmt(Math.abs(toNum(v)))

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex justify-between py-1.5 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className={cn('font-semibold tabular-nums text-gray-800', className)}>{value || '-'}</span>
    </div>
  )
}

export default function MobileStockDetailPage() {
  const { stkCd = '' } = useParams()

  const { data: info, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['mobile-stock-info', stkCd],
    queryFn: () => fetchStockInfo(stkCd),
    enabled: /^\w{6}$/.test(stkCd),
    refetchInterval: 30_000,
  })
  const { data: holdings } = useQuery({
    queryKey: ['stkcompany', 'total', 'account', 'mobile'],
    queryFn: fetchTotalHoldings,
    staleTime: 1000 * 30,
  })

  if (isLoading) return <Loading message="종목 정보를 불러오는 중..." />
  if (isError || !info) return <LoadingFail message="종목 정보를 불러오는데 실패했습니다." />

  const name = info.종목명 ?? stkCd
  const brokerOrder = (code: string) => BROKERS.findIndex((b) => b.id === code.toLowerCase())
  const myHoldings = (holdings ?? [])
    .filter((h) => h.종목코드 === stkCd)
    .sort((a, b) => brokerOrder(a.브로커) - brokerOrder(b.브로커))
  const orderLink = (side: 'buy' | 'sell', broker?: string) =>
    `/order?${new URLSearchParams({ stk_cd: stkCd, stk_nm: name, side, ...(broker ? { broker } : {}) })}`

  return (
    <div className="pb-24">
      {/* 시세 */}
      <section className="bg-white px-4 pt-4 pb-5 border-b border-gray-200">
        <div className="flex items-baseline gap-2">
          <h2 className="text-xl font-bold text-gray-900">{name}</h2>
          <span className="text-sm text-gray-400">{stkCd}</span>
        </div>
        <div className="text-xs text-gray-400 mt-0.5">
          {[info.시장명, info.업종명, info.회사크기분류].filter(Boolean).join(' · ')}
          {info.NXT가능여부 === 'Y' && <span className="ml-1.5 rounded bg-indigo-50 px-1 text-indigo-600">NXT</span>}
          {info.감리구분 && info.감리구분 !== '정상' && <span className="ml-1.5 rounded bg-red-50 px-1 text-red-600">{info.감리구분}</span>}
        </div>
        <button type="button" onClick={() => refetch()} className="mt-2 block text-left" aria-label="시세 새로고침">
          <span className={cn('text-[30px] font-extrabold tabular-nums', signColorClass(info.전일대비), isFetching && 'opacity-60')}>
            {price(info.현재가)}
          </span>
          <span className={cn('ml-2 text-sm font-semibold tabular-nums', signColorClass(info.전일대비))}>
            {signedFmt(info.전일대비)} ({signedFmt(info.등락율, 2)}%)
          </span>
        </button>
      </section>

      {/* 내 보유 현황 */}
      {myHoldings.length > 0 && (
        <section className="mx-4 mt-3 rounded-xl bg-white p-4 shadow-sm">
          <h3 className="mb-2 text-sm font-bold text-gray-700">내 보유</h3>
          <ul className="divide-y divide-gray-100">
            {myHoldings.map((h) => {
              const b = findBroker(h.브로커)
              return (
                <li key={h.브로커} className="flex items-center gap-3 py-2">
                  <span className="w-12 text-sm font-bold" style={{ color: b?.color }}>{b?.short ?? h.브로커}</span>
                  <div className="flex-1 text-xs text-gray-500 tabular-nums">
                    {fmt(h.수량)}주 · 평단 {fmt(h.평단가)}
                    <div className={cn('text-sm font-semibold', signColorClass(h.손익금액))}>
                      {signedFmt(h.손익금액)}원 ({signedFmt(h.손익율, 2)}%)
                    </div>
                  </div>
                  {b && (
                    <Link to={orderLink('sell', b.id)} className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600">
                      매도
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* 주요 지표 */}
      <section className="mx-4 mt-3 rounded-xl bg-white px-4 py-2 shadow-sm grid grid-cols-2 gap-x-6">
        <Stat label="시가" value={price(info.시가)} />
        <Stat label="거래량" value={fmt(toNum(info.거래량))} />
        <Stat label="고가" value={price(info.고가)} className="text-red-600" />
        <Stat label="저가" value={price(info.저가)} className="text-blue-600" />
        <Stat label="상한가" value={price(info.상한가)} className="text-red-600" />
        <Stat label="하한가" value={price(info.하한가)} className="text-blue-600" />
        <Stat label="52주 최고" value={price(info['250최고'])} />
        <Stat label="52주 최저" value={price(info['250최저'])} />
        <Stat label="시가총액" value={formatEok(info.시가총액)} />
        <Stat label="외인소진" value={info.외인소진률 ? `${Math.abs(toNum(info.외인소진률))}%` : ''} />
        <Stat label="PER" value={info.PER ? `${info.PER}배` : ''} />
        <Stat label="PBR" value={info.PBR ? `${info.PBR}배` : ''} />
      </section>

      {/* 기업개요 */}
      {info.company_summary && (
        <section className="mx-4 mt-3 rounded-xl bg-white p-4 shadow-sm">
          <h3 className="mb-2 text-sm font-bold text-gray-700">기업 개요</h3>
          <p className="whitespace-pre-line text-sm leading-relaxed text-gray-600">{info.company_summary}</p>
        </section>
      )}

      {/* 하단 고정 매수/매도 (하단 탭 위) */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex gap-2 border-t border-gray-200 bg-white/95 px-4 py-2.5 backdrop-blur">
        <Link to={orderLink('sell')} className="flex-1 h-12 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">
          매도
        </Link>
        <Link to={orderLink('buy')} className="flex-1 h-12 rounded-xl bg-red-600 text-white font-bold flex items-center justify-center">
          매수
        </Link>
      </div>
    </div>
  )
}
