/**
 * 목적: 주문(매수/매도) 공통 로직. 데스크톱 OrderModal과 모바일 MobileOrderPage가 같은 검증·전송 코드를 쓴다.
 * 사용법:
 *   const r = await placeOrder('kis', 'buy', { market: 'KRX', pdno: '005930', pdnm: '삼성전자', qty: 1, price: 0 })
 *   if (r.ok) alert(`주문번호 ${r.orderNo}`) else alert(r.message)
 *   calcMaxQty(cash, price)  // 매수 가능 최대 수량 (수수료 감안, 여유 2주)
 * 가격 0 = 시장가
 */
import * as z from 'zod'
import api from '@/lib/api'
import { sendOrder } from '@/services/stockService'
import type { BrokerId } from '@/lib/brokers'

export type OrderSide = 'buy' | 'sell'

export const BUY_FEE_RATE = 0.00015

export const orderSchema = z.object({
  market: z.enum(['KRX', 'NXT']),
  pdno: z.string().min(1, '종목번호를 입력해주세요'),
  pdnm: z.string().min(1, '종목명을 입력해주세요'),
  qty: z.number().min(1, '수량을 입력해주세요'),
  price: z.number().min(0, '가격을 입력해주세요 (0은 시장가)'),
})

export type OrderFormValues = z.infer<typeof orderSchema>

export interface OrderResult {
  ok: boolean
  orderNo?: string
  message: string
}

export async function fetchCash(broker: string): Promise<number> {
  const res = await api.get('/api/v1/stkcompany/cash', { params: { broker } })
  return res.data.cash ?? 0
}

export async function fetchCurrentPrice(stk_cd: string): Promise<number> {
  const res = await api.get('/api/v1/stkcompany/price', { params: { stk_cd } })
  return res.data.price ?? 0
}

export function extractOrderNo(broker: string, data: unknown): string {
  if (!data || typeof data !== 'object') return '-'
  const d = data as Record<string, unknown>
  if (broker === 'kiwoom') return String(d['주문번호'] ?? '-')
  if (broker === 'kis') {
    const out = d['output']
    const item = Array.isArray(out) ? out[0] : out
    return item ? String((item as Record<string, unknown>)['ODNO'] ?? '-') : '-'
  }
  if (broker === 'ls') {
    const b2 = d['CSPAT00601OutBlock2'] as Record<string, unknown> | undefined
    return String(b2?.['주문번호'] ?? '-')
  }
  return '-'
}

/** 증권사별 주문 API id와 payload 구성 */
export function buildOrderRequest(broker: BrokerId, side: OrderSide, values: OrderFormValues) {
  let api_id = ''
  let payload: Record<string, unknown> = {}

  if (broker === 'kis') {
    api_id = side === 'buy' ? 'TTTC0012U' : 'TTTC0011U'
    payload = {
      CANO: '', // 백엔드에서 설정됨
      ACNT_PRDT_CD: '', // 백엔드에서 설정됨
      PDNO: values.pdno,
      ORD_DVSN: values.price === 0 ? '01' : '00', // 01: 시장가, 00: 지정가
      ORD_QTY: values.qty.toString(),
      ORD_UNPR: values.price.toString(),
      EXCG_ID_DVSN_CD: values.market,
    }
  } else if (broker === 'kiwoom') {
    api_id = side === 'buy' ? 'kt10000' : 'kt10001'
    payload = {
      dmst_stex_tp: values.market,
      stk_cd: values.pdno,
      ord_qty: values.qty.toString(),
      ord_uv: values.price.toString(),
      trde_tp: values.price === 0 ? '3' : '0', // 키움: 0:보통, 3:시장가
    }
  } else if (broker === 'ls') {
    api_id = 'CSPAT00601'
    payload = {
      IsuNo: values.pdno,
      OrdQty: values.qty,
      OrdPrc: values.price,
      BnsTpCode: side === 'buy' ? '2' : '1', // 1:매도, 2:매수
      OrdprcPtnCode: values.price === 0 ? '03' : '00', // 00:지정가, 03:시장가
      MgntrnCode: '000',
      LoanDt: '',
      OrdCndiTpCode: '0',
      MbrNo: values.market,
    }
  }
  return { broker, api_id, payload }
}

/** 주문 전송. 예외도 OrderResult로 바꿔 돌려준다 */
export async function placeOrder(broker: BrokerId, side: OrderSide, values: OrderFormValues): Promise<OrderResult> {
  try {
    const res = await sendOrder(buildOrderRequest(broker, side, values))
    // LS는 정상 접수도 success=false + '...완료되었습니다' 메시지로 오는 경우가 있다
    const isLsCompletion = !res.success && broker === 'ls' && res.error_message?.includes('완료되었습니다')
    if (res.success || isLsCompletion) {
      const orderNo = extractOrderNo(broker, res.data)
      const label = side === 'buy' ? '매수' : '매도'
      return { ok: true, orderNo, message: `${label} 접수 완료 | 주문번호: ${orderNo}` }
    }
    return { ok: false, message: res.error_message || '주문 실패' }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    return { ok: false, message: '주문 중 오류 발생: ' + msg }
  }
}

/** 매수 가능 최대 수량 (수수료 감안, 체결가 변동 여유 2주). 계산 불가면 0 */
export function calcMaxQty(cash: number | undefined, price: number | undefined): number {
  if (!price || !cash) return 0
  const budget = Math.floor(cash / (1 + BUY_FEE_RATE))
  return Math.max(1, Math.floor(budget / price) - 2)
}
