// Original Interstellar-inspired deep-space ambient engine via Web Audio API.
// Starts muted; activates only after a deliberate user gesture.
class AmbientAudioEngine {
  constructor() {
    this.ctx = null
    this.masterGain = null
    this.chordTimer = null
    this.oscillators = []
    this.isPlaying = false
    this.volume = 0.7
  }

  _targetGain() {
    return Math.max(0.0001, this.volume * 0.34)
  }

  setVolume(value) {
    this.volume = Math.min(1, Math.max(0, Number(value) || 0))
    if (!this.ctx || !this.masterGain || !this.isPlaying) return
    const now = this.ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setTargetAtTime(this._targetGain(), now, 0.04)
  }

  _buildImpulse(ctx, seconds = 2.6) {
    const rate = ctx.sampleRate
    const length = Math.floor(rate * seconds)
    const impulse = ctx.createBuffer(2, length, rate)
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch)
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.4)
      }
    }
    return impulse
  }

  start() {
    if (typeof window === 'undefined' || this.isPlaying) return true
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return false

    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime)

      const filter = this.ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(340, this.ctx.currentTime)
      filter.Q.setValueAtTime(0.9, this.ctx.currentTime)

      const convolver = this.ctx.createConvolver()
      convolver.buffer = this._buildImpulse(this.ctx)

      const wetGain = this.ctx.createGain()
      wetGain.gain.setValueAtTime(0.38, this.ctx.currentTime)

      filter.connect(this.masterGain)
      filter.connect(convolver)
      convolver.connect(wetGain)
      wetGain.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)

      // Sustained organ-like cosmic voices (A1, E2, A2, C3, E3)
      const voices = [
        { freq: 55.0, type: 'sine', vol: 0.14, pan: -0.2 },
        { freq: 82.41, type: 'triangle', vol: 0.08, pan: 0.2 },
        { freq: 110.0, type: 'sine', vol: 0.09, pan: -0.35 },
        { freq: 130.81, type: 'triangle', vol: 0.05, pan: 0.35 },
        { freq: 164.81, type: 'sine', vol: 0.04, pan: 0.0 },
      ]

      voices.forEach((v) => {
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null
        osc.type = v.type
        osc.frequency.setValueAtTime(v.freq, this.ctx.currentTime)
        gain.gain.setValueAtTime(v.vol, this.ctx.currentTime)
        osc.connect(gain)
        if (panner) {
          panner.pan.setValueAtTime(v.pan, this.ctx.currentTime)
          gain.connect(panner)
          panner.connect(filter)
        } else {
          gain.connect(filter)
        }
        osc.start()
        this.oscillators.push(osc)
      })

      // Subtle evolving chord progression
      const chords = [
        [55.0, 82.41, 110.0, 130.81, 164.81], // Am
        [43.65, 87.31, 110.0, 130.81, 174.61], // Fmaj7
        [49.0, 73.42, 98.0, 123.47, 146.83], // G6
        [55.0, 82.41, 110.0, 130.81, 164.81], // Am
      ]
      let step = 0
      this.chordTimer = window.setInterval(() => {
        if (!this.ctx || !this.isPlaying) return
        step = (step + 1) % chords.length
        const target = chords[step]
        const now = this.ctx.currentTime
        this.oscillators.forEach((osc, i) => {
          osc.frequency.exponentialRampToValueAtTime(target[i], now + 3.5)
        })
      }, 6500)
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }

    const now = this.ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
    this.masterGain.gain.exponentialRampToValueAtTime(this._targetGain(), now + 1.1)
    this.isPlaying = true
    return true
  }

  stop() {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return
    const now = this.ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
    this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
    this.isPlaying = false
  }

  toggle() {
    if (this.isPlaying) {
      this.stop()
      return false
    }
    return this.start()
  }
}

export const ambientAudio = new AmbientAudioEngine()
