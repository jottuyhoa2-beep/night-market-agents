// Synthesised sound: delta ambience, a monochord melody with bending notes, rain, thunder, effects.
const SCALE = [0, 2, 5, 7, 9]; // a five-note scale common in southern folk songs
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.hostMuted = false;
    this.paused = false;
    try { this.on = localStorage.getItem('rw-sound') !== 'off'; } catch (e) {}
  }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = this.level(); this.master.connect(ctx.destination);
    this.delay = ctx.createDelay(1.5); this.delay.delayTime.value = 0.36;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(wet); wet.connect(this.master);
    this.fx = ctx.createGain(); this.fx.gain.value = 0.9; this.fx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = 0.28; this.music.connect(this.master); this.music.connect(this.delay);
    this.noiseBuf = this.makeNoise(3);
    this.water = this.loopNoise(380, 0.16, 0.09);
    this.rain = this.loopNoise(2600, 0, 0, 'highpass');
    this.wind = this.loopNoise(500, 0, 0.2, 'bandpass');
    this.next = ctx.currentTime + 1;
    this.step = 0;
    this.timer = setInterval(() => this.tickMusic(), 150);
  }
  setOn(v) {
    this.on = v;
    try { localStorage.setItem('rw-sound', v ? 'on' : 'off'); } catch (e) {}
    this.apply();
  }
  level() { return this.on && !this.hostMuted && !this.paused ? 0.85 : 0; }
  apply() { if (this.master) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.1); }
  setHost(muted) { this.hostMuted = muted; this.apply(); }
  setPaused(p) { this.paused = p; this.apply(); }
  makeNoise(sec) {
    const ctx = this.ctx;
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = last * 0.6 + w * 0.4; d[i] = last; }
    return b;
  }
  loopNoise(freq, gain, lfoDepth, type = 'lowpass') {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    if (lfoDepth) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
      const lg = ctx.createGain(); lg.gain.value = lfoDepth;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
    }
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
    return g;
  }
  weather(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(kind === 'storm' ? 0.35 : kind === 'wet' ? 0.09 : 0, t, 1.2);
    this.wind.gain.setTargetAtTime(kind === 'storm' ? 0.4 : 0.0, t, 1.5);
    this.music.gain.setTargetAtTime(kind === 'storm' ? 0.12 : 0.28, t, 1.5);
  }
  // a monochord voice: one sine whose pitch slides into and bends around each note
  pluck(n, t, dur, vol = 0.12, bend = 0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    const o2 = ctx.createOscillator(); o2.type = 'triangle';
    const f = midi(n);
    o.frequency.setValueAtTime(f * 0.97, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    if (bend) o.frequency.setTargetAtTime(f * Math.pow(2, bend / 12), t + dur * 0.4, dur * 0.25);
    o2.frequency.value = f * 2;
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5;
    const vg = ctx.createGain(); vg.gain.value = f * 0.006;
    vib.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.music);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + 0.05); }
  }
  tickMusic() {
    const ctx = this.ctx;
    while (this.next < ctx.currentTime + 0.5) {
      const t = this.next;
      const phrase = Math.floor(this.step / 16) % 4;
      const pos = this.step % 16;
      if (pos % 2 === 0 && Math.random() < 0.55) {
        const deg = Math.floor(Math.random() * 5) + (phrase === 2 ? 1 : 0);
        const oct = Math.random() < 0.25 ? 12 : 0;
        const n = 62 + SCALE[deg % 5] + 12 * Math.floor(deg / 5) + oct;
        const bend = Math.random() < 0.3 ? (Math.random() < 0.5 ? 2 : -1) : 0;
        this.pluck(n, t, 1.6, 0.1, bend);
      }
      if (pos === 0) this.pluck(38 + SCALE[phrase % 5], t, 3.5, 0.08);
      // insects and birds now and then
      if (Math.random() < 0.06) this.chirp(t);
      this.step++;
      this.next += 0.3;
    }
  }
  chirp(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain();
    const f = 2400 + Math.random() * 1800;
    for (let k = 0; k < 3; k++) {
      o.frequency.setValueAtTime(f, t + k * 0.09);
      o.frequency.exponentialRampToValueAtTime(f * 1.3, t + k * 0.09 + 0.05);
    }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.015, t + 0.01); g.gain.linearRampToValueAtTime(0, t + 0.3);
    o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + 0.32);
  }
  burst(freq, dur, vol, type = 'lowpass') {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.fx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  thunder() { this.burst(160, 3.5, 0.9); setTimeout(() => this.burst(90, 2.5, 0.6), 250); }
  wave() { this.burst(700, 2.2, 0.5, 'bandpass'); }
  plant() { this.burst(900, 0.15, 0.25, 'bandpass'); if (this.ctx) this.pluck(74, this.ctx.currentTime, 0.5, 0.06); }
  build() { this.burst(300, 0.2, 0.5); }
  nope() { this.burst(120, 0.25, 0.5); }
  coin() { if (this.ctx) { const t = this.ctx.currentTime; this.pluck(81, t, 0.4, 0.07); this.pluck(86, t + 0.08, 0.5, 0.07); } }
  sad() { if (this.ctx) { const t = this.ctx.currentTime; [62, 60, 57].forEach((n, i) => this.pluck(n, t + i * 0.35, 1.4, 0.1, -1)); } }
  happy() { if (this.ctx) { const t = this.ctx.currentTime; [62, 64, 67, 69, 74].forEach((n, i) => this.pluck(n, t + i * 0.14, 1.2, 0.09)); } }
}
