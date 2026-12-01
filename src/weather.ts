import type { Game } from './game'
import type { Sector } from './campaign'
import { CX, CY, W, H, clamp } from './space'
import { TAU } from './data'

export const SAFE_ORBIT = 86
export const FOG_REACH = 96
const WELL_RADIUS = 112

export class Weather {
  stage: 'calm' | 'warning' | 'active' = 'calm'
  angle = 0
  x = CX
  y = CY
  private fired = 0
  private cycle = -1
  private elapsed = 0
  constructor(readonly sector: Sector, private readonly seed: number, private readonly calm: number) {}
  reset() {
    this.cycle = -1
    this.elapsed = 0
    this.stage = 'calm'
  }
  step(g: Game, dt: number) {
    this.elapsed += dt
    const period = this.calm + 6
    const cycle = Math.floor(this.elapsed / period)
    const phase = this.elapsed % period
    if (cycle !== this.cycle) {
      this.cycle = cycle
      this.angle = this.seed % TAU + cycle * 2.4 + g.wave * 1.8
      const radius = this.sector.climate === 'gravity' ? 94 : 168
      this.x = CX + Math.cos(this.angle) * radius
      this.y = CY + Math.sin(this.angle) * radius
      this.fired = 0
    }
    const nextStage = phase < this.calm ? 'calm' : phase < this.calm + 2 ? 'warning' : 'active'
    if (nextStage === 'warning' && this.stage !== nextStage) g.audio.play('weather')
    this.stage = nextStage
    const activeTime = phase - this.calm - 2
    if (this.stage !== 'active' || this.sector.climate !== 'meteor' || g.settlingWave) return
    if (this.fired < 3 && activeTime >= this.fired * 1.05) {
      this.fired++
      g.fire(this.x, this.y, this.angle + Math.PI, 104, 5, true)
      g.ripple(this.x, this.y, 22, this.sector.color)
    }
  }
  active(type: Sector['climate']) {
    return this.stage === 'active' && this.sector.climate === type
  }
  pull(point: { x: number; y: number }, dt: number) {
    const dx = this.x - point.x, dy = this.y - point.y
    const falloff = 1 - Math.hypot(dx, dy) / WELL_RADIUS
    if (falloff <= 0) return
    point.x += dx * dt * falloff * 1.4
    point.y += dy * dt * falloff * 1.4
  }
  draw(c: CanvasRenderingContext2D, g: Game) {
    if (this.stage === 'calm') return
    const active = this.stage === 'active'
    const color = this.sector.color
    c.save()
    c.lineWidth = 1.3
    c.strokeStyle = color
    c.fillStyle = color
    c.globalAlpha = active ? 0.65 : 0.44
    if (!active) c.setLineDash([4, 6])
    switch (this.sector.climate) {
      case 'meteor':
        c.translate(CX, CY)
        c.rotate(this.angle)
        c.beginPath()
        c.moveTo(22, 0)
        c.lineTo(171, 0)
        c.stroke()
        for (let i = 0; i < 3; i++) {
          const x = 45 + (i * 42 + 120 - (this.elapsed * 35) % 120) % 120
          c.beginPath()
          c.moveTo(x + 6, -4)
          c.lineTo(x, 0)
          c.lineTo(x + 6, 4)
          c.stroke()
        }
        break
      case 'gravity':
        c.translate(this.x, this.y)
        c.rotate(-this.elapsed * 0.65)
        for (let i = 0; i < 4; i++) {
          c.rotate(Math.PI / 2)
          c.beginPath()
          c.moveTo(6, 0)
          c.bezierCurveTo(19, 30, 66, 16, 50, -44)
          c.stroke()
        }
        c.beginPath()
        c.arc(0, 0, 10, 0, TAU)
        c.fillStyle = '#0b0618'
        c.fill()
        c.stroke()
        break
      case 'mist': {
        const core = g.cores[0]
        if (active) {
          c.beginPath()
          c.rect(-W, -H, W * 3, H * 3)
          c.arc(core.x, core.y, FOG_REACH, 0, TAU, true)
          c.fillStyle = '#628981'
          c.globalAlpha = 0.23
          c.fill('evenodd')
        }
        c.beginPath()
        c.arc(core.x, core.y, FOG_REACH, 0, TAU)
        c.stroke()
        break
      }
      case 'storm':
        c.translate(CX, CY)
        c.beginPath()
        c.arc(0, 0, SAFE_ORBIT, 0, TAU)
        c.stroke()
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4)
          const sway = Math.sin(i + this.elapsed * 3) * 9
          c.beginPath()
          c.moveTo(103, sway)
          c.lineTo(117, sway - 8)
          c.lineTo(114, sway)
          c.lineTo(137, sway - 11)
          c.stroke()
        }
        break
      case 'undertow':
        for (let i = 0; i < 3; i++) {
          const radius = 175 - ((this.elapsed * 28 + i * 28) % 84)
          c.globalAlpha = clamp((radius - 91) / 140, 0.05, 0.48)
          for (let j = 0; j < 6; j++) {
            c.beginPath()
            c.arc(CX, CY, radius, j * TAU / 6 + 0.1, j * TAU / 6 + 0.85)
            c.stroke()
          }
        }
    }
    c.restore()
  }
}
