type Scene = 'deck' | 'battle' | 'crisis' | 'boss' | 'burst' | 'pause'
type Cue = 'tap' | 'shoot' | 'hit' | 'kill' | 'hurt' | 'burst' | 'upgrade' | 'wave' | 'boss' | 'defeat' | 'over' | 'loot' | 'evolve' | 'weather' | 'medal'
type Bus = 'music' | 'effects'

interface AudioGraph {
  context: AudioContext
  master: GainNode
  music: GainNode
  effects: GainNode
  noise: AudioBuffer
}

interface Voice {
  source: AudioScheduledSourceNode
  envelope: GainNode
  bus: Bus
}

interface Timbre {
  level: number
  duration: number
  type?: OscillatorType | 'noise'
  endHz?: number
  cutoff?: number
  filter?: BiquadFilterType
  attack?: number
  hold?: number
  pan?: number
}

// Each bar has its own bass note and a close-position upper voicing.
const SCORE = [
  [37, 59, 64, 68, 75],
  [33, 59, 64, 68, 73],
  [40, 59, 63, 66, 71],
  [35, 57, 64, 66, 73],
  [37, 59, 64, 68, 71],
  [33, 56, 61, 64, 71],
  [42, 57, 61, 64, 68],
  [32, 59, 63, 68, 70],
] as const
const ARP = [1, 3, 2, 4, 3, 2, 4, 2] as const
const TEMPO = { deck: 86, battle: 108, crisis: 114, boss: 120, burst: 120 } as const
const KILL_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19] as const
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const QUIET = 0.0001

export class Soundscape {
  private graph?: AudioGraph
  private scene: Scene = 'deck'
  private volume = 0.75
  private muted = false
  private timer?: number
  private nextTick = 0
  private step = 0
  private readonly voices = new Set<Voice>()
  private readonly recent = new Map<Cue, number>()

  unlock(): void {
    if (!this.graph) {
      const Constructor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Constructor) return
      try {
        this.graph = this.buildGraph(new Constructor({ latencyHint: 'interactive' }))
      } catch {
        return
      }
      this.graph.context.onstatechange = () => this.sync()
      document.addEventListener('visibilitychange', () => {
        this.sync()
        if (!document.hidden && this.graph && this.graph.context.state !== 'running') {
          void this.graph.context.resume().catch(() => {})
        }
      })
    }
    if (this.graph.context.state !== 'running') void this.graph.context.resume().catch(() => {})
    this.sync()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.sync()
  }

  setVolume(value: number): void {
    if (!Number.isFinite(value)) return
    this.volume = Math.max(0, Math.min(1, value))
    this.sync()
  }

  setScene(scene: Scene): void {
    if (this.scene === scene) return
    // Combat layers enter on the next sixteenth, keeping the harmony and beat position.
    if (scene !== 'pause' && scene !== 'deck' && this.scene !== 'pause' && this.scene !== 'deck') {
      this.scene = scene
      return
    }
    this.stopMusic()
    this.scene = scene
    this.step = 0
    this.sync()
  }

  private buildGraph(context: AudioContext): AudioGraph {
    const master = context.createGain()
    const music = context.createGain()
    const effects = context.createGain()
    const limiter = context.createDynamicsCompressor()
    master.gain.value = 0
    music.gain.value = 0.68
    effects.gain.value = 0.8
    limiter.threshold.value = -13
    limiter.knee.value = 9
    limiter.ratio.value = 5
    limiter.attack.value = 0.005
    limiter.release.value = 0.14
    music.connect(master)
    effects.connect(master)
    master.connect(limiter).connect(context.destination)

    const delay = context.createDelay(1)
    const echoTone = context.createBiquadFilter()
    const feedback = context.createGain()
    delay.delayTime.value = 0.32
    echoTone.type = 'highpass'
    echoTone.frequency.value = 650
    feedback.gain.value = 0.17
    music.connect(echoTone).connect(delay).connect(feedback)
    feedback.connect(delay)
    feedback.connect(master)

    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const samples = noise.getChannelData(0)
    let bits = 0x762ce52a
    for (let i = 0; i < samples.length; i++) {
      bits ^= bits << 13
      bits ^= bits >>> 17
      bits ^= bits << 5
      samples[i] = bits / 0x80000000
    }
    return { context, master, music, effects, noise }
  }

  private sync(): void {
    const graph = this.graph
    if (!graph) return
    const audible = !this.muted && this.volume > 0 && !document.hidden
    graph.master.gain.setTargetAtTime(audible ? this.volume * 0.9 : 0, graph.context.currentTime, 0.012)
    if (!audible || this.scene === 'pause' || graph.context.state !== 'running') {
      this.stopMusic()
      return
    }
    if (this.timer !== undefined) return
    this.nextTick = graph.context.currentTime + 0.035
    this.sequence()
    this.timer = window.setInterval(() => this.sequence(), 32)
  }

  private stopMusic(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer)
    this.timer = undefined
    const now = this.graph?.context.currentTime ?? 0
    for (const voice of this.voices) {
      if (voice.bus !== 'music') continue
      voice.envelope.gain.cancelScheduledValues(now)
      voice.envelope.gain.setTargetAtTime(QUIET, now, 0.008)
      voice.source.stop(now + 0.04)
    }
  }

  private sound(bus: Bus, time: number, frequency: number, timbre: Timbre): void {
    const graph = this.graph
    if (!graph) return
    let count = 0
    for (const voice of this.voices) if (voice.bus === bus) count++
    if (count >= (bus === 'music' ? 26 : 18)) return

    const context = graph.context
    const end = time + timbre.duration
    const attack = Math.min(timbre.attack ?? 0.004, timbre.duration * 0.45)
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(QUIET, time)
    envelope.gain.exponentialRampToValueAtTime(timbre.level, time + attack)
    if (timbre.hold) envelope.gain.setValueAtTime(timbre.level * 0.87, time + timbre.hold)
    envelope.gain.exponentialRampToValueAtTime(QUIET, end)

    let source: AudioScheduledSourceNode
    if (timbre.type === 'noise') {
      const bufferSource = context.createBufferSource()
      bufferSource.buffer = graph.noise
      bufferSource.loop = true
      source = bufferSource
    } else {
      const oscillator = context.createOscillator()
      oscillator.type = timbre.type ?? 'sine'
      oscillator.frequency.setValueAtTime(frequency, time)
      if (timbre.endHz) oscillator.frequency.exponentialRampToValueAtTime(timbre.endHz, end)
      source = oscillator
    }

    const nodes: AudioNode[] = [source, envelope]
    if (timbre.cutoff) {
      const filter = context.createBiquadFilter()
      filter.type = timbre.filter ?? 'lowpass'
      filter.frequency.value = timbre.cutoff
      filter.Q.value = 0.72
      source.connect(filter).connect(envelope)
      nodes.push(filter)
    } else source.connect(envelope)

    if (timbre.pan && context.createStereoPanner) {
      const pan = context.createStereoPanner()
      pan.pan.value = timbre.pan
      envelope.connect(pan).connect(graph[bus])
      nodes.push(pan)
    } else envelope.connect(graph[bus])

    const voice = { source, envelope, bus }
    this.voices.add(voice)
    source.onended = () => {
      for (const node of nodes) node.disconnect()
      this.voices.delete(voice)
    }
    source.start(time)
    source.stop(end + 0.012)
  }

  private sequence(): void {
    if (!this.graph || this.scene === 'pause') return
    const now = this.graph.context.currentTime
    const tick = 60 / TEMPO[this.scene] / 4
    // Skip missed grid positions on a stalled frame instead of firing them all at once.
    if (this.nextTick < now) {
      const missed = Math.ceil((now - this.nextTick) / tick)
      this.nextTick += missed * tick
      this.step += missed
    }
    while (this.nextTick < now + 0.12) {
      this.barStep(this.step, this.nextTick, tick)
      this.nextTick += tick
      this.step++
    }
  }

  private barStep(step: number, time: number, tick: number): void {
    const beat = step % 16
    const bar = Math.floor(step / 16)
    const chord = SCORE[bar % SCORE.length]
    const deck = this.scene === 'deck'
    const boss = this.scene === 'boss'
    const crisis = this.scene === 'crisis'
    const surge = this.scene === 'burst'
    const note = (pitch: number, timbre: Timbre) => this.sound('music', time, hz(pitch), timbre)

    if (crisis && (beat % 8 === 0 || beat % 8 === 3)) {
      note(chord[0] + 12, { type: 'triangle', level: beat % 8 ? 0.12 : 0.21, duration: tick * 1.6,
        endHz: hz(chord[0]), cutoff: 560 })
    }
    if (boss && beat % 4 === 2) {
      note(chord[0] + (beat === 14 ? 19 : 7), { type: 'sawtooth', level: 0.115,
        duration: tick * 2.4, attack: 0.035, cutoff: 780, pan: -0.2 })
    }
    if (surge && beat % 2 === 1) {
      const crest = chord[1 + (Math.floor(beat / 2) % 4)] + 12
      note(crest, { type: 'sine', level: 0.12, duration: tick * 3.3, pan: beat % 4 === 1 ? -0.5 : 0.5 })
    }

    if (beat === 0) {
      for (let i = 1; i <= 4; i++) {
        note(chord[i], {
          type: i % 2 ? 'sawtooth' : 'triangle',
          level: deck ? 0.046 : 0.032,
          duration: tick * 15.8,
          attack: 0.15,
          hold: tick * 10,
          cutoff: i < 3 ? 690 : 1140,
          pan: (i - 2.5) * 0.28,
        })
      }
    }
    if (beat === 0 || beat === 8 || (!deck && (beat === 3 || beat === 6 || beat === 11 || beat === 14))) {
      const pitch = chord[0] + (beat === 6 || beat === 14 ? 12 : 0)
      note(pitch, {
        type: 'sawtooth',
        level: 0.15,
        duration: tick * (deck ? 4.8 : 1.9),
        cutoff: boss ? 520 : 375,
      })
    }
    if (beat % (deck ? 4 : 2) === (deck ? 2 : 0)) {
      const i = ARP[(Math.floor(beat / 2) + (bar % 2) * 3) % ARP.length]
      note(chord[i] + (bar % 4 === 3 && beat > 8 ? 12 : 0), {
        type: 'triangle',
        level: deck ? 0.085 : 0.105,
        duration: tick * 2.8,
        attack: 0.012,
        cutoff: 2900,
        pan: beat % 4 ? 0.45 : -0.35,
      })
    }
    if (beat === 0 || beat === 8 || (!deck && (beat === 10 || (boss && beat === 6)))) {
      this.sound('music', time, 138, { level: deck ? 0.15 : 0.28, duration: 0.22, endHz: 42 })
    }
    if (beat === 4 || beat === 12) {
      this.sound('music', time, 0, {
        type: 'noise',
        level: deck ? 0.034 : 0.105,
        duration: 0.16,
        filter: 'bandpass',
        cutoff: 1900,
        pan: -0.12,
      })
      if (!deck) this.sound('music', time, 175, { level: 0.072, duration: 0.11, endHz: 108 })
    }
    if (beat % (deck ? 8 : 4) === 2 || (boss && beat % 4 === 0) || (crisis && beat % 4 === 3)) {
      this.sound('music', time, 0, {
        type: 'noise',
        level: deck ? 0.028 : 0.048,
        duration: beat === 14 ? 0.11 : 0.045,
        filter: 'highpass',
        cutoff: 6200,
        pan: 0.38,
      })
    }
  }

  play(name: Cue, combo = 1): void {
    const graph = this.graph
    if (!graph || this.muted || !this.volume || document.hidden || graph.context.state !== 'running') return
    const now = graph.context.currentTime
    const cooldown = name === 'shoot' ? 0.115 : name === 'hit' ? 0.085 : name === 'kill' ? 0.115 : 0.045
    if (now - (this.recent.get(name) ?? -1) < cooldown) return
    this.recent.set(name, now)
    const tone = (frequency: number, timbre: Timbre, delay = 0) =>
      this.sound('effects', now + delay, frequency, timbre)
    const chime = (notes: number[], spacing: number, level: number) => {
      notes.forEach((note, i) =>
        tone(
          hz(note),
          { type: 'triangle', level, duration: 0.38, attack: 0.012, pan: (i % 2 ? 1 : -1) * 0.24 },
          i * spacing,
        ),
      )
    }
    switch (name) {
      case 'tap':
        tone(590, { level: 0.095, duration: 0.08, endHz: 755 })
        break
      case 'shoot':
        tone(1050, { type: 'triangle', level: 0.07, duration: 0.087, endHz: 395, cutoff: 2600 })
        break
      case 'hit':
        tone(0, { type: 'noise', level: 0.08, duration: 0.061, cutoff: 1430, filter: 'bandpass' })
        break
      case 'kill': {
        const rise = KILL_SCALE[Math.max(0, Math.min(combo - 1, KILL_SCALE.length - 1))]
        chime([69 + rise, 76 + rise], 0.038, 0.102)
        break
      }
      case 'hurt':
        tone(168, { type: 'sawtooth', level: 0.18, duration: 0.27, cutoff: 630, endHz: 57 })
        tone(0, { type: 'noise', level: 0.11, duration: 0.12, cutoff: 1300 })
        break
      case 'burst':
        tone(105, { level: 0.3, duration: 0.7, endHz: 39 })
        tone(0, { type: 'noise', level: 0.19, duration: 0.8, attack: 0.035, cutoff: 1750 })
        chime([66, 73, 80, 87, 92], 0.065, 0.15)
        break
      case 'medal':
        tone(261.63, { level: 0.13, duration: 0.75, attack: 0.025 })
        chime([67, 74, 78, 83, 86], 0.09, 0.13)
        tone(1567.98, { level: 0.06, duration: 0.7, attack: 0.025 }, 0.36)
        break
      case 'upgrade':
        chime([73, 78, 82, 89], 0.07, 0.16)
        break
      case 'loot':
        chime([83, 90], 0.065, 0.085)
        break
      case 'evolve':
        tone(196, { type: 'sine', level: 0.18, duration: 0.7, endHz: 392 })
        chime([67, 74, 79, 83, 90, 95], 0.084, 0.14)
        break
      case 'wave':
        chime([61, 68, 75], 0.11, 0.14)
        break
      case 'weather':
        tone(392, { level: 0.11, duration: 0.23, endHz: 370 })
        tone(494, { type: 'triangle', level: 0.095, duration: 0.32, endHz: 440 }, 0.18)
        break
      case 'boss':
        tone(123, { type: 'sawtooth', level: 0.19, duration: 0.68, attack: 0.07, cutoff: 760, endHz: 98 })
        tone(146, { type: 'triangle', level: 0.13, duration: 0.67, attack: 0.05, endHz: 110 }, 0.27)
        break
      case 'defeat':
        tone(156, { level: 0.22, endHz: 44, duration: 0.56 })
        chime([66, 73, 78, 85], 0.095, 0.15)
        break
      case 'over':
        chime([76, 71, 68, 61], 0.17, 0.15)
        break
    }
  }
}
