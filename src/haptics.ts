const pulses = {
  kill: { pattern: [14], priority: 0, lock: 100 },
  block: { pattern: [16, 27, 24], priority: 0, lock: 130 },
  hurt: { pattern: [42, 34, 26], priority: 1, lock: 180 },
  burst: { pattern: [22, 24, 70], priority: 2, lock: 210 },
  boss: { pattern: [68, 38, 32, 38, 100], priority: 3, lock: 330 },
}

export class Haptics {
  private until = 0
  private priority = -1

  play(event: keyof typeof pulses, enabled: boolean) {
    if (!enabled || document.hidden || typeof navigator.vibrate !== 'function') return
    const pulse = pulses[event]
    const now = performance.now()
    if (now < this.until && pulse.priority <= this.priority) return
    this.until = now + pulse.lock
    this.priority = pulse.priority
    try { navigator.vibrate(pulse.pattern) } catch { /* Some embedded browsers deny vibration. */ }
  }

  cancel() {
    if (this.until > performance.now() && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(0) } catch { /* Device permission can change during play. */ }
    }
    this.until = 0
    this.priority = -1
  }
}
