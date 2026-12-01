import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
try {
  const { Game } = await server.ssrLoadModule('/src/game.ts')
  const { readSave, persist, CARDS, EVOLUTIONS, TALENTS, daily } = await server.ssrLoadModule('/src/data.ts')
  const { SPECIES, CAPTAINS, Kind } = await server.ssrLoadModule('/src/encounters.ts')
  const { MEDALS, claim, drawContracts, settleJournal, periodKey, renew, unlockMedals, WEAPONS } =
    await server.ssrLoadModule('/src/journal.ts')
  const { archiveMarkup, damageChart } = await server.ssrLoadModule('/src/logbook.ts')
  let storage = '{}'
  globalThis.window = { matchMedia: () => ({ matches: false }) }
  globalThis.localStorage = {
    getItem: () => storage,
    setItem: (_, s) => {
      storage = s
    },
  }
  const fresh = () => {
    storage = '{"haptics":false}'
    return readSave()
  }
  const sound = { play() {}, setScene() {} }
  const sail = (save = fresh(), mode = 'standard') => new Game(save, sound, mode, 91, daily('2026-11-30'))
  function check(name, fn) {
    fn()
    console.log('✓', name)
  }
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b)

  check('返航保留戰技統計與超頻，早期航報仍可讀取', () => {
    const s = fresh()
    const report = sail(s).result()
    report.interceptChains = 2
    report.precisionBlocks = 5
    report.overdrives = 3
    report.repairs = 1
    report.cleanTide = 18
    settleJournal(s.journal, report, '測試航線')
    persist(s)
    assert.equal(readSave().journal.last.interceptChains, 2)
    assert.equal(readSave().journal.last.precisionBlocks, 5)
    assert.equal(readSave().journal.last.overdrives, 3)
    assert.equal(readSave().journal.precisionBlocks, 5)
    assert.equal(unlockMedals(s).find(m => m.id === 'precision-5')?.dust, 8)
    persist(s)
    assert.ok(!unlockMedals(readSave()).some(m => m.id === 'precision-5'))
    assert.equal(readSave().journal.last.repairs, 1)
    assert.equal(readSave().journal.last.cleanTide, 18)
    const old = JSON.parse(storage)
    delete old.journal.last.interceptChains
    delete old.journal.last.precisionBlocks
    delete old.journal.last.overdrives
    delete old.journal.precisionBlocks
    delete old.journal.last.repairs
    delete old.journal.last.cleanTide
    storage = JSON.stringify(old)
    assert.equal(readSave().journal.last.place, '測試航線')
    assert.equal(readSave().journal.last.repairs, undefined)
    assert.equal(readSave().journal.last.cleanTide, undefined)
    assert.equal(readSave().journal.last.precisionBlocks, undefined)
    assert.equal(readSave().journal.last.overdrives, undefined)
    assert.equal(readSave().journal.precisionBlocks, 0)
  })

  check('首航訓練與無障礙設定可往返存讀，舊玩家保留操作與航報', () => {
    storage = null
    const first = readSave()
    assert.equal(first.training, 'new')
    assert.equal(first.control, 'relative')
    assert.equal(first.typeSize, 'standard')
    window.matchMedia = () => ({ matches: true })
    assert.equal(readSave().quietLight, true)
    const veteran = { dust: 54, best: 3, kills: 9, runs: 2, talents: { armor: 1 }, intensity: .5 }
    storage = JSON.stringify(veteran)
    const s = readSave()
    assert.equal(s.training, 'skipped')
    assert.equal(s.control, 'direct')
    assert.equal(s.intensity, .5)
    Object.assign(s, { training: 'complete', colorAssist: true, quietLight: false, typeSize: 'larger' })
    persist(s)
    assert.deepEqual(readSave(), s)
    storage = JSON.stringify({ ...veteran, training: 'broken', typeSize: 17, colorAssist: 'yes' })
    const repaired = readSave()
    assert.equal(repaired.dust, 54)
    assert.equal(repaired.talents.armor, 1)
    assert.equal(repaired.training, 'skipped')
    assert.equal(repaired.typeSize, 'standard')
    assert.equal(repaired.colorAssist, false)
    window.matchMedia = () => ({ matches: false })
  })

  check('局部缺損的已領委託、成就外型與配裝可重讀，既有獎金不重發', () => {
    const key = '2026-12-01', now = new Date(key + 'T12:00:00')
    const task = drawContracts('day', key)[0]
    storage = JSON.stringify({ dust: 44, skin: 4, dailyKey: '9999-02-30',
      talents: { armor: '2', focus: {}, cadence: 'Infinity' },
      journal: { awards: ['combo-12'], day: { key, claimed: [task.id] } } })
    const s = readSave()
    assert.equal(s.skin, 4)
    assert.equal(s.talents.armor, 2)
    assert.equal(s.talents.focus + s.talents.cadence, 0)
    assert.equal(s.dailyKey, '')
    assert.equal(s.journal.day.progress[task.id], task.goal)
    assert.equal(claim(s, 'day', key, task.id, now), 0)
    assert.equal(s.dust, 44)
    persist(s)
    assert.deepEqual(readSave(), s)
    const g = sail(s)
    s.skin = 0
    assert.equal(g.skin, 4)
  })

  check('61 枚成就與兩款外型可達成，舊檔戰績補授，存讀後不重發', () => {
    const old = {
      dust: 71,
      best: 15,
      kills: 380,
      runs: 11,
      talents: { armor: 3, focus: 2 },
      skins: [0, 2],
      skin: 2,
      hand: 'left',
      campaign: { clears: [0, -1, -1, -1, -1], keeper: 0 },
    }
    storage = JSON.stringify(old)
    const s = readSave()
    assert.equal(MEDALS.length, 61)
    assert.equal(new Set(MEDALS.map((m) => m.id)).size, 61)
    const earned = unlockMedals(s)
    assert.ok(earned.some((m) => m.id === 'best-10'))
    assert.equal(s.dust, old.dust + earned.reduce((sum, m) => sum + m.dust, 0))
    assert.equal(s.talents.armor, 3)
    assert.deepEqual(s.journal.weapons, {})
    assert.equal(s.journal.last, null)
    assert.deepEqual(s.journal.seen, ['boss/4'])
    persist(s)
    assert.deepEqual(unlockMedals(readSave()), [])
    Object.assign(s, {
      runs: 100,
      best: 40,
      kills: 3000,
      talents: Object.fromEntries(TALENTS.map((t) => [t.id, 1])),
    })
    Object.assign(s.journal, { combo: 60, claims: 99, dailyRuns: 90, precisionBlocks: 100 })
    s.campaign.clears.fill(10)
    s.campaign.flags.fill(1)
    for (const key of Object.keys(s.journal.totals)) s.journal.totals[key] = 999
    s.journal.seen = [
      ...SPECIES.map((s) => 'tide/' + s.art),
      ...CAPTAINS.map((_, i) => 'boss/' + i),
      ...CARDS.map((c) => 'card/' + c.id),
      ...EVOLUTIONS.map((e) => 'evo/' + e.id),
    ]
    unlockMedals(s)
    assert.equal(s.journal.awards.length, 61)
    assert.deepEqual(s.skins, [0, 2, 4, 5])
    s.skin = 5
    persist(s)
    assert.deepEqual(readSave(), s)
  })

  check('四分類只登錄真正出場與裝配的項目，八張金卡都能揭露', () => {
    const s = fresh(),
      g = sail(s)
    assert.deepEqual([...g.discoveries], ['card/pierce'])
    g.spawn(Kind.Veil)
    g.spawn(Kind.Skate, 4)
    assert.ok(!g.discoveries.has('tide/' + SPECIES[0].art))
    g.waveEnd()
    const seen = () => {
      s.journal.seen = [...g.discoveries]
    }
    seen()
    assert.ok(!archiveMarkup(s, 'tides').includes(SPECIES[0].name))
    assert.ok(archiveMarkup(s, 'tides').includes(SPECIES[Kind.Veil].name))
    assert.ok(archiveMarkup(s, 'bosses').includes(CAPTAINS[4].name))
    for (const card of g.offers) if (card.id !== 'pierce') assert.ok(!g.discoveries.has('card/' + card.id))
    assert.ok(!archiveMarkup(s, 'evolutions').includes(EVOLUTIONS[0].name))
    for (const e of EVOLUTIONS) {
      g.phase = 'upgrade'
      g.offers = [e]
      assert.ok(g.choose(e.id))
      assert.ok(g.discoveries.has('evo/' + e.id))
    }
    seen()
    assert.equal(g.picks, 8)
    assert.ok(EVOLUTIONS.every((e) => archiveMarkup(s, 'evolutions').includes(e.name)))
    assert.equal((archiveMarkup(s, 'evolutions').match(/class="gear-plate golden"/g) ?? []).length, 8)
  })

  check('護盾、減傷、溢傷與已擊破目標不會灌高武器數據；連擊記錄保留峰值', () => {
    const g = sail()
    const ward = g.spawn(Kind.Ward)
    ward.barrier = 8
    ward.hp = 13
    ward.affix = 'plated'
    g.damage(ward, 10, false, 'shot', 'drone')
    assert.deepEqual(g.weapons, {})
    g.damage(ward, 20, false, 'shot', 'drone')
    near(g.weapons.drone.damage, 10)
    g.damage(ward, 500, false, 'area', 'quake')
    g.damage(ward, 500, false, 'area', 'quake')
    assert.deepEqual(g.weapons.quake, { damage: 3, kills: 1 })
    const other = g.spawn(Kind.Skate)
    g.damage(other, other.hp, false, 'contact', 'blade')
    assert.equal(g.bestCombo, 2)
    g.comboTime = 0
    for (let i = 0; i < 12; i++) g.step(1 / 60)
    assert.equal(g.combo, 0)
    const r = g.result()
    assert.equal(r.combo, 2)
    assert.equal(
      Object.values(r.weapons).reduce((n, w) => n + w.kills, 0),
      r.kills,
    )
    assert.ok(damageChart(r.weapons, '航報').includes(WEAPONS.quake))
    assert.ok(damageChart({}, '航報').includes('尚無'))
  })

  check('伴星、分光、回聲、蜂群與回程均由真實彈體把來源傳到命中點', () => {
    const g = sail()
    for (const id of ['core', 'drone', 'split']) g.equip(id)
    const target = g.spawn(Kind.Shell, -1, { x: g.cores[0].x, y: g.cores[0].y + 20 })
    target.hp = target.max = 10000
    g.grid.rebuild(g.enemies.items)
    g.salvo()
    g.salvo(true)
    g.salvo(false, true)
    const ids = new Set(g.bullets.items.map((p) => p.weapon))
    for (const id of ['shot', 'satellite', 'split', 'echo', 'drone']) assert.ok(ids.has(id), id)
    for (const p of g.bullets.items) g.onHit(target, p)
    const p = g.bullets.items[0]
    p.hits = [5, 6]
    g.onHit(target, p)
    p.returning = true
    g.onHit(target, p)
    for (const id of [...ids, 'pierce', 'return']) assert.ok(g.weapons[id].damage > 0, id)
    near(
      Object.values(g.weapons).reduce((total, hit) => total + hit.damage, 0),
      target.max - target.hp,
    )
  })

  check('每日及週一換發、跨年週、同種子任務、累加與最高值、過期和重複領獎', () => {
    const s = fresh(),
      j = s.journal
    const sunday = new Date(2027, 0, 3, 23, 59),
      monday = new Date(2027, 0, 4, 0, 0)
    assert.equal(periodKey('week', sunday), '2026-12-28')
    assert.equal(periodKey('week', monday), '2027-01-04')
    const keys = new Set()
    for (let d = 1; d <= 28; d++) {
      const key = periodKey('day', new Date(2026, 10, d)),
        a = drawContracts('day', key)
      assert.deepEqual(a, drawContracts('day', key))
      assert.equal(new Set(a.map((c) => c.id)).size, 3)
      keys.add(JSON.stringify(a))
    }
    assert.ok(keys.size > 20)
    renew(j, sunday)
    const r = sail(s).result()
    for (const key of ['kills', 'waves', 'picks', 'combo', 'blocks', 'bursts', 'elites', 'bosses']) r[key] = 999
    r.weapons = { arc: { damage: 5.5, kills: 1 } }
    r.time = 6.5
    settleJournal(j, r, '測試航線', sunday)
    settleJournal(j, r, '第二航線', sunday)
    assert.equal(j.combo, 999)
    assert.equal(j.totals.time, 13)
    assert.deepEqual(j.weapons.arc, { damage: 11, kills: 2 })
    for (const period of ['day', 'week']) {
      const key = j[period].key
      for (const c of drawContracts(period, key)) {
        assert.equal(j[period].progress[c.id], c.goal)
        const before = s.dust
        assert.equal(claim(s, period, key, c.id, sunday), c.reward)
        assert.equal(claim(s, period, key, c.id, sunday), 0)
        assert.equal(s.dust, before + c.reward)
      }
    }
    persist(s)
    assert.deepEqual(readSave(), s)
    assert.equal(claim(s, 'day', '2027-01-03', 'kills', monday), 0)
    assert.deepEqual(j.day.progress, {})
    assert.deepEqual(j.week.claimed, [])
    assert.equal(j.claims, 6)
    r.combo = 1
    settleJournal(j, r, '隔日返航', monday)
    assert.equal(j.last.day, '2027-01-04')
    assert.ok(Object.values(j.day.progress).some((n) => n > 0))
    renew(j, new Date(2027, 0, 5))
    assert.deepEqual(j.day.progress, {})
    assert.ok(Object.values(j.week.progress).some((n) => n > 0))
  })

  check('18 星點保留舊節點與先修，新天賦在戰鬥生效，每日配裝維持獨立', () => {
    const s = fresh()
    assert.equal(TALENTS.length, 18)
    for (const t of TALENTS) {
      const visited = new Set()
      let parent = t
      while (parent) {
        assert.ok(!visited.has(parent.id))
        visited.add(parent.id)
        parent = parent.parent ? TALENTS.find((n) => n.id === parent.parent) : null
        assert.notEqual(parent, undefined)
      }
      s.talents[t.id] = 5
    }
    const g = sail(s)
    assert.equal(g.shield, 5)
    assert.equal(g.tide, 25)
    g.shield = 0
    g.hurt(100)
    assert.equal(g.maxHp - g.hp, 64)
    const prev = g.maxHp
    g.equip('hull')
    assert.equal(g.maxHp - prev, 46)
    g.hp = 5
    g.drop(g.cores[0], 'chest', 8)
    g.lootStep(1 / 60)
    assert.equal(g.lootDust, 13)
    assert.equal(g.hp, 20)
    assert.equal(g.chests, 1)
    g.fire(30, 40, 0, 100, 10)
    near(g.bullets.items[0].vx, 125)
    const e = g.spawn(Kind.Mote)
    g.damage(e, e.hp)
    near(g.comboTime, 3.8)
    const boss = g.spawn(0, 1)
    g.tide = 100
    g.burst()
    near(boss.hp, boss.max * (1 - 0.26 - 0.075))
    const day = sail(s, 'daily')
    assert.equal(day.shield, 0)
    assert.equal(day.tide, 0)
    assert.deepEqual(day.talents, {})
  })
} finally {
  await server.close()
}
