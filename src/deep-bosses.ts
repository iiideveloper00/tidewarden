import { TAU } from './data'
import { CAPTAINS, Kind } from './encounters'
import type { Enemy, Game } from './game'
import { CX, CY, clamp } from './space'

function fan(g: Game, x: number, y: number, count: number, spread: number, speed: number) {
  const a = Math.atan2(CY - y, CX - x)
  for (let i = 0; i < count; i++) g.fire(x, y, a + (i - (count - 1) / 2) * spread, speed, 5, true)
}
function wheel(g: Game, x: number, y: number, count: number, offset: number) {
  for (let i = 0; i < count; i++) g.fire(x, y, offset + (TAU * i) / count, 78, 4, true)
}

export function deepBossStep(g: Game, e: Enemy, dt: number) {
  const color = CAPTAINS[e.boss].color
  const a = e.age * (e.boss === 7 ? 0.38 : 0.24) - Math.PI / 2
  if (e.age < 1.6) {
    // Each signal enters from a different bearing. The two anchors of the loom spread on arrival.
    const t = Math.min(1, e.age / 1.6),
      ease = 1 - (1 - t) ** 2
    const start = e.boss === 5 ? -1 : e.boss === 7 ? 1 : 0
    e.x = CX + start * 160 * (1 - ease)
    e.y = CY - 145 - (e.boss === 6 ? -65 : 110) * (1 - ease)
    if (e.boss === 6) e.submerged = t < 0.72
    if (e.phase < Math.floor(t * 4)) {
      e.phase++
      const width = e.boss === 5 ? t * 70 : e.boss === 7 ? (1 - t) * 66 : 0
      g.ripple(e.x - width, e.y, 15 + t * 34, color, 0.6)
      if (width) g.ripple(e.x + width, e.y, 21, color, 0.6)
    }
    return
  }
  if (e.windup > 0) {
    e.windup = Math.max(0, e.windup - dt)
    if (e.windup > 0) return
    e.phase++
    const tier = e.stage
    const origin = e.boss === 5 || e.boss === 6 ? e.anchorX : e.x
    g.audio.play('bossCast', origin, e.boss, tier)
    switch (e.boss) {
      case 4:
        wheel(g, e.x, e.y, 10 + tier * 2, a)
        if (tier >= 2) e.repeat = 0.42
        if (tier === 3) {
          g.audio.play('bossEcho', e.anchorX, e.boss, tier)
          fan(g, e.anchorX, e.anchorY, 3, 0.17, 112)
        }
        break
      case 5:
        fan(g, e.anchorX, e.anchorY, tier === 1 ? 1 : 3, 0.23, 112)
        g.ripple(e.anchorX, e.anchorY, 24, color)
        e.repeat = 0.48
        if (tier === 3) {
          g.audio.play('bossEcho', e.x, e.boss, tier)
          fan(g, e.x, e.y, 5, 0.19, 81)
        }
        break
      case 6:
        e.submerged = false
        e.x = e.anchorX
        e.y = e.anchorY
        wheel(g, e.x, e.y, 9, a)
        if (tier >= 2) {
          g.audio.play('bossEcho', e.x, e.boss, tier)
          fan(g, e.x, e.y, 3, 0.14, 124)
        }
        if (tier === 3 && g.spawn(Kind.Borer, -1, e)) g.audio.play('enemy',e.x,Kind.Borer)
        break
      case 7:
        g.audio.play('bossEcho', e.anchorX, e.boss, tier)
        fan(g, e.x, e.y, 3, 0.21, 105)
        fan(g, e.anchorX, e.anchorY, 3, 0.21, 105)
        if (tier >= 2) wheel(g, e.x, e.y, 12, a)
        if (tier === 3) wheel(g, e.anchorX, e.anchorY, 12, -a)
        break
    }
    g.ripple(e.x, e.y, 42, color)
    e.attack = (e.boss === 6 ? 3.8 : 2.95) - tier * 0.27
    return
  }
  if (e.repeat > 0 && (e.repeat -= dt) <= 0) {
    g.audio.play('bossEcho', e.boss === 5 ? e.otherX : e.x, e.boss, e.stage)
    if (e.boss === 5) {
      fan(g, e.otherX, e.anchorY, e.stage === 1 ? 1 : 3, 0.23, 112)
      g.ripple(e.otherX, e.anchorY, 24, color)
    } else wheel(g, e.x, e.y, 14, a + 0.22)
  }
  const radius = e.boss === 5 ? 133 : 144
  e.x += (CX + Math.cos(a) * radius - e.x) * dt * 1.65
  e.y += (CY + Math.sin(a) * radius - e.y) * dt * 1.65
  if (e.boss === 7) {
    e.anchorX = 2 * CX - e.x
    e.anchorY = 2 * CY - e.y
  }
  if ((e.attack -= dt) > 0) return
  e.windup = e.boss === 6 ? 1.35 : 0.98
  switch (e.boss) {
    case 4:
      e.anchorX = 2 * CX - e.x
      e.anchorY = 2 * CY - e.y
      break
    case 5:
      e.anchorX = clamp(e.x - 75, 22, 300)
      e.otherX = clamp(e.x + 75, 100, 378)
      e.anchorY = e.y < CY ? CY - 94 : CY + 94
      break
    case 6:
      e.submerged = true
      e.anchorX = CX + Math.cos(a + 1.1) * 119
      e.anchorY = CY + Math.sin(a + 1.1) * 119
      break
  }
  g.audio.play('bossWarn', e.boss === 5 || e.boss === 6 ? e.anchorX : e.x, e.boss, e.stage)
}
