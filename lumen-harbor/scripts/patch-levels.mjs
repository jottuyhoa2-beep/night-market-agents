import { readFileSync, writeFileSync } from 'node:fs';
import { generate, serializeState } from '../src/core/generate.js';
import { solve } from '../src/core/solver.js';
import { trace, emptyState } from '../src/core/beam.js';
const f = new URL('../src/levels.json', import.meta.url);
const ch = JSON.parse(readFileSync(f));
const finish = (l) => {
  const r = solve(l, { maxDepth: 6, nodeLimit: 2e6 });
  if (r.par === null) throw new Error('unsolvable');
  if (trace(l, emptyState()).solved) throw new Error('trivial');
  l.par = r.par; l.solCount = r.count; l.nodes = r.nodes; l.solution = serializeState(r.solutions[0]);
  return l;
};
// hand-made first night: one mirror, one boat, a rock that stops the beam
ch[0].levels[0] = finish({ w: 5, h: 5, inv: { mirror: 1, prism: 0 }, entities: [
  { t: 'light', x: 0, y: 2, d: 1, c: 7 },
  { t: 'rock', x: 3, y: 2 }, { t: 'rock', x: 4, y: 0 },
  { t: 'ship', x: 2, y: 4, c: 7 },
] });
const fills = {
  '3,5': { w: 8, h: 8, lights: [7, 7], mirrors: 3, prisms: 1, pools: 2, filters: [1, 4], ships: 2, needColors: 2, rocks: 6, nodeLimit: 300000 },
  '3,7': { w: 9, h: 9, lights: [7, 7], mirrors: 4, prisms: 1, pools: 2, filters: [1, 2, 4, 3], ships: 3, needColors: 2, rocks: 7, nodeLimit: 400000 },
};
for (const [k, cfg] of Object.entries(fills)) {
  const [ci, li] = k.split(',').map(Number);
  if (ch[ci].levels[li]) continue;
  let best = null;
  const t0 = Date.now();
  for (let s = 0; s < 300 && Date.now() - t0 < 240000; s++) {
    const l = generate(cfg, 424242 + s * 131 + ci * 7 + li);
    if (l && (!best || l.solCount < best.solCount || (l.solCount === best.solCount && l.nodes > best.nodes))) best = l;
    if (best && Date.now() - t0 > 90000) break;
  }
  console.log(k, best ? `par=${best.par} sols=${best.solCount} nodes=${best.nodes}` : 'FAIL');
  ch[ci].levels[li] = best;
}
writeFileSync(f, JSON.stringify(ch));
console.log(ch.map((c) => c.levels.map((l) => (l ? l.par : 'X')).join(' ')).join('\n'));
