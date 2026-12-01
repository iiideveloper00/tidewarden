import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
try {
  const { SCORES, SECTOR_TRACKS } = await server.ssrLoadModule('/src/score.ts')
  const { performStep, Soundscape } = await server.ssrLoadModule('/src/audio.ts')
  const { effect } = await server.ssrLoadModule('/src/cues.ts')
  const { WEAPONS } = await server.ssrLoadModule('/src/journal.ts')
  const { Game } = await server.ssrLoadModule('/src/game.ts')
  const { SPECIES, CAPTAINS } = await server.ssrLoadModule('/src/encounters.ts')
  for (const [id,score] of Object.entries(SCORES)) {
    assert.equal(score.bars.length,16)
    assert.notDeepEqual(score.verse,score.chorus)
    assert.ok(new Set(score.chords).size >= 4)
    const voices = new Set(), drums = new Set()
    const mixer = {
      note(voice, pitch, time, duration, level, pan) {
        assert.ok(pitch >= 24 && pitch < 110 && time >= 0 && duration > 0 && level > 0 && Math.abs(pan) <= 1,id)
        voices.add(voice)
      },
      drum(voice,time,level,pan,rate) {
        assert.ok(time >= 0 && level > 0 && rate > 0 && Math.abs(pan) <= 1,id)
        drums.add(voice)
      },
    }
    for (let i=0;i<score.cells*16;i++) performStep(mixer,score,i,i*score.tick,'battle')
    assert.ok(voices.size >= 4,id)
    if (id==='stillwater') assert.equal(drums.size,0)
    else assert.ok(drums.size >= 3,id)
    for (const bar of score.bars) {
      assert.ok(bar.melody.some(Boolean))
      assert.equal(bar.bass.length,score.cells)
    }
  }
  console.log('✓ 九首完整曲譜逐格演奏，禪模式保留無鼓編制')

  function signature(cue, detail=0, stage=1) {
    const voices = []
    effect(cue,(tone,delay=0,pan=0)=>{
      assert.ok(tone.level>0 && tone.duration>0 && tone.hz>=0 && delay>=0 && Math.abs(pan)<=1)
      voices.push([tone,delay,pan])
    },detail,stage)
    assert.ok(voices.length>=2,cue)
    return JSON.stringify(voices)
  }
  for (const set of [
    Object.keys(WEAPONS).map(id=>signature(id)),
    SPECIES.map((_,i)=>signature('kill',i)),
    SPECIES.map((_,i)=>signature('enemy',i)),
    CAPTAINS.map((_,i)=>signature('bossCast',i,3)),
  ]) assert.equal(new Set(set).size,set.length)
  console.log('✓ ' + Object.keys(WEAPONS).length + ' 種傷害來源、12 種敵人和八隻首領有各自的合成聲紋')

  const profile = {talents:{},effects:false,haptics:false}
  for (let sector=0;sector<5;sector++) {
    const sound = new Soundscape()
    const g = new Game(profile,sound,{sector,depth:0},123)
    assert.equal(sound.trackId,SECTOR_TRACKS[sector])
    g.wave = 4
    g.startWave()
    assert.equal(sound.trackId,'sentinel')
    g.tide = 100
    g.burst()
    assert.equal(sound.trackId,'sentinel','首領爆發應保留首領曲')
    sound.setScene('pause')
    sound.audition('homeward')
    sound.audition()
    assert.equal(sound.trackId,'sentinel')
    g.boss.alive = false
    g.scoreBattle()
    assert.equal(sound.trackId,SECTOR_TRACKS[sector])
  }
  console.log('✓ 五區出航、首領戰、爆發疊奏、暫停試聽與原曲復歸')

  const strikes = []
  const g = new Game(profile,{setScene(){}, play(...args){strikes.push(args)}},'standard',41)
  const loom = g.spawn(0,5)
  loom.age=4
  loom.windup=.01
  loom.stage=2
  loom.hp=loom.max*.5
  loom.x=190
  loom.anchorX=95
  loom.otherX=313
  const { stepBoss } = await server.ssrLoadModule('/src/bosses.ts')
  stepBoss(g,loom,.02)
  assert.ok(strikes.some(([cue,x,b])=>cue==='bossCast' && x===95 && b===5))
  assert.ok(!strikes.some(([cue])=>cue==='bossEcho'))
  for (let i=0;i<30;i++) stepBoss(g,loom,1/60)
  assert.ok(strikes.some(([cue,x,b])=>cue==='bossEcho' && x===313 && b===5))
  console.log('✓ 織母兩錨依各自的發射時間與實際橫座標發聲')

  // Drive the audio clock independently of the simulation and display clocks.
  globalThis.document = {hidden:false}
  globalThis.window = {setInterval:()=>1,clearInterval(){}}
  const s = new Soundscape()
  const ctx = {currentTime:10,state:'running',outputLatency:.04}
  const tones = []
  s.context = ctx
  s.mix = {
    master:{gain:{}},levels:{music:{gain:{}},effects:{gain:{}}},gain(){},cut(){},note(){},drum(){},
    tone:(_bus,time)=>tones.push(time),sampled(){},
  }
  s.setScene('battle',0)
  const first = s.origin, beat = 60/SCORES.shoal.bpm
  ctx.currentTime = first + ctx.outputLatency
  assert.ok(s.rhythm().beat > .99)
  ctx.currentTime = first + beat*.24
  s.play('kill',45,0,4)
  s.play('kill',45,1,5)
  assert.equal(tones.length,1)
  assert.ok(Math.abs(tones[0]-(first+beat/3)) < 1e-8)
  ctx.currentTime = tones[0]+ctx.outputLatency-.01
  assert.equal(s.rhythm().kill,0)
  ctx.currentTime += .02
  assert.ok(s.rhythm().kill > .5 && s.rhythm().pan < -.7)
  s.setScene('pause')
  const frozen = s.position
  ctx.currentTime += 17
  s.audition('eye')
  ctx.currentTime += 8
  s.audition()
  s.setScene('battle',0)
  assert.equal(s.position,frozen)
  ctx.currentTime += beat
  s.setScene('crisis',0)
  const origin = s.origin
  s.setMuted(true)
  ctx.currentTime += 3
  s.setMuted(false)
  assert.equal(s.origin,origin)
  assert.ok(s.next >= Math.floor((ctx.currentTime-origin)/SCORES.shoal.tick))
  console.log('✓ 複拍擊破合併、輸出延遲、靜音走拍與暫停試聽後續奏')
} finally {
  await server.close()
}
