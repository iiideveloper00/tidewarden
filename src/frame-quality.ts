// Changing a tier affects rendering and cosmetic pools only. Sample elapsed time
// so a 30 Hz device responds as promptly as one delivering 60 or 120 Hz.
export class FrameQuality {
  tier = 2
  private duration = 0
  private strained = 0
  private peak = 0
  private headroom = 0
  private steady = 0
  get bloomReady() { return this.tier === 2 && this.steady >= 2100 }

  observe(interval: number, work: number, actors: number) {
    if (interval <= 0) return
    // One long task cannot fill a whole window, but repeated stalls still lower quality.
    interval = Math.min(interval, 64)
    this.duration += interval
    if (interval > 21 || work > 12) this.strained += interval
    this.peak = Math.max(this.peak, actors)
    if (this.duration < 700) return

    const busy = this.strained > this.duration * 0.14
    const ceiling = this.peak >= 1000 ? 0 : this.peak >= 650 ? 1 : 2
    this.steady = this.tier === 2 && this.peak < 420 && this.strained < this.duration * .05
      ? this.steady + this.duration : 0
    if (busy || this.tier > ceiling) {
      this.tier = Math.max(0, this.tier - 1)
      this.headroom = 0
    } else if (this.tier < ceiling && this.peak < (this.tier === 0 ? 880 : 520) &&
               this.strained < this.duration * 0.04) {
      this.headroom += this.duration
      if (this.headroom >= 5000) {
        this.tier++
        this.headroom = 0
      }
    } else this.headroom = 0
    this.duration = this.strained = this.peak = 0
  }
}
