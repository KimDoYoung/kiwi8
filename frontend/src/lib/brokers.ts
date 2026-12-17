/**
 * 목적: 3개 증권사의 순서·이름·색상 정의 (docs/코딩지침.md "3개 증권사의 표현" 준수)
 * 사용법:
 *   BROKERS.map(b => <span style={{ color: b.color }}>{b.short}</span>)
 *   findBroker('kis')?.name  // '한국투자증권'
 *   findBroker('KIS')        // 대소문자 무시 (통합잔고 API의 '브로커' 값 'KIS'/'LS'/'Kiwoom' 도 찾는다)
 */
export type BrokerId = 'kis' | 'ls' | 'kiwoom'

export interface BrokerDef {
  id: BrokerId
  /** 영문 약어: KIS, LS, Kiwoom */
  code: string
  /** 정식 이름 */
  name: string
  /** 한글 약어: 한투, 엘에스, 키움 */
  short: string
  color: string
}

/** 순서: 한국투자증권 → LS증권 → 키움증권 */
export const BROKERS: BrokerDef[] = [
  { id: 'kis', code: 'KIS', name: '한국투자증권', short: '한투', color: '#80624c' },
  { id: 'ls', code: 'LS', name: 'LS증권', short: '엘에스', color: '#003378' },
  { id: 'kiwoom', code: 'Kiwoom', name: '키움증권', short: '키움', color: '#e4007f' },
]

export function findBroker(idOrCode: string | null | undefined): BrokerDef | undefined {
  if (!idOrCode) return undefined
  const key = idOrCode.toLowerCase()
  return BROKERS.find((b) => b.id === key)
}
