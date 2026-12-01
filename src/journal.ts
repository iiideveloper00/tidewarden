import { dateKey, isDateKey, random } from './calendar'
import type { Save } from './data'

export const WEAPONS = {
  shot: '光核主炮',
  satellite: '伴星光炮',
  split: '稜鏡分光',
  prism: '萬向星梭',
  pierce: '穿星光束',
  return: '返航貫星針',
  echo: '回聲齊射',
  drone: '追蹤蜂群',
  hive: '剪翼蜂巢',
  contact: '光核撞擊',
  blade: '光刃環流',
  razor: '彗尾刃輪',
  blast: '熾光爆彈',
  quake: '雙震礁炮',
  arc: '連鎖閃電',
  storm: '岔流雷網',
  wake: '潮痕放射',
  undertow: '回瀾潮環',
  burst: '星潮爆發',
  counter: '攔彈反潮',
  riposte: '折潮箭',
  nova: '超新星爐',
  ember: '餘燼潮爐',
  fuse: '刺球殉爆',
} as const
export type Weapon = keyof typeof WEAPONS
export type Battery = Partial<Record<Weapon, { damage: number; kills: number }>>
export const counters = [
  'time',
  'bosses',
  'elites',
  'bursts',
  'blocks',
  'chests',
  'waves',
  'picks',
  'dust',
] as const
type Counter = (typeof counters)[number]
export interface Report extends Record<Counter, number> {
  wave: number
  kills: number
  combo: number
  weapons: Battery
  dailyKey: string
  lootDust: number
  interceptChains?: number
  precisionBlocks?: number
  overdrives?: number
  repairs?: number
  cleanTide?: number
  surgeClears?: number
  surgeDust?: number
  crossfireClears?: number
}
export type Period = 'day' | 'week'
type Objective = 'kills' | 'waves' | 'picks' | 'blocks' | 'bursts' | 'bosses' | 'elites' | 'combo'
type Contract = { id: Objective; title: string; goal: number; reward: number; unit: string }
interface Ledger {
  key: string
  progress: Partial<Record<Objective, number>>
  claimed: Objective[]
}
const ledger = (): Ledger => ({ key: '', progress: {}, claimed: [] })
export function blankJournal() {
  return {
    seen: [] as string[],
    awards: [] as string[],
    totals: Object.fromEntries(counters.map((k) => [k, 0])) as Record<Counter, number>,
    combo: 0,
    weapons: {} as Battery,
    claims: 0,
    dailyRuns: 0,
    bestKills: 0,
    precisionBlocks: 0,
    last: null as (Report & { place: string; day: string }) | null,
    day: ledger(),
    week: ledger(),
  }
}
export type Journal = ReturnType<typeof blankJournal>
const amount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER ? value : 0
function readBattery(value: Battery | undefined) {
  const battery: Battery = {}
  for (const id of Object.keys(WEAPONS) as Weapon[]) {
    const hit = value?.[id]
    if (hit && amount(hit.damage))
      battery[id] = { damage: amount(hit.damage), kills: Math.floor(amount(hit.kills)) }
  }
  return battery
}
const distinct = (value: unknown, valid: Set<string>): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((s): s is string => typeof s === 'string' && valid.has(s)))] : []
export function readJournal(value: Partial<Journal> | undefined, validEntries: Set<string>): Journal {
  const j = blankJournal()
  if (!value || typeof value !== 'object') return j
  j.seen = distinct(value.seen, validEntries)
  j.awards = distinct(value.awards, new Set(MEDALS.map((a) => a.id)))
  for (const k of counters) j.totals[k] = amount(value.totals?.[k])
  for (const k of ['claims', 'combo', 'bestKills', 'dailyRuns', 'precisionBlocks'] as const) j[k] = Math.floor(amount(value[k]))
  j.weapons = readBattery(value.weapons)
  const last = value.last
  if (last && isDateKey(last.day) && typeof last.place === 'string') {
    const totals = { ...j.totals }
    for (const k of counters) totals[k] = amount(last[k])
    j.last = {
      ...totals,
      wave: amount(last.wave),
      kills: amount(last.kills),
      combo: amount(last.combo),
      lootDust: amount(last.lootDust),
      weapons: readBattery(last.weapons),
      dailyKey: isDateKey(last.dailyKey) ? last.dailyKey : '',
      ...(last.interceptChains === undefined ? {} : { interceptChains: Math.floor(amount(last.interceptChains)) }),
      ...(last.precisionBlocks === undefined ? {} : { precisionBlocks: Math.floor(amount(last.precisionBlocks)) }),
      ...(last.overdrives === undefined ? {} : { overdrives: Math.floor(amount(last.overdrives)) }),
      ...(last.repairs === undefined ? {} : { repairs: Math.floor(amount(last.repairs)) }),
      ...(last.cleanTide === undefined ? {} : { cleanTide: Math.floor(amount(last.cleanTide)) }),
      ...(last.surgeClears === undefined ? {} : { surgeClears: Math.floor(amount(last.surgeClears)), surgeDust: Math.floor(amount(last.surgeDust)) }),
      ...(last.crossfireClears === undefined ? {} : { crossfireClears: Math.floor(amount(last.crossfireClears)) }),
      day: last.day,
      place: last.place.slice(0, 36),
    }
  }
  for (const p of ['day', 'week'] as const) {
    const old = value[p]
    if (!old || !isDateKey(old.key)) continue
    j[p].key = old.key
    const contracts = drawContracts(p, old.key)
    for (const c of contracts) {
      const n = Math.min(c.goal, Math.floor(amount(old.progress?.[c.id])))
      if (Array.isArray(old.claimed) && old.claimed.includes(c.id)) {
        j[p].claimed.push(c.id)
        j[p].progress[c.id] = c.goal
      } else if (n > 0) j[p].progress[c.id] = n
    }
  }
  return j
}

export function periodKey(period: Period, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  if (period === 'week') date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return dateKey(date)
}
const contractPool: [Objective, string, string, number, number][] = [
  ['kills', '清理外海', '擊破暗潮', 18, 180],
  ['waves', '護送燈船', '清場波數', 2, 15],
  ['picks', '甲板整備', '選取升級', 2, 14],
  ['combo', '接續燈號', '單局最高連擊', 5, 16],
  ['bursts', '點亮潮眼', '施放爆發', 1, 8],
  ['blocks', '攔下星雨', '攔截敵彈', 3, 18],
  ['elites', '追獵異光', '擊破菁英', 1, 7],
  ['bosses', '追蹤巨影', '擊破首領', 1, 4],
]
export function drawContracts(period: Period, key: string): Contract[] {
  const weekly = period === 'week'
  const rng = random(Number(key.replaceAll('-', '')) ^ (weekly ? 0x7ac5 : 0x3b41))
  // Always offer one short voyage, one field assignment and one combat specialty.
  const slots = [contractPool.slice(0, 3), contractPool.slice(3, 6), [contractPool[0], ...contractPool.slice(6)]]
  const picked = new Set<Objective>()
  return slots.map((slot, i) => {
    const pool = slot.filter(([id]) => !picked.has(id))
    const [id, title, unit, d, w] = pool[Math.floor(rng() * pool.length)]
    picked.add(id)
    const base = weekly ? w : d
    const goal = base + Math.floor(rng() * (1 + base * 0.5))
    return { id, title, goal, unit, reward: (weekly ? 60 : 12) + i * (weekly ? 15 : 5) }
  })
}
export function renew(j: Journal, now = new Date()) {
  let changed = false
  for (const period of ['day', 'week'] as const) {
    const key = periodKey(period, now)
    if (j[period].key === key) continue
    j[period] = { ...ledger(), key }
    changed = true
  }
  return changed
}
export function settleJournal(j: Journal, r: Report, place: string, now = new Date()) {
  renew(j, now)
  for (const k of counters) j.totals[k] += r[k]
  j.combo = Math.max(j.combo, r.combo)
  j.bestKills = Math.max(j.bestKills, r.kills)
  j.precisionBlocks += r.precisionBlocks ?? 0
  if (r.dailyKey) j.dailyRuns++
  for (const [id, hit] of Object.entries(r.weapons) as [Weapon, NonNullable<Battery[Weapon]>][]) {
    const total = (j.weapons[id] ??= { damage: 0, kills: 0 })
    total.damage += hit.damage
    total.kills += hit.kills
  }
  j.last = { ...r, place, day: dateKey(now) }
  for (const p of ['day', 'week'] as const) {
    const log = j[p]
    for (const c of drawContracts(p, log.key)) {
      const old = log.progress[c.id] ?? 0
      const n = c.id === 'combo' ? Math.max(old, r.combo) : old + r[c.id]
      if (n > 0) log.progress[c.id] = Math.min(c.goal, n)
    }
  }
}
export function claim(save: Save, period: Period, key: string, id: string, now = new Date()) {
  renew(save.journal, now)
  const log = save.journal[period]
  if (log.key !== key) return 0
  const c = drawContracts(period, key).find((c) => c.id === id)
  if (!c || log.claimed.includes(c.id) || (log.progress[c.id] ?? 0) < c.goal) return 0
  log.claimed.push(c.id)
  save.dust += c.reward
  save.journal.claims++
  return c.reward
}

// Stable metric and target form the save ID even when display names change.
const metrics = {
  kills: (s: Save) => s.kills,
  best: (s: Save) => s.best,
  runs: (s: Save) => s.runs,
  combo: (s: Save) => s.journal.combo,
  bosses: (s: Save) => s.journal.totals.bosses,
  bursts: (s: Save) => s.journal.totals.bursts,
  blocks: (s: Save) => s.journal.totals.blocks,
  precision: (s: Save) => s.journal.precisionBlocks,
  elites: (s: Save) => s.journal.totals.elites,
  chests: (s: Save) => s.journal.totals.chests,
  tides: (s: Save) => s.journal.seen.filter((id) => id.startsWith('tide/')).length,
  captains: (s: Save) => s.journal.seen.filter((id) => id.startsWith('boss/')).length,
  cards: (s: Save) => s.journal.seen.filter((id) => id.startsWith('card/')).length,
  evos: (s: Save) => s.journal.seen.filter((id) => id.startsWith('evo/')).length,
  talents: (s: Save) => Object.values(s.talents).filter(Boolean).length,
  sectors: (s: Save) => s.campaign.clears.filter((n) => n >= 0).length,
  depth: (s: Save) => Math.max(0, ...s.campaign.clears),
  tasks: (s: Save) => s.journal.claims,
  daily: (s: Save) => s.journal.dailyRuns,
}
type Metric = keyof typeof metrics
export interface Medal {
  id: string
  title: string
  goal: number
  metric: Metric
  label: string
  group: string
  icon: string
  dust: number
  skin?: number
}
function series(
  metric: Metric,
  label: string,
  group: string,
  icon: string,
  goals: number[],
  names: string[],
): Medal[] {
  return goals.map((goal, i) => ({
    id: metric + '-' + goal,
    metric,
    label,
    group,
    icon,
    goal,
    title: names[i],
    dust: [8, 18, 35, 60][i],
    skin: metric === 'combo' && goal === 12 ? 4 : metric === 'evos' && goal === 3 ? 5 : undefined,
  }))
}
export const MEDALS = [
  ...series('runs', '累計返航', '航程', 'flag', [1, 10, 50], ['第一封航報', '潮汐常客', '半百夜航']),
  ...series('best', '抵達波次', '航程', 'wave', [5, 10, 20, 40], ['霧線之外', '第二更鼓', '深海長更', '長夜盡頭']),
  ...series('sectors', '通航星域', '航程', 'orbit', [1, 3, 5], ['第一座浮標', '三星引路', '全線點燈']),
  ...series('depth', '通關深潮等級', '航程', 'layers', [3, 6, 10], ['潛流聽者', '深海密使', '無底之光']),
  ...series('daily', '每日挑戰返航', '航程', 'calendar', [1, 7, 30], ['當日郵戳', '七封潮信', '潮曆成冊']),
  ...series(
    'kills',
    '累計擊破',
    '戰技',
    'aim',
    [10, 100, 500, 2000],
    ['掃清灘頭', '燈前百影', '守岸長明', '兩千星火'],
  ),
  ...series(
    'combo',
    '單局最高連擊',
    '戰技',
    'activity',
    [5, 12, 25, 50],
    ['光點相連', '金潮一線', '流光不息', '千帆同拍'],
  ),
  ...series('bosses', '擊破首領', '戰技', 'flag', [1, 8, 30], ['巨影沉沒', '八次凱旋', '鎮海之燈']),
  ...series('elites', '擊破菁英', '戰技', 'cross', [1, 12, 60], ['裂開潮印', '碎印成環', '無印之海']),
  ...series('blocks', '攔截敵彈', '戰技', 'shield', [5, 50, 250], ['捧住流星', '織光成網', '天穹無隙']),
  ...series('precision', '累計精準攔截', '戰技', 'aim', [5, 30, 100], ['迎潮一步', '外環哨兵', '截潮之光']),
  ...series('bursts', '施放星潮爆發', '戰技', 'sun', [1, 15, 80], ['初次滿潮', '潮頭領奏', '喚星回海']),
  ...series('tides', '觀測暗潮種類', '觀測', 'book', [3, 8, 12], ['岸邊採樣', '海溝手札', '暗潮全譜']),
  ...series('captains', '觀測首領種類', '觀測', 'orbit', [1, 4, 8], ['巨影速寫', '深海肖像', '八席齊聚']),
  ...series('cards', '登錄基礎升級', '觀測', 'layers', [4, 12, 24], ['整備筆記', '半架藏品', '滿架星械']),
  ...series('evos', '登錄武器進化', '觀測', 'star', [1, 3, 8], ['黃金初鳴', '月帷裁光', '金色全書']),
  ...series(
    'talents',
    '點亮天賦節點',
    '整備',
    'branch',
    [1, 6, 12, 18],
    ['親手點星', '六星成弧', '雙環相扣', '滿天星座'],
  ),
  ...series('tasks', '領取委託獎勵', '整備', 'archive', [1, 10, 50], ['港務新手', '守約之人', '五十封回函']),
  ...series('chests', '回收寶箱', '整備', 'gem', [1, 15, 75], ['撈起寶光', '滿載歸港', '海底寶庫']),
]
export const medalValue = (save: Save, medal: Medal) => metrics[medal.metric](save)
export function unlockMedals(save: Save) {
  const earned = MEDALS.filter((m) => !save.journal.awards.includes(m.id) && medalValue(save, m) >= m.goal)
  for (const m of earned) {
    save.journal.awards.push(m.id)
    save.dust += m.dust
    if (m.skin !== undefined && !save.skins.includes(m.skin)) save.skins.push(m.skin)
  }
  return earned
}
