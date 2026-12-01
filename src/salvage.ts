import { random } from './calendar'
import { CX, CY, d2, type Point } from './space'

export const FINDS = {
  net: { name: '割網取匣', find: '繩紋銅匣', hint: '用主光核橫切兩段金繩', icon: 'split', ink: '#ffda91' },
  spool: { name: '截流收信', find: '潮汛信筒', hint: '在信筒沉入塔底前接住兩枚', icon: 'archive', ink: '#a5eada' },
  ray: { name: '伴鰩採光', find: '薄翼光鱗', hint: '跟住光鰩，貼近累積兩秒', icon: 'wind', ink: '#d3b9ff' },
} as const
export type SalvageKind = keyof typeof FINDS
export const FIND_ORDER = Object.keys(FINDS) as SalvageKind[]
export const FIND_DUST = 8
export function offerFor(wave: number): SalvageKind | undefined {
  const slot = wave % 5
  if (slot !== 2 && slot !== 4) return
  return FIND_ORDER[(Math.floor(wave / 5) * 2 + (slot === 4 ? 1 : 0)) % FIND_ORDER.length]
}

export interface SalvageView extends Point {
  kind: SalvageKind
  angle: number
  turn: number
  progress: number
  stage: 'working' | 'landed' | 'lost'
  close: boolean
}
const TAU = Math.PI * 2
const netHalf = 37
const rayReach = 31
const spoolPass = 2.85
const bearings = ['東', '東南', '南', '西南', '西', '西北', '北', '東北']

export class Salvage implements SalvageView {
  stage: SalvageView['stage'] = 'working'
  progress = 0
  elapsed = 0
  angle = 0
  x = CX
  y = CY
  close = false
  private readonly origin: number
  readonly turn: number
  private last: Point
  private spool = -1
  private caught = false
  constructor(readonly kind: SalvageKind, seed: number, wave: number, core: Point) {
    const rng = random(seed ^ Math.imul(wave, 0x326bf))
    this.origin = Math.floor(rng() * 8) * TAU / 8
    this.turn = rng() < .5 ? 1 : -1
    this.last = { ...core }
    this.place()
  }
  get remaining() {
    return Math.max(0, (this.kind === 'spool' ? 3 * spoolPass : 10) - this.elapsed)
  }
  get bearing() { return bearings[(Math.round(this.angle * 8 / TAU) % 8 + 8) % 8] }
  private place() {
    let radius = 104
    if (this.kind === 'net') {
      this.angle = this.origin + this.turn * this.progress * 2.36
    } else if (this.kind === 'spool') {
      const pass = Math.min(2, Math.floor(this.elapsed / spoolPass))
      if (this.spool !== pass) { this.spool = pass; this.caught = false }
      this.angle = this.origin + this.turn * pass * 2.36
      radius = 174 - Math.max(0, this.elapsed - pass * spoolPass - .55) * 62
    } else {
      this.angle = this.origin + this.turn * this.elapsed * .52
      radius = 108 + Math.sin(this.elapsed * .95) * 19
    }
    this.x = CX + Math.cos(this.angle) * radius
    this.y = CY + Math.sin(this.angle) * radius
  }
  step(dt: number, core: Point) {
    if (this.stage !== 'working') return this.stage
    this.elapsed += dt
    this.place()
    if (this.kind === 'net') {
      const nx = Math.cos(this.angle), ny = Math.sin(this.angle)
      const from = (this.last.x - this.x) * nx + (this.last.y - this.y) * ny
      const to = (core.x - this.x) * nx + (core.y - this.y) * ny
      if ((from < 0) !== (to < 0)) {
        const t = from / (from - to)
        const x = this.last.x + t * (core.x - this.last.x) - this.x
        const y = this.last.y + t * (core.y - this.last.y) - this.y
        if (Math.abs(-ny * x + nx * y) <= netHalf) this.progress++
      }
    } else if (this.kind === 'spool') {
      if (!this.caught && d2(core, this) <= 23 ** 2) {
        this.caught = true
        this.progress++
      }
      this.close = this.caught
    } else {
      this.close = d2(core, this) <= rayReach ** 2
      if (this.close) this.progress = Math.min(2, this.progress + dt)
    }
    this.last.x = core.x
    this.last.y = core.y
    if (this.progress >= 2) this.stage = 'landed'
    else if (!this.remaining) this.stage = 'lost'
    else if (this.kind === 'net') this.place()
    return this.stage
  }
}

// Working markers are also recorded in clips. Shape and movement identify each find.
export function drawSalvage(c: CanvasRenderingContext2D, s: SalvageView) {
  if (s.stage !== 'working' || (s.kind === 'spool' && s.close)) return
  c.save()
  c.globalCompositeOperation = 'source-over'
  c.translate(s.x, s.y)
  c.rotate(s.angle)
  c.strokeStyle = FINDS[s.kind].ink
  c.fillStyle = '#152932'
  c.lineWidth = 2
  if (s.kind === 'net') {
    // Paired floats, a braided rope and arrows pointing across the rope.
    c.beginPath()
    for (let y = -netHalf; y <= netHalf; y += 4) {
      const x = Math.sin(y * .43) * 2
      if (y === -netHalf) c.moveTo(x, y); else c.lineTo(x, y)
    }
    c.stroke()
    for (const y of [-netHalf, netHalf]) {
      c.beginPath(); c.ellipse(0, y, 6, 8, 0, 0, TAU); c.fill(); c.stroke()
      c.fillStyle = '#fbe1ab'; c.fillRect(-2, y - 2, 4, 4); c.fillStyle = '#152932'
    }
    c.beginPath()
    for (const d of [-1, 1]) {
      c.moveTo(d * 8, 0); c.lineTo(d * 21, 0)
      c.moveTo(d * 16, -5); c.lineTo(d * 21, 0); c.lineTo(d * 16, 5)
    }
    c.stroke()
  } else if (s.kind === 'spool') {
    c.setLineDash([3, 5]); c.lineWidth = 1
    c.beginPath(); c.moveTo(-13, 0); c.lineTo(-Math.max(13, Math.hypot(s.x-CX, s.y-CY)-37), 0); c.stroke()
    c.setLineDash([]); c.lineWidth = 2
    c.beginPath(); c.moveTo(-11, 0); c.lineTo(-6, -6); c.lineTo(10, -6); c.lineTo(10, 6); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke()
    c.fillStyle = '#d4ffe8'; c.fillRect(3, -6, 3, 12)
    c.beginPath(); c.moveTo(13, -3); c.lineTo(22, -3); c.moveTo(13, 3); c.lineTo(18, 3); c.stroke()
  } else {
    if (s.turn > 0) c.rotate(Math.PI)
    c.lineWidth = s.close ? 2 : 1
    c.setLineDash([3, 6]); c.beginPath(); c.arc(0, 0, rayReach, 0, TAU); c.stroke(); c.setLineDash([])
    c.lineWidth = 2; c.fillStyle = s.close ? '#866ca0' : '#4b3d65'
    c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(8, -4, 19, -6); c.quadraticCurveTo(15, 3, 3, 6)
    c.lineTo(0, 15); c.lineTo(-3, 6); c.quadraticCurveTo(-15, 3, -19, -6); c.quadraticCurveTo(-8, -4, 0, -9)
    c.fill(); c.stroke()
    c.fillStyle = '#f3e4ff'; c.fillRect(-2, -5, 4, 6)
    if (s.progress) { c.lineWidth = 3; c.beginPath(); c.arc(0, 0, rayReach, -Math.PI/2, -Math.PI/2 + s.progress * Math.PI); c.stroke() }
  }
  c.restore()
}
