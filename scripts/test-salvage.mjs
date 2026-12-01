import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode:true, hmr:false, watch:null }, appType:'custom' })
try {
  const load = name => server.ssrLoadModule('/src/' + name + '.ts')
  const { Game } = await load('game')
  const { FIND_DUST, Salvage, offerFor } = await load('salvage')
  const { CARDS, EVOLUTIONS } = await load('data')
  const { CX, CY } = await load('space')
  const { frontAt } = await load('encounters')
  const { readRecords } = await load('voyages')
  const { readJournal } = await load('journal')
  const { VoyageRecorder } = await load('replay')
  const sound = { play() {}, setScene() {} }
  const save = { skin:0, talents:{}, campaign:{keeper:0}, effects:false, haptics:false }
  const make = (mode='standard', seed=19) => new Game(save, sound, mode, seed)
  const dt = 1 / 60
  function clear(g) {
    g.budget = 0
    g.enemies.clear()
    for (let i=0; i<20 && g.phase==='battle'; i++) g.step(dt)
    assert.equal(g.phase, 'upgrade')
  }
  assert.deepEqual(Array.from({length:15},(_,i)=>offerFor(i+1)).filter(Boolean), ['net','spool','ray','net','spool','ray'])
  for (const mode of ['rush','daily','weekly','zen',{sector:0,depth:0}]) {
    const g = make(mode)
    assert.equal(g.signalOffer, undefined)
    assert.equal(g.vouchers, 0)
    assert.equal(g.resupply('beam'), false)
  }
  const normal = make()
  clear(normal)
  assert.equal(normal.surgeOffer, false)
  normal.choose(normal.offers[0].id)
  assert.equal(normal.salvage, undefined)
  assert.equal(normal.acceptedSignals, 0)

  const rapid = make(), bruised = make()
  for (const g of [normal, rapid, bruised]) {
    if (g.wave === 1) {
      clear(g)
      g.choose(g.offers[0].id)
    }
    assert.equal(g.toggleSurge(), false)
    clear(g)
    assert.equal(g.surgeOffer, true)
    assert.equal(g.toggleSurge(), true)
    assert.equal(g.surgeQueued, true)
    if (g === normal) assert.equal(g.toggleSurge(), true)
    g.choose(g.offers[0].id)
    assert.equal(g.surgeQueued, false)
    assert.equal(g.surge, g !== normal)
    assert.equal(g.result().surgeClears, undefined)
    while (g.spawned === 0) g.step(dt)
  }
  assert.ok(Math.abs(rapid.spawnTime / normal.spawnTime - 0.6) < 1e-9)
  assert.equal(rapid.total, normal.total)
  assert.equal(rapid.spawned, normal.spawned)
  bruised.hurt(10)
  for (const g of [normal, rapid, bruised]) clear(g)
  assert.equal(rapid.result().dust - normal.result().dust, 12)
  assert.equal(bruised.result().dust - normal.result().dust, 8)
  assert.equal(rapid.result().surgeClears, 1)
  assert.equal(rapid.waveSurgeDust, 12)
  assert.equal(rapid.surgeOffer, false)
  rapid.choose(rapid.offers[0].id)
  assert.equal(rapid.surge, false)
  assert.equal(rapid.waveSurgeDust, 0)
  assert.equal(rapid.result().surgeDust, 12)
  console.log('✓ 急潮接戰可取消，來潮間隔縮短，清場才入帳，實際塔損影響獎金')

  for (const damage of [0, 10]) {
    const g = make()
    g.wave = 2
    clear(g)
    g.toggleSurge('rapid')
    g.toggleSurge('crossfire')
    assert.equal(g.isSurgeQueued('rapid'), false)
    assert.equal(g.isSurgeQueued('crossfire'), true)
    g.toggleSurge('crossfire')
    assert.equal(g.surgeQueued, false)
    g.toggleSurge('crossfire')
    g.choose(g.offers[0].id)
    assert.equal(g.crossfire, true)
    assert.equal(g.total, normal.total)
    for (let batch = 0; batch < 4; batch++) {
      const angle = g.crossfireAngle
      const before = g.spawned
      g.spawnGroup()
      const arrived = g.enemies.items.slice(before)
      assert.ok(arrived.length > 0)
      for (const e of arrived)
        assert.ok((e.x - CX) * Math.cos(angle) + (e.y - CY) * Math.sin(angle) > 150)
      assert.ok(Math.abs(Math.cos(g.crossfireAngle - angle) + 1) < 1e-9)
    }
    assert.equal(g.result().crossfireClears, undefined)
    if (damage) g.hurt(damage)
    clear(g)
    const report = g.result()
    assert.equal(report.crossfireClears, 1)
    assert.equal(report.surgeDust, damage ? 14 : 22)
    const last = readJournal({ last: { ...report, day:'2026-12-01', place:'無盡守夜' } }, new Set()).last
    assert.equal(last.crossfireClears, 1)
    delete last.crossfireClears
    assert.equal(readJournal({ last }, new Set()).last.crossfireClears, undefined)
    g.choose(g.offers[0].id)
    assert.equal(g.crossfire, false)
  }
  const lateCrossfire = make()
  lateCrossfire.wave = 17
  clear(lateCrossfire)
  assert.ok(lateCrossfire.toggleSurge('crossfire'))
  lateCrossfire.choose(lateCrossfire.offers[0].id)
  while (lateCrossfire.spawned < 6) lateCrossfire.spawnGroup()
  const frontKinds = frontAt(18).kinds
  assert.deepEqual(lateCrossfire.enemies.items.slice(0, 6).map(e => e.kind),
    Array.from({length:6}, (_, i) => frontKinds[i % frontKinds.length]))
  console.log('✓ 裂潮切換互斥、交替兩側來敵、保留後段陣容、有損與無損結算、舊航報存讀')

  // Run the real orbit interpolation at 60 Hz, with late first inputs and a missed capsule.
  const directions = new Set()
  for (let seed = 0; seed < 32; seed++) {
    for (const [kind, wave] of [['net',2],['spool',4],['ray',7]]) {
      const g = make('standard', seed)
      g.wave = wave-1
      g.takeSignal = true
      g.startWave()
      const s = g.salvage
      assert.equal(s.kind, kind)
      directions.add(s.bearing)
      g.budget = 0
      const before = g.result().dust
      const tape = new VoyageRecorder()
      let prev = -1, changeAt = 0
      for (let i = 0; i < 700 && g.phase === 'battle'; i++) {
        const t = i * dt
        if (s.progress !== prev) { changeAt = t; prev = s.progress }
        if (kind === 'spool' && t < 2.85) g.move(2*CX-s.x, 2*CY-s.y)
        else if (t > .35) {
          const r = t-changeAt < .60 ? 60 : 148
          if (kind === 'net') g.move(CX+r*Math.cos(s.angle), CY+r*Math.sin(s.angle))
          else if (kind === 'ray') g.move(s.x,s.y)
          else g.move(CX+105*Math.cos(s.angle),CY+105*Math.sin(s.angle))
        }
        g.step(dt)
        tape.capture(g)
      }
      assert.equal(s.stage,'landed', kind+' '+seed)
      assert.equal(g.phase,'upgrade')
      assert.equal(g.result().dust-before, FIND_DUST + wave*4)
      assert.equal(g.finds[kind],1)
      assert.equal(g.vouchers,2)
      assert.equal(g.acceptedSignals,1)
      const clip = tape.finish(g)
      const f = clip.frames.find(frame=>frame.salvage?.kind===kind)
      assert.equal(f.salvage.stage,'working')
      assert.ok(f.salvage.progress < 2)
      for (let i=0; i<60; i++) g.step(dt)
      assert.equal(g.findsTotal,1)
      assert.equal(g.choose(g.offers[0].id),true)
      assert.equal(g.salvage,undefined)
    }
  }
  assert.equal(directions.size,8)
  console.log('✓ 三種打撈各實走 32 個種子，涵蓋八方、漏接首筒、清敵後完工、回放快照與獎勵僅領一次')

  for (const kind of ['net','spool','ray']) {
    const g = make()
    const core = g.cores[0]
    g.salvage = new Salvage(kind, 8, 2, core)
    g.budget = 0
    g.cores.push({ x:g.salvage.x, y:g.salvage.y })
    for (let i = 0; i < 680 && g.phase === 'battle'; i++) {
      const s = g.salvage
      g.move(2*CX-s.x, 2*CY-s.y)
      g.step(dt)
    }
    assert.equal(g.salvage.stage,'lost')
    assert.equal(g.phase,'upgrade')
    assert.equal(g.findsTotal,0)
    assert.equal(g.vouchers,1)
    assert.equal(g.hp,g.maxHp)
  }
  const g = make()
  assert.equal(g.resupply('beam'),false)
  clear(g)
  const gold = EVOLUTIONS[0], fillers = CARDS.filter(c=>c.family==='field').slice(0,2)
  g.offers = [gold,...fillers]
  const ids = g.offers.map(c=>c.id)
  assert.equal(g.resupply('field'),true)
  assert.equal(g.offers[0],gold)
  assert.equal(new Set(g.offers.map(c=>c.id)).size,3)
  assert.ok(g.offers.slice(1).every(c=>c.family==='field' && !ids.includes(c.id)))
  g.vouchers = 2
  assert.equal(g.resupply('field'),false)
  assert.equal(g.vouchers,2)
  g.choose(gold.id)
  clear(g)
  for (const c of CARDS) if (c.family==='hull') g.levels[c.id] = 5
  assert.equal(g.resupply('hull'),false)
  assert.equal(g.vouchers,2)
  g.offers = [gold,...fillers]
  g.levels.shield = 4
  assert.equal(g.resupply('hull'),true)
  assert.deepEqual(g.offers.map(c=>c.id),[gold.id,'shield',fillers[1].id])
  g.choose('shield')
  clear(g)
  g.offers = EVOLUTIONS.slice(0,3)
  assert.equal(g.resupply('beam'),false)
  assert.equal(g.vouchers,1)
  console.log('✓ 放棄接單、逾時、伴星、定向換補、重複觸發、全金卡與只剩一張可換的牌庫')

  const watch = make()
  watch.shield = 1
  watch.hurt(15)
  clear(watch)
  assert.equal(watch.cleanStreak,1)
  watch.choose(watch.offers[0].id)
  watch.shield = 0
  watch.hurt(15)
  watch.hp = watch.maxHp // A subsequent repair must not restore the clean streak.
  clear(watch)
  assert.ok(watch.hullLoss>0)
  assert.equal(watch.bestClean,1)
  assert.equal(watch.cleanStreak,0)
  const row = { day:'2026-12-01', ms:12000, waves:1, kills:10, cleared:false }
  const old = readRecords({boards:{standard:[row]},zenVisits:3})
  assert.equal(old.bestWatch,0)
  assert.deepEqual(old.finds,{net:0,spool:0,ray:0})
  assert.deepEqual(old.boards.standard,[row])
  const partial = readRecords({...old, bestWatch:6, finds:{net:4,spool:-1,ray:'4'}})
  assert.deepEqual(partial.finds,{net:4,spool:0,ray:0})
  assert.equal(partial.bestWatch,6)
  assert.deepEqual(readRecords(partial),partial)
  console.log('✓ 護盾擋傷、回血前塔損、清場才累計無損、舊榜與部分損壞的打撈簿')
} finally {
  await server.close()
}
