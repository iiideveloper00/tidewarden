import type { Game } from './game'
import { stepBoss } from './bosses'
import { AFFIXES, Kind, type Affix } from './encounters'
import { center, CX, CY, d2 } from './space'

export type Enemy = ReturnType<typeof enemy>
export function enemy() {
  return {
    alive: false,
    id: 0,
    kind: 0,
    boss: -1,
    x: 0,
    y: 0,
    hp: 0,
    max: 0,
    r: 0,
    speed: 0,
    age: 0,
    angle: 0,
    contact: 0,
    flash: 0,
    attack: 0,
    phase: 0,
    windup: 0,
    dash: 0,
    dx: 0,
    dy: 0,
    spawnX: 0,
    spawnY: 0,
    splitAt: 0,
    stage: 1, barrier: 0, hidden: false, submerged: false, revealed: 0, frozen: 0,
    affix: '' as Affix | '', traitTime: 0, repeat: 0,
    anchorX: 0, anchorY: 0, otherX: 0, leaderId: 0, wingSide: 0,
  }
}

export function stepEnemy(game: Game, e: Enemy, dt: number) {
  e.age += dt
  e.contact -= dt
  e.flash = Math.max(0, e.flash - dt)
  if (e.boss >= 0) {
    stepBoss(game, e, dt)
    return
  }
  if (e.frozen > 0) {
    e.frozen -= dt
    return
  }
  const a = Math.atan2(CY - e.y, CX - e.x)
  const swerve = e.kind === 3 ? Math.sin(e.age * 3 + e.id) * 0.58 : e.kind === 1 ? Math.sin(e.age * 4) * 0.18 : 0
  e.angle = a + swerve
  let speed = e.speed
  const range = Math.sqrt(d2(e, center))
  if (game.weather?.active('undertow') && range > 91) speed *= 1.65
  if (game.weather?.active('gravity')) game.weather.pull(e, dt)
  e.attack -= dt
  e.revealed -= dt
  e.traitTime -= dt
  if (e.affix === 'leech' && e.traitTime <= 0 && range < 90 && !e.submerged) {
    game.audio.play('drain', e.x)
    const before = game.hp
    game.link(e, center, AFFIXES.leech.color)
    game.hurt(2, 'drain', e)
    e.hp = Math.min(e.max, e.hp + 3 * (before - game.hp))
    e.traitTime = 2.5
    if (game.phase !== 'battle') return
  }
  switch (e.kind) {
    case Kind.Veil:
      if (!e.hidden && e.revealed <= 0 && range > 58 && e.age % 3.9 > 2.25) game.audio.play('enemy', e.x, e.kind)
      e.hidden = e.revealed <= 0 && range > 58 && e.age % 3.9 > 2.25
      e.angle += 0.28 * Math.sin(e.age * 3.3)
      break
    case Kind.Ward:
      if (e.attack <= 0 && e.barrier === 0) {
        e.barrier = Math.ceil(e.max * 0.48)
        game.audio.play('enemy', e.x, e.kind)
        game.ripple(e.x, e.y, 19, '#61ffdb')
      }
      break
    case Kind.Fuse:
      if (range < 66 || e.windup > 0) {
        if (e.windup === 0) {
          game.audio.play('enemy', e.x, e.kind)
          e.windup = 1.45
          game.ripple(e.x, e.y, 30, '#ff879f')
        }
        speed = 0
        e.windup -= dt
        if (e.windup <= 0) {
          e.alive = false
          game.audio.play('fuse', e.x)
          game.ripple(e.x, e.y, 77, '#ff879f')
          if (range <= 77) game.hurt(10, 'fuse', e)
          return
        }
      }
      break
    case Kind.Lance:
      if (range <= 151 || e.windup > 0) {
        speed = 0
        if (e.windup > 0) {
          if ((e.windup -= dt) <= 0) {
            game.audio.play('enemy', e.x, e.kind)
            game.fire(e.x, e.y, a, 196, 6, true)
            e.windup = 0
            e.attack = 3.2
          }
        } else if (e.attack <= 0) {
          e.windup = 1.22
          e.dx = Math.cos(a)
          e.dy = Math.sin(a)
        }
      }
      break
    case Kind.Nurse:
      if (e.attack <= 0) {
        let patient: Enemy | undefined
        for (const other of game.grid.near(e.x, e.y, 91, game.secondary)) {
          if (other === e || other.submerged || other.hp >= other.max || d2(e, other) > 91 ** 2) continue
          if (!patient || other.hp / other.max < patient.hp / patient.max) patient = other
        }
        if (patient) {
          game.audio.play('enemy', e.x, e.kind)
          patient.hp = Math.min(patient.max, patient.hp + e.max * 0.32)
          game.link(e, patient, '#94e5a5')
          game.ripple(patient.x, patient.y, 18, '#94e5a5')
        }
        e.attack = patient ? 2.6 : 0.55
      }
      break
    case Kind.Borer: {
      const cycle = e.age % 4.2
      if (e.submerged && (cycle >= 3.15 || range <= 64)) game.audio.play('enemy', e.x, e.kind)
      e.submerged = range > 64 && cycle >= 1.8 && cycle < 3.15
      speed *= e.submerged ? 1.5 : cycle >= 3.15 && cycle < 3.75 ? 0 : 0.82
      break
    }
    case Kind.Wing:
      if (e.leaderId) {
        const lead = game.enemies.items.find(other => other.id === e.leaderId && other.alive)
        if (lead) {
          const tx = lead.x - Math.cos(lead.angle) * 14 - Math.sin(lead.angle) * e.wingSide * 20
          const ty = lead.y - Math.sin(lead.angle) * 14 + Math.cos(lead.angle) * e.wingSide * 20
          e.x += (tx - e.x) * Math.min(1, dt * 7)
          e.y += (ty - e.y) * Math.min(1, dt * 7)
          speed = 0
        } else {
          e.leaderId = 0
          game.audio.play('enemy', e.x, e.kind)
          e.revealed = 0.85
        }
      } else if (e.revealed > 0) e.angle += e.wingSide * 1.05
      break
  }
  if (game.wellLife > 0) {
    const dx = game.wellX - e.x,
      dy = game.wellY - e.y,
      dist = Math.hypot(dx, dy)
    if (dist < 60 + game.lv('well') * 7) {
      speed *= 0.45
      e.x += dx * dt * 0.7
      e.y += dy * dt * 0.7
    }
  }
  e.x += Math.cos(e.angle) * speed * dt
  e.y += Math.sin(e.angle) * speed * dt
  if (e.kind === Kind.Ray && e.attack <= 0) {
    game.audio.play('enemy', e.x, e.kind)
    game.fire(e.x, e.y, a, 88, 4, true)
    e.attack = 3.8
  }
  if (d2(e, center) < (18 + e.r) ** 2) {
    e.alive = false
    game.audio.play('enemy', e.x, e.kind)
    game.hurt(e.kind === 2 ? 10 : 6, 'impact', e)
    return
  }
}
