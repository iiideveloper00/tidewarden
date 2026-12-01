import { CX, CY } from './space'

export const INTERCEPT_RADIUS = 124
export const INTERCEPT_WINDOW = 4
export const INTERCEPT_TARGET = 3
export const INTERCEPT_BONUS = 12
export const REPAIR_AMOUNT = 22
export const REPAIR_RADIUS = 94

// Predict the crossing of the outer orbit for rounds on course to hit the hull.
export function interceptTime(p: { x: number; y: number; vx: number; vy: number; life: number }) {
  const x = p.x - CX, y = p.y - CY
  const distance = x * x + y * y
  if (distance < INTERCEPT_RADIUS ** 2 || distance > 290 ** 2) return Infinity
  const approach = -(x * p.vx + y * p.vy)
  if (approach <= 0) return Infinity
  const speed = p.vx * p.vx + p.vy * p.vy
  const cross = x * p.vy - y * p.vx
  if (cross * cross >= 19 ** 2 * speed) return Infinity
  const t = (approach - Math.sqrt(INTERCEPT_RADIUS ** 2 * speed - cross * cross)) / speed
  return t <= Math.min(1.4, p.life) ? t : Infinity
}
export const COUNTER_REACH = 176
export const COUNTER_HALF_ANGLE = Math.PI / 6
export const COUNTER_FLASH = 0.38
export const BREACH_WINDOW = 3
export const BREACH_MULTIPLIER = 1.25
