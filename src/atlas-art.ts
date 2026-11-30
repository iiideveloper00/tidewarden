import { random, TAU } from './data'
import { KEEPERS, SECTORS } from './campaign'

const cache = new Map<string, HTMLCanvasElement>()
function tile(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  let surface = cache.get(key)
  if (!surface) {
    surface = document.createElement('canvas')
    surface.width = w
    surface.height = h
    paint(surface.getContext('2d')!)
    cache.set(key, surface)
  }
  return surface
}
const centers = SECTORS.map((_, i) => ({ x: i % 2 ? 258 : 91, y: 82 + i * 126 }))
export const CHART_HEIGHT = 668
export function paintChart(canvas: HTMLCanvasElement, cleared: number[]) {
  const c = canvas.getContext('2d')!
  c.save()
  c.scale(canvas.width / 360, canvas.height / CHART_HEIGHT)
  const rng = random(73132)
  c.fillStyle = '#0a1524'
  c.fillRect(0, 0, 360, CHART_HEIGHT)
  for (let i = 0; i < centers.length; i++) {
    const { x, y } = centers[i]
    const nebula = c.createRadialGradient(x, y, 4, x, y, 144)
    nebula.addColorStop(0, SECTORS[i].color + '24')
    nebula.addColorStop(0.55, SECTORS[i].color + '09')
    nebula.addColorStop(1, '#10152700')
    c.fillStyle = nebula
    c.fillRect(0, y - 146, 360, 292)
  }
  c.lineWidth = 0.7
  c.strokeStyle = '#9fbdca12'
  for (let y = 8; y < CHART_HEIGHT; y += 32) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(360, y)
    c.stroke()
    for (let x = 10; x < 360; x += 32) {
      c.fillStyle = '#adc1cd50'
      c.fillRect(x, y, 1.4, 1.4)
    }
  }
  for (let i = 0; i < 385; i++) {
    const x = rng() * 360, y = rng() * CHART_HEIGHT
    c.fillStyle = i % 8 ? '#a4b7cd70' : '#f7dbada8'
    c.fillRect(x, y, 1.25, 1.25)
    if (i % 25 === 0) {
      c.fillRect(x - 2, y, 5, 1)
      c.fillRect(x, y - 2, 1, 5)
    }
  }
  for (let i = 1; i < centers.length; i++) {
    const a = centers[i - 1], b = centers[i]
    c.strokeStyle = cleared[i - 1] >= 0 ? '#8cead5b5' : '#90a4bb95'
    c.setLineDash(cleared[i - 1] >= 0 ? [] : [2, 5])
    c.lineWidth = 1.6
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.bezierCurveTo(a.x, a.y + 78, b.x, b.y - 78, b.x, b.y)
    c.stroke()
    c.fillStyle = cleared[i - 1] >= 0 ? '#a2f5dd' : '#a0b2c6'
    c.save()
    c.translate((a.x + b.x) / 2, (a.y + b.y) / 2)
    c.rotate(Math.PI / 4)
    c.fillRect(-2, -2, 4, 4)
    c.restore()
  }
  c.restore()
}

const planetColors = [
  ['#332636','#693d43','#ad5947','#d98858','#f2b37b','#ffe5a7'],
  ['#221b3d','#3c2c66','#65508d','#977cb6','#bfa4dd','#e7d4fa'],
  ['#102f3d','#19535a','#36867b','#64b19a','#a6dac0','#d2f3d2'],
  ['#17253d','#30486b','#476c94','#779ab9','#a6cedd','#ddf6fc'],
  ['#33203c','#5a304b','#9a475f','#ce6a76','#ed9b9a','#ffdbbb'],
]
export function planet(id: number) {
  return tile('planet' + id, 112, 92, c => {
    const rng = random(91 + id), colors = planetColors[id]
    const radius = [27, 25, 29, 26, 30][id]
    const ring = (front: boolean) => {
      c.save()
      c.translate(55, 46)
      c.rotate(id % 2 ? -0.32 : -0.52)
      for (let i = 0; i < 4; i++) {
        c.beginPath()
        c.strokeStyle = colors[2 + i % 3]
        c.lineWidth = i === 1 ? 2 : 1
        c.ellipse(0, 0, radius + 12 + i * 2.1, 8 + i * 1.2, 0, front ? 0 : Math.PI, front ? Math.PI : TAU)
        c.stroke()
      }
      c.restore()
    }
    if (id === 0 || id === 3) ring(false)
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
      const nx = x / radius, ny = y / radius, d = nx * nx + ny * ny
      if (d > 1) continue
      const z = Math.sqrt(1 - d), lon = Math.atan2(nx, z), lat = Math.asin(ny)
      const bands = Math.sin(lat * (id === 0 ? 24 : 13) + 1.4 * Math.sin(lon * 2 + id))
      const eddy = Math.sin(lon * 6 + 2 * Math.cos(lat * 9)) * Math.cos(lat * 8 - lon * 3)
      const light = -nx * 0.55 - ny * 0.49 + z * 0.51
      const brightness = 0.28 + light * 0.52 + bands * (id % 2 ? 0.08 : 0.15) + eddy * 0.14 + rng() * 0.06
      c.fillStyle = colors[Math.max(0, Math.min(5, Math.floor(brightness * 6)))]
      c.fillRect(55 + x, 46 + y, 1, 1)
    }
    if (id === 0 || id === 3) ring(true)
    if (id === 1 || id === 2) {
      const r = id === 1 ? 10 : 5
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r) continue
        c.fillStyle = colors[Math.min(5, Math.max(0, Math.round(2.4 - (x + y) * 1.8 / r)))]
        c.fillRect(85 + x, 23 + y, 1, 1)
      }
    }
    if (id === 4) {
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = colors[(i + 2) % 6]
        c.lineWidth = 1.5
        c.beginPath()
        c.ellipse(49, 42, 16 - i * 3.5, 7 - i * 1.6, -0.35, 0, TAU)
        c.stroke()
      }
    }
  })
}

// Cut-paper silhouettes rasterized onto a small pixel grid, from the rear equipment to the lit visor.
function portrait(id: number) {
  return tile('keeper' + id, 100, 116, c => {
    const ink = '#152137', shadow = ['#24394b','#46323b','#302e4b','#263c53'][id]
    const cloth = ['#367571','#a65c3d','#6c5488','#446c90'][id]
    const trim = KEEPERS[id].color
    const skin = ['#d89c79','#a76950','#be856b','#daab8d'][id]
    const lit = ['#f1bf92','#d99770','#e8af8a','#f0c7a4'][id]
    function shape(color: string, points: number[]) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(points[0], points[1])
      for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
      c.closePath()
      c.fill()
    }
    function box(color: string, x: number, y: number, w: number, h: number) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    // Surveyor's staff, forge hammer, drone rig, and tuning fork give each suit a different outline.
    if (id === 0) {
      shape('#50576a',[14,111,24,31,27,32,18,114])
      shape(trim,[19,28,27,13,30,26,25,37])
      shape('#f0ffe2',[25,19,27,16,26,30,23,32])
    } else if (id === 1) {
      shape('#6c5962',[14,103,60,29,65,32,20,106])
      shape('#394254',[50,23,65,15,85,29,75,42,57,36])
      shape('#d38b5c',[53,23,65,18,80,28,72,32])
    } else if (id === 2) {
      for (const x of [14, 79]) {
        shape(shadow,[x-7,45,x,37,x+10,42,x+5,52,x-5,51])
        box(trim,x-2,43,7,2)
        box('#ddd2fe',x+1,47,2,2)
      }
    } else {
      shape('#60748a',[70,96,78,35,81,35,75,99])
      shape(trim,[74,18,77,32,82,32,87,16,88,33,83,40,76,39,72,33])
    }
    // Coat, articulated sleeves and overlapping lapels.
    shape(ink,[8,115,15,83,29,73,40,67,59,65,77,76,87,92,93,115])
    shape(shadow,[12,115,18,85,33,75,45,71,61,71,77,80,84,96,90,115])
    shape(cloth,[19,109,20,84,33,75,43,71,48,79,38,109])
    shape(cloth,[48,114,57,80,66,74,76,82,78,98,72,114])
    shape(trim,[20,85,34,76,39,77,26,86,20,92])
    shape('#172c3b',[29,114,33,87,45,76,51,82,43,92,41,114])
    shape(trim,[53,89,67,76,65,81,53,94])
    shape('#576879',[42,114,49,88,52,86,46,114])
    box('#bcc6b8',46,99,5,3)
    box(shadow,59,95,11,8)
    box(trim,60,96,8,2)
    box('#e2d9b6',60,100,3,1)
    // Three-quarter face in separate planes; one ear, the far cheek, nose and eye catchlight.
    shape(ink,[29,40,37,29,55,26,65,33,68,45,66,54,70,58,65,61,63,70,52,75,40,72,33,64])
    shape(skin,[34,43,41,34,57,32,64,39,65,51,64,54,68,58,63,60,61,67,55,71,49,73,38,67])
    shape(lit,[43,42,56,36,63,39,64,51,60,54,65,57,60,59,61,63,53,68,46,66,45,58,41,54])
    shape('#975e54',[34,52,39,52,43,58,41,64,35,60])
    box(ink,53,48,8,2)
    box('#f2e8d5',54,51,5,2)
    box(ink,57,51,2,3)
    box('#915955',58,61,5,1)
    if (id === 0) {
      shape(shadow,[25,49,28,35,34,25,47,18,59,23,64,33,69,35,68,39,48,40,39,47,35,55,30,57])
      shape(cloth,[29,40,35,27,47,21,58,25,61,32,43,32])
      shape(trim,[28,41,43,33,62,32,68,36,47,36,33,46])
      shape('#2c5a61',[26,68,38,64,49,70,60,69,55,75,37,80,18,77])
      shape(trim,[34,69,48,73,54,72,45,77,34,74])
    } else if (id === 1) {
      shape('#493446',[28,50,27,36,34,31,31,27,41,27,38,21,46,24,54,18,55,24,64,23,62,28,68,30,64,38,47,39,40,49])
      shape('#be8061',[35,29,44,27,41,24,54,26,58,23,58,29,46,33])
      shape('#71545a',[28,42,61,31,65,35,35,48])
      for (const x of [36, 49]) {
        box(ink,x,33,12,9); box('#cc9d67',x+1,34,10,7); box('#549297',x+3,35,6,4); box('#d3f4dc',x+3,35,3,2)
      }
      shape('#763e39',[24,76,35,66,47,70,59,67,64,70,51,82,40,83])
      shape(trim,[25,80,41,83,49,80,44,86,22,89])
      box('#ab7953',69,84,8,8); box('#ebba80',70,84,6,2)
    } else if (id === 2) {
      shape(shadow,[23,67,23,42,32,27,50,17,63,22,70,37,64,46,60,38,52,34,41,44,37,58,42,68,32,78])
      shape(cloth,[24,57,26,40,36,28,49,20,58,22,46,30,34,43])
      shape(trim,[30,50,34,37,47,26,56,24,42,34])
      shape('#53435e',[38,59,50,62,63,58,61,67,50,72,40,67])
      shape('#a087a7',[45,62,57,62,61,60,56,65,47,65])
      shape(cloth,[24,66,34,65,46,72,61,66,66,72,49,80,30,78])
      box(trim,29,55,2,6); box('#fee9c1',27,61,5,3)
    } else {
      shape('#c0cdcd',[26,55,27,37,23,40,28,29,38,22,34,21,50,16,63,21,68,19,65,27,73,29,62,36,51,38,44,46,40,40,34,58])
      shape('#f3e2c5',[29,34,40,23,51,19,61,22,50,25,41,31])
      shape('#53768b',[27,45,33,34,41,31,43,34,36,38,32,50])
      box(ink,29,47,8,13); box(trim,30,49,5,8)
      shape(shadow,[44,49,65,44,68,46,65,53,49,56])
      shape(trim,[47,50,65,46,63,50,49,53])
      shape('#6797ae',[32,68,46,72,61,66,65,69,47,80,30,75])
    }
    // Forearm seams and the keeper's enamel collar clasp.
    shape(shadow,[16,96,29,91,28,95,15,101])
    shape('#637580',[73,105,83,99,85,103,74,110])
    shape(trim,[40,79,44,77,47,80,43,84])
    box('#fff2c6',42,79,2,2)
    if (id === 0) {
      // A caged oil lamp suspended from the surveyor's forward hand.
      shape(shadow,[64,97,75,91,84,98,82,108,66,110,55,104])
      shape(skin,[54,99,61,96,69,99,66,103,60,104,54,103])
      shape('#af8456',[50,107,53,104,54,100,58,100,61,104,64,107,61,109,60,115,51,115])
      box('#ffe5a1',54,108,5,6)
      box('#fff7d3',55,109,2,4)
      box('#6f6257',56,107,1,7)
    } else if (id === 1) {
      shape('#795044',[27,81,32,78,47,91,60,86,64,78,69,80,65,94,62,115,33,115,34,93])
      shape('#b57b50',[35,93,47,96,62,90,60,94,46,100])
      box('#e5b777',39,97,2,2)
      box('#c48d59',56,96,2,2)
      shape(ink,[12,99,21,95,31,101,35,115,11,115])
      shape('#9c694d',[13,102,21,98,28,102,31,111,14,114])
      box(trim,14,104,13,2)
      shape('#663d3c',[47,64,52,68,61,64,59,71,51,74,45,70])
    } else if (id === 2) {
      shape(shadow,[22,84,30,76,46,84,33,98,26,115,14,115])
      shape(cloth,[20,88,29,79,38,84,29,91,21,111,17,114])
      for (let i = 0; i < 3; i++) box(trim,23-i*2,92+i*5,3,1)
      shape('#45445b',[58,99,68,90,81,87,78,98,66,106])
      shape('#8c809e',[59,99,68,92,79,89,74,95,65,102])
      box(trim,68,95,4,2)
      shape(lit,[52,102,60,99,66,101,65,104,59,107,52,106])
    } else {
      shape(shadow,[36,86,43,82,62,111,66,115,57,115])
      for (let i = 0; i < 3; i++) {
        box('#d6c6a4',44+i*4,89+i*6,6,3)
        box('#6d889a',44+i*4,92+i*6,6,1)
      }
      shape('#566f85',[66,105,77,101,80,107,76,112,64,114])
      shape(lit,[69,103,74,101,78,103,77,106,70,108,66,106])
      box(trim,31,58,2,7)
    }
  })
}
export function paintArt(parent: ParentNode) {
  for (const c of parent.querySelectorAll<HTMLCanvasElement>('canvas[data-planet],canvas[data-keeper]')) {
    const art = c.dataset.planet === undefined ? portrait(Number(c.dataset.keeper)) : planet(Number(c.dataset.planet))
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(art, 0, 0, c.width, c.height)
  }
}
