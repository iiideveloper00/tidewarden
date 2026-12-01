import { random, TAU } from './data'
import { H, W } from './space'

// The field is painted in navigation coordinates. Overscan is applied by the
// caller, so the horizon keeps its composition on both short and tall phones.
const palettes = [
  { dust: [197, 96, 65], gas: [58, 104, 142], sea: '#574351', rim: '#ffbd87', land: '#25243b', orb: [210, 131, 85] },
  { dust: [147, 107, 211], gas: [65, 117, 157], sea: '#484768', rim: '#dbc3ff', land: '#24253e', orb: [160, 139, 209] },
  { dust: [80, 154, 136], gas: [85, 108, 158], sea: '#315966', rim: '#ace7cd', land: '#152d3b', orb: [116, 185, 155] },
  { dust: [75, 135, 203], gas: [113, 96, 165], sea: '#424f6a', rim: '#bbddff', land: '#1a2a42', orb: [115, 157, 198] },
  { dust: [197, 98, 137], gas: [99, 90, 167], sea: '#5c415a', rim: '#ffc5b6', land: '#302337', orb: [211, 127, 151] },
]

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}

function noiseField(rng: () => number) {
  const samples = Float32Array.from({ length: 4096 }, rng)
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y)
    const sx = x - ix, sy = y - iy
    const u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy)
    const a = (ix + 67 * iy) & 4095
    return (samples[a] + (samples[(a + 1) & 4095] - samples[a]) * u) * (1 - v)
      + (samples[(a + 67) & 4095] * (1 - u) + samples[(a + 68) & 4095] * u) * v
  }
}

function firmament(seed: number, sector: number) {
  const tile = surface(240, 372), c = tile.getContext('2d')!
  const rng = random(seed ^ 0x34a027), noise = noiseField(rng)
  const image = c.createImageData(tile.width, tile.height), paint = palettes[sector]
  const bend = sector % 2 ? -1 : 1
  const axis = (y: number) => 128 + bend * (62 - y * .51 + 17 * Math.sin(y / 63 + sector))
  for (let y = 0; y < tile.height; y++) {
    for (let x = 0; x < tile.width; x++) {
      const swirl = noise(x / 52, y / 59) - .5
      const nx = x + swirl * 37, ny = y - swirl * 18
      const dust = noise(nx / 29, ny / 34) * .49 + noise(nx / 11, ny / 14) * .31 + noise(nx / 4, ny / 5) * .2
      const d = x - axis(y) + swirl * 56
      const bank = Math.exp(-d * d / 2350)
      const vein = Math.exp(-((d - 12 * Math.sin(ny / 17)) ** 2) / 92)
      const filament = bank * (.105 + dust * dust * 1.30) * (1 - .75 * vein)
      const vapor = Math.exp(-((d + 57) ** 2) / 4500) * Math.max(0, dust - .22)
      const quiet = .97 - .50 * Math.exp(-((x - 120) ** 2 / 4700 + (y - 187) ** 2 / 3800))
      const grain = (rng() - .5) * 3.5
      const k = (y * tile.width + x) * 4
      for (let ch = 0; ch < 3; ch++)
        image.data[k + ch] = 6 + 6 * ch + grain + quiet * (filament * paint.dust[ch] + vapor * paint.gas[ch])
      image.data[k + 3] = 255
    }
  }
  c.putImageData(image, 0, 0)
  // Star clusters track the dust band; its central absorption lane stays dark.
  c.scale(tile.width / W, tile.height / H)
  for (let i = 0; i < 1350; i++) {
    const y = rng() * H
    const x = i % 3 ? axis(y * .6) / .6 + (rng() + rng() + rng() - 1.5) * 94 : rng() * W
    const r = .45 + rng() ** 4 * 1.55
    c.fillStyle = i % 6 ? '#d5e8fd' : paint.rim
    c.globalAlpha = .22 + rng() * .54
    c.fillRect(x, y, r, r)
    if (r > 1.94) {
      c.globalAlpha = .28
      c.fillRect(x - 2.4, y + .7, 6.4, .65)
      c.fillRect(x + .7, y - 2.4, .65, 6.4)
    }
  }
  return tile
}

const worlds = new Map<number, HTMLCanvasElement>()
function world(sector: number) {
  const cached = worlds.get(sector)
  if (cached) return cached
  const tile = surface(208, 151), c = tile.getContext('2d')!, p = palettes[sector]
  const rng = random(720 + sector), noise = noiseField(rng)
  const x = 102, y = 74, radius = [40, 38, 43, 35, 43][sector]
  const halo = c.createRadialGradient(x, y, radius * .93, x, y, radius * 1.39)
  halo.addColorStop(0, p.rim + '70')
  halo.addColorStop(.28, p.rim + '24')
  halo.addColorStop(1, p.rim + '00')
  c.fillStyle = halo
  c.fillRect(0, 0, tile.width, tile.height)
  function rings(front: boolean) {
    c.save()
    c.translate(x, y)
    c.rotate(sector === 3 ? .32 : -.40)
    for (let i = 0; i < 24; i++) {
      const r = radius * 1.22 + i * 1.26
      c.lineWidth = i % 6 === 3 ? 1.8 : .72
      c.strokeStyle = i % 7 < 2 ? '#424354' : p.rim
      c.globalAlpha = .24 + .5 * (.5 + .5 * Math.cos(i * 1.6))
      c.beginPath()
      c.ellipse(0, 0, r, r * .225, 0, front ? 0 : Math.PI, front ? Math.PI : TAU)
      c.stroke()
    }
    c.restore()
  }
  const ringed = sector === 0 || sector === 3
  if (ringed) rings(false)
  const disk = surface(radius * 2 + 2, radius * 2 + 2), brush = disk.getContext('2d')!
  const image = brush.createImageData(disk.width, disk.height)
  for (let row = 0; row < disk.height; row++) for (let col = 0; col < disk.width; col++) {
    const nx = (col - radius - .5) / radius, ny = (row - radius - .5) / radius
    const d = nx * nx + ny * ny
    if (d >= 1) continue
    const z = Math.sqrt(1 - d), u = Math.atan2(nx, z), v = Math.asin(ny)
    const warp = noise(u * 4 + 30, v * 6 + 30)
    const bands = Math.sin(v * (sector === 2 ? 11 : 32) + u * 1.7 + warp * 4)
    const grain = noise(u * 23, v * 28)
    const maelstrom = sector === 4 ? Math.sin(35 * Math.hypot(u + .33, (v + .15) * 1.6) - warp * 4) : bands
    const terrain = .76 + maelstrom * .13 + warp * .16 + grain * .08
    const sun = Math.max(0, -nx * .77 - ny * .53 + z * .16)
    const limb = (1 - z) ** 3 * (.22 + sun)
    const k = (row * disk.width + col) * 4
    for (let ch = 0; ch < 3; ch++)
      image.data[k + ch] = 15 + ch * 4 + p.orb[ch] * terrain * (.105 + sun * .91) + limb * 85
    image.data[k + 3] = Math.min(255, (1 - Math.sqrt(d)) * radius * 510)
  }
  brush.putImageData(image, 0, 0)
  c.drawImage(disk, x - radius - 1, y - radius - 1)
  if (ringed) rings(true)
  if (sector === 1 || sector === 2 || sector === 4) {
    const r = sector === 1 ? 18 : sector === 4 ? 11 : 6
    const mx = sector === 4 ? x + 27 : x + 54, my = y + (sector === 4 ? -26 : 16)
    const light = c.createRadialGradient(mx - r * .6, my - r * .6, 0, mx, my, r)
    light.addColorStop(0, p.rim); light.addColorStop(.47, p.sea); light.addColorStop(1, '#162031')
    c.fillStyle = light; c.beginPath(); c.arc(mx, my, r, 0, TAU); c.fill()
  }
  worlds.set(sector, tile)
  return tile
}

function coast(seed: number, sector: number) {
  const tile = surface(448, 194), c = tile.getContext('2d')!, p = palettes[sector]
  const rng = random(seed ^ (0x1dad5 + sector)), water = 86
  const haze = c.createLinearGradient(0, 0, 0, 194)
  haze.addColorStop(0, p.sea + '00'); haze.addColorStop(.36, p.sea + 'b0')
  haze.addColorStop(.46, p.sea); haze.addColorStop(1, '#071524')
  c.fillStyle = haze; c.fillRect(0, 0, 448, 194)
  for (let ridge = 0; ridge < 3; ridge++) {
    const base = 60 + ridge * 12, stride = [13, 8, 6, 5, 10][sector]
    c.fillStyle = ridge === 0 ? p.sea + '98' : ridge === 1 ? p.land + 'ae' : p.land
    c.beginPath(); c.moveTo(0, base + 2)
    for (let x = 0; x <= 448 + stride; x += stride) {
      const bank = .18 + .82 * Math.abs(Math.cos(x / 73 + sector * .6 + ridge))
      const peak = (6 + 12 * Math.sin(x / 29 + ridge) ** 2 + rng() * (sector === 3 ? 18 : 10)) * bank
      c.lineTo(x, base - peak)
    }
    c.lineTo(448, base + 8); c.lineTo(0, base + 8); c.fill()
  }
  function rock(x: number, y: number, width: number, height: number, inverted = false) {
    c.save(); c.translate(x, y); c.scale(width, inverted ? -height : height)
    c.fillStyle = p.land
    c.beginPath(); c.moveTo(-1, 0); c.lineTo(-.63, -.47); c.lineTo(-.48, -.84)
    c.lineTo(.18, -1); c.lineTo(.54, -.72); c.lineTo(.66, -.25); c.lineTo(1, 0); c.fill()
    c.fillStyle = p.sea
    c.beginPath(); c.moveTo(-.82, -.18); c.lineTo(-.48, -.84); c.lineTo(.18, -1)
    c.lineTo(-.18, -.64); c.lineTo(-.39, -.58); c.fill(); c.restore()
  }
  // Local formations break the skyline differently in each navigation chart.
  for (let i = 0; i < 18; i++) {
    const x = rng() * 448, y = 79 + rng() * 6
    const h = 6 + rng() * 21
    if (sector === 0) {
      rock(x, y, 4 + rng() * 6, h)
      if (i % 3 === 0) rock(x + 7, y, 3, h * .65)
    } else if (sector === 1) {
      rock(x, y, 6, h)
      if (i % 3 === 0) {
        rock(x + 28, y, 6, h)
        c.strokeStyle = p.land; c.lineWidth = 2.6; c.beginPath()
        c.moveTo(x, y - h * .78); c.quadraticCurveTo(x + 14, y - h * .45, x + 28, y - h * .78); c.stroke()
      }
    } else if (sector === 2) {
      for (let j=0; j<4; j++) {
        const tx = x + rng() * 10, ty = y - h * (.45 + rng())
        c.strokeStyle = j % 2 ? '#243d47' : p.land; c.lineWidth = 1.7
        c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x-5, y-9, tx+7, ty+5, tx, ty); c.stroke()
        c.fillStyle = p.sea; c.beginPath(); c.ellipse(tx, ty, 4, 1.4, -.65, 0, TAU); c.fill()
      }
    } else if (sector === 3) {
      rock(x, y, 4, h * 1.4); rock(x + 4, y, 2.4, h)
      c.strokeStyle = p.rim + '55'; c.lineWidth = .7
      c.beginPath(); c.moveTo(x-1, y-h*.9); c.lineTo(x+1, y-h*.75); c.lineTo(x-1, y-h*.32); c.stroke()
    } else {
      rock(x, y, 10, h * .36)
      if (i % 2 === 0) {
        const ledge = y - h - 18
        rock(x, ledge, h * .72, h, true)
        c.fillStyle = p.rim + '66'; c.fillRect(x - h*.55, ledge, h*.8, .8)
      }
    }
  }
  const lights: { x: number; y: number; size: number }[] = []
  for (let i = 0; i < 7; i++) {
    const x = 9 + i * 64 + rng() * 35, tall = 8 + rng() * 13 + (i === sector + 1 ? 14 : 0)
    const y = water - tall - 5, r = tall / 8
    rock(x + 1, water + 1, 6 + r * 2, 5 + r)
    c.fillStyle = '#122334'
    c.beginPath(); c.moveTo(x - r * 1.6, water); c.lineTo(x - r * .58, y)
    c.lineTo(x + r * .58, y); c.lineTo(x + r, water); c.fill()
    c.fillStyle = p.rim + '71'; c.fillRect(x - r * .65, y + 4, .9, tall * .56)
    c.fillStyle = '#192b3a'; c.fillRect(x-r*1.18, y+1, r*2.36, 1.5)
    c.fillStyle = '#d3b78c'; c.fillRect(x-.65, y+tall*.43, 1, 1.7)
    c.fillStyle = '#172835'; c.fillRect(x - r, y - 2.8, r * 2, 2)
    c.beginPath(); c.moveTo(x - r * 1.3, y - 3); c.lineTo(x, y - 6 - r * .6); c.lineTo(x + r, y - 3); c.fill()
    c.fillStyle = '#ffe1a9'; c.fillRect(x - 1.3, y - 1.2, 2.6, 1.8)
    lights.push({ x, y, size: r })
    for (let j = 0; j < 13; j++) {
      c.globalAlpha = .25 * (1 - j / 16)
      const w = 1.3 + j * .6 * rng()
      c.fillRect(x - w / 2 + rng() * 3 - 1.5, water + j * 1.7, w, .75)
    }
    c.globalAlpha = 1
  }
  for (let j = 0; j < 425; j++) {
    const depth = rng(), yy = water + depth ** 1.8 * 105
    c.fillStyle = j % 3 ? p.rim : '#090f21'; c.globalAlpha = .05 + .14 * rng()
    c.fillRect(rng() * 448, yy, 1 + rng() * (5 + depth * 22), .5 + depth * .55)
  }
  return { tile, lights }
}

function cloudVeil(seed: number, sector: number) {
  const tile = surface(230, 156), c = tile.getContext('2d')!
  const rng = random(seed ^ 0x3894d), noise = noiseField(rng), rgb = palettes[sector].gas
  const image = c.createImageData(tile.width, tile.height)
  for (let y=0; y<tile.height; y++) for (let x=0; x<tile.width; x++) {
    const u=x/tile.width, v=y/tile.height
    const curl=noise(x/39,y/42)*17 + noise(x/10,y/12)*4
    const ridge = Math.sin(u*5 + sector*.7)*19 + x*.27 + 38
    const d=(y-ridge-curl)/13
    const fibers=(.5 + .5*Math.sin(y*.57 - x*.15 + curl*1.6)) ** 2
    const alpha = Math.exp(-d*d*.36)*(.22+.78*fibers)*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
    const k=(y*tile.width+x)*4
    image.data[k]=rgb[0]+26; image.data[k+1]=rgb[1]+30; image.data[k+2]=rgb[2]+36
    image.data[k+3]=alpha*53
  }
  c.putImageData(image,0,0)
  return tile
}

export class Seascape {
  private sky: HTMLCanvasElement
  private shore: ReturnType<typeof coast>
  private sphere: HTMLCanvasElement
  private veil: HTMLCanvasElement
  private still?: HTMLCanvasElement
  private stillAspect = 0
  private stars: { x: number; y: number; phase: number }[]
  constructor(seed: number, readonly sector: number) {
    this.sky = firmament(seed, sector)
    this.shore = coast(seed, sector)
    this.sphere = world(sector)
    this.veil = cloudVeil(seed, sector)
    const rng = random(seed ^ 0x77f0)
    this.stars = Array.from({ length: 24 }, () => ({ x: rng() * W, y: rng() * H * .78, phase: rng() * TAU }))
  }

  private layers(c: CanvasRenderingContext2D, t: number, dx: number, dy: number, tier: number, aspect: number) {
    const p = palettes[this.sector]
    c.drawImage(this.sky, -6 + dx * .18, -6 + dy * .18, W + 12, H + 12)
    const px = [57, 286, 84, 302, 108][this.sector] + dx * .48 + Math.sin(t * .044) * 3
    const py = [114, 108, 100, 122, 110][this.sector] + dy * .48 + Math.sin(t * .058) * 2
    c.drawImage(this.sphere, px - 104, py - 75 * aspect, 208, 151 * aspect)
    c.drawImage(this.veil, -33 + Math.sin(t*.051)*9 + dx*.65, 298 + Math.sin(t*.042)*5 + dy*.67, 467, 172)
    const left = -24 + dx * .89 + Math.sin(t * .061) * 2, top = 431 + dy * .76
    c.drawImage(this.shore.tile, left, top, 448, 205)
    if (tier > 0) {
      for (const star of this.stars) {
        c.globalAlpha = .45 + .24 * Math.sin(t * .55 + star.phase)
        c.fillStyle = '#d6eaf9'
        c.fillRect(star.x + dx * 1.15, star.y + dy + 3 * Math.sin(t * .09 + star.phase), 1.35, 1.35)
      }
      for (const b of this.shore.lights) {
        const sweep = Math.sin(t * .42 + b.x)
        const x = left + b.x, y = top + b.y * 205 / 194
        c.globalAlpha = .09 + .14 * sweep * sweep
        c.fillStyle = p.rim
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + sweep * b.size * 10, y - 2.5)
        c.lineTo(x + sweep * b.size * 10, y + 1.4); c.fill()
        if (tier === 2) {
          c.globalAlpha = .13 + .08 * sweep
          for (let j=0; j<3; j++) {
            const drift = Math.sin(t*.47 + b.x + j)
            c.fillRect(x + drift * 2 - j, top + 95 + j*7 + drift, 2 + j*1.8, .8)
          }
        }
      }
      c.globalAlpha = 1
    }
  }

  draw(c: CanvasRenderingContext2D, marginX: number, marginY: number, t: number, dx: number, dy: number, tier: number) {
    c.save()
    c.translate(-marginX, -marginY)
    c.scale((W + 2 * marginX) / W, (H + 2 * marginY) / H)
    const aspect = ((W + 2 * marginX) / W) / ((H + 2 * marginY) / H)
    if (tier === 0) {
      if (!this.still || aspect !== this.stillAspect) {
        this.still ??= surface(W, H)
        this.layers(this.still.getContext('2d')!, 0, 0, 0, 0, aspect)
        this.stillAspect = aspect
      }
      c.drawImage(this.still, 0, 0)
    } else this.layers(c, t, dx, dy, tier, aspect)
    c.restore()
  }
}
