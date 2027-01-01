let ac, out, muted = false;
export function startSound() {
  if (ac) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = 0.7; out.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = l * 3; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0.11; s.connect(f).connect(g).connect(out); s.start();
}
const note = (f, at = 0, len = 1.2, v = 0.16, type = 'sine') => { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05); };
export const sfx = {
  pick: () => note(420, 0, 0.12, 0.09, 'triangle'), drop: () => note(190, 0, 0.16, 0.14, 'triangle'),
  fit: () => { note(240, 0, 0.1, 0.16, 'square'); note(720, 0.05, 0.3, 0.06); }, mark: () => { note(1046, 0, 0.7, 0.1); note(1568, 0.09, 0.9, 0.07); },
  bell: () => { note(1318, 0, 1.8, 0.16); note(2637, 0, 1.1, 0.05); }, wrong: () => { note(330, 0, 0.5, 0.1, 'triangle'); note(294, 0.22, 0.8, 0.1, 'triangle'); },
  right: (k = 0) => [[523, 659, 784, 1046, 988, 784], [587, 740, 880, 1174, 1108, 880], [659, 830, 988, 1318, 1244, 988]][k % 3].forEach((f, i) => { note(f, i * 0.2, 1.6, 0.12); note(f / 2, i * 0.2, 1.4, 0.05); }),
  mute: () => { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.7; return muted; },
};
