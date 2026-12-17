import api from '@/lib/api'

/** 통합 잔고(/stkcompany/total/account/list)의 정규화된 보유종목 한 건 */
export interface HoldingItem {
  브로커: string
  종목코드: string
  종목명: string
  현재가: number
  평단가: number
  수량: number
  매입금액: number
  평가금액: number
  손익금액: number
  손익율: number
  전일대비: number
}

export async function fetchTotalHoldings(): Promise<HoldingItem[]> {
  const res = await api.get('/api/v1/stkcompany/total/account/list')
  return res.data?.data?.totalAccountList ?? []
}
