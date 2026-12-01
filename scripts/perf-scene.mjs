// Imported only in the temporary benchmark build. The real app owns step, rAF, draw and HUD.
import { random, TAU } from '../src/data'
import { CX, CY, W, H } from '../src/space'

export async function measure(game, renderer, samples, dense) {
  if (game.seed !== 61743) throw new Error('壓測航程種子不符')
  const rng = random(61743)
  const enemyTarget = dense ? 96 : 64, shotsPerSide = dense ? 464 : 385
  game.maxHp = game.hp = 100000
  game.spawnTime = Infinity
  game.equip('seek')
  game.equip('core')
  const inField = o => o.alive && o.x >= 4 && o.x <= W - 4 && o.y >= 4 && o.y <= H - 4
  let hostiles, friendlies, enemies
  function replenish() {
    enemies = hostiles = friendlies = 0
    for (const e of game.enemies.items) if (inField(e)) enemies++
    for (const p of game.bullets.items) if (inField(p)) {
      if (p.enemy) hostiles++
      else friendlies++
    }
    while (enemies < enemyTarget) {
      const a = rng() * TAU
      if (!game.spawn(Math.floor(rng() * 8), -1, { x: CX + 176 * Math.cos(a), y: CY + 252 * Math.sin(a) })) break
      enemies++
    }
    for (let side = 0; side < 2; side++) {
      const hostile = side === 1
      const count = shotsPerSide - (hostile ? hostiles : friendlies)
      for (let i = 0; i < count && game.bullets.items.length < game.bullets.limit; i++) {
        const a = rng() * TAU
        const radius = hostile ? 0.75 + 0.25 * rng() : 0.2 + 0.68 * rng()
        const x = CX + Math.cos(a) * 178 * radius, y = CY + Math.sin(a) * 256 * radius
        game.fire(x, y, Math.atan2(CY-y, CX-x) + (hostile ? 0 : Math.PI) + (rng()-.5)*1.1,
          45 + rng()*95, hostile ? 2 : 5, hostile, !hostile && i % 5 === 0 ? 1 : 0)
        if (hostile) hostiles++
        else friendlies++
      }
    }
    game.move(CX + 120 * Math.cos(game.time), CY + 120 * Math.sin(game.time))
    game.emit(CX + Math.sin(game.time) * 90, CY - 60, 10, '#61ffdb')
  }

  const step = game.step.bind(game), draw = renderer.draw.bind(renderer)
  let work = 0, steps = 0, draws = 0, minVisible = Infinity, maxVisible = 0
  const tiers = new Set(), times = [], costs = []
  game.step = dt => { const start = performance.now(); step(dt); work += performance.now() - start; steps++ }
  renderer.draw = () => {
    const start = performance.now()
    replenish()
    draw()
    work += performance.now() - start
    draws++
    minVisible = Math.min(minVisible, hostiles + friendlies + enemies)
    maxVisible = Math.max(maxVisible, hostiles + friendlies + enemies)
    tiers.add(game.effectTier)
  }
  try {
    // Let JIT, raster caches and the automatic quality controller settle under full pressure.
    for (let i = 0; i < 150; i++) await new Promise(requestAnimationFrame)
    const begin = await new Promise(requestAnimationFrame)
    work = draws = steps = maxVisible = 0
    minVisible = Infinity
    tiers.clear()
    let previous = begin
    const initialKills = game.kills, initialBlocks = game.blocks
    for (let i = 0; i < samples; i++) {
      const now = await new Promise(requestAnimationFrame)
      times.push(now - previous)
      costs.push(work)
      work = 0
      previous = now
    }
    const percentile = (sorted, p) => sorted[Math.ceil(sorted.length * p) - 1]
    times.sort((a,b) => a-b)
    costs.sort((a,b) => a-b)
    return { samples, draws, steps, minVisible, maxVisible, tiers: [...tiers],
      kills: game.kills - initialKills, blocks: game.blocks - initialBlocks,
      seconds: (previous - begin) / 1000, assist: game.save.colorAssist,
      fps: draws * 1000 / (previous - begin), p50: percentile(times, .5), p95: percentile(times, .95),
      p99: percentile(times, .99), late: times.filter(ms => ms > 25).length,
      workP95: percentile(costs, .95), canvas: [renderer.canvas.width, renderer.canvas.height] }
  } finally {
    game.step = step
    renderer.draw = draw
  }
}
