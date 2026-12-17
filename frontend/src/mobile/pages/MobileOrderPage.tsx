/**
 * MobileOrderPage (/m/order?stk_cd=&stk_nm=&side=buy|sell&broker=kis|ls|kiwoom)
 *
 * 목적: 모바일 매수/매도 주문. 쿼리 파라미터로 종목·방향·증권사를 미리 채울 수 있다(종목 상세의 매수/매도 버튼).
 *       종목이 없으면 검색해서 고른다.
 * 안전장치: [주문하기] → BottomSheet에 증권사·종목·수량·가격·총액을 다시 보여주고 [확정]해야 전송.
 *           전송 중 중복 클릭 방지. 장 마감이면 경고 표시.
 * 로직: services/orderService.ts (데스크톱 OrderModal과 공유)
 */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Loader2, Minus, Plus, Search, X } from 'lucide-react'
import { cn, fmt, toNum } from '@/lib/utils'
import { BROKERS, findBroker, type BrokerId } from '@/lib/brokers'
import { getMarketStatus, findStock } from '@/services/stockService'
import { fetchTotalHoldings } from '@/services/accountService'
import {
  orderSchema, placeOrder, fetchCash, fetchCurrentPrice, calcMaxQty, type OrderSide, type OrderFormValues,
} from '@/services/orderService'
import { useMessageStore } from '@/store/messageStore'
import BottomSheet from '@/mobile/components/BottomSheet'

const SIDE_STYLE: Record<OrderSide, { label: string; bg: string; text: string; soft: string }> = {
  buy: { label: '매수', bg: 'bg-red-600', text: 'text-red-600', soft: 'bg-red-50' },
  sell: { label: '매도', bg: 'bg-blue-600', text: 'text-blue-600', soft: 'bg-blue-50' },
}

/** 숫자만 남겨 정수로 (콤마 입력 허용) */
const parseIntInput = (s: string) => {
  const n = parseInt(s.replace(/[^\d]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

function StockPicker({ onPick }: { onPick: (cd: string, nm: string) => void }) {
  const [input, setInput] = useState('')
  const [keyword, setKeyword] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setKeyword(input.trim()), 300)
    return () => clearTimeout(t)
  }, [input])
  const { data, isFetching } = useQuery({
    queryKey: ['mobile-stock-find', keyword],
    queryFn: () => findStock(keyword),
    enabled: keyword.length >= 2,
    staleTime: 60_000,
  })

  return (
    <div className="mx-4 mt-3">
      <div className="flex items-center gap-2 rounded-xl bg-white px-3 h-12 shadow-sm border border-gray-200">
        <Search className="w-4 h-4 text-gray-400" />
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="주문할 종목 검색"
          className="flex-1 min-w-0 bg-transparent text-[15px] outline-none"
        />
        {isFetching && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
      </div>
      {!!data?.length && keyword.length >= 2 && (
        <ul className="mt-2 rounded-xl bg-white shadow-sm divide-y divide-gray-100">
          {data.map((s) => (
            <li key={s.stk_cd}>
              <button type="button" onClick={() => onPick(s.stk_cd, s.stk_nm)} className="w-full px-4 py-3 text-left active:bg-gray-50">
                <div className="font-semibold">{s.stk_nm}</div>
                <div className="text-xs text-gray-400">{s.stk_cd} · {s.market_name}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function MobileOrderPage() {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const addMessage = useMessageStore((s) => s.addMessage)

  const stkCd = params.get('stk_cd') ?? ''
  const stkNm = params.get('stk_nm') ?? ''
  const side: OrderSide = params.get('side') === 'sell' ? 'sell' : 'buy'
  const broker: BrokerId = findBroker(params.get('broker'))?.id ?? 'kis'
  const st = SIDE_STYLE[side]

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)))
    setParams(next, { replace: true })
  }

  const [isMarketPrice, setIsMarketPrice] = useState(true)
  const [priceInput, setPriceInput] = useState('')
  const [qty, setQty] = useState(1)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const { data: status } = useQuery({ queryKey: ['marketStatus'], queryFn: getMarketStatus, refetchInterval: 30_000 })
  const { data: livePrice } = useQuery({
    queryKey: ['order-modal-price', stkCd],
    queryFn: () => fetchCurrentPrice(stkCd),
    enabled: !!stkCd,
    refetchInterval: 10_000,
  })
  const { data: cash } = useQuery({
    queryKey: ['order-modal-cash', broker],
    queryFn: () => fetchCash(broker),
    staleTime: 10_000,
  })
  const { data: holdings } = useQuery({
    queryKey: ['stkcompany', 'total', 'account', 'mobile'],
    queryFn: fetchTotalHoldings,
    staleTime: 30_000,
  })

  const holdingQty = useMemo(
    () => (holdings ?? []).find((h) => h.종목코드 === stkCd && h.브로커.toLowerCase() === broker)?.수량 ?? 0,
    [holdings, stkCd, broker],
  )

  // 종목·증권사·방향이 바뀌면 수량/오류 초기화 (렌더 중 상태 조정 패턴)
  const resetKey = `${stkCd}|${broker}|${side}`
  const [prevResetKey, setPrevResetKey] = useState(resetKey)
  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey)
    setQty(1)
    setError('')
  }

  const price = isMarketPrice ? 0 : parseIntInput(priceInput)
  const unitPrice = price || toNum(livePrice)
  const total = unitPrice * qty
  const market: OrderFormValues['market'] = status?.trade_market === 'NXT' ? 'NXT' : 'KRX'
  const isClosed = status ? status.is_open === false || status.trade_market === null : false
  const maxQty = side === 'buy' ? calcMaxQty(cash, unitPrice) : holdingQty

  const values: OrderFormValues = { market, pdno: stkCd, pdnm: stkNm || stkCd, qty, price }

  const openConfirm = () => {
    const parsed = orderSchema.safeParse(values)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '입력값을 확인하세요')
      return
    }
    if (!isMarketPrice && price <= 0) {
      setError('지정가를 입력하세요 (또는 시장가 선택)')
      return
    }
    if (side === 'sell' && qty > holdingQty) {
      setError(`보유 수량(${fmt(holdingQty)}주)보다 많이 매도할 수 없습니다`)
      return
    }
    setError('')
    setConfirmOpen(true)
  }

  const submit = async () => {
    if (submitting) return
    setSubmitting(true)
    const r = await placeOrder(broker, side, values)
    setSubmitting(false)
    setConfirmOpen(false)
    addMessage({ text: r.message, type: r.ok ? 'success' : 'error', duration: r.ok ? 5000 : 0 })
    if (r.ok) {
      queryClient.invalidateQueries({ queryKey: ['order-modal-cash'] })
      queryClient.invalidateQueries({ queryKey: ['stkcompany', 'total', 'account', 'mobile'] })
      queryClient.invalidateQueries({ queryKey: ['accountSummary'] })
    }
  }

  const b = findBroker(broker)!

  return (
    <div className="pb-6">
      {/* 매수/매도 */}
      <div className="mx-4 mt-3 grid grid-cols-2 rounded-xl bg-gray-200 p-1">
        {(['buy', 'sell'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setParam({ side: s })}
            className={cn('h-10 rounded-lg text-[15px] font-bold', side === s ? `${SIDE_STYLE[s].bg} text-white shadow` : 'text-gray-500')}
          >
            {SIDE_STYLE[s].label}
          </button>
        ))}
      </div>

      {/* 증권사 (한투 → LS → 키움) */}
      <div className="mx-4 mt-3 grid grid-cols-3 gap-2">
        {BROKERS.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setParam({ broker: x.id })}
            className={cn('h-10 rounded-xl border-2 text-sm font-bold bg-white', broker === x.id ? '' : 'border-transparent text-gray-400')}
            style={broker === x.id ? { borderColor: x.color, color: x.color } : undefined}
          >
            {x.short}
          </button>
        ))}
      </div>

      {isClosed && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
          <AlertTriangle className="w-4 h-4 shrink-0" /> 지금은 장 운영 시간이 아닙니다. 주문이 거부될 수 있습니다.
        </div>
      )}

      {/* 종목 */}
      {!stkCd ? (
        <StockPicker onPick={(cd, nm) => setParam({ stk_cd: cd, stk_nm: nm })} />
      ) : (
        <>
          <section className="mx-4 mt-3 rounded-xl bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-lg font-bold">{stkNm || stkCd}</div>
                <div className="text-xs text-gray-400">{stkCd} · {market}</div>
              </div>
              <button type="button" onClick={() => setParam({ stk_cd: null, stk_nm: null })} className="p-1 -m-1 text-gray-400" aria-label="종목 변경">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-2 flex items-baseline justify-between text-sm">
              <span className="text-gray-500">현재가</span>
              <span className="text-xl font-extrabold tabular-nums">{livePrice ? fmt(toNum(livePrice)) : '-'}</span>
            </div>
            <div className="mt-1 flex justify-between text-xs text-gray-500">
              <span>{side === 'buy' ? `${b.short} 주문가능` : `${b.short} 보유`}</span>
              <span className="tabular-nums font-semibold text-gray-700">
                {side === 'buy' ? `${fmt(cash ?? 0)}원` : `${fmt(holdingQty)}주`}
              </span>
            </div>
          </section>

          {/* 가격 */}
          <section className="mx-4 mt-3 rounded-xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-700">가격</span>
              <div className="flex rounded-lg bg-gray-100 p-0.5 text-xs">
                {[true, false].map((m) => (
                  <button
                    key={String(m)}
                    type="button"
                    onClick={() => {
                      setIsMarketPrice(m)
                      if (!m && !priceInput && livePrice) setPriceInput(String(toNum(livePrice)))
                    }}
                    className={cn('rounded-md px-3 py-1', isMarketPrice === m ? 'bg-white shadow font-semibold' : 'text-gray-500')}
                  >
                    {m ? '시장가' : '지정가'}
                  </button>
                ))}
              </div>
            </div>
            {!isMarketPrice && (
              <div className="mt-3 flex items-center gap-2">
                <input
                  inputMode="numeric"
                  value={priceInput ? fmt(parseIntInput(priceInput)) : ''}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="주문 가격"
                  className="flex-1 min-w-0 h-12 rounded-xl border border-gray-200 px-3 text-right text-lg font-bold tabular-nums outline-none focus:border-gray-400"
                />
                <button type="button" onClick={() => livePrice && setPriceInput(String(toNum(livePrice)))} className="h-12 rounded-xl bg-gray-100 px-3 text-xs font-semibold text-gray-600">
                  현재가
                </button>
              </div>
            )}
          </section>

          {/* 수량 */}
          <section className="mx-4 mt-3 rounded-xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-700">수량</span>
              <button
                type="button"
                disabled={!maxQty}
                onClick={() => setQty(maxQty)}
                className={cn('rounded-md px-2.5 py-1 text-xs font-semibold disabled:opacity-40', st.soft, st.text)}
              >
                최대 {maxQty ? `${fmt(maxQty)}주` : ''}
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center" aria-label="수량 감소">
                <Minus className="w-5 h-5" />
              </button>
              <input
                inputMode="numeric"
                value={qty ? fmt(qty) : ''}
                onChange={(e) => setQty(parseIntInput(e.target.value))}
                className="flex-1 min-w-0 h-12 rounded-xl border border-gray-200 text-center text-lg font-bold tabular-nums outline-none focus:border-gray-400"
              />
              <button type="button" onClick={() => setQty((q) => q + 1)} className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center" aria-label="수량 증가">
                <Plus className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-gray-500">{isMarketPrice ? '예상 금액 (현재가 기준)' : '주문 금액'}</span>
              <span className="font-bold tabular-nums">{fmt(total)}원</span>
            </div>
          </section>

          {error && <div className="mx-4 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>}

          <div className="mx-4 mt-4">
            <button type="button" onClick={openConfirm} className={cn('w-full h-14 rounded-xl text-lg font-bold text-white', st.bg)}>
              {st.label}하기
            </button>
          </div>
        </>
      )}

      <BottomSheet
        open={confirmOpen}
        onClose={() => !submitting && setConfirmOpen(false)}
        title={<span className={st.text}>{st.label} 주문 확인</span>}
        footer={
          <div className="flex gap-2">
            <button type="button" disabled={submitting} onClick={() => setConfirmOpen(false)} className="flex-1 h-12 rounded-xl bg-gray-100 font-semibold text-gray-700">
              취소
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={submit}
              className={cn('flex-[2] h-12 rounded-xl font-bold text-white flex items-center justify-center gap-2 disabled:opacity-70', st.bg)}
            >
              {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
              {st.label} 확정
            </button>
          </div>
        }
      >
        <dl className="px-5 text-[15px] divide-y divide-gray-100">
          {[
            ['증권사', <span key="b" className="font-bold" style={{ color: b.color }}>{b.name}</span>],
            ['종목', `${stkNm || stkCd} (${stkCd})`],
            ['시장', market],
            ['가격', isMarketPrice ? '시장가' : `${fmt(price)}원`],
            ['수량', `${fmt(qty)}주`],
            [isMarketPrice ? '예상 금액' : '주문 금액', `${fmt(total)}원`],
          ].map(([k, v]) => (
            <div key={String(k)} className="flex justify-between py-2.5">
              <dt className="text-gray-500">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </BottomSheet>
    </div>
  )
}
