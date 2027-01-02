import { generate } from '../src/core/generate.js';
const cfgs = {
  a: { w: 6, h: 6, lights: [7], mirrors: 2, rocks: 3, ships: 1 },
  b: { w: 7, h: 7, lights: [7], mirrors: 3, rocks: 5, ships: 1, rotors: 1 },
  c: { w: 7, h: 7, lights: [7, 7], mirrors: 3, rocks: 4, filters: [1, 4], ships: 2, needColors: 2 },
  d: { w: 7, h: 7, lights: [7], mirrors: 3, prisms: 2, rocks: 5, filters: [3, 6], ships: 3, needColors: 2 },
  e: { w: 8, h: 8, lights: [7, 7], mirrors: 4, prisms: 1, rocks: 6, filters: [5, 3], pools: 1, ships: 3 },
};
for (const [n, c] of Object.entries(cfgs)) {
  let t = Date.now(), ok = 0, stats = [];
  for (let s = 1; s <= 10; s++) { const l = generate(c, s * 7919 + 3); if (l) { ok++; stats.push(`${l.par}/${l.solCount}/${l.nodes}`); } }
  console.log(n, ok, Date.now() - t, 'ms', stats.join(' '));
}
