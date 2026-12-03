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

export function sprintPracticeLoadout(kit: SprintKit, wave: SprintWave, picks: readonly string[] = []) {
  return SPRINT_KITS[kit].drafts.slice(0, wave - 1).map((options, i) => {
    const cards: readonly string[] = options
    return cards.includes(picks[i]) ? picks[i] : cards[0]
  })
}
export const SPRINT_KIT_IDS = Object.keys(SPRINT_KITS) as SprintKit[]
export const isSprintKit = (id: string): id is SprintKit => Object.hasOwn(SPRINT_KITS, id)

const KIT_KEY = 'tidewarden.sprint-kit.v1'
export function readSprintKit(): SprintKit {
  try {
    const kit = localStorage.getItem(KIT_KEY)
    if (kit && isSprintKit(kit)) return kit
  } catch { /* Use the default kit when storage is unavailable. */ }
  return 'lance'
}

export function storeSprintKit(kit: SprintKit) {
  try { localStorage.setItem(KIT_KEY, kit) }
  catch { /* The selected kit still applies to this session. */ }
}

export function validSprintPicks(kit: SprintKit, picks: unknown): picks is string[] {
  return Array.isArray(picks) && picks.length === 2 && SPRINT_KITS[kit].drafts.every((options, i) =>
    (options as readonly string[]).includes(picks[i]))
}

const PLAN_KEY = 'tidewarden.sprint-plans.v1'
export function readSprintPlans(): Partial<Record<SprintKit, string[]>> {
  const plans: Partial<Record<SprintKit, string[]>> = {}
  try {
    const raw = JSON.parse(localStorage.getItem(PLAN_KEY) ?? '{}')
    for (const [kit, picks] of Object.entries(raw ?? {}))
      if (isSprintKit(kit) && validSprintPicks(kit, picks)) plans[kit] = picks
  } catch { /* A missing or unreadable plan starts empty. */ }
  return plans
}

export function storeSprintPlan(kit: SprintKit, picks: string[]) {
  try { localStorage.setItem(PLAN_KEY, JSON.stringify({ ...readSprintPlans(), [kit]: picks })) }
  catch { /* The selected plan still applies to this session. */ }
}

export function sprintCombinations(kit: SprintKit, wave: SprintWave): string[][] {
  if (wave === 1) return [[]]
  const [first, second] = SPRINT_KITS[kit].drafts
  return first.flatMap(card => wave === 2 ? [[card]] : second.map(next => [card, next]))
}

const PRACTICE_KEY = 'tidewarden.sprint-practice.v1'
export const sprintPracticeKey = (kit: SprintKit, wave: SprintWave, picks: readonly string[]) =>
  [kit, wave, ...sprintPracticeLoadout(kit, wave, picks)].join('/')

export function readSprintPractice() {
  const times = new Map<string, number>()
  try {
    const raw = JSON.parse(localStorage.getItem(PRACTICE_KEY) ?? '{}')
    for (const [key, ms] of Object.entries(raw ?? {})) {
      const [kit, stage, ...picks] = key.split('/')
      const wave = Number(stage)
      if (isSprintKit(kit) && isSprintWave(wave) && key === sprintPracticeKey(kit, wave, picks)
        && typeof ms === 'number' && Number.isSafeInteger(ms) && ms > 0)
        times.set(key, ms)
    }
  } catch { /* A missing or unreadable ledger starts empty. */ }
  return times
}

export function storeSprintPractice(times: Map<string, number>, key: string, ms: number) {
  const stored = readSprintPractice()
  for (const [id, time] of stored) times.set(id, Math.min(time, times.get(id) ?? Infinity))
  if (ms >= (times.get(key) ?? Infinity)) return false
  times.set(key, ms)
  try { localStorage.setItem(PRACTICE_KEY, JSON.stringify(Object.fromEntries(times))) }
  catch { /* Keep the lap available in memory if storage is unavailable. */ }
  return true
}

export const sprintRanks = [
  { name: '金燈', ms: 24000 },
  { name: '銀燈', ms: 36000 },
  { name: '銅燈', ms: 55000 },
] as const

export function sprintRank(ms: number) {
  return sprintMedalTarget(ms)?.name ?? '通航'
}

export function sprintMedalTarget(ms: number, personalBest?: number) {
  if (personalBest !== undefined && ms <= personalBest) return
  return sprintPaceTarget(ms, 3)
}

export function sprintPaceTarget(ms: number, wave: number) {
  // Reserve the last 36% of the target time for the boss and escorts.
  const fraction = [0.27, 0.64, 1][wave - 1] ?? 1
  for (const rank of sprintRanks) {
    const deadline = Math.round(rank.ms * fraction / 100) * 100
    if (ms <= deadline) return { name: rank.name, ms: deadline }
  }
}

export function sprintDelta(ms: number) {
  const tenths = Math.round(Math.abs(ms) / 100)
  return tenths ? (ms < 0 ? '快 ' : '慢 ') + (tenths / 10).toFixed(1) + ' 秒' : '同速'
}
