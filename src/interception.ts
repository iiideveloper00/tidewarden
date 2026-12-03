import { CX, CY } from './space'

export const INTERCEPT_RADIUS = 124
export const INTERCEPT_WINDOW = 4
export const INTERCEPT_TARGET = 3
export const INTERCEPT_BONUS = 12
export const PRECISION_BONUS = 3
export const SWITCH_WINDOW = 4
export const SWITCH_BONUS = 4
export const URGENT_ROUND_WINDOW = 0.85

export const TIDE_RESERVE_MAX = 18
export const PRECISION_FLASH = 0.7
export const REPAIR_AMOUNT = 22
export const REPAIR_RADIUS = 94
export const REPAIR_WARD_DURATION = 2.5
export const HOSTILE_SLOW_RATE = 0.48

// Compare incoming lanes, using the same direction throughout the round's flight.
export function switchesLane(previous: number, vx: number, vy: number) {
  return Math.cos(Math.atan2(-vy, -vx) - previous) <= 0.5 + 1e-9
}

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
  return next && { x: next.x + next.vx * time, y: next.y + next.vy * time, round: next, time }
}
export const COUNTER_REACH = 176
export const COUNTER_HALF_ANGLE = Math.PI / 6
export const COUNTER_FLASH = 0.38
export const BREACH_WINDOW = 3
export const BREACH_MULTIPLIER = 1.25
export const BREACH_RIPOSTE_EXTENSION = 0.45

export type CounterArc = { x: number; y: number; angle: number; reach: number; until: number }

export function inCounterArc(arc: Omit<CounterArc, 'until'>, target: { x: number; y: number }) {
  const dx = target.x - arc.x, dy = target.y - arc.y
  const distance = Math.hypot(dx, dy)
  return distance <= arc.reach &&
    dx * Math.cos(arc.angle) + dy * Math.sin(arc.angle) >= distance * Math.cos(COUNTER_HALF_ANGLE)
}

// Only approaching hull threats are swept. The visual preview and combat use
// the same cone, so parallel rounds that would miss the hull remain in play.
export function counterSweeps(arc: Omit<CounterArc, 'until'>, round: LiveRound) {
  return round.alive && round.enemy && onHullCourse(round) && inCounterArc(arc, round)
}

export function forecastSweep<T extends LiveRound>(arc: Omit<CounterArc, 'until'>, rounds: readonly T[],
  trigger: T, travel: number) {
  const targets: T[] = []
  for (const round of rounds) {
    if (round === trigger || !round.alive || !round.enemy || round.life <= travel || !onHullCourse(round)) continue
    const projected = { x: round.x + round.vx * travel, y: round.y + round.vy * travel }
    if (inCounterArc(arc, projected)) targets.push(round)
  }
  return targets
}

export function drawCounterArc(c: CanvasRenderingContext2D, arc: CounterArc, time: number, quiet: boolean) {
  const left = (arc.until - time) / COUNTER_FLASH
  if (left <= 0) return
  const radius = arc.reach * (quiet ? 1 : 1 - 0.65 * left ** 2)
  const start = arc.angle - COUNTER_HALF_ANGLE, end = arc.angle + COUNTER_HALF_ANGLE
  c.save()
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = left * 0.16
  c.fillStyle = '#ffd78f'
  c.beginPath()
  c.moveTo(arc.x, arc.y)
  c.arc(arc.x, arc.y, radius, start, end)
  c.closePath()
  c.fill()
  c.globalAlpha = left * 0.9
  c.strokeStyle = '#ffe2a6'
  c.lineWidth = 2
  c.beginPath()
  c.arc(arc.x, arc.y, radius, start, end)
  c.stroke()
  c.restore()
}

export function roundTravelTime(duration: number, slow: number) {
  return duration + Math.min(duration / HOSTILE_SLOW_RATE, slow) * (1 - HOSTILE_SLOW_RATE)
}

export function hullArrival(round: LiveRound, slow: number) {
  const entry = hullEntryTime(round)
  return entry < round.life ? roundTravelTime(entry, Math.max(0, slow)) : Infinity
}

function hullEntryTime(round: Round) {
  const x = round.x - CX, y = round.y - CY
  const outside = x * x + y * y - 19 ** 2
  if (outside <= 0) return 0
  const approach = -(x * round.vx + y * round.vy)
  if (approach <= 0) return Infinity
  const speed = round.vx ** 2 + round.vy ** 2
  const cross = x * round.vy - y * round.vx
  const discriminant = 19 ** 2 * speed - cross ** 2
  if (discriminant <= 0) return Infinity
  return outside / (approach + Math.sqrt(discriminant))
}

// Test whether a straight course reaches the lamp before the hull, expiry or
// projectile timeout. The lamp advances in real time while bullets can slow.
export function relayArrival(p: LiveRound, relay: { x: number; y: number; remaining: number },
  radius: number, slow: number) {
  const x = p.x - relay.x, y = p.y - relay.y
  const speed = p.vx ** 2 + p.vy ** 2
  const approach = -(x * p.vx + y * p.vy)
  const outside = x * x + y * y - radius ** 2
  const cross = x * p.vy - y * p.vx
  if (outside > 0 && (approach <= 0 || cross ** 2 > radius ** 2 * speed)) return Infinity
  const entry = outside <= 0 ? 0 : outside / (approach + Math.sqrt(radius ** 2 * speed - cross ** 2))
  const hullEntry = hullEntryTime(p)
  const elapsed = roundTravelTime(entry, slow)
  return entry < hullEntry && entry < p.life && elapsed < relay.remaining ? elapsed : Infinity
}

export function relayCovers(target: LiveRound, rounds: readonly LiveRound[],
  relay: { x: number; y: number; remaining: number; capacity: number }, radius: number, slow: number) {
  const arrival = relayArrival(target, relay, radius, slow)
  if (!Number.isFinite(arrival)) return false
  let capacity = relay.capacity
  let beforeTarget = true
  for (const round of rounds) {
    if (round === target) {
      beforeTarget = false
      continue
    }
    if (!round.alive || !round.enemy) continue
    const other = relayArrival(round, relay, radius, slow)
    if (other > arrival || (other === arrival && !beforeTarget)) continue
    capacity--
    if (capacity === 0) return false
  }
  return capacity > 0
}
