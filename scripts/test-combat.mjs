import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Load the same TypeScript modules as the phone client without starting a listener.
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
try {
  const { Game, OPENING_COST, OPENING_GUARD, OPENING_RUSH_SECONDS, OVERDRIVE_DURATION, OVERDRIVE_BLOCK_TIME, BURST_REFUND_CAP, SURGE_PRECISION,
    WATCH_LOG_LIMIT, COMBO_RELAY_TIME, RIPOSTE_WINDOW, OPENING_RIPOSTE_WINDOW, PURSUIT_TIDE, WATCH_WARD_COST } = await server.ssrLoadModule('/src/game.ts')
  const { RELAY_COST, RELAY_DURATION, RELAY_CAPACITY, RELAY_REFUND } = await server.ssrLoadModule('/src/relay.ts')
  const { VoyageRecorder } = await server.ssrLoadModule('/src/replay.ts')
  const { stepEnemy } = await server.ssrLoadModule('/src/enemy-behavior.ts')
  const { CARDS, daily, EVOLUTIONS } = await server.ssrLoadModule('/src/data.ts')
  const { Kind, SPECIES, ROTATION, bossAt, frontAt } = await server.ssrLoadModule('/src/encounters.ts')
  const { CX, CY } = await server.ssrLoadModule('/src/space.ts')
  const { flankIntercept, interceptTime, relayArrival, relayCovers, INTERCEPT_RADIUS, REPAIR_WARD_DURATION } = await server.ssrLoadModule('/src/interception.ts')
  const { draftPreview } = await server.ssrLoadModule('/src/draft-preview.ts')
  const { comparablePace, readTideBook, readWatchScore, recordWatch, shelveTide, tideCode, tideSeed, timedSplit, watchScore } = await server.ssrLoadModule('/src/watch-record.ts')
  const { splitRecap, watchComparison } = await server.ssrLoadModule('/src/watch-report.ts')
  const dt = 1 / 60
  const origin = { x: CX + 90, y: CY }
  const sound = { play() {}, setScene() {} }
  const run = (seed = 17) => new Game({ talents: {}, effects: false, haptics: false }, sound, 'standard', seed)
  const dummy = (g, x = origin.x, y = origin.y, kind = Kind.Skate) => {
    const e = g.spawn(kind, -1, { x, y })
    e.max = e.hp = 1000
    g.grid.rebuild(g.enemies.items)
    return e
  }
  function check(name, fn) {
    fn()
    console.log('✓', name)
  }

  check('增援預報不消耗亂數，截鋒須在外圈就位且每波只領一次', () => {
    const g = run()
    const control = run()
    for (const game of [g, control]) {
      game.spawnGroup()
      game.spawnTime = 1.2
    }
    const direction = g.pursuitBearing
    assert.notEqual(direction, undefined)
    g.angle = direction
    assert.equal(g.pursuitAligned, false)
    g.radius = 140
    assert.equal(g.pursuitAligned, true)
    const previous = g.enemies.items.length
    g.spawnGroup()
    control.spawnGroup()
    assert.deepEqual(g.enemies.items.map(e => [e.kind, e.x, e.y]), control.enemies.items.map(e => [e.kind, e.x, e.y]))
    assert.equal(g.pursuitTarget, g.enemies.items[previous])
    g.tide = 100
    g.damage(g.pursuitTarget, 9999, false, 'shot')
    assert.equal(g.tideReserve, PURSUIT_TIDE)
    assert.deepEqual(g.pursuitOutcome, { tide: PURSUIT_TIDE })
    assert.equal(g.pursuitBearing, undefined)
    assert.deepEqual(g.watchEntries()[0].pursuit, { tide: PURSUIT_TIDE })
    g.startWave()
    assert.equal(g.pursuitOutcome, undefined)
  })

  check('先鋒逾時及爆發清除沒有截鋒獎勵，可迎擊下一批', () => {
    for (const burst of [false, true]) {
      const g = run()
      g.spawnGroup()
      g.spawnTime = 0.8
      g.angle = g.pursuitBearing
      g.radius = 140
      g.spawnGroup()
      const lead = g.pursuitTarget
      assert.ok(lead)
      if (!burst) g.waveTime = 4.01
      g.damage(lead, 9999, false, burst ? 'burst' : 'shot')
      assert.equal(g.pursuitReward, undefined)
      assert.equal(g.pursuitOutcome, 'missed')
      assert.notEqual(g.pursuitBearing, undefined)
    }
  })

  check('預護只為將撞塔的彈開放，擋一發且不動用潮印或餘潮', () => {
    const g = run()
    g.tide = 50
    g.tideReserve = 7
    g.surgeSeal = true
    g.fire(CX + 100, CY + 30, Math.PI, 120, 10, true)
    assert.equal(g.castWatchWard(), false)
    const onCourse = g.fire(CX + 100, CY, Math.PI, 120, 10, true)
    g.shield = 1
    assert.equal(g.castWatchWard(), false)
    g.shield = 0
    assert.equal(g.watchWardThreat, onCourse)
    assert.equal(g.castWatchWard(), true)
    assert.equal(g.tide, 50 - WATCH_WARD_COST)
    assert.equal(g.tideReserve, 7)
    assert.equal(g.surgeSeal, true)
    assert.equal(g.repairs, 0)
    const hp = g.hp
    onCourse.x = CX + 18
    g.shotStep(onCourse, dt, 0, false)
    assert.equal(g.hp, hp)
    assert.equal(g.watchWard, 'blocked')
    assert.equal(g.wardBlocks, 0)
    assert.equal(g.castWatchWard(), false)
    const following = g.fire(CX + 18, CY, Math.PI, 120, 10, true)
    g.shotStep(following, dt, 0, false)
    assert.ok(g.hp < hp)
    g.startWave()
    assert.equal(g.watchWard, undefined)
  })

  check('迎回原來向時，先手炮優先選原側，副彈仍朝一般目標', () => {
    const g = run()
    const bearing = g.reinforcementAngle
    g.angle = g.targetAngle = bearing
    assert.equal(g.armVanguard(), true)
    Object.assign(g.cores[0], { x: CX + Math.cos(bearing) * 48, y: CY + Math.sin(bearing) * 48 })
    const forward = dummy(g, CX + Math.cos(bearing) * 170, CY + Math.sin(bearing) * 170)
    const nearer = dummy(g, CX - Math.cos(bearing) * 5, CY - Math.sin(bearing) * 5)
    g.levels.split = 1
    g.salvo()
    const [first, second] = g.bullets.items
    assert.equal(first.vanguard, true)
    assert.equal(first.lockId, forward.id)
    assert.equal(second.vanguard, false)
    assert.ok(second.vx * (nearer.x - second.x) + second.vy * (nearer.y - second.y) > 0)
  })

  check('靠近可見首領的同側才集火，主炮與折潮箭優先命中破綻', () => {
    const g = run()
    const boss = g.boss = g.spawn(Kind.Skate, 0, { x: CX + 190, y: CY })
    Object.assign(g.cores[0], { x: CX + 90, y: CY })
    const guard = dummy(g, CX + 95, CY + 15)
    g.angle = 0
    g.breachUntil = 3
    g.levels.prism = 1
    g.levels.split = 1
    g.riposteExpiries.push(4)
    assert.equal(g.breachTarget, boss)
    g.salvo()
    assert.deepEqual(g.bullets.items.map(p => p.lockId), [boss.id, boss.id, boss.id])
    assert.equal(g.bullets.items[0].weapon, 'shot')
    assert.equal(g.bullets.items[1].weapon, 'prism')
    assert.equal(g.bullets.items[2].weapon, 'riposte')
    g.angle = Math.PI / 2
    assert.equal(g.breachTarget, undefined)
    g.angle = 0
    boss.submerged = true
    assert.equal(g.breachTarget, undefined)
    boss.submerged = false
    boss.x += 100
    assert.equal(g.breachTarget, undefined)
    boss.x -= 100
    g.time = 3
    assert.equal(g.breachTarget, undefined)
    g.bullets.clear()
    g.salvo()
    assert.equal(g.bullets.items[0].lockId, guard.id)
  })

  check('先手炮只強化來潮一側的首發主炮，可與折潮箭同時放出', () => {
    const g = run()
    const bearing = g.reinforcementAngle
    g.targetAngle = bearing + Math.PI
    assert.equal(g.armVanguard(), false)
    g.targetAngle = bearing
    assert.equal(g.armVanguard(), true)
    assert.equal(g.armVanguard(), false)

    const core = g.cores[0]
    const flank = dummy(g, core.x + 5, core.y)
    flank.x = CX - Math.cos(bearing) * 90
    flank.y = CY - Math.sin(bearing) * 90
    core.x = flank.x
    core.y = flank.y
    g.grid.rebuild(g.enemies.items)
    g.salvo()
    assert.equal(g.vanguardStatus, 'ready')
    assert.equal(g.bullets.items[0].damage, g.baseShotDamage())

    flank.alive = false
    core.x = CX + Math.cos(bearing) * 90
    core.y = CY + Math.sin(bearing) * 90
    const target = dummy(g, CX + Math.cos(bearing) * 140, CY + Math.sin(bearing) * 140)
    g.bullets.clear()
    g.riposteExpiries.push(4)
    g.salvo()
    assert.equal(g.vanguardStatus, 'fired')
    assert.deepEqual(g.bullets.items.map(p => [p.weapon, p.lockId]), [['shot', target.id], ['riposte', target.id]])
    assert.equal(g.bullets.items[0].damage, g.baseShotDamage() * 2)
    g.salvo()
    assert.equal(g.bullets.items.at(-1).damage, g.baseShotDamage())
    g.waveEnd()
    assert.equal(g.watchEntries(false).at(-1).vanguard, 'fired')
    g.choose(g.offers[0].id)
    assert.equal(g.vanguardStatus, undefined)

    const expired = run()
    expired.targetAngle = expired.reinforcementAngle
    assert.equal(expired.armVanguard(), true)
    expired.waveTime = 5
    assert.equal(expired.vanguardStatus, 'expired')
  })

  check('餘彈收尾：只等待有危險的來彈、精準攔截入帳、敵彈照常扣耐久', () => {
    const g = run()
    g.budget = 0
    g.tideReserve = 16
    g.cores[0].x = CX
    g.cores[0].y = CY - 110
    g.fire(CX + 185, CY, Math.PI, 110, 9, true)
    g.fire(CX + 185, CY + 55, Math.PI, 150, 9, true)
    g.fire(CX + 185, CY, Math.PI, 35, 9, true)
    g.step(dt)
    assert.equal(g.afterwaveThreat.count, 1)
    const cleanTime = g.combatSeconds
    assert.equal(cleanTime, g.waveTime)
    assert(g.afterwaveThreat.time > 0 && g.afterwaveThreat.time < 1.8)
    assert.equal(g.phase, 'battle')
    g.targetAngle = 0
    g.targetRadius = 138
    for (let i = 0; i < 120 && g.phase === 'battle'; i++) g.step(dt)
    assert.equal(g.phase, 'upgrade')
    assert.deepEqual(g.watchEntries()[0].afterwave, {
      blocks: 1, reserve: 2, pilot: false, openingArrow: true, missedArrow: undefined,
    })
    const split = watchScore(g).splits[0]
    assert.equal(split.combatMs, Math.round(cleanTime * 1000))
    assert(split.ms > split.combatMs)
    assert.equal(timedSplit(split, undefined), split.combatMs)
    assert.deepEqual(comparablePace(split, { ...split, combatMs: 500 }), { delta: split.combatMs - 500, combat: true })
    assert.deepEqual(comparablePace(split, { ...split, combatMs: undefined }), { delta: 0, combat: false })
    assert.equal(comparablePace(split, { ...split, order: 'rapid' }), undefined)
    assert.deepEqual(readWatchScore(JSON.parse(JSON.stringify(watchScore(g)))), watchScore(g))
    assert.equal(g.tideReserve, 18)
    assert.equal(g.openingArrowReady, true)
    g.choose(g.offers[0].id)
    assert.equal(g.settlingWave, false)
    assert.equal(g.combatSeconds, undefined)
    assert.equal(g.openingArrowReady, false)
    assert.equal(g.riposteCount, 1)
    assert(Math.abs(g.riposteTime - OPENING_RIPOSTE_WINDOW) < 1e-9)
    g.time += OPENING_RIPOSTE_WINDOW + dt
    assert.equal(g.riposteCount, 0)
    g.waveEnd()
    g.choose(g.offers[0].id)
    assert.equal(g.riposteCount, 0)

    const covered = run()
    covered.budget = 0
    covered.shield = 1
    covered.targetAngle = -Math.PI / 2
    covered.targetRadius = 120
    covered.fire(CX + 185, CY, Math.PI, 110, 9, true)
    for (let i = 0; i < 120 && covered.phase === 'battle'; i++) covered.step(dt)
    assert.equal(covered.hullLoss, 0)
    assert.equal(covered.watchEntries()[0].afterwave.missedArrow, 'precision')

    const hit = run()
    hit.budget = 0
    hit.targetAngle = 0
    hit.targetRadius = 138
    hit.fire(CX + 185, CY, Math.PI, 110, 9, true)
    hit.fire(CX - 150, CY, 0, 135, 9, true)
    for (let i = 0; i < 120 && hit.phase === 'battle'; i++) hit.step(dt)
    assert.equal(hit.phase, 'upgrade')
    assert(hit.watchEntries()[0].damage.shot > 0)
    assert.equal(hit.watchEntries()[0].afterwave.blocks, 1)
    assert.equal(hit.watchEntries()[0].afterwave.reserve, 0)
    assert.equal(hit.watchEntries()[0].afterwave.missedArrow, 'damage')
    assert.equal(hit.openingArrowReady, false)

    const fixed = new Game(g.save, sound, 'daily', 17)
    fixed.budget = 0
    fixed.fire(CX - 150, CY, 0, 135, 9, true)
    fixed.step(dt)
    assert.equal(fixed.phase, 'upgrade')
  })

  check('清場引航可完成兩盞燈、忽略時會限時收尾', () => {
    const campaign = () => new Game(run().save, sound, { sector: 0, depth: 0 }, 17)
    const g = campaign()
    g.budget = 0
    g.step(dt)
    assert.equal(g.afterwavePilot, true)
    assert(g.pilot.remaining <= 3.2)
    for (const stage of ['waiting', 'meet', 'guide']) {
      const target = g.pilot.target
      g.targetAngle = Math.atan2(target.y - CY, target.x - CX)
      g.targetRadius = Math.hypot(target.y - CY, target.x - CX)
      for (let i = 0; i < 120 && g.pilot.stage === stage; i++) g.step(dt)
    }
    assert.equal(g.escorted, 1)
    assert.equal(g.phase, 'upgrade')
    assert.equal(g.watchEntries()[0].pilot, 'home')
    assert(g.watchEntries()[0].seconds > g.watchEntries()[0].combatSeconds)
    assert.equal(g.watchEntries()[0].afterwave.pilot, true)

    const idle = campaign()
    idle.budget = 0
    for (let i = 0; i < 220 && idle.phase === 'battle'; i++) idle.step(dt)
    assert.equal(idle.phase, 'upgrade')
    assert.equal(idle.watchEntries()[0].pilot, 'missed')
    assert(idle.waveTime < 3.3)
  })

  check('緊急回護門檻、每波一次、餘潮保留及塔損來源', () => {
    const g = run()
    g.shield = 1
    g.hurt(10, 'shot', origin)
    assert.deepEqual(g.hullDamage, {})
    assert.equal(g.hullHit, undefined)
    g.hurt(5, 'fuse', origin)
    assert.equal(g.hullHit.angle, 0)
    assert.equal(g.hullDamage.fuse, g.hullLoss)
    g.hp = 26
    g.tide = 79.5
    assert.equal(g.repairTideCost, 100)
    g.hp = 25
    assert.equal(g.repairTideCost, 80)
    assert.equal(g.repairTide(), false)
    g.tide = 86
    assert(g.repairTide())
    assert.deepEqual([g.hp, g.tide, g.emergencyRepairUsed], [47, 6, true])
    assert(g.repairWardTime > 0)
    g.hp = 25
    g.tide = 95
    assert.equal(g.repairTide(), false)
    g.tide = 100
    g.tideReserve = 12
    assert(g.repairTide())
    assert.equal(g.tide, 12)
    g.waveEnd()
    const [entry] = g.watchEntries()
    assert.equal(entry.damage.fuse, entry.loss)
    assert.equal(entry.emergencyRepair, true)
    assert(g.choose(g.offers[0].id))
    assert.equal(g.emergencyRepairUsed, false)
    assert.deepEqual(g.hullDamage, {})
    assert.equal(g.hullHit, undefined)
    const dailyRun = new Game({ talents: {} }, sound, 'daily')
    dailyRun.hp = 10
    dailyRun.tide = 90
    assert.equal(dailyRun.repairTide(), false)
  })

  check('保留補給只在裝配另一張後生效，換補保護卡片且不可連續保留', () => {
    const g = run(), reference = run()
    g.waveEnd()
    reference.waveEnd()
    const [held, installed] = g.reservableUpgrades
    assert(g.reserveUpgrade(held.id))
    assert(!g.reserveUpgrade('invalid'))
    assert(g.choose(installed.id))
    assert(reference.choose(installed.id))
    g.waveEnd()
    reference.waveEnd()
    assert.deepEqual(g.offers.slice(0, 3), reference.offers)
    assert(g.offers.includes(held) && g.isCarriedUpgrade(held))
    assert.equal(g.offers.filter(card => card === held).length, 1)
    assert(!g.reserveUpgrade(held.id))
    for (const family of ['beam', 'field', 'hull'])
      assert(!g.supplyPlan(family).some(item => item.outgoing === held))
    const heldNow = g.reservableUpgrades[0]
    assert(g.reserveUpgrade(heldNow.id) && g.choose(heldNow.id))
    g.waveEnd()
    assert(!g.offers.some(card => g.isCarriedUpgrade(card)))
  })

  check('磁吸鎖定後可立刻換線，拾取只回復實際缺損，波間修復單獨記錄', () => {
    const g = run()
    g.hp = g.maxHp - 2
    Object.assign(g.cores[0], origin)
    g.drop({ x: origin.x + 36, y: origin.y }, 'repair', 7)
    g.lootStep(dt)
    assert.equal(g.drops.items[0].core, g.cores[0])
    g.cores[0].x = CX - 130
    for (let i = 0; i < 30; i++) g.lootStep(dt)
    assert.equal(g.drops.items.length, 0)
    assert.equal(g.hp, g.maxHp)
    assert.equal(g.pickupText, '修復 ＋2')
    g.hp -= 3
    g.waveEnd()
    assert.equal(g.waveRecovered, Math.min(3, g.waveRecovery()))
  })

  check('留燈固定位置與容量，光核優先攔截，留燈成果獨立記入戰報', () => {
    const g = run()
    g.cores[0].x = CX + 140
    g.cores[0].y = CY
    g.tide = RELAY_COST - 1
    g.tideReserve = 8
    assert.equal(g.placeRelay(), false)
    g.tide++
    assert.equal(g.placeRelay(), true)
    assert.equal(g.tide, 0)
    assert.equal(g.tideReserve, 8)
    const fireAtLight = () => {
      g.fire(CX + 140, CY, Math.PI, 60, 6, true)
      const shot = g.bullets.items.at(-1)
      g.shotStep(shot, dt)
      assert.equal(shot.alive, false)
    }
    fireAtLight()
    assert.equal(g.precisionBlocks, 1)
    const charge = g.tide
    const recorder = new VoyageRecorder()
    recorder.capture(g)
    g.cores[0].x = CX - 100
    g.oath = { id: 'intercept', end: g.wave + 1, progress: 0 }
    for (let i = 1; i < RELAY_CAPACITY; i++) fireAtLight()
    assert.equal(g.tide, charge)
    const arrowsBeforeFull = g.riposteCount
    g.tide = 98
    fireAtLight()
    assert.equal(g.relay, undefined)
    assert.equal(g.relayCatches, RELAY_CAPACITY)
    assert.equal(g.oathProgress, 1)
    assert.equal(g.tide, 100)
    assert.equal(g.tideReserve, 18)
    assert.equal(g.relayRefund, RELAY_REFUND)
    assert.equal(g.riposteCount, arrowsBeforeFull + 1)
    g.fire(CX + 140, CY, Math.PI, 60, 6, true)
    g.shotStep(g.bullets.items.at(-1), dt)
    assert.equal(g.relayCatches, RELAY_CAPACITY)
    g.time += dt
    const snapshot = recorder.finish(g).frames[0]
    assert.deepEqual(snapshot.relay, { x: CX + 140, y: CY, capacity: RELAY_CAPACITY, remaining: RELAY_DURATION })
    g.tide = 100
    assert.equal(g.placeRelay(), false)
    g.waveEnd()
    assert.equal(g.watchEntries().at(-1).relayCatches, RELAY_CAPACITY)
    assert.equal(g.watchEntries().at(-1).relayRefund, RELAY_REFUND)
    assert.equal(g.watchEntries().at(-1).relayArrow, true)
    g.choose(g.offers[0].id)
    assert.equal(g.placeRelay(), true)
    g.spawnTime = 100
    for (let i = 0; i <= Math.ceil(RELAY_DURATION / dt); i++) g.step(dt)
    assert.equal(g.relay, undefined)
    assert.equal(g.canPlaceRelay, false)
    for (const mode of ['daily', 'weekly', 'rush', 'zen']) {
      const fixed = new Game(g.save, sound, mode, 17)
      fixed.tide = 100
      assert.equal(fixed.placeRelay(), false)
    }
  })

  check('雙線合防要求先由燈接塔彈，再在時限內換線精準攔，每波一次', () => {
    const prepare = mode => {
      const g = new Game(run().save, sound, mode, 17)
      g.tide = 100
      g.cores[0].x = CX + 135
      g.cores[0].y = CY
      g.placeRelay()
      g.cores[0].x = CX - 135
      return g
    }
    const lampShot = (g, y = CY) => {
      g.fire(CX + 150, y, Math.PI, 120, 4, true)
      g.shotStep(g.bullets.items.at(-1), dt)
    }
    const west = { x: CX - 135, y: CY, vx: 120, vy: 0 }
    const g = prepare('standard')
    lampShot(g, CY + 25)
    assert.equal(g.relayLinkTime, 0)
    lampShot(g)
    assert.equal(g.relayLinkTime, 4)
    assert.equal(g.canLinkRelay(west, 4), false)
    g.intercept({ ...west, x: CX - 110 })
    g.intercept({ ...west, x: CX + 135, vx: -120 })
    assert.equal(g.overdriveTime, 0)
    g.time = 1
    g.intercept(west)
    assert.equal(g.overdriveTime, OVERDRIVE_DURATION)
    assert.equal(g.overdrives, 1)
    assert.equal(g.relayLinkTime, 0)
    lampShot(g)
    g.intercept(west)
    assert.equal(g.overdrives, 1)
    g.waveEnd()
    assert.equal(g.watchEntries().at(-1).relayLink, true)
    g.choose(g.offers[0].id)
    assert.equal(g.relayLink, false)
    const expired = prepare('standard')
    lampShot(expired)
    expired.time = 4
    expired.intercept(west)
    assert.equal(expired.overdrives, 0)
    const sprint = prepare('sprint')
    lampShot(sprint)
    sprint.intercept(west)
    assert.equal(sprint.overdrives, 0)
  })

  check('留燈預報遵守容量，部分回潮在熄燈與清場都只結算一次', () => {
    for (const end of ['expiry', 'clear', 'sprint']) {
      const g = end === 'sprint' ? new Game(run().save, sound, 'sprint', 17) : run()
      const core = g.cores[0]
      Object.assign(core, { x: CX + 140, y: CY })
      g.tide = 100
      assert.equal(g.relayPlacementForecast, end === 'sprint' ? undefined : 0)
      for (let i = 0; i < 4; i++) g.fire(CX + 140 + 21 * i, CY + 23, Math.PI, 100, 4, true)
      g.fire(CX - 200, CY, 0, 150, 4, true)
      assert.equal(g.relayPlacementForecast, end === 'sprint' ? undefined : RELAY_CAPACITY)
      assert.equal(g.useRelay(), true)
      assert.equal(g.relayPlacementForecast, undefined)
      g.shotStep(g.bullets.items[0], dt, 13 ** 2)
      assert.equal(g.relayCatches, 1)
      assert.equal(g.riposteCount, 0)
      assert.equal(g.relayRefund, 0)
      g.bullets.clear()
      g.tide = 99
      g.spawnTime = 100
      if (end !== 'clear') {
        g.relay.remaining = dt / 2
        g.step(dt)
      }
      if (end !== 'sprint') g.waveEnd()
      assert.equal(g.relay, undefined)
      assert.equal(g.relayRefund, end === 'sprint' ? 0 : 3)
      assert.equal(g.tideReserve, end === 'sprint' ? 0 : 2)
      assert.equal(g.riposteCount, 0)
      if (end !== 'sprint') assert.equal(g.watchEntries().at(-1).relayRefund, 3)
    }
  })

  check('留燈只能移一次，移動續亮但保留攔彈容量與蓄潮', () => {
    const g = run()
    const core = g.cores[0]
    core.x = CX + 115
    core.y = CY
    g.tide = 65
    assert.ok(g.useRelay())
    assert.equal(g.useRelay(), false)
    g.relay.capacity = 2
    g.relay.remaining = 2.4
    const recorder = new VoyageRecorder()
    recorder.capture(g)
    core.x = CX - 90
    assert.ok(g.canShiftRelay)
    assert.ok(g.useRelay())
    assert.deepEqual(g.relay, { x: core.x, y: core.y, capacity: 2, remaining: 3.9 })
    assert.equal(g.tide, 35)
    g.time += 0.25
    assert.deepEqual(recorder.finish(g).frames.map(frame => frame.relay.x), [CX + 115, CX - 90])
    core.x = CX + 115
    assert.equal(g.useRelay(), false)
    g.waveEnd()
    assert.equal(g.useRelay(), false)
    g.choose(g.offers[0].id)
    assert.equal(g.relayShifted, false)
    assert.ok(g.useRelay())
    core.x -= 95
    assert.ok(g.useRelay())
    assert.equal(g.relay.remaining, RELAY_DURATION)
  })

  check('增援預警指向第一隻敵人，重複讀取不改變種子或刷怪結果', () => {
    for (const seed of [1, 17, 2099]) {
      for (const mode of ['standard', { sector: 0, depth: 0 }]) {
        const observed = new Game(run().save, sound, mode, seed)
        const control = new Game(run().save, sound, mode, seed)
        for (let wave = 1; wave <= 12; wave++) {
          for (const game of [observed, control]) {
            game.enemies.clear()
            if (wave > 1) game.startWave()
          }
          while (observed.budget) {
            observed.spawnTime = 2
            assert.equal(observed.reinforcementAngle, undefined)
            observed.spawnTime = 0.8
            const angle = observed.reinforcementAngle
            assert.equal(typeof angle, 'number')
            assert.equal(observed.reinforcementAngle, angle)
            const index = observed.enemies.items.length
            const directed = observed.incomingAngle !== undefined
            observed.spawnGroup()
            control.spawnGroup()
            const first = observed.enemies.items[index]
            const actual = Math.atan2(first.y - CY, first.x - CX)
            assert.ok(Math.cos(actual - angle) >= Math.cos(directed ? 0.156 : 0.000001))
            assert.deepEqual(observed.enemies.items, control.enemies.items)
          }
        }
      }
    }
  })

  check('掃尾準星尊重可見性，最多三隻，共用有上限的連擊寬限', () => {
    const g = run()
    g.budget = 0
    g.fireTime = 100
    const core = g.cores[0]
    const near = dummy(g, CX - 155, CY + 165)
    const far = dummy(g, CX - 175, CY + 190)
    for (const enemy of [near, far]) { enemy.speed = 0; enemy.attack = 120 }
    const killed = dummy(g)
    g.damage(killed, 1000)
    assert.equal(g.sweepTarget(), near)
    near.hidden = true
    assert.equal(g.sweepTarget(), far)
    near.hidden = false
    g.stop = 0
    const startingTime = g.comboTime
    g.step(dt)
    assert.equal(g.carryingCombo, true)
    assert.equal(g.comboTime, startingTime)
    core.x = near.x
    core.y = near.y
    g.step(dt)
    assert.equal(g.carryingCombo, false)
    assert.ok(g.comboTime < startingTime)
    for (let i = 0; i < Math.ceil(COMBO_RELAY_TIME / dt) + 1; i++) {
      core.x = CX + 140
      core.y = CY
      g.step(dt)
    }
    assert.equal(g.carryingCombo, false)
    assert.ok(g.comboTime < startingTime)
    dummy(g)
    dummy(g)
    assert.equal(g.sweepTarget(), undefined)
  })

  check('接力只補足增援空檔，每次擊破最多 1.25 秒，固定挑戰沿用原節奏', () => {
    const g = run()
    g.spawnTime = 10
    g.damage(dummy(g), 1000)
    g.stop = 0
    const startingTime = g.comboTime
    for (let i = 0; i < 60; i++) g.step(dt)
    assert.equal(g.carryingCombo, true)
    assert.equal(g.comboTime, startingTime)
    for (let i = 0; i < 60; i++) g.step(dt)
    assert.equal(g.carryingCombo, false)
    assert.ok(Math.abs(g.comboTime - (startingTime - 2 + COMBO_RELAY_TIME)) < 1e-8)
    const active = dummy(g, CX, CY + 200)
    active.hidden = true
    g.comboRelay = COMBO_RELAY_TIME
    const liveTime = g.comboTime
    g.step(dt)
    assert.equal(g.carryingCombo, false)
    assert.equal(g.comboTime, liveTime - dt)
    const fixed = new Game(g.save, sound, 'daily', 17)
    fixed.spawnTime = 10
    fixed.damage(dummy(fixed), 1000)
    fixed.stop = 0
    fixed.step(dt)
    assert.equal(fixed.comboTime, fixed.comboWindow - dt)
  })

  check('雙波誓約可切換與取消，只在清完第二波後發放獎勵', () => {
    const { guard, intercept, overdrive } = {
      guard: g => { g.hullLoss = 0 },
      intercept: g => { g.blocks += 2 },
      overdrive: g => { g.overdrives++ },
    }
    for (const [id, progress] of Object.entries({ guard, intercept, overdrive })) {
      const g = run()
      assert.equal(g.toggleOath(id), false)
      g.waveEnd()
      assert.equal(g.toggleOath(id), true)
      assert.equal(g.toggleOath(id), true)
      assert.equal(g.queuedOath, undefined)
      g.toggleOath(id)
      assert.ok(g.choose(g.offers[0].id))
      progress(g)
      g.waveEnd()
      assert.equal(g.oathDust, 0)
      assert.equal(g.toggleOath(id), false)
      assert.ok(g.choose(g.offers[0].id))
      progress(g)
      const before = g.result().dust
      assert.equal(g.watchEntries().at(-1).cleared, false)
      assert.equal(g.oathDust, 0)
      g.waveEnd()
      assert.equal(g.oathDust, 10)
      assert.equal(g.vouchers, 2)
      assert.equal(g.result().dust - before, 14)
      const snapshots = g.watchEntries().slice(-2).map(e => e.oath.progress)
      assert.deepEqual(snapshots, id === 'intercept' ? [2, 3] : [1, 2])
      assert.ok(g.choose(g.offers[0].id))
      assert.equal(g.oath, undefined)
      g.waveEnd()
      assert.equal(g.oathDust, 10)
    }
    const missed = run()
    missed.waveEnd()
    missed.toggleOath('guard')
    missed.choose(missed.offers[0].id)
    missed.hullLoss = 1
    missed.waveEnd()
    missed.choose(missed.offers[0].id)
    missed.waveEnd()
    assert.equal(missed.oathDust, 0)
    assert.equal(missed.vouchers, 1)
    const daily = new Game({ talents: {} }, sound, 'daily')
    daily.waveEnd()
    assert.equal(daily.toggleOath('guard'), false)
  })

  check('接戰獎金支援無損與精準攔截，兩者達成都只發一次', () => {
    for (const [order, base, bonus] of [['rapid', 8, 4], ['crossfire', 14, 8]]) {
      for (const [loss, precision, extra] of [
        [0, 0, bonus], [0, SURGE_PRECISION[order], bonus],
        [7, SURGE_PRECISION[order], bonus], [7, SURGE_PRECISION[order] - 1, 0],
      ]) {
        const g = run()
        g.waveEnd()
        g.choose(g.offers[0].id)
        g.waveEnd()
        assert.equal(g.toggleSurge(order), true)
        const installed = g.offers[0]
        g.choose(installed.id)
        g.hullLoss = loss
        for (let i = 0; i < precision; i++)
          g.intercept({ x: CX + INTERCEPT_RADIUS, y: CY, vx: -120, vy: 0 })
        assert.equal(g.result().surgeDust, undefined)
        assert.equal(g.watchEntries().at(-1).cleared, false)
        g.waveEnd()
        const entry = g.watchEntries().at(-1)
        assert.equal(g.result().surgeDust, base + extra)
        assert.deepEqual([entry.cleared, entry.precision, entry.loss, entry.card, entry.dust],
          [true, precision, loss, installed.name, base + extra])
        g.choose(g.offers[0].id)
        assert.equal(g.watchEntries().at(-1).precision, 0)
        assert.equal(g.watchEntries().at(-2).dust, base + extra)
      }
    }
  })

  check('長航程戰報保留最近十二波且未完成波次只列一次', () => {
    const g = run()
    for (let i = 0; i < WATCH_LOG_LIMIT + 3; i++) {
      g.waveEnd()
      g.choose(g.offers[0].id)
    }
    const entries = g.watchEntries()
    assert.equal(entries.length, WATCH_LOG_LIMIT)
    assert.equal(entries[0].wave, g.wave - WATCH_LOG_LIMIT + 1)
    assert.equal(entries.filter(e => !e.cleared).length, 1)
    assert.equal(entries.at(-1).wave, g.wave)
    assert.equal(watchScore(g).splits.length, WATCH_LOG_LIMIT)
  })

  check('同潮最佳依清場、擊破、精準攔截排序，空航與舊檔安全', () => {
    assert.equal(readWatchScore(undefined), undefined)
    assert.equal(readWatchScore({ seed: -1, waves: 2, kills: 10, precision: 0 }), undefined)
    const game = run()
    assert.equal(recordWatch(undefined, watchScore(game)), undefined)
    game.waveEnd()
    const score = watchScore(game)
    assert.deepEqual(readWatchScore(JSON.parse(JSON.stringify(score))), score)
    const old = { ...score, splits: [{ wave: 1, loss: 0, precision: 0, order: undefined }] }
    assert.deepEqual(readWatchScore(old), old)
    assert.equal(timedSplit(old.splits[0], undefined), undefined)
    assert.equal(timedSplit(score.splits[0], 'rapid'), undefined)
    assert.equal(timedSplit(score.splits[0], undefined), 0)
    assert.match(splitRecap(game, { ...score, splits: [{ ...score.splits[0], ms: 1250 }] }), /快 1\.3 秒/)
    const next = { wave: 2, loss: 4, precision: 1, order: 'rapid' }
    const best = { ...score, waves: 2, splits: [...score.splits, next] }
    assert.deepEqual(readWatchScore({ ...best, splits: [...best.splits, next, null, { ...next, wave: 3 }] }), best)
    assert.equal(recordWatch(best, score), best)
    assert.equal(recordWatch(best, { ...score, seed: 18 }).seed, 18)
    assert.equal(recordWatch(best, { ...best, kills: best.kills + 1 }).kills, best.kills + 1)
    assert.equal(recordWatch(best, { ...best, precision: best.precision + 1 }).precision, best.precision + 1)
    assert.match(splitRecap(game, best), /下波基準.*急潮/)
    game.choose(game.offers[0].id)
    game.waveEnd()
    assert.match(splitRecap(game, best), /接戰不同 · 急潮 → 一般/)
    const current = watchScore(game)
    const baseline = { ...best, splits: [{ ...current.splits[0], ms: 1250 }, { ...next, ms: 9000 }] }
    assert.match(watchComparison(current, baseline, false), /1／1 波更快.*累計 快 1.3 秒/)
    assert.doesNotMatch(watchComparison(current, old, false), /watch-pace-summary/)
  })

  check('來潮簿接續舊檔、淘汰未釘選航次，並以同指令的完整清敵時間判定同分', () => {
    const baseline = { seed: 0, waves: 1, kills: 8, precision: 3,
      splits: [{ wave: 1, loss: 0, precision: 3, combatMs: 9000, ms: 11000, order: undefined }] }
    let book = readTideBook([null, baseline], baseline)
    assert.deepEqual(book, [baseline])
    for (let seed = 1; seed <= 8; seed++) book = shelveTide(book, { ...baseline, seed }, 0)
    assert.deepEqual(book.map(tide => tide.seed), [8, 7, 6, 5, 4, 0])
    const quick = { ...baseline, splits: [{ ...baseline.splits[0], combatMs: 8700 }] }
    assert.equal(shelveTide(book, quick, 0)[0], quick)
    assert.equal(recordWatch(quick, baseline), quick)
    assert.equal(recordWatch(baseline, { ...quick, splits: [{ ...quick.splits[0], order: 'rapid' }] }), baseline)
    assert.equal(recordWatch(baseline, { ...quick, splits: [{ ...quick.splits[0], combatMs: undefined }] }), baseline)
    assert.equal(shelveTide(book, { ...baseline, waves: 0 }, 0), book)
    assert.match(watchComparison(quick, baseline, true), /data-pace="ahead"/)
    for (const seed of [0, 1234, 0xffffffff]) assert.equal(tideSeed(tideCode(seed).toLowerCase()), seed)
    assert.equal(tideSeed('TW-0000-000G'), undefined)
  })

  check('開場戰術只在選卡時扣潮汐，潮幕先吸收塔損並在換波消失', () => {
    const g = run()
    g.tide = OPENING_COST - 1
    assert.equal(g.toggleOpening('guard'), false)
    g.waveEnd()
    assert.equal(g.toggleOpening('guard'), false)
    g.tide = 100
    assert.equal(g.toggleOpening('rush'), true)
    assert.equal(g.toggleOpening('guard'), true)
    assert.equal(g.toggleOpening('guard'), true)
    assert.equal(g.queuedOpening, undefined)
    assert.equal(g.toggleOpening('guard'), true)
    assert.equal(g.tide, 100)
    assert.equal(g.choose('invalid'), false)
    assert.equal(g.tide, 100)
    assert.equal(g.choose(g.offers[0].id), true)
    assert.equal(g.tide, 100 - OPENING_COST)
    assert.equal(g.openingGuard, OPENING_GUARD)
    g.shield = 1
    g.hurt(10)
    assert.equal(g.openingGuard, OPENING_GUARD)
    const before = g.hp
    g.hurt(10)
    assert.equal(g.hp, before)
    assert.equal(g.hullLoss, 0)
    g.hurt(40)
    assert.equal(g.openingAbsorbed, OPENING_GUARD)
    assert.ok(g.hullLoss > 0)
    g.startWave()
    assert.equal(g.opening, undefined)
    assert.equal(g.openingGuard, 0)
  })

  check('突擊增加有目標的射擊輪次並於十二秒到期，固定挑戰無法部署', () => {
    const simulate = (rush) => {
      const g = run()
      g.waveEnd()
      g.tide = 70
      if (rush) assert.equal(g.toggleOpening('rush'), true)
      g.choose(g.offers[0].id)
      g.spawnTime = Infinity
      const e = dummy(g)
      e.max = e.hp = 100000
      for (let step = 0; step < 180; step++) g.step(dt)
      if (rush) {
        assert.ok(g.openingVolleys > 0)
        g.waveTime = OPENING_RUSH_SECONDS
        assert.equal(g.openingTime, 0)
        const count = g.openingVolleys
        g.step(dt)
        assert.equal(g.openingVolleys, count)
      }
      return g.volley
    }
    assert.ok(simulate(true) > simulate(false))
    const fixed = new Game({ talents: {}, effects: false, haptics: false }, sound, 'daily', 17)
    fixed.waveEnd()
    fixed.tide = 100
    assert.equal(fixed.toggleOpening('rush'), false)
  })

  check('八連擊觸發超頻、下一個門檻刷新、換波失效與固定挑戰隔離', () => {
    const g = run()
    const kill = (game) => {
      const e = dummy(game)
      game.damage(e, e.hp, false, 'shot')
      game.enemies.sweep()
    }
    for (let i = 0; i < 7; i++) kill(g)
    assert.equal(g.overdriveTime, 0)
    const incoming = { x: CX + INTERCEPT_RADIUS, y: CY, vx: -120, vy: 0 }
    g.comboTime = 0.1
    g.intercept({ ...incoming, x: incoming.x - 1 })
    assert.equal(g.comboTime, 0.1)
    g.intercept(incoming)
    assert.ok(Math.abs(g.comboTime - 0.8) < 1e-9)
    g.comboTime = g.comboWindow
    g.intercept(incoming)
    assert.equal(g.comboTime, g.comboWindow)
    kill(g)
    assert.equal(g.overdriveTime, OVERDRIVE_DURATION)
    assert.equal(g.result().overdrives, 1)
    g.intercept(incoming)
    assert.equal(g.overdriveTime, OVERDRIVE_DURATION)
    g.time++
    g.intercept({ ...incoming, x: incoming.x - 1 })
    assert.equal(g.overdriveTime, OVERDRIVE_DURATION - 1)
    g.intercept(incoming)
    assert.equal(g.overdriveTime, OVERDRIVE_DURATION - 1 + OVERDRIVE_BLOCK_TIME)
    for (let i = 0; i < 8; i++) kill(g)
    assert.equal(g.overdriveTime, OVERDRIVE_DURATION)
    assert.equal(g.waveOverdrives, 2)
    g.time += OVERDRIVE_DURATION
    assert.equal(g.overdriveTime, 0)
    g.startWave()
    assert.equal(g.waveOverdrives, 0)
    assert.equal(g.result().overdrives, 2)
    const fixed = new Game({ talents: {}, effects: false, haptics: false }, sound, 'daily', 17)
    for (let i = 0; i < 8; i++) kill(fixed)
    assert.equal(fixed.overdriveTime, 0)

    const boosted = run(), normal = run()
    for (let i = 0; i < 8; i++) kill(boosted)
    for (const game of [boosted, normal]) {
      game.stop = 0
      game.fireTime = game.shotInterval()
      game.spawnTime = 100
      dummy(game).speed = 0
      for (let frames = 0; frames < 165; frames++) game.step(dt)
    }
    assert.ok(boosted.volley > normal.volley)
    assert.equal(boosted.shotInterval(), normal.shotInterval())
  })

  check('陣形警示共用下一批出生方位，只標定向入場', () => {
    const g = run()
    while (!frontAt(g.wave)) g.startWave()
    assert.equal(typeof g.incomingAngle, 'number')
    g.spawnTime = 1
    assert.equal(g.incomingAngle, undefined)
    g.spawnTime = 0.2
    const bearing = g.incomingAngle
    g.spawnGroup()
    const first = g.enemies.items.find(e => e.boss < 0)
    const angle = Math.atan2(first.y - CY, first.x - CX)
    assert.ok(Math.cos(angle - bearing) >= Math.cos(0.156))
    g.spawned = 6
    assert.equal(g.incomingAngle, undefined)
    const campaign = new Game({ talents: {}, effects: false, haptics: false }, sound, { sector: 0, depth: 0 }, 17)
    assert.equal(campaign.incomingAngle, undefined)
    const { bearing: opening } = campaign.nextThreat
    campaign.startWave()
    assert.equal(Math.round(campaign.incomingAngle * 4 / Math.PI) % 8, opening)
    campaign.spawned = 3
    assert.equal(campaign.incomingAngle, undefined)
  })

  check('外圈精準攔截、餘潮上限、跨波保留與兩種施放', () => {
    const g = run()
    const incoming = { x: CX + INTERCEPT_RADIUS, y: CY, vx: -120, vy: 0 }
    g.intercept({ ...incoming, x: incoming.x - 1 })
    g.intercept({ ...incoming, y: CY + 24 })
    assert.equal(g.precisionBlocks, 0)
    g.intercept(incoming)
    assert.equal(g.tide, 19.5)
    assert.equal(g.wavePrecisionBlocks, 1)

    g.tide = 97.5
    g.intercept(incoming)
    assert.equal(g.tide, 100)
    assert.equal(g.tideReserve, 2)
    for (let i = 0; i < 8; i++) g.intercept(incoming)
    assert.equal(g.tideReserve, 18)
    g.startWave()
    assert.equal(g.wavePrecisionBlocks, 0)
    assert.equal(g.tideReserve, 18)
    assert.equal(g.burst(), false)
    assert.equal(g.tide, 100)
    dummy(g)
    assert.equal(g.burst(), true)
    assert.equal(g.tide, 18 + 4.8)
    assert.equal(g.tideReserve, 0)

    g.tide = 100
    g.intercept(incoming)
    assert.equal(g.repairTide(), false)
    g.hp -= 24
    assert.equal(g.repairTide(), true)
    assert.equal(g.tide, 4.5)
    assert.equal(g.tideReserve, 0)
    assert.equal(g.result().precisionBlocks, 11)
    const daily = new Game({ talents: {}, effects: false, haptics: false }, sound, 'daily', 17)
    daily.intercept(incoming)
    assert.equal(daily.result().precisionBlocks, undefined)
  })

  check('空轉保持就緒，首次入射程立即開火，固定挑戰沿用原有節拍', () => {
    for (const mode of ['standard', 'daily']) {
      const g = new Game({ talents: {}, effects: false, haptics: false }, sound, mode, 17)
      g.spawnTime = 120
      g.fireTime = 0
      const e = dummy(g, CX - 185, CY + 110)
      e.speed = 0
      e.attack = 120
      g.step(dt)
      assert.equal(g.volley, mode === 'standard' ? 0 : 1)
      e.x = g.cores[0].x + 50
      e.y = g.cores[0].y
      g.step(dt)
      assert.equal(g.bullets.items.length, mode === 'standard' ? 1 : 0)
      if (mode === 'standard') {
        g.step(dt)
        assert.equal(g.volley, 1)
        assert.ok(g.fireTime > 0)
      }
    }
  })

  check('爆發擊破回流封頂，清彈無回流，固定挑戰不變', () => {
    const g = run()
    g.tide = 100
    g.fire(CX + 160, CY, Math.PI, 80, 3, true)
    assert.ok(g.burst())
    assert.equal(g.tide, 0)
    for (const game of [g, new Game({ talents: {}, effects: false, haptics: false }, sound, 'daily', 17)]) {
      for (let i = 0; i < 6; i++) dummy(game, CX + 90, CY + i * 10)
      game.tide = 100
      assert.ok(game.burst())
      assert.equal(game.tide, game === g ? BURST_REFUND_CAP : 0)
    }
  })

  check('精準攔截可裝填折潮箭，由主炮鎖敵消耗，命中獨立入帳', () => {
    const g = run()
    const incoming = { x: CX + INTERCEPT_RADIUS, y: CY, vx: -120, vy: 0 }
    const arrows = () => g.bullets.items.filter(p => p.alive && p.weapon === 'riposte')
    g.intercept({ ...incoming, x: incoming.x - 1 })
    assert.equal(g.riposteTime, 0)
    g.intercept(incoming)
    g.salvo()
    assert.equal(g.riposteTime, RIPOSTE_WINDOW)
    const target = dummy(g)
    g.time += 1
    g.intercept(incoming)
    assert.equal(g.riposteTime, RIPOSTE_WINDOW)
    assert.equal(g.riposteCount, 2)
    g.salvo(false, true)
    assert.equal(g.riposteTime, RIPOSTE_WINDOW)
    assert.equal(arrows().length, 0)
    g.levels.pierce = g.levels.return = 1
    g.salvo()
    assert.equal(g.riposteCount, 1)
    assert.equal(arrows().length, 1)
    g.salvo()
    assert.equal(g.riposteTime, 0)
    assert.equal(arrows().length, 2)
    const [arrow] = arrows()
    assert.equal(arrow.lockId, target.id)
    assert.equal(arrow.pierce, 0)
    assert.equal(arrow.canReturn, false)
    const shotKinds = new VoyageRecorder().finish(g).frames[0].shots.filter((_, i) => i % 5 === 0)
    assert.equal(shotKinds.filter(kind => kind === 2).length, 2)
    g.onHit(target, arrow)
    assert.equal(g.result().weapons.riposte.damage, .85 * g.baseShotDamage())
    assert.equal(g.watchEntries().at(-1).riposteHits, 1)
    g.intercept(incoming)
    g.time += 1
    g.intercept(incoming)
    assert.equal(g.firstRiposteTime, RIPOSTE_WINDOW - 1)
    g.time += RIPOSTE_WINDOW - 1
    assert.equal(g.riposteCount, 1)
    assert.equal(g.firstRiposteTime, 1)
    g.salvo()
    assert.equal(arrows().length, 3)
    g.salvo()
    assert.equal(arrows().length, 3)
    g.intercept(incoming)
    g.startWave()
    assert.equal(g.riposteTime, 0)
    assert.equal(g.riposteHits, 0)
    const dailyRun = new Game({ talents: {} }, sound, 'daily', 17)
    dailyRun.intercept(incoming)
    assert.equal(dailyRun.riposteTime, 0)
  })

  check('回護護環只擋一發命中塔身的敵彈，會到期且保留原有護盾', () => {
    const g = run()
    const prepare = (game) => {
      game.hp = 50
      game.tide = 100
      assert.ok(game.repairTide())
    }
    const hit = (game) => {
      const round = game.fire(CX, CY, 0, 0, 8, true)
      game.shotStep(round, dt)
      assert.equal(round.alive, false)
    }
    g.shield = 1
    prepare(g)
    assert.equal(g.repairWardTime, REPAIR_WARD_DURATION)
    assert.equal(new VoyageRecorder().finish(g).frames[0].ward, REPAIR_WARD_DURATION)
    hit(g)
    assert.equal(g.repairWardTime, 0)
    assert.equal(g.shield, 1)
    assert.equal(g.wardBlocks, 1)
    assert.equal(g.watchEntries().at(-1).wardBlocks, 1)
    hit(g)
    assert.equal(g.shield, 0)
    prepare(g)
    g.time += REPAIR_WARD_DURATION
    hit(g)
    assert.ok(g.hp < 72)
    prepare(g)
    g.startWave()
    assert.equal(g.repairWardTime, 0)
    assert.equal(g.wardBlocks, 0)
    const dailyRun = new Game({ talents: {} }, sound, 'daily', 17)
    prepare(dailyRun)
    assert.equal(dailyRun.repairWardTime, 0)
  })

  check('滿潮保護仍接受清敵彈、可修復或隱蔽敵人，固定挑戰沿用原規則', () => {
    const g = run()
    g.tide = 100
    g.fire(CX + 80, CY, Math.PI, 80, 4, true)
    assert.equal(g.burst(), true)
    assert.equal(g.bullets.items.some(p => p.alive && p.enemy), false)
    g.tide = 100
    const hidden = dummy(g)
    hidden.hidden = true
    assert.ok(g.burst())
    assert.equal(hidden.alive, false)
    g.tide = 100
    g.levels.nova = 1
    g.hp -= 3
    assert.equal(g.burstHeal, 3)
    assert.ok(g.burst())
    assert.equal(g.hp, g.maxHp)
    const daily = new Game({ talents: {}, effects: false, haptics: false }, sound, 'daily', 17)
    daily.tide = 100
    assert.ok(daily.burst())
  })

  check('補給與無損獎勵可存餘潮，開場戰術合併扣款且以餘潮優先', () => {
    const g = run()
    g.tide = 96
    const crate = g.drops.take()
    Object.assign(crate, { kind: 'chest', value: 4, x: CX, y: CY })
    g.collect(crate)
    assert.deepEqual([g.tide, g.tideReserve], [100, 3])
    assert.match(g.pickupText, /餘潮 ＋3%/)
    g.cleanStreak = 1
    g.waveEnd()
    assert.deepEqual([g.waveCleanTide, g.waveCleanReserve, g.tideReserve], [0, 9, 12])
    g.tide = 8
    assert.ok(g.toggleOpening('guard'))
    assert.deepEqual([g.tide, g.tideReserve], [8, 12])
    assert.ok(g.choose(g.offers[0].id))
    assert.deepEqual([g.tide, g.tideReserve, g.opening], [0, 0, 'guard'])
    assert.equal(g.waveCleanReserve, 0)
  })

  check('反潮沿第三發的反向扇面傷敵，首領有上限，固定挑戰只有蓄潮', () => {
    for (const mode of ['standard', 'daily']) {
      const g = new Game({ talents: {}, effects: false, haptics: false }, sound, mode, 17)
      const p = { x: CX + 95, y: CY, vx: -110, vy: 0 }
      const front = g.spawn(Kind.Skate, -1, { x: p.x + 45, y: p.y + 10 })
      const rear = g.spawn(Kind.Skate, -1, { x: p.x - 35, y: p.y })
      const side = g.spawn(Kind.Skate, -1, { x: p.x + 10, y: p.y + 40 })
      const hidden = g.spawn(Kind.Veil, -1, { x: p.x + 30, y: p.y })
      const boss = g.boss = g.spawn(Kind.Skate, 0, { x: p.x + 55, y: p.y })
      for (const e of [front, rear, side, hidden, boss]) e.hp = e.max = 100
      hidden.hidden = true
      g.intercept(p)
      g.intercept(p)
      assert.equal(front.hp, 100)
      g.intercept(p)
      assert.deepEqual([rear.hp, side.hp, hidden.hp, g.interceptChains], [100, 100, 100, 1])
      assert.equal(front.hp, mode === 'standard' ? 78 : 100)
      assert.equal(boss.hp, mode === 'standard' ? 96 : 100)
      assert.equal(g.result().weapons.counter?.damage, mode === 'standard' ? 26 : undefined)
      assert.equal(g.bossBreach, mode === 'standard' ? 3 : 0)
      g.damage(boss, 8, false, 'shot')
      assert.equal(boss.hp, mode === 'standard' ? 86 : 92)
      g.damage(boss, 10, false, 'burst', 'burst')
      assert.equal(boss.hp, mode === 'standard' ? 76 : 82)
      if (mode === 'standard') {
        for (let i = 0; i < 3; i++) g.intercept(p)
        assert.equal(boss.hp, 72)
        g.time += 3
        assert.equal(g.bossBreach, 0)
        g.damage(boss, 8, false, 'contact')
        assert.equal(boss.hp, 64)
      }
    }
  })

  check('最後殘敵標記只在增援結束和敵人可見時出現，補給預覽反映當前配置', () => {
    const g = run()
    const target = dummy(g)
    assert.equal(g.lastStraggler, undefined)
    g.budget = 0
    assert.equal(g.lastStraggler, target)
    target.submerged = true
    assert.equal(g.canMarkStraggler(target), false)
    target.submerged = false
    assert.equal(g.canMarkStraggler(target), true)
    const second = dummy(g)
    assert.equal(g.lastStraggler, undefined)
    second.alive = false
    g.talents.refit = 2
    g.levels.split = 2
    g.levels.power = 1
    const card = id => CARDS.find(c => c.id === id)
    assert.match(draftPreview(g, card('power')), /10\.0 → 12\.2/)
    assert.match(draftPreview(g, card('hull')), /100 → 134/)
  })

  check('無損蓄潮依清場入帳、護盾算無損、修復不恢復連守', () => {
    const clear = g => {
      g.budget = 0
      g.enemies.clear()
      for (let frame = 0; frame < 12 && g.phase === 'battle'; frame++) g.step(dt)
      assert.equal(g.phase, 'upgrade')
    }
    const next = g => assert.ok(g.choose(g.offers[0].id))
    const g = run()
    g.tide = 50
    clear(g)
    assert.deepEqual([g.cleanStreak, g.tide], [1, 50])
    next(g)
    g.shield = 1
    g.hurt(20)
    clear(g)
    assert.deepEqual([g.cleanStreak, g.tide, g.result().cleanTide], [2, 68, 18])
    next(g)
    g.hurt(20)
    g.tide = 100
    assert.ok(g.repairTide())
    clear(g)
    assert.deepEqual([g.cleanStreak, g.bestClean, g.waveCleanTide], [0, 2, 0])
    next(g)
    clear(g)
    next(g)
    g.tide = 95
    clear(g)
    assert.deepEqual([g.cleanStreak, g.tide, g.waveCleanTide, g.result().cleanTide], [2, 100, 5, 23])
    const dailyGame = new Game({ talents: {}, effects: false }, sound, 'daily', 17)
    dailyGame.tide = 50
    clear(dailyGame)
    next(dailyGame)
    clear(dailyGame)
    assert.deepEqual([dailyGame.cleanStreak, dailyGame.tide, dailyGame.result().cleanTide], [2, 50, undefined])
  })

  check('金箭頭預測向塔敵彈的外軌交點，略過擦邊、離塔和先消失的彈道', () => {
    const p = { x: CX + 220, y: CY + 12, vx: -100, vy: 0, life: 2 }
    const t = interceptTime(p)
    assert.ok(t > 0)
    assert.ok(Math.abs(Math.hypot(p.x + p.vx * t - CX, p.y - CY) - INTERCEPT_RADIUS) < 0.001)
    assert.equal(interceptTime({ ...p, y: CY + 24 }), Infinity)
    assert.equal(interceptTime({ ...p, vx: 100 }), Infinity)
    assert.equal(interceptTime({ ...p, vx: 0 }), Infinity)
    assert.equal(interceptTime({ ...p, life: 0.5 }), Infinity)
    assert.equal(interceptTime({ ...p, vx: -30 }), Infinity)
    const primary = { ...p, y: CY, alive: true, enemy: true }
    const sameSide = { ...primary, x: primary.x + 4 }
    const west = { ...primary, x: CX - 232, vx: 100 }
    const north = { ...primary, x: CX, y: CY - 246, vx: 0, vy: 100 }
    const x = CX + INTERCEPT_RADIUS
    const first = interceptTime(primary)
    assert.deepEqual(flankIntercept([north, sameSide, primary, west], x, CY, first),
      { x: CX - INTERCEPT_RADIUS, y: CY, round: west, time: interceptTime(west) })
    assert.deepEqual(flankIntercept([primary, { ...west, alive: false }, north], x, CY, first),
      { x: CX, y: CY - INTERCEPT_RADIUS, round: north, time: interceptTime(north) })
    assert.equal(flankIntercept([sameSide, { ...west, enemy: false }], x, CY, first), undefined)
  })

  check('換線只吃精準外攔，在時限內蓄潮或存餘潮，換波清空', () => {
    const g = run()
    const east = { x: CX + 132, y: CY, vx: -120, vy: 0 }
    const west = { x: CX - 132, y: CY, vx: 120, vy: 0 }
    g.intercept(east)
    assert.ok(g.isLaneSwitch(west))
    assert.ok(g.isLaneSwitch({ vx: -60, vy: -Math.sqrt(3) * 60 }))
    assert.ok(!g.isLaneSwitch(east))
    g.intercept({ ...west, x: CX - 80 })
    assert.equal(g.laneSwitches, 0)
    assert.ok(g.isLaneSwitch(west))
    g.tide = 100
    g.intercept(west)
    assert.equal(g.tideReserve, 18)
    assert.equal(g.laneSwitches, 1)
    assert.equal(g.switchTide, 1.5)
    assert.equal(g.watchEntry(false).laneSwitches, 1)
    g.time += 4
    assert.ok(!g.isLaneSwitch(east))
    g.intercept(east)
    assert.equal(g.laneSwitches, 1)
    g.intercept(west)
    assert.equal(g.laneSwitches, 2)
    g.startWave()
    assert.equal(g.laneSwitchTime, 0)
    assert.equal(g.laneSwitches, 0)
    const sprint = new Game({ talents: {} }, sound, 'sprint', 17)
    sprint.intercept(east)
    sprint.intercept(west)
    assert.equal(sprint.laneSwitches, 0)
  })

  check('留燈路徑預報考慮側移、彈壽、塔身與緩速期間的燈時', () => {
    const round = { x: CX + 200, y: CY, vx: -100, vy: 0, alive: true, enemy: true, life: 2 }
    const lamp = { x: CX + 110, y: CY, remaining: .7 }
    assert.equal(relayArrival(round, lamp, 40, 0), .5)
    const grazing = { ...round, x: CX + 140, y: CY + 25 }
    const inOrder = [round, grazing]
    assert.equal(relayCovers(round, inOrder, { ...lamp, capacity: 1 }, 40, 0), false)
    assert.equal(relayCovers(round, inOrder, { ...lamp, capacity: 2 }, 40, 0), true)
    const tied = { ...round }
    assert.equal(relayCovers(round, [round, tied], { ...lamp, capacity: 1 }, 40, 0), true)
    assert.equal(relayCovers(round, [tied, round], { ...lamp, capacity: 1 }, 40, 0), false)
    assert.equal(relayArrival({ ...round, y: CY + 35 }, { ...lamp, y: CY + 35 }, 40, 0), .5)
    assert.equal(relayArrival(round, lamp, 40, .2), .604)
    assert.equal(relayArrival(round, lamp, 40, 2), Infinity)
    assert.equal(relayArrival(round, { ...lamp, y: CY + 41 }, 40, 0), Infinity)
    assert.equal(relayArrival({ ...round, life: .49 }, lamp, 40, 0), Infinity)
    assert.equal(relayArrival(round, { x: CX - 50, y: CY, remaining: 4 }, 40, 0), Infinity)
  })

  check('只有戰役和無盡的第三發精準反潮會清除扇面內的撞塔來彈', () => {
    for (const [mode, radius, swept] of [['standard', 135, true], ['standard', 110, false], ['sprint', 135, false], ['daily', 135, false]]) {
      const g = new Game({ talents: {}, effects: false, haptics: false }, sound, mode, 17)
      const trigger = { x: CX + radius, y: CY, vx: -100, vy: 0 }
      const sameLane = g.fire(CX + 190, CY + 10, Math.PI, 100, 4, true)
      const miss = g.fire(CX + 190, CY + 25, Math.PI, 100, 4, true)
      const opposite = g.fire(CX - 190, CY, 0, 100, 4, true)
      const friendly = g.fire(CX + 190, CY, Math.PI, 100, 4, false)
      const behind = g.fire(CX + 90, CY, Math.PI, 100, 4, true)
      g.intercept(trigger)
      g.intercept(trigger)
      assert.equal(sameLane.alive, true)
      g.intercept(trigger)
      assert.deepEqual([sameLane.alive, miss.alive, opposite.alive, friendly.alive, behind.alive],
        [!swept, true, true, true, true])
      assert.equal(g.watchEntries().at(-1).counterSwept, swept ? 1 : undefined)
      assert.equal(g.surgeSeal, swept)
      assert.equal(g.blocks, 3)
      assert.equal(g.precisionBlocks, mode !== 'daily' && radius >= 124 ? 3 : 0)
    }
  })

  check('潮印只能存一枚，可跨波，用於爆發或回護後消耗一次', () => {
    const g = run()
    const charge = () => {
      g.fire(CX + 190, CY, Math.PI, 100, 4, true)
      const trigger = { x: CX + 135, y: CY, vx: -100, vy: 0 }
      for (let i = 0; i < 3; i++) g.intercept(trigger)
    }
    charge()
    charge()
    g.phase = 'upgrade'
    assert.equal(g.burst(), false)
    assert.equal(g.repairTide(), false)
    g.offers = [CARDS.find(card => card.id === 'shield')]
    assert.equal(g.choose(g.offers[0].id), true)
    assert.equal(g.surgeSeal, true)
    const boss = g.boss = g.spawn(Kind.Skate, 0, { x: CX - 180, y: CY })
    boss.hp = boss.max = 1000
    g.tide = 100
    assert.equal(g.burst(), true)
    assert.equal(boss.hp, 680)
    assert.equal(g.tide, 12)
    assert.equal(g.surgeSeal, false)
    assert.equal(g.watchEntries().at(-1).sealBursts, 1)
    charge()
    g.hp = 20
    g.tide = 85
    const near = g.fire(CX + 120, CY, Math.PI, 100, 4, true)
    const far = g.fire(CX + 145, CY, Math.PI, 100, 4, true)
    assert.equal(g.repairTide(), true)
    assert.equal(g.hp, 48)
    assert.equal(near.alive, false)
    assert.equal(far.alive, true)
    assert.equal(g.surgeSeal, false)
    assert.equal(g.watchEntries().at(-1).sealRepairs, 1)
  })

  check('折潮箭命中可續首領破綻，回放保留反潮與剩餘窗口', () => {
    const g = run()
    const boss = g.boss = g.spawn(Kind.Skate, 0, { x: CX + 180, y: CY })
    boss.hp = boss.max = 500
    const arrow = { x: boss.x, y: boss.y, weapon: 'riposte', damage: 10 }
    g.onHit(boss, arrow)
    assert.equal(g.bossBreach, 0)
    for (let i = 0; i < 3; i++) g.intercept({ x: CX + 130, y: CY, vx: -120, vy: 0 })
    const recorder = new VoyageRecorder()
    recorder.capture(g)
    g.onHit(boss, arrow)
    assert.equal(g.bossBreach, 3)
    g.time += 1
    g.onHit(boss, arrow)
    assert.ok(Math.abs(g.bossBreach - 2.45) < 1e-9)
    const [first, last] = recorder.finish(g).frames
    assert.equal(first.breach, 3)
    assert.equal(first.counter.x, CX + 130)
    assert.equal(last.counter, undefined)
    assert.equal(last.breach, g.bossBreach)
    assert.equal(g.burstBossDamage(boss), 170)
    const unrelated = { ...boss }
    assert.equal(g.burstBossDamage(unrelated), 130)
    const hp = boss.hp
    g.tide = 100
    assert.equal(g.burst(), true)
    assert.equal(hp - boss.hp, 170)
    assert.equal(g.breachBursts, 1)
    assert.equal(g.bossBreaches, 1)
    assert.ok(g.bossBreach > 0)
    g.time += 3
    assert.equal(g.burstBossDamage(boss), 130)
    g.onHit(boss, arrow)
    assert.equal(g.bossBreach, 0)
  })

  check('關鍵交鋒保留出手前後並與環形取樣分離，破潮爆發優先', () => {
    const g = run()
    const boss = g.boss = g.spawn(Kind.Skate, 0, { x: CX + 180, y: CY })
    boss.hp = boss.max = 1000
    const recorder = new VoyageRecorder()
    function recordUntil(end) {
      for (let tick = Math.round(g.time * 60) + 1; tick <= end * 60; tick++) {
        g.time = tick / 60
        recorder.capture(g)
      }
    }
    recorder.capture(g)
    recordUntil(8)
    for (let i = 0; i < 3; i++) g.intercept({ x: CX + 130, y: CY, vx: -120, vy: 0 })
    recorder.capture(g)
    recordUntil(9)
    g.tide = 100
    assert.equal(g.burst(), true)
    recorder.capture(g)
    recordUntil(13)
    g.damage(boss, boss.hp + 1)
    recorder.capture(g)
    boss.x = CX - 180
    recordUntil(32)
    const clip = recorder.finish(g)
    assert.equal(clip.start, 22)
    assert.deepEqual(clip.highlight.moment, { kind: 'burst', time: 9, opening: 8, wave: 1 })
    assert.equal(clip.highlight.start, 3)
    assert.equal(clip.highlight.end, 12)
    const action = clip.highlight.frames.find(frame => frame.time === 9)
    assert.ok(action.burst > 0)
    assert.ok(action.actors.includes(CX + 180))
    assert.equal(g.watchEntries().at(-1).breaches, 1)
    assert.equal(g.watchEntries().at(-1).breachBursts, 1)
  })

  check('滿潮後普通攔截與三連攔續存餘潮，固定挑戰不受影響', () => {
    for (const mode of ['standard', 'daily']) {
      const g = new Game({ talents: {} }, sound, mode, 17)
      const round = { x: CX + 90, y: CY, vx: -100, vy: 0 }
      g.tide = 99
      g.intercept(round)
      assert.equal(g.tide, 100)
      assert.equal(g.tideReserve, mode === 'standard' ? .5 : 0)
      g.intercept(round)
      g.intercept(round)
      assert.equal(g.tideReserve, mode === 'standard' ? 15.5 : 0)
      g.intercept(round)
      g.intercept(round)
      assert.equal(g.tideReserve, mode === 'standard' ? 18 : 0)
    }
  })

  check('光核每三攔補潮，逾時或換波歸零，回護只修塔並清近處敵彈', () => {
    const g = run()
    g.spawnTime = 100
    const fire = (x, y, enemy = true) => {
      g.fire(x, y, 0, 0, 4, enemy)
      return g.bullets.items.at(-1)
    }
    const block = () => {
      const { x, y } = g.cores[0]
      const p = fire(x, y)
      g.shotStep(p, dt)
      assert.equal(p.alive, false)
    }
    block()
    for (let i = 0; i < 241; i++) g.step(dt)
    assert.equal(g.interceptCount, 0)
    g.tide = 0
    block()
    block()
    assert.equal(g.tide, 3)
    block()
    assert.equal(g.tide, 16.5)
    assert.equal(g.interceptChains, 1)
    assert.equal(g.interceptCount, 0)
    block()
    g.startWave()
    assert.equal(g.interceptCount, 0)
    g.tide = 100
    assert.equal(g.repairTide(), false)
    g.hp = 70
    g.hullLoss = 30
    const near = fire(CX + 90, CY)
    const far = fire(CX + 100, CY)
    const ally = fire(CX + 60, CY, false)
    assert.ok(g.repairTide())
    assert.deepEqual([near.alive, far.alive, ally.alive], [false, true, true])
    assert.deepEqual([g.tide, g.hp, g.hullLoss, g.blocks, g.bursts, g.repairs], [0, 92, 30, 5, 0, 1])
    assert.equal(g.repairTide(), false)
    g.tide = 100
    assert.ok(g.repairTide())
    assert.equal(g.hp, 100)
    g.tide = 100
    g.hp = 50
    g.phase = 'upgrade'
    assert.equal(g.repairTide(), false)
  })

  check('畫格吃緊會降階，持續有餘裕才回升，手動低粒子維持上限', () => {
    const g = run()
    const q = g.quality
    const sample = (frames, interval, work, actors) => {
      for (let i = 0; i < frames; i++) q.observe(interval, work, actors)
    }
    sample(120, 16.7, 5, 834)
    assert.equal(q.tier, 1)
    sample(90, 33.3, 17, 60)
    assert.equal(q.tier, 0)
    sample(240, 16.7, 3, 60)
    assert.equal(q.tier, 0)
    sample(500, 16.7, 3, 60)
    assert.equal(q.tier, 2)
    assert.equal(g.effectTier, 0)
    g.emit(CX, CY, 1000, '#fff')
    assert.equal(g.sparks.items.length, 80)
  })

  check('破盾保護限時；爆炸連殺依擊破順序計一次再生', () => {
    const g = run()
    g.equip('shield')
    g.hurt(8)
    g.hurt(8)
    assert.equal(g.hp, g.maxHp)
    for (let i = 0; i < 12; i++) g.step(dt)
    g.hurt(8)
    assert.ok(g.hp < g.maxHp)
    g.kills = 4
    g.hp = 30
    g.equip('mend')
    const fuse = g.spawn(Kind.Fuse, -1, origin)
    fuse.windup = 1
    const mote = g.spawn(Kind.Mote, -1, origin)
    mote.hp = 1
    g.damage(fuse, fuse.hp)
    assert.equal(g.kills, 6)
    assert.equal(g.hp, 33)
  })

  check('八種暗潮能分裂、揭形、破盾、引爆、狙擊、治療、潛行與解隊', () => {
    const g = run()
    const brood = g.spawn(Kind.Brood, -1, origin)
    g.damage(brood, brood.hp)
    assert.equal(g.enemies.items.filter(e => e.alive && e.kind === Kind.Mote).length, 2)
    const veil = dummy(g, CX + 94, CY, Kind.Veil)
    veil.age = 2.4
    stepEnemy(g, veil, dt)
    assert.ok(veil.hidden)
    g.damage(veil, 2, false, 'contact')
    assert.ok(!veil.hidden && veil.revealed > 0)
    const ward = g.spawn(Kind.Ward, -1, origin)
    const barrier = ward.barrier
    g.damage(ward, barrier + 1, false, 'shot')
    assert.equal(ward.hp, ward.max - 1)
    ward.attack = 0
    stepEnemy(g, ward, dt)
    assert.ok(ward.barrier > 0)
    const fuse = dummy(g, CX + 56, CY, Kind.Fuse)
    stepEnemy(g, fuse, dt)
    const hull = g.hp
    g.damage(fuse, fuse.hp)
    assert.ok(veil.hp < 998 && g.hp === hull)
    const liveFuse = dummy(g, CX + 56, CY, Kind.Fuse)
    for (let f = 0; f < 100 && liveFuse.alive; f++) stepEnemy(g, liveFuse, dt)
    assert.ok(g.hp < hull && !liveFuse.alive)
    const sniper = dummy(g, CX, CY - 140, Kind.Lance)
    sniper.attack = 0
    for (let f = 0; f < 80; f++) stepEnemy(g, sniper, dt)
    assert.equal(sniper.y, CY - 140)
    assert.ok(g.bullets.items.some(p => p.enemy && p.vy > 190))
    const nurse = dummy(g, CX, CY - 119, Kind.Nurse)
    sniper.hp = 400
    nurse.attack = 0
    stepEnemy(g, nurse, dt)
    assert.ok(sniper.hp > 400 && g.bolts.items.length)
    const borer = dummy(g, CX, CY - 130, Kind.Borer)
    borer.age = 2
    stepEnemy(g, borer, dt)
    g.damage(borer, 20)
    assert.ok(borer.submerged && borer.hp === borer.max)
    borer.age = 3.3
    stepEnemy(g, borer, dt)
    assert.ok(!borer.submerged)
    g.wave = 10
    g.startWave()
    g.spawnGroup()
    const wing = g.enemies.items.find(e => e.leaderId)
    assert.ok(wing)
    const lead = g.enemies.items.find(e => e.id === wing.leaderId)
    g.damage(lead, lead.hp)
    stepEnemy(g, wing, dt)
    assert.ok(!wing.leaderId && wing.revealed > 0)
  })

  check('菁英詞綴、寶箱拾取與清場回收不會重複發獎', () => {
    const patrol = run()
    for (let wave = 1; wave <= 20; wave++) {
      if (wave > 1) patrol.startWave()
      while (patrol.budget > 0) patrol.spawnGroup()
      const swift = patrol.enemies.items.find(e => e.affix === 'swift')
      if (swift) {
        const base = SPECIES[swift.kind].speed + wave * 0.68
        assert.ok(Math.abs(swift.speed - base * 1.4) < 1e-8)
        break
      }
      assert.ok(wave < 20, '固定巡航種子應出現迅捷菁英')
      patrol.enemies.clear()
    }
    const g = run()
    const plated = dummy(g)
    plated.affix = 'plated'
    g.damage(plated, 10, false, 'shot')
    assert.equal(plated.hp, 994)
    plated.affix = 'mirror'
    g.damage(plated, 10, false, 'shot')
    g.damage(plated, 10, false, 'shot')
    assert.equal(g.bullets.items.filter(p => p.enemy).length, 1)
    plated.affix = 'leech'
    plated.traitTime = 0
    plated.x = CX + 70
    const hp = plated.hp
    stepEnemy(g, plated, dt)
    assert.ok(plated.hp > hp && g.hp < g.maxHp)
    g.damage(plated, plated.hp)
    assert.equal(g.elites, 1)
    const chest = g.drops.items.find(d => d.kind === 'chest')
    const value = chest.value
    Object.assign(chest, g.cores[0])
    g.lootStep(dt)
    assert.equal(g.lootDust, value)
    g.drop(origin, 'chest', 16)
    g.waveEnd()
    assert.equal(g.lootDust, value + 16)
    const expectedDust = Math.floor(g.kills * 0.7 + 4) + value + 16
    assert.equal(g.result().dust, expectedDust)
    g.waveEnd()
    assert.equal(g.lootDust, value + 16)
    assert.equal(g.result().dust, expectedDust)
  })

  check('金卡僅在配方齊全後出現，可延後選取，同一進化只裝配一次', () => {
    for (const recipe of EVOLUTIONS) {
      const g = run()
      g.levels[recipe.base] = 4
      g.levels[recipe.partner] = 1
      g.waveEnd()
      assert.ok(!g.offers.some(c => c.id === recipe.id))
      assert.ok(g.choose(recipe.base))
      g.levels[recipe.partner] = 0
      g.waveEnd()
      assert.ok(!g.offers.some(c => c.id === recipe.id))
      assert.ok(g.choose(recipe.partner))
      g.waveEnd()
      assert.equal(g.offers[0].id, recipe.id)
      assert.ok(g.choose(g.offers[1].id))
      g.waveEnd()
      assert.equal(new Set(g.offers.map(c => c.id)).size, 3)
      assert.ok(g.choose(recipe.id))
      assert.ok(!g.choose(recipe.id))
      g.waveEnd()
      assert.ok(!g.offers.some(c => c.id === recipe.id))
    }
  })

  check('八種進化各自改變戰鬥行為', () => {
    const g = run()
    const a = dummy(g),
      b = dummy(g, CX + 68, CY + 18),
      c = dummy(g, CX + 85, CY + 26)
    Object.assign(g.levels, { split: 5, seek: 1, prism: 1 })
    g.salvo()
    assert.equal(new Set(g.bullets.items.map(p => p.lockId)).size, 3)
    Object.assign(g.levels, { return: 1, pierce: 5 })
    g.fire(CX + 60, CY, 0, 100, 10)
    const needle = g.bullets.items.at(-1)
    needle.hits.push(a.id)
    needle.life = 1.1
    g.shotStep(needle, dt)
    assert.ok(needle.returning && needle.vx < 0 && !needle.hits.includes(a.id))
    Object.assign(g.levels, { blast: 5, quake: 1, push: 1, arc: 5, well: 1, storm: 1 })
    const impact = { x: a.x, y: a.y }
    g.onHit(a, needle)
    assert.ok(g.bolts.items.some(l => l.tx === b.x || l.tx === c.x))
    assert.ok(g.bolts.items.filter(l => l.x === impact.x && l.y === impact.y).length >= 2)
    assert.equal(g.pulses.items[0].kind, 'quake')
    const prior = b.hp
    g.pulseStep(0.4)
    assert.ok(b.hp < prior)
    g.drones.push({ x: CX + 45, y: CY })
    g.levels.hive = 1
    g.bullets.clear()
    g.salvo(true)
    assert.equal(g.bullets.items.length, 2)
    assert.notEqual(g.bullets.items[0].y, g.bullets.items[1].y)
    Object.assign(g.levels, { blade: 5, razor: 1, wake: 5, undertow: 1 })
    const contact = dummy(g, g.cores[0].x, g.cores[0].y)
    g.bullets.clear()
    g.orbitStep(dt)
    assert.ok(contact.hp < contact.max && g.bullets.items.length >= 6)
    g.wakeTime = 0
    g.step(dt)
    assert.ok(g.pulses.items.some(p => p.kind === 'undertow'))
    g.pulseStep(0.5)
    assert.ok(contact.frozen > 0)
    const boss = g.spawn(0, 4, origin)
    Object.assign(g.levels, { ember: 1, nova: 5 })
    g.tide = 100
    assert.ok(g.burst())
    const postBurst = boss.hp
    g.pulseStep(1.2)
    assert.ok(Math.abs(postBurst - boss.hp - boss.max * 0.1) < 1e-8)
  })

  check('四十波首領輪替與四隻新首領的三段攻勢', () => {
    assert.deepEqual(
      Array.from({ length: 8 }, (_, i) => bossAt((i + 1) * 5)),
      ROTATION,
    )
    assert.equal(bossAt(45), bossAt(5))
    for (const id of [4, 5, 6, 7]) {
      const g = run(),
        boss = g.spawn(0, id, origin)
      const counts = []
      for (const fraction of [1, 0.6, 0.28]) {
        boss.hp = boss.max * fraction
        boss.windup = boss.repeat = boss.attack = 0
        boss.age = 3
        g.bullets.clear()
        for (let f = 0; f < 180; f++) stepEnemy(g, boss, dt)
        counts.push(g.bullets.items.length)
        assert.equal(boss.stage, counts.length)
        assert.ok(Number.isFinite(boss.x) && counts.at(-1) > 0)
      }
      assert.ok(counts[1] >= counts[0] && counts[2] >= counts[1])
      if (id === 6) assert.ok(g.enemies.items.some(e => e.kind === Kind.Borer))
      else assert.ok(counts[2] > counts[0])
    }
  })

  check('同一天的挑戰在不同天賦與粒子設定下仍得到相同的前三分鐘', () => {
    const logs = [false, true].map(effects => {
      const g = new Game(
        { talents: effects ? { focus: 5, armor: 5 } : {}, effects, haptics: false },
        sound,
        'daily',
        undefined,
        daily('2026-11-30'),
      )
      const choices = []
      for (let frame = 0; frame < 180 * 60; frame++) {
        if (g.phase === 'upgrade') {
          choices.push(g.offers.map(c => c.id))
          assert.ok(g.choose(g.offers[0].id))
        }
        g.targetAngle = frame * 0.016
        if (g.tide === 100 && (g.boss || g.enemies.items.length >= 4)) g.burst()
        g.step(dt)
        assert.notEqual(g.phase, 'over')
      }
      assert.ok(g.bosses >= 1 && g.lootDust > 0)
      return [choices, g.hp, g.result()]
    })
    assert.deepEqual(logs[0], logs[1])
  })
} finally {
  await server.close()
}
