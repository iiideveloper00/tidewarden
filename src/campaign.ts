import { Kind } from './encounters'

export type Climate = 'meteor' | 'gravity' | 'mist' | 'storm' | 'undertow'
export interface Sector {
  name: string
  climate: Climate
  weather: string
  tip: string
  alarm: string
  color: string
  sky: [number, number, number]
  kinds: Kind[]
  boss: number
}
export const SECTORS: Sector[] = [
  { name: '燼帆淺灘', climate: 'meteor', weather: '流星雨', tip: '把光核移到金色航線，攔下接連落向塔心的三枚流星。', alarm: '迎向金線攔截',
    color: '#ffbd7c', sky: [126, 53, 26], kinds: [Kind.Skate, Kind.Mote, Kind.Shell, Kind.Fuse], boss: 4 },
  { name: '垂井雙星', climate: 'gravity', weather: '雙星引力', tip: '引力井會拉偏彈道、聚攏暗潮。移到紫環邊緣，貼近敵群開火。', alarm: '靠近井緣迎擊',
    color: '#bf9dff', sky: [84, 40, 138], kinds: [Kind.Shell, Kind.Ray, Kind.Brood, Kind.Borer], boss: 1 },
  { name: '眠藻霧海', climate: 'mist', weather: '失焦霧', tip: '起霧時自動瞄準的距離縮至 96。帶著光核的燈圈貼近敵影。', alarm: '貼近敵影索敵',
    color: '#89dfb5', sky: [34, 108, 91], kinds: [Kind.Mote, Kind.Veil, Kind.Nurse, Kind.Brood], boss: 6 },
  { name: '鳴弧礁帶', climate: 'storm', weather: '電磁風暴', tip: '外圈放電時光核射速減半。把光核收進藍色安全圈，維持火力。', alarm: '收回內圈開火',
    color: '#87cfff', sky: [39, 76, 144], kinds: [Kind.Ray, Kind.Ward, Kind.Lance, Kind.Wing], boss: 5 },
  { name: '倒懸潮眼', climate: 'undertow', weather: '逆潮', tip: '反向潮紋會把外圈暗潮快速推向塔心。趁潮頭抵達前切到外側截擊。', alarm: '優先截擊外圈',
    color: '#ff96ac', sky: [134, 44, 83], kinds: [Kind.Fuse, Kind.Borer, Kind.Ward, Kind.Lance], boss: 7 },
]
export const FINAL_WAVE = 5
export interface Passage { sector: number; depth: number }
export interface CampaignLog { clears: number[]; flags: number[]; keeper: number }
export const emptyLog = (): CampaignLog => ({ clears: SECTORS.map(() => -1), flags: SECTORS.map(() => 0), keeper: 0 })
export const ROUTE_FLAGS = [
  { bit: 1, name: '通航旗', goal: '守過五波並擊破首領', dust: 0 },
  { bit: 2, name: '引燈旗', goal: '同一航次護送兩艘船並通航', dust: 12 },
  { bit: 4, name: '鑄星旗', goal: '帶著守夜人的進化專武通航', dust: 18 },
] as const
export function recordPassage(log: CampaignLog, passage: Passage, escorted: number, evolved: boolean) {
  const { sector, depth } = passage
  const earned = 1 | (escorted >= 2 ? 2 : 0) | (evolved ? 4 : 0)
  const fresh = earned & ~log.flags[sector]
  log.flags[sector] |= earned
  log.clears[sector] = Math.max(log.clears[sector], depth)
  return ROUTE_FLAGS.filter(f => !!(fresh & f.bit))
}
export const sectorOpen = (log: CampaignLog, i: number) => i >= 0 && i < SECTORS.length && (i === 0 || log.clears[i - 1] >= 0)
export const depthLimit = (log: CampaignLog) =>
  Math.min(10, Math.max(log.clears.filter(d => d >= 0).length, Math.max(-1, ...log.clears) + 1))
export const nextSector = (log: CampaignLog) => {
  const first = log.clears.indexOf(-1)
  return first < 0 ? SECTORS.length - 1 : first
}
export const DEPTH_RULES = [
  ['急流', '一般暗潮游速提高 12%。'],
  ['薄補給', '波間修復量減半。'],
  ['群游', '每波來敵數增加 18%。'],
  ['漏潮', '擊破蓄潮量減少 20%。'],
  ['疾矢', '敵彈飛行速度提高 20%。'],
  ['薄殼', '出航耐久上限減少 18%。'],
  ['雙印', '從第一波起，每波有兩隻菁英。'],
  ['短拍', '連擊接續時間縮短至 1.8 秒。'],
  ['深甲', '終點首領的耐久增加 40%。'],
  ['長夜', '兩次潮象之間的平靜期從五秒縮為兩秒。'],
] as const
export const KEEPERS = [
  { name: '岬青', role: '引燈員', weapon: 'pierce', trait: 'relief', passive: '拾燈', effect: '波間修復時額外回復 4 點耐久。', color: '#83ead6', unlock: '初次靠港即可出航。' },
  { name: '銅穗', role: '鑄礁師', weapon: 'blast', trait: 'afterglow', passive: '餘溫', effect: '每次星潮爆發回復 10 點耐久。', color: '#ffbe7e', unlock: '累計擊破 60 隻暗潮。' },
  { name: '芙隱', role: '霧網師', weapon: 'drone', trait: 'beekeeper', passive: '引蜂', effect: '巡航蜂機射擊間隔縮短 30%。', color: '#c0a8ff', unlock: '通過垂井雙星。' },
  { name: '朔弦', role: '聽雷員', weapon: 'arc', trait: 'conductor', passive: '收電', effect: '每攔下一枚敵彈，額外獲得 5% 潮汐。', color: '#9acfff', unlock: '通過鳴弧礁帶。' },
] as const
export function keeperOpen(log: CampaignLog, kills: number, id: number) {
  return [true, kills >= 60, log.clears[1] >= 0, log.clears[3] >= 0][id] === true
}
export function readLog(value: Partial<CampaignLog> | null | undefined, kills: number): CampaignLog {
  const log = emptyLog()
  for (let i = 0; i < SECTORS.length; i++) {
    const best = value?.clears?.[i]
    if (typeof best !== 'number' || !Number.isInteger(best) || best < 0) break
    log.clears[i] = Math.min(10, best)
    const flags = value?.flags?.[i]
    log.flags[i] = 1 | (typeof flags === 'number' && Number.isInteger(flags) && flags >= 0 && flags <= 7 ? flags : 0)
  }
  if (typeof value?.keeper === 'number' && keeperOpen(log, kills, value.keeper)) log.keeper = value.keeper
  return log
}
