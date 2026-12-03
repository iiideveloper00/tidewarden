import { CORES, TAU } from './data'
import { drawPilotLights } from './pilot-lights'
import { drawSalvage } from './salvage'
import { AFFIXES, CAPTAINS, frontAt, Kind, SPECIES } from './encounters'
import { Game, RIPOSTE_COLOR, VANGUARD_WINDOW, type Enemy } from './game'
import { drawRelay, RELAY_COLOR, RELAY_RADIUS } from './relay'
import { CX, CY, H, W, clamp } from './space'
import { Sprites } from './sprites'
import { KEEPERS } from './campaign'
import { Seascape } from './seascape'
import { Watchtower, towerKit } from './watchtower'
import { Bloom } from './bloom'
import { bossRemnant, creaturePose, hitExposure } from './creature-art'
import { FOG_REACH } from './weather'
import { lantern } from './lanterns'
import { BREACH_WINDOW, COUNTER_HALF_ANGLE, INTERCEPT_RADIUS, INTERCEPT_TARGET, URGENT_ROUND_WINDOW, drawCounterArc, drawRepairWard, flankIntercept, forecastSweep, hullArrival, inCounterArc, interceptTime, relayCovers, roundTravelTime } from './interception'
import { aimedVolleyPending } from './bosses'
import { VANGUARD_GOLD, traceVanguard } from './shot-art'

const BREACH_GOLD = '#ffdc8a'

function glowSprite(r: number, g: number, b: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!,
    light = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [pos, alpha] of [
    [0, 0.7],
    [0.17, 0.48],
    [0.44, 0.18],
    [1, 0],
  ])
    light.addColorStop(pos, 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')')
  c.fillStyle = light
  c.fillRect(0, 0, 64, 64)
  return canvas
}
function lighthouseBeam() {
  const tile = document.createElement('canvas')
  tile.width = 178
  tile.height = 36
  const c = tile.getContext('2d')!
  const ink = c.createLinearGradient(0, 0, tile.width, 0)
  ink.addColorStop(0, '#ffcd6b42')
  ink.addColorStop(1, '#ffc76f00')
  c.fillStyle = ink
  c.beginPath()
  c.moveTo(0, 18)
  c.lineTo(178, 0)
  c.lineTo(178, 36)
  c.fill()
  return tile
}
function hostileMarker() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 28
  const c = tile.getContext('2d')!
  c.scale(2, 2)
  c.lineWidth = 3.1
  c.strokeStyle = '#ffcb70'
  c.beginPath()
  c.moveTo(7, 2)
  c.lineTo(11, 7)
  c.lineTo(7, 12)
  c.lineTo(3, 7)
  c.closePath()
  c.lineJoin = 'round'
  c.stroke()
  return tile
}
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D
  private sky: Seascape
  private nextSky?: Seascape
  private prepareTimer = 0
  private readonly tower: Watchtower
  private readonly bloom: Bloom
  private scale = 1
  private ox = 0
  private oy = 0
  private w = 0
  private h = 0
  private ratio = 1
  private tier = -1
  private readonly beam = lighthouseBeam()
  private readonly hostileGlyph = hostileMarker()
  private zoom = 1
  private panX = 0
  private panY = 0
  private waveScale = 1
  private observer: ResizeObserver
  private readonly aura = [
    glowSprite(75, 250, 209),
    glowSprite(255, 184, 83),
    glowSprite(190, 119, 255),
    glowSprite(255, 110, 150),
    glowSprite(255, 215, 117),
    glowSprite(157, 181, 255),
  ]
  private trail = Array.from({ length: 22 }, () => ({ x: CX, y: CY, nx: 0, ny: 0 }))
  private trailHead = 0
  private trailTime = -1
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly sprites: Sprites,
    readonly game: Game,
    private readonly wavefront: HTMLElement,
    private readonly practice = false,
    private readonly externalCaptainHud = false,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.sky = new Seascape(game.seed, game.visualSector)
    const keeper = game.keeper ? KEEPERS.indexOf(game.keeper) : 0
    this.tower = new Watchtower(sprites, towerKit(game.talents, keeper))
    this.bloom = new Bloom(canvas)
    this.resize()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
  }
  destroy() {
    window.clearTimeout(this.prepareTimer)
    this.observer.disconnect()
    this.bloom.destroy()
  }
  preparePassage() {
    const sector = this.game.visualSectorAt(this.game.wave + 1)
    if (this.sky.sector === sector || this.nextSky?.sector === sector) return
    window.clearTimeout(this.prepareTimer)
    this.prepareTimer = window.setTimeout(() => {
      if (this.game.phase === 'upgrade') this.nextSky = new Seascape(this.game.seed, sector)
    }, 90)
  }
  resize() {
    const bounds = this.canvas.getBoundingClientRect()
    this.w = bounds.width
    this.h = bounds.height
    this.resizeBuffer()
    this.scale = Math.min(this.w / W, this.h / H) || 1
    this.ox = (this.w - W * this.scale) / 2
    this.oy = (this.h - H * this.scale) / 2
    const x = bounds.left + this.ox + CX * this.scale
    const y = bounds.top + this.oy + CY * this.scale
    this.wavefront.style.left = x - 120 + 'px'
    this.wavefront.style.top = y - 120 + 'px'
    this.waveScale = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / 120
    this.draw()
  }
  private resizeBuffer() {
    this.tier = this.game.renderTier
    this.ratio = Math.min(window.devicePixelRatio || 1, 1 + this.tier * 0.5)
    const w = Math.max(1, Math.round(this.w * this.ratio))
    const h = Math.max(1, Math.round(this.h * this.ratio))
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
  }
  point(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect()
    return {
      x: ((x - r.left - this.ox) / this.scale - this.panX) / this.zoom,
      y: ((y - r.top - this.oy) / this.scale - this.panY) / this.zoom,
    }
  }
  dragDistance(pixels: number) {
    return pixels / this.scale
  }
  private markStraggler(e: Enemy, inRange?: boolean, pursuit = false) {
    const c = this.ctx
    const x = clamp(e.x, 20, W - 20), y = clamp(e.y, 30, H - 34)
    const inside = x === e.x && y === e.y
    const radius = e.r + 9
    c.save()
    c.globalCompositeOperation = 'source-over'
    c.translate(x, y)
    c.beginPath()
    if (inside) {
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2)
        c.moveTo(radius - 7, -radius)
        c.lineTo(radius, -radius)
        c.lineTo(radius, -radius + 7)
      }
    } else {
      c.rotate(Math.atan2(e.y - y, e.x - x))
      c.moveTo(-5, -7)
      c.lineTo(4, 0)
      c.lineTo(-5, 7)
    }
    if (inRange === false) c.setLineDash([3, 2])
    c.strokeStyle = '#081b28'
    c.lineWidth = 5
    c.stroke()
    c.strokeStyle = pursuit ? '#ffd283' : inRange ? RIPOSTE_COLOR : '#96f3ff'
    c.lineWidth = 2
    c.stroke()
    c.restore()
  }
  private drawBearing(angle: number, armed: boolean, incoming: boolean, pursuit = false) {
    const c = this.ctx, g = this.game
    const dx = Math.cos(angle), dy = Math.sin(angle)
    const distance = Math.min((CX - 22) / Math.abs(dx), ((dy < 0 ? CY : H - CY) - 22) / Math.abs(dy))
    const crossfire = incoming && g.crossfire
    c.save()
    c.globalCompositeOperation = 'source-over'
    c.translate(CX + dx * distance, CY + dy * distance)
    c.rotate(angle)
    c.fillStyle = armed || pursuit ? '#302317ed' : crossfire ? '#1d152be8' : '#112534ed'
    c.strokeStyle = armed || pursuit ? '#ffd283' : crossfire ? '#ffc2f3' : '#91d9ff'
    c.lineWidth = 2
    c.fillRect(-17, -14, 34, 28)
    c.strokeRect(-17, -14, 34, 28)
    c.fillStyle = c.strokeStyle
    if (armed) c.fillRect(-17, -14, 34 * clamp(1 - g.waveTime / VANGUARD_WINDOW, 0, 1), 3)
    if (incoming) c.fillRect(-17, 11, 34 * clamp(1 - g.spawnTime / g.reinforcementWindow, 0, 1), 3)
    for (const x of crossfire || pursuit ? [-7, 3] : [0]) {
      c.beginPath()
      c.moveTo(x + 3, -6)
      c.lineTo(x - 3, 0)
      c.lineTo(x + 3, 6)
      c.stroke()
    }
    c.restore()
  }
  private circle(x: number, y: number, r: number, color: string, width = 1) {
    const c = this.ctx
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.stroke()
  }
  private drawRelayLinkLane(c: CanvasRenderingContext2D) {
    c.beginPath()
    for (const y of [-5, 5]) {
      c.moveTo(-15, y)
      c.lineTo(-11, y - 4)
      c.lineTo(-7, y)
      c.lineTo(-11, y + 4)
      c.closePath()
    }
    c.lineWidth = 4
    c.strokeStyle = '#0b1722'
    c.stroke()
    c.fillStyle = RELAY_COLOR
    c.fill()
  }
  private drawSwitchLane(c: CanvasRenderingContext2D) {
    c.beginPath()
    c.moveTo(11, -6)
    c.lineTo(11, 6)
    c.lineWidth = 5
    c.strokeStyle = '#0b1722'
    c.stroke()
    c.lineWidth = 2
    c.strokeStyle = '#d1bfff'
    c.stroke()
  }
  private drawCoveredLane(c: CanvasRenderingContext2D) {
    c.lineWidth = 1.5
    c.strokeStyle = RELAY_COLOR
    c.setLineDash([3, 3])
    c.beginPath()
    c.arc(0, 0, 12, 0, TAU)
    c.stroke()
  }
  private wake(color: string) {
    const c = this.ctx,
      g = this.game,
      lead = g.cores[0],
      trail = this.trail
    if (this.trailTime < 0) {
      for (const q of trail) {
        q.x = lead.x
        q.y = lead.y
      }
    }
    if (g.time - this.trailTime >= 1 / 60 - 0.001) {
      const prev = trail[this.trailHead]
      this.trailHead = (this.trailHead + 1) % trail.length
      const q = trail[this.trailHead]
      const dx = lead.x - prev.x,
        dy = lead.y - prev.y
      const length = Math.max(1, Math.hypot(dx, dy))
      q.x = lead.x
      q.y = lead.y
      q.nx = -dy / length
      q.ny = dx / length
      this.trailTime = g.time
    }
    // Walk down the wake and back along its opposite edge to taper it without a blur filter.
    c.fillStyle = color
    c.globalAlpha = 0.38
    c.beginPath()
    for (let edge = 0; edge < 2; edge++) {
      for (let n = 0; n < trail.length; n++) {
        const i = edge ? trail.length - 1 - n : n
        const q = trail[(this.trailHead + 1 + i) % trail.length]
        const width = ((edge ? -1 : 1) * 3.2 * i) / (trail.length - 1)
        const x = q.x + q.nx * width,
          y = q.y + q.ny * width
        if (edge === 0 && n === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
    }
    c.closePath()
    c.fill()
    for (let layer = 0; layer < g.effectTier; layer++) {
      c.beginPath()
      for (let i = 0; i < trail.length; i++) {
        const q = trail[(this.trailHead + 1 + i) % trail.length]
        const t = i / (trail.length - 1)
        const spread = (layer ? -1 : 1) * Math.sin(t * Math.PI) * 4.5
        const x = q.x + q.nx * spread,
          y = q.y + q.ny * spread
        if (i === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.strokeStyle = layer ? '#defff7' : color
      c.globalAlpha = layer ? 0.56 : 0.74
      c.lineWidth = layer ? 0.8 : 1.15
      c.stroke()
    }
    c.globalAlpha = 1
  }
  private sight(x: number, y: number, tx: number, ty: number, color: string) {
    const c = this.ctx
    c.setLineDash([4, 6])
    c.strokeStyle = color
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(tx, ty)
    c.stroke()
    c.setLineDash([])
  }
  private warnings(e: Enemy) {
    const c = this.ctx
    if (e.boss >= 4 && e.age < 1.6 && this.game.save.intensity > 0 && !this.game.save.quietLight) {
      const t = e.age / 1.6,
        fade = Math.sin(Math.PI * t) * this.game.save.intensity
      const ink = CAPTAINS[e.boss].color
      c.save()
      c.globalAlpha = fade
      c.strokeStyle = ink
      if (e.boss === 4) {
        for (let i = 0; i < 3; i++) {
          c.beginPath()
          c.ellipse(e.x, e.y + 18 + i * 5, 18 + t * 34 + i * 7, 4 + i * 2, 0, 0, TAU)
          c.stroke()
        }
      } else if (e.boss === 5) {
        for (const side of [-1, 1]) {
          const x = e.x + side * (28 + t * 50),
            y = e.y - 12 + t * 29
          for (const offset of [-7, 0, 7]) this.sight(e.x + side * 12, e.y + offset, x, y + offset * 2, ink)
          this.circle(x, y, 7, ink, 2)
        }
      } else if (e.boss === 6) {
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4
          this.circle(e.x + Math.cos(a) * (12 + t * 35), e.y + 16 + Math.sin(a) * 11 - t * 46, 2 + (i % 3), ink)
        }
      } else {
        const radius = 68 * (1 - t)
        for (const side of [-1, 1]) {
          const x = e.x + Math.cos(t * Math.PI) * radius * side,
            y = e.y + Math.sin(t * Math.PI) * radius * side
          this.circle(x, y, 19, ink, 2)
          this.circle(x + side * 3, y, 15, ink)
        }
      }
      c.restore()
    }
    if (e.boss === 7 && e.age > 1.6) {
      this.sight(e.x, e.y, e.anchorX, e.anchorY, '#eab18348')
      c.globalAlpha = 0.65
      this.sprites.draw(c, 'boss7', e.anchorX, e.anchorY, 40, -e.age * 0.2)
      c.globalAlpha = 1
    }
    const col = this.game.save.colorAssist ? '#ffd176' : e.boss >= 0 ? CAPTAINS[e.boss].color : '#ff9b9b'
    if (aimedVolleyPending(e)) {
      this.sight(e.x, e.y, CX, CY, col + 'b3')
      this.circle(e.x, e.y, e.r + 5 + e.attack * 19, col, 1.5)
    }
    if (e.boss === 5 && e.repeat > 0) {
      this.sight(e.otherX, e.anchorY, CX, CY, col)
      this.circle(e.otherX, e.anchorY, 5 + 10 * e.repeat, col, 2)
    }
    if (e.windup <= 0) return
    if (e.boss === 5) {
      for (const x of [e.anchorX, e.otherX]) {
        this.sight(e.x, e.y, x, e.anchorY, col)
        this.sight(x, e.anchorY, CX, CY, col)
        this.circle(x, e.anchorY, 5 + e.windup * 6, col, 2)
      }
    } else if (e.boss === 6) {
      this.sight(e.x, e.y, e.anchorX, e.anchorY, col + '88')
      this.circle(e.anchorX, e.anchorY, 12 + e.windup * 25, col, 2)
      this.circle(e.anchorX, e.anchorY, 12, col)
    } else if (e.boss === 4 || e.boss === 7) {
      this.circle(e.x, e.y, 15 + e.windup * 35, col, 2)
      if (e.boss === 7 || e.stage === 3) {
        this.circle(e.anchorX, e.anchorY, 12 + e.windup * 18, col)
        this.sight(e.anchorX, e.anchorY, CX, CY, col)
      }
    } else if (e.kind === Kind.Fuse) {
      this.circle(e.x, e.y, 77, '#ff94934d')
      this.circle(e.x, e.y, 10 + e.windup * 22, col, 2)
    } else this.sight(e.x, e.y, CX, CY, col)
  }
  draw(rejoining = false, departureAim = false) {
    if (this.tier !== this.game.renderTier) this.resizeBuffer()
    const c = this.ctx,
      g = this.game,
      k = this.scale * this.ratio,
      col = CORES[g.skin].color
    const strength = g.save.quietLight ? 0 : g.save.intensity
    const typeScale = g.save.typeSize === 'larger' ? 1.3 : g.save.typeSize === 'large' ? 1.15 : 1
    const waveVisible = g.burstFlash > 0 && strength > 0
    if (this.wavefront.hidden === waveVisible) this.wavefront.hidden = !waveVisible
    if (waveVisible) {
      const remaining = g.burstFlash / 0.8
      this.wavefront.style.transform = 'scale(' + (0.035 + 1.18 * (1 - remaining ** 1.5) * this.waveScale) + ')'
      this.wavefront.style.opacity = String(Math.sqrt(remaining) * strength)
    }
    const progress = 1 - g.cinema / g.cinemaDuration
    const lens = strength * Math.min(1, progress * 11) * (1 - progress) ** 1.4
    const fringe = lens * 5 + strength * g.flash * 4
    let dx = 0,
      dy = 0
    if (g.save.shake && g.shake > 0) {
      dx = Math.sin(g.time * 143) * g.shake * 6 * strength
      dy = Math.cos(g.time * 113) * g.shake * 5 * strength
    }
    this.zoom = 1 + lens * (g.finisher === 'boss' ? 0.135 : 0.092)
    this.panX = (1 - this.zoom) * CX + lens * (CX - g.focusX) * 0.17 + dx / this.scale
    this.panY = (1 - this.zoom) * CY + lens * (CY - g.focusY) * 0.17 + dy / this.scale
    c.setTransform(k, 0, 0, k, this.ox * this.ratio, this.oy * this.ratio)
    const drift = g.save.quietLight ? 0 : 1
    const offsetX = (g.cores[0].x - CX) * .047 * drift,
      offsetY = (g.cores[0].y - CY) * .047 * drift
    c.imageSmoothingEnabled = true
    const marginX = this.ox / this.scale + 8,
      marginY = this.oy / this.scale + 8
    if (this.sky.sector !== g.visualSector) {
      this.sky = this.nextSky?.sector === g.visualSector ? this.nextSky : new Seascape(g.seed, g.visualSector)
      this.nextSky = undefined
    }
    this.sky.draw(c, marginX, marginY, g.time * drift, offsetX, offsetY, this.tier)
    const rhythm = strength && g.phase === 'battle' ? g.audio.rhythm() : undefined
    const tideLight = (rhythm?.beat ?? 0) * strength
    if (rhythm) {
      if (this.tier > 0) {
        const radius = 142 + tideLight * 15
        c.globalAlpha = tideLight * .32
        c.drawImage(this.aura[g.boss?.alive ? 3 : (g.scoreSector + 2) % 6], CX - radius, CY - radius * 1.36, radius * 2, radius * 2)
      }
      if (rhythm.kill > .015) {
        const x = CX + rhythm.pan * CX
        const width = this.tier === 0 ? 110 : 190
        c.globalAlpha = rhythm.kill * strength * .59
        c.drawImage(this.aura[1], x - width/2, CY - width*.95, width, width*1.58)
      }
    }
    c.globalAlpha = 1
    c.translate(this.panX, this.panY)
    c.scale(this.zoom, this.zoom)
    g.weather?.draw(c, g)
    if (g.trial?.barrage && g.barrageIn <= 1.35) {
      const x = CX+Math.cos(g.barrageAngle)*172, y = CY+Math.sin(g.barrageAngle)*172
      c.save()
      c.strokeStyle = '#ffcb70'; c.lineWidth = 1.5; c.setLineDash([5,6])
      c.beginPath(); c.moveTo(x,y); c.lineTo(CX,CY); c.stroke()
      c.setLineDash([])
      this.circle(x,y,7+g.barrageIn*7,'#ffcb70',2)
      c.restore()
    }
    if (g.sea) {
      for (let band=0;band<4;band++) {
        c.strokeStyle = ['#87dacc36','#80d7c328','#aeb9e42e','#a4ddc725'][band]
        c.lineWidth = 1.6
        c.beginPath()
        for (let x=-20;x<=W+20;x+=8) {
          const y = CY+108+band*12+Math.sin(x/64+g.time*.18+band*.39)*11+Math.cos(x/31-band)*2
          if (x===-20) c.moveTo(x,y)
          else c.lineTo(x,y)
        }
        c.stroke()
      }
      for (const light of g.sea.lights) lantern(c,light.x,light.y,light.hue,g.time+light.id)
      if (g.sea.call>0) this.circle(g.cores[0].x,g.cores[0].y,20+68*(1-g.sea.call/2.4),'#a8e5cf88',1.5)
      if (g.sea.glow>0) {
        c.save()
        c.globalAlpha=g.sea.glow/.8
        this.circle(g.sea.glowX,g.sea.glowY,14+25*(1-c.globalAlpha),'#ecd6a7')
        c.font='bold '+12*typeScale+'px system-ui'
        c.textAlign='center';c.fillStyle='#ffdfa7'
        c.fillText('拾燈',g.sea.glowX,g.sea.glowY-26)
        c.restore()
      }
    }
    c.lineWidth = 0.65
    c.strokeStyle = '#76c2c016'
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      c.beginPath()
      c.moveTo(CX + Math.cos(a) * 44, CY + Math.sin(a) * 44)
      c.lineTo(CX + Math.cos(a) * 165, CY + Math.sin(a) * 165)
      c.stroke()
    }
    c.setLineDash([2, 7])
    this.circle(CX, CY, 151, '#7dcec02f')
    this.circle(CX, CY, 46, '#7dcec025')
    c.setLineDash([])
    this.circle(CX, CY, g.radius, '#66c6bd35', 0.9)
    c.save()
    c.translate(CX, CY)
    c.rotate(g.time * 0.16)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.fillStyle = '#65bdb563'
      c.fillRect(g.radius - 1, -2, 2, 4)
    }
    c.restore()
    c.save()
    c.translate(CX, CY - 18)
    c.rotate(g.time * 0.39)
    c.drawImage(this.beam, 0, -18)
    c.restore()
    if (g.wellLife > 0) {
      c.save()
      c.translate(g.wellX, g.wellY)
      c.rotate(-g.time * 1.4)
      c.fillStyle = '#a16cea1f'
      c.beginPath()
      c.arc(0, 0, 55, 0, TAU)
      c.fill()
      for (let i = 0; i < 3; i++) {
        c.rotate(TAU / 3)
        c.strokeStyle = '#ba9aff9a'
        c.beginPath()
        c.ellipse(8, 0, 29, 12, -0.6, 0.3, 3.8)
        c.stroke()
      }
      c.restore()
    }
    if (g.slow > 0) {
      c.fillStyle = '#ad93e90a'
      c.fillRect(0, 0, W, H)
      this.circle(CX, CY, 148 + Math.sin(g.time) * 6, '#c8a9ff55')
    }
    const lamp = 22 + tideLight*6
    c.drawImage(this.aura[1], CX - lamp, CY - 24 - lamp, lamp*2, lamp*2)
    if (fringe > .2) this.sprites.draw(c, 'tower', CX, CY, 77, 0, -1, fringe)
    this.tower.draw(c, g.evolutionMask, g.time, g.angle, g.save.quietLight)
    if (!this.practice) drawRepairWard(c, g.repairWardTime)
    if (g.shield > 0) {
      this.circle(CX, CY, 35, '#87e5f7aa', 1.5)
      this.circle(CX, CY, 38, '#69c5ff40')
    }
    // The entire fleet uses the same pixel atlas. Switch its sampler once per batch.
    c.imageSmoothingEnabled = false
    const breach = g.bossBreach
    const focusedBoss = !this.practice && !rejoining ? g.breachTarget : undefined
    for (const e of g.enemies.items) {
      if (!e.alive) continue
      const boss = e.boss >= 0
      if (boss) c.drawImage(this.aura[3], e.x - 42, e.y - 42, 84, 84)
      this.warnings(e)
      if (e.submerged) {
        c.strokeStyle = e.boss >= 0 ? '#9ae6d5' : '#e7bf8d'
        c.lineWidth = 1.5
        c.beginPath()
        c.ellipse(e.x, e.y, 9 + ((e.age * 9) % 8), 4, e.angle, 0, TAU)
        c.stroke()
      }
      c.globalAlpha = e.submerged ? 0.12 : e.hidden ? 0.21 : 1
      if (!boss && g.weather?.active('mist') && (g.cores[0].x - e.x) ** 2 + (g.cores[0].y - e.y) ** 2 > FOG_REACH ** 2) c.globalAlpha *= 0.38
      this.sprites.draw(
        c,
        boss ? 'boss' + e.boss : SPECIES[e.kind].art,
        e.x,
        e.y,
        (boss ? 62 : e.r * 3) * (1 + 0.035 * Math.sin(e.age * 4)),
        boss ? (e.boss === 2 ? e.angle : Math.sin(e.age) * 0.1) : e.angle,
        -1, 0, creaturePose(e.age, e.id), hitExposure(e.flash, strength),
      )
      c.globalAlpha = 1
      if (e === focusedBoss) {
        this.markStraggler(e, true)
      } else if (breach && e === g.boss && !e.submerged && !e.hidden) {
        const radius = e.r + 11
        c.strokeStyle = BREACH_GOLD
        c.lineWidth = 2
        c.beginPath()
        for (const angle of [Math.PI / 4, Math.PI * 5 / 4]) {
          c.moveTo(e.x + Math.cos(angle - 0.42) * radius, e.y + Math.sin(angle - 0.42) * radius)
          c.arc(e.x, e.y, radius, angle - 0.42, angle + 0.42)
        }
        c.stroke()
      }
      if (this.practice && g.wave === 1) {
        this.circle(e.x, e.y, 18, '#ffd794', 1.4)
        c.font = '600 ' + 14 * typeScale + 'px system-ui'
        c.textAlign = 'center'
        c.fillStyle = '#ffe5b5'
        c.fillText('靶鰩', e.x, e.y - 27)
      }
      if (e.barrier > 0) {
        this.circle(e.x, e.y, e.r + 4, '#90dfff', 1.8)
        this.circle(e.x, e.y, e.r + 6, '#6bc4ff55')
      }
      if (e.frozen > 0) this.circle(e.x, e.y, e.r + 3, '#bcffec', 2)
      if (e.affix && !e.submerged && !e.hidden) {
        const mark = AFFIXES[e.affix]
        const x = clamp(e.x, 24, W - 24),
          y = clamp(e.y - e.r - 8, 20, H - 16)
        c.fillStyle = '#0b1624e8'
        c.fillRect(x - 20 * typeScale, y - 11 * typeScale, 40 * typeScale, 14 * typeScale)
        c.fillStyle = g.save.colorAssist ? '#ffd176' : mark.color
        c.font = 'bold ' + 11 * typeScale + 'px system-ui'
        c.textAlign = 'center'
        c.fillText('◆ ' + mark.name, x, y)
      }
      if (!boss && !e.hidden && !e.submerged && e.hp < e.max) {
        const length = e.r * 2
        c.fillStyle = '#483644'
        c.fillRect(e.x - length / 2, e.y - e.r - 5, length, 2)
        c.fillStyle = '#e89cbe'
        c.fillRect(e.x - length / 2, e.y - e.r - 5, (length * e.hp) / e.max, 2)
      }
    }
    for (const item of g.drops.items) {
      const chest = item.kind === 'chest'
      const y = item.y + Math.sin(item.age * 4) * 2
      if (item.core) {
        const distance = Math.hypot(item.x - CX, item.y - CY)
        const wake = 18 / Math.max(18, distance)
        c.strokeStyle = chest ? '#ffd888b0' : '#a5e9d8b0'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(item.x, y)
        c.lineTo(item.x + (item.x - CX) * wake, y + (item.y - CY) * wake)
        c.stroke()
      }
      this.circle(item.x, y, chest ? 16 : 11, chest ? '#ffd888a6' : '#a5e9d877')
      this.sprites.draw(c, item.kind, item.x, y, chest ? 31 : 22)
    }
    for (const pulse of g.pulses.items) {
      if (pulse.kind === 'quake') this.circle(pulse.x, pulse.y, 5 + pulse.delay * 29, '#ffcc84', 1.5)
    }
    for (const s of g.shards.items) {
      const left = Math.max(0, s.life / s.max)
      const boss = s.sprite.startsWith('boss')
      if (g.effectTier > 0 && left > .22 && strength) {
        c.strokeStyle = boss ? '#ffd793' : '#e3a6c0'
        c.globalAlpha = left * .48 * strength
        c.lineWidth = boss ? 1.8 : 1
        c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * .075, s.y - s.vy * .075); c.stroke()
      }
      c.globalAlpha = Math.min(1, left * 2.5)
      this.sprites.draw(c, s.sprite, s.x, s.y, s.size * (.3 + .7 * left), s.angle, s.part,
        boss ? fringe : 0, s.pose, strength && left > .78 ? 1 : 0)
    }
    c.globalAlpha = 1
    for (const drone of g.drones) this.sprites.draw(c, 'drone', drone.x, drone.y, 19, g.time * 1.6 + Math.PI / 2)
    c.imageSmoothingEnabled = true
    c.globalCompositeOperation = g.save.quietLight ? 'source-over' : 'lighter'
    c.lineCap = 'round'
    // All rounds of the same faction share a radius for the duration of a wave.
    // Batch their trails and hot centers into four strokes, even in a dense barrage.
    let crossing: (typeof g.bullets.items)[number] | undefined
    let crossingTime = Infinity
    let urgent: typeof crossing
    let urgentTime = URGENT_ROUND_WINDOW
    let arrows: Path2D | undefined
    let vanguard: Path2D | undefined
    for (let layer = 0; layer < 4; layer++) {
      const hostile = layer >= 2,
        hot = layer % 2 === 1,
        trail = hot ? 0.023 : 0.045
      if (this.tier === 0 && !hot) continue
      c.globalAlpha = hot ? 1 : 0.28
      const gold = g.lv('prism') || g.lv('return') || g.lv('quake')
      c.strokeStyle = g.save.colorAssist ? (hostile ? '#ffcb70' : '#8edfff') : hostile
        ? hot
          ? '#ffa4ac'
          : '#fa6991'
        : gold
          ? hot
            ? '#fff2ac'
            : '#ffc363'
          : hot
            ? '#b9ffec'
            : col
      c.lineWidth = (hostile ? 3.1 : 2 + g.lv('mass') * 0.8) * (hot ? 1 : 2.5)
      const cachedGlyph = this.tier === 0 && g.save.colorAssist && hostile && hot
      // A solid marker stays readable when hostile rounds overlap at reduced quality.
      if (cachedGlyph) c.globalCompositeOperation = 'source-over'
      c.beginPath()
      for (const p of g.bullets.items) {
        if (!p.alive || p.enemy !== hostile) continue
        if (p.vanguard) {
          if (hot) {
            vanguard ??= new Path2D()
            traceVanguard(vanguard, p.x, p.y, p.vx, p.vy)
          }
          continue
        }
        if (p.weapon === 'riposte') {
          if (hot) {
            arrows ??= new Path2D()
            const x = p.vx * .022, y = p.vy * .022
            arrows.moveTo(p.x - x - y * .42, p.y - y + x * .42)
            arrows.lineTo(p.x, p.y)
            arrows.lineTo(p.x - x + y * .42, p.y - y - x * .42)
          }
          continue
        }
        if (hostile && hot && g.phase === 'battle') {
          const t = interceptTime(p)
          if (t < crossingTime) {
            crossing = p
            crossingTime = t
          }
          if (g.canCounterCurrent && !this.practice && (p.x - CX) ** 2 + (p.y - CY) ** 2 < INTERCEPT_RADIUS ** 2) {
            const impact = hullArrival(p, g.slow)
            if (impact < urgentTime) {
              urgent = p
              urgentTime = impact
            }
          }
        }
        if (g.save.colorAssist && hostile && hot) {
          if (cachedGlyph) {
            c.drawImage(this.hostileGlyph, p.x - 7, p.y - 7, 14, 14)
            continue
          }
          c.moveTo(p.x, p.y - 5)
          c.lineTo(p.x + 4, p.y)
          c.lineTo(p.x, p.y + 5)
          c.lineTo(p.x - 4, p.y)
          c.closePath()
          continue
        }
        c.moveTo(p.x, p.y)
        c.lineTo(p.x - p.vx * trail, p.y - p.vy * trail)
      }
      if (!cachedGlyph) c.stroke()
    }
    if (arrows) {
      c.strokeStyle = RIPOSTE_COLOR
      c.lineWidth = 2
      c.stroke(arrows)
    }
    if (vanguard) {
      c.strokeStyle = VANGUARD_GOLD
      c.lineWidth = 2.2
      c.stroke(vanguard)
    }
    const danger = urgent ?? (!this.practice && !crossing ? g.afterwaveThreat?.first : undefined)
    if (danger) {
      const p = danger
      const angle = Math.atan2(p.y - CY, p.x - CX)
      c.save()
      c.globalCompositeOperation = 'source-over'
      c.translate(p.x, p.y)
      c.rotate(angle)
      c.beginPath()
      c.moveTo(12, -8)
      c.lineTo(5, 0)
      c.lineTo(12, 8)
      c.strokeStyle = '#0b1722'
      c.lineWidth = 5
      c.stroke()
      c.strokeStyle = urgent ? '#ffb3cc' : '#ffdca3'
      c.lineWidth = 2
      c.stroke()
      if (urgent) {
        c.beginPath()
        c.arc(0, 0, 11, 0, TAU)
        c.lineWidth = 5
        c.strokeStyle = '#0b1722'
        c.stroke()
        c.lineWidth = 2
        c.strokeStyle = '#ffb3cc'
        c.stroke()
      }
      c.restore()
    }
    if (crossing) {
      const x = crossing.x + crossing.vx * crossingTime
      const y = crossing.y + crossing.vy * crossingTime
      const flank = g.canCounterCurrent ? flankIntercept(g.bullets.items, x, y, crossingTime) : undefined
      const lamp = g.weather?.active('gravity') ? undefined : g.relay
      const covered = !!lamp && relayCovers(crossing, g.bullets.items, lamp, RELAY_RADIUS, g.slow)
      const flankCovered = !!lamp && !!flank && relayCovers(flank.round, g.bullets.items, lamp, RELAY_RADIUS, g.slow)
      const showLink = !rejoining && !g.weather?.active('gravity')
      if (g.canCounterCurrent && g.interceptCount === INTERCEPT_TARGET - 1) {
        const boss = g.boss
        const visibleBoss = boss?.alive && !boss.hidden && !boss.submerged ? boss : undefined
        const reach = g.counterReach
        const primary = !covered && roundTravelTime(crossingTime, g.slow) < g.interceptTime
          ? { x, y, angle: Math.atan2(-crossing.vy, -crossing.vx), reach } : undefined
        const secondary = flank && !flankCovered && roundTravelTime(flank.time, g.slow) < g.interceptTime
          ? { x: flank.x, y: flank.y, angle: Math.atan2(-flank.round.vy, -flank.round.vx), reach } : undefined
        const primaryBreach = !!(visibleBoss && primary && inCounterArc(primary, visibleBoss))
        const secondaryBreach = !!(visibleBoss && secondary && inCounterArc(secondary, visibleBoss))
        // Gravity bends future trajectories, so only show sweep targets for straight volleys.
        const sweep = g.canSweepCounter && !g.weather?.active('gravity')
        const primaryTargets = sweep && primary ? forecastSweep(primary, g.bullets.items, crossing, crossingTime) : []
        const secondaryTargets = sweep && secondary && flank
          ? forecastSweep(secondary, g.bullets.items, flank.round, flank.time) : []
        const chooseSecondary = !primaryBreach && (secondaryBreach || secondaryTargets.length > primaryTargets.length)
        const arc = chooseSecondary ? secondary : primary ?? secondary
        if (arc) {
          const opensBreach = primaryBreach || secondaryBreach
          const targets = chooseSecondary ? secondaryTargets : primaryTargets
          c.save()
          c.globalCompositeOperation = 'source-over'
          c.setLineDash([4, 6])
          c.strokeStyle = opensBreach ? '#ffda8e' : targets.length ? '#8effdf' : '#dbc8a78c'
          c.lineWidth = opensBreach || targets.length ? 2 : 1.5
          c.beginPath()
          c.moveTo(arc.x, arc.y)
          c.arc(arc.x, arc.y, arc.reach, arc.angle - COUNTER_HALF_ANGLE, arc.angle + COUNTER_HALF_ANGLE)
          c.closePath()
          c.stroke()
          if (opensBreach && visibleBoss) {
            c.beginPath()
            c.arc(visibleBoss.x, visibleBoss.y, visibleBoss.r + 12, 0, TAU)
            c.stroke()
          }
          c.setLineDash([])
          c.strokeStyle = '#8effdf'
          c.lineWidth = 1.5
          c.beginPath()
          for (const target of targets) {
            c.moveTo(target.x - 6, target.y - 4)
            c.lineTo(target.x - 6, target.y + 4)
            c.moveTo(target.x + 6, target.y - 4)
            c.lineTo(target.x + 6, target.y + 4)
          }
          c.stroke()
          c.restore()
        }
      }
      if (flank) {
        c.save()
        c.globalCompositeOperation = 'source-over'
        c.translate(flank.x, flank.y)
        c.rotate(Math.atan2(flank.y - CY, flank.x - CX))
        c.beginPath()
        // Split chevron keeps the secondary warning identifiable without color.
        c.moveTo(5, -7)
        c.lineTo(-1, -2)
        c.moveTo(-1, 2)
        c.lineTo(5, 7)
        c.strokeStyle = '#0b1722'
        c.lineWidth = 5
        c.stroke()
        const swap = !flankCovered && g.isLaneSwitch(flank.round, roundTravelTime(flank.time, g.slow))
        c.strokeStyle = flankCovered ? RELAY_COLOR : swap ? '#d1bfff' : '#ffdca3'
        c.lineWidth = 2
        c.stroke()
        if (flankCovered) this.drawCoveredLane(c)
        if (showLink && !flankCovered && g.canLinkRelay(flank.round, roundTravelTime(flank.time, g.slow)))
          this.drawRelayLinkLane(c)
        else if (swap) this.drawSwitchLane(c)
        c.restore()
      }
      const blockRadius = 13 + g.lv('blade') * 2
      const linedUp = g.canCounterCurrent && g.cores.some(core =>
        (core.x - x) ** 2 + (core.y - y) ** 2 < blockRadius ** 2)
      c.save()
      c.globalCompositeOperation = 'source-over'
      c.translate(x, y)
      c.rotate(Math.atan2(y - CY, x - CX))
      c.beginPath()
      if (linedUp) {
        c.moveTo(-8, 0)
        c.lineTo(0, -8)
        c.lineTo(8, 0)
        c.lineTo(0, 8)
        c.closePath()
      } else {
        c.moveTo(5, -7)
        c.lineTo(-3, 0)
        c.lineTo(5, 7)
      }
      c.strokeStyle = '#0b1722'
      c.lineWidth = 6
      c.stroke()
      const swap = !covered && g.isLaneSwitch(crossing, roundTravelTime(crossingTime, g.slow))
      c.strokeStyle = linedUp ? '#8dffdc' : swap ? '#d1bfff' : covered ? RELAY_COLOR : g.save.colorAssist ? '#ffc267' : '#ffdca3'
      c.lineWidth = 2
      c.stroke()
      if (covered) this.drawCoveredLane(c)
      if (showLink && !covered && g.canLinkRelay(crossing, roundTravelTime(crossingTime, g.slow)))
        this.drawRelayLinkLane(c)
      else if (swap) this.drawSwitchLane(c)
      c.restore()
    }
    if (g.counterCurrent) drawCounterArc(c, g.counterCurrent, g.time, g.save.quietLight)
    for (const p of g.sparks.items) {
      c.globalAlpha = clamp(p.life / p.max, 0, 1) * (g.save.quietLight ? 0.45 : 1)
      c.fillStyle = p.color
      if (p.kind === 0 && g.effectTier === 2) {
        c.strokeStyle = p.color
        c.lineWidth = p.size * 0.78
        c.beginPath()
        c.moveTo(p.x - p.vx * 0.055, p.y - p.vy * 0.055)
        c.lineTo(p.x, p.y)
        c.stroke()
      } else c.fillRect(p.x, p.y, p.size, p.size)
    }
    c.globalAlpha = 1
    this.wake(col)
    if (g.relay) drawRelay(c, g.relay)
    const relayForecast = this.practice || rejoining ? undefined : g.relayPlacementForecast
    if (relayForecast) {
      const core = g.cores[0]
      c.save()
      c.globalCompositeOperation = 'source-over'
      c.strokeStyle = RELAY_COLOR
      c.globalAlpha = 0.8
      c.lineWidth = 1.5
      c.setLineDash([2, 5])
      c.beginPath()
      c.arc(core.x, core.y, RELAY_RADIUS, 0, TAU)
      c.stroke()
      c.setLineDash([])
      c.fillStyle = RELAY_COLOR
      for (let i = 0; i < relayForecast; i++)
        c.fillRect(core.x + (i - (relayForecast - 1) / 2) * 8 - 2, core.y + 25, 4, 3)
      c.restore()
    }
    if (g.pilot) drawPilotLights(c, g.pilot, g.time, g.save.quietLight, g.weather!.sector.color)
    if (g.salvage) drawSalvage(c, g.salvage)
    const incoming = this.practice ? undefined : g.reinforcementAngle
    const armed = this.practice || g.phase !== 'battle' || rejoining && !departureAim
      ? undefined : g.vanguardBearing
    const sharedBearing = incoming !== undefined && armed !== undefined &&
      Math.cos(incoming - armed) >= Math.cos(Math.PI / 10)
    if (incoming !== undefined && !sharedBearing) this.drawBearing(incoming, false, true, !rejoining && g.pursuitAligned)
    if (armed !== undefined) this.drawBearing(armed, true, sharedBearing)
    const last = !this.practice && (g.canCounterCurrent ? g.sweepTarget() : g.lastStraggler)
    const lead = !this.practice && !rejoining ? g.pursuitTarget : undefined
    if (last && last !== lead && g.canMarkStraggler(last)) this.markStraggler(last, g.canCounterCurrent ? g.inMainRange(last) : undefined)
    if (lead && g.canMarkStraggler(lead)) this.markStraggler(lead, g.inMainRange(lead), true)
    if (g.aiming || rejoining) {
      const x = CX + Math.cos(g.targetAngle) * g.targetRadius,
        y = CY + Math.sin(g.targetAngle) * g.targetRadius
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = departureAim && g.vanguardStatus === 'ready' ? '#ffd283' : col + '93'
        c.lineWidth = 1
        c.beginPath()
        c.arc(x, y, 15, (i * Math.PI) / 2 + 0.18, (i * Math.PI) / 2 + 0.72)
        c.stroke()
      }
    }
    if (!this.practice && g.openingGuard > 0 && g.phase === 'battle') {
      c.strokeStyle = '#a4e8dcbf'
      c.lineWidth = 1.5
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 - Math.PI / 2
        c.beginPath()
        c.arc(CX, CY, 43, a - .34, a + .34)
        c.stroke()
      }
    }
    const rush = !this.practice && g.openingTime > 0 && g.phase === 'battle'
    const overdrive = !this.practice && g.overdriveTime > 0
    for (const q of g.cores) {
      const a = Math.atan2(q.y - CY, q.x - CX)
      c.strokeStyle = col + '65'
      c.lineWidth = 2.2
      c.beginPath()
      c.arc(CX, CY, g.radius, a - 0.5, a)
      c.stroke()
      this.circle(q.x, q.y, 12 + Math.sin(g.time * 4) * 1.5, col + '46')
      c.drawImage(this.aura[g.skin], q.x - 22, q.y - 22, 44, 44)
      this.sprites.draw(c, 'core' + g.skin, q.x, q.y, 24, g.time * 0.6, -1, fringe)
      const arrows = !this.practice && q === g.cores[0] ? g.riposteCount : 0
      if (arrows) {
        c.lineWidth = 1.6
        for (let i = 0; i < arrows; i++) {
          const y = q.y - 16 - i * 6
          const remaining = i === 0 ? g.firstRiposteTime : g.riposteTime
          c.strokeStyle = RIPOSTE_COLOR
          c.setLineDash(remaining <= 1 ? [2, 2] : [])
          c.beginPath()
          c.moveTo(q.x - 6, y)
          c.lineTo(q.x, y - 5)
          c.lineTo(q.x + 6, y)
          c.stroke()
        }
        c.setLineDash([])
      }
      if (rush && q === g.cores[0]) {
        c.strokeStyle = '#f6d48b'
        c.lineWidth = 1.4
        c.beginPath()
        c.arc(q.x, q.y, 21, a - .55, a + .55)
        c.stroke()
      }
      if (overdrive && q === g.cores[0]) {
        c.strokeStyle = '#d6b6ff'
        c.lineWidth = 1.6
        c.beginPath()
        c.arc(q.x, q.y, 17, -0.65, 0.65)
        c.moveTo(q.x - 17 * Math.cos(0.65), q.y + 17 * Math.sin(0.65))
        c.arc(q.x, q.y, 17, Math.PI - 0.65, Math.PI + 0.65)
        c.stroke()
      }
    }
    for (const b of g.bolts.items) {
      c.strokeStyle = b.color
      c.lineWidth = 1.8
      c.globalAlpha = Math.min(g.save.quietLight ? 0.45 : 1, b.life * 8)
      c.beginPath()
      c.moveTo(b.x, b.y)
      c.lineTo((b.x * 2 + b.tx) / 3 + 5, (b.y * 2 + b.ty) / 3 - 6)
      c.lineTo((b.x + b.tx * 2) / 3 - 5, (b.y + b.ty * 2) / 3 + 6)
      c.lineTo(b.tx, b.ty)
      c.stroke()
    }
    for (const r of g.rings.items) {
      c.globalAlpha = Math.max(0, r.life / r.max) * (g.save.quietLight ? 0.4 : 1)
      this.circle(r.x, r.y, r.r, r.color, r.end > 150 ? 5 : 1.7)
    }
    if (g.cinema > 0 && strength > 0) {
      const size = 90 + progress * (g.finisher === 'boss' ? 130 : 360)
      c.globalAlpha = (1 - progress) * strength
      c.drawImage(this.aura[g.finisher === 'boss' ? 1 : 0], g.focusX - size, g.focusY - size, size * 2, size * 2)
      if (g.finisher === 'boss' && this.tier > 0)
        bossRemnant(c, g.defeatedBoss, g.focusX, g.focusY, progress)
      const radius = 10 + progress * (g.finisher === 'boss' ? 82 : 220)
      c.lineWidth = 1.6
      c.strokeStyle = g.finisher === 'boss' ? '#ffdf99' : '#a6ffed'
      c.beginPath()
      for (let i = 0; i < 16; i++) {
        const a = TAU * (i / 16 + 0.018)
        const x = Math.cos(a),
          y = Math.sin(a)
        c.moveTo(g.focusX + x * radius, g.focusY + y * radius)
        const end = radius + (i % 3 === 0 ? 25 : 10) * (1 - progress)
        c.lineTo(g.focusX + x * end, g.focusY + y * end)
      }
      c.stroke()
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    this.bloom.draw(this.tier === 2 && g.quality.bloomReady && strength > 0, g.time, this.w, this.h)
    c.lineCap = 'butt'
    c.textAlign = 'center'
    c.font = 'bold ' + 11 * typeScale + 'px ui-monospace, monospace'
    for (const l of g.labels.items) {
      c.globalAlpha = clamp(l.life * 3, 0, 1)
      c.fillStyle = l.color
      c.fillText(l.text, l.x, l.y)
    }
    c.globalAlpha = 1
    c.setTransform(k, 0, 0, k, this.ox * this.ratio, this.oy * this.ratio)
    if (!this.externalCaptainHud && g.boss?.alive) {
      const b = g.boss
      c.fillStyle = '#0d1222cc'
      c.fillRect(70, 15, 260, 28)
      const info = CAPTAINS[b.boss]
      c.fillStyle = info.color
      c.font = 'bold ' + 13 * typeScale + 'px system-ui'
      c.fillText(info.name + '　·　' + (breach ? '破綻 ＋25% · ' + Math.ceil(breach) + ' 秒' : info.stages[b.stage - 1]), CX, 29, 246)
      c.fillStyle = '#513449'
      c.fillRect(83, 34, 234, 3)
      c.fillStyle = info.color
      c.fillRect(83, 34, (234 * b.hp) / b.max, 3)
      c.fillStyle = '#131d29'
      for (const f of [0.33, 0.66]) c.fillRect(83 + 234 * f, 33, 2, 5)
      if (g.canCounterCurrent && g.tide >= 100 && g.phase === 'battle') {
        const threshold = g.burstBossDamage(b)
        const x = 83 + 234 * Math.min(1, threshold / b.max)
        c.fillStyle = threshold >= b.hp ? '#ffe4a3' : g.breachBurstBonus ? '#e7d6ff' : '#a2ffdb'
        c.fillRect(x - 1, 32, 2, 7)
        c.beginPath()
        c.moveTo(x - 4, 39)
        c.lineTo(x + 4, 39)
        c.lineTo(x, 43)
        c.closePath()
        c.fill()
      }
      if (breach) {
        c.fillStyle = BREACH_GOLD
        c.fillRect(83, 40, 234 * breach / BREACH_WINDOW, 2)
      }
    }
    if (!this.practice && g.banner > 0 && g.cinema === 0 && (g.wave % 5 !== 0 || g.boss?.alive)) {
      c.globalAlpha = Math.min(1, g.banner * 2)
      c.font = 'bold ' + 13 * typeScale + 'px system-ui'
      c.fillStyle = g.boss ? CAPTAINS[g.boss.boss].color : g.crossfire ? '#ffc2f3' : g.surge ? '#ffd099' : '#92e8d9'
      c.fillText(
        g.boss ? CAPTAINS[g.boss.boss].entry : '第 ' + String(g.wave).padStart(2, '0') + ' 波' + (g.crossfire ? ' · 裂潮' : g.surge ? ' · 急潮' : ''),
        CX,
        CY - 86,
      )
      const debut = g.weather
        ? SPECIES[g.weather.sector.kinds[Math.min(g.wave, g.weather.sector.kinds.length - 1)]]
        : SPECIES.find((s, i) => i >= Kind.Brood && s.wave === g.wave)
      const front = frontAt(g.wave)
      if (front) {
        c.font = 'bold ' + 16 * typeScale + 'px system-ui'
        c.fillText(front.name, CX, CY - 62)
        c.font = 13 * typeScale + 'px system-ui'
        c.fillText(front.notice, CX, CY - 42)
      }
      if (debut || g.boss) {
        c.font = 'bold ' + 15 * typeScale + 'px system-ui'
        c.fillText(g.boss ? CAPTAINS[g.boss.boss].name : debut!.name + ' · ' + debut!.trait, CX, CY - 63, W - 20)
      }
      c.globalAlpha = 1
    }
    if (!this.practice && !g.sea && g.wave === 1 && g.waveTime < 5) {
      c.globalAlpha = Math.min(1, 5 - g.waveTime)
      c.font = 13 * typeScale + 'px system-ui'
      c.fillStyle = '#c5dedb'
      c.fillText(
        g.save.control === 'relative'
          ? '在下方滑動拇指，即可移動光核'
          : g.save.control === 'offset'
            ? '拖曳時，光核瞄向指尖上方'
            : '按住並拖曳，讓光核迎向暗潮',
        CX,
        CY + 170,
      )
      c.globalAlpha = 1
    }
    if (g.cinema > 0) {
      const boss = g.finisher === 'boss'
      const y = CY + 86
      c.globalAlpha = Math.min(1, g.cinema * 6)
      c.fillStyle = boss ? '#ffdb98' : '#b6ffeb'
      c.fillRect(CX - 66, y - 9, 17, 1)
      c.fillRect(CX + 49, y - 9, 17, 1)
      c.font = 'bold ' + 20 * typeScale + 'px system-ui'
      c.fillText(boss ? '首領擊破' : '星潮爆發', CX, y)
      if (boss) {
        c.font = 12 * typeScale + 'px system-ui'
        c.fillText(CAPTAINS[g.defeatedBoss].name, CX, y + 20)
      }
      c.globalAlpha = 1
    }
    if (g.pickupTime > 0) {
      c.font = 'bold ' + 13 * typeScale + 'px system-ui'
      const width = Math.min(W - 24, c.measureText(g.pickupText).width + 28)
      c.globalAlpha = Math.min(1, g.pickupTime * 4)
      c.fillStyle = '#14212def'
      c.fillRect(CX - width / 2, H - 33, width, 24)
      c.fillStyle = '#ffdb96'
      c.fillText(g.pickupText, CX, H - 16, width - 28)
      c.globalAlpha = 1
    }
    const hit = g.hullHit
    if (hit && hit.until > g.time) {
      c.save()
      c.translate(CX, CY)
      c.rotate(hit.angle)
      c.globalAlpha = Math.min(1, (hit.until - g.time) * 3)
      c.strokeStyle = '#ff9eb0'
      c.lineWidth = 3
      c.lineCap = 'round'
      c.beginPath()
      c.arc(0, 0, 54, -0.42, 0.42)
      c.moveTo(68, -8)
      c.lineTo(60, 0)
      c.lineTo(68, 8)
      c.stroke()
      c.restore()
    }
    if (strength > 0 && (g.flash > 0 || g.burstFlash > 0)) {
      c.fillStyle =
        g.burstFlash > 0
          ? 'rgba(97,255,212,' + g.burstFlash * 0.18 * strength + ')'
          : 'rgba(255,85,122,' + g.flash * 0.32 * strength + ')'
      c.fillRect(-marginX, -marginY, W + marginX * 2, H + marginY * 2)
    }
  }
}
