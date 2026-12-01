export const W = 400,
  H = 620,
  CX = W / 2,
  CY = H * 0.51
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export interface Point {
  x: number
  y: number
}
export const d2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export const center: Point = { x: CX, y: CY }
export class Pool<T extends { alive: boolean }> {
  readonly items: T[] = []
  private spare: T[] = []
  constructor(
    private make: () => T,
    readonly limit: number,
    initial = 0,
  ) {
    for (let i = 0; i < initial; i++) this.spare.push(make())
  }
  take() {
    if (this.items.length >= this.limit) return undefined
    const o = this.spare.pop() ?? this.make()
    o.alive = true
    this.items.push(o)
    return o
  }
  sweep() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i].alive) continue
      this.spare.push(this.items[i])
      const end = this.items.pop()!
      if (i < this.items.length) this.items[i] = end
    }
  }
  clear() {
    for (const o of this.items) o.alive = false
    this.sweep()
  }
}
export class Grid<T extends Point & { alive: boolean }> {
  private readonly size = 44
  private readonly cols = 12
  private readonly rows = 17
  private cells: T[][] = Array.from({ length: this.rows * this.cols }, () => [])
  private counts = new Uint16Array(this.rows * this.cols)
  private index(v: number, max: number) {
    return clamp(Math.floor((v + 44) / this.size), 0, max - 1)
  }
  rebuild(items: T[]) {
    this.counts.fill(0)
    for (const o of items) {
      if (!o.alive) continue
      const cell = this.index(o.y, this.rows) * this.cols + this.index(o.x, this.cols)
      this.cells[cell][this.counts[cell]++] = o
    }
  }
  near(x: number, y: number, r: number, out: T[]) {
    let found = 0
    const x1 = this.index(x - r, this.cols),
      x2 = this.index(x + r, this.cols)
    const y1 = this.index(y - r, this.rows),
      y2 = this.index(y + r, this.rows)
    for (let row = y1; row <= y2; row++)
      for (let col = x1; col <= x2; col++) {
        const index = row * this.cols + col, cell = this.cells[index]
        for (let i = 0; i < this.counts[index]; i++) {
          if (cell[i].alive) out[found++] = cell[i]
        }
      }
    out.length = found
    return out
  }
}
