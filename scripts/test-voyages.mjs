import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
try {
  const load = name=>server.ssrLoadModule('/src/'+name+'.ts')
  const { Game } = await load('game')
  const { weeklyTrial, emptyRecords, enterRecord, readRecords, bestSprintPlan, sprintPlanRecord } = await load('voyages')
  const { VoyageRecorder } = await load('replay')
  const { ROTATION } = await load('encounters')
  const { SPRINT_BOSS, SPRINT_KITS, SPRINT_KIT_IDS, SPRINT_SEED, sprintRank, sprintPracticeKey, sprintMedalTarget, sprintCombinations, sprintPaceTarget } = await load('sprint')
  const { sprintReport } = await load('sprint-dock')
  const { daily } = await load('data')
  const { Soundscape } = await load('audio')
  const profile={skin:0,talents:{focus:5,armor:5},campaign:{keeper:3},effects:false,haptics:false}
  const fresh = (mode,date='2026-12-01')=>new Game(profile,new Soundscape(),mode,undefined,daily(date))
  const ts=1/60
  const sprintRecords = emptyRecords()
  for (const kit of SPRINT_KIT_IDS) {
    function sprint(practice) {
      const g = new Game(profile, new Soundscape(), 'sprint', 123, daily('2026-12-01'), kit, practice)
      assert.equal(g.seed, SPRINT_SEED)
      assert.deepEqual(g.talents, {})
      assert.equal(g.tide, 55)
      assert.equal(g.wave, practice ?? 1)
      const preset = [...SPRINT_KITS[kit].parts, ...SPRINT_KITS[kit].drafts.slice(0, (practice ?? 1) - 1).map(cards => cards[0])]
      assert.ok(preset.every(id => g.lv(id) === preset.filter(item => item === id).length))
      assert.equal(g.crossfire, practice === 2)
      while (g.time < 150 && g.phase === 'battle') {
        const target = g.enemies.items.find(e => e.alive && e.boss < 0) ?? g.boss
        if (target) g.move(target.x, target.y)
        else if (g.reinforcementAngle !== undefined) {
          const a = g.reinforcementAngle
          g.targetAngle = a
          g.targetRadius = 149
        }
        if (g.canBurst && (g.boss?.alive || g.wave === 2 && g.enemies.items.length >= 3)) g.burst()
        g.step(ts)
        if (g.phase === 'upgrade') {
          assert.equal(practice, undefined, '演練清場須直接進戰報')
          const cards = SPRINT_KITS[kit].drafts[g.wave - 1]
          assert.deepEqual(g.offers.map(card => card.id), cards)
          assert.ok(g.choose(cards[0]))
          if (g.wave === 2) assert.ok(g.crossfire && !g.surge)
        }
      }
      assert.equal(g.phase, 'victory', kit + ' · ' + g.wave + ' · ' + g.hp)
      if (!practice || practice === 3) assert.equal(g.defeatedBoss, SPRINT_BOSS)
      assert.equal(g.sprintSplits.length, practice ? 1 : 3)
      assert.ok(g.sprintSplits.every((ms, i, list) => ms > (list[i - 1] ?? 0)))
      assert.equal(g.result().surgeDust, undefined)
      return g.sprintSplits
    }
    const splits = sprint()
    assert.deepEqual(splits, sprint())
    for (const wave of [1, 2, 3]) assert.deepEqual(sprint(wave), sprint(wave))
    const combinations = new Set()
    for (const first of SPRINT_KITS[kit].drafts[0]) for (const second of SPRINT_KITS[kit].drafts[1]) {
      const g = new Game(profile, new Soundscape(), 'sprint', 123, daily('2026-12-01'), kit, 3, [first, second])
      assert.deepEqual(g.sprintDraftPicks, [first, second])
      assert.equal(g.tide, 55)
      assert.equal(g.hp, g.maxHp)
      assert.equal(g.shield, first === 'shield' ? 1 : 0)
      const parts = [...SPRINT_KITS[kit].parts, first, second]
      assert.ok(parts.every(id => g.lv(id) === parts.filter(part => part === id).length))
      combinations.add(g.sprintPracticeRecord)
    }
    assert.equal(combinations.size, 9)
    assert.equal(sprintPracticeKey(kit, 3, ['invalid', 'invalid']), sprintPracticeKey(kit, 3, []))
    const ms = splits.at(-1)
    const key = 'sprint/' + kit
    const clear = { day: '2026-12-01', ms, waves: 3, kills: 27, cleared: true, splits }
    assert.equal(enterRecord(sprintRecords, key, { ...clear, waves: 2, cleared: false }), undefined)
    assert.ok(enterRecord(sprintRecords, key, clear)?.best)
    assert.ok(!enterRecord(sprintRecords, key, { ...clear, ms: ms + 1, splits: [...splits.slice(0, 2), ms + 1] })?.best)
    assert.deepEqual(readRecords(sprintRecords).boards[key][0], clear)
    const combinationsForKit = sprintCombinations(kit, 3)
    assert.deepEqual(new Set(combinationsForKit.map(picks => sprintPracticeKey(kit, 3, picks))), combinations)
    const withPlan = { ...clear, sprintPicks: combinationsForKit[0] }
    assert.deepEqual(readRecords({ boards: { [key]: [withPlan] } }).boards[key][0], withPlan)
    const legacyBest = { ...clear, ms: ms - 1, splits: [...splits.slice(0, 2), ms - 1] }
    const mixed = readRecords({ boards: { [key]: [withPlan, legacyBest] } })
    assert.deepEqual(mixed.boards[key][0], legacyBest)
    assert.deepEqual(bestSprintPlan(mixed, kit), withPlan)
    assert.deepEqual(sprintPlanRecord(mixed, kit, withPlan.sprintPicks), withPlan)
    for (const malformed of [[], ['invalid', 'invalid'], [null, 'shield'], [...withPlan.sprintPicks].reverse()]) {
      assert.deepEqual(readRecords({ boards: { [key]: [{ ...clear, sprintPicks: malformed }] } }).boards[key][0], clear)
    }
    console.log('✓ 疾潮短航 · ' + kit + ' · ' + ms + ' 毫秒 · ' + sprintRank(ms))
  }
  assert.equal(sprintRank(24000), '金燈')
  assert.deepEqual(sprintPaceTarget(6500, 1), { name: '金燈', ms: 6500 })
  assert.equal(sprintPaceTarget(6501, 1)?.name, '銀燈')
  assert.equal(sprintPaceTarget(15400, 2)?.name, '金燈')
  assert.equal(sprintPaceTarget(15401, 2)?.name, '銀燈')
  const legacyRow = { ms: 24000, waves: 3, kills: 27, day: '2026-12-01', cleared: true, splits: [7000, 16000, 24000] }
  const legacy = readRecords({ boards: { 'sprint/lance': [legacyRow] } })
  assert.deepEqual(legacy.sprintSegments.lance, [7000, 9000, 8000])
  for (let i = 0; i < 10; i++) enterRecord(legacy, 'sprint/lance', legacyRow)
  const offBoard = { ...legacyRow, ms: 25000, splits: [6000, 18000, 25000], sprintPicks: ['tempo', 'echo'] }
  enterRecord(legacy, 'sprint/lance', offBoard)
  enterRecord(legacy, 'sprint/lance', { ...offBoard, ms: 26000 })
  assert.ok(legacy.boards['sprint/lance'].every(row => row.ms === 24000))
  assert.deepEqual(readRecords(legacy).sprintSegments.lance, [6000, 9000, 7000])
  assert.deepEqual(sprintPlanRecord(readRecords(legacy), 'lance', offBoard.sprintPicks), offBoard)
  assert.match(sprintReport(offBoard.splits, legacyRow, offBoard.sprintPicks, [6000, 9000, 7000],
    [7000, 9000, 8000], { ...offBoard, ms: 26000 }), /刷新同補給最佳[\s\S]*破浪[\s\S]*單波新紀錄/)
  assert.equal(sprintRank(24001), '銀燈')
  assert.equal(sprintMedalTarget(21000, 21000), undefined)
  assert.equal(sprintMedalTarget(21001, 21000)?.name, '金燈')
  assert.equal(sprintMedalTarget(24001, 21000)?.name, '銀燈')
  assert.equal(sprintMedalTarget(36001, 21000)?.name, '銅燈')
  assert.equal(sprintMedalTarget(55001, 21000), undefined)
  assert.match(sprintReport([5000, 13000, 24001], { splits: [6000, 12000, 24500] }), /data-id="2"[\s\S]*多用 2\.0 秒/)
  assert.match(sprintReport([5000, 13000, 24001]), /再快 0\.01 秒可拿金燈/)
  assert.match(sprintReport([5000]), /data-id="2"[\s\S]*演練換舷/)
  function fly(mode,date) {
    const g=fresh(mode,date), lineup=[],offers=[]
    const tape=new VoyageRecorder()
    tape.capture(g)
    assert.deepEqual(g.talents,{})
    while(g.time<900 && g.phase==='battle') {
      if(g.boss && lineup.length<g.wave && lineup.at(-1)!==g.boss.boss) lineup.push(g.boss.boss)
      const target=g.boss ?? g.enemies.items.find(e=>e.alive && !e.submerged)
      if(target) g.move(target.x,target.y)
      if(g.tide>=100 && (g.boss || g.enemies.items.length>=4)) g.burst()
      g.step(ts)
      tape.capture(g)
      if(g.phase==='upgrade') {
        if(g.trial?.beam) assert.ok(g.offers.every(c=>c.family==='beam'))
        const pool=g.offers.map(c=>c.id)
        offers.push(pool)
        const pick=['core','split','drone','power','tempo','mass','repair','blast'].find(id=>pool.includes(id))
        assert.ok(g.choose(pick ?? pool[0]))
      }
    }
    assert.equal(g.phase,'victory',mode+' '+date+' 波次 '+g.wave+' 耐久 '+g.hp)
    const clip=tape.finish(g)
    assert.equal(clip.end-clip.start,10)
    assert.ok(clip.frames.length>=150 && clip.frames.length<=153)
    assert.ok(clip.frames[0].time<=clip.start && clip.frames[0].time>=clip.start-.067)
    assert.equal(clip.frames.at(-1).time,g.time)
    assert.equal(clip.frames.at(-1).kills,g.kills)
    return {lineup,offers,splits:g.splits,kills:g.kills,ms:Math.round(g.time*1000)}
  }
  const rush=fly('rush')
  assert.deepEqual(rush.lineup,ROTATION)
  assert.equal(rush.splits.length,8)
  assert.equal(rush.offers.length,7)
  assert.ok(rush.splits.every((t,i)=>t>(rush.splits[i-1] ?? 0)))
  assert.deepEqual(rush,fly('rush'))
  console.log('✓ 固定配裝與輸入完成八席，七次補給，兩次分段成績相同，共 '+rush.splits.at(-1)+' 毫秒')
  assert.equal(weeklyTrial(new Date(2027,0,3)).key,'2026-12-28')
  assert.equal(weeklyTrial(new Date(2027,0,4)).key,'2027-01-04')
  const combinations=new Set()
  for(let monday=2;monday<=37;monday+=7) {
    const d=new Date(2026,10,monday,12), day=d.toLocaleDateString('sv-SE')
    const trial=weeklyTrial(d)
    combinations.add(trial.name)
    const result=fly('weekly',day)
    assert.deepEqual(result.lineup,[trial.boss])
    assert.equal(result.offers.length,4)
    d.setDate(d.getDate()+6)
    assert.deepEqual(result,fly('weekly',d.toLocaleDateString('sv-SE')))
  }
  assert.equal(combinations.size,6)
  const rain=fresh('weekly','2026-12-07')
  assert.ok(rain.trial.barrage)
  rain.spawnTime=Infinity
  for(let i=0;i<179;i++) rain.step(ts)
  assert.equal(rain.bullets.items.length,0)
  rain.step(ts);rain.step(ts)
  assert.equal(rain.bullets.items.filter(p=>p.enemy).length,7)
  const swift=fresh('weekly','2026-12-01'), ordinary=fresh('standard')
  const faster=swift.spawn(0,-1,{x:120,y:200}), slower=ordinary.spawn(0,-1,{x:120,y:200})
  swift.step(ts);ordinary.step(ts)
  assert.ok(Math.abs(faster.age/slower.age-1.24)<1e-8)
  console.log('✓ 六種週規則全部以實際戰鬥通關，同週週一、週日分數及選卡相同，跨年換發')
  const zen=fresh('zen'), tape=new VoyageRecorder()
  tape.capture(zen)
  assert.equal(zen.audio.trackId,'stillwater')
  zen.hurt(9999)
  assert.equal(zen.hp,100)
  assert.ok(zen.burst())
  assert.ok(!zen.burst())
  for(let i=0;i<300;i++) {
    const l=zen.sea.lights[0]
    if(l) zen.move(l.x,l.y)
    zen.step(ts);tape.capture(zen)
  }
  assert.ok(zen.burst() && zen.sea.count>0)
  const short=tape.finish(zen)
  assert.equal(short.start,0)
  assert.equal(short.frames.at(-1).kills,zen.sea.count)
  const last=short.frames.at(-1)
  assert.ok(Math.abs(last.aimX-(200+Math.cos(zen.targetAngle)*zen.targetRadius))<1e-8)
  assert.ok(Math.abs(last.actors.at(-4)-zen.cores[0].x)<1)
  assert.ok(Math.abs(last.actors.at(-3)-zen.cores[0].y)<1)
  for(let i=0;i<60*600;i++) zen.step(ts)
  assert.equal(zen.phase,'battle')
  assert.ok(!zen.kills && !zen.enemies.items.length && zen.sea.lights.length<=10)
  console.log('✓ 禪模式拾燈、呼喚冷卻、短局回放、放置十分鐘與獨立配樂')
  const records=emptyRecords()
  const row={ms:20000,kills:8,waves:8,cleared:true,day:'2026-12-01'}
  assert.equal(enterRecord(records,'rush',{...row,cleared:false,waves:6}),undefined)
  assert.equal(records.rushProgress,6)
  for(let i=0;i<14;i++) enterRecord(records,'rush',{...row,ms:row.ms-i*20})
  assert.equal(records.boards.rush.length,10)
  assert.equal(records.boards.rush[0].ms,19740)
  assert.equal(enterRecord(records,'rush',{...row,ms:19740}).best,false)
  enterRecord(records,'weekly/2026-11-30',row)
  enterRecord(records,'weekly/2026-12-07',{...row,kills:5})
  assert.deepEqual(readRecords(structuredClone(records)),records)
  assert.deepEqual(readRecords({boards:{rush:[{ms:'oops'}]}}),emptyRecords())
  console.log('✓ 未完賽與個人進度、同分、前十上限、週別隔離、存讀相容')
} finally { await server.close() }
