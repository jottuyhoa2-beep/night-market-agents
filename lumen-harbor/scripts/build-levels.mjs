import { writeFileSync } from 'node:fs';
import { generate } from '../src/core/generate.js';
const C = (o) => ({ rocks: 4, ships: 1, lights: [7], ...o });
const chapters = [
  { name: 'Calm Bay', blurb: 'The fleet is late. Turn the lighthouse beam with mirrors and guide each boat home.', levels: [
    C({ w: 5, h: 5, mirrors: 1, rocks: 1, pick: 'easy' }),
    C({ w: 5, h: 5, mirrors: 2, rocks: 2, pick: 'easy' }),
    C({ w: 6, h: 6, mirrors: 1, rotors: 1, rocks: 3, pick: 'easy' }),
    C({ w: 6, h: 6, mirrors: 2, rocks: 4, fixed: 1 }),
    C({ w: 6, h: 6, mirrors: 3, rocks: 4 }),
    C({ w: 7, h: 7, mirrors: 3, rotors: 2, rocks: 5 }),
    C({ w: 7, h: 7, lights: [7, 7], mirrors: 3, ships: 2, rocks: 5 }),
    C({ w: 7, h: 7, lights: [7, 7], mirrors: 4, ships: 2, rotors: 1, rocks: 6 }),
  ] },
  { name: 'Lantern Glass', blurb: 'Coloured glass buoys keep only part of the light. Each sail needs its own colour.', levels: [
    C({ w: 6, h: 6, mirrors: 1, filters: [1], rocks: 2, shipColorsAny: [1], pick: 'easy' }),
    C({ w: 6, h: 6, lights: [7, 7], mirrors: 2, filters: [1, 4], ships: 2, needColors: 2, rocks: 3, pick: 'easy' }),
    C({ w: 7, h: 7, mirrors: 2, filters: [3, 6], rocks: 4, shipColorsAny: [2] }),
    C({ w: 7, h: 7, lights: [7, 7], mirrors: 3, filters: [1, 2, 4], ships: 2, needColors: 2, rocks: 4 }),
    C({ w: 7, h: 7, lights: [5, 6], mirrors: 3, filters: [3], ships: 2, needColors: 2, rocks: 4 }),
    C({ w: 7, h: 7, lights: [7, 7], mirrors: 3, filters: [3, 6, 5], rotors: 1, ships: 2, needColors: 2, rocks: 4 }),
    C({ w: 8, h: 8, lights: [7, 7], mirrors: 4, filters: [1, 2, 4, 3], ships: 2, needColors: 2, rocks: 6 }),
    C({ w: 8, h: 8, lights: [7, 7, 7], mirrors: 4, filters: [1, 4, 3], ships: 3, needColors: 3, rocks: 6 }),
  ] },
  { name: 'Prism Reef', blurb: 'Crystal prisms split one beam in two. Two colours on one sail mix together.', levels: [
    C({ w: 6, h: 6, mirrors: 1, prisms: 1, ships: 2, rocks: 3, pick: 'easy' }),
    C({ w: 6, h: 6, mirrors: 2, prisms: 1, ships: 2, rocks: 3 }),
    C({ w: 7, h: 7, mirrors: 2, prisms: 1, filters: [1, 4], ships: 2, needColors: 2, rocks: 4 }),
    C({ w: 7, h: 7, mirrors: 3, prisms: 1, rotors: 1, ships: 2, rocks: 5 }),
    C({ w: 7, h: 7, mirrors: 2, prisms: 2, ships: 3, rocks: 5 }),
    C({ w: 7, h: 7, mirrors: 3, prisms: 1, filters: [1, 4], ships: 1, shipColorsAny: [5], mixShip: true, rocks: 4 }),
    C({ w: 8, h: 8, mirrors: 3, prisms: 2, filters: [3, 6], ships: 3, needColors: 2, rocks: 6 }),
    C({ w: 8, h: 8, mirrors: 3, prisms: 2, filters: [1, 2, 4], ships: 2, shipColorsAny: [3, 5, 6], mixShip: true, rocks: 6, nodeLimit: 300000, tries: 400, time: 300000 }),
  ] },
  { name: 'Whirlpool Night', blurb: 'Whirlpools swallow the light and send it out of their twin. The last boats are far out.', levels: [
    C({ w: 6, h: 6, mirrors: 1, pools: 1, rocks: 3, pick: 'easy' }),
    C({ w: 7, h: 7, mirrors: 2, pools: 1, rotors: 1, rocks: 5 }),
    C({ w: 7, h: 7, mirrors: 2, prisms: 1, pools: 1, ships: 2, rocks: 5 }),
    C({ w: 7, h: 7, lights: [7, 7], mirrors: 3, pools: 2, filters: [1, 4], ships: 2, needColors: 2, rocks: 4 }),
    C({ w: 8, h: 8, mirrors: 3, prisms: 1, pools: 1, filters: [3, 6], ships: 2, needColors: 2, rocks: 6 }),
    C({ w: 8, h: 8, mirrors: 3, prisms: 1, pools: 2, filters: [1, 4], ships: 2, shipColorsAny: [5], mixShip: true, rocks: 6, nodeLimit: 300000, tries: 400, time: 300000 }),
    C({ w: 8, h: 8, lights: [7, 7], mirrors: 4, prisms: 1, pools: 1, filters: [1, 2, 4], ships: 3, needColors: 2, rocks: 6 }),
    C({ w: 9, h: 9, lights: [7, 7], mirrors: 4, prisms: 2, pools: 2, filters: [1, 2, 4, 3], ships: 3, needColors: 2, rocks: 7, tries: 400, nodeLimit: 400000, time: 400000 }),
  ] },
];
const out = [];
let n = 0;
for (const ch of chapters) {
  const levels = [];
  for (const cfg of ch.levels) {
    n++;
    const cands = [];
    const tries = cfg.tries || 40;
    const t0 = Date.now();
    for (let s = 0; s < tries && Date.now() - t0 < (cfg.time || 60000); s++) {
      const l = generate(cfg, n * 100003 + s * 977 + 11);
      if (l) cands.push(l);
    }
    if (!cands.length) { console.log('FAIL level', n); levels.push(null); continue; }
    // score: fewer solutions and more search = harder
    cands.forEach((l) => (l.score = Math.log(l.nodes + 1) - 1.2 * Math.log(l.solCount)));
    cands.sort((a, b) => a.score - b.score);
    const l = cfg.pick === 'easy' ? cands[Math.floor(cands.length * 0.4)] : cands[cands.length - 1];
    delete l.score;
    console.log(n, ch.name, `cands=${cands.length} par=${l.par} sols=${l.solCount} nodes=${l.nodes}`, Date.now() - t0, 'ms');
    levels.push(l);
  }
  out.push({ name: ch.name, blurb: ch.blurb, levels });
}
writeFileSync(new URL('../src/levels.json', import.meta.url), JSON.stringify(out));
