import { CAPTAINS, SPECIES } from './encounters'

const traits = [
  ['sail', '#ffab86'], ['iris', '#ffb3d6'], ['plate', '#ffbca0'], ['sail', '#d6b3ff'],
  ['valve', '#ffd2af'], ['ribbon', '#d2c8ff'], ['legs', '#afeee4'], ['spines', '#ffca87'],
  ['needle', '#ffe0bf'], ['polyp', '#b9f7cf'], ['auger', '#ffdfab'], ['sail', '#c1ddff'],
  ['bell', CAPTAINS[0].color], ['crown', CAPTAINS[1].color], ['auger', CAPTAINS[2].color],
  ['mantle', CAPTAINS[3].color], ['chime', CAPTAINS[4].color], ['loom', CAPTAINS[5].color],
  ['lure', CAPTAINS[6].color], ['eclipse', CAPTAINS[7].color],
] as const
const names = [...SPECIES.map(s => s.art), ...CAPTAINS.map((_, i) => 'boss' + i)]
export const creatureIndex = new Map(names.map((key, i) => [key, i]))
export const creaturePose = (age: number, id: number) => (Math.floor(age * 9) + id * 3) & 7
export const hitExposure = (remaining: number, intensity: number) =>
  remaining <= 0 || intensity <= 0 ? 0 : remaining > .059 && intensity >= .45 ? 2 : 1
const cell = 64

// After the actual body splits, its luminous organs leave a final trace.
export function bossRemnant(c: CanvasRenderingContext2D, boss: number, x: number, y: number, t: number) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = CAPTAINS[boss].color
  c.lineWidth = 1.6 - t * .8
  c.beginPath()
  const spread = 8 + 33 * t
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, side = i % 2 ? 1 : -1, band = Math.floor(i / 2)
    if (boss === 0) {
      const xx = (i - 2.5) * (4 + t * 4)
      c.moveTo(xx, 3 + t * 7)
      c.bezierCurveTo(xx - 8, 13, xx + 9, 25 + t * 7, xx + 5 * Math.sin(a + t * 5), 31 + t * 18)
    } else if (boss === 1 || boss === 3) {
      const xx = Math.cos(a) * spread, yy = Math.sin(a) * spread
      const h = (boss === 1 ? 12 : 6) * (1 - .6 * t)
      c.moveTo(xx, yy-h); c.lineTo(xx+4, yy); c.lineTo(xx, yy+h); c.lineTo(xx-4, yy); c.closePath()
    } else if (boss === 2 || boss === 5) {
      const dx = side * spread, yy = (band-1) * 13
      c.moveTo(dx*.38, yy); c.quadraticCurveTo(dx*.72, yy - 8 - t * 6, dx, yy + (boss===2 ? 5 : -9))
      if (boss === 5) { c.moveTo(dx+side*(2+t*5), yy-10); c.lineTo(dx+side*10, yy-16) }
    } else if (boss === 4 || boss === 7) {
      const cx = boss === 7 ? side * spread * .51 : 0
      const cy = boss === 7 ? -side * spread * .32 : band * (4 + 5*t)
      const radius = (boss === 4 ? 19 : 9) + t * 22 + band * 3
      const angle = a + t * (boss===7 ? side : .3)
      c.moveTo(cx + Math.cos(angle)*radius, cy + Math.sin(angle)*radius*(boss===4 ? .3 : 1))
      c.ellipse(cx,cy,radius,radius*(boss===4 ? .3 : 1),0,angle,angle+1.7)
    } else {
      const xx = (i-2.5)*8+Math.sin(t*4+a)*5, yy=9-band*5-t*(18+i*4), r=2+i%3+t
      c.moveTo(xx+r,yy); c.arc(xx,yy,r,0,Math.PI*2)
    }
  }
  c.stroke()
  c.restore()
}

// Rig each drawing in its local anatomical axes before baking the eight poses.
// The pool draws one cached tile per live animal, including its rim and organs.
export function creatureStrip(index: number, base: ImageData) {
  const [rig, ink] = traits[index]
  const strip = document.createElement('canvas')
  strip.width = cell * 8
  strip.height = cell * 3
  const c = strip.getContext('2d')!
  const tile = document.createElement('canvas')
  tile.width = tile.height = cell
  const b = tile.getContext('2d')!
  const raw = base.data, tinted = b.createImageData(cell, cell)
  const rgb = parseInt(ink.slice(1), 16)
  const tint = [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    const i = (y * cell + x) * 4
    if (!raw[i + 3]) continue
    const rim = !raw[i - 4 + 3] || !raw[i - cell * 4 + 3]
    const glint = .85 + .34 * (1 - (x + y) / 126) + .13 * Math.cos((x - .65 * y) * .15)
    for (let ch = 0; ch < 3; ch++)
      tinted.data[i + ch] = rim ? raw[i + ch] * .45 + tint[ch] * .60 : raw[i + ch] * glint
    tinted.data[i + 3] = 255
  }

  function thread(points: number[], width = 1.15, color = ink) {
    b.strokeStyle = color; b.lineWidth = width; b.beginPath()
    b.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) b.lineTo(points[i], points[i + 1])
    b.stroke()
  }
  function pearl(x: number, y: number, r: number) {
    const light = b.createRadialGradient(x - r * .28, y - r * .35, 0, x, y, r)
    light.addColorStop(0, '#fffee5'); light.addColorStop(.34, ink); light.addColorStop(1, ink + '22')
    b.fillStyle = light; b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill()
  }
  function etch(phase: number) {
    const beat = Math.sin(phase)
    switch (rig) {
      case 'sail': case 'needle': case 'auger':
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const x = 19 + i * 6, offset = side * (5 + i)
            thread([x - 8, 32 + offset * 1.45 + beat * 2, x, 32 + offset, x + 7, 31 + side * 2], 1, ink + 'cb')
          }
        }
        pearl(index === 10 ? 53 : 44, 30, 2.5)
        break
      case 'iris': case 'valve':
        for (const sign of [-1, 1]) {
          thread([14, 32 + sign * 2, 22, 32 + sign * (10 + beat), 35, 32 + sign * 13, 48, 32 + sign * 6])
          pearl(20, 32 + sign * (11 + beat), 2.4)
        }
        pearl(33 + beat * 1.8, 31, 3.2)
        break
      case 'plate': case 'legs':
        for (const sign of [-1, 1]) for (let i = 0; i < 3; i++) {
          const x = 17 + i * 10, knee = 32 + sign * (16 + Math.sin(phase + i * 2) * 2)
          thread([x + 5, 32 + sign * 10, x + 1, knee, x - 5, knee + sign * 4], 2.1)
          pearl(x + 1, knee, 1.8)
        }
        thread([19, 30, 28, 19, 41, 15, 47, 19], 1.5)
        break
      case 'ribbon': case 'polyp': case 'bell': case 'loom':
        for (let i = 0; i < 5; i++) {
          const lateral = rig === 'ribbon' || rig === 'polyp'
          const loom = rig === 'loom', x = loom ? 8 + i * 12 : 13 + i * 9
          const bend = Math.sin(phase + i * 1.3) * 4.5
          const root = lateral ? 18 + i * 6 : 34 + 3 * Math.cos(i)
          if (lateral) {
            thread([29, root, 20, root - 3, 12, root + bend, 4, root + bend - 2], 1.45)
            pearl(4, root + bend - 2, 1.6)
          } else {
            const tip = 50 + (i % 3) * 4
            thread([x, root, x - 3, 42, x + bend, tip - 4, x + bend + 1, tip], 1.4)
            pearl(x + bend + 1, tip, loom ? 2.8 : 2)
          }
        }
        if (rig === 'bell') for (let i = 0; i < 3; i++) {
          b.strokeStyle = ink + 'ad'; b.lineWidth = 1.4; b.beginPath()
          b.ellipse(32, 27 + beat, 12 + i * 6, 8 + i * 3, 0, 3.3, 6.1); b.stroke()
        }
        break
      case 'spines': case 'eclipse': {
        const big = rig === 'eclipse', x = big ? 24 : 32, y = big ? 38 : 32, r = big ? 18 : 14
        for (let i = 0; i < 9; i++) {
          const angle = phase / 9 + i * 2 * Math.PI / 9
          const dx = Math.cos(angle), dy = Math.sin(angle)
          thread([x + dx * r, y + dy * r, x + dx * (r + 5) - dy * 2, y + dy * (r + 5) + dx * 2], 1.8)
        }
        b.strokeStyle = ink; b.lineWidth = 1.6; b.beginPath()
        b.ellipse(x, y, r - 4, r - 6, phase, .4, 3.8); b.stroke()
        pearl(x, y, 3.6)
        break
      }
      case 'crown': case 'mantle':
        for (const s of [-1, 1]) {
          const x = 32 + s * (21 + beat * 2)
          thread([32, 36, 32 + s * 13, 30, x, 15 + beat * s], 1.35)
          pearl(x, 15 + beat * s, 2.9)
          thread([32, 46, 32 + s * 10, 35, 32 + s * 23, 31], 1.2)
        }
        pearl(32, rig === 'crown' ? 35 : 26, 3.3)
        break
      case 'chime':
        for (let i = 0; i < 4; i++) {
          const x = 13 + 11 * i, y = 55 + Math.cos(i) * 3, dx = beat * (i % 2 ? -3 : 3)
          thread([x, 44, x + dx, y, x + dx - 2, y + 3], 1.8)
          pearl(x + dx, y + 2, 3.3)
        }
        for (let i = 0; i < 3; i++) thread([12 + i * 3, 39 - i * 5, 24 + i * 3, 43 - i * 6, 47, 39 - i * 5], 1.2)
        break
      case 'lure':
        thread([42, 22, 40, 13, 45 + beat * 2, 7, 52 + beat * 2, 8], 1.7)
        pearl(52 + beat * 2, 8, 4.6)
        for (let i = 0; i < 6; i++) pearl(19 + i * 6, 34 + Math.sin(i * .7 + phase) * 2.2, 1.7)
        break
    }
  }
  const frame = b.createImageData(cell, cell)
  const dx = new Float32Array(cell), dy = new Float32Array(cell)
  for (let pose = 0; pose < 8; pose++) {
    const phase = pose * Math.PI / 4
    for (let i = 0; i < cell; i++) {
      const tail = Math.max(0, (42 - i) / 42)
      dy[i] = tail * Math.sin(phase + i * .085) * (rig === 'ribbon' || rig === 'lure' ? 5.8 : 3.5)
      dx[i] = Math.max(0, (i - 29) / 33) * Math.sin(phase + i * .065) * 3.5
    }
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const sx = x - Math.round(dx[y]), sy = y - Math.round(dy[x])
      const k = (y * cell + x) * 4, s = (sy * cell + sx) * 4
      for (let ch = 0; ch < 4; ch++)
        frame.data[k + ch] = sx >= 0 && sx < cell && sy >= 0 && sy < cell ? tinted.data[s + ch] : 0
    }
    b.putImageData(frame, 0, 0)
    etch(phase)
    c.save()
    c.beginPath(); c.rect(pose * cell, 0, cell, cell); c.clip()
    c.shadowColor = ink; c.shadowBlur = 2.5; c.drawImage(tile, pose * cell, 0)
    c.restore()
  }
  // Two material exposures allow a hit to decay from ivory to its native hue.
  for (let exposure = 1; exposure <= 2; exposure++) {
    const y = exposure * cell
    c.drawImage(strip, 0, 0, strip.width, cell, 0, y, strip.width, cell)
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = exposure === 1 ? '#fff5e770' : '#fffaf1dd'
    c.fillRect(0, y, strip.width, cell)
    c.globalCompositeOperation = 'source-over'
  }
  return strip
}
