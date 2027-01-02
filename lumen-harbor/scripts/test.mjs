// Checks every shipped level: its stored solution lights every boat, the empty
// board does not, and the solver agrees on par.
import { readFileSync } from 'node:fs';
import { trace, emptyState } from '../src/core/beam.js';
import { deserializeState } from '../src/core/generate.js';
const ch = JSON.parse(readFileSync(new URL('../src/levels.json', import.meta.url)));
let n = 0, bad = 0;
ch.forEach((c, ci) => c.levels.forEach((l, li) => {
  const id = `${ci + 1}-${li + 1}`;
  if (!l) { console.log(id, 'MISSING'); bad++; return; }
  n++;
  const s = deserializeState(l.solution);
  const used = { mirror: 0, prism: 0 };
  for (const p of s.placed.values()) used[p.t]++;
  const errs = [];
  if (!trace(l, s).solved) errs.push('solution fails');
  if (trace(l, emptyState()).solved) errs.push('solved when empty');
  if (used.mirror > (l.inv.mirror || 0) || used.prism > (l.inv.prism || 0)) errs.push('solution over inventory');
  if (s.placed.size !== l.par) errs.push('par mismatch');
  if (errs.length) { bad++; console.log(id, errs.join(', ')); }
}));
console.log(`${n} levels checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
