import { Kind } from './encounters'

export const SPRINT_SEED = 0x71de47
export const SPRINT_BOSS = 0
export const SPRINT_WAVES = [
  { name: '破浪', hint: '迎著第一列暗潮開火', count: 9, kinds: [Kind.Skate, Kind.Mote] },
  { name: '換舷', hint: '沿著預警在兩側輪流攔截', count: 12, kinds: [Kind.Ray, Kind.Shell, Kind.Mote] },
  { name: '斬冠', hint: '攔回首領的彈幕，再用滿潮爆發', count: 6, kinds: [Kind.Ray, Kind.Lance, Kind.Mote] },
] as const

export const SPRINT_KITS = {
  lance: { name: '貫星', icon: 'bolt', hint: '沿來向排成一線，一發貫穿整列。',
    parts: ['power', 'pierce', 'mass'], drafts: [['pierce', 'tempo', 'shield'], ['power', 'echo', 'repair']] },
  twin: { name: '雙軌', icon: 'orbit', hint: '主核與伴星從兩側開火，適合提早換邊。',
    parts: ['core', 'split', 'seek'], drafts: [['split', 'speed', 'shield'], ['seek', 'tempo', 'repair']] },
  tide: { name: '迴潮', icon: 'wave', hint: '貼近攔彈蓄潮，留滿潮打首領。',
    parts: ['blade', 'tide', 'nova'], drafts: [['tide', 'arc', 'shield'], ['nova', 'power', 'repair']] },
} as const

export type SprintKit = keyof typeof SPRINT_KITS
export type SprintWave = 1 | 2 | 3
export const isSprintWave = (wave: number): wave is SprintWave => Number.isInteger(wave) && wave >= 1 && wave <= SPRINT_WAVES.length
export const sprintSegment = (splits: readonly number[], i: number) => splits[i] - (splits[i - 1] ?? 0)

export function sprintPracticeLoadout(kit: SprintKit, wave: SprintWave) {
  return SPRINT_KITS[kit].drafts.slice(0, wave - 1).map(cards => cards[0])
}
export const SPRINT_KIT_IDS = Object.keys(SPRINT_KITS) as SprintKit[]
export const isSprintKit = (id: string): id is SprintKit => Object.hasOwn(SPRINT_KITS, id)

export const sprintRanks = [
  { name: '金燈', ms: 24000 },
  { name: '銀燈', ms: 36000 },
  { name: '銅燈', ms: 55000 },
] as const

export function sprintRank(ms: number) {
  return sprintRanks.find(rank => ms <= rank.ms)?.name ?? '通航'
}

export function sprintDelta(ms: number) {
  const tenths = Math.round(Math.abs(ms) / 100)
  return tenths ? (ms < 0 ? '快 ' : '慢 ') + (tenths / 10).toFixed(1) + ' 秒' : '同速'
}
