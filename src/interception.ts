import { CX, CY } from './space'

export const INTERCEPT_RADIUS = 124
export const INTERCEPT_WINDOW = 4
export const INTERCEPT_TARGET = 3
export const INTERCEPT_BONUS = 12
export const PRECISION_BONUS = 3
export const TIDE_RESERVE_MAX = 18
export const PRECISION_FLASH = 0.7
export const REPAIR_AMOUNT = 22
export const REPAIR_RADIUS = 94
export const REPAIR_WARD_DURATION = 2.5

export function drawRepairWard(c: CanvasRenderingContext2D, remaining: number) {
  if (remaining <= 0) return
  c.save()
  c.strokeStyle = '#a2ffe6'
  c.lineWidth = 2
  c.setLineDash([2, 4])
  c.beginPath()
  c.arc(CX, CY, 43, 0, Math.PI * 2)
  c.stroke()
  c.setLineDash([])
  c.beginPath()
  c.arc(CX, CY, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining / REPAIR_WARD_DURATION)
  c.stroke()
  c.restore()
}

type Round = { x: number; y: number; vx: number; vy: number }
type LiveRound = Round & { life: number; alive: boolean; enemy: boolean }

export function onHullCourse(p: Round) {
  const x = p.x - CX, y = p.y - CY
  const cross = x * p.vy - y * p.vx
  return x * p.vx + y * p.vy < 0 && cross * cross < 19 ** 2 * (p.vx * p.vx + p.vy * p.vy)
}

export function isPrecisionIntercept(p: Round) {
  return (p.x - CX) ** 2 + (p.y - CY) ** 2 >= INTERCEPT_RADIUS ** 2 && onHullCourse(p)
}

// Predict the crossing of the outer orbit for rounds on course to hit the hull.
export function interceptTime(p: Round & { life: number }) {
  const x = p.x - CX, y = p.y - CY
  const distance = x * x + y * y
  if (distance < INTERCEPT_RADIUS ** 2 || distance > 290 ** 2) return Infinity
  const approach = -(x * p.vx + y * p.vy)
  const speed = p.vx * p.vx + p.vy * p.vy
  const cross = x * p.vy - y * p.vx
  if (approach <= 0 || cross * cross >= 19 ** 2 * speed) return Infinity
  const t = (approach - Math.sqrt(INTERCEPT_RADIUS ** 2 * speed - cross * cross)) / speed
  return t <= Math.min(1.4, p.life) ? t : Infinity
}

// Only mark a second lane when the player would need to move at least 60° to reach it.
export function flankIntercept(rounds: readonly LiveRound[], x: number, y: number, firstTime: number) {
  let next: LiveRound | undefined, time = Infinity
  for (const round of rounds) {
    if (!round.alive || !round.enemy) continue
    const t = interceptTime(round)
    if (t < firstTime || t >= time) continue
    const dx = round.x + round.vx * t - CX, dy = round.y + round.vy * t - CY
    if (dx * (x - CX) + dy * (y - CY) <= INTERCEPT_RADIUS ** 2 * .5) {
      next = round
      time = t
    }
  }
  return next && { x: next.x + next.vx * time, y: next.y + next.vy * time }
}
export const COUNTER_REACH = 176
export const COUNTER_HALF_ANGLE = Math.PI / 6
export const COUNTER_FLASH = 0.38
export const BREACH_WINDOW = 3
export const BREACH_MULTIPLIER = 1.25
