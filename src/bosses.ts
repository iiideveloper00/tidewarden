import type { Enemy, Game } from './game'
import { CAPTAINS, Kind } from './encounters'
import { deepBossStep } from './deep-bosses'
import { TAU } from './data'
import { center, CX, CY, d2 } from './space'

export function aimedVolleyPending(e: Enemy) {
  return e.boss >= 0 && e.boss < 4 && e.boss !== 2 && e.attack > 0 && e.attack <= 0.75
}

export function stepBoss(game: Game, e: Enemy, dt: number) {
  const tier = e.hp / e.max <= 0.33 ? 3 : e.hp / e.max <= 0.66 ? 2 : 1
  if (tier > e.stage) {
    e.stage = tier
    game.audio.play('bossShift', e.x, e.boss, tier)
    game.notify(e.x, e.y - 26, CAPTAINS[e.boss].stages[tier - 1], CAPTAINS[e.boss].color)
    game.ripple(e.x, e.y, 55, CAPTAINS[e.boss].color)
  }
  if (e.boss >= 4) {
    deepBossStep(game, e, dt)
    return
  }
  e.attack -= dt
  const toward = Math.atan2(CY - e.y, CX - e.x)
  if (e.boss === 2) {
    if (e.windup > 0) {
      e.windup -= dt
      if (e.windup <= 0) {
        game.audio.play('bossCast', e.x, e.boss, tier)
        e.dash = 0.95
        e.contact = 0
      }
      return
    }
    if (e.dash > 0) {
      e.dash -= dt
      e.x += e.dx * dt * 235
      e.y += e.dy * dt * 235
      if (d2(e, center) < 30 ** 2 && e.contact <= 0) {
        game.hurt(13, 'impact', e)
        e.contact = 1.2
      }
      return
    }
  }
  const radius = e.boss === 2 ? 149 : 123
  const a = e.age * (e.boss === 0 ? 0.25 : 0.34) - Math.PI / 2
  const tx = CX + Math.cos(a) * radius,
    ty = CY + Math.sin(a) * radius
  const dist = Math.hypot(tx - e.x, ty - e.y) || 1
  e.x += ((tx - e.x) / dist) * Math.min(dist, e.speed * dt * 1.8)
  e.y += ((ty - e.y) / dist) * Math.min(dist, e.speed * dt * 1.8)
  if (e.boss === 1 && e.hp / e.max < 0.8 - 0.24 * e.splitAt && e.splitAt < 3) {
    e.splitAt++
    game.audio.play('bossSplit', e.x, e.boss, tier)
    for (let i = 0; i < 3; i++)
      game.spawn(1, -1, { x: e.x + Math.cos((i * TAU) / 3) * 20, y: e.y + Math.sin((i * TAU) / 3) * 20 })
    game.ripple(e.x, e.y, 46, '#c290ff')
  }
  if (e.attack > 0) return
  e.phase++
  game.audio.play(e.boss === 2 ? 'bossWarn' : 'bossCast', e.x, e.boss, tier)
  if (e.boss === 0) {
    const count = 8 + e.stage * 2
    for (let i = 0; i < count; i++)
      game.fire(e.x, e.y, e.phase * (e.stage === 3 ? -0.33 : 0.23) + (i * TAU) / count, 66, 5, true)
    game.fire(e.x, e.y, toward, 90, 6, true)
    e.attack = 1.85
  } else if (e.boss === 1) {
    for (let i = -e.stage; i <= e.stage; i++) game.fire(e.x, e.y, toward + i * 0.19, 90, 6, true)
    e.attack = 2.15
  } else if (e.boss === 2) {
    e.windup = 1.05 - e.stage * 0.09
    if (e.stage >= 2) {
      game.audio.play('bossEcho', e.x, e.boss, tier)
      for (const side of [-1, 1]) game.fire(e.x, e.y, toward + side * 0.23, 86, 5, true)
    }
    e.dx = Math.cos(toward)
    e.dy = Math.sin(toward)
    e.angle = toward
    e.attack = 4.35 - e.stage * 0.35
  } else {
    for (let i = 0; i < 3; i++)
      game.spawn(i === 2 && e.stage > 1 ? (e.stage === 2 ? Kind.Ward : Kind.Nurse) : i % 2, -1, {
        x: e.x + Math.cos((i * TAU) / 3) * 22,
        y: e.y + Math.sin((i * TAU) / 3) * 22,
      })
    game.ripple(e.x, e.y, 46, '#ff879f')
    game.fire(e.x, e.y, toward, 90, 8, true)
    e.attack = 4.3
  }
}
