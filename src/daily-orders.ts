import { random } from './calendar'

export const orderBook = {
  waves: { name:'突破潮門', unit:'清場', target:5, suffix:'波', dust:24 },
  clean: { name:'滴水未進', unit:'連續無損', target:2, suffix:'波', dust:16 },
  blocks: { name:'攔潮防線', unit:'攔截敵彈', target:6, suffix:'枚', dust:18 },
  combo: { name:'連星成鏈', unit:'最高連擊', target:10, suffix:'擊', dust:18 },
  bursts: { name:'星潮共振', unit:'釋放爆發', target:2, suffix:'次', dust:16 },
}
export type OrderId = keyof typeof orderBook
export type OrderStats = Record<OrderId, number>
export type OrderLedger = Record<string, number>
const rotating = ['blocks','combo','bursts'] as const

export function dailyOrders(day: string) {
  const offset = Math.floor(random(Number(day.replaceAll('-','')) ^ 0xa71d)() * rotating.length)
  return (['waves','clean',rotating[offset]] as const).map((id, index) => ({ id, bit:1 << index, ...orderBook[id] }))
}

export function readOrderLedger(raw: unknown): OrderLedger {
  if (!raw || typeof raw !== 'object') return {}
  return Object.fromEntries(Object.entries(raw).filter(([day, mask]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isInteger(mask) && mask > 0 && mask <= 7))
}

export function settleOrders(ledger: OrderLedger, day: string, stats: OrderStats) {
  const previous = ledger[day] ?? 0
  const earned = dailyOrders(day).filter(o => !(previous & o.bit) && stats[o.id] >= o.target)
  if (earned.length) ledger[day] = earned.reduce((mask, order) => mask | order.bit, previous)
  return earned
}
