import { BOSSES, CORES, random, TAU } from './data'
import { Game } from './game'
import { CX, CY, H, W, clamp } from './space'
import { Sprites } from './sprites'

const enemyKeys = ['skate', 'mote', 'shell', 'ray']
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
function makeSky(seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 220
  canvas.height = 336
  const ctx = canvas.getContext('2d')!,
    pixels = ctx.createImageData(canvas.width, canvas.height)
  const rng = random(seed ^ 0x12ff2),
    noise = Array.from({ length: 4096 }, rng)
  function cloud(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = x - ix,
      fy = y - iy
    const u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy)
    const a = (ix + iy * 53) & 4095
    return (
      (noise[a] * (1 - u) + noise[(a + 1) & 4095] * u) * (1 - v) +
      (noise[(a + 53) & 4095] * (1 - u) + noise[(a + 54) & 4095] * u) * v
    )
  }
  for (let y = 0; y < 336; y++)
    for (let x = 0; x < 220; x++) {
      const k = (y * 220 + x) * 4
      const column = 66 + Math.sin(y * 0.013) * 38 + y * 0.27
      const fog =
        cloud(x * 0.025, y * 0.025) * 0.56 +
        cloud(x * 0.075, y * 0.075) * 0.28 +
        cloud(x * 0.2, y * 0.2) * 0.16
      const strength = Math.max(0, 1 - Math.abs(x - column) / 95) * fog ** 2
      const purple = Math.max(0, 1 - Math.hypot(x - 12, (y - 256) * 0.63) / 126) * fog
      pixels.data[k] = 5 + strength * 8 + purple * 44
      pixels.data[k + 1] = 13 + strength * 69 + purple * 6
      pixels.data[k + 2] = 24 + strength * 80 + purple * 42
      pixels.data[k + 3] = 255
    }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D
  private sky: HTMLCanvasElement
  private stars: { x: number; y: number; s: number; layer: number }[]
  private scale = 1
  private ox = 0
  private oy = 0
  private w = 0
  private h = 0
  private ratio = 1
  private observer: ResizeObserver
  private readonly aura = [
    glowSprite(75, 250, 209),
    glowSprite(255, 184, 83),
    glowSprite(190, 119, 255),
    glowSprite(255, 110, 150),
  ]
  private trail: { x: number; y: number }[] = Array.from({ length: 18 }, () => ({ x: CX, y: CY }))
  private trailHead = 0
  private trailTime = -1
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly sprites: Sprites,
    readonly game: Game,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.sky = makeSky(game.seed)
    const rng = random(game.seed ^ 0x32155)
    this.stars = Array.from({ length: 158 }, () => ({
      x: rng() * (W + 18) - 9,
      y: rng() * (H + 20) - 10,
      s: 0.45 + rng() * 1.15,
      layer: rng(),
    }))
    this.resize()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
  }
  destroy() {
    this.observer.disconnect()
  }
  resize() {
    const bounds = this.canvas.getBoundingClientRect()
    this.w = bounds.width
    this.h = bounds.height
    this.ratio = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.max(1, Math.round(this.w * this.ratio))
    this.canvas.height = Math.max(1, Math.round(this.h * this.ratio))
    this.scale = Math.min(this.w / W, this.h / H) || 1
    this.ox = (this.w - W * this.scale) / 2
    this.oy = (this.h - H * this.scale) / 2
    this.draw()
  }
  point(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect()
    return { x: (x - r.left - this.ox) / this.scale, y: (y - r.top - this.oy) / this.scale }
  }
  private circle(x: number, y: number, r: number, color: string, width = 1) {
    const c = this.ctx
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.stroke()
  }
  draw() {
    const c = this.ctx,
      g = this.game,
      k = this.scale * this.ratio,
      col = CORES[g.save.skin].color
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    c.fillStyle = '#07121d'
    c.fillRect(0, 0, this.w, this.h)
    let dx = 0,
      dy = 0
    if (g.save.shake && g.shake > 0) {
      dx = Math.sin(g.time * 143) * g.shake * 6
      dy = Math.cos(g.time * 113) * g.shake * 5
    }
    c.setTransform(k, 0, 0, k, (this.ox + dx) * this.ratio, (this.oy + dy) * this.ratio)
    const offsetX = Math.cos(g.angle) * 3,
      offsetY = Math.sin(g.angle) * 3
    c.imageSmoothingEnabled = true
    const marginX = this.ox / this.scale + 8,
      marginY = this.oy / this.scale + 8
    c.drawImage(this.sky, -marginX + offsetX, -marginY + offsetY, W + 2 * marginX, H + 2 * marginY)
    c.fillStyle = '#abdfec'
    for (const s of this.stars) {
      c.globalAlpha = 0.2 + s.layer * 0.55 + Math.sin(g.time * (0.5 + s.layer) + s.x) * 0.13
      const x = (s.x / W) * (W + 2 * marginX) - marginX + offsetX * s.layer * 1.8
      const y =
        (((s.y / H) * (H + 2 * marginY) + g.time * s.layer * 1.8) % (H + 2 * marginY + 18)) - marginY - 8
      c.fillRect(x, y, s.s, s.s)
      if (s.layer > 0.975) {
        c.fillRect(x - 1.5, y + 0.5, 4, 0.5)
        c.fillRect(x + 0.5, y - 1.5, 0.5, 4)
      }
    }
    c.globalAlpha = 1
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
    // Rotating lighthouse beam, shaded once per frame without shadow filters.
    c.save()
    c.translate(CX, CY - 18)
    c.rotate(g.time * 0.39)
    const beam = c.createLinearGradient(0, 0, 178, 0)
    beam.addColorStop(0, '#ffcd6b42')
    beam.addColorStop(1, '#ffc76f00')
    c.fillStyle = beam
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(178, -18)
    c.lineTo(178, 18)
    c.fill()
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
    c.drawImage(this.aura[1], CX - 22, CY - 46, 44, 44)
    c.imageSmoothingEnabled = false
    this.sprites.draw(c, 'tower', CX, CY, 77)
    if (g.shield > 0) {
      this.circle(CX, CY, 35, '#87e5f7aa', 1.5)
      this.circle(CX, CY, 38, '#69c5ff40')
    }
    for (const e of g.enemies.items) {
      if (!e.alive) continue
      const boss = e.boss >= 0
      if (boss) c.drawImage(this.aura[3], e.x - 42, e.y - 42, 84, 84)
      if (e.windup > 0) {
        c.setLineDash([4, 6])
        c.strokeStyle = '#ff8797'
        c.beginPath()
        c.moveTo(e.x, e.y)
        c.lineTo(e.x + e.dx * 240, e.y + e.dy * 240)
        c.stroke()
        c.setLineDash([])
      }
      if (e.flash > 0) c.globalCompositeOperation = 'lighter'
      this.sprites.draw(
        c,
        boss ? 'boss' + e.boss : enemyKeys[e.kind],
        e.x,
        e.y,
        (boss ? 62 : e.r * 3) * (1 + 0.035 * Math.sin(e.age * 4)),
        boss ? (e.boss === 2 ? e.angle : Math.sin(e.age) * 0.1) : e.angle,
      )
      if (e.flash > 0) c.globalCompositeOperation = 'source-over'
      if (!boss && e.hp < e.max) {
        const length = e.r * 2
        c.fillStyle = '#483644'
        c.fillRect(e.x - length / 2, e.y - e.r - 5, length, 2)
        c.fillStyle = '#e89cbe'
        c.fillRect(e.x - length / 2, e.y - e.r - 5, (length * e.hp) / e.max, 2)
      }
    }
    for (const drone of g.drones)
      this.sprites.draw(c, 'drone', drone.x, drone.y, 19, g.time * 1.6 + Math.PI / 2)
    c.globalCompositeOperation = 'lighter'
    c.lineCap = 'round'
    // All rounds of the same faction share a radius for the duration of a wave.
    // Batch their trails and hot centers into four strokes, even in a dense barrage.
    for (let layer = 0; layer < 4; layer++) {
      const hostile = layer >= 2,
        hot = layer % 2 === 1,
        trail = hot ? 0.023 : 0.045
      c.globalAlpha = hot ? 1 : 0.28
      c.strokeStyle = hostile ? (hot ? '#ffa4ac' : '#fa6991') : hot ? '#b9ffec' : col
      c.lineWidth = (hostile ? 3.1 : 2 + g.lv('mass') * 0.8) * (hot ? 1 : 2.5)
      c.beginPath()
      for (const p of g.bullets.items) {
        if (!p.alive || p.enemy !== hostile) continue
        c.moveTo(p.x, p.y)
        c.lineTo(p.x - p.vx * trail, p.y - p.vy * trail)
      }
      c.stroke()
    }
    for (const p of g.sparks.items) {
      c.globalAlpha = clamp(p.life / p.max, 0, 1)
      c.fillStyle = p.color
      c.fillRect(p.x, p.y, p.size, p.size)
    }
    c.globalAlpha = 1
    const lead = g.cores[0]
    if (g.time - this.trailTime >= 0.018) {
      if (this.trailTime < 0)
        for (const q of this.trail) {
          q.x = lead.x
          q.y = lead.y
        }
      this.trailHead = (this.trailHead + 1) % this.trail.length
      this.trail[this.trailHead].x = lead.x
      this.trail[this.trailHead].y = lead.y
      this.trailTime = g.time
    }
    c.strokeStyle = col
    for (let i = 1; i < this.trail.length; i++) {
      const p = this.trail[(this.trailHead + i) % this.trail.length],
        q = this.trail[(this.trailHead + i + 1) % this.trail.length]
      c.globalAlpha = (i / this.trail.length) * 0.55
      c.lineWidth = 0.5 + (2 * i) / this.trail.length
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(q.x, q.y)
      c.stroke()
    }
    c.globalAlpha = 1
    for (const q of g.cores) {
      const a = Math.atan2(q.y - CY, q.x - CX)
      c.strokeStyle = col + '65'
      c.lineWidth = 2.2
      c.beginPath()
      c.arc(CX, CY, g.radius, a - 0.5, a)
      c.stroke()
      this.circle(q.x, q.y, 12 + Math.sin(g.time * 4) * 1.5, col + '46')
      c.drawImage(this.aura[g.save.skin], q.x - 22, q.y - 22, 44, 44)
      this.sprites.draw(c, 'core' + g.save.skin, q.x, q.y, 24, g.time * 0.6)
    }
    for (const b of g.bolts.items) {
      c.strokeStyle = '#c9acff'
      c.lineWidth = 1.8
      c.globalAlpha = Math.min(1, b.life * 8)
      c.beginPath()
      c.moveTo(b.x, b.y)
      c.lineTo((b.x * 2 + b.tx) / 3 + 5, (b.y * 2 + b.ty) / 3 - 6)
      c.lineTo((b.x + b.tx * 2) / 3 - 5, (b.y + b.ty * 2) / 3 + 6)
      c.lineTo(b.tx, b.ty)
      c.stroke()
    }
    for (const r of g.rings.items) {
      c.globalAlpha = Math.max(0, r.life / r.max)
      this.circle(r.x, r.y, r.r, r.color, r.end > 150 ? 5 : 1.7)
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.lineCap = 'butt'
    c.textAlign = 'center'
    c.font = 'bold 10px ui-monospace, monospace'
    for (const l of g.labels.items) {
      c.globalAlpha = clamp(l.life * 3, 0, 1)
      c.fillStyle = l.color
      c.fillText(l.text, l.x, l.y)
    }
    c.globalAlpha = 1
    if (g.boss?.alive) {
      const b = g.boss
      c.fillStyle = '#0d1222cc'
      c.fillRect(70, 15, 260, 28)
      c.fillStyle = '#ffb1bd'
      c.font = 'bold 11px system-ui'
      c.fillText(BOSSES[b.boss], CX, 28)
      c.fillStyle = '#513449'
      c.fillRect(83, 34, 234, 3)
      c.fillStyle = '#f881a6'
      c.fillRect(83, 34, (234 * b.hp) / b.max, 3)
    }
    if (g.banner > 0) {
      c.globalAlpha = Math.min(1, g.banner * 2)
      c.font = 'bold 11px monospace'
      c.fillStyle = g.wave % 5 === 0 ? '#ff9cad' : '#92e8d9'
      c.fillText(
        g.wave % 5 === 0 ? 'B O S S   T I D E' : 'W A V E   ' + String(g.wave).padStart(2, '0'),
        CX,
        CY - 86,
      )
      c.globalAlpha = 1
    }
    if (g.wave === 1 && g.waveTime < 5) {
      c.globalAlpha = Math.min(1, 5 - g.waveTime)
      c.font = '12px system-ui'
      c.fillStyle = '#c5dedb'
      c.fillText('按住並拖曳，讓光核迎向暗潮', CX, CY + 119)
      c.globalAlpha = 1
    }
    if (g.burstFlash > 0.3) {
      c.fillStyle = '#cbfff0'
      c.font = 'bold 21px system-ui'
      c.fillText('星潮爆發', CX, CY - 55)
    }
    if (g.flash > 0 || g.burstFlash > 0) {
      c.fillStyle =
        g.burstFlash > 0
          ? 'rgba(97,255,212,' + g.burstFlash * 0.24 + ')'
          : 'rgba(255,85,122,' + g.flash * 0.2 + ')'
      c.fillRect(0, 0, W, H)
    }
  }
}
