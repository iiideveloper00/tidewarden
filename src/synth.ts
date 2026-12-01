import { clamp } from './space'
import { frequency, type Drum, type Instrument } from './score'

export type Bus = 'music' | 'effects'
export type Color = Instrument | OscillatorType | 'noise'
export interface Tone {
  color: Color
  hz: number
  level: number
  duration: number
  end?: number
  attack?: number
  sustain?: number
  release?: number
  cutoff?: number
  close?: number
  filter?: BiquadFilterType
  vibrato?: boolean
}
const FLOOR = .0001
const harmonics: Record<Instrument, number[]> = {
  felt: [1,.56,.28,.16,.08,.06,.03],
  glass: [1,.08,.46,.02,.16,.01,.09,.02,.06],
  reed: [1,.13,.44,.075,.19,.035,.08],
  bow: [1,.59,.41,.3,.25,.16,.12,.09,.10,.07,.045],
  brass: [.8,1,.72,.50,.29,.20,.11,.09,.05],
  wire: [1,.72,.13,.42,.17,.04,.16,.08],
  marimba: [1,.05,.02,.65,.02,.02,.03,.04,.12],
  bass: [1,.57,.22,.14,.08,.07],
  veil: [1,.28,.16,.065,.04],
}
const articulation: Record<Instrument, [attack: number, sustain: number, release: number, cutoff: number]> = {
  felt: [.005,.27,.24,3200], glass: [.008,.18,.36,5200], reed: [.052,.76,.12,2500],
  bow: [.085,.80,.18,2450], brass: [.031,.65,.11,2700], wire: [.003,.18,.11,3600],
  marimba: [.003,.09,.15,3400], bass: [.009,.51,.065,820], veil: [.17,.68,.23,1750],
}
function noiseGenerator() {
  let state = 0x7f3b1d9
  return () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5
    return state / 0x80000000
  }
}

// A short, decorrelated stereo room with early reflections, then a damped tail.
function roomImpulse(ctx: BaseAudioContext, random: () => number) {
  const rate = ctx.sampleRate
  const room = ctx.createBuffer(2, Math.ceil(rate * .83), rate)
  for (let side = 0; side < 2; side++) {
    const out = room.getChannelData(side)
    let dark = 0
    for (let i = Math.floor(rate * .021); i < out.length; i++) {
      const t = i / rate
      dark += .23 * (random() - dark)
      out[i] = dark * Math.exp(-6.8 * t) * .44
    }
    for (const [ms, gain] of [[13,.72],[23,.53],[38,-.39],[61,.21]]) {
      out[Math.floor(rate * (ms + side * 2.9) / 1000)] += gain
    }
  }
  return room
}
function drumSample(ctx: BaseAudioContext, drum: Drum, random: () => number) {
  const seconds = { kick:.32, snare:.22, hat:.066, open:.26, tom:.40, rim:.12, brush:.26 }[drum]
  const rate = 24000
  const buffer = ctx.createBuffer(1, Math.ceil(rate * seconds), rate)
  const data = buffer.getChannelData(0)
  let phase = 0, low = 0, prev = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate, white = random()
    low += .24 * (white - low)
    const fizz = (white - prev) * .55
    prev = white
    let value: number
    switch (drum) {
      case 'kick':
      case 'tom': {
        const tom = drum === 'tom'
        phase += 2 * Math.PI / rate * ((tom ? 97 : 54) + (tom ? 82 : 155) * Math.exp(-t * (tom ? 13 : 48)))
        value = (Math.sin(phase) + .25 * Math.sin(phase * (tom ? 1.58 : 2))) * Math.exp(-t * (tom ? 12 : 16))
          + low * .34 * Math.exp(-t * 100)
        break
      }
      case 'snare':
        value = low * 1.7 * Math.exp(-t * 19) + fizz * .55 * Math.exp(-t * 26)
          + Math.sin(2 * Math.PI * (175*t + .36*(1-Math.exp(-t*46)))) * .52 * Math.exp(-t * 38)
        break
      case 'brush':
        value = (.82*low + .35*fizz) * (1-Math.exp(-t*43)) * Math.exp(-t*13)
        break
      case 'rim':
        value = (.65*Math.sin(2*Math.PI*778*t) + .32*Math.sin(2*Math.PI*1274*t) + .29*white) * Math.exp(-t*70)
        break
      default:
        value = (fizz + .16*Math.sin(t*33110)*Math.sin(t*24937)) * Math.exp(-t*(drum === 'open' ? 19 : 80))
    }
    data[i] = value * .82 * Math.min(1, i/18, (data.length-i)/80)
  }
  return buffer
}

interface Voice { source: AudioScheduledSourceNode; envelope?: GainNode; bus: Bus }
type Layer = { tone: Tone; delay: number; spread: number }
function makeWave(ctx: BaseAudioContext, partials: number[]) {
  const imag = Float32Array.from([0,...partials])
  return ctx.createPeriodicWave(new Float32Array(imag.length), imag)
}
export class Mixer {
  readonly levels: Record<Bus, GainNode>
  readonly master: GainNode
  private readonly musicBed: GainNode
  private readonly noise: AudioBuffer
  private readonly waves = new Map<string, PeriodicWave>()
  private readonly drums = new Map<Drum, AudioBuffer>()
  private readonly ports: Record<Bus, AudioNode[]> = { music:[], effects:[] }
  private readonly voices = new Set<Voice>()
  private readonly count = { music:0, effects:0 }
  private readonly vibrato: GainNode
  private readonly samples = new Map<string,AudioBuffer>()
  private rendering = false
  private canRender = typeof OfflineAudioContext !== 'undefined'
  constructor(readonly ctx: BaseAudioContext) {
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.musicBed = ctx.createGain()
    this.musicBed.connect(this.master)
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.knee.value = 10
    limiter.ratio.value = 5
    limiter.attack.value = .004
    limiter.release.value = .16
    this.master.connect(limiter).connect(ctx.destination)
    const random = noiseGenerator()
    const impulse = roomImpulse(ctx, random)
    this.levels = { music:ctx.createGain(), effects:ctx.createGain() }
    for (const bus of ['music','effects'] as const) {
      const input = ctx.createGain(), damp = ctx.createBiquadFilter(), wet = ctx.createGain()
      const room = ctx.createConvolver()
      room.buffer = impulse
      damp.type = 'highpass'
      damp.frequency.value = 320
      wet.gain.value = bus === 'music' ? .27 : .20
      input.connect(this.levels[bus]).connect(bus === 'music' ? this.musicBed : this.master)
      input.connect(damp).connect(room).connect(wet).connect(this.levels[bus])
      for (let i = 0; i <= 12; i++) {
        if (!ctx.createStereoPanner) this.ports[bus].push(input)
        else {
          const pan = ctx.createStereoPanner()
          pan.pan.value = (i - 6) * .14
          pan.connect(input)
          this.ports[bus].push(pan)
        }
      }
    }
    this.noise = ctx.createBuffer(1, 24000, 24000)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = random()
    for (const [name, partials] of Object.entries(harmonics)) this.waves.set(name,makeWave(ctx,partials))
    for (const drum of ['kick','snare','hat','open','tom','rim','brush'] as const)
      this.drums.set(drum, drumSample(ctx, drum, random))
    const lfo = ctx.createOscillator()
    this.vibrato = ctx.createGain()
    this.vibrato.gain.value = 7
    lfo.frequency.value = 5.2
    lfo.connect(this.vibrato)
    lfo.start()
  }
  gain(param: AudioParam, level: number) {
    param.setTargetAtTime(level, this.ctx.currentTime, .012)
  }
  duck(duration: number) {
    const gain = this.musicBed.gain, now = this.ctx.currentTime
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now)
    else gain.cancelScheduledValues(now)
    gain.setTargetAtTime(.73,now,.018)
    gain.setTargetAtTime(1,now+duration,.12)
  }
  cut(bus: Bus) {
    const now = this.ctx.currentTime
    for (const voice of this.voices) {
      if (voice.bus !== bus) continue
      const gain = voice.envelope?.gain
      if (gain) {
        if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now)
        else gain.cancelScheduledValues(now)
        gain.setTargetAtTime(FLOOR, now, .009)
      }
      voice.source.stop(now + .044)
    }
  }
  private connect(bus: Bus, time: number, end: number, pan: number, source: AudioScheduledSourceNode,
    env?: GainNode, filter?: BiquadFilterNode, modulation?: AudioParam) {
    const output = env ?? source
    output.connect(this.ports[bus][Math.round(clamp(pan,-1,1)*6) + 6])
    const voice = { bus, source, envelope: env }
    this.voices.add(voice)
    this.count[bus]++
    source.onended = () => {
      source.disconnect()
      filter?.disconnect()
      env?.disconnect()
      if (modulation) this.vibrato.disconnect(modulation)
      this.voices.delete(voice)
      this.count[bus]--
    }
    source.start(time)
    source.stop(end+.008)
  }
  private layer(ctx: BaseAudioContext, time: number, tone: Tone, waves: Map<string,PeriodicWave>) {
    const end = time + tone.duration
    const env = ctx.createGain()
    const attack = Math.min(tone.duration*.45, tone.attack ?? .004)
    env.gain.setValueAtTime(FLOOR, time)
    env.gain.exponentialRampToValueAtTime(tone.level, time + attack)
    if (tone.sustain) {
      const release = Math.min(tone.duration*.45, tone.release ?? .12)
      env.gain.exponentialRampToValueAtTime(tone.level*tone.sustain, end-release)
    }
    env.gain.exponentialRampToValueAtTime(FLOOR, end)
    let source: AudioScheduledSourceNode, modulation: AudioParam | undefined
    if (tone.color === 'noise') {
      const noise = ctx.createBufferSource()
      noise.buffer = this.noise
      noise.loop = true
      noise.playbackRate.value = .94 + (time % .12)
      source = noise
    } else {
      const osc = ctx.createOscillator()
      const wave = waves.get(tone.color)
      if (wave) osc.setPeriodicWave(wave)
      else osc.type = tone.color as OscillatorType
      osc.frequency.setValueAtTime(tone.hz, time)
      if (tone.end) osc.frequency.exponentialRampToValueAtTime(tone.end, end)
      if (tone.vibrato) {
        modulation = osc.detune
        this.vibrato.connect(modulation)
      }
      source = osc
    }
    let filter: BiquadFilterNode | undefined
    if (tone.cutoff) {
      filter = ctx.createBiquadFilter()
      filter.type = tone.filter ?? 'lowpass'
      filter.frequency.setValueAtTime(tone.cutoff, time)
      filter.Q.value = tone.filter === 'bandpass' ? 1.2 : .64
      if (tone.close) filter.frequency.exponentialRampToValueAtTime(tone.close,end)
    }
    if (filter) source.connect(filter).connect(env)
    else source.connect(env)
    return { source, env, filter, modulation, end }
  }
  tone(bus: Bus, time: number, tone: Tone, pan = 0, limit = 32) {
    if (this.count[bus] >= limit) return
    const { source,env,filter,modulation,end } = this.layer(this.ctx,time,tone,this.waves)
    this.connect(bus,time,end,pan,source,env,filter,modulation)
  }
  // Repeated impacts take one playback voice. The initial strike sounds live
  // while Web Audio bakes its dry layers. Room, position and volume stay live.
  sampled(key: string, time: number, pan: number, limit: number, recipe: (emit: (tone: Tone, delay?: number, spread?: number)=>void)=>void) {
    if (this.count.effects >= limit) return
    const buffer = this.samples.get(key)
    if (buffer) {
      const source = this.ctx.createBufferSource()
      source.buffer = buffer
      this.connect('effects',time,time+buffer.duration,pan,source)
      return
    }
    const bake = this.canRender && !this.rendering
    const layers: Layer[] = []
    recipe((tone,delay=0,spread=0)=>{
      this.tone('effects',time+delay,tone,pan+spread,limit)
      if (bake) layers.push({tone,delay,spread})
    })
    if (bake) void this.bake(key,layers)
  }
  private async bake(key: string, layers: Layer[]) {
    this.rendering = true
    try {
      const length = Math.max(...layers.map(l=>l.delay+l.tone.duration)) + .012
      const stereo = layers.some(l=>l.spread)
      const ctx = new OfflineAudioContext(stereo ? 2 : 1,Math.ceil(length*24000),24000)
      const waves = new Map<string,PeriodicWave>()
      for (const { tone,delay,spread } of layers) {
        if (Object.hasOwn(harmonics,tone.color) && !waves.has(tone.color))
          waves.set(tone.color,makeWave(ctx,harmonics[tone.color as Instrument]))
        const { source,env,end } = this.layer(ctx,delay,tone,waves)
        if (stereo) {
          const p = ctx.createStereoPanner()
          p.pan.value = spread
          env.connect(p).connect(ctx.destination)
        } else env.connect(ctx.destination)
        source.start(delay)
        source.stop(end+.008)
      }
      this.samples.set(key,await ctx.startRendering())
    } catch {
      this.canRender = false
    } finally {
      this.rendering = false
    }
  }
  note(voice: Instrument, midi: number, time: number, length: number, level: number, pan: number) {
    const [attack, sustain, release, cutoff] = articulation[voice]
    const hz = frequency(midi)
    const cutoffHz = Math.max(cutoff, hz*2.3)
    this.tone('music',time,{ color:voice, hz, level, duration:length+release, attack, sustain, release,
      cutoff:cutoffHz, close:cutoffHz*(voice === 'wire' || voice === 'bass' ? .32 : .75),
      vibrato:voice === 'bow' || voice === 'reed' },pan,44)
    // A mallet's upper partial damps well before the fundamental.
    if (voice === 'felt' || voice === 'glass' || voice === 'marimba') {
      const ratio = voice === 'glass' ? 2.72 : voice === 'marimba' ? 3.98 : 2.005
      this.tone('music', time, { color:'sine', hz:hz*ratio, level:level*.24, duration:.075+release*.6 },pan,36)
    }
  }
  drum(drum: Drum, time: number, level: number, pan: number, rate = 1) {
    if (this.count.music >= 44) return
    const source = this.ctx.createBufferSource(), env = this.ctx.createGain()
    source.buffer = this.drums.get(drum)!
    source.playbackRate.value = rate
    env.gain.value = level
    source.connect(env)
    this.connect('music',time,time + source.buffer.duration/rate,pan,source,env)
  }
}
