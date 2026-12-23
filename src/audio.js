export class Sound {
  constructor() { this.vS = .8; this.vM = .5; this.on = false; }
  start() {
    if (this.on) { this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(), m = this.master = c.createDynamicsCompressor(); m.connect(c.destination); this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(m); this.mus.connect(m); this.vol();
    const b = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l).connect(g).connect(this.sfx); s.start(0, Math.random()); return { f: l.frequency, g: g.gain }; };
    this.wind = loop('bandpass', 500, .6); this.slide = loop('lowpass', 900, .3); this.carve = loop('bandpass', 2600, .9);
    this.next = c.currentTime + .1; this.step = 0; this.on = true;
  }
  vol() { if (!this.ctx) return; this.sfx.gain.value = this.vS; this.mus.gain.value = this.vM * .55; }
  drive(sp, ground, turn, ice, active) {
    if (!this.on) return; const t = this.ctx.currentTime, k = active ? 1 : 0, s = Math.min(1.3, sp / 40), S = (p, v) => p.setTargetAtTime(v, t, .08);
    S(this.wind.g, k * (.02 + s * s * .5)); S(this.wind.f, 260 + s * 1100); S(this.slide.g, k * ground * Math.min(1, sp / 12) * (ice ? .07 : .2)); S(this.slide.f, 420 + s * 1500 + (ice ? 2600 : 0)); S(this.carve.g, k * ground * turn * s * (ice ? .03 : .26));
  }
  tone(f, d, type = 'sine', v = .2, t0 = 0, f2, dest) { if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(dest || this.sfx); o.start(t); o.stop(t + d + .02); }
  hiss(d, f, v, type = 'lowpass', t0 = 0, dest, f2) { if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; l.type = type; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(l).connect(g).connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + d); }
  coin(n) { const f = 988 * 2 ** (Math.min(n, 10) / 12); this.tone(f, .1, 'triangle', .16); this.tone(f * 1.5, .3, 'triangle', .16, .06); }
  jump() { this.hiss(.35, 500, .35, 'bandpass', 0, null, 2600); }
  land(k) { this.hiss(.35, 700, .25 + k * .5); this.tone(95, .22, 'sine', .25 + k * .4, 0, 40); }
  crash() { this.hiss(.7, 1600, .8, 'lowpass', 0, null, 200); this.tone(130, .4, 'sawtooth', .3, 0, 35); }
  smash() { this.hiss(.4, 2200, .55, 'lowpass', 0, null, 400); this.tone(420, .12, 'square', .07, 0, 180); }
  check() { [659, 831, 988].forEach((f, i) => this.tone(f, .3, 'triangle', .2, i * .08)); }
  trick(n) { [523, 659, 784, 1047].slice(0, 2 + n).forEach((f, i) => this.tone(f, .22, 'square', .07, i * .06)); }
  boost() { this.hiss(.8, 300, .5, 'bandpass', 0, null, 3400); this.tone(110, .6, 'sawtooth', .12, 0, 420); }
  beep(go) { this.tone(go ? 1175 : 587, go ? .5 : .16, 'triangle', .28); }
  jingle() { let t = 0; for (const [f, d] of [[659, 1], [659, 1], [659, 2], [659, 1], [659, 1], [659, 2], [659, 1], [784, 1], [523, 1.5], [587, .5], [659, 3]]) { this.tone(f, .16 * d + .12, 'triangle', .17, t); this.tone(f * 2, .1, 'sine', .07, t); this.hiss(.05, 7000, .05, 'highpass', t); t += .17 * d; } }
  click() { this.tone(720, .05, 'triangle', .1); }
  finish() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .5, 'triangle', .2, i * .11)); }
  music(energy) {
    if (!this.on || this.vM <= 0) { if (this.on) this.next = this.ctx.currentTime + .1; return; } const c = this.ctx, sp = 60 / 112 / 4; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    const CH = [[45, 57, 60, 64, 71], [41, 57, 60, 65, 72], [48, 55, 60, 64, 74], [43, 55, 59, 62, 69]], hz = n => 440 * 2 ** ((n - 69) / 12);
    while (this.next < c.currentTime + .15) {
      const t = this.next - c.currentTime, s = this.step % 16, bar = (this.step / 16 | 0) % 8, ch = CH[(bar / 2 | 0)], D = this.mus;
      if (s === 0) for (const n of ch.slice(1)) { const o = c.createOscillator(), o2 = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = o2.type = 'sawtooth'; o.frequency.value = hz(n); o2.frequency.value = hz(n) * 1.006; l.type = 'lowpass'; l.frequency.value = 500 + energy * 1100; g.gain.setValueAtTime(0, this.next); g.gain.linearRampToValueAtTime(.035, this.next + .4); g.gain.linearRampToValueAtTime(0, this.next + sp * 17); o.connect(l); o2.connect(l); l.connect(g).connect(D); o.start(this.next); o2.start(this.next); o.stop(this.next + sp * 17); o2.stop(this.next + sp * 17); }
      if ([0, 6, 10].includes(s)) this.tone(hz(ch[0] - 0), .26, 'triangle', .3, t, null, D);
      if (energy > .12 && s % 4 === 0) { this.tone(130, .2, 'sine', .55, t, 42, D); }
      if (energy > .12 && s % 8 === 4) this.hiss(.16, 1700, .2, 'bandpass', t, D);
      if (energy > .35 && s % 2 === 0) this.hiss(.045, 7500, .1, 'highpass', t, D);
      const ar = [1, 3, 2, 4, 3, 1, 4, 2]; if (s % 2 === 0 || energy > .7) this.tone(hz(ch[ar[(this.step >> (energy > .7 ? 0 : 1)) % 8]] + 12), .22, 'triangle', .05 + .05 * energy, t, null, D);
      this.next += sp; this.step++;
    }
  }
}
