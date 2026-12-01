import { KEEPERS } from './campaign'
import { TALENTS, TAU } from './data'
import { CX, CY } from './space'
import type { Sprites } from './sprites'

export interface TowerKit { hull: number; lens: number; keeper: number }
export function towerKit(talents: Record<string, number>, keeper: number): TowerKit {
  let hull = 0, lens = 0
  for (const t of TALENTS) {
    const level = talents[t.id] || 0
    if (['armor','salvage','regen','ballast','cache','magnet','patch','guard','refit'].includes(t.id)) hull += level
    else lens += level
  }
  const tier = (points: number) => Number(points > 0) + Number(points >= 5) + Number(points >= 12)
  return { hull: tier(hull), lens: tier(lens), keeper }
}

function shape(c: CanvasRenderingContext2D, ink: string, ...points: number[]) {
  c.fillStyle = ink; c.beginPath(); c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath(); c.fill()
}
const keeperTiles = new Map<number, HTMLCanvasElement>()
function crew(id: number) {
  const cached = keeperTiles.get(id)
  if (cached) return cached
  const tile = document.createElement('canvas')
  tile.width = 4 * 26; tile.height = 27
  const c = tile.getContext('2d')!, trim = KEEPERS[id].color
  const fabric = ['#347775','#a5573a','#685584','#436e8c'][id]
  const box = (ink: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = ink; c.fillRect(x, y, w, h)
  }
  for (let f = 0; f < 4; f++) {
    c.save(); c.translate(26 * f, 0)
    const swing = [0, 1, 0, -1][f], rise = f === 1 ? 1 : 0
    box('#172a39', 10, 20, 3, 6); box('#223845', 15, 20, 3, 6)
    box('#d9bc8f', 9, 25, 4, 1); box('#a5ada2', 15, 25, 5, 1)
    c.translate(0, rise)
    shape(c, '#152839', 9, 10, 15, 9, 19, 14, 20, 21, 14, 23, 6, 22, 8, 17)
    shape(c, fabric, 10, 11, 16, 11, 18, 20, 13, 22, 7, 20)
    shape(c, trim, 10, 10, 16, 10, 13, 13, 8, 12, 3, 17 + swing, 0, 16 + swing)
    box('#253446', 10, 4, 8, 7)
    box(['#e5af81','#c38b67','#d5a582','#deb08b'][id], 13, 6, 5, 4)
    box('#222f41', 16, 6, 2, 1)
    if (id === 0) {
      shape(c, fabric, 8, 5, 10, 1, 15, 1, 18, 4, 21, 5, 17, 6, 8, 6)
      box(trim, 10, 3, 7, 1)
    } else if (id === 1) {
      box('#74453b', 9, 2, 8, 4); box('#ffe1a3', 12, 3, 7, 2)
    } else if (id === 2) {
      shape(c, fabric, 7, 11, 9, 4, 14, 0, 18, 3, 18, 5, 12, 5, 11, 11)
    } else {
      box('#273952', 9, 2, 8, 4); box(trim, 9, 5, 2, 5); box('#ecc991', 9, 4, 10, 1)
    }
    const hand = 15 - swing
    shape(c, fabric, 14, 11, 17, 12, 19, hand, 22, hand - 2, 22, hand + 1, 18, hand + 3)
    box('#e6b894', 20, hand - 1, 3, 2)
    if (id === 0) {
      box('#766457', 21, hand + 1, 1, 2); box('#b48048', 19, hand + 3, 5, 5)
      box('#ffdf92', 20, hand + 4, 3, 3)
    } else if (id === 1) {
      box('#aa896e', 21, hand - 6, 1, 11); box('#b39e8b', 18, hand - 7, 7, 4)
    } else if (id === 2) {
      shape(c, trim, 17, hand - 6, 20, hand - 8, 24, hand - 6, 21, hand - 4)
      box('#fff2ba', 20, hand - 6, 2, 1)
    } else {
      box(trim, 21, hand - 5, 1, 10); box(trim, 19, hand - 9, 1, 5); box(trim, 23, hand - 9, 1, 5)
      box(trim, 19, hand - 5, 5, 1)
    }
    c.restore()
  }
  keeperTiles.set(id, tile)
  return tile
}

// Each evolution owns a mounting point. Collecting a second mechanism leaves
// the first one installed; the static assembly is rebuilt only on a loadout change.
function assembly(sprites: Sprites, kit: TowerKit, mask: number) {
  const tile = document.createElement('canvas')
  tile.width = 224; tile.height = 216
  const c = tile.getContext('2d')!
  c.scale(2, 2); c.translate(56, 54)
  const box = (ink: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = ink; c.fillRect(x, y, w, h)
  }
  const line = (ink: string, width: number, ...points: number[]) => {
    c.strokeStyle = ink; c.lineWidth = width; c.beginPath(); c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.stroke()
  }
  for (const s of [-1, 1]) {
    if (kit.hull) {
      shape(c, '#324756', s*16, 14, s*29, 3, s*(31+kit.hull*2), 12, s*28, 21, s*12, 24)
      line('#b6b69b', 1.5, s*19, 15, s*29, 5, s*(31+kit.hull*2), 12)
      if (kit.hull >= 2) line('#85c6ba', 2, s*23, 20, s*32, 15, s*34, 10)
      if (kit.hull === 3) shape(c, '#70a49d', s*27, 20, s*31, 16, s*28, 32, s*25, 25)
    }
    if (kit.lens) {
      line('#a37a54', 2.3, s*8, -13, s*(15+kit.lens), -19, s*15, -29)
      shape(c, '#a0e0d1', s*15, -23, s*17, -29, s*14, -34-kit.lens, s*12, -28)
      if (kit.lens > 1) line('#ffe2a3', 1.5, s*8, -18, s*19, -23, s*19, -33)
      if (kit.lens === 3) box('#f9e3a4', s*19-1, -38, 2, 5)
    }
  }
  sprites.draw(c, 'tower', 0, 0, 77)
  // Cantilever, railing and warm windows underneath the keeper's boots.
  shape(c, '#304a52', -30, 6, -8, 6, -10, 11, -24, 13)
  line('#b1c4ad', 1.4, -30, 6, -22, 8, -9, 6)
  for (let i=0; i<3; i++) box('#e3ab69', -24+i*5, 9, 2, 1.4)

  if (mask & 1) { // 萬向星梭・側置分光鏡
    for (let i=0;i<3;i++) shape(c, ['#b9c6ff','#88d9dd','#e5d6ff'][i], 9+i*4,-9, 12+i*4,-21+i*2, 14+i*4,-12, 11+i*4,-6)
  }
  if (mask & 2) { // Retracting needle on a copper rail.
    line('#8c7064',3,-8,-4,-21,-15,-24,-25); line('#b7f5de',1.6,-20,-13,-25,-30)
  }
  if (mask & 4) {
    for (let i=0;i<2;i++) {
      line('#8a6156',5,16+i*6,10,21+i*6,1); line('#ffd392',2.2,20+i*6,2,23+i*6,-3)
    }
  }
  if (mask & 8) {
    line('#84b9d8',2.2,-31,11,-35,0,-32,-8); line('#d5c5ff',1.5,-35,1,-39,-4,-38,-9)
    box('#f0dcff',-33,-10,2,3)
  }
  if (mask & 16) {
    for (const [x,y] of [[26,12],[32,11],[29,17]]) {
      shape(c,'#a67950',x-4,y,x-2,y-4,x+2,y-4,x+4,y,x+2,y+4,x-2,y+4)
      box('#ffe0a2',x-1.5,y-1.5,3,3)
    }
  }
  if (mask & 32) {
    for (let i=0;i<2;i++) {
      c.strokeStyle=i?'#9be3dc':'#478a9a'; c.lineWidth=1.7; c.beginPath()
      c.ellipse(0,17+i*3,24-i*3,5,.04,0,TAU); c.stroke()
    }
  }
  if (mask & 64) {
    for (let i=0;i<3;i++) shape(c,'#bfd8f0',-24+i*5,18,-37+i*5,22+i*2,-28+i*5,16)
  }
  if (mask & 128) {
    shape(c,'#915446',-7,15,-5,6,4,4,8,13,3,18,-3,18)
    for(let i=0;i<3;i++) box('#ffca78',-4+i*3,9,1.6,6-i)
  }
  return tile
}

export class Watchtower {
  private mask = -1
  private base!: HTMLCanvasElement
  private character: HTMLCanvasElement
  constructor(private sprites: Sprites, private kit: TowerKit) { this.character = crew(kit.keeper) }
  draw(c: CanvasRenderingContext2D, mask: number, time: number, angle: number, quiet: boolean) {
    if (this.mask !== mask) {
      this.base = assembly(this.sprites, this.kit, mask)
      this.mask = mask
    }
    c.drawImage(this.base, CX - 56, CY - 54, 112, 108)
    const f = quiet ? 0 : Math.floor(time * 3) & 3
    c.save()
    c.translate(CX - 20, CY + 6)
    c.scale(Math.cos(angle) < -.22 ? -1 : 1, 1)
    c.imageSmoothingEnabled = false
    c.drawImage(this.character, f * 26, 0, 26, 27, -10.5, -22, 21.2, 22)
    c.restore()
  }
}
