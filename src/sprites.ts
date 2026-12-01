/* Each design is drawn once into a small atlas. Integer scanlines preserve
   the cut-stone facets even when the finished sprite is rotated in combat. */
import { creatureIndex, creatureStrip } from './creature-art'

const CELL = 64
const INK = '#081223'
const pigments = new Map<string, readonly number[]>()

function rgb(color: string): readonly number[] {
  let value = pigments.get(color)
  if (!value) {
    const n = parseInt(color.slice(1), 16)
    value = [n >>> 16, (n >>> 8) & 255, n & 255]
    pigments.set(color, value)
  }
  return value
}

class Tile {
  readonly image: ImageData

  constructor(ctx: CanvasRenderingContext2D) {
    this.image = ctx.createImageData(CELL, CELL)
  }

  dot(x: number, y: number, color: string) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= CELL || y >= CELL) return
    const index = (y * CELL + x) * 4
    const p = rgb(color)
    this.image.data[index] = p[0]
    this.image.data[index + 1] = p[1]
    this.image.data[index + 2] = p[2]
    this.image.data[index + 3] = 255
  }

  box(x: number, y: number, w: number, h: number, color: string) {
    for (let row = y; row < y + h; row++) {
      for (let col = x; col < x + w; col++) this.dot(col, row, color)
    }
  }

  oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let row = -ry; row <= ry; row++) {
      const half = Math.round(rx * Math.sqrt(1 - (row / ry) ** 2))
      this.box(x - half, y + row, half * 2 + 1, 1, color)
    }
  }

  poly(color: string, ...points: number[]) {
    const rows = points.filter((_, index) => index % 2 === 1)
    const first = Math.max(0, Math.floor(Math.min(...rows)))
    const last = Math.min(CELL - 1, Math.ceil(Math.max(...rows)))
    for (let row = first; row <= last; row++) {
      const y = row + 0.5
      const edges: number[] = []
      for (let i = 0; i < points.length; i += 2) {
        const j = (i + 2) % points.length
        const y0 = points[i + 1],
          y1 = points[j + 1]
        if (y0 > y !== y1 > y) {
          edges.push(points[i] + ((y - y0) * (points[j] - points[i])) / (y1 - y0))
        }
      }
      edges.sort((a, b) => a - b)
      for (let j = 0; j + 1 < edges.length; j += 2) {
        for (let x = Math.ceil(edges[j] - 0.5); x < edges[j + 1] - 0.5; x++) {
          this.dot(x, row, color)
        }
      }
    }
  }

  line(color: string, ...points: number[]) {
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i - 2],
        y = points[i - 1]
      const dx = points[i] - x,
        dy = points[i + 1] - y
      const steps = Math.max(Math.abs(dx), Math.abs(dy), 1)
      for (let j = 0; j <= steps; j++) this.dot(x + (dx * j) / steps, y + (dy * j) / steps, color)
    }
  }
}

function tower(t: Tile) {
  // Hanging basalt, with the windward ridges picked out in seawater green.
  t.poly(
    INK,
    3,
    43,
    13,
    38,
    20,
    39,
    25,
    34,
    40,
    35,
    49,
    39,
    58,
    40,
    62,
    44,
    55,
    49,
    54,
    54,
    49,
    52,
    46,
    59,
    40,
    54,
    35,
    63,
    30,
    54,
    25,
    58,
    21,
    52,
    15,
    55,
    13,
    50,
    7,
    48,
  )
  t.poly(
    '#1d3443',
    4,
    44,
    24,
    44,
    38,
    46,
    56,
    43,
    52,
    49,
    47,
    49,
    45,
    56,
    39,
    51,
    34,
    59,
    32,
    51,
    24,
    55,
    21,
    50,
    16,
    52,
    14,
    47,
  )
  t.poly('#3a585d', 5, 43, 15, 39, 20, 41, 25, 36, 38, 36, 44, 41, 56, 41, 60, 43, 44, 47, 24, 46, 13, 46)
  t.poly('#527d78', 8, 42, 16, 39, 20, 42, 13, 44)
  t.poly('#2e474d', 25, 45, 33, 46, 30, 53, 28, 49)
  t.poly('#486365', 45, 46, 52, 44, 48, 47, 44, 52)
  t.line('#70ada0', 7, 43, 14, 41, 16, 41)
  t.line('#a3c5a6', 16, 40, 20, 41)
  t.line('#6fa99b', 48, 42, 53, 41, 58, 42)
  t.line('#376364', 12, 47, 16, 47, 17, 49)
  t.line('#3e7180', 35, 49, 35, 54, 33, 57)
  t.line('#5dd9cb', 34, 54, 33, 56)

  // Chamfered masonry tower. The windows follow the curvature of the shaft.
  t.poly(INK, 20, 42, 24, 37, 26, 19, 38, 19, 40, 37, 44, 41, 38, 44, 27, 45)
  t.poly('#bfcac0', 22, 41, 26, 37, 28, 21, 35, 21, 36, 40, 30, 43)
  t.poly('#e8e2c6', 25, 38, 28, 22, 31, 22, 29, 39)
  t.poly('#789698', 34, 21, 37, 21, 39, 37, 42, 40, 35, 42)
  t.poly('#34525f', 37, 22, 38, 29, 39, 37, 42, 40, 39, 40)
  t.poly('#655a56', 26, 29, 29, 30, 34, 30, 38, 28, 38, 31, 34, 33, 29, 33, 26, 32)
  t.poly('#bf7657', 26, 29, 30, 30, 34, 30, 34, 33, 30, 33, 26, 32)
  t.box(29, 24, 2, 3, '#4b616a')
  t.dot(29, 24, '#e3bc77')
  t.box(32, 36, 3, 5, '#263b46')
  t.box(33, 36, 1, 3, '#f4bb66')
  t.line('#8b9691', 25, 37, 29, 38)
  t.line('#e4cc9f', 23, 41, 28, 42, 32, 42)
  t.line('#567978', 34, 43, 42, 40)
  // Fresnel lantern, dark metal gallery and roof.
  t.poly(INK, 22, 17, 25, 16, 26, 9, 38, 9, 39, 16, 42, 17, 40, 21, 35, 23, 28, 23, 23, 20)
  t.poly('#e99948', 26, 10, 38, 10, 38, 17, 32, 19, 26, 17)
  t.box(28, 11, 7, 6, '#ffdb83')
  t.box(30, 11, 3, 6, '#fff9c7')
  t.box(25, 10, 2, 7, '#405865')
  t.box(36, 10, 2, 7, '#796443')
  t.line('#d6ba83', 23, 17, 29, 19, 35, 19, 40, 17)
  t.line('#79949b', 24, 19, 29, 21, 35, 21)
  t.poly(INK, 22, 9, 30, 4, 31, 1, 33, 1, 34, 4, 42, 9, 37, 11, 27, 11)
  t.poly('#738893', 25, 8, 31, 4, 33, 4, 30, 8)
  t.poly('#394f62', 33, 4, 39, 8, 31, 8)
  t.line('#dfbd7a', 25, 9, 38, 9)
  t.dot(31, 2, '#fff2ac')
}

const gemSets = [
  ['#125164', '#269aab', '#4ce7cf', '#afffe5', '#ecfff5'],
  ['#84432d', '#c87835', '#ffc15a', '#ffe69a', '#fff9d1'],
  ['#513f82', '#8867bf', '#c49aff', '#f2d2ff', '#ffefff'],
  ['#783b64', '#c76387', '#ff99ac', '#ffd0c0', '#fff2dc'],
  ['#794c38', '#bf8038', '#edb34e', '#ffe2a1', '#fff8d9'],
  ['#344067', '#6174ad', '#a5b9f3', '#d3e4ff', '#f8f3ff'],
] as const

function crystal(t: Tile, skin: number) {
  const [shade, edge, middle, light, spec] = gemSets[skin]
  const x = 32
  // Orbiting prongs and a central gemstone. Different cuts identify each skin.
  if (skin === 1 || skin === 3) {
    t.poly(edge, 4, 29, 19, 26, 23, 30, 15, 33, 7, 33)
    t.poly(edge, 60, 36, 47, 38, 41, 34, 51, 31)
    t.line(light, 7, 29, 17, 27)
  } else {
    t.line(edge, 12, 23, 8, 30, 12, 41, 23, 47)
    t.line(light, 9, 33, 12, 40, 17, 43)
    t.line(edge, 42, 17, 53, 23, 56, 33, 52, 40)
    t.line(light, 48, 20, 53, 24, 55, 29)
  }
  t.poly(INK, 32, 3, 46, 21, 48, 36, 32, 60, 16, 39, 16, 23)
  t.poly(shade, x, 6, 44, 21, 46, 36, x, 56, 18, 38, 18, 24)
  t.poly(edge, x, 6, x, 31, 18, 37, 19, 24)
  t.poly(light, x, 6, 26, 27, 19, 24)
  t.poly(middle, x, 6, 44, 21, 38, 28)
  t.poly(spec, x, 10, 38, 28, 32, 36, 26, 27)
  t.poly(middle, 19, 26, 26, 29, 32, 52, 19, 37)
  t.poly(edge, 37, 29, 44, 23, 44, 36, 32, 53)
  t.line(light, 19, 37, 26, 30)
  t.line(light, 32, 51, 32, 38, 38, 29)
  if (skin === 4) {
    for (const dx of [-1, 1]) {
      t.line(light, 32 + dx * 9, 11, 32 + dx * 22, 23, 32 + dx * 26, 36, 32 + dx * 13, 47)
      t.poly(spec, 32 + dx * 24, 23, 32 + dx * 29, 29, 32 + dx * 25, 34, 32 + dx * 21, 28)
    }
  }
  if (skin === 5) {
    for (const dx of [-1, 1]) {
      t.poly(edge, 32 + dx * 6, 44, 32 + dx * 26, 9, 32 + dx * 23, 39, 32 + dx * 14, 49)
      t.line(light, 32 + dx * 25, 15, 32 + dx * 19, 34, 32 + dx * 12, 43)
    }
  }
  if (skin === 2) {
    t.poly(middle, 8, 9, 16, 15, 13, 23, 7, 18)
    t.poly(light, 8, 9, 12, 15, 8, 17)
    t.poly(middle, 54, 44, 59, 49, 54, 56, 50, 51)
  }
  if (skin === 3) {
    t.poly(light, 27, 4, 32, 0, 37, 4, 32, 7)
    t.line(edge, 22, 45, 13, 50, 19, 40)
    t.line(edge, 42, 20, 53, 13, 48, 23)
  }
}

function skate(t: Tile) {
  // Split sail blades flank a fast red needlefish.
  t.poly(
    INK,
    2,
    12,
    23,
    17,
    34,
    25,
    43,
    25,
    60,
    31,
    60,
    34,
    42,
    37,
    30,
    37,
    20,
    46,
    4,
    53,
    10,
    37,
    20,
    32,
    10,
    29,
  )
  t.poly('#9c405d', 5, 14, 22, 19, 32, 26, 23, 27, 12, 23)
  t.poly('#ef7789', 7, 15, 21, 19, 30, 25, 19, 22)
  t.poly('#582d54', 8, 16, 18, 24, 29, 27, 18, 31, 13, 28)
  t.poly('#a84c72', 5, 51, 12, 37, 28, 33, 32, 36, 20, 44)
  t.poly('#703558', 7, 48, 18, 38, 27, 34, 17, 44)
  t.line('#f38692', 8, 46, 13, 38, 20, 36)
  t.poly('#b04b63', 13, 33, 24, 27, 40, 26, 58, 32, 43, 36, 26, 35)
  t.poly('#f58c8c', 25, 28, 40, 27, 53, 32, 32, 31)
  t.poly('#542d4d', 20, 33, 33, 32, 47, 34, 40, 35)
  t.box(39, 29, 5, 2, '#ffdf9c')
  t.dot(43, 30, '#fff8c2')
  t.line('#da667b', 5, 31, 12, 32)
}

function mote(t: Tile) {
  t.poly(
    '#462548',
    9,
    17,
    20,
    22,
    23,
    16,
    31,
    6,
    36,
    17,
    45,
    18,
    54,
    11,
    51,
    25,
    59,
    32,
    51,
    38,
    53,
    52,
    41,
    47,
    34,
    58,
    27,
    48,
    15,
    53,
    18,
    41,
    5,
    35,
    15,
    29,
  )
  t.poly(
    '#8c416f',
    13,
    20,
    24,
    24,
    30,
    10,
    35,
    20,
    43,
    21,
    51,
    15,
    47,
    28,
    55,
    32,
    47,
    39,
    49,
    48,
    40,
    44,
    34,
    53,
    28,
    45,
    19,
    49,
    21,
    38,
    10,
    34,
    20,
    29,
  )
  t.poly('#d36b99', 18, 28, 24, 25, 30, 16, 34, 23, 47, 22, 48, 29, 40, 38, 21, 38)
  t.poly('#71345f', 19, 34, 31, 27, 45, 28, 46, 33, 36, 43, 26, 43)
  t.poly('#2d203b', 20, 33, 28, 27, 40, 26, 47, 30, 39, 35, 28, 38)
  t.poly('#f4a4ad', 23, 32, 31, 28, 42, 28, 38, 32, 28, 35)
  t.box(32, 28, 3, 6, '#602d55')
  t.box(31, 28, 2, 2, '#fff1bd')
  t.line('#ee91a1', 22, 24, 26, 20, 30, 14)
  t.line('#b5587e', 37, 43, 41, 40, 45, 36)
  t.dot(25, 39, '#ef91b1')
}

function shell(t: Tile) {
  t.poly(
    '#3b294d',
    3,
    31,
    12,
    22,
    12,
    15,
    21,
    17,
    26,
    10,
    32,
    13,
    41,
    8,
    45,
    16,
    52,
    16,
    53,
    23,
    61,
    28,
    56,
    35,
    60,
    43,
    50,
    44,
    45,
    52,
    37,
    49,
    27,
    55,
    22,
    47,
    13,
    48,
    13,
    42,
    7,
    42,
  )
  t.poly(
    '#8c526d',
    7,
    31,
    17,
    21,
    24,
    19,
    28,
    13,
    33,
    16,
    40,
    12,
    42,
    20,
    50,
    19,
    49,
    25,
    57,
    29,
    51,
    35,
    55,
    41,
    47,
    40,
    44,
    48,
    37,
    45,
    29,
    51,
    24,
    45,
    16,
    44,
    17,
    39,
    10,
    37,
  )
  t.poly('#c1808b', 12, 30, 23, 20, 37, 15, 32, 23, 17, 33)
  t.poly('#945b7d', 15, 34, 34, 23, 47, 20, 40, 30, 24, 39)
  t.poly('#bc8090', 25, 40, 41, 31, 54, 28, 49, 35, 33, 44)
  t.line('#e9abad', 14, 29, 24, 21, 33, 18)
  t.line('#e9abad', 22, 33, 32, 27, 43, 23)
  t.line('#edb5ab', 36, 37, 46, 32, 50, 31)
  t.poly('#563453', 13, 34, 17, 33, 23, 40, 30, 45, 27, 47, 19, 42)
  t.poly('#523553', 31, 18, 33, 16, 39, 22, 43, 28, 41, 31, 36, 24)
  t.line('#d78f94', 20, 39, 26, 44)
  t.box(49, 36, 5, 2, '#ffb277')
  t.box(51, 36, 2, 1, '#fff0b9')
}

function ray(t: Tile) {
  t.poly(
    '#342741',
    2,
    6,
    15,
    11,
    31,
    21,
    43,
    24,
    50,
    20,
    48,
    27,
    61,
    31,
    62,
    34,
    48,
    37,
    49,
    44,
    40,
    39,
    28,
    44,
    13,
    55,
    2,
    58,
    13,
    44,
    19,
    32,
    13,
    20,
  )
  t.poly('#764378', 5, 9, 17, 14, 31, 23, 43, 26, 36, 31, 23, 32, 15, 20)
  t.poly('#c979b0', 5, 9, 17, 14, 29, 23, 34, 26, 25, 24, 17, 18)
  t.poly('#8c5190', 4, 55, 15, 43, 22, 33, 36, 33, 40, 37, 28, 42, 14, 51)
  t.line('#ed9fca', 7, 54, 16, 44, 20, 38)
  t.poly('#ab6192', 7, 32, 25, 28, 37, 28, 48, 26, 59, 32, 48, 36, 35, 35, 24, 36)
  t.poly('#653e71', 13, 32, 31, 32, 43, 34, 33, 35, 22, 34)
  t.poly('#e6a3ba', 28, 29, 44, 28, 52, 31, 40, 31)
  t.line('#ffedbb', 43, 29, 48, 30)
}

function jelly(t: Tile) {
  const ribbons = [
    [13, 33, 9, 42, 12, 50, 10, 55, 6, 57],
    [22, 35, 18, 44, 22, 49, 21, 55, 15, 60],
    [32, 36, 28, 45, 32, 51, 30, 57, 33, 62],
    [41, 34, 39, 42, 44, 49, 43, 57],
    [50, 32, 53, 41, 51, 47, 56, 52, 58, 50],
  ]
  for (const ribbon of ribbons) {
    t.line('#4f366b', ...ribbon.map((v, i) => (i % 2 === 0 ? v + 2 : v)))
    t.line('#a76ea7', ...ribbon)
  }
  t.poly(
    '#362b51',
    2,
    31,
    6,
    22,
    14,
    12,
    25,
    6,
    33,
    4,
    43,
    7,
    53,
    14,
    59,
    22,
    62,
    32,
    57,
    38,
    50,
    35,
    43,
    40,
    35,
    37,
    28,
    41,
    20,
    38,
    11,
    39,
    8,
    35,
  )
  t.poly(
    '#705680',
    4,
    29,
    10,
    19,
    20,
    11,
    32,
    6,
    42,
    9,
    54,
    17,
    59,
    29,
    54,
    33,
    45,
    30,
    36,
    32,
    24,
    29,
    15,
    32,
    9,
    31,
  )
  t.poly('#c88bbc', 6, 27, 13, 18, 24, 11, 30, 8, 23, 14, 19, 22, 19, 28, 13, 29)
  t.poly('#986d9f', 22, 26, 24, 18, 30, 10, 34, 8, 41, 15, 46, 27, 36, 25)
  t.poly('#ac7dab', 42, 12, 52, 18, 57, 27, 51, 26, 48, 20)
  t.poly(
    '#503855',
    6,
    29,
    16,
    27,
    24,
    28,
    34,
    25,
    44,
    27,
    54,
    26,
    59,
    29,
    55,
    32,
    45,
    29,
    35,
    31,
    24,
    30,
    15,
    32,
  )
  t.line('#f3adc7', 8, 26, 14, 18, 21, 13)
  t.line('#edb4d2', 26, 21, 29, 15, 32, 12)
  t.line('#e6a7bb', 44, 13, 51, 18)
  t.poly('#f0aa9e', 23, 32, 29, 29, 37, 29, 42, 32, 36, 35, 29, 36)
  t.box(31, 30, 4, 5, '#6c345c')
  t.dot(32, 30, '#fff4bf')
  t.line('#f3b0c0', 9, 33, 13, 35, 17, 33)
  t.line('#ec99a9', 48, 33, 52, 31, 55, 34)
}

function bifurcated(t: Tile) {
  const prism = (x: number, y: number, w: number, h: number, hot: string) => {
    t.poly(
      '#35243f',
      x,
      y,
      x + w,
      y + h * 0.3,
      x + w * 0.74,
      y + h * 0.62,
      x,
      y + h,
      x - w * 0.78,
      y + h * 0.6,
      x - w,
      y + h * 0.32,
    )
    t.poly(
      '#94517e',
      x,
      y + 2,
      x + w - 2,
      y + h * 0.32,
      x + w * 0.57,
      y + h * 0.63,
      x,
      y + h - 3,
      x - w * 0.69,
      y + h * 0.6,
      x - w + 2,
      y + h * 0.32,
    )
    t.poly(hot, x, y + 3, x + 1, y + h * 0.35, x - w * 0.4, y + h * 0.52, x - w + 2, y + h * 0.32)
    t.poly('#703e6d', x + 2, y + h * 0.35, x + w - 2, y + h * 0.32, x + w * 0.57, y + h * 0.61, x, y + h - 3)
    t.line('#ffd0d8', x - w * 0.82, y + h * 0.31, x - 1, y + 3)
  }
  prism(8, 12, 7, 32, '#dd84a4')
  prism(54, 9, 8, 32, '#ca83b7')
  prism(18, 1, 10, 45, '#f099ba')
  prism(44, 2, 10, 44, '#ef9eb8')
  t.poly('#4b3654', 5, 32, 17, 35, 26, 29, 38, 28, 47, 34, 59, 28, 52, 45, 42, 49, 32, 61, 24, 51, 15, 47)
  t.poly('#ad5a84', 9, 35, 24, 40, 32, 53, 27, 51, 19, 46)
  t.poly('#cf7d91', 55, 34, 46, 42, 37, 47, 31, 56, 40, 51, 48, 46)
  prism(31, 19, 10, 34, '#ffb0b5')
  t.poly('#472743', 24, 35, 30, 32, 38, 34, 35, 38, 30, 40)
  t.line('#ffe6a0', 27, 35, 31, 34, 35, 35, 31, 37)
}

function leviathan(t: Tile) {
  // Canted armored scales and two pale horns give the charger its direction.
  t.poly(
    '#402c46',
    0,
    10,
    10,
    14,
    18,
    22,
    26,
    20,
    32,
    13,
    34,
    20,
    41,
    17,
    47,
    19,
    61,
    13,
    56,
    22,
    47,
    28,
    54,
    31,
    63,
    32,
    56,
    39,
    47,
    40,
    56,
    48,
    60,
    55,
    47,
    49,
    37,
    45,
    25,
    45,
    19,
    51,
    18,
    45,
    10,
    48,
    2,
    57,
    5,
    42,
    12,
    32,
    6,
    26,
  )
  t.poly('#a75969', 2, 13, 10, 17, 19, 25, 14, 31, 9, 25)
  t.poly('#bd6a73', 4, 52, 7, 42, 15, 33, 21, 39, 13, 43)
  t.poly('#924b63', 11, 32, 21, 24, 33, 22, 44, 20, 47, 25, 45, 30, 53, 34, 47, 39, 38, 43, 24, 42, 17, 38)
  t.poly('#ca7a77', 15, 31, 21, 25, 26, 25, 23, 29, 19, 34)
  t.poly('#df8d84', 23, 31, 29, 24, 34, 23, 30, 30, 25, 35)
  t.poly('#bd7470', 31, 32, 36, 24, 42, 22, 40, 29, 36, 34)
  t.poly('#6c3f58', 16, 34, 27, 36, 39, 33, 46, 32, 48, 36, 39, 40, 23, 40)
  t.poly('#cc8c7b', 41, 24, 47, 20, 59, 15, 53, 21, 45, 27)
  t.line('#ffe6b6', 45, 22, 53, 18, 59, 15)
  t.poly('#ab716f', 40, 40, 46, 39, 56, 51, 48, 46)
  t.line('#f5c9a3', 45, 41, 51, 46, 55, 50)
  t.poly('#d58476', 43, 30, 48, 31, 60, 33, 52, 36, 46, 35)
  t.line('#ffe2a2', 40, 31, 44, 29)
  t.dot(43, 30, '#fff3c3')
}

function summoner(t: Tile) {
  t.poly(
    '#483459',
    2,
    16,
    14,
    20,
    24,
    19,
    31,
    8,
    40,
    19,
    49,
    19,
    60,
    13,
    57,
    30,
    48,
    43,
    41,
    37,
    35,
    43,
    33,
    58,
    30,
    59,
    28,
    44,
    22,
    38,
    14,
    45,
    6,
    32,
  )
  t.poly('#8c638d', 5, 19, 14, 23, 24, 21, 30, 13, 33, 22, 27, 32, 16, 40, 9, 31)
  t.poly('#be88ad', 6, 20, 15, 24, 25, 22, 20, 27, 13, 29, 9, 25)
  t.poly('#795d8c', 33, 14, 40, 22, 49, 22, 57, 17, 54, 30, 48, 39, 43, 32, 37, 30)
  t.poly('#b38aad', 40, 23, 50, 23, 55, 20, 52, 27, 45, 28)
  t.poly('#b584a6', 26, 24, 31, 14, 37, 23, 40, 32, 34, 42, 32, 53, 30, 42, 23, 32)
  t.poly('#6d4b7d', 32, 17, 37, 25, 36, 33, 32, 45, 30, 36)
  t.poly('#ecacae', 26, 27, 31, 23, 37, 26, 32, 31)
  t.box(30, 25, 3, 3, '#663e6a')
  t.dot(30, 25, '#fff2c8')
  t.line('#e1acbb', 9, 27, 15, 33, 20, 30)
  t.line('#d0a0bb', 44, 30, 48, 33, 53, 27)
  for (const [x, y] of [
    [8, 8],
    [52, 6],
    [8, 48],
    [54, 47],
  ]) {
    t.poly('#5d436e', x, y - 4, x + 5, y, x + 2, y + 6, x - 3, y + 5, x - 5, y)
    t.poly('#bc92b3', x, y - 3, x + 3, y, x, y + 4, x - 3, y)
    t.box(x - 1, y - 1, 2, 2, '#ffe5c1')
  }
}

function drone(t: Tile) {
  t.poly(
    '#17404d',
    3,
    14,
    20,
    18,
    30,
    24,
    39,
    24,
    56,
    29,
    61,
    32,
    54,
    36,
    34,
    40,
    26,
    38,
    18,
    45,
    3,
    50,
    13,
    36,
    22,
    32,
    13,
    27,
  )
  t.poly('#419b99', 7, 17, 20, 21, 29, 27, 22, 29, 14, 24)
  t.poly('#80c7b7', 6, 47, 14, 37, 24, 34, 28, 36, 19, 42)
  t.poly('#a5e5ca', 19, 32, 31, 26, 41, 26, 57, 32, 45, 35, 28, 36)
  t.poly('#519492', 24, 33, 38, 31, 55, 32, 44, 34, 29, 35)
  t.box(38, 27, 8, 3, '#31767c')
  t.box(40, 27, 4, 2, '#ffcf71')
  t.line('#dffff0', 8, 18, 19, 22)
}

// Paired shell plates, fins and luminous organs share the atlas' integer scanlines.
function brood(t: Tile) {
  for (const sign of [-1, 1]) {
    const y = (n: number) => 32 + n * sign
    t.poly('#582d57', 5, y(4), 18, y(21), 38, y(24), 56, y(10), 48, y(2), 27, y(5))
    t.poly('#b65078', 9, y(7), 21, y(18), 38, y(21), 52, y(10), 38, y(9), 26, y(4))
    t.poly('#f0909f', 16, y(9), 26, y(17), 41, y(17), 32, y(10))
    t.line('#ffe0b1', 20, y(12), 31, y(15), 38, y(15))
  }
  t.oval(33, 32, 10, 5, '#76385c')
  t.box(31, 30, 7, 3, '#ffe5b9')
}
function veil(t: Tile) {
  t.poly('#544875', 2, 40, 11, 23, 23, 20, 34, 30, 46, 30, 54, 21, 62, 24, 56, 38, 43, 43, 29, 40, 20, 28, 13, 29)
  t.poly('#9a85ca', 4, 36, 12, 23, 22, 22, 35, 33, 47, 33, 55, 23, 60, 25, 55, 33, 44, 38, 32, 36, 21, 26, 13, 26)
  t.poly('#574f8b', 24, 22, 20, 8, 32, 18, 38, 29)
  t.line('#e1d6ff', 8, 30, 17, 23, 23, 24, 35, 34, 47, 34)
  t.box(54, 26, 4, 3, '#fff2bd')
}
function ward(t: Tile) {
  for (const y of [14, 43]) {
    t.poly('#92677a', 5, y + 5, 18, y, 44, y + 2, 49, y + 7, 26, y + 5, 10, y + 9)
  }
  t.poly('#214968', 11, 32, 22, 14, 42, 10, 57, 22, 59, 35, 47, 52, 23, 47)
  t.poly('#39778e', 15, 31, 27, 18, 44, 14, 52, 23, 39, 31, 22, 39)
  t.poly('#75c2c9', 28, 18, 44, 14, 51, 22, 39, 25)
  t.poly('#305671', 27, 40, 42, 29, 55, 25, 53, 36, 45, 46)
  t.line('#d0f6e4', 42, 12, 54, 20, 58, 31, 53, 40)
  t.box(49, 29, 5, 3, '#ffe394')
}
function fuse(t: Tile) {
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9
    t.poly(
      '#e27a66',
      32 + Math.cos(a - 0.25) * 16,
      32 + Math.sin(a - 0.25) * 16,
      32 + Math.cos(a) * 29,
      32 + Math.sin(a) * 29,
      32 + Math.cos(a + 0.25) * 15,
      32 + Math.sin(a + 0.25) * 15,
    )
  }
  t.oval(32, 32, 18, 17, '#803c50')
  t.oval(31, 29, 14, 13, '#be574e')
  t.poly('#f8a55d', 21, 28, 28, 18, 33, 25, 29, 31, 33, 38, 25, 34)
  t.oval(40, 31, 4, 5, '#ffe9a4')
}
function lance(t: Tile) {
  t.poly('#744d75', 2, 13, 21, 23, 42, 28, 62, 32, 39, 38, 15, 40, 3, 51, 10, 34)
  t.poly('#bb7296', 8, 19, 24, 26, 42, 30, 58, 32, 22, 33, 12, 29)
  t.poly('#79547d', 22, 26, 20, 12, 35, 24, 41, 29)
  t.line('#ffceaf', 15, 29, 32, 31, 59, 32)
  t.box(38, 28, 6, 3, '#fff1c4')
}
function nurse(t: Tile) {
  for (const y of [14, 24, 36, 46]) t.line('#69a99b', 30, 32, 21, y, 14, y + 2, 6, y - 2)
  for (const [x, y] of [
    [31, 19],
    [38, 22],
    [41, 40],
    [31, 43],
    [25, 32],
  ]) {
    t.oval(x, y, 8, 9, '#3a776d')
    t.oval(x - 1, y - 2, 5, 6, '#82bda0')
  }
  t.oval(39, 31, 9, 9, '#b3d7a6')
  t.oval(42, 31, 4, 5, '#fff5bc')
}
function borer(t: Tile) {
  for (let i = 0; i < 5; i++) {
    const y = 33 + Math.round(Math.sin(i) * 4)
    t.oval(10 + i * 8, y, 7 + i, 6 + i, '#77505a')
    t.line('#d79a7a', 7 + i * 8, y - 2, 10 + i * 8, y - 5 - i, 13 + i * 8, y - 4 - i)
  }
  t.poly('#d2aa80', 40, 21, 61, 31, 41, 43, 47, 32)
  t.line('#f8e1aa', 43, 23, 56, 30, 48, 29)
  t.box(41, 30, 4, 2, '#fff4c4')
}
function wing(t: Tile) {
  t.poly('#475587', 3, 6, 28, 20, 58, 30, 54, 36, 24, 44, 2, 58, 15, 35, 26, 32, 15, 27)
  t.poly('#8998c6', 8, 11, 29, 23, 48, 29, 29, 31, 16, 26)
  t.poly('#626eaa', 9, 51, 19, 37, 48, 32, 34, 39)
  t.line('#c8d5f8', 12, 14, 29, 24, 44, 28)
  t.box(43, 30, 11, 4, '#ffdda0')
}
function bell(t: Tile) {
  for (const [x, y] of [
    [14, 46],
    [25, 50],
    [39, 51],
    [49, 45],
  ]) {
    t.line('#bf8356', x, y, x - 2, y + 7, x + 1, y + 11)
    t.box(x - 1, y + 9, 4, 4, '#ffd48f')
  }
  t.poly('#855347', 4, 46, 11, 37, 15, 19, 27, 7, 39, 5, 50, 17, 51, 33, 60, 45, 50, 50, 17, 50)
  t.poly('#d1955e', 7, 43, 15, 36, 19, 19, 29, 10, 37, 9, 42, 17, 34, 21, 30, 35, 23, 43)
  t.poly('#a9684c', 32, 38, 39, 22, 47, 18, 49, 33, 55, 42, 43, 44)
  t.line('#ffe4a2', 18, 27, 26, 15, 35, 13, 39, 18, 34, 25, 29, 24, 30, 20, 33, 19)
  t.line('#ffda88', 6, 44, 21, 47, 44, 47, 56, 44)
  t.box(32, 37, 8, 3, '#ffe9b5')
}
function weaver(t: Tile) {
  for (const s of [-1, 1]) {
    const x = (n: number) => 32 + s * n
    for (let j = 0; j < 3; j++) {
      t.poly('#89496e', x(4), 22 + j * 7, x(16 + j * 3), 11 + j * 8, x(29), 5 + j * 18, x(22 + j * 2), 21 + j * 7, x(8), 34 + j * 5)
      t.line('#ec9cc6', x(9), 25 + j * 7, x(18 + j * 2), 15 + j * 8, x(27), 9 + j * 17)
    }
  }
  t.poly('#824564', 32, 4, 42, 19, 39, 38, 34, 57, 29, 60, 23, 38, 23, 20)
  t.poly('#d37fa6', 32, 8, 37, 20, 33, 38, 28, 48, 26, 24)
  t.line('#ffe4ca', 32, 14, 32, 32, 29, 39)
  t.box(34, 43, 3, 7, '#ffc2d9')
}
function whale(t: Tile) {
  t.poly('#37626d', 2, 19, 11, 25, 16, 28, 24, 20, 44, 16, 56, 21, 62, 33, 59, 42, 43, 49, 23, 44, 12, 36, 2, 44, 6, 31)
  t.poly('#588f90', 16, 30, 28, 21, 45, 19, 55, 24, 59, 34, 47, 32, 32, 36, 23, 37)
  t.poly('#93c2ac', 22, 38, 36, 39, 51, 34, 59, 35, 55, 41, 42, 45, 30, 43)
  t.poly('#46777e', 27, 35, 41, 33, 34, 47, 22, 54)
  t.line('#b1dac1', 46, 21, 43, 12, 47, 7, 52, 7)
  t.oval(53, 8, 4, 4, '#ffdf93')
  t.box(52, 27, 4, 3, '#ffecc0')
  t.line('#436f78', 38, 41, 49, 37, 56, 37)
}
function eclipse(t: Tile) {
  for (const [x, y, r] of [
    [44, 20, 15],
    [24, 38, 21],
  ]) {
    t.oval(x, y, r, r, '#784559')
    t.oval(x - 1, y - 2, r - 2, r - 2, '#d68d66')
    t.oval(x + 2, y + 1, r - 5, r - 5, '#402e4f')
    t.oval(x + 4, y, r - 8, r - 8, '#273046')
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      t.line('#ffe2a0', x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4), x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    t.poly('#ffd795', x - 7, y, x, y - 3, x + 7, y, x, y + 3)
  }
}

const designs: Record<string, (tile: Tile) => void> = {
  tower,
  core0: (t) => crystal(t, 0),
  core1: (t) => crystal(t, 1),
  core2: (t) => crystal(t, 2),
  core3: (t) => crystal(t, 3),
  core4: (t) => crystal(t, 4),
  core5: (t) => crystal(t, 5),
  skate,
  mote,
  shell,
  ray,
  boss0: jelly,
  boss1: bifurcated,
  boss2: leviathan,
  boss3: summoner,
  brood, veil, ward, fuse, lance, nurse, borer, wing,
  boss4: bell, boss5: weaver, boss6: whale, boss7: eclipse,
  chest: t => {
    t.poly('#68475a', 6,24, 16,15, 48,15, 58,24, 56,48, 10,50)
    t.poly('#deab68', 10,24, 17,18, 46,18, 53,24, 52,30, 10,32)
    t.poly('#a96d4e', 12,35, 52,33, 52,44, 13,46)
    t.box(27,26,9,12,'#ffe6a2'); t.box(30,30,3,5,'#87614d')
    t.line('#fff0b8', 13,24, 19,20, 45,20)
  },
  repair: t => {
    t.poly('#477978', 14,12, 45,12, 53,23, 49,48, 38,54, 15,49, 9,30)
    t.poly('#80b798', 16,17, 44,17, 46,45, 17,46)
    t.box(27,21,8,20,'#e4ffbe'); t.box(21,27,20,8,'#e4ffbe')
  },
  tide: t => {
    t.poly('#367683', 31,5, 49,29, 48,43, 36,54, 21,51, 14,37)
    t.poly('#80ddd6', 31,11, 40,29, 32,45, 20,39)
    t.line('#d3fff2', 30,18, 24,31, 24,36)
  },
  drone,
}

export class Sprites {
  private readonly sheet = document.createElement('canvas')
  private readonly fringes: HTMLCanvasElement[] = []
  private readonly positions = new Map<string, [number, number]>()
  private readonly bodies = new Map<string, ImageData>()
  private readonly swims = new Map<string, HTMLCanvasElement>()

  private prepare(key: string) {
    if (!this.swims.has(key)) this.swims.set(key, creatureStrip(creatureIndex.get(key)!, this.bodies.get(key)!))
    return this.swims.get(key)!
  }

  warmInHarbor(atHarbor: () => boolean) {
    if (!window.requestIdleCallback) return
    const keys = [...this.bodies.keys()]
    const next = (deadline: IdleDeadline) => {
      if (!atHarbor()) return
      while (keys.length && this.swims.has(keys[0])) keys.shift()
      if (!keys.length) return
      if (deadline.timeRemaining() >= 7) this.prepare(keys.shift()!)
      window.requestIdleCallback(next)
    }
    window.requestIdleCallback(next)
  }

  constructor() {
    this.sheet.width = CELL * 4
    this.sheet.height = CELL * Math.ceil(Object.keys(designs).length / 4)
    const ctx = this.sheet.getContext('2d')!
    Object.entries(designs).forEach(([key, paint], i) => {
      const tile = new Tile(ctx)
      paint(tile)
      const x = (i % 4) * CELL,
        y = Math.floor(i / 4) * CELL
      ctx.putImageData(tile.image, x, y)
      this.positions.set(key, [x, y])
      if (creatureIndex.has(key)) this.bodies.set(key, tile.image)
    })
    for (const color of ['#ff417e', '#39fff2']) {
      const tint = document.createElement('canvas')
      tint.width = this.sheet.width
      tint.height = this.sheet.height
      const brush = tint.getContext('2d')!
      brush.drawImage(this.sheet, 0, 0)
      brush.globalCompositeOperation = 'source-in'
      brush.fillStyle = color
      brush.fillRect(0, 0, tint.width, tint.height)
      this.fringes.push(tint)
    }
  }

  draw(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, size: number, rotation = 0,
       part = -1, fringe = 0, pose = 0, exposure = 0) {
    const pos = this.positions.get(key)
    if (!pos || size <= 0) return
    const span = part < 0 ? CELL : CELL / 2
    const sx = pos[0] + (part < 0 ? 0 : part % 2 * span)
    const sy = pos[1] + (part < 0 ? 0 : Math.floor(part / 2) * span)
    const smoothing = ctx.imageSmoothingEnabled
    if (smoothing) ctx.imageSmoothingEnabled = false
    if (fringe > 0.2) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rotation)
      ctx.globalAlpha *= 0.42 * Math.min(1, fringe)
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 2; i++) {
        ctx.drawImage(this.fringes[i], sx, sy, span, span, -size / 2 + (i * 2 - 1) * fringe,
          -size / 2, size, size)
      }
      ctx.restore()
    }
    let sheet = this.sheet, tx = sx, ty = sy
    if (this.bodies.has(key)) {
      sheet = this.swims.get(key) ?? this.prepare(key)
      tx = (pose & 7) * CELL + sx - pos[0]
      ty = exposure * CELL + sy - pos[1]
    }
    if (rotation) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rotation)
      ctx.drawImage(sheet, tx, ty, span, span, -size / 2, -size / 2, size, size)
      ctx.restore()
    } else {
      ctx.drawImage(sheet, tx, ty, span, span, x - size / 2, y - size / 2, size, size)
    }
    if (smoothing) ctx.imageSmoothingEnabled = true
  }
}
