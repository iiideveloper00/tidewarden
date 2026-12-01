import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const directory = await mkdtemp(join(tmpdir(), 'tidewarden-sim-'))
async function simulate(file, args) {
  const path = join(directory, file)
  execFileSync(process.execPath, ['scripts/sim.mjs', ...args, '--json', path], { stdio: ['ignore', 'ignore', 'pipe'] })
  return JSON.parse(await readFile(path, 'utf8'))
}
try {
  const args = ['--seed', '1201', '--waves', '25', '--runs', '4']
  const first = await simulate('one.json', [...args, '--jobs', '1'])
  const next = await simulate('two.json', [...args, '--jobs', '2', '--compare', join(directory, 'one.json')])
  assert.equal(next.comparison.gained + next.comparison.lost, 0)
  delete next.comparison
  assert.deepEqual(next, first)
  const { waves, runs, upgrades, bossTimes } = first
  assert.equal(Object.keys(upgrades).length, 32)
  for (const [id, card] of Object.entries(upgrades)) {
    const owners = runs.filter(r => r.picks.some(p => p.id === id))
    const offered = runs.flatMap(r => r.picks).filter(p => p.offered.includes(id)).length
    assert.equal(card.offers, offered)
    assert.equal(card.pickRate, offered ? card.picks / offered : null)
    assert.equal(card.winRate, owners.length ? owners.filter(r => r.outcome === 'win').length / owners.length : null)
  }
  for (const w of waves) {
    assert.equal(w.entered, runs.filter(r => r.wave >= w.wave).length)
    assert.equal(w.deaths, runs.filter(r => r.outcome === 'death' && r.wave === w.wave).length)
    assert.equal(w.deathRate, w.entered ? w.deaths / w.entered : null)
  }
  for (const b of bossTimes) {
    const fights = runs.flatMap(r => r.encounters).filter(e => e.wave === b.wave)
    const times = fights.map(e => e.seconds).filter(t => t !== null).sort((a, b) => a - b)
    assert.equal(b.seen, fights.length)
    assert.equal(b.kills, times.length)
    assert.equal(b.median, times[Math.ceil(times.length * 0.5) - 1] ?? null)
  }
  const route = await simulate('route.json', ['--runs', '1', '--sector', '4', '--keeper', '3', '--depth', '2'])
  assert.equal(route.settings.waves, 5)
  assert.equal(route.bossTimes[0]?.name, '縫海織母')
  console.log('✓ 無頭實戰可平行重播，抽卡分母、塔毀波次、首領計時與同種子配對正確')
} finally {
  await rm(directory, { recursive: true, force: true })
}
