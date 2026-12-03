import type { Point } from './space'

export const RELAY_COST = 30
export const RELAY_DURATION = 5
export const RELAY_SHIFT_EXTENSION = 1.5
export const RELAY_RADIUS = 40
export const RELAY_CAPACITY = 3
export const RELAY_REFUND = 12
export const RELAY_PARTIAL_REFUND = 3
export const RELAY_COLOR = '#a5c9ff'

export interface RelayLight extends Point {
  remaining: number
  capacity: number
}

export function drawRelay(c: CanvasRenderingContext2D, relay: RelayLight) {
  c.save()
  c.translate(relay.x, relay.y)
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = '#588bea17'
  c.strokeStyle = RELAY_COLOR
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(0, 0, RELAY_RADIUS, 0, Math.PI * 2)
  c.fill()
  c.setLineDash([3, 5])
  c.stroke()
  c.setLineDash([])
  c.lineWidth = 2.5
  c.beginPath()
  c.arc(0, 0, RELAY_RADIUS, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * relay.remaining / RELAY_DURATION)
  c.stroke()
  c.fillStyle = '#172942'
  c.beginPath()
  c.moveTo(0, -10)
  c.lineTo(8, 0)
  c.lineTo(0, 10)
  c.lineTo(-8, 0)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = RELAY_COLOR
  for (let i = 0; i < relay.capacity; i++) c.fillRect((i - (relay.capacity - 1) / 2) * 7 - 2, 14, 4, 3)
  c.restore()
}
