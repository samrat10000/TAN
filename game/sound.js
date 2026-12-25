// All sound is synthesised: wind, fire, footsteps, and a slow music box that improvises its own tune.
export class Sound {
  constructor() { this.on = this.tune = true }
  start() {
    if (this.ctx) return this.ctx.resume()
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = noise.getChannelData(0); let b = 0
    for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .03; d[i] = b * 7 }
    this.noise = noise; this.master = c.createGain(); this.master.gain.value = this.on ? .8 : 0; this.master.connect(c.destination)
    this.village = c.createGain(); this.village.gain.value = this.tune ? 1 : 0; this.village.connect(this.master)
    const loop = (type, freq, q, gain) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain; s.connect(f).connect(g).connect(this.village); s.start(); return {f, g} }
    this.wind = loop('bandpass', 340, .7, .11); this.fire = loop('bandpass', 900, .5, 0)
    this.echo = c.createDelay(1); this.echo.delayTime.value = .42; const fb = c.createGain(); fb.gain.value = .36; this.echo.connect(fb).connect(this.echo); this.echo.connect(this.master)
    this.next = c.currentTime + 1.5; this.degree = 4; this.beat = 0
  }
  toggle(on) { this.on = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? .8 : 0, this.ctx.currentTime, .15) }
  // While a chosen song plays, wind, fire, footsteps and music box all fall silent. Chimes for messages stay.
  hush(quiet) { this.tune = !quiet; if (this.ctx) this.village.gain.setTargetAtTime(quiet ? 0 : 1, this.ctx.currentTime, quiet ? .25 : .9) }
  bell(midi, when, gain = .05) { const c = this.ctx, f = 440 * 2 ** ((midi - 69) / 12); for (const [k, a, l] of [[1, 1, 2.4], [2.76, .28, .9], [5.4, .1, .35]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain * a, when + .006); g.gain.exponentialRampToValueAtTime(.0001, when + l); o.connect(g); g.connect(this.master); g.connect(this.echo); o.start(when); o.stop(when + l + .05) } }
  chime() { if (this.ctx) [0, 4, 7, 11, 14].forEach((n, i) => this.bell(74 + n, this.ctx.currentTime + i * .09, .06)) }
  step(snow, run) { if (!this.ctx || !this.on) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = snow ? 'highpass' : 'bandpass'; f.frequency.value = snow ? 1500 : 520; g.gain.setValueAtTime((snow ? .5 : .3) * (run ? 1.3 : 1), t); g.gain.exponentialRampToValueAtTime(.001, t + (snow ? .16 : .08)); s.connect(f).connect(g).connect(this.village); s.start(t, Math.random() * 2, .2) }
  update(time, fireDistance) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime; this.wind.f.frequency.setTargetAtTime(330 + Math.sin(time * .23) * 130, t, .5); this.fire.g.gain.setTargetAtTime(Math.max(0, 1 - fireDistance / 7) ** 2 * (.13 + (Math.random() < .12 ? .35 : 0)), t, .03)
    if (!this.tune) this.next = Math.max(this.next, t + 1) // A chosen song replaces the music box
    while (this.next < t + .3) { const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83], strong = this.beat % 8 === 0; if (strong) this.bell([50, 55, 47, 57][(this.beat / 8 | 0) % 4], this.next, .045); if (strong || Math.random() < .52) { this.degree = Math.max(0, Math.min(9, this.degree + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0])); this.bell(scale[this.degree], this.next, .032) } this.beat++; this.next += .46 }
  }
}
