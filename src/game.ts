import { BOSSES, CARDS, daily, random, TAU, type Card, type Save } from './data'
import { center, clamp, CX, CY, d2, Grid, H, Pool, W, type Point } from './space'
import type { Soundscape } from './audio'
import { Haptics } from './haptics'

export type Phase = 'battle' | 'upgrade' | 'over'
export type Enemy = ReturnType<typeof enemy>
function enemy() {
  return {
    alive: false,
    id: 0,
    kind: 0,
    boss: -1,
    x: 0,
    y: 0,
    hp: 0,
    max: 0,
    r: 0,
    speed: 0,
    age: 0,
    angle: 0,
    contact: 0,
    flash: 0,
    attack: 0,
    phase: 0,
    windup: 0,
    dash: 0,
    dx: 0,
    dy: 0,
    spawnX: 0,
    spawnY: 0,
    splitAt: 0,
  }
}
function shot() {
  return {
    alive: false,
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
  }
}
function particle() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, size: 0, color: '', kind: 0 }
}
function label() {
  return { alive: false, x: 0, y: 0, life: 0, text: '', color: '' }
}
function line() {
  return { alive: false, x: 0, y: 0, tx: 0, ty: 0, life: 0 }
}
function ring() {
  return { alive: false, x: 0, y: 0, r: 0, end: 0, life: 0, max: 0, color: '' }
}
function shard() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, life: 0, max: 0,
    sprite: '', part: 0, size: 0 }
}
export const ENEMY_ART = ['skate', 'mote', 'shell', 'ray']
export type Result = {
  wave: number
  kills: number
  dust: number
  time: number
  bosses: number
  dailyKey: string
}
const CYAN = '#61ffdb',
  GOLD = '#ffd283',
  PINK = '#ff879f',
  PURPLE = '#c290ff'
const variantBase = { speed: 1, fire: 1, hull: 1, tide: 1, count: 1 }

export class Game {
  readonly enemies = new Pool(enemy, 420, 100)
  readonly bullets = new Pool(shot, 1100, 180)
  readonly sparks = new Pool(particle, 850, 250)
  readonly labels = new Pool(label, 48, 16)
  readonly bolts = new Pool(line, 95)
  readonly rings = new Pool(ring, 40)
  readonly shards = new Pool(shard, 128, 40)
  readonly haptics = new Haptics()
  readonly grid = new Grid<Enemy>()
  readonly targets: Enemy[] = []
  readonly secondary: Enemy[] = []
  readonly cores: Point[] = []
  readonly drones: Point[] = []
  readonly levels: Record<string, number> = {}
  readonly variant: typeof variantBase
  readonly seed: number
  readonly dailyKey: string
  readonly rand: () => number
  private draftRandom: () => number
  private encounters: () => number
  private fxRandom: () => number
  private id = 0
  readonly talents: Record<string, number>
  phase: Phase = 'battle'
  wave = 0
  kills = 0
  bosses = 0
  time = 0
  waveTime = 0
  hp = 100
  maxHp = 100
  tide = 0
  combo = 0
  comboTime = 0
  shield = 0
  shieldTime = 0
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
  aiming = false
  angle = -Math.PI * 0.22
  targetAngle = this.angle
  radius = 87
  targetRadius = 87
  offers: Card[] = []
  boss: Enemy | undefined
  private echoTime = -1
  constructor(
    readonly save: Save,
    readonly audio: Soundscape,
    mode: 'standard' | 'daily',
    seed?: number,
    day = daily(),
  ) {
    this.dailyKey = mode === 'daily' ? day.key : ''
    this.seed = seed ?? (this.dailyKey ? day.seed : crypto.getRandomValues(new Uint32Array(1))[0])
    this.rand = random(this.seed)
    this.draftRandom = random(this.seed ^ 0xc531)
    this.fxRandom = random(this.seed ^ 0xe2f01)
    this.encounters = random(this.seed)
    this.talents = this.dailyKey ? {} : { ...save.talents }
    this.variant = this.dailyKey ? day : variantBase
    this.maxHp = this.hp = Math.round((100 + 12 * this.perm('armor')) * this.variant.hull)
    this.cores.push({ x: CX + Math.cos(this.angle) * this.radius, y: CY + Math.sin(this.angle) * this.radius })
    this.startWave()
  }
  lv(id: string) {
    return this.levels[id] || 0
  }
  perm(id: string) {
    return this.talents[id] || 0
  }
  move(x: number, y: number) {
    const dx = x - CX,
      dy = y - CY
    if (Math.hypot(dx, dy) > 5) this.targetAngle = Math.atan2(dy, dx)
    this.targetRadius = clamp(Math.hypot(dx, dy), 46, 151)
  }
  startWave() {
    this.wave++
    this.burstMusic = 0
    this.waveTime = 0
    this.phase = 'battle'
    this.spawned = 0
    this.boss = undefined
    this.encounters = random(this.seed ^ Math.imul(this.wave, 0x45d9f3b))
    this.total = Math.min(170, Math.round((8 + this.wave * 3.1) * this.variant.count))
    if (this.wave % 5 === 0) this.total = Math.ceil(this.total * 0.45)
    this.budget = this.total
    this.spawnTime = 0.4
    this.fireTime = 0.1
    this.banner = 2.1
    this.bullets.clear()
    this.echoTime = -1
    this.grid.rebuild(this.enemies.items)
    this.audio.play(this.wave % 5 === 0 ? 'boss' : 'wave')
    if (this.wave % 5 === 0) {
      this.boss = this.spawn(0, (Math.floor(this.wave / 5) - 1) % 4)
      this.notify(CX, CY - 66, BOSSES[(Math.floor(this.wave / 5) - 1) % 4], PINK)
    }
    this.updateScore(0)
  }
  get musicScene() {
    if (this.burstMusic > 0) return 'burst'
    if (this.boss?.alive) return 'boss'
    return this.crisis ? 'crisis' : 'battle'
  }
  private updateScore(closeEnemies: number) {
    const hull = this.hp / this.maxHp
    this.crisis = this.crisis ? hull < 0.45 || closeEnemies >= 3 : hull <= 0.32 || closeEnemies >= 6
    this.audio.setScene(this.musicScene)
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
    for (let i = 0; i < 4; i++) {
      if (!boss && this.shards.items.length >= this.shards.limit - 4) break
      if (!this.save.effects && i % 2) continue
      const s = this.shards.take()
      if (!s) break
      // Split the actual atlas tile into quarters; start each piece in its original position.
      const a = facing + (i < 2 ? -1 : 1) * (i % 2 ? Math.PI / 4 : 3 * Math.PI / 4)
      const v = (boss ? 85 : 54) + this.fxRandom() * 43
      s.sprite = boss ? 'boss' + e.boss : ENEMY_ART[e.kind]
      s.part = i
      s.size = size / 2
      s.x = e.x + Math.cos(a) * size * Math.SQRT2 / 4
      s.y = e.y + Math.sin(a) * size * Math.SQRT2 / 4
      s.vx = Math.cos(a) * v
      s.vy = Math.sin(a) * v
      s.angle = facing
      s.spin = (i % 2 ? -1 : 1) * (2 + this.fxRandom() * 4)
      s.max = s.life = (boss ? 0.9 : 0.44) + this.fxRandom() * 0.26
    }
  }
  spawn(kind: number, boss = -1, where?: Point) {
    const e = this.enemies.take()
    if (!e) return
    const rng = where ? this.rand : this.encounters
    const edge = Math.floor(rng() * 4)
    const x = edge === 0 ? -12 : edge === 1 ? W + 12 : 15 + rng() * (W - 30)
    const y = edge === 2 ? -10 : edge === 3 ? H + 10 : 30 + rng() * (H - 60)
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
    e.spawnX = e.x
    e.spawnY = e.y
    e.angle = rng() * TAU
    const factor = [1, 0.64, 1.75, 1.12][kind]
    e.max = e.hp =
      boss >= 0
        ? 135 + this.wave * 18 + 4.6 * this.wave ** 2
        : (8 + this.wave * 1.75 + 0.14 * this.wave ** 2) * factor
    e.r = boss >= 0 ? 22 : [9, 7, 12, 10][kind]
    e.speed = boss >= 0 ? 30 : ([28, 43, 21, 33][kind] + Math.min(36, this.wave * 0.92)) * this.variant.speed
    e.attack = boss >= 0 ? 2.3 : 2.8 + rng() * 2
    return e
  }
  private nearest(x: number, y: number, exclude = -1, max = Infinity) {
    let best: Enemy | undefined,
      dist = max * max
    for (const e of this.enemies.items) {
      if (!e.alive || e.id === exclude) continue
      const d = (e.x - x) ** 2 + (e.y - y) ** 2
      if (d < dist) {
        best = e
        dist = d
      }
    }
    return best
  }
  fire(x: number, y: number, a: number, speed: number, damage: number, hostile = false, homing = 0) {
    const p = this.bullets.take()
    if (!p) return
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
  }
  private salvo(drone = false) {
    const sources = drone ? this.drones : this.cores
    let fired = false
    for (const s of sources) {
      const target = this.nearest(s.x, s.y, -1, (drone ? 145 : 180) + 12 * this.lv('speed'))
      if (!target) continue
      fired = true
      const a = Math.atan2(target.y - s.y, target.x - s.x)
      const count = drone ? 1 : 1 + this.lv('split')
      const damage =
        (7.3 * (1 + 0.28 * this.lv('power')) + this.lv('mass') * 2) *
        (1 + 0.08 * this.perm('focus')) *
        (drone ? 0.56 : s === this.cores[0] ? 1 : 0.78)
      for (let i = 0; i < count; i++)
        this.fire(
          s.x,
          s.y,
          a + (i - (count - 1) / 2) * 0.17,
          245 + 40 * this.lv('speed'),
          damage,
          false,
          this.lv('seek') + (drone ? 1 : 0),
        )
    }
    if (fired && !drone) this.audio.play('shoot')
  }
  emit(x: number, y: number, n: number, color: string, speed = 62) {
    if (!this.save.effects) n = Math.ceil(n * 0.32)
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
    if (t) Object.assign(t, { x, y, life: 0.68, text, color })
  }
  ripple(x: number, y: number, end: number, color: string, duration = 0.4) {
    const r = this.rings.take()
    if (r) Object.assign(r, { x, y, r: 2, end, life: duration, max: duration, color })
  }
  damage(e: Enemy, n: number, crit = false) {
    if (!e.alive) return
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
    e.alive = false
    this.kills++
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1
    this.comboTime = 2.8
    this.tide = Math.min(
      100,
      this.tide +
        (4 + Math.min(8, this.combo) * 0.8) *
          (1 + 0.22 * this.lv('tide') + 0.08 * this.perm('charge')) *
          this.variant.tide,
    )
    this.emit(e.x, e.y, e.boss >= 0 ? 65 : 9, e.boss >= 0 ? GOLD : PURPLE, e.boss >= 0 ? 145 : 60)
    this.fracture(e)
    if (this.burstFlash <= 0 && e.boss < 0) {
      this.audio.play('kill', this.combo)
      this.haptics.play('kill', this.save.haptics)
      if (this.time >= this.impactReady) {
        this.stop = Math.max(this.stop, crit ? 0.064 : 0.032)
        this.impactReady = this.time + 0.16
      }
    }
    if (this.kills % 6 === 0) this.hp = Math.min(this.maxHp, this.hp + this.lv('mend') * 2)
    if (e.boss >= 0) {
      this.bosses++
      this.defeatedBoss = e.boss
      this.boss = undefined
      this.ripple(e.x, e.y, 142, GOLD, 0.8)
      this.finishShot('boss', e.x, e.y)
      this.haptics.play('boss', this.save.haptics)
      this.audio.play('defeat')
    }
  }
  hurt(n: number) {
    if (this.shield > 0) {
      this.shield--
      this.ripple(CX, CY, 65, CYAN)
      this.emit(CX, CY, 12, CYAN)
      return
    }
    this.hp = Math.max(0, this.hp - n)
    this.flash = 0.36
    this.shake = Math.max(this.shake, 0.32)
    this.stop = Math.max(this.stop, 0.05)
    this.haptics.play('hurt', this.save.haptics)
    this.audio.play('hurt')
    this.notify(CX, CY - 24, '−' + Math.round(n), PINK)
    this.emit(CX, CY, 13, GOLD)
    if (this.hp === 0) {
      this.phase = 'over'
      this.audio.play('over')
      this.audio.setScene('pause')
    }
  }
  burst() {
    if (this.phase !== 'battle' || this.tide < 100) return false
    this.tide = 0
    this.burstFlash = 0.8
    this.burstMusic = 2.8
    this.finishShot('burst', CX, CY)
    this.haptics.play('burst', this.save.haptics)
    this.audio.setScene('burst')
    this.audio.play('burst')
    this.ripple(CX, CY, 162, CYAN, 0.58)
    this.emit(CX, CY, 65, CYAN, 210)
    this.bullets.items.forEach((p) => {
      if (p.enemy) p.alive = false
    })
    for (const e of this.enemies.items)
      if (e.alive) this.damage(e, e.boss >= 0 ? e.max * (0.26 + 0.08 * this.lv('nova')) : e.hp + 1)
    this.tide = 0
    this.hp = Math.min(this.maxHp, this.hp + 5 * this.lv('nova'))
    if (this.lv('slow')) this.slow = 2 + this.lv('slow') * 0.4
    return true
  }
  private bossStep(e: Enemy, dt: number) {
    e.attack -= dt
    const toward = Math.atan2(CY - e.y, CX - e.x)
    if (e.boss === 2) {
      if (e.windup > 0) {
        e.windup -= dt
        if (e.windup <= 0) {
          e.dash = 0.95
          e.contact = 0
        }
        return
      }
      if (e.dash > 0) {
        e.dash -= dt
        e.x += e.dx * dt * 235
        e.y += e.dy * dt * 235
        if (d2(e, center) < 30 ** 2 && e.contact <= 0) {
          this.hurt(13)
          e.contact = 1.2
        }
        return
      }
    }
    const radius = e.boss === 2 ? 149 : 123
    const a = e.age * (e.boss === 0 ? 0.25 : 0.34) - Math.PI / 2
    const tx = CX + Math.cos(a) * radius,
      ty = CY + Math.sin(a) * radius
    const dist = Math.hypot(tx - e.x, ty - e.y) || 1
    e.x += ((tx - e.x) / dist) * Math.min(dist, e.speed * dt * 1.8)
    e.y += ((ty - e.y) / dist) * Math.min(dist, e.speed * dt * 1.8)
    if (e.boss === 1 && e.hp / e.max < 0.8 - 0.24 * e.splitAt && e.splitAt < 3) {
      e.splitAt++
      for (let i = 0; i < 3; i++)
        this.spawn(1, -1, { x: e.x + Math.cos((i * TAU) / 3) * 20, y: e.y + Math.sin((i * TAU) / 3) * 20 })
      this.ripple(e.x, e.y, 46, PURPLE)
    }
    if (e.attack > 0) return
    e.phase++
    if (e.boss === 0) {
      for (let i = 0; i < 12; i++) this.fire(e.x, e.y, e.phase * 0.23 + (i * TAU) / 12, 66, 5, true)
      this.fire(e.x, e.y, toward, 90, 6, true)
      e.attack = 1.85
    } else if (e.boss === 1) {
      for (let i = -1; i <= 1; i++) this.fire(e.x, e.y, toward + i * 0.2, 90, 6, true)
      e.attack = 2.15
    } else if (e.boss === 2) {
      e.windup = 0.85
      e.dx = Math.cos(toward)
      e.dy = Math.sin(toward)
      e.angle = toward
      e.attack = 3.9
    } else {
      for (let i = 0; i < 3; i++)
        this.spawn(i % 2, -1, {
          x: e.x + Math.cos((i * TAU) / 3) * 22,
          y: e.y + Math.sin((i * TAU) / 3) * 22,
        })
      this.ripple(e.x, e.y, 46, PINK)
      this.fire(e.x, e.y, toward, 90, 8, true)
      e.attack = 4.3
    }
  }
  private enemyStep(e: Enemy, dt: number) {
    e.age += dt
    e.contact -= dt
    e.flash = Math.max(0, e.flash - dt)
    if (e.boss >= 0) {
      this.bossStep(e, dt)
      return
    }
    const a = Math.atan2(CY - e.y, CX - e.x)
    const swerve =
      e.kind === 3 ? Math.sin(e.age * 3 + e.id) * 0.58 : e.kind === 1 ? Math.sin(e.age * 4) * 0.18 : 0
    e.angle = a + swerve
    let speed = e.speed
    if (this.wellLife > 0) {
      const dx = this.wellX - e.x,
        dy = this.wellY - e.y,
        dist = Math.hypot(dx, dy)
      if (dist < 60 + this.lv('well') * 7) {
        speed *= 0.45
        e.x += dx * dt * 0.7
        e.y += dy * dt * 0.7
      }
    }
    e.x += Math.cos(e.angle) * speed * dt
    e.y += Math.sin(e.angle) * speed * dt
    if (e.kind === 3 && (e.attack -= dt) <= 0) {
      this.fire(e.x, e.y, a, 88, 4, true)
      e.attack = 3.8
    }
    if (d2(e, center) < (18 + e.r) ** 2) {
      e.alive = false
      this.hurt(e.kind === 2 ? 10 : 6)
      return
    }
  }
  private onHit(e: Enemy, p: ReturnType<typeof shot>) {
    const crit = this.rand() < 0.04 + this.lv('crit') * 0.1
    this.damage(e, p.damage * (crit ? 2 : 1), crit)
    this.emit(p.x, p.y, 3, CYAN, 37)
    this.audio.play('hit')
    if (this.lv('push') && e.boss < 0) {
      e.x += Math.cos(e.angle + Math.PI) * this.lv('push') * 4
      e.y += Math.sin(e.angle + Math.PI) * this.lv('push') * 4
    }
    if (this.lv('blast')) {
      const r = 19 + this.lv('blast') * 6
      this.ripple(e.x, e.y, r, GOLD, 0.19)
      for (const next of this.grid.near(e.x, e.y, r + 24, this.secondary))
        if (next !== e && d2(e, next) < (r + next.r) ** 2) this.damage(next, p.damage * 0.36)
    }
    if (this.lv('arc') && this.rand() < 0.32) {
      const visited = [e.id]
      let last = e
      const reach = this.wellLife > 0 && d2(e, { x: this.wellX, y: this.wellY }) < 90 ** 2 ? 125 : 85
      for (let i = 0; i < this.lv('arc'); i++) {
        let found: Enemy | undefined,
          dist = reach ** 2
        for (const next of this.grid.near(last.x, last.y, reach, this.secondary)) {
          const d = d2(last, next)
          if (d < dist && !visited.includes(next.id)) {
            dist = d
            found = next
          }
        }
        if (!found) break
        const l = this.bolts.take()
        if (l) Object.assign(l, { x: last.x, y: last.y, tx: found.x, ty: found.y, life: 0.16 })
        this.damage(found, p.damage * 0.74)
        visited.push(found.id)
        last = found
      }
    }
  }
  private shotStep(p: ReturnType<typeof shot>, dt: number) {
    if (p.enemy && this.slow > 0) dt *= 0.48
    if (p.homing && (p.steer -= dt) <= 0) {
      p.steer = 0.07
      const t = this.nearest(p.x, p.y, p.hits.at(-1), 155)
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
        if (d2(p, c) < (13 + this.lv('blade') * 2) ** 2) {
          p.alive = false
          this.emit(p.x, p.y, 6, GOLD)
          this.tide = Math.min(100, this.tide + 1.5)
          return
        }
      if (d2(p, center) < 19 ** 2) {
        p.alive = false
        this.hurt(p.damage)
      }
      return
    }
    for (const e of this.grid.near(p.x, p.y, p.r + 24, this.targets)) {
      if (!e.alive || d2(p, e) > (p.r + e.r) ** 2 || p.hits.includes(e.id)) continue
      p.hits.push(e.id)
      this.onHit(e, p)
      if (p.pierce-- <= 0) {
        p.alive = false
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
        if (e.contact > 0 || d2(c, e) > (e.r + 8 + this.lv('blade') * 3) ** 2) continue
        e.contact = 0.36
        this.damage(e, 5 + this.lv('blade') * 5)
        this.emit(e.x, e.y, 4, CYAN)
      }
    }
    this.drones.forEach((d, i) => {
      const a = this.time * 1.6 + (i * TAU) / this.drones.length
      d.x = CX + Math.cos(a) * 47
      d.y = CY + Math.sin(a) * 47
    })
  }
  private waveEnd() {
    this.phase = 'upgrade'
    this.hp = Math.min(this.maxHp, this.hp + this.lv('repair') * 6 + this.perm('regen') * 3)
    const choices = CARDS.filter((c) => this.lv(c.id) < 5)
    // Once every system is fully upgraded the three basic systems remain draftable.
    if (choices.length < 3)
      for (const c of CARDS.filter((c) => ['power', 'hull', 'repair'].includes(c.id)))
        if (!choices.includes(c)) choices.push(c)
    this.offers = []
    for (let i = 0; i < 3; i++)
      this.offers.push(...choices.splice(Math.floor(this.draftRandom() * choices.length), 1))
    this.audio.setScene('pause')
    this.audio.play('upgrade')
  }
  choose(id: string) {
    if (this.phase !== 'upgrade' || !this.offers.some((c) => c.id === id)) return false
    this.levels[id] = this.lv(id) + 1
    if (id === 'hull') {
      this.maxHp += 22
      this.hp += 22
    }
    if (id === 'repair') this.hp = Math.min(this.maxHp, this.hp + 9)
    if (id === 'shield') this.shield++
    if (id === 'core') this.cores.push({ ...center })
    if (id === 'drone') this.drones.push({ ...center })
    this.audio.play('tap')
    this.startWave()
    return true
  }
  result(): Result {
    return {
      wave: this.wave,
      kills: this.kills,
      bosses: this.bosses,
      time: this.time,
      dailyKey: this.dailyKey,
      dust: Math.floor(
        (this.kills * 0.7 + (this.wave - 1) * 4 + this.bosses * 12) * (1 + 0.12 * this.perm('salvage')),
      ),
    }
  }
  step(dt: number) {
    if (this.phase !== 'battle') return
    this.time += dt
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
    this.comboTime -= dt
    if (this.comboTime <= 0) this.combo = 0
    this.banner -= dt
    this.wellLife -= dt
    this.slow -= dt
    if (this.lv('well') && (this.wellTime -= dt) <= 0) {
      const e = this.nearest(CX, CY)
      if (e) {
        this.wellX = e.x
        this.wellY = e.y
        this.wellLife = 2 + this.lv('well') * 0.5
      }
      this.wellTime = 5
    }
    if (this.lv('slow') && (this.slowTime -= dt) <= 0) {
      this.slow = 1.3 + this.lv('slow') * 0.48
      this.slowTime = 8
    }
    if (this.lv('shield') && this.shield < this.lv('shield') && (this.shieldTime -= dt) <= 0) {
      this.shield++
      this.shieldTime = 12
    } else if (this.shield === this.lv('shield')) this.shieldTime = 12
    if (this.budget > 0 && (this.spawnTime -= dt) <= 0) {
      const group =
        this.wave < 3
          ? 1
          : Math.min(this.budget, 1 + Math.floor(this.encounters() * Math.min(5, 1 + this.wave / 3)))
      for (let i = 0; i < group; i++)
        this.spawn(Math.floor(this.encounters() * Math.min(4, 1 + Math.ceil(this.wave / 1.8))))
      this.budget -= group
      this.spawned += group
      this.spawnTime =
        Math.max(0.17, 0.92 - this.wave * 0.025) *
        (0.78 + this.encounters() * 0.48) *
        (1 + (group - 1) * 0.65)
    }
    let closeEnemies = 0
    for (const e of this.enemies.items) {
      if (!e.alive || this.phase !== 'battle') continue
      this.enemyStep(e, dt * (this.slow > 0 ? 0.49 : 1))
      if (e.alive && d2(e, center) < 90 ** 2) closeEnemies++
    }
    if (this.phase !== 'battle') return
    this.grid.rebuild(this.enemies.items)
    this.orbitStep(dt)
    if ((this.fireTime -= dt) <= 0) {
      this.salvo()
      this.volley++
      this.fireTime = 0.37 / (1 + 0.19 * this.lv('tempo') + 0.05 * this.perm('cadence')) / this.variant.fire
      if (this.lv('echo') && this.volley % Math.max(2, 7 - this.lv('echo')) === 0) this.echoTime = 0.12
    }
    if (this.echoTime >= 0 && (this.echoTime -= dt) < 0) this.salvo()
    if (this.drones.length && (this.droneTime -= dt) <= 0) {
      this.salvo(true)
      this.droneTime = 0.68 / (1 + 0.12 * this.lv('tempo'))
    }
    if (this.lv('wake') && (this.wakeTime -= dt) <= 0) {
      const r = 38 + this.lv('wake') * 7
      for (const c of this.cores) {
        this.ripple(c.x, c.y, r, CYAN)
        for (const e of this.grid.near(c.x, c.y, r + 22, this.targets))
          if (d2(c, e) < (r + e.r) ** 2) this.damage(e, 5 + this.lv('wake') * 3)
      }
      this.wakeTime = 2.15
    }
    for (const p of this.bullets.items) if (p.alive && this.phase === 'battle') this.shotStep(p, dt)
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
      s.vy += 31 * dt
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
    this.bullets.sweep()
    this.sparks.sweep()
    this.labels.sweep()
    this.bolts.sweep()
    this.rings.sweep()
    this.shards.sweep()
    if (this.phase !== 'battle') return
    this.updateScore(closeEnemies)
    if (this.budget === 0 && !this.enemies.items.length && this.cinema === 0 && this.stop === 0) this.waveEnd()
  }
}
