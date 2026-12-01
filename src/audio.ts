import { effect, type Cue } from './cues'
import { frequency, pitch, SCORES, SECTOR_TRACKS, type Drum, type TrackId } from './score'
import { CX, clamp } from './space'
import { Mixer } from './synth'

type Scene = 'deck' | 'battle' | 'crisis' | 'boss' | 'burst' | 'pause' | 'result' | 'zen'
type Score = (typeof SCORES)[TrackId]
const drumLevel: Record<Drum, number> = { kick:.36,snare:.26,rim:.21,tom:.25,hat:.092,open:.09,brush:.29 }
const drumPan: Record<Drum, number> = { kick:0,snare:-.12,rim:-.30,tom:.31,hat:.40,open:.48,brush:-.21 }
const urgent = new Set<Cue>(['boss','bossCast','bossEcho','bossWarn','bossSplit','bossShift','defeat','hurt','over','burst','nova','medal','evolve','repairTide'])
const routine = new Set<Cue>(['shot','satellite','split','drone','hit','contact','blade','seek'])
const repeatable = new Set<Cue>([...routine,'kill','enemy','critical','block','pierce','blast','return','arc','storm','hive','prism','echo','razor','quake','wake'])
const cooldown: Partial<Record<Cue,number>> = {
  hit:.12, critical:.16, kill:.076, enemy:.38, shot:.10, split:.13, hive:.14, satellite:.15, drone:.14,
  arc:.18, storm:.20, blast:.18, pierce:.14, return:.20, wake:.22, quake:.22, razor:.19, contact:.17,
  loot:.15, block:.16, interceptChain:.28, precision:.12, riposte:.09, well:.35, shield:.18, bossCast:.08, bossEcho:.08,
}

// Authored notes, chord voicings and rhythm grids share the same transport.
// Accents and fills develop on phrase endings; the answering voice enters in B.
export function performStep(mix: Mixer, score: Score, step: number, time: number, scene: Scene) {
  const i = step % score.cells
  const bar = Math.floor(step / score.cells) % score.bars.length
  const b = score.bars[bar], tick = score.tick
  const strong = i % score.beat === 0
  const velocity = strong ? 1 : i%2 ? .77 : .88
  const lead = b.melody[i]
  if (lead) {
    const note = pitch(score,lead.degree)
    mix.note(score.lead,note,time,tick*lead.length*.96,(b.chorus ? .234 : .20)*velocity,-.08)
    if (b.chorus && strong && lead.length >= Math.ceil(score.beat*.65) && i + score.beat*.55 < score.cells) {
      // Answer long vocal notes with a shorter chord tone across the stereo field.
      const answer = b.chord[(bar + Math.floor(i/score.beat)) % 4] + 12
      mix.note(score.answer,answer,time + tick*score.beat*.55,tick*1.7,.093,.48)
    }
  }
  for (const [drum, pattern] of score.kit) {
    if (!pattern.includes(i)) continue
    const level = drumLevel[drum] * (b.chorus ? 1 : .86) * velocity
    mix.drum(drum,time,level,drumPan[drum],drum === 'tom' ? 1 + (i%3)*.09 : 1)
  }
  if (score.kit.length && bar % 4 === 3 && i >= score.cells-3 && (i === score.cells-1 || b.chorus))
    mix.drum(bar%8===7 ? 'tom' : 'rim',time,.14+(i%3)*.028,-.22+i%3*.20,1+(score.cells-i)*.12)
  const bass = b.bass[i]
  if (bass !== '.') {
    const next = score.bars[(bar+1)%16].root
    const note = bass === 'a' ? next+(next>b.root ? -2 : 2) : b.root+(bass==='o' ? 12 : bass==='f' ? 7 : 0)
    mix.note('bass',note,time,tick*(strong ? 3.4 : 1.5),strong ? .265 : .195,0)
  }
  if (score.comp.includes(i)) {
    const sustain = score.comp.length === 1 ? score.cells*.89 : score.comp.length === 2 ? 2.6 : 1.7
    for (let n=0; n<b.chord.length; n++) {
      mix.note(score.backing,b.chord[n],time+n*.011,tick*sustain,(b.chorus ? .073 : .060)*(n===0 ? 1 : .87),(n-1.5)*.28)
    }
  }
  const finger = score.picking.indexOf(i)
  if (finger >= 0) {
    const note = b.chord[(finger + bar%2*2)%4] + (b.chorus && finger===2 ? 12 : 0)
    mix.note(score.lead==='wire' ? 'marimba' : 'wire',note,time,tick*1.8,.078, finger%2 ? .42 : -.42)
  }
  if (scene === 'crisis' && i%score.beat===2)
    mix.note('bass',b.root+12,time,tick*1.1,.12,-.21)
  if (scene === 'burst' && i%2===1)
    mix.note('glass',b.chord[Math.floor(i/2)%4]+12,time,tick*1.6,.096,i%4===1 ? -.5 : .5)
}

export class Soundscape {
  private context?: AudioContext
  private mix?: Mixer
  private scene: Scene = 'deck'
  private track: TrackId = 'harbor'
  private preview?: TrackId
  private savedPosition = 0
  private musicVolume = .55
  private effectsVolume = .55
  private muted = false
  private origin = 0
  private position = 0
  private running = false
  private next = 0
  private timer?: number
  private recent = new Map<string,number>()
  private frameTime?: number
  private crowded = false
  private accents = Array.from({ length:4 }, () => ({ time:-10, pan:0, strength:0 }))
  private accentHead = 0
  private visual = { beat:0, kill:0, pan:0 }

  get trackId() { return this.preview ?? this.track }
  get auditioning() { return !!this.preview }
  get audioRunning() { return this.context?.state === 'running' }
  private get score() { return SCORES[this.trackId] }

  beginFrame(quality: number) {
    const ctx = this.context
    this.frameTime = ctx?.state === 'running' && !document.hidden ? ctx.currentTime : -1
    this.crowded = quality === 0
  }
  endFrame() {
    this.frameTime = undefined
  }
  unlock() {
    if (!this.context) {
      const Constructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Constructor) return false
      try {
        const ctx = new Constructor({latencyHint:'interactive'})
        this.mix = new Mixer(ctx)
        this.context = ctx
        ctx.onstatechange = () => this.sync()
        document.addEventListener('visibilitychange', () => {
          this.sync()
          if (!document.hidden && ctx.state !== 'running') void ctx.resume().catch(()=>{})
        })
      } catch { return false }
    }
    if (this.context.state !== 'running') void this.context.resume().catch(()=>{})
    this.sync()
    return true
  }
  setMuted(value: boolean) {
    if (value && !this.muted) this.mix?.cut('effects')
    this.muted = value
    this.sync()
  }
  setVolumes(music: number, effects: number) {
    if (effects === 0 && this.effectsVolume > 0) this.mix?.cut('effects')
    this.musicVolume = clamp(music,0,1)
    this.effectsVolume = clamp(effects,0,1)
    this.sync()
  }
  setScene(scene: Scene, sector = 0, bossActive = false) {
    const track = scene === 'pause' ? this.track : scene === 'deck' ? 'harbor' : scene === 'result' ? 'homeward' :
      scene === 'zen' ? 'stillwater' : scene === 'boss' || bossActive ? 'sentinel' : SECTOR_TRACKS[sector] ?? 'shoal'
    if (this.scene === scene && this.track === track) return
    if (track !== this.track) {
      this.freeze()
      this.position = 0
    }
    this.track = track
    this.scene = scene
    this.sync()
  }
  audition(track?: TrackId) {
    if (!this.preview && !track) return
    this.freeze()
    if (!this.preview) this.savedPosition = this.position
    this.preview = track
    this.position = track ? this.score.cells*8 : this.savedPosition
    this.sync()
  }
  // A training voyage runs its own battle cues while the original voyage stays paused.
  holdScore() {
    this.freeze()
    const { scene, track, position } = this
    return () => {
      this.freeze()
      this.scene = scene
      this.track = track
      this.position = position
      this.sync()
    }
  }
  private freeze() {
    if (this.running && this.context) this.position = Math.max(0,(this.context.currentTime-this.origin)/this.score.tick)
    this.running = false
    this.stopScheduler()
    for (const a of this.accents) a.time = -10
  }
  private stopScheduler() {
    if (this.timer === undefined) return
    window.clearInterval(this.timer)
    this.timer = undefined
    this.mix?.cut('music')
  }
  private sync() {
    const ctx = this.context, mix = this.mix
    if (!ctx || !mix) return
    const active = !document.hidden && ctx.state === 'running'
    const playing = active && (this.scene !== 'pause' || !!this.preview)
    mix.gain(mix.master.gain,active && !this.muted ? .94 : 0)
    mix.gain(mix.levels.music.gain,playing ? this.musicVolume*(this.trackId==='stillwater' ? .66 : 1) : 0)
    mix.gain(mix.levels.effects.gain,this.effectsVolume*(this.scene==='zen' ? .45 : 1))
    if (!playing) {
      this.freeze()
      if (!active) mix.cut('effects')
      return
    }
    if (!this.running) {
      this.origin = ctx.currentTime+.035-this.position*this.score.tick
      this.running = true
    }
    if (!this.musicVolume || this.muted) {
      this.stopScheduler()
      return
    }
    if (this.timer !== undefined) return
    this.next = Math.max(0,Math.ceil((ctx.currentTime-this.origin)/this.score.tick))
    this.sequence()
    this.timer = window.setInterval(()=>this.sequence(),32)
  }
  private gridTime(step: number) {
    return this.origin+(step + (step%2 ? this.score.swing : 0))*this.score.tick
  }
  private sequence() {
    const now = this.context!.currentTime, score = this.score
    this.next = Math.max(this.next, Math.floor((now-this.origin)/score.tick))
    while (this.gridTime(this.next) < now+.118) {
      const time = this.gridTime(this.next)
      if (time >= now-.012) performStep(this.mix!,score,this.next,Math.max(now,time),this.preview ? 'deck' : this.scene)
      this.next++
    }
  }
  private killAccent(now: number, pan: number, combo: number, audible: boolean) {
    if (!this.running) return
    const score = this.score
    // Eighths in simple time and the three eighths of each compound beat.
    const step = Math.max(0,Math.ceil((now-this.origin-.0005)/(2*score.tick))*2)
    const time = this.gridTime(step)
    const last = this.accents[this.accentHead]
    if (Math.abs(last.time-time)<.001) {
      last.strength = Math.min(1,last.strength+.12)
      return
    }
    this.accentHead = (this.accentHead+1)%this.accents.length
    const a = this.accents[this.accentHead]
    a.time = time
    a.pan = pan
    a.strength = Math.min(1,.48 + combo*.06)
    if (!audible) return
    const chord = score.bars[Math.floor(step/score.cells)%16].chord
    const rank = clamp(combo-1,0,8)
    const note = chord[rank%4] + 12 + Math.floor(rank/4)*12
    this.mix!.tone('effects',Math.max(now,time),{color:'marimba',hz:frequency(note),duration:.25,level:.105},pan,30)
  }
  rhythm() {
    const v = this.visual
    v.beat = v.kill = 0
    if (!this.running || !this.context) return v
    const ctx = this.context
    // currentTime is the render head. Account for output buffering before painting.
    const now = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0)
    const elapsed = now-this.origin
    if (elapsed < 0) return v
    const score = this.score
    const beat = elapsed/(score.tick*score.beat)
    const phase = beat % 1
    const downbeat = Math.floor(beat)%score.beats === 0
    v.beat = (1-phase)**3 * (downbeat ? 1 : .67)
    for (const a of this.accents) {
      const age = now-a.time
      if (age < 0 || age > .33) continue
      const value = a.strength*(1-age/.33)**2
      if (value > v.kill) { v.kill = value; v.pan = a.pan }
    }
    return v
  }
  play(name: Cue, x = CX, detail = 0, variant = 1) {
    const ctx = this.context, mix = this.mix
    if (!ctx || !mix) return
    const now = this.frameTime ?? (ctx.state === 'running' && !document.hidden ? ctx.currentTime : -1)
    if (now < 0) return
    const audible = !this.muted && this.effectsVolume > 0
    if (!audible && name !== 'kill' && name !== 'defeat') return
    const pan = clamp((x-CX)/CX,-1,1)
    if (name === 'kill' || name === 'defeat') this.killAccent(now,pan,variant,audible)
    if (!audible) return
    const key = name === 'enemy' ? name+detail : name
    const gap = cooldown[name] ?? .09
    const denseImpact = this.frameTime !== undefined && this.crowded && (name === 'hit' || name === 'kill' || name === 'critical')
    if (now-(this.recent.get(key) ?? -2) < (denseImpact ? gap*1.6 : gap)) return
    this.recent.set(key,now)
    const limit = urgent.has(name) ? 42 : routine.has(name) ? 16 : 27
    if (name === 'bossWarn' || name === 'hurt' || name === 'burst' || name === 'nova') mix.duck(name === 'hurt' ? .14 : .30)
    if (repeatable.has(name)) {
      mix.sampled(name === 'kill' ? name+detail : key,now,pan,limit,emit=>effect(name,emit,detail,variant))
    } else effect(name,(tone,delay=0,spread=0)=>mix.tone('effects',now+delay,tone,pan+spread,limit),detail,variant)
  }
}
