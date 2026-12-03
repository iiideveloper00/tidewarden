import { dateKey, random } from './calendar'
import { CAPTAINS, ROTATION } from './encounters'
import { periodKey } from './journal'
import { SECTORS, type Passage } from './campaign'
import { FIND_ORDER, type SalvageKind } from './salvage'
import { readOrderLedger, type OrderLedger } from './daily-orders'
import { isSprintKit, SPRINT_KITS, SPRINT_WAVES, sprintSegment, validSprintPicks, type SprintKit } from './sprint'

export type Special = 'rush' | 'weekly' | 'zen' | 'sprint'
export type Voyage = 'standard' | 'daily' | Special | Passage
export const names = { standard:'無盡守夜', daily:'每日挑戰', rush:'首領連戰', weekly:'潮汐試煉', zen:'禪模式', sprint:'疾潮短航' }
export const voyageName = (m: Voyage) => typeof m === 'object' ? SECTORS[m.sector].name + ' · 深潮 ' + m.depth : names[m]
export const TRIAL_WAVES = 5
export const trials = [
  { name:'碎光急流', swift:true, beam:true, barrage:false },
  { name:'萬箭潮門', swift:false, beam:false, barrage:true },
  { name:'追月海峽', swift:true, beam:false, barrage:true },
  { name:'一線星河', swift:false, beam:true, barrage:false },
  { name:'飛沫長夜', swift:true, beam:false, barrage:false },
  { name:'琥珀雨帶', swift:false, beam:true, barrage:true },
]
export function weeklyTrial(date = new Date()) {
  const key = periodKey('week',date)
  const week = Math.floor((Date.parse(key+'T00:00:00Z') - Date.UTC(2020,0,6)) / 604800000)
  const seed = Number(key.replaceAll('-','')) ^ 0x71da
  const end = new Date(key+'T12:00:00')
  end.setDate(end.getDate()+6)
  return { ...trials[((week % trials.length) + trials.length) % trials.length], key, end:dateKey(end), seed,
    boss:ROTATION[Math.floor(random(seed)()*CAPTAINS.length)] }
}
export type Trial = ReturnType<typeof weeklyTrial>
export function boardKey(mode: Voyage, period = '') {
  if (typeof mode === 'object') return 'map/'+mode.sector+'/'+mode.depth
  if (mode === 'daily' || mode === 'weekly') return mode+'/'+period
  return mode
}
export function boardName(key: string) {
  const [type,arg,depth] = key.split('/')
  if (type === 'map') return voyageName({sector:Number(arg),depth:Number(depth)})
  if (type === 'sprint' && isSprintKit(arg)) return names.sprint + ' · ' + SPRINT_KITS[arg].name
  return names[type as keyof typeof names] + (arg ? ' · '+arg : '')
}
export function stopwatch(ms: number) {
  const centis = Math.floor(ms / 10)
  return Math.floor(centis/6000) + ':' + String(Math.floor(centis/100)%60).padStart(2,'0') + '.' + String(centis%100).padStart(2,'0')
}
export interface Entry { ms:number; waves:number; kills:number; day:string; cleared:boolean; splits?:number[]; sprintPicks?:string[] }
export interface Records {
  boards: Record<string,Entry[]>
  sprintSegments: Partial<Record<SprintKit, number[]>>
  sprintPlans: Partial<Record<SprintKit, Record<string, Entry>>>
  rushProgress: number
  zenVisits: number
  bestWatch: number
  finds: Record<SalvageKind, number>
  dailyOrders: OrderLedger
}
export const emptyRecords = (): Records => ({ boards:{}, sprintSegments:{}, sprintPlans:{}, rushProgress:0, zenVisits:0, bestWatch:0, finds:{net:0, spool:0, ray:0}, dailyOrders:{} })
export const isSprintBoard = (key: string) => key.startsWith('sprint/') && isSprintKit(key.slice(7))
export const bestSprintPlan = (records: Records, kit: string) =>
  records.boards['sprint/' + kit]?.find(entry => entry.sprintPicks)
export const sprintPlanRecord = (records: Records, kit: SprintKit, picks: readonly string[]) =>
  validSprintPicks(kit, picks) ? records.sprintPlans[kit]?.[picks.join('/')] : undefined
const validKey = /^(rush|zen|standard|(daily|weekly)\/\d{4}-\d{2}-\d{2}|map\/[0-4]\/(10|[0-9]))$/
const whole = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
function retainSprintPlan(records: Records, kit: SprintKit, entry: Entry) {
  const picks = entry?.sprintPicks
  if (!validSprintPicks(kit, picks) || entry.cleared !== true || entry.waves !== SPRINT_WAVES.length ||
    !whole(entry.ms) || !entry.ms || !whole(entry.kills) ||
    typeof entry.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.day)) return
  const plans = records.sprintPlans[kit] ??= {}
  const key = picks.join('/')
  if (plans[key] && plans[key].ms <= entry.ms) return
  const { ms, waves, kills, day } = entry
  const splits = entry.splits
  plans[key] = { ms, waves, kills, day, cleared: true, sprintPicks: [...picks] }
  if (Array.isArray(splits) && splits.length === SPRINT_WAVES.length && splits.at(-1) === ms &&
    splits.every((time, i) => whole(time) && time > (splits[i - 1] ?? 0))) plans[key].splits = [...splits]
}
function retainSprintSegments(records: Records, kit: SprintKit, splits: readonly number[]) {
  if (splits.length !== SPRINT_WAVES.length || !splits.every((ms, i) => whole(ms) && ms > (splits[i - 1] ?? 0))) return
  const previous = records.sprintSegments[kit]
  records.sprintSegments[kit] = splits.map((_, i) => Math.min(sprintSegment(splits, i), previous?.[i] ?? Infinity))
}
function compare(key: string, a: Entry, b: Entry) {
  if (key === 'rush' || isSprintBoard(key)) return a.ms - b.ms
  if (key === 'zen') return b.ms - a.ms || b.kills - a.kills
  return Number(b.cleared)-Number(a.cleared) || b.waves-a.waves || b.kills-a.kills || a.ms-b.ms
}
export function readRecords(raw?: Partial<Records> | null) {
  const r = emptyRecords()
  r.dailyOrders = readOrderLedger(raw?.dailyOrders)
  if (whole(raw?.zenVisits)) r.zenVisits = raw.zenVisits
  if (whole(raw?.bestWatch)) r.bestWatch = raw.bestWatch
  for (const kind of FIND_ORDER) {
    const n = raw?.finds?.[kind]
    if (whole(n)) r.finds[kind] = n
  }
  if (whole(raw?.rushProgress)) r.rushProgress = Math.min(ROTATION.length,raw.rushProgress)
  for (const [kit, times] of Object.entries(raw?.sprintSegments ?? {})) {
    if (isSprintKit(kit) && Array.isArray(times) && times.length === SPRINT_WAVES.length &&
      SPRINT_WAVES.every((_, i) => whole(times[i]) && times[i] > 0)) r.sprintSegments[kit] = [...times]
  }
  for (const [kit, plans] of Object.entries(raw?.sprintPlans ?? {})) {
    if (isSprintKit(kit) && plans) for (const entry of Object.values(plans)) retainSprintPlan(r, kit, entry)
  }
  for (const [key,rows] of Object.entries(raw?.boards ?? {})) {
    const sprint = isSprintBoard(key)
    if (!(validKey.test(key) || sprint) || !Array.isArray(rows)) continue
    const valid = rows.filter(e => e && whole(e.ms) && whole(e.waves) && whole(e.kills) && typeof e.cleared==='boolean'
      && (key!=='rush' || e.cleared) && (!sprint || e.cleared && e.waves === SPRINT_WAVES.length && e.ms > 0)
      && typeof e.day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(e.day))
    if (valid.length) r.boards[key] = valid.sort((a,b)=>compare(key,a,b)).slice(0,10).map(e=>{
      const entry:Entry = {ms:e.ms,waves:e.waves,kills:e.kills,day:e.day,cleared:e.cleared}
      if ((key==='rush' || sprint) && Array.isArray(e.splits) && e.splits.length===(sprint ? SPRINT_WAVES.length : ROTATION.length)
        && e.splits.every((t,i,a)=>whole(t) && t>(a[i-1] ?? 0)) && e.splits.at(-1)===e.ms) entry.splits=e.splits
      const kit = sprint ? key.slice(7) : ''
      if (isSprintKit(kit) && validSprintPicks(kit, e.sprintPicks)) entry.sprintPicks = [...e.sprintPicks]
      return entry
    })
    const kit = key.slice(7)
    if (sprint && isSprintKit(kit)) {
      for (const entry of r.boards[key] ?? []) {
        retainSprintPlan(r, kit, entry)
        if (entry.splits) retainSprintSegments(r, kit, entry.splits)
      }
    }
  }
  return r
}
export function enterRecord(r: Records, key: string, entry: Entry) {
  if (key === 'rush') {
    r.rushProgress = Math.max(r.rushProgress,entry.waves)
    if (!entry.cleared) return
  } else if (isSprintBoard(key) ? !entry.cleared || entry.waves !== SPRINT_WAVES.length || !entry.ms
    : key === 'zen' ? !entry.ms : !entry.kills && !entry.waves) return
  const rows = r.boards[key] ??= []
  const kit = key.slice(7)
  if (isSprintBoard(key) && isSprintKit(kit)) {
    retainSprintPlan(r, kit, entry)
    if (entry.splits?.at(-1) === entry.ms) retainSprintSegments(r, kit, entry.splits)
  }
  const best = !rows.length || compare(key,entry,rows[0]) < 0
  rows.push(entry)
  rows.sort((a,b)=>compare(key,a,b))
  const place = rows.indexOf(entry)+1
  rows.splice(10)
  return { best,place }
}
