import { trace, buildMap, isFree, key, emptyState } from './beam.js';

// Depth-first search over piece placements. A piece only matters if a beam
// crosses its cell, so candidates are the free cells the current beams light.
// Returns the smallest number of pieces that solves the level (with rotor
// settings) and one solution, plus how many distinct solutions exist at that size.
export function solve(level, opts = {}) {
  const map = buildMap(level);
  const inv = level.inv || {};
  const maxDepth = Math.min(opts.maxDepth ?? 6, (inv.mirror || 0) + (inv.prism || 0));
  const nodeLimit = opts.nodeLimit ?? 400000;
  const countLimit = opts.countLimit ?? 50;
  const rotorKeys = level.entities.filter((e) => e.t === 'rotor').map((e) => key(e.x, e.y));
  const rotorCombos = [];
  for (let m = 0; m < 1 << rotorKeys.length; m++) {
    const r = new Map();
    rotorKeys.forEach((k, i) => r.set(k, (m >> i) & 1));
    rotorCombos.push(r);
  }
  let nodes = 0;
  let aborted = false;

  for (let depth = 0; depth <= maxDepth; depth++) {
    const found = [];
    const seenSets = new Set();
    for (const rotors of rotorCombos) {
      const state = { placed: new Map(), rotors };
      const rec = (left, mir, pri) => {
        if (aborted || found.length >= countLimit) return;
        if (++nodes > nodeLimit) { aborted = true; return; }
        const t = trace(level, state, map);
        if (left === 0) {
          if (t.solved) {
            const sig = sigOf(state);
            if (!seenSets.has(sig)) { seenSets.add(sig); found.push(snapshot(state)); }
          }
          return;
        }
        // prune: a ship that received a wrong colour can still be fixed only by
        // changing beams, so we cannot prune exactly; keep the search complete.
        const cands = [...t.lit].filter((k) => {
          const [x, y] = k.split(',').map(Number);
          return isFree(level, map, state.placed, x, y);
        });
        for (const k of cands) {
          const opts2 = [];
          if (mir > 0) opts2.push({ t: 'mirror', o: 0 }, { t: 'mirror', o: 1 });
          if (pri > 0) opts2.push({ t: 'prism' });
          for (const p of opts2) {
            state.placed.set(k, p);
            const sig = 'v' + depth + sigOf(state) + (left - 1);
            if (!visited.has(sig)) {
              visited.add(sig);
              rec(left - 1, mir - (p.t === 'mirror'), pri - (p.t === 'prism'));
            }
            state.placed.delete(k);
          }
        }
      };
      const visited = new Set();
      rec(depth, inv.mirror || 0, inv.prism || 0);
    }
    if (found.length) return { par: depth, solutions: found, count: found.length, nodes, aborted };
    if (aborted) return { par: null, solutions: [], count: 0, nodes, aborted };
  }
  return { par: null, solutions: [], count: 0, nodes, aborted };
}

function sigOf(state) {
  const parts = [];
  for (const [k, p] of state.placed) parts.push(k + (p.t === 'mirror' ? 'm' + p.o : 'p'));
  parts.sort();
  let r = '';
  for (const [k, o] of state.rotors) r += k + ':' + o + ';';
  return parts.join('|') + '#' + r;
}

function snapshot(state) {
  return { placed: new Map(state.placed), rotors: new Map(state.rotors) };
}

// A hint: from a known solution, find the piece the player is missing or has wrong.
export function hint(level, state, solution) {
  const map = buildMap(level);
  // wrong pieces first
  for (const [k, p] of state.placed) {
    const s = solution.placed.get(k);
    if (!s) return { kind: 'remove', k };
    if (s.t !== p.t || (s.t === 'mirror' && s.o !== p.o)) return { kind: 'set', k, p: s };
  }
  for (const [k, o] of solution.rotors) {
    const cur = state.rotors.get(k) ?? map.get(k).o;
    if (cur !== o) return { kind: 'rotor', k, o };
  }
  for (const [k, p] of solution.placed) {
    if (!state.placed.has(k)) return { kind: 'set', k, p };
  }
  return null;
}

export { emptyState };
