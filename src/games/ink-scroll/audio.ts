import type { AtmosphereId } from './scrolls.ts'

// D-major Chinese pentatonic scale (宫商角徵羽): D4, E4, F#4, A4, B4, D5, E5, F#5, A5
const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0]

const AMBIENCE_PRESETS: Record<AtmosphereId, { freq: number; q: number; gain: number }> = {
  clear: { freq: 580, q: 0.9, gain: 0.022 },
  rain: { freq: 1120, q: 0.65, gain: 0.068 },
  night: { freq: 410, q: 1.0, gain: 0.026 },
}

/**
 * Pure Web Audio API oriental soundscape engine:
 * - Zero external audio assets
 * - Cached noise buffers (no per-event buffer/pow churn)
 * - Properly separates `muted` from `atmosphere` gain so unmuting always restores ambience
 */
export class ScrollAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private ambienceFilter: BiquadFilterNode | null = null
  private ambienceGain: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private splashBuffer: AudioBuffer | null = null
  private atmosphere: AtmosphereId = 'clear'
  private muted = false
  private lastSplashAt = 0

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.42
      this.master.connect(this.ctx.destination)
      this.buildBuffers(this.ctx)
      this.startAmbience(this.ctx)
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private buildBuffers(ctx: AudioContext): void {
    const ambLen = Math.floor(ctx.sampleRate * 2.5)
    const ambBuf = ctx.createBuffer(1, ambLen, ctx.sampleRate)
    const ambData = ambBuf.getChannelData(0)
    let prev = 0
    for (let i = 0; i < ambLen; i++) {
      const white = Math.random() * 2 - 1
      prev = prev * 0.62 + white * 0.38
      ambData[i] = prev * 0.55
    }
    this.noiseBuffer = ambBuf

    const splLen = Math.floor(ctx.sampleRate * 0.26)
    const splBuf = ctx.createBuffer(1, splLen, ctx.sampleRate)
    const splData = splBuf.getChannelData(0)
    for (let i = 0; i < splLen; i++) {
      const env = (1 - i / splLen) ** 1.9
      splData[i] = (Math.random() * 2 - 1) * env * 0.7
    }
    this.splashBuffer = splBuf
  }

  private startAmbience(ctx: AudioContext): void {
    if (!this.master || !this.noiseBuffer) return
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    src.loop = true

    const preset = AMBIENCE_PRESETS[this.atmosphere]
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = preset.freq
    filter.Q.value = preset.q

    const gain = ctx.createGain()
    gain.gain.value = preset.gain

    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    src.start()

    this.ambienceFilter = filter
    this.ambienceGain = gain
  }

  setAtmosphere(atm: AtmosphereId): void {
    this.atmosphere = atm
    if (!this.ctx || !this.ambienceFilter || !this.ambienceGain) return
    const preset = AMBIENCE_PRESETS[atm]
    const now = this.ctx.currentTime
    this.ambienceFilter.frequency.setTargetAtTime(preset.freq, now, 0.35)
    this.ambienceFilter.Q.setTargetAtTime(preset.q, now, 0.35)
    this.ambienceGain.gain.setTargetAtTime(preset.gain, now, 0.4)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.08)
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  private pluck(freq: number, delay = 0, duration = 1.35, volume = 0.2): void {
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime + delay

    const osc = ctx.createOscillator()
    const overtone = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, now)
    overtone.type = 'sine'
    overtone.frequency.setValueAtTime(freq * 2, now)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(freq * 4.2, now)
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.15), now + duration)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0006, now + duration)

    osc.connect(filter)
    overtone.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)

    osc.start(now)
    overtone.start(now)
    osc.stop(now + duration + 0.05)
    overtone.stop(now + duration + 0.05)
  }

  playGlyph(index: number, multiplier = 1): void {
    const base = PENTATONIC[index % PENTATONIC.length]
    this.pluck(base, 0, 1.35, 0.21)
    if (multiplier >= 2) {
      this.pluck(base * 1.5, 0.055, 1.0, 0.11)
    }
    if (multiplier >= 3) {
      this.pluck(base * 2, 0.11, 1.1, 0.09)
    }
  }

  /** Crisp ascending grace note on cleanly leaping a boulder/reef or ducking under a branch/squall */
  playDodge(multiplier = 1): void {
    const base = multiplier >= 2 ? 587.33 : 493.88
    this.pluck(base, 0, 0.55, 0.13)
    this.pluck(base * 1.25, 0.045, 0.72, 0.12)
  }

  /** Swift ink-wind burst for 「清风疾掠」 dash */
  playDash(): void {
    this.pluck(440.0, 0, 0.55, 0.15)
    this.pluck(659.25, 0.04, 0.75, 0.16)
    this.pluck(880.0, 0.085, 0.9, 0.12)
  }

  /** Buoyant spring-hop tone for 「凌波借力」 platform bounce */
  playBounce(): void {
    this.pluck(587.33, 0, 0.5, 0.14)
    this.pluck(739.99, 0.05, 0.7, 0.13)
  }

  /** Soft pensive tone when brushing a decoy draft character in 「飞花辨字」 */
  playForkWrong(): void {
    this.pluck(369.99, 0, 0.7, 0.15)
    this.pluck(293.66, 0.09, 0.95, 0.14)
  }

  /** Warm jade chime triad on discovering a real-painting 「画中奇遇」 */
  playWonder(): void {
    this.pluck(440.0, 0, 1.3, 0.16)
    this.pluck(587.33, 0.09, 1.5, 0.16)
    this.pluck(880.0, 0.18, 1.8, 0.17)
  }

  /** Soft wooden/water knock on stumbling into an obstacle (tactile yet never harsh) */
  playStumble(isWater: boolean): void {
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(isWater ? 150 : 175, now)
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.18)
    gain.gain.setValueAtTime(0.24, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2)
    osc.connect(gain).connect(this.master)
    osc.start(now)
    osc.stop(now + 0.22)

    if (isWater) this.playOar(1.0)
  }

  /** Airy ascending pentatonic shimmer when catching a mountain mist updraft */
  playUpdraft(): void {
    this.pluck(440.0, 0, 0.8, 0.09)
    this.pluck(587.33, 0.06, 0.95, 0.1)
    this.pluck(880.0, 0.13, 1.15, 0.09)
  }

  playSwitch(step = 0): void {
    this.pluck(PENTATONIC[(step + 2) % 5], 0, 0.9, 0.14)
  }

  playEnter(): void {
    this.pluck(293.66, 0, 1.8, 0.18)
    this.pluck(440.0, 0.14, 2.0, 0.17)
    this.pluck(587.33, 0.28, 2.2, 0.19)
  }

  playWind(): void {
    this.pluck(587.33, 0, 1.1, 0.12)
    this.pluck(739.99, 0.09, 1.3, 0.11)
  }

  playRipple(): void {
    this.pluck(659.25 + Math.random() * 14, 0, 0.75, 0.09)
  }

  playOar(intensity = 0.65): void {
    const ctx = this.ensure()
    if (!ctx || !this.master || !this.splashBuffer) return
    const nowMs = performance.now()
    if (nowMs - this.lastSplashAt < 220) return
    this.lastSplashAt = nowMs

    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.splashBuffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(480 + intensity * 260, now)
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.24)
    filter.Q.value = 1.4

    const gain = ctx.createGain()
    gain.gain.value = 0.16 * Math.min(1.1, intensity)

    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    src.start(now)
  }

  playStamp(): void {
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime

    const thud = ctx.createOscillator()
    const thudGain = ctx.createGain()
    thud.type = 'sine'
    thud.frequency.setValueAtTime(140, now)
    thud.frequency.exponentialRampToValueAtTime(58, now + 0.11)
    thudGain.gain.setValueAtTime(0.24, now)
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
    thud.connect(thudGain).connect(this.master)
    thud.start(now)
    thud.stop(now + 0.16)

    this.pluck(440.0, 0.05, 1.6, 0.18)
    this.pluck(587.33, 0.15, 1.9, 0.19)
  }

  /** Expressive poetic-eye alchemy chord: radiant major pentatonic cascade for original, pensive tones for drafts */
  playAlchemy(isOriginal: boolean): void {
    if (isOriginal) {
      const chord = [293.66, 369.99, 440.0, 587.33, 739.99]
      chord.forEach((hz, i) => this.pluck(hz, i * 0.085, 2.2, 0.19))
    } else {
      this.pluck(329.63, 0, 1.35, 0.15)
      this.pluck(293.66, 0.14, 1.5, 0.14)
    }
  }

  playComplete(): void {
    const notes = [293.66, 369.99, 440.0, 587.33, 739.99]
    notes.forEach((hz, i) => this.pluck(hz, i * 0.12, 2.4, 0.19))
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
      this.master = null
      this.ambienceFilter = null
      this.ambienceGain = null
      this.noiseBuffer = null
      this.splashBuffer = null
    }
  }
}
