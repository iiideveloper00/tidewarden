import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
try {
  const { Game } = await server.ssrLoadModule('/src/game.ts')
  const { VoyageRecorder } = await server.ssrLoadModule('/src/replay.ts')
  const { stepEnemy } = await server.ssrLoadModule('/src/enemy-behavior.ts')
  const { emptyLog, readLog, recordPassage, sectorOpen, depthLimit, keeperOpen, KEEPERS, SECTORS } = await server.ssrLoadModule('/src/campaign.ts')
  const { readSave, persist, daily } = await server.ssrLoadModule('/src/data.ts')
  const { CX, CY } = await server.ssrLoadModule('/src/space.ts')
  const sound = { play() {}, setScene() {} }
  const profile = id => ({ talents: {}, effects: false, haptics: false, campaign: { ...emptyLog(), keeper: id } })
  const sail = (sector = 0, depth = 0, keeper = 0, seed = 384) =>
    new Game(profile(keeper), sound, { sector, depth }, seed)
  const dt = 1 / 60
  const near = (a,b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b)
  const hpAfterWave = g => { g.hp = 20; g.waveEnd(); return g.hp }
  function test(name, fn) { fn(); console.log('✓', name) }

  test('舊存檔保留錢包、外型、天賦、操控與每日紀錄；損壞的戰役欄位局部修復', () => {
    globalThis.window = { matchMedia: () => ({ matches: false }) }
    const old = { dust: 91, kills: 75, best: 24, runs: 7, talents: { armor: 3 }, skins: [0,2], skin: 2,
      dailyKey: '2026-11-21', dailyBest: 12, volume: 0.23, hand: 'left' }
    let stored = JSON.stringify(old)
    globalThis.localStorage = { getItem: () => stored, setItem: (_,v) => { stored = v } }
    const migrated = readSave()
    assert.equal(migrated.musicVolume, old.volume)
    assert.equal(migrated.effectsVolume, old.volume)
    for (const k of ['dust','kills','best','runs','skins','skin','dailyKey','dailyBest','volume','hand']) assert.deepEqual(migrated[k], old[k])
    assert.equal(migrated.talents.armor, 3)
    assert.equal(migrated.control, 'direct')
    assert.deepEqual(migrated.campaign, emptyLog())
    assert.ok(keeperOpen(migrated.campaign, migrated.kills, 1))
    assert.ok(persist(migrated))
    assert.deepEqual(readSave(), migrated)
    assert.deepEqual(readLog({ clears: [99, 2, null, 5], keeper: 3 }, 0), { clears: [10,2,-1,-1,-1], flags: [1,1,0,0,0], keeper: 0 })
    assert.deepEqual(readLog({ clears: [], keeper: 77 }, 2), emptyLog())
    const log = emptyLog()
    assert.equal(depthLimit(log), 0)
    for (let i = 0; i < SECTORS.length; i++) {
      assert.ok(sectorOpen(log, i) && !sectorOpen(log, i + 1))
      log.clears[i] = i
      assert.equal(depthLimit(log), i + 1)
    }
    log.clears[0] = 10
    assert.equal(depthLimit(log), 10)
    assert.ok(keeperOpen(log, 60, 3))
    assert.equal(depthLimit({ clears: [0,0,0,0,0], keeper: 0 }), 5)
  })

  test('各區首次升旗獨立，跨深潮重挑、重讀及損壞旗位不重發舊獎', () => {
    const log = readLog({clears:[4,0,0,-1,-1], flags:[3,99,1,7,7]}, 0)
    assert.deepEqual(log.flags, [3,1,1,0,0])
    const passage = {sector:0,depth:1}
    assert.deepEqual(recordPassage(log, passage, 2, false), [])
    assert.deepEqual(recordPassage(log, passage, 0, true).map(f=>f.dust), [18])
    assert.equal(log.clears[0], 4)
    assert.deepEqual(recordPassage(readLog(log,0), passage, 2, true), [])
    assert.deepEqual(recordPassage(log, {sector:1,depth:0}, 2, true).map(f=>f.dust), [12,18])
    assert.deepEqual(log.flags,[7,7,1,0,0])
  })

  test('四名守夜人的兩次護送皆可在首領前打造各自專武，額外精鍛保留兩張側牌', () => {
    for (const [i, keeper] of KEEPERS.entries()) {
      const g = sail(i, 0, i, 91)
      const e = g.signature
      assert.equal(e.base, keeper.weapon)
      for (let wave = 1; wave < 5; wave++) {
        if (wave === 1 || wave === 3) {
          const p = g.pilot
          for (let tick = 0; tick < 600 && p.stage !== 'home'; tick++) {
            if (p.stage === 'meet' || p.stage === 'guide') g.move(p.target.x,p.target.y)
            g.step(dt)
          }
          assert.equal(p.stage,'home')
          for (let j=0;j<40;j++) g.step(dt)
          assert.equal(g.wicks,1)
        } else assert.equal(g.pilot,undefined)
        g.waveEnd()
        if (g.wicks) {
          const sides = g.offers.slice(1)
          const id = g.signatureCard.id, level = g.lv(id)
          assert.ok(!g.forge('hull',0))
          assert.ok(g.forge(id,level))
          assert.ok(!g.forge(id,level))
          assert.deepEqual(g.offers.slice(1),sides)
        }
        assert.equal(new Set(g.offers.map(c=>c.id)).size,3)
        if (wave === 4) assert.equal(g.offers[0].id,e.id)
        assert.ok(g.choose(g.offers[0].id))
        assert.ok(!g.forge(e.base,g.lv(e.base)))
      }
      assert.equal(g.escorted,2)
      assert.equal(g.wicks,0)
      assert.equal(g.lv(e.id),1)
      assert.equal(g.picks,4)
      assert.ok(g.discoveries.has('evo/'+e.id))
    }
  })

  test('可暫存燈芯到下波再鍛，重複點按舊等級不扣芯，剩餘燈芯在返航折算', () => {
    const g = sail()
    g.wicks = 2
    g.waveEnd()
    assert.ok(g.choose(g.offers[1].id))
    g.waveEnd()
    const {id} = g.signatureCard, level = g.lv(id)
    const before = g.result().dust
    assert.ok(g.forge(id,level))
    assert.ok(!g.forge(id,level))
    assert.equal(g.wicks,1)
    assert.equal(g.result().dust,before-8)
    assert.ok(g.forge(id,level+1))
    assert.equal(g.result().dust,before-16)
  })

  test('錯過求援不傷塔，伴星不能代接，回放保留當時的領航進度', () => {
    const g = sail(2)
    const p = g.pilot
    const recorder = new VoyageRecorder()
    g.spawnTime = Infinity
    g.equip('core')
    g.move(2*CX-p.first.x, 2*CY-p.first.y)
    for (let i=0;i<15*60;i++) {
      g.step(dt)
      recorder.capture(g)
    }
    assert.ok(Math.hypot(g.cores[1].x-p.first.x,g.cores[1].y-p.first.y)<1)
    assert.equal(p.stage,'missed')
    assert.equal(g.hp,g.maxHp)
    assert.equal(g.wicks,0)
    const frames = recorder.finish(g).frames
    assert.ok(frames.some(f=>f.pilot?.stage==='meet'))
    assert.ok(frames.some(f=>f.pilot?.stage==='missed'))
    assert.ok(frames.every(f=>!f.pilot || f.pilot.hold===0))
    g.waveEnd()
    assert.equal(g.forge(g.signature.base,1),false)
    for (const mode of ['standard','daily','weekly','rush','zen']) {
      const other = new Game(profile(0),sound,mode,91)
      assert.equal(other.pilot,undefined)
      assert.equal(other.signature,undefined)
    }
  })

  test('雙音軌保留舊靜音與零音量，局部損壞各自轉讀', () => {
    for (const [fields, music, effects] of [
      [{volume:0},0,0], [{volume:.41,musicVolume:0},0,.41],
      [{volume:.32,musicVolume:'壞檔',effectsVolume:1.5},.32,1],
      [{musicVolume:.87,effectsVolume:-1},.87,0],
    ]) {
      let stored = JSON.stringify({...fields,muted:true,runs:8})
      globalThis.localStorage = {getItem:()=>stored,setItem:(_,v)=>{ stored=v }}
      const s = readSave()
      assert.equal(s.musicVolume, music)
      assert.equal(s.effectsVolume, effects)
      assert.equal(s.runs,8)
      assert.ok(s.muted && persist(s))
      assert.deepEqual(readSave(),s)
    }
  })

  test('四種起始武器與被動可在戰役及無盡生效，每日挑戰獨立', () => {
    for (const mode of ['standard', { sector: 0, depth: 0 }]) {
      const [guide, smith, net, arc] = KEEPERS.map((k,i) => {
        const g = new Game(profile(i), sound, mode, 32)
        assert.equal(g.lv(k.weapon), 1)
        return g
      })
      assert.equal(hpAfterWave(guide), 28)
      smith.tide = 100
      smith.hp = 45
      smith.burst()
      assert.equal(smith.hp, 55)
      assert.equal(net.drones.length, 1)
      net.step(dt)
      near(net.droneTime, 0.68 * 0.7)
      const core = arc.cores[0]
      arc.fire(core.x, core.y, 0, 0, 3, true)
      arc.shotStep(arc.bullets.items[0], dt)
      near(arc.tide, 6.5)
    }
    const g = new Game(profile(2), sound, 'daily', undefined, daily('2026-11-30'))
    assert.equal(g.keeper, undefined)
    assert.deepEqual(g.levels, {})
    assert.equal(g.weather, undefined)
  })

  test('潮象有兩秒預告，流星可攔截，引力改變位置，霧區縮短射程，風暴與逆潮改變攻防節奏', () => {
    const [meteor, well, fog, storm, tide] = SECTORS.map((s,i) => sail(i))
    for (const g of [meteor, well, fog, storm, tide]) {
      g.weather.step(g, 5.01)
      assert.equal(g.weather.stage, 'warning')
      assert.equal(g.bullets.items.length, 0)
      g.weather.step(g, 2)
      assert.equal(g.weather.stage, 'active')
    }
    meteor.weather.step(meteor, 1.1)
    meteor.weather.step(meteor, 1.1)
    assert.equal(meteor.bullets.items.filter(b => b.enemy).length, 3)
    const w = well.weather
    well.fire(w.x + 45, w.y, 0, 0, 5)
    well.shotStep(well.bullets.items[0], dt)
    assert.ok(well.bullets.items[0].x < w.x + 45)
    const core = fog.cores[0]
    const e = fog.spawn(0, -1, { x: core.x + 140, y: core.y })
    fog.salvo()
    assert.equal(fog.bullets.items.length, 0)
    e.x = core.x + 80
    fog.salvo()
    assert.ok(fog.bullets.items.length)
    const stormTarget = storm.spawn(0, -1, { x: storm.cores[0].x, y: storm.cores[0].y - 60 })
    stormTarget.speed = 0
    stormTarget.attack = 120
    storm.fireTime = 0
    storm.radius = storm.targetRadius = 110
    storm.step(dt)
    near(storm.fireTime, 0.74)
    storm.radius = storm.targetRadius = 70
    storm.fireTime = 0
    storm.step(dt)
    near(storm.fireTime, 0.37)
    const rival = tide.spawn(0, -1, { x: CX + 120, y: CY })
    stepEnemy(tide, rival, dt)
    near(CX + 120 - rival.x, rival.speed * 1.65 * dt)
    tide.weather.reset()
    assert.equal(tide.weather.stage, 'calm')
  })

  test('深潮一至十級逐級加入實戰規則並保留先前規則', () => {
    const runs = Array.from({ length: 11 }, (_,i) => sail(0,i))
    for (const [i,g] of runs.entries()) {
      const enemy = g.spawn(0,-1,{ x: CX + 60, y: CY })
      near(enemy.speed, (25 + 0.68) * (i >= 1 ? 1.12 : 1))
      assert.equal(g.total, i >= 3 ? 12 : 10)
      g.damage(enemy, enemy.hp)
      near(g.tide, 4.8 * (i >= 4 ? 0.8 : 1))
      near(g.comboTime, i >= 8 ? 1.8 : 2.8)
      g.fire(CX,CY,0,100,5,true)
      near(g.bullets.items[0].vx, i >= 5 ? 120 : 100)
      assert.equal(g.maxHp, i >= 6 ? 82 : 100)
      while (g.budget > 0) g.spawnGroup()
      assert.equal(g.enemies.items.filter(e => e.affix).length, i >= 7 ? 2 : 0)
      g.weather.step(g, 2.5)
      assert.equal(g.weather.stage, i >= 10 ? 'warning' : 'calm')
      assert.equal(hpAfterWave(g), i >= 2 ? 24 : 28)
      g.wave = 4
      g.startWave()
      near(g.boss.max, (95 + 5 * 18 + 0.96 * 25) * (i >= 9 ? 1.4 : 1))
    }
  })

  test('五區的實際來敵陣容、終點首領與勝敗邊界', () => {
    for (const [i,s] of SECTORS.entries()) {
      const g = sail(i)
      const seen = new Set()
      for (let wave = 1; wave <= 5; wave++) {
        if (wave > 1) g.startWave()
        while (g.budget > 0) g.spawnGroup()
        for (const e of g.enemies.items) if (e.boss < 0) seen.add(e.kind)
        if (wave < 5) g.enemies.clear()
      }
      assert.ok(s.kinds.every(k => seen.has(k)))
      assert.equal(g.boss.boss, s.boss)
      g.damage(g.boss, g.boss.hp)
      g.step(dt)
      assert.equal(g.phase, 'battle', '仍需清理護衛')
      assert.equal(g.finishingPassage,false)
      g.enemies.clear()
      assert.ok(g.finishingPassage, '終點清場後暫停返航仍以通關結算')
      g.fire(CX, CY, 0, 0, 150, true)
      g.shotStep(g.bullets.items.at(-1), dt)
      assert.ok(g.hp > 0, '最後碎裂演出期間的殘彈不能推翻已清場的結果')
      const lost = sail(i)
      lost.hurt(1000)
      assert.equal(lost.phase, 'over')
      assert.deepEqual(lost.save.campaign, emptyLog())
    }
  })

  test('兩組種子各完成五區，另以初始角色逐級打通深潮 0 到 10', () => {
    const routes = [392, 7511].flatMap(seed => SECTORS.map((_,sector) => ({ seed, sector, depth: 0, keeper: sector % 4 })))
    const log = emptyLog()
    for (let depth = 0; depth <= 10; depth++)
      routes.push({ seed: 821, sector: Math.min(4,depth), depth, keeper: 0 })
    for (const { seed, sector, depth, keeper } of routes) {
      if (seed === 821) assert.ok(sectorOpen(log, sector) && depthLimit(log) >= depth)
      const g = sail(sector, depth, keeper, seed)
      const upgrades = []
      for (let frame = 0; frame < 60 * 210 && g.phase !== 'victory' && g.phase !== 'over'; frame++) {
        if (g.phase === 'upgrade') {
          upgrades.push(g.wave)
          assert.ok(g.choose(g.offers[0].id))
        }
        const target = g.boss ?? g.enemies.items.reduce((closest,e) =>
          !closest || Math.hypot(e.x-CX,e.y-CY) < Math.hypot(closest.x-CX,closest.y-CY) ? e : closest, undefined)
        if (target) g.move(target.x,target.y)
        if (g.tide >= 100 && (g.boss || g.enemies.items.length >= 4)) g.burst()
        g.step(dt)
      }
      assert.equal(g.phase, 'victory', SECTORS[sector].name + ' seed ' + seed + ' depth ' + depth + ' wave ' + g.wave)
      assert.equal(g.wave, 5)
      assert.equal(g.bosses, 1)
      assert.deepEqual(upgrades, [1,2,3,4])
      assert.ok(g.result().lootDust > 0)
      if (seed === 821) log.clears[sector] = depth
    }
  })
} finally {
  await server.close()
}
