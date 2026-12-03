import { blankJournal, MEDALS, readJournal, type Journal } from './journal'
import { SPECIES, CAPTAINS } from './encounters'
import { emptyLog, readLog, SECTORS, type CampaignLog } from './campaign'
import { random, dateKey, isDateKey } from './calendar'
import { emptyRecords, readRecords, type Records } from './voyages'
import { readTideBook, readWatchScore, type WatchScore } from './watch-record'

export { random, dateKey } from './calendar'
export const TAU = Math.PI * 2
const variants = [
  {
    name: '迅流夜航',
    text: '暗潮移速提高 18%，光核射速提高 15%。',
    speed: 1.18,
    fire: 1.15,
    hull: 1,
    tide: 1,
    count: 1,
  },
  {
    name: '薄霧共鳴',
    text: '燈塔耐久降低 20%，潮汐累積提高 50%。',
    speed: 1,
    fire: 1,
    hull: 0.8,
    tide: 1.5,
    count: 1,
  },
  {
    name: '群星逆流',
    text: '來襲數量提高 25%，潮汐累積提高 30%。',
    speed: 1,
    fire: 1,
    hull: 1,
    tide: 1.3,
    count: 1.25,
  },
  {
    name: '靜海回聲',
    text: '暗潮移速降低 14%，來襲數量提高 35%。',
    speed: 0.86,
    fire: 1,
    hull: 1,
    tide: 1,
    count: 1.35,
  },
  {
    name: '灼光潮汐',
    text: '光核射速提高 30%，燈塔耐久降低 25%。',
    speed: 1,
    fire: 1.3,
    hull: 0.75,
    tide: 1,
    count: 1,
  },
]
export function daily(key = dateKey()) {
  const seed = Number(key.replaceAll('-', ''))
  return { key, seed, ...variants[Math.floor(random(seed ^ 92341)() * variants.length)] }
}
export type Family = 'beam' | 'field' | 'hull'
export const RARITIES = { common: '常規', rare: '稀有', stellar: '星耀', evolved: '黃金進化' } as const
export interface Card {
  id: string
  name: string
  family: Family
  icon: string
  desc: string
  rarity: keyof typeof RARITIES
}
const cards: [string, string, Family, string, string][] = [
  ['power', '聚焦透鏡', 'beam', 'aim', '光彈基礎傷害提高 28%。'],
  ['tempo', '脈衝振盪', 'beam', 'activity', '加快光核、伴星與蜂群的射擊節奏。'],
  ['split', '稜鏡分光', 'beam', 'split', '主光核每級多射一枚，彈束越寬，單發傷害越低。伴星最多散射三枚。'],
  ['pierce', '穿星光束', 'beam', 'bolt', '每枚光彈可多穿透一個目標。'],
  ['seek', '獵潮導引', 'beam', 'aim', '光彈轉向鄰近暗潮，每級提高追蹤力。'],
  ['core', '雙星軌道', 'field', 'orbit', '新增一顆自動射擊的伴星。裝配分光時，伴星將火力分給各枚光彈。'],
  ['well', '引力井', 'field', 'orbit', '定期在敵群中生成引力井，拖慢並聚集暗潮。'],
  ['arc', '連鎖閃電', 'field', 'bolt', '光彈命中時有機率連鎖放電，每級增加跳數。'],
  ['slow', '緩時星域', 'field', 'time', '週期性減緩全場暗潮與敵彈，疊加延長效果。'],
  ['shield', '護盾環', 'hull', 'shield', '增加一格護盾，每 10 秒回充一格。破盾後再擋住 0.18 秒內的連續傷害。'],
  ['drone', '追蹤蜂群', 'field', 'swarm', '多一架環塔巡航、獨立射擊的無人機。'],
  ['blast', '熾光爆彈', 'beam', 'sun', '命中時引發小範圍爆炸，疊加擴大半徑。'],
  ['crit', '星芒瞄準', 'beam', 'cross', '提高暴擊率，暴擊造成雙倍傷害。'],
  ['speed', '光軌加速', 'beam', 'wave', '提高光彈飛行速度與射程。'],
  ['mass', '重晶彈芯', 'beam', 'gem', '增大光彈及碰撞範圍，附加固定傷害。'],
  ['echo', '回聲齊射', 'beam', 'layers', '每隔數輪追加一次齊射，疊加縮短間隔。'],
  ['push', '反衝潮壓', 'field', 'wind', '光彈將暗潮推離燈塔，疊加提高推力。'],
  ['repair', '潮間修復', 'hull', 'plus', '立即修復 14 點耐久。此後每次波間修復，每級多回復 7 點。'],
  ['hull', '礁岩裝甲', 'hull', 'shield', '提高耐久上限 26 點並修復同等耐久。'],
  ['tide', '潮汐虹吸', 'field', 'wave', '每次擊破累積更多潮汐，更快蓄滿爆發。'],
  ['nova', '超新星爐', 'field', 'sun', '星潮爆發對首領造成更高傷害，並修復燈塔。'],
  ['blade', '光刃環流', 'hull', 'orbit', '擴大光核攔截半徑，強化近身撞擊傷害。'],
  ['mend', '星屑再生', 'hull', 'plus', '每擊破五隻暗潮，每級恢復 3 點耐久。'],
  ['wake', '潮痕放射', 'field', 'activity', '光核定期釋出衝擊環，傷害周圍暗潮。'],
]
const rare = new Set(['split', 'seek', 'well', 'slow', 'drone', 'blast', 'wake'])
const stellar = new Set(['core', 'arc', 'nova'])
export const CARDS: Card[] = cards.map(([id, name, family, icon, desc]) => ({
  id, name, family, icon, desc, rarity: stellar.has(id) ? 'stellar' : rare.has(id) ? 'rare' : 'common',
}))
export const FAMILIES = { beam: '光束', field: '星域', hull: '守備' }
export interface Evolution extends Card {
  base: string
  partner: string
}
const recipes = [
  ['prism', '萬向星梭', 'split', 'seek', '六枚星梭分頭鎖敵。目標稀少時，多餘星梭會集中追擊。'],
  ['return', '返航貫星針', 'pierce', 'mass', '穿透針飛出後折返塔心，返程可再擊中同一目標。'],
  ['quake', '雙震礁炮', 'blast', 'push', '爆點留下金色震核，稍後再爆一次，將暗潮向外推開。'],
  ['storm', '岔流雷網', 'arc', 'well', '每次命中都會連鎖放電，首個節點另分出一條電弧。'],
  ['hive', '剪翼蜂巢', 'drone', 'echo', '每架蜂機改以雙翼交叉射擊，兩翼的追蹤彈在目標處會合。'],
  ['undertow', '回瀾潮環', 'wake', 'slow', '光核放射後，塔心再推出冰環，使圈內暗潮短暫定身。'],
  ['razor', '彗尾刃輪', 'blade', 'speed', '光核撞擊時旋出六枚刃片，掃過身後與兩翼的暗潮。'],
  ['ember', '餘燼潮爐', 'nova', 'tide', '爆發之後再引發兩次全場餘震，各削去首領最大耐久的 5%。'],
]
export const EVOLUTIONS: Evolution[] = recipes.map(([id, name, base, partner, desc]) => {
  const card = CARDS.find(c => c.id === base)!
  return { id, name, base, partner, desc, icon: card.icon, family: card.family, rarity: 'evolved' }
})
export const cardName = (id: string) => CARDS.find(c => c.id === id)!.name
export const CORES = [
  { name: '晨汐', color: '#63ffdf', cost: 0, desc: '冷白晶心，環繞著青綠的潮光。' },
  { name: '日珀', color: '#ffbe67', cost: 60, desc: '橙金色的晶格，封存了初升的恆星。' },
  { name: '紫極', color: '#c39aff', cost: 120, desc: '紫晶稜面，折射出遙遠星域的微光。' },
  { name: '緋月', color: '#ff86ac', cost: 200, desc: '玫紅色的核心，在暗潮裡留下暖色光軌。' },
  { name: '潮金', color: '#ffdf89', cost: 0, desc: '兩道金弧托起琥珀星芒。達成十二連擊後取得。', medal: '金潮一線' },
  { name: '月帷', color: '#9fbaff', cost: 0, desc: '月白晶心穿行於靛藍雙翼間。登錄三種進化時取得。', medal: '月帷裁光' },
]
export const TALENTS = [
  { id: 'armor', name: '加固塔基', icon: 'shield', cost: 12, desc: '每級增加 12 點初始耐久。', parent: '' },
  { id: 'focus', name: '聚焦校準', icon: 'aim', cost: 14, desc: '每級增加 8% 基礎傷害。', parent: '' },
  {
    id: 'salvage',
    name: '星塵採集',
    icon: 'gem',
    cost: 18,
    desc: '每級增加 12% 結算星塵。',
    parent: 'armor',
  },
  {
    id: 'charge',
    name: '蓄潮導管',
    icon: 'wave',
    cost: 20,
    desc: '每級增加 8% 潮汐獲取量。',
    parent: 'focus',
  },
  {
    id: 'regen',
    name: '自癒礁岩',
    icon: 'plus',
    cost: 26,
    desc: '每級在波次間修復 3 點耐久。',
    parent: 'salvage',
  },
  {
    id: 'cadence',
    name: '極光振頻',
    icon: 'activity',
    cost: 28,
    desc: '每級提高 5% 初始射速。',
    parent: 'charge',
  },
  { id: 'ballast', name: '沉礁壓艙', icon: 'shield', cost: 23, desc: '每級減少 4% 塔身所受傷害。', parent: 'armor' },
  { id: 'cache', name: '拆箱巧手', icon: 'archive', cost: 27, desc: '每級使每個寶箱多帶回 1 星塵。', parent: 'salvage' },
  { id: 'magnet', name: '引晶浮標', icon: 'orbit', cost: 19, desc: '每級擴大 7 單位的掉落物吸取範圍。', parent: 'salvage' },
  { id: 'patch', name: '補燈匠藝', icon: 'plus', cost: 27, desc: '拾取修復晶或寶箱時，每級額外修復 2 點。', parent: 'regen' },
  { id: 'guard', name: '啟航護符', icon: 'crystal', cost: 32, desc: '出航時每級額外攜帶一格消耗型護盾。', parent: 'ballast' },
  { id: 'refit', name: '礁甲鉚釘', icon: 'layers', cost: 30, desc: '裝上礁岩裝甲時，每級多增加 4 點耐久及上限。', parent: 'regen' },
  { id: 'lens', name: '望星刻線', icon: 'cross', cost: 22, desc: '每級使友方光彈的暴擊率增加 2 個百分點。', parent: 'focus' },
  { id: 'swift', name: '順風尾翼', icon: 'wind', cost: 20, desc: '每級提高 5% 友方彈體初速。', parent: 'cadence' },
  { id: 'edge', name: '碰星稜角', icon: 'split', cost: 23, desc: '每級增加 2 點光核撞擊傷害。', parent: 'lens' },
  { id: 'signal', name: '延音信標', icon: 'activity', cost: 28, desc: '每級延長 0.2 秒連擊接續時間。', parent: 'cadence' },
  { id: 'reserve', name: '預充潮室', icon: 'wave', cost: 21, desc: '出航時每級預充 5% 潮汐。', parent: 'charge' },
  { id: 'ignite', name: '灼冕星爐', icon: 'sun', cost: 36, desc: '每級使爆發額外削去首領最大耐久的 1.5%。', parent: 'reserve' },
]
export interface Save {
  bestTide?: WatchScore
  tideBook: WatchScore[]
  pinnedTide?: number
  records: Records
  journal: Journal
  campaign: CampaignLog
  dust: number
  best: number
  kills: number
  runs: number
  skin: number
  skins: number[]
  talents: Record<string, number>
  muted: boolean
  volume: number
  musicVolume: number
  effectsVolume: number
  shake: boolean
  effects: boolean
  quality: 'auto' | 'balanced' | 'low'
  haptics: boolean
  doubleTap: boolean
  intensity: number
  colorAssist: boolean
  quietLight: boolean
  typeSize: 'standard' | 'large' | 'larger'
  training: 'new' | 'skipped' | 'complete'
  control: 'relative' | 'offset' | 'direct'
  dragSpeed: 'steady' | 'standard' | 'swift'
  hand: 'left' | 'right'
  dailyKey: string
  dailyBest: number
}
export const SAVE_KEY = 'tidewarden.harbor.v1'
export function readSave(): Save {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const base: Save = {
    bestTide: undefined,
    tideBook: [],
    records: emptyRecords(),
    journal: blankJournal(),
    campaign: emptyLog(),
    dust: 0,
    best: 0,
    kills: 0,
    runs: 0,
    skin: 0,
    skins: [0],
    talents: {},
    muted: false,
    volume: 0.55,
    musicVolume: 0.55,
    effectsVolume: 0.55,
    shake: true,
    effects: true,
    quality: 'auto',
    haptics: true,
    doubleTap: true,
    intensity: reduced ? 0 : 0.75,
    colorAssist: false,
    quietLight: reduced,
    typeSize: 'standard',
    training: 'new',
    control: 'relative',
    dragSpeed: 'standard',
    hand: 'right',
    dailyKey: '',
    dailyBest: 0,
  }
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    const v = JSON.parse(raw || '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return base
    if (raw) base.control = 'direct'
    for (const key of ['dust', 'best', 'kills', 'runs', 'dailyBest'] as const)
      if (Number.isSafeInteger(v[key]) && v[key] >= 0) base[key] = v[key]
    for (const key of ['muted', 'shake', 'effects', 'haptics', 'colorAssist', 'quietLight', 'doubleTap'] as const)
      if (typeof v[key] === 'boolean') base[key] = v[key]
    if (v.typeSize === 'large' || v.typeSize === 'larger') base.typeSize = v.typeSize
    if (v.quality === 'balanced' || v.quality === 'low') base.quality = v.quality
    if (v.training === 'skipped' || v.training === 'complete' || v.training === 'new') base.training = v.training
    else if (base.runs || base.kills || base.best) base.training = 'skipped'
    if (Number.isFinite(v.intensity)) base.intensity = Math.min(1, Math.max(0, v.intensity))
    if (v.control === 'relative' || v.control === 'offset' || v.control === 'direct') base.control = v.control
    if (v.dragSpeed === 'steady' || v.dragSpeed === 'swift') base.dragSpeed = v.dragSpeed
    if (v.hand === 'left' || v.hand === 'right') base.hand = v.hand
    if (Number.isFinite(v.volume)) base.volume = Math.min(1, Math.max(0, v.volume))
    for (const key of ['musicVolume', 'effectsVolume'] as const)
      base[key] = Number.isFinite(v[key]) ? Math.min(1, Math.max(0, v[key])) : base.volume
    if (Array.isArray(v.skins)) base.skins = [0, ...CORES.map((_,i) => i).slice(1).filter((i) => v.skins.includes(i))]
    for (const t of TALENTS) {
      const raw = v.talents?.[t.id]
      const level = typeof raw === 'string' ? Number(raw) : raw
      base.talents[t.id] = Number.isFinite(level) ? Math.min(5, Math.max(0, Math.floor(level))) : 0
    }
    if (isDateKey(v.dailyKey)) base.dailyKey = v.dailyKey
    base.campaign = readLog(v.campaign, base.kills)
    base.records = readRecords(v.records)
    base.bestTide = readWatchScore(v.bestTide)
    base.tideBook = readTideBook(v.tideBook, base.bestTide)
    base.bestTide = base.tideBook[0]
    if (base.tideBook.some(tide => tide.seed === v.pinnedTide)) base.pinnedTide = v.pinnedTide
    base.journal = readJournal(v.journal, new Set([
      ...SPECIES.map(s => 'tide/' + s.art), ...CAPTAINS.map((_, i) => 'boss/' + i),
      ...CARDS.map(c => 'card/' + c.id), ...EVOLUTIONS.map(c => 'evo/' + c.id),
    ]))
    if (!v.journal) {
      base.campaign.clears.forEach((depth, i) => {
        if (depth >= 0) base.journal.seen.push('boss/' + SECTORS[i].boss)
      })
    }
    for (const medal of MEDALS) {
      if (medal.skin !== undefined && base.journal.awards.includes(medal.id) && !base.skins.includes(medal.skin))
        base.skins.push(medal.skin)
    }
    if (base.skins.includes(v.skin)) base.skin = v.skin
  } catch {
    /* Fresh profile if browser storage is unavailable. */
  }
  return base
}
export function persist(v: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(v))
    return true
  } catch {
    return false
  }
}
