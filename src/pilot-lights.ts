import { random } from './calendar'
import { CX, CY, d2, type Point } from './space'

const bearings = ['東', '東南', '南', '西南', '西', '西北', '北', '東北']
export const PILOT_BOATS = ['灰帆郵艇', '雙井測深艇', '霧海採藻船', '礁線修燈艇', '倒礁探潮舟'] as const
export const WICK_DUST = 8
const holdTime = 0.28
const crossingTime = 1.15
export type PilotStage = 'waiting' | 'meet' | 'guide' | 'home' | 'missed'
type Light = Point & { bearing: string }
export interface PilotView {
  first: Light
  second: Light
  stage: PilotStage
  hold: number
  crossing: number
  farewell: number
}
function light(index: number, radius: number): Light {
  const angle = index * Math.PI / 4
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle), bearing: bearings[index] }
}

export class PilotLights implements PilotView {
  readonly first: Light
  readonly second: Light
  stage: PilotStage = 'waiting'
  remaining = 11
  hold = 0
  crossing = 0
  farewell = 0
  private wait = 2.3
  constructor(seed: number, sector: number, wave: number) {
    const rng = random(seed ^ Math.imul(sector + 1, 0x2afcb) ^ Math.imul(wave, 0x794d))
    const first = Math.floor(rng() * 8)
    const turn = (rng() < .5 ? -1 : 1) * (2 + Math.floor(rng() * 2))
    this.first = light(first, 118)
    this.second = light((first + turn + 8) % 8, 88)
  }
  get target() { return this.stage === 'meet' ? this.first : this.second }
  get underway() { return this.stage === 'waiting' || this.stage === 'meet' || this.stage === 'guide' }
  limitApproach(seconds: number) {
    if (this.stage === 'waiting') this.wait = 0
    this.remaining = Math.min(this.remaining, seconds)
  }
  step(dt: number, core: Point) {
    if (this.stage === 'waiting') {
      this.wait -= dt
      if (this.wait <= 0) this.stage = 'meet'
      return
    }
    if (this.stage === 'home' || this.stage === 'missed') {
      this.farewell = Math.min(1, this.farewell + dt / 1.8)
      return
    }
    this.remaining = Math.max(0, this.remaining - dt)
    if (!this.remaining) {
      this.stage = 'missed'
      return
    }
    if (this.stage === 'guide') this.crossing = Math.min(1, this.crossing + dt / crossingTime)
    // A thumb may stray at the edge. Let partial light drain instead of resetting it in one frame.
    this.hold = Math.min(1, Math.max(0, this.hold + (d2(core, this.target) <= 24 ** 2 ? dt : -dt * .6) / holdTime))
    if (this.hold < 1) return
    if (this.stage === 'meet') {
      this.stage = 'guide'
      this.hold = 0
    } else if (this.crossing >= 1) this.stage = 'home'
  }
}

// The replay uses the same chart symbols and boat path as the live sea.
export function drawPilotLights(c: CanvasRenderingContext2D, p: PilotView, time: number, quiet: boolean, accent: string) {
  if (p.stage === 'waiting' || p.farewell >= 1) return
  const a = p.first, b = p.second, arrived = p.stage === 'home', missed = p.stage === 'missed'
  const t = p.crossing, bend = 4 * t * (1 - t)
  const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2
  const bowX = (midX - CX) * .32, bowY = (midY - CY) * .32
  let x = a.x + (b.x - a.x) * t + bend * bowX
  let y = a.y + (b.y - a.y) * t + bend * bowY
  if (arrived) { x += (CX - b.x) * p.farewell; y += (CY - b.y) * p.farewell }
  const opacity = 1 - p.farewell
  c.save()
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = opacity
  c.strokeStyle = '#eedbb48c'
  c.lineWidth = 1.3
  c.setLineDash([3, 6])
  c.beginPath(); c.moveTo(a.x, a.y)
  c.quadraticCurveTo(midX + bowX * 2, midY + bowY * 2, b.x, b.y); c.stroke()
  c.setLineDash([])
  for (let i = 0; i < 2; i++) {
    const l = i === 0 ? a : b
    const active = i === 0 ? p.stage === 'meet' : p.stage === 'guide'
    const lit = arrived || (i === 0 && p.stage === 'guide')
    c.globalAlpha = opacity * (active || lit ? 1 : .68)
    c.fillStyle = '#0d2431'
    c.strokeStyle = lit ? '#9debd1' : active ? '#ffe3a4' : '#c7d7d9'
    c.lineWidth = active ? 2.2 : 1.3
    c.beginPath(); c.arc(l.x, l.y, active ? 21 : 13, 0, Math.PI * 2); c.fill(); c.stroke()
    if (active && p.hold > 0) {
      c.lineWidth = 3.5; c.strokeStyle = '#ffdf8d'
      c.beginPath(); c.arc(l.x, l.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.hold); c.stroke()
    }
    c.fillStyle = lit ? '#a5f3d4' : '#fff0c6'
    c.textAlign = 'center'; c.font = 'bold 15px system-ui'
    c.fillText(lit ? '✓' : String(i + 1), l.x, l.y + 5)
  }
  c.globalAlpha = opacity
  c.translate(x, y - 29 + (quiet ? 0 : Math.sin(time * 3) * 1.2))
  if (b.x < a.x) c.scale(-1, 1)
  // Low hull, brass lantern, split rig and a short wake keep the skiff distinct from enemies.
  c.fillStyle = '#d8fff0'; c.fillRect(-16, 5, 7, 1); c.fillRect(-14, 8, 11, 1)
  c.lineWidth = 1.2; c.strokeStyle = '#10222a'; c.fillStyle = '#e7c48d'
  c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, -2); c.lineTo(7, 5); c.lineTo(-7, 5); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = '#fff0cb'; c.fillRect(-1, -17, 1.5, 17)
  c.fillStyle = accent; c.beginPath(); c.moveTo(-2, -15); c.lineTo(-3, -2); c.lineTo(-10, -2); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = '#fff2cc'; c.beginPath(); c.moveTo(1, -13); c.lineTo(8, -4); c.lineTo(1, -3); c.closePath(); c.fill()
  c.fillStyle = missed ? '#c4bdb0' : '#ffdc78'; c.fillRect(8, -5, 3, 3)
  c.restore()
}
