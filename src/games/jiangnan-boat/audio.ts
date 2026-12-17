/**
 * Procedural Chinese Pentatonic Guzheng & River Ambience Audio Engine
 * Zero external audio assets — pure Web Audio API.
 */

// D-major Chinese pentatonic scale (宫商角徵羽): D4, E4, F#4, A4, B4, D5, E5, F#5, A5, B5
const PENTATONIC_HZ = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77]

export class JiangnanAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private rainGain: GainNode | null = null
  private muted = false
  private noteIndex = 0
  private lastSplashAt = 0

  private ensureContext(): AudioContext | null {
    if (this.muted) return null
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.38
      this.master.connect(this.ctx.destination)
      this.startAmbience()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private startAmbience(): void {
    if (!this.ctx || !this.master) return
    const bufferSize = this.ctx.sampleRate * 2
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4
    }
    const noise = this.ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 950
    filter.Q.value = 0.7

    this.rainGain = this.ctx.createGain()
    this.rainGain.gain.value = 0.045

    noise.connect(filter)
    filter.connect(this.rainGain)
    this.rainGain.connect(this.master)
    noise.start()
  }

  setRainLevel(strength: number): void {
    if (!this.rainGain || !this.ctx) return
    const target = this.muted ? 0 : 0.018 + strength * 0.04
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.38, this.ctx.currentTime, 0.08)
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  /** Soft plucked guzheng string tone */
  private pluck(freq: number, delay = 0, duration = 1.1, volume = 0.22): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return
    const now = ctx.currentTime + delay

    const osc = ctx.createOscillator()
    const harmonic = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, now)
    harmonic.type = 'sine'
    harmonic.frequency.setValueAtTime(freq * 2, now)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(freq * 4.5, now)
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.2), now + duration)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration)

    osc.connect(filter)
    harmonic.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)

    osc.start(now)
    harmonic.start(now)
    osc.stop(now + duration + 0.05)
    harmonic.stop(now + duration + 0.05)
  }

  /** Collecting a floating guide ink-lantern orb */
  playOrb(comboStep = 0): void {
    const idx = (this.noteIndex + comboStep) % PENTATONIC_HZ.length
    this.noteIndex = (this.noteIndex + 1) % 6
    this.pluck(PENTATONIC_HZ[idx], 0, 0.9, 0.19)
  }

  /** Discovering a Vermilion Poetry Seal (♦) */
  playSeal(): void {
    this.pluck(440.0, 0, 1.5, 0.24)
    this.pluck(587.33, 0.09, 1.6, 0.22)
    this.pluck(739.99, 0.18, 1.8, 0.22)
    this.pluck(880.0, 0.28, 2.1, 0.2)
  }

  /** Completing all 3 seals of a landmark poem — warm temple chime + arpeggio */
  playPoemComplete(): void {
    const chord = [293.66, 440.0, 587.33, 659.25, 880.0]
    chord.forEach((hz, i) => this.pluck(hz, i * 0.11, 2.4, 0.22))
  }

  /** Landing an aerial boat/walk stunt */
  playTrick(multiplier = 1): void {
    const base = multiplier >= 2 ? 587.33 : 493.88
    this.pluck(base, 0, 1.0, 0.2)
    this.pluck(base * 1.5, 0.07, 1.2, 0.18)
  }

  /** Water splash on wave-leap or landing */
  playSplash(intensity = 0.7): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return
    const nowMs = performance.now()
    if (nowMs - this.lastSplashAt < 180) return
    this.lastSplashAt = nowMs

    const now = ctx.currentTime
    const dur = 0.28
    const len = Math.floor(ctx.sampleRate * dur)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8)
      ch[i] = (Math.random() * 2 - 1) * env
    }
    const src = ctx.createBufferSource()
    src.buffer = buf

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(520 + intensity * 380, now)
    filter.frequency.exponentialRampToValueAtTime(240, now + dur)
    filter.Q.value = 1.2

    const gain = ctx.createGain()
    gain.gain.value = 0.26 * Math.min(1.2, intensity)

    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    src.start(now)
  }

  /** Soft wooden clack when entering painting or switching mode */
  playEnter(): void {
    this.pluck(293.66, 0, 1.8, 0.22)
    this.pluck(440.0, 0.15, 2.0, 0.2)
    this.pluck(587.33, 0.32, 2.3, 0.22)
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
      this.master = null
      this.rainGain = null
    }
  }
}
