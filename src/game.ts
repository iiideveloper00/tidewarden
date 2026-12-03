import type { Battery, Report, Weapon } from './journal'
import { CARDS, EVOLUTIONS, daily, random, TAU, type Card, type Evolution, type Family, type Save } from './data'
import { AFFIXES, AFFIX_IDS, bossAt, ROTATION, frontAt, Kind, SPECIES } from './encounters'
import { enemy, stepEnemy, type Enemy } from './enemy-behavior'
import { center, clamp, CX, CY, d2, Grid, H, Pool, W, type Point } from './space'
import type { Soundscape } from './audio'
import { Haptics } from './haptics'
import { FINAL_WAVE, KEEPERS, SECTORS, type Passage } from './campaign'
import { FOG_REACH, SAFE_ORBIT, Weather } from './weather'
import { FrameQuality } from './frame-quality'
import { weeklyTrial, TRIAL_WAVES, type Trial, type Voyage } from './voyages'
import { LanternSea } from './lanterns'
import { creaturePose } from './creature-art'
import { PilotLights, WICK_DUST } from './pilot-lights'
import { FIND_DUST, FINDS, offerFor, Salvage } from './salvage'
import { BREACH_MULTIPLIER, BREACH_RIPOSTE_EXTENSION, BREACH_WINDOW, COUNTER_FLASH, COUNTER_REACH, INTERCEPT_BONUS, INTERCEPT_TARGET, INTERCEPT_WINDOW, REPAIR_AMOUNT, REPAIR_RADIUS, counterSweeps, inCounterArc, type CounterArc } from './interception'
import { HOSTILE_SLOW_RATE, PRECISION_BONUS, PRECISION_FLASH, REPAIR_WARD_DURATION, relayArrival, SWITCH_BONUS, SWITCH_WINDOW, TIDE_RESERVE_MAX, hullArrival, isPrecisionIntercept, switchesLane } from './interception'
import { WATCH_LOG_LIMIT } from './watch-record'
import { OATH_DUST, OATHS, type OathId, type WatchOath } from './watch-oath'
import { SPRINT_BOSS, SPRINT_KITS, SPRINT_SEED, SPRINT_WAVES, sprintPracticeKey, sprintPracticeLoadout, type SprintKit, type SprintWave } from './sprint'
import { RELAY_CAPACITY, RELAY_COLOR, RELAY_COST, RELAY_DURATION, RELAY_RADIUS, RELAY_REFUND, RELAY_PARTIAL_REFUND, RELAY_SHIFT_EXTENSION, type RelayLight } from './relay'
export { WATCH_LOG_LIMIT } from './watch-record'
export type { Voyage } from './voyages'

export type Phase = 'battle' | 'upgrade' | 'over' | 'victory'
export const HULL_CAUSES = { shot: '敵彈', impact: '撞塔', fuse: '自爆', drain: '汲取' } as const
type HullCause = keyof typeof HULL_CAUSES
export type HullDamage = Partial<Record<HullCause, number>>
const EMERGENCY_TIDE_COST = 80
const AFTERWAVE_SECONDS = 1.8
export const OPENING_RIPOSTE_WINDOW = 6
export const VANGUARD_WINDOW = 5
const PILOT_APPROACH_SECONDS = 3.2
export const AFTERWAVE_RESERVE = 4
export type { Enemy } from './enemy-behavior'
function shot() {
  return {
    alive: false,
    weapon: 'shot' as Weapon,
    vanguard: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    damage: 0,
    r: 0,
    enemy: false,
    pierce: 0,
    hits: [] as number[],
    homing: 0,
    steer: 0,
    returning: false, canReturn: false, lockId: 0,
  }
}
function particle() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, size: 0, color: '', kind: 0 }
}
function label() {
  return { alive: false, x: 0, y: 0, life: 0, text: '', color: '' }
}
function line() {
  return { alive: false, x: 0, y: 0, tx: 0, ty: 0, life: 0, color: '' }
}
function ring() {
  return { alive: false, x: 0, y: 0, r: 0, end: 0, life: 0, max: 0, color: '' }
}
function shard() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, life: 0, max: 0,
    sprite: '', pose: 0, part: 0, size: 0, gravity: 0 }
}
type Loot = 'chest' | 'tide' | 'repair'
type Pulse = 'quake' | 'undertow' | 'ember'
export type Result = Report
const CYAN = '#61ffdb',
  GOLD = '#ffd283',
  PINK = '#ff879f',
  PURPLE = '#c290ff'
const variantBase = { speed: 1, fire: 1, hull: 1, tide: 1, count: 1 }
const beamDeck = CARDS.filter(card => card.family === 'beam')
const beamRecipes = EVOLUTIONS.filter(recipe => recipe.family === 'beam' && beamDeck.some(card => card.id === recipe.partner))
export const CLEAN_TIDE = 18
export const PURSUIT_TIDE = 8
const PURSUIT_WINDOW = 4
const PURSUIT_ORBIT = 112
const PURSUIT_ALIGNMENT = Math.cos(Math.PI / 6)
export const WATCH_WARD_COST = 25
const WATCH_WARD_WINDOW = 1.25
export const SURGE_DUST = 8
export const SURGE_CLEAN_DUST = 4
export const CROSSFIRE_DUST = 14
export const CROSSFIRE_CLEAN_DUST = 8
export type SurgeOrder = 'rapid' | 'crossfire'
export const SURGE_PRECISION = { rapid: 1, crossfire: 2 }
export interface WatchEntry {
  wave: number
  seconds: number
  combatSeconds?: number
  kills: number
  loss: number
  damage: HullDamage
  emergencyRepair?: boolean
  vanguard?: 'ready' | 'fired' | 'expired'
  afterwave?: {
    blocks: number; reserve: number; pilot: boolean; openingArrow?: boolean
    missedArrow?: 'damage' | 'precision'
  }
  blocks: number
  precision: number
  laneSwitches?: number
  counterSwept?: number
  sealBursts?: number
  sealRepairs?: number
  switchTide?: number
  riposteHits: number
  breaches: number
  breachBursts: number
  relayCatches?: number
  relayRefund?: number
  relayArrow?: boolean
  relayLink?: boolean
  pursuit?: { tide: number } | 'missed'
  watchWard?: 'blocked' | 'cast'
  wardBlocks?: number
  card?: string
  order?: SurgeOrder
  dust: number
  salvage?: { name: string; stage: Salvage['stage'] }
  pilot?: PilotLights['stage']
  opening?: { order: OpeningOrder; value: number }
  oath?: WatchOath
  cleared: boolean
}
export const CLEAN_WAVES = 2
export const OVERDRIVE_STEP = 8
export const RIPOSTE_WINDOW = 4
const RIPOSTE_CAPACITY = 2
export const RIPOSTE_COLOR = '#a5ffda'
export const OPENING_COST = 20
export const OPENING_RUSH_SECONDS = 12
export const OPENING_RUSH_RATE = 1.5
export const OPENING_GUARD = 20
export type OpeningOrder = 'rush' | 'guard'

export const OVERDRIVE_DURATION = 3
export const OVERDRIVE_RATE = 1.3
export const OVERDRIVE_BLOCK_TIME = 0.45
export const BURST_REFUND_CAP = 18
export const SEAL_REFUND = 12
const SEAL_BOSS_DAMAGE = 0.06
const SEAL_REPAIR_BONUS = 6
const SEAL_REPAIR_REACH = 36
export const PRECISION_COMBO_TIME = 0.7
export const COMBO_RELAY_TIME = 1.25

export class Game {
  readonly quality = new FrameQuality()
  get renderTier() {
    const ceiling = this.save.quality === 'low' ? 0 : this.save.quality === 'balanced' ? 1 : 2
    return Math.min(ceiling, this.quality.tier)
  }
  get effectTier() { return this.save.effects ? this.renderTier : 0 }
  evolutionMask = 0
  readonly enemies = new Pool(enemy, 420, 100)
  readonly bullets = new Pool(shot, 1100, 180)
  readonly sparks = new Pool(particle, 850, 250)
  readonly labels = new Pool(label, 48, 16)
  readonly bolts = new Pool(line, 95)
  readonly rings = new Pool(ring, 40)
  readonly shards = new Pool(shard, 128, 40)
  readonly drops = new Pool(() => ({ alive: false, x: 0, y: 0, kind: 'chest' as Loot, age: 0, value: 0, core: undefined as Point | undefined }), 80)
  readonly pulses = new Pool(() => ({ alive: false, x: 0, y: 0, kind: 'quake' as Pulse, delay: 0, damage: 0 }), 80)
  readonly haptics = new Haptics()
  readonly grid = new Grid<Enemy>()
  readonly targets: Enemy[] = []
  readonly secondary: Enemy[] = []
  private readonly locks: Enemy[] = []
  private readonly arcVisited: number[] = []
  readonly cores: Point[] = []
  readonly drones: Point[] = []
  readonly levels: Record<string, number> = {}
  readonly variant: typeof variantBase
  readonly seed: number
  readonly dailyKey: string
  readonly trial?: Trial
  readonly sea?: LanternSea
  readonly splits: number[] = []
  barrageIn = 4
  barrageAngle = 0
  readonly passage?: Passage
  readonly weather?: Weather
  readonly keeper?: (typeof KEEPERS)[number]
  readonly signature?: Evolution
  pilot?: PilotLights
  escorted = 0
  wicks = 0
  forgedPart?: Card
  salvage?: Salvage
  trackedRecipe?: string
  takeSignal = false
  private surgeOrder?: SurgeOrder
  private activeSurge?: SurgeOrder
  private crossfireSide = 0
  private roamingEntryAngle?: number
  private vanguardAngle?: number
  private vanguardFired = false
  get vanguardStatus() {
    if (this.vanguardFired) return 'fired'
    if (this.vanguardAngle !== undefined) return this.waveTime < VANGUARD_WINDOW ? 'ready' : 'expired'
  }
  get vanguardBearing() { return this.vanguardStatus === 'ready' ? this.vanguardAngle : undefined }
  aimsAtReinforcement() {
    const bearing = this.reinforcementAngle
    return bearing !== undefined && Math.cos(bearing - this.targetAngle) >= Math.cos(Math.PI / 8)
  }
  armVanguard() {
    if (this.waveTime !== 0 || this.vanguardAngle !== undefined || !this.aimsAtReinforcement()) return false
    this.vanguardAngle = this.reinforcementAngle
    return true
  }
  get surge() { return !!this.activeSurge }
  get waveOrder() { return this.activeSurge }
  get crossfire() { return this.activeSurge === 'crossfire' || this.mode === 'sprint' && this.wave === 2 }
  get crossfireAngle() { return this.frontAngle + this.crossfireSide * Math.PI }
  private hasOpeningFront(wave: number) {
    return this.mode === 'sprint' ? wave <= 2 : !!this.passage && (wave === 2 || wave === 4)
  }
  private entryAngle(index: number) {
    if (this.crossfire) return this.crossfireAngle
    if (this.mode === 'sprint' && this.wave === 1) return this.frontAngle
    if (index < 3 && this.hasOpeningFront(this.wave)) return this.frontAngle
    if (index % 9 < 6 && frontAt(this.wave))
      return this.frontAngle + (Math.floor(index / 9) % 2) * Math.PI
  }
  get incomingAngle() {
    if (!this.canCounterCurrent || this.phase !== 'battle' || !this.budget) return
    if (this.crossfire || this.spawnTime <= this.reinforcementWindow) return this.entryAngle(this.spawned)
  }
  get reinforcementWindow() { return this.canSweepCounter && this.spawned > 0 ? 1.35 : 0.8 }
  get reinforcementAngle() {
    if (!this.canCounterCurrent || this.phase !== 'battle' || !this.budget) return
    const directed = this.incomingAngle
    if (directed !== undefined || this.spawnTime > this.reinforcementWindow) return directed
    if (this.roamingEntryAngle !== undefined) return this.roamingEntryAngle
    const rng = this.encounters.fork()
    this.rollGroup(rng)
    const { x, y } = this.spawnPoint(rng)
    return this.roamingEntryAngle = Math.atan2(y - CY, x - CX)
  }
  private pursuit?: { target: Enemy; id: number; until: number }
  private pursuitAttempted = false
  pursuitReward?: number
  pursuitFlashUntil = 0
  get pursuitTime() {
    const mark = this.pursuit
    return this.phase === 'battle' && mark?.target.alive && mark.target.id === mark.id
      ? Math.max(0, mark.until - this.waveTime) : 0
  }
  get pursuitTarget() { return this.pursuitTime > 0 ? this.pursuit?.target : undefined }
  get pursuitBearing() {
    if (!this.canSweepCounter || !this.spawned || this.boss?.alive || this.pursuitReward !== undefined || this.pursuitTime)
      return
    return this.reinforcementAngle
  }
  get pursuitAligned() {
    const angle = this.pursuitBearing
    return angle !== undefined && this.radius >= PURSUIT_ORBIT && Math.cos(this.angle - angle) >= PURSUIT_ALIGNMENT
  }
  get pursuitOutcome() {
    return this.pursuitReward !== undefined ? { tide: this.pursuitReward } : this.pursuitAttempted ? 'missed' : undefined
  }
  surgeClears = 0
  surgeDust = 0
  crossfireClears = 0
  waveSurgeDust = 0
  get surgePrecisionTarget() {
    return this.activeSurge ? SURGE_PRECISION[this.activeSurge] : 0
  }
  get surgeBonus() {
    return this.surge ? this.hullLoss === 0 ? 'clean'
      : this.wavePrecisionBlocks >= this.surgePrecisionTarget ? 'precision' : undefined : undefined
  }
  get surgeOffer() {
    return this.mode === 'standard' && this.wave >= 2 && !this.signalOffer && this.captainAt(this.wave + 1) === undefined
  }
  get surgeQueued() { return !!this.surgeOrder }
  isSurgeQueued(order: SurgeOrder) { return this.surgeOrder === order }
  toggleSurge(order: SurgeOrder = 'rapid') {
    if (this.phase !== 'upgrade' || !this.surgeOffer) return false
    this.surgeOrder = this.isSurgeQueued(order) ? undefined : order
    return true
  }
  acceptedSignals = 0
  readonly finds = { net: 0, spool: 0, ray: 0 }
  queuedOpening?: OpeningOrder
  opening?: OpeningOrder
  openingGuard = 0
  openingAbsorbed = 0
  openingVolleys = 0
  vouchers = 0
  resupplied?: Family
  hullLoss = 0
  hullDamage: HullDamage = {}
  hullHit?: { angle: number; until: number }
  emergencyRepairUsed = false
  cleanStreak = 0
  bestClean = 0
  cleanTide = 0
  waveCleanTide = 0
  waveCleanReserve = 0
  get earnsCleanTide() { return this.mode === 'standard' || !!this.passage }
  get canCounterCurrent() { return this.mode === 'standard' || this.mode === 'sprint' || !!this.passage }
  relay?: RelayLight
  relayCatches = 0
  relayRefund = 0
  relayArrow = false
  relayLink = false
  relayLinkFlash = 0
  private relayLane?: { angle: number; until: number }
  get relayLinkTime() { return this.relayLane ? Math.max(0, this.relayLane.until - this.time) : 0 }
  canLinkRelay(round: { vx: number; vy: number }, delay = 0) {
    return !!this.relayLane && this.relayLinkTime > delay &&
      switchesLane(this.relayLane.angle, round.vx, round.vy)
  }
  get hasRelayBonuses() { return this.mode === 'standard' || !!this.passage }
  get relayPlacementForecast() {
    const shift = this.canShiftRelay
    if (!this.hasRelayBonuses || (!shift && !this.canPlaceRelay) || this.weather?.active('gravity')) return
    const { x, y } = this.cores[0]
    const lamp = { x, y, remaining: shift ? this.shiftedRelayTime : RELAY_DURATION }
    const slots = this.relay?.capacity ?? RELAY_CAPACITY
    let count = 0
    const slow = Math.max(0, this.slow)
    for (const p of this.bullets.items) {
      if (!p.alive || !p.enemy || !Number.isFinite(relayArrival(p, lamp, RELAY_RADIUS, slow))) continue
      if (++count === slots) break
    }
    return count
  }
  relayPlaced = false
  relayShifted = false
  private comboRelay = 0
  carryingCombo = false
  get canPlaceRelay() {
    return this.phase === 'battle' && this.canCounterCurrent && !this.relayPlaced &&
      this.tide >= RELAY_COST && !this.finishingPassage
  }
  placeRelay() {
    if (!this.canPlaceRelay) return false
    const { x, y } = this.cores[0]
    this.tide -= RELAY_COST
    this.relayPlaced = true
    this.relay = { x, y, remaining: RELAY_DURATION, capacity: RELAY_CAPACITY }
    this.audio.play('relay', x)
    this.ripple(x, y, RELAY_RADIUS, RELAY_COLOR)
    return true
  }
  get canShiftRelay() {
    return this.phase === 'battle' && !!this.relay && !this.relayShifted &&
      d2(this.relay, this.cores[0]) >= RELAY_RADIUS ** 2 && !this.finishingPassage
  }
  get shiftedRelayTime() {
    return this.relay ? Math.min(RELAY_DURATION, this.relay.remaining + RELAY_SHIFT_EXTENSION) : 0
  }
  useRelay() {
    const light = this.relay
    if (!light) return this.placeRelay()
    if (!this.canShiftRelay) return false
    this.ripple(light.x, light.y, RELAY_RADIUS, RELAY_COLOR, 0.25)
    const { x, y } = this.cores[0]
    light.x = x
    light.y = y
    light.remaining = this.shiftedRelayTime
    this.relayShifted = true
    this.audio.play('relayShift', x)
    this.ripple(x, y, RELAY_RADIUS, RELAY_COLOR)
    return true
  }
  private overdriveUntil = 0
  overdrives = 0
  private waveStartOverdrives = 0
  get waveOverdrives() { return this.overdrives - this.waveStartOverdrives }
  get overdriveTime() { return Math.max(0, this.overdriveUntil - this.time) }
  private breachUntil = 0
  get bossBreach() { return this.boss?.alive ? Math.max(0, this.breachUntil - this.time) : 0 }
  counterCurrent?: CounterArc
  surgeSeal = false
  sealBursts = 0
  sealRepairs = 0
  counterSwept = 0
  counterLastSweep = 0
  get canSweepCounter() { return this.canCounterCurrent && (this.mode === 'standard' || !!this.passage) }
  get counterReach() { return this.weather?.active('mist') ? FOG_REACH : COUNTER_REACH }

  get trackingStragglers() {
    return !this.sea && this.budget === 0 && !this.boss?.alive && this.phase === 'battle'
  }
  get lastStraggler() {
    if (!this.trackingStragglers) return
    let last: Enemy | undefined
    for (const e of this.enemies.items) {
      if (!e.alive) continue
      if (last) return
      last = e
    }
    return last
  }
  // Only highlight a small cleanup group. Select the nearest visible target,
  // using a stable tie-breaker when the pool compacts after a kill.
  sweepTarget() {
    if (!this.canCounterCurrent || !this.trackingStragglers) return
    let count = 0
    let target: Enemy | undefined
    let distance = Infinity
    for (const enemy of this.enemies.items) {
      if (!enemy.alive) continue
      if (++count > 3) return
      if (!this.canMarkStraggler(enemy)) continue
      const next = d2(this.cores[0], enemy)
      if (next > distance || next === distance && target && enemy.id > target.id) continue
      target = enemy
      distance = next
    }
    return target
  }
  canMarkStraggler(e: Enemy) {
    return !e.hidden && !e.submerged && (!this.weather?.active('mist') || d2(this.cores[0], e) <= FOG_REACH ** 2)
  }
  private shotRange(drone = false) {
    return this.weather?.active('mist') ? FOG_REACH : (drone ? 145 : 180) + 12 * this.lv('speed')
  }
  inMainRange(e: Enemy) { return d2(this.cores[0], e) < this.shotRange() ** 2 }
  get breachTarget() {
    const boss = this.boss
    if (!this.canCounterCurrent || this.phase !== 'battle' || !boss?.alive ||
        !this.bossBreach || !this.canMarkStraggler(boss) || !this.inMainRange(boss)) return
    const bearing = Math.atan2(boss.y - CY, boss.x - CX)
    if (Math.cos(this.angle - bearing) >= Math.SQRT1_2) return boss
  }
  private waveStartKills = 0
  private waveStartBlocks = 0
  private waveStartBreaches = 0
  private waveStartBreachBursts = 0
  get waveKills() { return this.kills - this.waveStartKills }
  get waveBlocks() { return this.blocks - this.waveStartBlocks }
  queuedOath?: OathId
  oath?: WatchOath
  oathDust = 0
  get oathOffer() { return this.mode === 'standard' && this.wave % 5 === 1 }
  toggleOath(id: OathId) {
    if (this.phase !== 'upgrade' || !this.oathOffer) return false
    this.queuedOath = this.queuedOath === id ? undefined : id
    return true
  }
  get oathProgress() {
    const oath = this.oath
    if (!oath) return 0
    const live = this.waves < this.wave
      ? oath.id === 'intercept' ? this.waveBlocks : oath.id === 'overdrive' ? this.waveOverdrives : 0
      : 0
    return Math.min(OATHS[oath.id].target, oath.progress + live)
  }
  get oathGuardFailed() {
    return this.oath?.id === 'guard' &&
      (this.hullLoss > 0 || this.wave === this.oath.end && this.oath.progress === 0)
  }
  private waveCard?: string
  private stowedRiposte = false
  get openingArrowReady() { return this.phase === 'upgrade' && this.stowedRiposte }
  private afterwave?: {
    rounds: ReturnType<typeof shot>[]
    incoming: number
    until: number
    startBlocks: number
    precision: boolean
    startLoss: number
    pilot: boolean
    reserve: number
  }
  get settlingWave() { return !!this.afterwave }
  get afterwaveThreat() {
    const tail = this.afterwave
    if (!tail || this.phase !== 'battle' || this.waveTime >= tail.until) return
    let first, count = 0, time = Infinity
    for (const round of tail.rounds) {
      if (!round.alive) continue
      count++
      const arrival = hullArrival(round, this.slow)
      if (!first || arrival < time) {
        first = round
        time = arrival
      }
    }
    if (first) return { first, count, time: Math.min(time, tail.until - this.waveTime) }
  }
  get afterwavePilot() { return !!this.afterwave?.pilot && !!this.pilot?.underway }
  private beginAfterwave() {
    const grace = AFTERWAVE_SECONDS
    const rounds: ReturnType<typeof shot>[] = []
    for (const round of this.bullets.items) {
      if (!round.alive || !round.enemy) continue
      if (hullArrival(round, this.slow) <= grace - 0.12) rounds.push(round)
      else round.alive = false
    }
    const pilot = !!this.pilot?.underway
    this.afterwave = { rounds, incoming: rounds.length, until: this.waveTime + grace, startBlocks: this.waveBlocks,
      precision: false, startLoss: this.hullLoss, pilot, reserve: 0 }
    if (pilot) this.pilot!.limitApproach(PILOT_APPROACH_SECONDS)
  }
  private readonly watchLog: WatchEntry[] = []
  private watchEntry(cleared: boolean): WatchEntry {
    const tail = this.afterwave
    return {
      wave: this.wave, seconds: this.waveTime, combatSeconds: this.combatSeconds, kills: this.waveKills, loss: this.hullLoss,
      damage: { ...this.hullDamage }, emergencyRepair: this.emergencyRepairUsed || undefined, vanguard: this.vanguardStatus,
      afterwave: tail && (tail.incoming || tail.pilot) ? {
        blocks: this.waveBlocks - tail.startBlocks, reserve: tail.reserve, pilot: tail.pilot,
        ...(this.stowedRiposte ? { openingArrow: true } : {}),
        missedArrow: cleared && tail.incoming && !this.stowedRiposte
          ? this.hullLoss > tail.startLoss ? 'damage' : 'precision'
          : undefined,
      } : undefined,
      blocks: this.waveBlocks, precision: this.wavePrecisionBlocks, card: this.waveCard,
      laneSwitches: this.laneSwitches || undefined, switchTide: this.switchTide || undefined,
      counterSwept: this.counterSwept || undefined,
      sealBursts: this.sealBursts || undefined,
      sealRepairs: this.sealRepairs || undefined,
      riposteHits: this.riposteHits,
      breaches: this.bossBreaches - this.waveStartBreaches,
      breachBursts: this.breachBursts - this.waveStartBreachBursts,
      relayCatches: this.relayPlaced ? this.relayCatches : undefined,
      relayRefund: this.relayRefund || undefined,
      relayArrow: this.relayArrow || undefined,
      relayLink: this.relayLink || undefined,
      pursuit: this.pursuitOutcome,
      watchWard: this.watchWard,
      wardBlocks: this.wardBlocks || undefined,
      order: this.activeSurge, dust: this.waveSurgeDust,
      salvage: this.salvage && { name: FINDS[this.salvage.kind].find, stage: this.salvage.stage },
      pilot: this.pilot?.stage,
      opening: this.opening && { order: this.opening, value: this.opening === 'rush' ? this.openingVolleys : this.openingAbsorbed },
      oath: this.oath && { ...this.oath, progress: this.oathProgress },
      cleared,
    }
  }
  watchEntries(includeUnfinished = true) {
    return !includeUnfinished || this.waves === this.wave
      ? [...this.watchLog] : [...this.watchLog, this.watchEntry(false)].slice(-WATCH_LOG_LIMIT)
  }
  get findsTotal() { return this.finds.net + this.finds.spool + this.finds.ray }
  get signalOffer() { return this.mode === 'standard' ? offerFor(this.wave + 1) : undefined }
  readonly depth: number
  readonly rand: () => number
  private draftRandom: () => number
  private encounters: ReturnType<typeof random>
  private fxRandom: () => number
  private lootRandom: () => number
  private nextElite = -1
  private frontAngle = 0
  private frontRank = 0
  private id = 0
  readonly talents: Record<string, number>
  readonly skin: number
  phase: Phase = 'battle'
  wave = 0
  kills = 0
  bosses = 0
  elites = 0
  readonly discoveries = new Set<string>()
  readonly weapons: Battery = {}
  bestCombo = 0
  blocks = 0
  bursts = 0
  interceptCount = 0
  interceptTime = 0
  interceptChains = 0
  precisionBlocks = 0
  private lastPrecision?: { bearing: number; until: number }
  laneSwitches = 0
  switchTide = 0
  switchUntil = 0
  get laneSwitchTime() { return Math.max(0, (this.lastPrecision?.until ?? 0) - this.time) }
  isLaneSwitch(p: { vx: number; vy: number }, travel = 0) {
    return !!this.lastPrecision && this.laneSwitchTime > travel &&
      switchesLane(this.lastPrecision.bearing, p.vx, p.vy)
  }
  private precisionAtWaveStart = 0
  get wavePrecisionBlocks() { return this.precisionBlocks - this.precisionAtWaveStart }
  precisionUntil = 0
  private riposteExpiries: number[] = []
  riposteHits = 0
  bossBreaches = 0
  breachBursts = 0
  get riposteTime() { return Math.max(0, (this.riposteExpiries.at(-1) ?? 0) - this.time) }
  get riposteCount() {
    return Number(this.riposteTime > 0) + Number(this.riposteExpiries.length === 2 && this.riposteExpiries[0] > this.time)
  }
  get firstRiposteTime() {
    return this.riposteCount === 2 ? this.riposteExpiries[0] - this.time : this.riposteTime
  }
  private pruneRipostes() {
    while (this.riposteExpiries.length && this.riposteExpiries[0] <= this.time) this.riposteExpiries.shift()
  }
  private repairWardUntil = 0
  wardBlocks = 0
  get repairWardTime() { return Math.max(0, this.repairWardUntil - this.time) }
  tideReserve = 0
  repairs = 0
  waves = 0
  picks = 0
  chests = 0
  lootDust = 0
  pickupText = ''
  pickupTime = 0
  time = 0
  waveTime = 0
  combatSeconds?: number
  hp = 100
  maxHp = 100
  tide = 0
  combo = 0
  comboTime = 0
  get comboWindow() { return (this.depth >= 8 ? 1.8 : 2.8) + 0.2 * this.perm('signal') }
  shield = 0
  shieldTime = 0
  private shieldGrace = 0
  budget = 0
  total = 0
  spawned = 0
  spawnTime = 0
  volley = 0
  fireTime = 0
  droneTime = 0
  slow = 0
  slowTime = 5
  wellTime = 4
  wellLife = 0
  wellX = CX
  wellY = CY
  wakeTime = 2
  shake = 0
  flash = 0
  stop = 0
  banner = 0
  burstFlash = 0
  private burstMusic = 0
  private crisis = false
  private impactReady = 0
  cinema = 0
  cinemaDuration = 1
  focusX = CX
  focusY = CY
  finisher: 'burst' | 'boss' = 'burst'
  defeatedBoss = -1
  bossDefeatedThisWave = false
  aiming = false
  angle = -Math.PI * 0.22
  targetAngle = this.angle
  radius = 87
  targetRadius = 87
  offers: Card[] = []
  private draftBase: Card[] = []
  private reservedUpgrade?: Card
  private carriedUpgrade?: Card
  queuedUpgrade = ''
  waveRecovered = 0

  get reservableUpgrades() {
    return this.mode !== 'sprint' && this.canCounterCurrent && (!this.passage || this.wave + 1 < FINAL_WAVE) ? this.offers.filter(card => card.rarity !== 'evolved' &&
      card !== this.carriedUpgrade && card !== this.signatureCard && this.lv(card.id) < 5) : []
  }
  reserveUpgrade(id: string) {
    if (this.phase !== 'upgrade' || (id && !this.reservableUpgrades.some(card => card.id === id))) return false
    this.queuedUpgrade = id
    return true
  }
  isCarriedUpgrade(card: Card) { return card === this.carriedUpgrade }
  private beforeSupply?: { cards: Card[]; track?: string }
  boss: Enemy | undefined
  readonly sprintSplits: number[] = []
  readonly sprintDraftPicks: string[] = []
  readonly sprintPracticeRecord?: string
  private echoTime = -1
  constructor(
    readonly save: Save,
    readonly audio: Soundscape,
    readonly mode: Voyage,
    seed?: number,
    day = daily(),
    readonly sprintKit: SprintKit = 'lance',
    readonly sprintPractice?: SprintWave,
    practicePicks: readonly string[] = [],
  ) {
    this.dailyKey = mode === 'daily' ? day.key : ''
    if (mode === 'weekly') this.trial = weeklyTrial(new Date(day.key+'T12:00:00'))
    this.seed = mode === 'sprint' ? SPRINT_SEED : seed ?? (this.trial?.seed ?? (mode === 'rush' ? 0x8b055 : this.dailyKey ? day.seed : crypto.getRandomValues(new Uint32Array(1))[0]))
    this.rand = random(this.seed)
    this.draftRandom = random(this.seed ^ 0xc531)
    this.fxRandom = random(this.seed ^ 0xe2f01)
    this.lootRandom = random(this.seed ^ 0x1a69)
    this.encounters = random(this.seed)
    this.passage = typeof mode === 'object' ? { ...mode } : undefined
    this.depth = this.passage?.depth ?? 0
    if (this.passage) this.weather = new Weather(SECTORS[this.passage.sector], this.seed, this.depth >= 10 ? 2 : 5)
    const equipped = mode === 'standard' || !!this.passage
    this.keeper = equipped && save.campaign ? KEEPERS[save.campaign.keeper] : undefined
    if (this.passage) this.signature = EVOLUTIONS.find(e => e.base === this.keeper?.weapon)
    this.talents = equipped ? { ...save.talents } : {}
    this.skin = save.skin
    this.vouchers = mode === 'standard' ? 1 : 0
    this.variant = this.dailyKey ? day : this.passage ? {
      fire: 1, speed: this.depth >= 1 ? 1.12 : 1, hull: this.depth >= 6 ? 0.82 : 1,
      tide: this.depth >= 4 ? 0.8 : 1, count: (1 + this.passage.sector * 0.07) * (this.depth >= 3 ? 1.18 : 1),
    } : variantBase
    this.maxHp = this.hp = Math.round((100 + 12 * this.perm('armor')) * this.variant.hull)
    this.cores.push({ x: CX + Math.cos(this.angle) * this.radius, y: CY + Math.sin(this.angle) * this.radius })
    this.shield = this.perm('guard')
    this.tide = this.perm('reserve') * 5
    if (this.keeper) this.equip(this.keeper.weapon)
    if (mode === 'rush') {
      for (const id of ['power','tempo','pierce']) this.equip(id)
      this.tide = 70
    }
    if (mode === 'sprint') {
      for (const id of SPRINT_KITS[sprintKit].parts) this.equip(id)
      this.tide = 55
      if (sprintPractice !== undefined) {
        this.sprintDraftPicks.push(...sprintPracticeLoadout(sprintKit, sprintPractice, practicePicks))
        this.sprintPracticeRecord = sprintPracticeKey(sprintKit, sprintPractice, this.sprintDraftPicks)
        for (const id of this.sprintDraftPicks) this.equip(id)
        this.wave = sprintPractice - 1
      }
    }
    if (mode === 'zen') {
      this.sea = new LanternSea(this.rand)
      this.wave = 1
      this.tide = 100
      this.scoreBattle()
      return
    }
    this.startWave()
  }
  lv(id: string) {
    return this.levels[id] || 0
  }
  get recipes() {
    return this.trial?.beam ? beamRecipes : EVOLUTIONS
  }
  perm(id: string) {
    return this.talents[id] || 0
  }
  private get latePressure() {
    return clamp((this.time - 180) / 210, 0, 1)
  }
  move(x: number, y: number) {
    const dx = x - CX,
      dy = y - CY
    const radius = Math.hypot(dx, dy)
    if (radius > 5) this.targetAngle = Math.atan2(dy, dx)
    this.targetRadius = clamp(radius, 46, 151)
  }
  get openingTime() {
    return this.opening === 'rush' ? Math.max(0, OPENING_RUSH_SECONDS - this.waveTime) : 0
  }
  get openingReserveCost() { return Math.min(OPENING_COST, this.tideReserve) }
  get openingTideCost() { return OPENING_COST - this.openingReserveCost }
  get canFundOpening() { return this.tide >= this.openingTideCost }
  toggleOpening(order: OpeningOrder) {
    if (this.phase !== 'upgrade' || !this.canCounterCurrent || !this.canFundOpening) return false
    this.queuedOpening = this.queuedOpening === order ? undefined : order
    return true
  }
  startWave() {
    this.opening = this.canCounterCurrent && this.canFundOpening ? this.queuedOpening : undefined
    this.queuedOpening = undefined
    this.openingGuard = this.opening === 'guard' ? OPENING_GUARD : 0
    this.openingAbsorbed = this.openingVolleys = 0
    if (this.opening) {
      this.tide -= this.openingTideCost
      this.tideReserve -= this.openingReserveCost
    }
    const signal = this.takeSignal && this.signalOffer
    this.activeSurge = this.surgeOffer ? this.surgeOrder : undefined
    this.surgeOrder = undefined
    this.crossfireSide = 0
    this.waveSurgeDust = 0
    this.wave++
    if (this.queuedOath) this.oath = { id: this.queuedOath, end: this.wave + 1, progress: 0 }
    else if (this.oath && this.wave > this.oath.end) this.oath = undefined
    this.queuedOath = undefined
    this.salvage = signal ? new Salvage(signal, this.seed, this.wave, this.cores[0]) : undefined
    if (this.salvage) this.acceptedSignals++
    this.takeSignal = false
    this.resupplied = undefined
    this.beforeSupply = undefined
    this.waveStartKills = this.kills
    this.waveStartBlocks = this.blocks
    this.waveStartBreaches = this.bossBreaches
    this.waveStartBreachBursts = this.breachBursts
    this.waveStartOverdrives = this.overdrives
    this.relay = undefined
    this.relayPlaced = this.relayShifted = this.relayArrow = this.carryingCombo = false
    this.relayLink = false
    this.pursuit = undefined
    this.pursuitAttempted = false
    this.pursuitReward = undefined
    this.pursuitFlashUntil = 0
    this.watchWard = undefined
    this.watchWardActive = false
    this.relayLinkFlash = 0
    this.relayLane = undefined
    this.relayCatches = this.relayRefund = this.comboRelay = 0
    this.overdriveUntil = 0
    this.interceptCount = this.interceptTime = 0
    this.lastPrecision = undefined
    this.laneSwitches = this.switchTide = this.switchUntil = 0
    this.precisionAtWaveStart = this.precisionBlocks
    this.precisionUntil = 0
    this.riposteExpiries.length = 0
    if (this.stowedRiposte) this.riposteExpiries.push(this.time + OPENING_RIPOSTE_WINDOW)
    this.stowedRiposte = false
    this.riposteHits = this.repairWardUntil = this.wardBlocks = 0
    this.counterCurrent = undefined
    this.counterSwept = this.counterLastSweep = 0
    this.sealBursts = this.sealRepairs = 0
    this.breachUntil = 0
    this.hullLoss = 0
    this.hullDamage = {}
    this.hullHit = undefined
    this.emergencyRepairUsed = false
    this.waveCleanTide = 0
    this.waveCleanReserve = 0
    this.forgedPart = undefined
    this.pilot = this.passage && (this.wave === 1 || this.wave === 3)
      ? new PilotLights(this.seed, this.passage.sector, this.wave) : undefined
    this.burstMusic = 0
    this.waveTime = 0
    this.combatSeconds = undefined
    this.vanguardAngle = undefined
    this.vanguardFired = false
    this.afterwave = undefined
    this.phase = 'battle'
    this.spawned = 0
    this.roamingEntryAngle = undefined
    this.weather?.reset()
    this.boss = undefined
    this.bossDefeatedThisWave = false
    this.encounters = this.waveRandom(this.wave)
    const openingFront = this.hasOpeningFront(this.wave)
    this.frontAngle = this.crossfire || openingFront ? this.waveRandom(this.wave)() * TAU
      : frontAt(this.wave) ? this.encounters() * TAU : 0
    this.frontRank = 0
    this.total = Math.min(142, Math.round((8 + this.wave * 2.4) * this.variant.count))
    if (this.wave % 5 === 0) this.total = Math.ceil(this.total * 0.4)
    this.nextElite = this.depth >= 7 ? 0 : this.wave >= 4 ? Math.floor(this.total * 0.38) : -1
    if (this.mode === 'rush') this.total = 0
    if (this.mode === 'sprint') this.total = SPRINT_WAVES[this.wave - 1]?.count ?? 0
    this.budget = this.total
    if (this.trial?.barrage) {
      this.barrageIn = 3
      this.barrageAngle = this.encounters()*TAU
    }
    this.spawnTime = openingFront ? 0.8 : 0.4
    this.fireTime = 0.1
    this.banner = 2.1
    this.bullets.clear()
    this.pulses.clear()
    this.echoTime = -1
    this.grid.rebuild(this.enemies.items)
    const captain = this.captainAt(this.wave)
    this.audio.play(captain !== undefined ? 'boss' : this.crossfire ? 'crossfire' : this.surge ? 'surge' : 'wave')
    if (captain !== undefined) {
      this.boss = this.spawn(0, captain)
      if (this.boss?.boss === 5) this.spawnTime = 1.6
    }
    this.updateScore(0)
  }
  captainAt(wave: number) {
    if (this.mode === 'sprint') return wave === SPRINT_WAVES.length ? SPRINT_BOSS : undefined
    return this.mode === 'rush' ? ROTATION[wave - 1] :
      wave % 5 === 0 ? this.trial?.boss ?? this.weather?.sector.boss ?? bossAt(wave) : undefined
  }
  private waveRandom(wave: number) {
    return random(this.seed ^ Math.imul(wave, 0x45d9f3b))
  }
  private rosterAt(wave: number) {
    const sprint = this.mode === 'sprint' ? SPRINT_WAVES[wave - 1] : undefined
    if (sprint) return { pool: sprint.kinds, debut: sprint.kinds[0] }
    const roster = this.weather?.sector.kinds
    const pool = roster ? roster.slice(0, wave + 1) : SPECIES.flatMap((s, k) => s.wave <= wave ? [k] : [])
    const debut = roster
      ? wave + 1 <= roster.length ? pool.at(-1) ?? -1 : -1
      : SPECIES.findIndex((s, k) => k >= Kind.Brood && s.wave === wave)
    return { pool, debut }
  }
  get nextThreat() {
    const wave = this.wave + 1
    const order = this.mode === 'sprint' && wave === 2 ? 'crossfire' : this.surgeOffer ? this.surgeOrder : undefined
    const front = this.mode === 'rush' ? undefined : frontAt(wave)
    const openingFront = this.hasOpeningFront(wave)
    return {
      wave,
      order,
      captain: this.captainAt(wave),
      front,
      openingFront,
      bearing: front || openingFront || order === 'crossfire' ? Math.round(this.waveRandom(wave)() * 8) % 8 : undefined,
      debut: this.mode === 'rush' ? -1 : this.rosterAt(wave).debut,
      elite: this.mode !== 'rush' && (this.depth >= 7 || wave >= 4),
    }
  }
  get musicScene() {
    if (this.sea) return 'zen'
    if (this.burstMusic > 0) return 'burst'
    if (this.bossScoring) return 'boss'
    return this.crisis ? 'crisis' : 'battle'
  }
  private get bossScoring() {
    return !!this.boss?.alive || this.finisher === 'boss' && this.cinema > 0
  }
  get scoreSector() {
    return this.routeSector(this.wave)
  }
  private routeSector(wave: number) {
    return this.passage?.sector ?? ((Math.floor((wave - 1) / 5) + (this.dailyKey ? this.seed % 5 : 0)) % 5)
  }
  get visualSector() {
    return this.visualSectorAt(this.wave)
  }
  visualSectorAt(wave: number) {
    if (this.sea) return 2
    if (this.mode === 'rush') return (wave - 1) % SECTORS.length
    if (this.trial) return this.trial.seed % SECTORS.length
    return this.routeSector(wave)
  }
  scoreBattle() {
    this.audio.setScene(this.musicScene, this.scoreSector, this.bossScoring)
  }
  private updateScore(closeEnemies: number) {
    const hull = this.hp / this.maxHp
    this.crisis = this.crisis ? hull < 0.45 || closeEnemies >= 3 : hull <= 0.32 || closeEnemies >= 6
    this.scoreBattle()
  }
  private finishShot(type: 'burst' | 'boss', x: number, y: number) {
    if (this.cinema > 0 && this.finisher === 'boss' && type === 'burst') return
    this.finisher = type
    this.focusX = x
    this.focusY = y
    this.cinemaDuration = type === 'boss' ? 1.02 : 0.8
    this.cinema = this.cinemaDuration
    this.stop = Math.max(this.stop, type === 'boss' ? 0.115 : 0.085)
    this.shake = Math.max(this.shake, type === 'boss' ? 0.66 : 0.54)
  }
  private fracture(e: Enemy) {
    const boss = e.boss >= 0
    const size = boss ? 62 : e.r * 3
    const facing = boss ? (e.boss === 2 ? e.angle : Math.sin(e.age) * 0.1) : e.angle
    const buoyant = boss ? [0,3,5,6].includes(e.boss) :
      [Kind.Skate,Kind.Mote,Kind.Ray,Kind.Veil,Kind.Nurse,Kind.Wing].includes(e.kind)
    for (let i = 0; i < 4; i++) {
      if (!boss && this.shards.items.length >= this.shards.limit - 4) break
      if (!boss && (this.effectTier < 2 && i % 2 || this.effectTier === 0 && i > 0)) continue
      const s = this.shards.take()
      if (!s) break
      // Split the actual atlas tile into quarters; start each piece in its original position.
      const a = facing + (i < 2 ? -1 : 1) * (i % 2 ? Math.PI / 4 : (3 * Math.PI) / 4)
      const v = (boss ? 85 : 54) + this.fxRandom() * 43
      s.sprite = boss ? 'boss' + e.boss : SPECIES[e.kind].art
      s.pose = creaturePose(e.age, e.id)
      s.part = i
      s.size = size / 2
      s.x = e.x + (Math.cos(a) * size * Math.SQRT2) / 4
      s.y = e.y + (Math.sin(a) * size * Math.SQRT2) / 4
      s.vx = Math.cos(a) * v
      s.vy = Math.sin(a) * v * (buoyant ? .74 : 1)
      s.gravity = buoyant ? -46 : 93
      s.angle = facing
      s.spin = (i % 2 ? -1 : 1) * (2 + this.fxRandom() * 4)
      s.max = s.life = (boss ? 0.9 : 0.44) + this.fxRandom() * 0.26
    }
  }
  private spawnPoint(rng: () => number) {
    const edge = Math.floor(rng() * 4)
    const x = edge === 0 ? -12 : edge === 1 ? W + 12 : 15 + rng() * (W - 30)
    const y = edge === 2 ? -10 : edge === 3 ? H + 10 : 30 + rng() * (H - 60)
    return { x, y }
  }
  spawn(kind: number, boss = -1, where?: Point, rng = where ? this.rand : this.encounters) {
    const e = this.enemies.take()
    if (!e) return
    const { x, y } = this.spawnPoint(rng)
    e.x = where?.x ?? (boss >= 0 ? CX : x)
    e.y = where?.y ?? (boss >= 0 ? 38 : y)
    e.id = ++this.id
    e.kind = kind
    e.boss = boss
    e.age = 0
    e.flash = 0
    e.contact = 0
    e.phase = 0
    e.dash = 0
    e.windup = 0
    e.splitAt = 0
    e.dx = 0
    e.dy = 0
    e.stage = 1
    e.affix = ''
    e.hidden = e.submerged = false
    e.barrier = e.traitTime = e.revealed = e.repeat = e.frozen = 0
    e.anchorX = e.x
    e.anchorY = e.y
    e.otherX = e.leaderId = e.wingSide = 0
    e.spawnX = e.x
    e.spawnY = e.y
    e.angle = rng() * TAU
    const species = SPECIES[kind]
    this.discoveries.add(boss >= 0 ? 'boss/' + boss : 'tide/' + species.art)
    e.max = e.hp =
      boss >= 0
        ? 95 + this.wave * 18 + 0.96 * this.wave ** 2
        : (6.8 + this.wave * 1.15 + 0.065 * this.wave ** 2) * species.hull
    if (boss >= 0 && this.mode === 'rush') e.hp = e.max = 170 + 34*this.wave + 7*this.wave**2
    e.r = boss >= 0 ? 22 : species.radius
    if (this.passage) {
      const armor = 1 + this.passage.sector * 0.09
      e.hp = e.max *= armor * (boss >= 0 && this.depth >= 9 ? 1.4 : 1)
    }
    e.speed = boss >= 0 ? 30 : (species.speed + Math.min(30, this.wave * 0.68)) * this.variant.speed
    if (kind === Kind.Ward) e.barrier = Math.ceil(e.max * 0.48)
    e.attack = boss >= 0 ? 2.3 : 2.8 + rng() * 2
    return e
  }
  private rollGroup(rng: () => number) {
    const { pool, debut } = this.rosterAt(this.wave)
    const packSize = Math.min(4 + 3 * this.latePressure, 1 + this.wave / 4)
    const group = Math.min(this.budget, 1 + Math.floor(rng() * packSize))
    const opener = this.spawned !== 0 ? -1 : this.weather ? pool.at(-1) ?? -1 : debut
    const lead = opener >= 0 ? opener : pool[Math.floor(rng() * pool.length)]
    return { group, lead, pool }
  }
  private spawnGroup() {
    const markLead = this.pursuitAligned
    this.roamingEntryAngle = undefined
    const { group, lead, pool } = this.rollGroup(this.encounters)
    const front = frontAt(this.wave)
    let count = 0
    while (count < group) {
      let kind = count === 0 ? lead : pool[Math.floor(this.encounters() * pool.length)]
      let entry: Point | undefined
      const frontBand = (this.spawned + count) % 9 < 6 ? front : undefined
      const entryAngle = this.entryAngle(this.spawned + count)
      if (entryAngle !== undefined) {
        const bearing = entryAngle + (this.encounters() - 0.5) * 0.31
        const dx = Math.cos(bearing),
          dy = Math.sin(bearing)
        const dist = Math.min((CX + 8) / Math.abs(dx), ((dy < 0 ? CY : H - CY) + 8) / Math.abs(dy))
        entry = { x: CX + dx * dist, y: CY + dy * dist }
        if (frontBand) kind = frontBand.kinds[this.frontRank++ % frontBand.kinds.length]
      }
      if (kind === Kind.Wing && this.budget - count < 3) kind = Kind.Ray
      const e = this.spawn(kind, -1, entry, this.encounters)
      if (!e) break
      if (count === 0 && markLead) {
        this.pursuit = { target: e, id: e.id, until: this.waveTime + PURSUIT_WINDOW }
        this.pursuitAttempted = true
      }
      const index = this.spawned + count++
      if (index >= this.nextElite && this.nextElite >= 0) {
        e.affix = AFFIX_IDS[Math.floor(this.encounters() * AFFIX_IDS.length)]
        e.hp = e.max = e.max * 1.55
        e.r += 2
        if (e.affix === 'swift') e.speed *= 1.4
        this.nextElite = this.depth >= 7 && this.nextElite === 0 ? Math.floor(this.total * 0.54) :
          this.wave >= 14 ? index + Math.max(12, 25 - Math.floor(this.wave / 4)) : -1
      }
      if (kind === Kind.Wing && this.budget - count >= 2) {
        for (const side of [-1, 1]) {
          const a = Math.atan2(CY - e.y, CX - e.x)
          const wing = this.spawn(kind, -1, {
            x: e.x - 14 * Math.cos(a) - side * 20 * Math.sin(a),
            y: e.y - 14 * Math.sin(a) + side * 20 * Math.cos(a),
          })
          if (!wing) break
          wing.leaderId = e.id
          wing.wingSide = side
          count++
        }
      }
    }
    this.budget -= count
    this.spawned += count
    if (this.crossfire && count) this.crossfireSide = 1 - this.crossfireSide
    const interval = Math.max(0.28, 0.84 - this.wave * 0.017) * (1 - this.latePressure * 0.24)
    const escortSpacing = this.boss?.boss === 5 ? 1.4 : 1
    this.spawnTime = interval * (0.84 + this.encounters() * 0.32) * (1 + (count - 1) * 0.68) * escortSpacing
      * (this.crossfire ? 0.48 : this.surge ? 0.6 : this.mode === 'sprint' ? 0.7 : 1)
  }
  private nearest(x: number, y: number, exclude = -1, max = Infinity, bearing?: number) {
    let best: Enemy | undefined,
      dist = max * max
    for (const e of this.enemies.items) {
      if (!e.alive || e.hidden || e.submerged || e.id === exclude) continue
      const d = (e.x - x) ** 2 + (e.y - y) ** 2
      if (d < dist) {
        if (bearing !== undefined && !this.onVanguardSide(e, bearing)) continue
        best = e
        dist = d
      }
    }
    return best
  }
  private onVanguardSide(target: Enemy, bearing: number) {
    return Math.cos(Math.atan2(target.y - CY, target.x - CX) - bearing) >= Math.SQRT1_2
  }
  fire(x: number, y: number, a: number, speed: number, damage: number, hostile = false, homing = 0, lockId = 0, weapon: Weapon = 'shot') {
    const p = this.bullets.take()
    if (!p) return
    if (hostile && this.depth >= 5) speed *= 1.2
    if (!hostile) speed *= 1 + 0.05 * this.perm('swift')
    p.weapon = weapon
    p.vanguard = false
    p.x = x
    p.y = y
    p.vx = Math.cos(a) * speed
    p.vy = Math.sin(a) * speed
    p.life = hostile ? 6 : 1.65
    p.damage = damage
    p.r = hostile ? 3.1 : 2 + this.lv('mass') * 0.8
    p.enemy = hostile
    p.hits.length = 0
    p.pierce = hostile ? 0 : this.lv('pierce')
    p.homing = homing
    p.steer = 0
    p.canReturn = !hostile && !!this.lv('return')
    p.returning = false
    p.lockId = lockId
    return p
  }
  private salvo(drone = false, echo = false) {
    const sources = drone ? this.drones : this.cores
    const before = this.bullets.items.length
    for (const s of sources) {
      const target = this.nearest(s.x, s.y, -1, this.shotRange(drone))
      if (!target) continue
      const a = Math.atan2(target.y - s.y, target.x - s.x)
      const satellite = !drone && s !== this.cores[0]
      const main = !drone && !echo && !satellite
      const bearing = main ? this.vanguardBearing : undefined
      const focus = main ? this.breachTarget : undefined
      let aimed = focus
      if (!aimed && bearing !== undefined) {
        if (this.onVanguardSide(target, bearing)) aimed = target
        else if (Math.cos(this.angle - bearing) >= Math.SQRT1_2)
          aimed = this.nearest(s.x, s.y, -1, this.shotRange(), bearing)
      }
      const vanguard = aimed !== undefined && bearing !== undefined && this.onVanguardSide(aimed, bearing)
      const lead = main && !aimed ? this.pursuitTarget : undefined
      if (lead && !lead.hidden && !lead.submerged && this.inMainRange(lead) &&
          Math.cos(this.angle - Math.atan2(lead.y - CY, lead.x - CX)) >= Math.SQRT1_2)
        aimed = lead
      const split = drone ? 0 : this.lv('split')
      const count = 1 + (satellite ? Math.min(2, split) : split)
      const damage = this.baseShotDamage() *
        (drone ? 0.56 : satellite ? 0.78 / (1 + 0.32 * (count - 1)) : this.mainShotShare(split))
      if (drone && this.lv('hive')) {
        this.audio.play('hive', s.x)
        for (const side of [-1, 1]) {
          const x = s.x - Math.sin(a) * 10 * side,
            y = s.y + Math.cos(a) * 10 * side
          this.fire(x, y, Math.atan2(target.y - y, target.x - x), 288, damage * 1.4, false, 3, 0, 'hive')
        }
        continue
      }
      const lockRange = this.weather?.active('mist') ? FOG_REACH : 210
      const locks = this.locks
      let visible = 0
      if (!drone && this.lv('prism')) {
        for (const e of this.grid.near(s.x, s.y, lockRange, this.targets))
          if (!e.hidden && !e.submerged && d2(e, s) < lockRange ** 2) locks[visible++] = e
      }
      locks.length = visible
      if (visible > 1) locks.sort((l, r) => d2(s, l) - d2(s, r))
      const launch = drone ? 'drone' : echo ? 'echo' : satellite ? 'satellite' : visible ? 'prism' :
        split ? 'split' : this.lv('pierce') ? 'pierce' : this.lv('seek') ? 'seek' : 'shot'
      this.audio.play(launch, s.x)
      for (let i = 0; i < count; i++) {
        const lock = locks.length ? locks[i % locks.length] : undefined
        const directed = i === 0 ? aimed : undefined
        const boosted = vanguard && i === 0
        const round = this.fire(
          s.x,
          s.y,
          directed ? Math.atan2(directed.y - s.y, directed.x - s.x) : lock
            ? Math.atan2(lock.y - s.y, lock.x - s.x) + (i - (count - 1) / 2) * 0.025
            : a + (i - (count - 1) / 2) * 0.17,
          245 + 40 * this.lv('speed'),
          boosted ? damage * 2 : damage,
          false,
          boosted ? Math.max(3, this.lv('seek')) : directed ? this.lv('seek') : this.lv('seek') + (lock ? 2 : 0) + (drone ? 1 : 0),
          directed?.id ?? lock?.id,
          drone ? 'drone' : echo ? 'echo' : lock && !directed ? 'prism' : i > 0 ? 'split' : main ? 'shot' : 'satellite',
        )
        if (boosted && round) {
          round.vanguard = true
          this.vanguardFired = true
          this.audio.play('vanguard', s.x)
          this.ripple(s.x, s.y, 30, GOLD, .35)
          this.notify(s.x, s.y - 16, '先手炮', GOLD)
        }
      }
      if (main && this.riposteTime > 0) {
        const riposteTarget = focus ?? target
        const round = this.fire(s.x, s.y, Math.atan2(riposteTarget.y - s.y, riposteTarget.x - s.x),
          330 + 40 * this.lv('speed'), this.baseShotDamage() * .85, false, 3, riposteTarget.id, 'riposte')
        if (round) {
          round.pierce = 0
          round.canReturn = false
          this.pruneRipostes()
          this.riposteExpiries.shift()
          this.audio.play('riposte', s.x)
          this.ripple(s.x, s.y, 26, RIPOSTE_COLOR, .25)
        }
      }
    }
    return this.bullets.items.length > before
  }
  baseShotDamage(power = this.lv('power'), mass = this.lv('mass')) {
    return (9.4 * (1 + 0.28 * power) + mass * 2) * (1 + 0.08 * this.perm('focus'))
  }
  mainShotShare(split: number) { return 1 / (1 + 0.10 * split) }
  shotInterval(tempo = this.lv('tempo')) {
    return 0.37 / (1 + 0.19 * tempo + 0.05 * this.perm('cadence')) / this.variant.fire
  }
  get hullReinforcement() { return 26 + this.perm('refit') * 4 }
  waveRecovery(level = this.lv('repair')) {
    const respite = Math.round(4 - 3 * this.latePressure)
    const repair = respite + level * 7 + this.perm('regen') * 3 + (this.keeper?.trait === 'relief' ? 4 : 0)
    return Math.floor(repair * (this.depth >= 2 ? 0.5 : 1))
  }
  emit(x: number, y: number, n: number, color: string, speed = 62) {
    const tier = this.effectTier
    if (tier < 2) n = Math.min(Math.ceil(n * (tier ? 0.52 : 0.22)), (tier ? 240 : 80) - this.sparks.items.length)
    for (let i = 0; i < n; i++) {
      const p = this.sparks.take()
      if (!p) break
      const a = this.fxRandom() * TAU,
        v = (0.18 + this.fxRandom()) * speed
      p.x = x
      p.y = y
      p.vx = Math.cos(a) * v
      p.vy = Math.sin(a) * v
      p.max = p.life = 0.17 + this.fxRandom() * 0.51
      p.size = 1 + this.fxRandom() * 2.3
      p.color = color
      p.kind = i % 4
    }
  }
  notify(x: number, y: number, text: string, color: string) {
    const t = this.labels.take()
    if (!t) return
    t.x = x
    t.y = y
    t.life = 0.68
    t.text = text
    t.color = color
  }
  ripple(x: number, y: number, end: number, color: string, duration = 0.4) {
    const r = this.rings.take()
    if (!r) return
    r.x = x
    r.y = y
    r.r = 2
    r.end = end
    r.life = r.max = duration
    r.color = color
  }
  link(a: Point, b: Point, color: string) {
    const bolt = this.bolts.take()
    if (bolt) Object.assign(bolt, { x: a.x, y: a.y, tx: b.x, ty: b.y, color, life: 0.24 })
  }
  private drop(e: Point, kind: Loot, value: number) {
    const item = this.drops.take()
    if (item) Object.assign(item, { x: clamp(e.x, 14, W - 14), y: clamp(e.y, 14, H - 14), age: 0, kind, value, core: undefined })
  }
  private collect(item: (typeof this.drops.items)[number]) {
    if (!item.alive) return
    item.alive = false
    if (item.kind === 'chest') {
      this.chests++
      item.value += this.perm('cache')
      this.lootDust += item.value
    }
    const heal = item.kind === 'repair' ? item.value : item.kind === 'chest' ? 5 : 0
    const charge = item.kind === 'tide' ? item.value : item.kind === 'chest' ? 10 : 0
    const recovery = heal ? Math.min(this.maxHp - this.hp, heal + 2 * this.perm('patch')) : 0
    this.hp += recovery
    const charged = Math.min(100 - this.tide, charge)
    this.tide += charged
    const reserve = this.bankTide((charge - charged) / 2)
    const gained = [charged > 0 ? '潮汐 ＋' + Number(charged.toFixed(1)) + '%' : '',
      reserve > 0 ? '餘潮 ＋' + Number(reserve.toFixed(1)) + '%' : ''].filter(Boolean).join(' · ')
    const repair = recovery > 0 ? '修復 ＋' + Math.ceil(recovery) : ''
    const msg = item.kind === 'chest' ? ['寶箱 · 星塵 ＋' + item.value, repair, gained].filter(Boolean).join(' · ')
      : heal ? repair || '耐久已滿' : gained || '潮汐已滿'
    this.pickupText = msg
    this.pickupTime = 1.4
    this.ripple(item.x, item.y, 27, GOLD)
    this.audio.play('loot', item.x)
  }
  private lootStep(dt: number) {
    const reach = (48 + this.perm('magnet') * 7) ** 2
    for (const item of this.drops.items) {
      item.age += dt
      let core = item.core
      if (!core) {
        for (const candidate of this.cores) {
          if (d2(candidate, item) < reach) { core = candidate; break }
        }
        if (this.canCounterCurrent && core) {
          item.core = core
          this.ripple(item.x, item.y, 18, GOLD, 0.25)
        }
      }
      // A tagged pickup heads to the tower even if the light core changes lanes.
      const dest = item.core ? center : core ?? center
      if (core || item.age > 4) {
        const dist = Math.sqrt(d2(item, dest))
        if (dist < 12 || (core && d2(item, core) < 12 ** 2)) this.collect(item)
        else {
          const f = Math.min(1, (dt * (item.core ? 325 : core ? 225 : 135)) / dist)
          item.x += (dest.x - item.x) * f
          item.y += (dest.y - item.y) * f
        }
      }
    }
    this.drops.sweep()
    this.pickupTime = Math.max(0, this.pickupTime - dt)
  }
  private delayPulse(kind: Pulse, x: number, y: number, delay: number, damage: number) {
    const pulse = this.pulses.take()
    if (pulse) Object.assign(pulse, { kind, x, y, delay, damage })
  }
  private pulseStep(dt: number) {
    for (const p of this.pulses.items) {
      if ((p.delay -= dt) > 0) continue
      p.alive = false
      const radius = p.kind === 'quake' ? 59 : p.kind === 'undertow' ? 120 : 420
      this.audio.play(p.kind, p.x)
      this.ripple(p.x, p.y, radius, p.kind === 'undertow' ? CYAN : GOLD, 0.46)
      for (const e of this.enemies.items) {
        if (!e.alive || (e.submerged && p.kind !== 'ember') || d2(p, e) > (radius + e.r) ** 2) continue
        this.damage(
          e,
          p.kind === 'ember' && e.boss >= 0 ? e.max * 0.05 : p.damage,
          false,
          p.kind === 'ember' ? 'burst' : 'area',
          p.kind,
        )
        if (!e.alive || e.boss >= 0) continue
        if (p.kind === 'undertow') e.frozen = 0.95
        if (p.kind === 'quake') {
          const a = Math.atan2(e.y - CY, e.x - CX)
          e.x += Math.cos(a) * 14
          e.y += Math.sin(a) * 14
        }
      }
    }
    this.pulses.sweep()
  }
  damage(e: Enemy, n: number, crit = false, source: 'area' | 'shot' | 'contact' | 'burst' = 'area', weapon: Weapon = 'shot') {
    if (!e.alive || (e.submerged && source !== 'burst')) return
    if (e === this.boss && this.bossBreach && source !== 'burst' && weapon !== 'counter') n *= BREACH_MULTIPLIER
    if (source === 'contact' && e.kind === Kind.Veil) {
      e.revealed = 1.8
      e.hidden = false
    }
    if (source === 'shot') {
      if (e.affix === 'plated') n *= 0.6
      if (e.affix === 'mirror' && e.traitTime <= 0) {
        this.audio.play('reflect', e.x)
        this.fire(e.x, e.y, Math.atan2(CY - e.y, CX - e.x), 93, 4, true)
        this.ripple(e.x, e.y, 20, AFFIXES.mirror.color)
        e.traitTime = 2
      }
      if (e.barrier > 0) {
        const blocked = Math.min(n, e.barrier)
        e.barrier -= blocked
        n -= blocked
        e.attack = 4.5
        if (!e.barrier) {
          this.audio.play('shield', e.x)
          this.ripple(e.x, e.y, 24, CYAN)
          this.notify(e.x, e.y - 12, '破盾', CYAN)
        }
        if (n <= 0) return
      }
    }
    const hit = this.weapons[weapon] ??= { damage: 0, kills: 0 }
    hit.damage += Math.min(e.hp, n)
    e.hp -= n
    e.flash = 0.095
    if (n >= 4 && (crit || this.labels.items.length < 16))
      this.notify(e.x, e.y - e.r, (crit ? '✦ ' : '') + Math.round(n), crit ? GOLD : '#dbf8f5')
    if (e.hp > 0) {
      if (crit && this.time >= this.impactReady) {
        this.stop = Math.max(this.stop, 0.046)
        this.impactReady = this.time + 0.16
      }
      return
    }
    const marked = this.pursuitTarget === e
    e.alive = false
    this.kills++
    if (this.kills % 5 === 0) this.hp = Math.min(this.maxHp, this.hp + this.lv('mend') * 3)
    hit.kills++
    if (e.affix || e.boss >= 0) {
      if (e.affix) this.elites++
      this.drop(e, 'chest', e.boss >= 0 ? 12 + Math.floor(this.wave / 5) * 2 : 4 + Math.floor(this.wave / 6))
    } else if (this.lootRandom() < 0.075 - 0.026 * this.latePressure) {
      const heal = this.lootRandom() < 0.55
      this.drop(e, heal ? 'repair' : 'tide', heal ? 7 : 14)
    }
    if (e.kind === Kind.Brood && source !== 'burst') {
      for (const side of [-1, 1]) {
        const child = this.spawn(Kind.Mote, -1, {
          x: e.x - Math.sin(e.angle) * 13 * side,
          y: e.y + Math.cos(e.angle) * 13 * side,
        })
        if (child) {
          child.hp = child.max *= 0.58
          child.r = 6
        }
      }
    }
    if (e.kind === Kind.Fuse && e.windup > 0 && source !== 'burst') {
      this.audio.play('fuse', e.x)
      this.ripple(e.x, e.y, 55, GOLD)
      for (const other of this.enemies.items)
        if (other.alive && d2(e, other) < 55 ** 2) this.damage(other, e.max * 0.75, false, 'area', 'fuse')
    }
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    this.comboTime = this.comboWindow
    this.comboRelay = COMBO_RELAY_TIME
    this.carryingCombo = false
    if (this.canCounterCurrent && this.combo % OVERDRIVE_STEP === 0) {
      this.startOverdrive()
    }
    this.tide = Math.min(
      100,
      this.tide +
        (4 + Math.min(8, this.combo) * 0.8) *
          (1 + 0.22 * this.lv('tide') + 0.08 * this.perm('charge')) *
          this.variant.tide *
          (1 - 0.32 * this.latePressure),
    )
    if (marked) {
      this.pursuit = undefined
      if (source !== 'burst') {
        this.pursuitReward = this.earnDefenseTide(PURSUIT_TIDE)
        this.pursuitFlashUntil = this.waveTime + 1.8
        this.audio.play('pursuit', e.x)
        this.ripple(e.x, e.y, 42, GOLD, 0.45)
      }
    }
    this.emit(e.x, e.y, e.boss >= 0 ? 65 : 9, e.boss >= 0 ? GOLD : PURPLE, e.boss >= 0 ? 145 : 60)
    this.fracture(e)
    if (e.boss < 0) this.audio.play('kill', e.x, e.kind, this.combo)
    if (this.burstFlash <= 0 && e.boss < 0) {
      this.haptics.play('kill', this.save.haptics)
      if (this.time >= this.impactReady) {
        this.stop = Math.max(this.stop, crit ? 0.064 : 0.032)
        this.impactReady = this.time + 0.16
      }
    }
    if (e.boss >= 0) {
      this.bosses++
      if (this.mode === 'rush') {
        this.splits.push(Math.round(this.time*1000))
        for (const guard of this.enemies.items) guard.alive = false
        for (const shot of this.bullets.items) if (shot.enemy) shot.alive = false
      }
      this.defeatedBoss = e.boss
      this.bossDefeatedThisWave = true
      this.boss = undefined
      this.ripple(e.x, e.y, 142, GOLD, 0.8)
      this.finishShot('boss', e.x, e.y)
      this.haptics.play('boss', this.save.haptics)
      this.audio.play('defeat', e.x, e.boss, this.combo)
    }
  }
  hurt(n: number, cause: HullCause = 'impact', from?: Point) {
    if (this.sea || this.phase !== 'battle') return
    if (this.shieldGrace > 0) return
    if (this.shield > 0) {
      if (this.shield === this.lv('shield')) this.shieldTime = 10
      this.shield--
      this.audio.play('shield')
      if (this.lv('shield')) this.shieldGrace = 0.18
      this.ripple(CX, CY, 65, CYAN)
      this.emit(CX, CY, 12, CYAN)
      return
    }
    n = Math.max(1, Math.round(n * (0.8 + this.latePressure * 0.39) * (1 - 0.04 * this.perm('ballast'))))
    if (this.phase === 'battle' && this.openingGuard > 0) {
      const absorbed = Math.min(n, this.openingGuard)
      this.openingGuard -= absorbed
      this.openingAbsorbed += absorbed
      n -= absorbed
      this.audio.play('shield')
      this.ripple(CX, CY, 58, CYAN)
      this.notify(CX, CY - 44, '潮幕 −' + absorbed, CYAN)
      if (n === 0) return
    }
    const lost = Math.min(this.hp, n)
    this.hullLoss += lost
    this.hullDamage[cause] = (this.hullDamage[cause] ?? 0) + lost
    this.hullHit = from && { angle: Math.atan2(from.y - CY, from.x - CX), until: this.time + 0.9 }
    this.hp = Math.max(0, this.hp - n)
    this.flash = 0.36
    this.shake = Math.max(this.shake, 0.32)
    this.stop = Math.max(this.stop, 0.05)
    this.haptics.play('hurt', this.save.haptics)
    this.audio.play('hurt', from?.x)
    this.notify(CX, CY - 24, '−' + Math.ceil(lost), PINK)
    this.emit(CX, CY, 13, GOLD)
    if (this.hp === 0) {
      this.phase = 'over'
      this.audio.play('over')
      this.audio.setScene('pause')
    }
  }
  get burstBossFraction() { return 0.26 + 0.08 * this.lv('nova') + 0.015 * this.perm('ignite') }
  get breachBurstBonus() { return this.canCounterCurrent && this.bossBreach > 0 ? 0.08 : 0 }
  burstBossDamage(enemy: Enemy) {
    return enemy.max * (this.burstBossFraction + (this.surgeSeal ? SEAL_BOSS_DAMAGE : 0) +
      (enemy === this.boss ? this.breachBurstBonus : 0))
  }
  get burstHeal() { return Math.min(this.maxHp - this.hp, 5 * this.lv('nova') + (this.keeper?.trait === 'afterglow' ? 10 : 0)) }
  get canBurst() {
    if (this.phase !== 'battle' || this.tide < 100) return false
    return !this.canCounterCurrent || this.burstHeal > 0 ||
      this.enemies.items.some(e => e.alive) || this.bullets.items.some(p => p.alive && p.enemy)
  }
  private bankTide(amount: number) {
    if (!this.canCounterCurrent || amount <= 0) return 0
    const banked = Math.min(TIDE_RESERVE_MAX - this.tideReserve, amount)
    this.tideReserve += banked
    return banked
  }
  private earnDefenseTide(amount: number) {
    const charge = Math.min(amount, 100 - this.tide)
    this.tide += charge
    return charge + this.bankTide(amount - charge)
  }
  get tideRepairAmount() {
    return Math.min(REPAIR_AMOUNT + (this.surgeSeal ? SEAL_REPAIR_BONUS : 0), this.maxHp - this.hp)
  }
  get tideRepairRadius() { return REPAIR_RADIUS + (this.surgeSeal ? SEAL_REPAIR_REACH : 0) }
  burst() {
    if (this.sea) {
      if (this.phase !== 'battle' || !this.sea.summon()) return false
      this.audio.play('select',this.cores[0].x)
      this.tide = 0
      return true
    }
    if (!this.canBurst) return false
    this.tide = 0
    this.bursts++
    if (this.breachBurstBonus) {
      this.breachBursts++
      this.notify(CX, CY - 82, '破潮爆發', GOLD)
    }
    this.burstFlash = 0.8
    this.burstMusic = 2.8
    this.finishShot('burst', CX, CY)
    this.haptics.play('burst', this.save.haptics)
    this.scoreBattle()
    this.audio.play(this.lv('nova') ? 'nova' : 'burst')
    this.ripple(CX, CY, 162, CYAN, 0.58)
    this.emit(CX, CY, 65, CYAN, 210)
    this.bullets.items.forEach(p => {
      if (p.enemy) p.alive = false
    })
    for (const e of this.enemies.items)
      if (e.alive) this.damage(e, e.boss >= 0 ? this.burstBossDamage(e) : e.hp + 1, false, 'burst', this.lv('nova') ? 'nova' : 'burst')
    if (this.lv('ember')) {
      this.delayPulse('ember', CX, CY, 0.58, 45)
      this.delayPulse('ember', CX, CY, 1.16, 45)
    }
    let refund = this.canCounterCurrent ? Math.min(this.tide, BURST_REFUND_CAP) : 0
    if (this.surgeSeal) {
      this.surgeSeal = false
      this.sealBursts++
      refund += SEAL_REFUND
    }
    this.tide = this.tideReserve + refund
    this.tideReserve = 0
    if (refund > 0) this.notify(CX, CY - 52, '爆發回流 ＋' + Math.round(refund) + '%', CYAN)
    this.hp += this.burstHeal
    if (this.lv('slow')) this.slow = 2 + this.lv('slow') * 0.4
    return true
  }
  get criticalHull() { return !this.sea && this.hp > 0 && this.hp <= this.maxHp / 4 }
  get repairTideCost() {
    return this.canCounterCurrent && this.criticalHull && this.tide < 100 && !this.emergencyRepairUsed
      ? EMERGENCY_TIDE_COST : 100
  }
  get canRepairTide() {
    return this.phase === 'battle' && !this.sea && this.tide >= this.repairTideCost && this.hp < this.maxHp
  }
  watchWard?: WatchEntry['watchWard']
  private watchWardActive = false
  get watchWardTime() { return this.watchWardActive ? this.repairWardTime : 0 }
  get watchWardThreat() {
    if (!this.canSweepCounter || this.phase !== 'battle' || this.watchWard || this.repairWardTime > 0 ||
        this.shield > 0 || this.shieldGrace > 0 || this.openingGuard > 0 || this.finishingPassage ||
        this.weather?.active('gravity')) return
    let closest: ReturnType<typeof shot> | undefined
    let time = 0.95
    for (const p of this.bullets.items) {
      if (!p.alive || !p.enemy) continue
      const arrival = hullArrival(p, this.slow)
      if (arrival >= time) continue
      time = arrival
      closest = p
    }
    return closest
  }
  castWatchWard() {
    if (this.canRepairTide || this.tide < WATCH_WARD_COST || !this.watchWardThreat) return false
    this.tide -= WATCH_WARD_COST
    this.watchWard = 'cast'
    this.watchWardActive = true
    this.repairWardUntil = this.time + WATCH_WARD_WINDOW
    this.audio.play('watchWard', CX)
    this.haptics.play('block', this.save.haptics)
    this.ripple(CX, CY, 53, CYAN, 0.45)
    this.notify(CX, CY - 40, '預護就緒', CYAN)
    return true
  }
  repairTide() {
    if (!this.canRepairTide) return false
    const cost = this.repairTideCost
    const emergency = cost < 100
    if (emergency) this.emergencyRepairUsed = true
    this.tide = this.tide - cost + this.tideReserve
    this.tideReserve = 0
    const amount = this.tideRepairAmount
    const radius = this.tideRepairRadius
    const sealed = this.surgeSeal
    if (sealed) {
      this.surgeSeal = false
      this.sealRepairs++
    }
    this.hp += amount
    this.repairs++
    this.watchWardActive = false
    if (this.canCounterCurrent) this.repairWardUntil = this.time + REPAIR_WARD_DURATION
    for (const p of this.bullets.items)
      if (p.alive && p.enemy && d2(p, center) <= radius ** 2) p.alive = false
    this.audio.play('repairTide', CX)
    this.haptics.play('block', this.save.haptics)
    this.ripple(CX, CY, radius, CYAN, 0.55)
    this.ripple(CX, CY, 56, GOLD, 0.7)
    this.emit(CX, CY, 22, CYAN, 80)
    this.notify(CX, CY - 40, (sealed ? '潮印回護' : emergency ? '緊急回護' : '回護') + ' ＋' + Math.round(amount), CYAN)
    return true
  }
  private loadRiposte() {
    this.pruneRipostes()
    if (this.riposteExpiries.length === RIPOSTE_CAPACITY) this.riposteExpiries.shift()
    const expiry = this.time + RIPOSTE_WINDOW
    // A carried arrow can have a longer lifetime than a fresh catch.
    if (this.riposteExpiries.length && this.riposteExpiries[0] > expiry)
      this.riposteExpiries.unshift(expiry)
    else this.riposteExpiries.push(expiry)
  }
  private settleRelay() {
    const relay = this.relay
    if (!relay) return
    this.relay = undefined
    const full = relay.capacity === 0
    const refund = full ? RELAY_REFUND : this.hasRelayBonuses ? this.relayCatches * RELAY_PARTIAL_REFUND : 0
    if (refund === 0) return
    this.relayRefund = this.earnDefenseTide(refund)
    if (!full) {
      if (this.relayRefund > 0) {
        this.ripple(relay.x, relay.y, RELAY_RADIUS, RELAY_COLOR, 0.35)
        this.notify(clamp(relay.x, 65, W - 65), relay.y - 24,
          '收燈回潮 ＋' + Number(this.relayRefund.toFixed(1)) + '%', RELAY_COLOR)
      }
      return
    }
    if (this.hasRelayBonuses) {
      this.loadRiposte()
      this.relayArrow = true
      this.haptics.play('block', this.save.haptics)
    }
    this.audio.play('relayFull', relay.x)
    this.ripple(relay.x, relay.y, RELAY_RADIUS + 12, RELAY_COLOR, 0.5)
    const label = this.relayArrow ? '滿燈 · 折潮箭' : this.relayRefund > 0
      ? '滿燈回潮 ＋' + Number(this.relayRefund.toFixed(1)) + '%' : '滿燈 · 潮已滿'
    this.notify(clamp(relay.x, 65, W - 65), relay.y - 24, label, RELAY_COLOR)
  }
  private startOverdrive() {
    const core = this.cores[0]
    this.overdriveUntil = this.time + OVERDRIVE_DURATION
    this.overdrives++
    this.audio.play('overdrive', core.x)
    this.ripple(core.x, core.y, 42, '#c9a5ff')
  }
  private intercept(p: ReturnType<typeof shot>) {
    this.blocks++
    this.audio.play('block', p.x)
    this.emit(p.x, p.y, 6, GOLD)
    const base = this.keeper?.trait === 'conductor' ? 6.5 : 1.5
    this.earnDefenseTide(base)
    const precision = this.canCounterCurrent && isPrecisionIntercept(p)
    if (precision && this.afterwave?.rounds.includes(p) && this.waveTime < this.afterwave.until)
      this.afterwave.precision = true
    if (precision && this.comboTime > 0)
      this.comboTime = Math.min(this.comboWindow, this.comboTime + PRECISION_COMBO_TIME)
    this.interceptCount++
    this.interceptTime = INTERCEPT_WINDOW
    if (this.interceptCount === INTERCEPT_TARGET) {
      this.interceptCount = this.interceptTime = 0
      this.interceptChains++
      const reserve = this.tideReserve
      this.earnDefenseTide(INTERCEPT_BONUS)
      this.audio.play(this.canCounterCurrent ? 'counter' : 'interceptChain', p.x)
      this.haptics.play('block', this.save.haptics)
      this.ripple(p.x, p.y, 36, GOLD, 0.42)
      if (this.canCounterCurrent) this.releaseCounterCurrent(p, precision)
      if (!precision) {
        const banked = Math.round((this.tideReserve - reserve) * 10) / 10
        const feedback = banked > 0 ? '餘潮 ＋' + banked + '%'
          : this.tide === 100 ? '三連攔 · 滿潮'
            : (this.canCounterCurrent ? '反潮' : '三連攔') + ' ＋' + INTERCEPT_BONUS + '%'
        this.notify(clamp(p.x, 60, W - 60), p.y - 18, feedback, GOLD)
      }
    }
    if (precision) {
      const linked = this.canLinkRelay(p)
      const before = this.overdriveUntil
      if (this.overdriveTime > 0)
        this.overdriveUntil = Math.min(this.time + OVERDRIVE_DURATION, this.overdriveUntil + OVERDRIVE_BLOCK_TIME)
      this.loadRiposte()
      this.earnDefenseTide(PRECISION_BONUS)
      const crossed = this.isLaneSwitch(p)
      let gained = 0
      if (this.mode === 'standard' || this.passage) {
        if (crossed) {
          gained = this.earnDefenseTide(SWITCH_BONUS)
          this.switchTide += gained
          this.laneSwitches++
          this.switchUntil = this.time + PRECISION_FLASH
          this.ripple(p.x, p.y, 37, '#c8b3ff', 0.45)
        }
        this.lastPrecision = { bearing: Math.atan2(-p.vy, -p.vx), until: this.time + SWITCH_WINDOW }
      }
      this.precisionBlocks++
      this.precisionUntil = this.time + PRECISION_FLASH
      this.audio.play(crossed ? 'laneSwitch' : 'precision', p.x)
      this.ripple(p.x, p.y, 25, '#8dffdc', 0.4)
      if (linked) {
        this.relayLane = undefined
        this.relayLink = true
        this.relayLinkFlash = this.time + 1.2
        this.startOverdrive()
        this.haptics.play('block', this.save.haptics)
      }
      this.notify(clamp(p.x, 62, W - 62), p.y - 18,
        linked ? '雙線合防 · 超頻' : crossed ? (this.interceptCount === 0 ? '換線反潮' : '換線攔截') + (gained ? ' ＋' + Number(gained.toFixed(1)) + '%' : '')
          : this.interceptCount === 0 ? '精準反潮' : this.overdriveUntil > before ? '攔截續超頻' : '精準攔截',
        crossed ? '#c8b3ff' : '#8dffdc')
    }
  }
  private releaseCounterCurrent(p: Point & { vx: number; vy: number }, precision: boolean) {
    const angle = Math.atan2(-p.vy, -p.vx)
    const arc = this.counterCurrent = { x: p.x, y: p.y, angle, reach: this.counterReach, until: this.time + COUNTER_FLASH }
    this.counterLastSweep = 0
    if (precision && this.canSweepCounter) {
      for (const round of this.bullets.items) {
        if (round === p || !counterSweeps(arc, round)) continue
        round.alive = false
        this.counterLastSweep++
        // Keep the effect legible without scaling the particle cost with dense volleys.
        if (this.counterLastSweep <= 6) this.emit(round.x, round.y, 4, GOLD, 52)
      }
      this.counterSwept += this.counterLastSweep
      if (this.counterLastSweep && !this.surgeSeal) {
        this.surgeSeal = true
        this.notify(CX, CY + 52, '取得潮印', GOLD)
      }
    }
    const power = 20 + this.wave * 2
    const enemies = this.enemies.items
    for (let i = 0, count = enemies.length; i < count; i++) {
      const e = enemies[i]
      if (!e.alive || e.hidden || e.submerged || !inCounterArc(arc, e)) continue
      this.damage(e, e.boss >= 0 ? Math.min(power, e.max * 0.04) : power, false, 'area', 'counter')
      if (e === this.boss && e.alive) {
        this.bossBreaches++
        this.breachUntil = this.time + BREACH_WINDOW
        this.ripple(e.x, e.y, 40, GOLD, 0.55)
      }
    }
  }
  private onHit(e: Enemy, p: ReturnType<typeof shot>) {
    if (p.weapon === 'riposte') {
      this.riposteHits++
      const followUp = e === this.boss && this.bossBreach > 0
      const before = e.hp
      this.damage(e, p.damage, false, 'shot', p.weapon)
      if (followUp && e.alive && e.hp < before) {
        this.breachUntil = Math.min(this.time + BREACH_WINDOW, this.breachUntil + BREACH_RIPOSTE_EXTENSION)
        this.ripple(e.x, e.y, 34, RIPOSTE_COLOR, 0.3)
      }
      this.emit(p.x, p.y, 5, RIPOSTE_COLOR, 48)
      return
    }
    const crit = this.rand() < 0.04 + this.lv('crit') * 0.1 + this.perm('lens') * 0.02
    const weapon = p.returning ? 'return' : p.hits.length > 1 ? 'pierce' : p.weapon
    this.damage(e, p.damage * (crit ? 2 : 1), crit, 'shot', weapon)
    this.emit(p.x, p.y, 3, CYAN, 37)
    this.audio.play(crit ? 'critical' : weapon === 'pierce' ? 'pierce' : 'hit', p.x)
    if (this.lv('blast')) {
      this.audio.play('blast', e.x)
      const r = 19 + this.lv('blast') * 6
      this.ripple(e.x, e.y, r, GOLD, 0.19)
      if (this.lv('quake')) this.delayPulse('quake', e.x, e.y, 0.32, p.damage * 0.8)
      for (const next of this.grid.near(e.x, e.y, r + 24, this.secondary))
        if (next !== e && d2(e, next) < (r + next.r) ** 2) this.damage(next, p.damage * 0.36, false, 'area', 'blast')
    }
    if (this.lv('arc') && (this.lv('storm') || this.rand() < 0.32)) {
      const visited = this.arcVisited
      visited.length = 1
      visited[0] = e.id
      let last = e
      const reach = this.wellLife > 0 && (e.x - this.wellX) ** 2 + (e.y - this.wellY) ** 2 < 90 ** 2 ? 125 : 85
      for (let i = 0; i < this.lv('arc'); i++) {
        let found: Enemy | undefined,
          dist = reach ** 2
        for (const next of this.grid.near(last.x, last.y, reach, this.secondary)) {
          const d = d2(last, next)
          if (d < dist && !next.submerged && !visited.includes(next.id)) {
            dist = d
            found = next
          }
        }
        if (!found) break
        if (i === 0) this.audio.play(this.lv('storm') ? 'storm' : 'arc', found.x)
        this.link(last, found, this.lv('storm') ? GOLD : PURPLE)
        if (i === 0 && this.lv('storm')) {
          const branch = this.grid
            .near(last.x, last.y, reach, this.secondary)
            .find(other => other !== found && other !== e && !other.submerged && d2(last, other) < reach ** 2)
          if (branch) {
            this.link(last, branch, GOLD)
            this.damage(branch, p.damage, false, 'area', 'storm')
            visited.push(branch.id)
          }
        }
        this.damage(found, p.damage * 0.74, false, 'area', this.lv('storm') ? 'storm' : 'arc')
        visited.push(found.id)
        last = found
      }
    }
    if (e.alive && e.boss < 0 && this.lv('push')) {
      const outward = Math.atan2(e.y - CY, e.x - CX)
      e.x += Math.cos(outward) * this.lv('push') * 4
      e.y += Math.sin(outward) * this.lv('push') * 4
    }
  }
  private shotStep(p: ReturnType<typeof shot>, dt: number, blockRadiusSq = (13 + this.lv('blade') * 2) ** 2, gravity = !!this.weather?.active('gravity')) {
    if (p.enemy && this.slow > 0) dt *= HOSTILE_SLOW_RATE
    if (gravity) this.weather?.pull(p, dt)
    if (p.canReturn && !p.returning && (p.life < 1.14 || p.x < 5 || p.y < 5 || p.x > W - 5 || p.y > H - 5)) {
      p.returning = true
      this.audio.play('return', p.x)
      p.hits.length = 0
      p.pierce = this.lv('pierce')
      p.homing = 0
      const a = Math.atan2(CY - p.y, CX - p.x)
      p.vx = Math.cos(a) * 320
      p.vy = Math.sin(a) * 320
      p.life = 2
    }
    if (p.returning && d2(p, center) < 10 ** 2) {
      p.alive = false
      return
    }
    if (p.homing && (p.steer -= dt) <= 0) {
      p.steer = 0.07
      const fog = this.weather?.active('mist')
      const lock = p.lockId
        ? this.enemies.items.find(e => e.id === p.lockId && e.alive && !e.hidden && !e.submerged && (!fog || d2(e,p) < FOG_REACH ** 2))
        : undefined
      const t = lock ?? this.nearest(p.x, p.y, p.hits.at(-1), fog ? FOG_REACH : 155)
      if (t) {
        const speed = Math.hypot(p.vx, p.vy),
          a = Math.atan2(p.vy, p.vx),
          b = Math.atan2(t.y - p.y, t.x - p.x)
        const turn = clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -0.12 * p.homing, 0.12 * p.homing)
        p.vx = Math.cos(a + turn) * speed
        p.vy = Math.sin(a + turn) * speed
      }
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.life -= dt
    if (p.life <= 0 || p.x < -35 || p.x > W + 35 || p.y < -35 || p.y > H + 35) {
      p.alive = false
      return
    }
    if (p.enemy) {
      for (const c of this.cores)
        if (d2(p, c) < blockRadiusSq) {
          p.alive = false
          this.intercept(p)
          return
        }
      const relay = this.relay
      if (relay && d2(p, relay) <= RELAY_RADIUS ** 2) {
        p.alive = false
        this.relayCatches++
        if (this.hasRelayBonuses && !this.relayLink && Number.isFinite(hullArrival(p, this.slow)))
          this.relayLane = { angle: Math.atan2(-p.vy, -p.vx), until: this.time + SWITCH_WINDOW }
        this.audio.play('relayCatch', p.x)
        this.ripple(p.x, p.y, 18, RELAY_COLOR, 0.28)
        if (--relay.capacity === 0) this.settleRelay()
        return
      }
      if (d2(p, center) < 19 ** 2) {
        p.alive = false
        // Stray rounds may reach the tower during the final shatter animation.
        if (this.finishingPassage) return
        if (this.repairWardTime > 0) {
          this.repairWardUntil = 0
          const watchWard = this.watchWardActive
          this.watchWardActive = false
          if (watchWard) this.watchWard = 'blocked'
          else this.wardBlocks++
          this.audio.play('shield', CX)
          this.ripple(CX, CY, 52, CYAN)
          this.notify(CX, CY - 40, watchWard ? '預護擋彈' : '回護擋彈', CYAN)
          return
        }
        this.hurt(p.damage, 'shot', p.vx || p.vy ? { x: CX - p.vx, y: CY - p.vy } : p)
      }
      return
    }
    for (const e of this.grid.near(p.x, p.y, p.r + 24, this.targets)) {
      if (!e.alive || e.submerged || d2(p, e) > (p.r + e.r) ** 2 || p.hits.includes(e.id)) continue
      p.hits.push(e.id)
      this.onHit(e, p)
      if (p.pierce-- <= 0) {
        if (p.canReturn && !p.returning) p.life = 1.1
        else p.alive = false
        break
      }
    }
  }
  private orbitStep(dt: number) {
    const diff = this.targetAngle - this.angle
    this.angle += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 16)
    this.radius += (this.targetRadius - this.radius) * Math.min(1, dt * 12)
    for (let i = 0; i < this.cores.length; i++) {
      const a = this.angle + (i * TAU) / this.cores.length,
        c = this.cores[i]
      c.x = CX + Math.cos(a) * this.radius
      c.y = CY + Math.sin(a) * this.radius
      for (const e of this.grid.near(c.x, c.y, 32 + this.lv('blade') * 3, this.targets)) {
        if (e.submerged || e.contact > 0 || d2(c, e) > (e.r + 8 + this.lv('blade') * 3) ** 2) continue
        e.contact = 0.36
        this.audio.play(this.lv('blade') ? 'blade' : 'contact', e.x)
        this.damage(e, 5 + this.lv('blade') * 5 + this.perm('edge') * 2, false, 'contact', this.lv('blade') ? 'blade' : 'contact')
        if (this.lv('razor')) {
          this.audio.play('razor', c.x)
          for (let j = 0; j < 6; j++) this.fire(c.x, c.y, a + (j * TAU) / 6, 260, 16, false, 0, 0, 'razor')
          this.ripple(c.x, c.y, 30, GOLD)
        }
        this.emit(e.x, e.y, 4, CYAN)
      }
    }
    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i]
      const a = this.time * 1.6 + (i * TAU) / this.drones.length
      d.x = CX + Math.cos(a) * 47
      d.y = CY + Math.sin(a) * 47
    }
  }
  private get atDestination() {
    return (this.mode === 'sprint' && this.sprintPractice === this.wave && this.wave < SPRINT_WAVES.length)
      || (this.passage && this.wave === FINAL_WAVE && this.defeatedBoss === this.weather?.sector.boss)
      || (this.trial && this.wave === TRIAL_WAVES && this.defeatedBoss === this.trial.boss)
      || (this.mode === 'rush' && this.bosses === ROTATION.length)
      || (this.mode === 'sprint' && this.wave === SPRINT_WAVES.length && this.defeatedBoss === SPRINT_BOSS)
  }
  get finishingPassage() {
    return !!this.atDestination && this.budget === 0 && !this.enemies.items.some(e => e.alive)
  }
  private waveEnd() {
    this.settleRelay()
    const tail = this.afterwave
    if (tail?.precision && this.hullLoss === tail.startLoss) {
      tail.reserve = this.bankTide(AFTERWAVE_RESERVE)
      this.stowedRiposte = true
    }
    if (this.oath) {
      const progress = this.oathProgress + Number(this.oath.id === 'guard' && this.hullLoss === 0)
      this.oath.progress = progress
      if (this.wave === this.oath.end && progress >= OATHS[this.oath.id].target) {
        this.oathDust += OATH_DUST
        this.vouchers++
        this.audio.play('haul')
      }
    }
    this.waves = this.wave
    if (this.mode === 'sprint') this.sprintSplits.push(Math.round(this.time * 1000))
    if (this.surge) {
      this.surgeClears++
      if (this.crossfire) this.crossfireClears++
      const bonus = this.surgeBonus
      this.waveSurgeDust = this.crossfire ? CROSSFIRE_DUST + (bonus ? CROSSFIRE_CLEAN_DUST : 0)
        : SURGE_DUST + (bonus ? SURGE_CLEAN_DUST : 0)
      this.surgeDust += this.waveSurgeDust
    }
    this.watchLog.push(this.watchEntry(true))
    if (this.watchLog.length > WATCH_LOG_LIMIT) this.watchLog.shift()
    this.cleanStreak = this.hullLoss === 0 ? this.cleanStreak + 1 : 0
    this.bestClean = Math.max(this.bestClean, this.cleanStreak)
    for (const item of this.drops.items) this.collect(item)
    this.drops.sweep()
    if (this.atDestination) {
      this.phase = 'victory'
      this.audio.setScene('pause')
      this.audio.play('evolve')
      return
    }
    if (this.earnsCleanTide && this.cleanStreak > 0 && this.cleanStreak % CLEAN_WAVES === 0) {
      this.waveCleanTide = Math.min(CLEAN_TIDE, 100 - this.tide)
      this.tide += this.waveCleanTide
      this.waveCleanReserve = this.bankTide((CLEAN_TIDE - this.waveCleanTide) / 2)
      this.cleanTide += this.waveCleanTide
    }
    this.phase = 'upgrade'
    this.waveRecovered = Math.min(this.maxHp - this.hp, this.waveRecovery())
    this.hp += this.waveRecovered
    if (this.mode === 'sprint') {
      const parts: readonly string[] = SPRINT_KITS[this.sprintKit].drafts[this.wave - 1]
      this.offers = parts.map(id => CARDS.find(card => card.id === id)!)
      this.audio.setScene('pause')
      this.audio.play('upgrade')
      return
    }
    const deck = this.trial?.beam ? beamDeck : CARDS
    const reserved = this.signatureCard
    const choices = deck.filter(c => this.lv(c.id) < 5 && (!reserved ||
      (c.id !== this.signature!.base && c.id !== this.signature!.partner)))
    // Once every system is fully upgraded the three basic systems remain draftable.
    if (choices.length < 3)
      for (const c of deck.filter(c => (this.trial?.beam ? ['power','tempo','mass'] : ['power','hull','repair']).includes(c.id)))
        if (!choices.includes(c)) choices.push(c)
    const recipes = this.recipes
    const ready = recipes.filter(e => this.lv(e.base) >= 5 && this.lv(e.partner) && !this.lv(e.id) && e.id !== reserved?.id)
    this.offers = reserved ? [reserved, ...ready.slice(0, 2)] : ready.slice(0, 3)
    // One slot follows the player's most developed recipe. The other slots still explore the full deck.
    const paths = recipes.filter(e => !this.lv(e.id) && !this.offers.includes(e))
    const priority = Math.max(0, ...paths.map(e => Math.min(5, this.lv(e.base))))
    const focus = paths.filter(e => this.lv(e.base) === priority)
    if (!reserved && focus.length && this.offers.length < 3) {
      const recipe = focus[Math.floor(this.draftRandom() * focus.length)]
      const wanted = priority >= 3 && !this.lv(recipe.partner) ? recipe.partner : recipe.base
      const index = choices.findIndex(c => c.id === wanted)
      if (index >= 0) this.offers.push(...choices.splice(index, 1))
    }
    while (this.offers.length < 3 && choices.length)
      this.offers.push(...choices.splice(Math.floor(this.draftRandom() * choices.length), 1))
    this.carriedUpgrade = this.reservedUpgrade && this.lv(this.reservedUpgrade.id) < 5 ? this.reservedUpgrade : undefined
    this.reservedUpgrade = undefined
    if (this.carriedUpgrade && !this.offers.includes(this.carriedUpgrade)) this.offers.push(this.carriedUpgrade)
    this.draftBase = [...this.offers]
    if (this.mode === 'standard') this.applyDraftTrack()
    this.audio.setScene('pause')
    this.audio.play(this.waveCleanTide > 0 || this.waveCleanReserve > 0 || this.waveSurgeDust ? 'cleanTide' : 'upgrade')
  }
  get signatureCard(): Card | undefined {
    const e = this.signature
    if (!e || this.lv(e.id)) return
    if (this.lv(e.base) >= 5 && this.lv(e.partner)) return e
    return CARDS.find(c => c.id === (this.lv(e.base) < 5 ? e.base : e.partner))
  }
  get wickDust() { return this.wicks * WICK_DUST }
  get activeRecipe() {
    return this.recipes.find(e => e.id === this.trackedRecipe && !this.lv(e.id))
  }
  get trackedPart() {
    const e = this.activeRecipe
    if (!e) return
    return this.lv(e.base) < 5 ? e.base : !this.lv(e.partner) ? e.partner : e.id
  }
  private applyDraftTrack() {
    this.offers = [...this.draftBase]
    const wanted = this.trackedPart
    if (!wanted || this.offers.some(c => c.id === wanted)) return
    const card = this.recipes.find(e => e.id === wanted) ?? CARDS.find(c => c.id === wanted)
    const replaceable = this.offers.slice().reverse().find(c => c.rarity !== 'evolved' && c !== this.carriedUpgrade)
    const slot = replaceable ? this.offers.indexOf(replaceable) : -1
    if (card && slot >= 0) this.offers[slot] = card
    else if (card && this.carriedUpgrade && this.offers.includes(this.carriedUpgrade)) this.offers.push(card)
  }
  trackRecipe(id: string) {
    if (this.phase !== 'upgrade' || this.mode !== 'standard') return false
    if (id && !this.recipes.some(e => e.id === id && !this.lv(e.id))) return false
    this.trackedRecipe = id || undefined
    if (!this.resupplied) this.applyDraftTrack()
    if (!this.offers.some(card => card.id === this.queuedUpgrade)) this.queuedUpgrade = ''
    return true
  }
  supplyPlan(family: Family) {
    const pool = CARDS.filter(c => c.family === family && this.lv(c.id) < 5 && !this.offers.some(o => o.id === c.id))
    const protectedPart = this.trackedPart
    // Shopping uses a separate stream, preserving future drafts and encounters.
    const rng = random(this.seed ^ Math.imul(this.wave, 0x5139a) ^ family.charCodeAt(0))
    return this.offers.flatMap((card, slot) =>
      card.rarity === 'evolved' || card.id === protectedPart || card.id === this.queuedUpgrade || card === this.carriedUpgrade || !pool.length
        ? [] : [{ slot, outgoing: card, incoming: pool.splice(Math.floor(rng() * pool.length), 1)[0] }])
  }
  isSuppliedCard(id: string) {
    return !!this.beforeSupply && !this.beforeSupply.cards.some(c => c.id === id)
  }
  resupply(family: Family) {
    if (this.phase !== 'upgrade' || this.mode !== 'standard' || this.vouchers < 1 || this.resupplied) return false
    const plan = this.supplyPlan(family)
    if (!plan.length) return false
    this.beforeSupply = { cards: [...this.offers], track: this.trackedRecipe }
    for (const { slot, incoming } of plan) this.offers[slot] = incoming
    this.vouchers--
    this.resupplied = family
    this.audio.play('equip')
    return true
  }
  undoSupply() {
    if (this.phase !== 'upgrade' || !this.resupplied || !this.beforeSupply) return false
    const { cards, track } = this.beforeSupply
    this.offers = cards
    this.beforeSupply = undefined
    this.resupplied = undefined
    this.vouchers++
    if (track !== this.trackedRecipe) this.applyDraftTrack()
    if (!this.offers.some(card => card.id === this.queuedUpgrade)) this.queuedUpgrade = ''
    return true
  }
  private workSignal(dt: number) {
    const s = this.salvage
    if (!s || s.stage !== 'working') return
    const before = s.progress
    const stage = s.step(dt, this.cores[0])
    if (stage === 'landed') {
      this.finds[s.kind]++
      this.vouchers++
      this.audio.play('haul', s.x)
      this.ripple(s.x, s.y, 43, FINDS[s.kind].ink, .6)
      this.notify(s.x, s.y - 16, FINDS[s.kind].find, FINDS[s.kind].ink)
    } else if (stage === 'lost') this.audio.play('back', s.x)
    else if (Math.floor(s.progress) > Math.floor(before)) {
      const core = this.cores[0]
      this.ripple(core.x, core.y, 28, FINDS[s.kind].ink)
      this.audio.play('pilotLight', core.x)
    }
  }
  forge(id: string, level: number) {
    const part = this.signatureCard
    if (this.phase !== 'upgrade' || !this.wicks || !part || part.id !== id || part.rarity === 'evolved'
      || this.lv(id) !== level || this.offers[0]?.id !== id) return false
    this.wicks--
    this.equip(id)
    this.forgedPart = part
    this.offers[0] = this.signatureCard!
    this.audio.play('forge')
    return true
  }
  private guideBoat(dt: number) {
    const p = this.pilot!
    const before = p.stage
    p.step(dt, this.cores[0])
    if (p.stage === before) return
    if (p.stage === 'meet') this.audio.play('pilotCall', p.first.x)
    if (p.stage === 'guide') {
      this.ripple(p.first.x, p.first.y, 33, GOLD)
      this.audio.play('pilotLight', p.first.x)
    }
    if (p.stage === 'home') {
      this.escorted++
      this.wicks++
      this.ripple(p.second.x, p.second.y, 40, CYAN)
      this.audio.play('pilotHome', p.second.x)
    }
  }
  private equip(id: string) {
    const evolution = EVOLUTIONS.findIndex(e => e.id === id)
    if (evolution >= 0) this.evolutionMask |= 1 << evolution
    this.discoveries.add((evolution >= 0 ? 'evo/' : 'card/') + id)
    this.levels[id] = this.lv(id) + 1
    if (id === 'hull') {
      const reinforcement = this.hullReinforcement
      this.maxHp += reinforcement
      this.hp += reinforcement
    }
    if (id === 'repair') this.hp = Math.min(this.maxHp, this.hp + 14)
    if (id === 'shield') this.shield++
    if (id === 'core') this.cores.push({ ...center })
    if (id === 'drone') this.drones.push({ ...center })
  }
  choose(id: string) {
    if (this.phase !== 'upgrade') return false
    const card = this.offers.find(c => c.id === id)
    if (!card) return false
    this.reservedUpgrade = id === this.queuedUpgrade ? undefined : this.reservableUpgrades.find(c => c.id === this.queuedUpgrade)
    this.queuedUpgrade = ''
    this.waveCard = this.forgedPart ? this.forgedPart.name + '、' + card.name : card.name
    this.equip(id)
    this.picks++
    if (this.mode === 'sprint') this.sprintDraftPicks.push(id)
    this.audio.play('equip')
    this.startWave()
    this.pickupText = '已裝配 · ' + card.name
    this.pickupTime = 2.4
    const evolved = EVOLUTIONS.find(e => e.id === id)
    if (evolved) {
      this.pickupText = '進化完成 · ' + evolved.name
      this.audio.play('evolve')
      this.ripple(this.cores[0].x, this.cores[0].y, 70, GOLD, 0.7)
    }
    return true
  }
  result(): Result {
    return {
      wave: this.wave,
      kills: this.kills,
      bosses: this.bosses,
      time: this.time,
      dailyKey: this.dailyKey,
      lootDust: this.lootDust,
      interceptChains: this.interceptChains,
      ...(this.precisionBlocks ? { precisionBlocks: this.precisionBlocks } : {}),
      ...(this.overdrives ? { overdrives: this.overdrives } : {}),
      repairs: this.repairs,
      ...(this.earnsCleanTide ? { cleanTide: Math.floor(this.cleanTide) } : {}),
      ...(this.surgeClears ? { surgeClears: this.surgeClears, surgeDust: this.surgeDust } : {}),
      ...(this.crossfireClears ? { crossfireClears: this.crossfireClears } : {}),
      combo: this.bestCombo, weapons: structuredClone(this.weapons), blocks: this.blocks, bursts: this.bursts,
      waves: this.waves, picks: this.picks, chests: this.chests,
      elites: this.elites,
      dust:
        Math.floor(
          (this.kills * 0.7 + this.waves * 4 + this.bosses * 12) * (1 + 0.12 * this.perm('salvage')),
        ) + this.lootDust + this.wickDust + this.findsTotal * FIND_DUST + this.surgeDust + this.oathDust,
    }
  }
  step(dt: number) {
    if (this.phase !== 'battle') return
    this.time += dt
    if (this.sea) {
      this.waveTime += dt
      this.orbitStep(dt)
      if (this.sea.step(dt,this.cores[0])) this.audio.play('loot',this.cores[0].x)
      this.tide = this.sea.cooldown===0 ? 100 : 100-25*this.sea.cooldown
      return
    }
    this.flash = Math.max(0, this.flash - dt)
    this.shake = Math.max(0, this.shake - dt)
    this.burstFlash = Math.max(0, this.burstFlash - dt)
    this.burstMusic = Math.max(0, this.burstMusic - dt)
    this.cinema = Math.max(0, this.cinema - dt)
    if (this.stop > 0) {
      const held = Math.min(this.stop, dt)
      this.stop -= held
      dt -= held
      if (dt <= 0) return
    }
    if (this.cinema > 0) dt *= 0.24 + 0.76 * (1 - this.cinema / this.cinemaDuration) ** 2
    this.waveTime += dt
    this.weather?.step(this, dt)
    if (this.trial?.barrage && (this.barrageIn-=dt)<=0) {
      const x = CX+Math.cos(this.barrageAngle)*172, y = CY+Math.sin(this.barrageAngle)*172
      for (let i=-3;i<=3;i++) this.fire(x,y,this.barrageAngle+Math.PI+i*.13,69+i%2*4,4,true)
      this.audio.play('enemy',x,Kind.Lance)
      this.barrageAngle += 2.40
      this.barrageIn = 4.8
    }
    // Share one grace budget between rotating to the next pack and aiming at the last few enemies.
    let grace = 0
    if (this.canCounterCurrent && this.combo > 0 && this.comboRelay > 0) {
      const betweenPacks = this.budget > 0 && this.spawnTime > dt && !this.enemies.items.some(e => e.alive)
      const sweep = this.sweepTarget()
      if (betweenPacks || sweep && !this.inMainRange(sweep)) grace = Math.min(dt, this.comboRelay)
    }
    this.carryingCombo = grace > 0
    this.comboRelay -= grace
    this.comboTime -= dt - grace
    if (this.comboTime <= 0) this.combo = 0
    if (this.relay && (this.relay.remaining -= dt) <= 0) this.settleRelay()
    this.interceptTime = Math.max(0, this.interceptTime - dt)
    if (this.interceptTime === 0) this.interceptCount = 0
    this.banner -= dt
    this.wellLife -= dt
    this.slow -= dt
    if (this.lv('well') && (this.wellTime -= dt) <= 0) {
      const e = this.nearest(CX, CY)
      if (e) {
        this.wellX = e.x
        this.audio.play('well', e.x)
        this.wellY = e.y
        this.wellLife = 2 + this.lv('well') * 0.5
      }
      this.wellTime = 5
    }
    if (this.lv('slow') && (this.slowTime -= dt) <= 0) {
      this.audio.play('slow')
      this.slow = 1.3 + this.lv('slow') * 0.48
      this.slowTime = 8
    }
    this.shieldGrace = Math.max(0, this.shieldGrace - dt)
    if (this.lv('shield') && this.shield < this.lv('shield') && (this.shieldTime -= dt) <= 0) {
      this.shield++
      this.shieldTime = 10
    }
    if (this.budget > 0 && (this.spawnTime -= dt) <= 0) this.spawnGroup()
    let closeEnemies = 0
    const enemyDt = dt * (this.slow > 0 ? 0.49 : 1) * (this.trial?.swift ? 1.24 : 1)
    for (const e of this.enemies.items) {
      if (!e.alive || this.phase !== 'battle') continue
      stepEnemy(this, e, enemyDt)
      if (e.alive && d2(e, center) < 90 ** 2) closeEnemies++
    }
    if (this.phase !== 'battle') return
    this.grid.rebuild(this.enemies.items)
    this.pulseStep(dt)
    this.orbitStep(dt)
    if (this.pilot) this.guideBoat(dt)
    if (this.salvage) this.workSignal(dt)
    const openingTime = this.openingTime
    const firingRate = 1 + (openingTime > 0 ? OPENING_RUSH_RATE - 1 : 0)
      + (this.overdriveTime > 0 ? OVERDRIVE_RATE - 1 : 0)
    if ((this.fireTime -= dt * firingRate) <= 0) {
      const fired = this.salvo()
      if (this.canCounterCurrent && !fired) {
        this.fireTime = 0
      } else {
        if (openingTime > 0 && fired) this.openingVolleys++
        this.volley++
        this.fireTime = this.shotInterval()
        if (this.weather?.active('storm') && this.radius > SAFE_ORBIT) this.fireTime *= 2
        if (this.lv('echo') && this.volley % Math.max(2, 7 - this.lv('echo')) === 0) this.echoTime = 0.12
      }
    }
    if (this.echoTime >= 0 && (this.echoTime -= dt) < 0) this.salvo(false, true)
    if (this.drones.length && (this.droneTime -= dt) <= 0) {
      this.salvo(true)
      this.droneTime = 0.68 / (1 + 0.12 * this.lv('tempo'))
      if (this.keeper?.trait === 'beekeeper') this.droneTime *= 0.7
    }
    if (this.lv('wake') && (this.wakeTime -= dt) <= 0) {
      const r = 38 + this.lv('wake') * 7
      for (const c of this.cores) {
        this.audio.play('wake', c.x)
        this.ripple(c.x, c.y, r, CYAN)
        for (const e of this.grid.near(c.x, c.y, r + 22, this.targets))
          if (d2(c, e) < (r + e.r) ** 2) this.damage(e, 5 + this.lv('wake') * 3, false, 'area', 'wake')
      }
      if (this.lv('undertow')) this.delayPulse('undertow', CX, CY, 0.4, 24)
      this.wakeTime = 2.15
    }
    const blockRadiusSq = (13 + this.lv('blade') * 2) ** 2
    const gravity = !!this.weather?.active('gravity')
    if (this.afterwave && this.waveTime >= this.afterwave.until) {
      for (const round of this.afterwave.rounds) round.alive = false
    }
    for (const p of this.bullets.items)
      if (p.alive && this.phase === 'battle') this.shotStep(p, dt, blockRadiusSq, gravity)
    if (this.phase !== 'battle') return
    this.lootStep(dt)
    const drag = 0.973 ** (dt * 60)
    for (const p of this.sparks.items) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= drag
      p.vy *= drag
      if (p.life <= 0) p.alive = false
    }
    for (const s of this.shards.items) {
      s.life -= dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.angle += s.spin * dt
      s.vy += s.gravity * dt
      if (s.life <= 0) s.alive = false
    }
    for (const l of this.labels.items) {
      l.life -= dt
      l.y -= dt * 23
      if (l.life <= 0) l.alive = false
    }
    for (const b of this.bolts.items) {
      b.life -= dt
      if (b.life <= 0) b.alive = false
    }
    for (const r of this.rings.items) {
      r.life -= dt
      r.r = r.end * (1 - Math.max(0, r.life / r.max) ** 2)
      if (r.life <= 0) r.alive = false
    }
    this.enemies.sweep()
    if (this.afterwave) {
      const rounds = this.afterwave.rounds
      for (let i = rounds.length - 1; i >= 0; i--)
        if (!rounds[i].alive) rounds.splice(i, 1)
    }
    this.bullets.sweep()
    this.sparks.sweep()
    this.labels.sweep()
    this.bolts.sweep()
    this.rings.sweep()
    this.shards.sweep()
    if (this.phase !== 'battle') return
    const enemiesCleared = this.budget === 0 && !this.enemies.items.length
    if (this.canCounterCurrent && enemiesCleared) this.combatSeconds ??= this.waveTime
    if (enemiesCleared && this.cinema === 0 && this.stop === 0 && this.salvage?.stage !== 'working') {
      if (this.canCounterCurrent && !this.atDestination && !this.afterwave) this.beginAfterwave()
      if (!this.afterwaveThreat && !this.afterwavePilot) {
        this.waveEnd()
        return
      }
    }
    this.updateScore(closeEnemies)
  }
}
