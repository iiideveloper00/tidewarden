// Bundled for Node by sim.mjs. Only the pilot and telemetry live here.
import { Game } from '../src/game'
import { CARDS, EVOLUTIONS, daily, random } from '../src/data'
import { CX, CY } from '../src/space'
import { CAPTAINS } from '../src/encounters'
import { emptyLog } from '../src/campaign'

export const cards = [...CARDS, ...EVOLUTIONS].map(({ id, name }) => ({ id, name }))
export const bosses = CAPTAINS.map(b => b.name)
const sound = { play() {}, setScene() {} }
const day = daily('2026-12-01')
const repairCards = new Set(['repair', 'hull', 'mend', 'shield'])

function draft(game, rng, taste, recipe, prefer) {
  const missingHull = 1 - game.hp / game.maxHp
  let winner, highest = -Infinity
  for (const card of game.offers) {
    let score = rng() + taste[card.id]
    if (card.id === recipe.base || (card.id === recipe.partner && !game.lv(card.id))) score += 0.65
    if (repairCards.has(card.id)) score += missingHull * 1.7 - 0.32
    if (card.id === 'seek' && game.lv('split')) score += 0.32
    if (card.id === 'echo' && game.lv('core')) score += 0.32
    if (card.rarity === 'evolved') score += 2
    if (prefer.includes(card.id)) score += 4
    if (score > highest) { highest = score; winner = card.id }
  }
  return winner
}

function steer(game, pilot) {
  let target, best = Infinity
  const core = game.cores[0]
  for (const e of game.enemies.items) {
    if (!e.alive || e.submerged || e.hidden) continue
    const range = Math.hypot(e.x - CX, e.y - CY)
    const travel = Math.hypot(e.x - core.x, e.y - core.y)
    const cost = range + 0.34 * travel - (e.boss >= 0 ? pilot.bossPriority : 0)
    if (cost < best) { best = cost; target = e }
  }
  if (target) {
    const bearing = Math.atan2(target.y - CY, target.x - CX) + pilot.error * Math.sin(game.time * 0.87)
    const radius = Math.min(pilot.reach, Math.hypot(target.y - CY, target.x - CX))
    game.move(CX + radius * Math.cos(bearing), CY + radius * Math.sin(bearing))
  }
  if (game.tide >= 100 && (game.boss || game.enemies.items.length >= pilot.crowd)) game.burst()
}

export function fly(seed, { waves, sector, depth, prefer, keeper = 1 }) {
  const rng = random(seed ^ 0x37ad40b1)
  const pilot = { reaction: 12 + Math.floor(rng() * 37), reach: 83 + rng() * 68,
    error: rng() * 0.42, crowd: 4 + Math.floor(rng() * 6), bossPriority: 52 + rng() * 95 }
  const recipe = EVOLUTIONS[Math.floor(rng() * EVOLUTIONS.length)]
  const taste = Object.fromEntries(cards.map(c => [c.id, rng() * 0.9]))
  const profile = { talents: {}, campaign: emptyLog(), effects: false, haptics: false }
  profile.campaign.keeper = keeper - 1
  const game = new Game(profile, sound, sector === undefined ? 'standard' : { sector: sector - 1, depth }, seed, day)
  const picks = [], encounters = [], entryHull = [game.hp / game.maxHp]
  let frames = 0, waveStart = 0, bossStart = 0, encounter
  while (true) {
    if (game.boss && !encounter) {
      encounter = { id: game.boss.boss, wave: game.wave, seconds: null }
      bossStart = frames
      encounters.push(encounter)
    }
    if (frames % pilot.reaction === 0) steer(game, pilot)
    // A pilot's burst is an input between ticks and may land the last hit itself.
    if (encounter?.seconds === null && !game.boss) encounter.seconds = (frames - bossStart) / 60
    game.step(1 / 60)
    frames++
    if (encounter && encounter.seconds === null && !game.boss && game.defeatedBoss === encounter.id)
      encounter.seconds = (frames - bossStart) / 60
    if (game.phase === 'over' || game.phase === 'victory' || (game.phase === 'upgrade' && game.wave === waves))
      return { seed, outcome: game.phase === 'over' ? 'death' : 'win', wave: game.wave,
        seconds: frames / 60, entryHull, picks, encounters }
    if (frames - waveStart > 60 * 600)
      throw new Error('單波超過十分鐘，請以種子 ' + seed + ' 重跑第 ' + game.wave + ' 波')
    if (game.phase === 'upgrade') {
      const id = draft(game, rng, taste, recipe, prefer)
      picks.push({ offered: game.offers.map(c => c.id), id })
      if (!game.choose(id)) throw new Error('選卡失敗：' + id)
      entryHull.push(game.hp / game.maxHp)
      waveStart = frames
      encounter = undefined
    }
  }
}
