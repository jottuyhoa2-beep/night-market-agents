// All sound is synthesised with WebAudio: sea, a slow music box tune, and effects.
const PENTA = [0, 2, 4, 7, 9];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.hostMuted = false;
    this.paused = false;
    try { this.on = localStorage.getItem('lh-sound') !== 'off'; } catch (e) {}
  }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.level();
    this.master.connect(ctx.destination);
    // a simple echo for space
    this.delay = ctx.createDelay(1.5);
    this.delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2400;
    this.delay.connect(damp); damp.connect(fb); fb.connect(this.delay); damp.connect(wet); wet.connect(this.master);
    this.fx = ctx.createGain(); this.fx.gain.value = 0.9; this.fx.connect(this.master); this.fx.connect(this.delay);
    this.music = ctx.createGain(); this.music.gain.value = 0.32; this.music.connect(this.master); this.music.connect(this.delay);
    this.sea();
    this.nextNote = ctx.currentTime + 0.5;
    this.step = 0;
    this.timer = setInterval(() => this.schedule(), 120);
  }
  setOn(v) {
    this.on = v;
    try { localStorage.setItem('lh-sound', v ? 'on' : 'off'); } catch (e) {}
    this.apply();
  }  level() { return this.on && !this.hostMuted && !this.paused ? 0.8 : 0; }
  apply() { if (this.master) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.1); }
  setHost(m) { this.hostMuted = m; this.apply(); }
  setPaused(p) { this.paused = p; this.apply(); }

  sea() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = ctx.createGain(); g.gain.value = 0.22;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
    const lg = ctx.createGain(); lg.gain.value = 0.12;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
  }
  // slow pentatonic tune over a soft pad, so the night never feels empty
  schedule() {
    const ctx = this.ctx;
    while (this.nextNote < ctx.currentTime + 0.4) {
      const t = this.nextNote;
      const bar = Math.floor(this.step / 8);
      const roots = [57, 53, 60, 55];
      const root = roots[bar % 4];
      if (this.step % 8 === 0) this.pad(root, t, 3.6);
      if (Math.random() < (this.step % 2 === 0 ? 0.55 : 0.2)) {
        const n = 69 + PENTA[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0);
        this.bell(midi(n), t, 0.08, this.music, 1.6);
      }
      this.step++;
      this.nextNote += 0.48;
    }
  }
  pad(root, t, dur) {
    const ctx = this.ctx;
    for (const iv of [0, 7, 16]) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.value = midi(root - 12 + iv); o.detune.value = det;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 1.2); g.gain.linearRampToValueAtTime(0, t + dur);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
        o.connect(f); f.connect(g); g.connect(this.music);
        o.start(t); o.stop(t + dur + 0.1);
      }
    }
  }
  bell(freq, t, vol, out = this.fx, dur = 1.2) {
    const ctx = this.ctx;
    for (const [mult, v] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / mult);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  knock(freq = 300, vol = 0.35) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.fx); s.start(t);
  }
  place() { this.knock(420, 0.5); if (this.ctx) this.bell(midi(81), this.ctx.currentTime, 0.04, this.fx, 0.4); }
  turn() { this.knock(900, 0.3); }
  remove() { this.knock(200, 0.5); }
  nope() { this.knock(120, 0.6); }
  shipLit(i) { if (this.ctx) this.bell(midi(72 + PENTA[i % 5] + 12 * Math.floor(i / 5)), this.ctx.currentTime, 0.14, this.fx, 2.2); }
  win() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(midi(69 + n), t + i * 0.11, 0.12, this.fx, 2.6));
  }
}
