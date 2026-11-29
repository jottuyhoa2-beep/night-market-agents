import { trace, buildMap, isFree, key, DX, DY, emptyState } from './beam.js';
import { solve } from './solver.js';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const pick = (r, a) => a[Math.floor(r() * a.length)];

// cfg: { w,h, lights:[colour...], mirrors, prisms, rocks, filters:[colour...],
//        rotors, fixed, pools, ships, minPar }
export function generate(cfg, seed) {
  const r = rng(seed);
  for (let attempt = 0; attempt < 400; attempt++) {
    const lvl = tryOnce(cfg, r);
    if (lvl) return lvl;
  }
  return null;
}

function freeCells(level, map) {
  const out = [];
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (!map.has(key(x, y))) out.push([x, y]);
  return out;
}

function tryOnce(cfg, r) {
  const { w, h } = cfg;
  const level = { w, h, entities: [], inv: {} };
  const map = new Map();
  const add = (e) => { level.entities.push(e); map.set(key(e.x, e.y), e); };

  // lighthouses on the border, facing inward
  for (const c of cfg.lights) {
    for (let t = 0; t < 50; t++) {
      const side = Math.floor(r() * 4);
      let x, y, d;
      if (side === 0) { x = 1 + Math.floor(r() * (w - 2)); y = 0; d = 2; }
      else if (side === 1) { x = w - 1; y = 1 + Math.floor(r() * (h - 2)); d = 3; }
      else if (side === 2) { x = 1 + Math.floor(r() * (w - 2)); y = h - 1; d = 0; }
      else { x = 0; y = 1 + Math.floor(r() * (h - 2)); d = 1; }
      if (map.has(key(x, y)) || map.has(key(x + DX[d], y + DY[d]))) continue;
      add({ t: 'light', x, y, d, c });
      break;
    }
  }
  const placeRandom = (mk, interior = true) => {
    for (let t = 0; t < 60; t++) {
      const x = interior ? 1 + Math.floor(r() * (w - 2)) : Math.floor(r() * w);
      const y = interior ? 1 + Math.floor(r() * (h - 2)) : Math.floor(r() * h);
      if (map.has(key(x, y))) continue;
      add(mk(x, y));
      return true;
    }
    return false;
  };
  for (let i = 0; i < (cfg.rocks || 0); i++) placeRandom((x, y) => ({ t: 'rock', x, y }), false);
  for (const c of cfg.filters || []) placeRandom((x, y) => ({ t: 'filter', x, y, c }));
  for (let i = 0; i < (cfg.rotors || 0); i++) placeRandom((x, y) => ({ t: 'rotor', x, y, o: Math.floor(r() * 2) }));
  for (let i = 0; i < (cfg.fixed || 0); i++) placeRandom((x, y) => ({ t: 'fixed', x, y, o: Math.floor(r() * 2) }));
  for (let i = 0; i < (cfg.pools || 0); i++) {
    placeRandom((x, y) => ({ t: 'pool', x, y, p: i }));
    placeRandom((x, y) => ({ t: 'pool', x, y, p: i }));
  }

  // random solution
  const state = emptyState();
  for (const e of level.entities) if (e.t === 'rotor') state.rotors.set(key(e.x, e.y), Math.floor(r() * 2));
  let mir = cfg.mirrors || 0, pri = cfg.prisms || 0;
  const want = mir + pri;
  for (let i = 0; i < want; i++) {
    const t = trace(level, state, map);
    const cands = [...t.lit].filter((k) => {
      const [x, y] = k.split(',').map(Number);
      return isFree(level, map, state.placed, x, y);
    });
    if (!cands.length) return null;
    const k = pick(r, cands);
    let p;
    if (pri > 0 && (mir === 0 || r() < pri / (mir + pri))) { p = { t: 'prism' }; pri--; }
    else { p = { t: 'mirror', o: Math.floor(r() * 2) }; mir--; }
    state.placed.set(k, p);
  }
  if (mir || pri) return null;

  // ships at lit cells, preferring cells deep along the beams
  for (let s = 0; s < cfg.ships; s++) {
    const t = trace(level, state, map);
    const cands = [];
    const mask = new Map();
    for (const seg of t.segs) {
      // walk the segment's cells
      const x0 = Math.round(seg.x0), y0 = Math.round(seg.y0);
      const x1 = Math.round(seg.x1), y1 = Math.round(seg.y1);
      const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
      let x = x0, y = y0, n = 0;
      while (n++ < 30) {
        if (isFree(level, map, state.placed, x, y) && !nearLight(level, x, y)) {
          cands.push([x, y]);
          const kk = key(x, y);
          mask.set(kk, (mask.get(kk) || 0) | seg.c);
        }
        if (x === x1 && y === y1) break;
        x += dx; y += dy;
      }
    }
    // only cells not already reached by a previous ship's beam path end
    let uniq = [...new Map(cands.map((c) => [key(c[0], c[1]), c])).values()];
    if (s === 0 && cfg.mixShip) {
      uniq = uniq.filter((c) => cfg.shipColorsAny.includes(mask.get(key(c[0], c[1]))));
      if (!uniq.length) return null;
      const [x, y] = pick(r, uniq);
      add({ t: 'ship', x, y, c: 7 });
      continue;
    }
    if (!uniq.length) return null;
    const [x, y] = pick(r, uniq.slice(Math.floor(uniq.length * 0.3)).length ? uniq.slice(Math.floor(uniq.length * 0.3)) : uniq);
    add({ t: 'ship', x, y, c: 7 });
  }
  const t = trace(level, state, map);
  for (const s of t.ships) {
    if (!s.r) return null;
    s.e.c = s.r;
  }
  if (!trace(level, state, map).solved) return null;
  if (cfg.shipColorsAny && !t.ships.some((s) => cfg.shipColorsAny.includes(s.e.c))) return null;
  if (cfg.minBeam && t.segs.length < cfg.minBeam) return null;
  if ((cfg.needColors || 0) > 0) {
    const colours = new Set(t.ships.map((s) => s.e.c));
    if (colours.size < cfg.needColors) return null;
  }
  // every placed piece must be lit and matter: removing any one must break it
  for (const [k, p] of [...state.placed]) {
    state.placed.delete(k);
    const broken = !trace(level, state, map).solved;
    state.placed.set(k, p);
    if (!broken) return null;
  }
  // rotors must start in a wrong position somewhere, and in solution state they must matter
  for (const e of level.entities) if (e.t === 'rotor') e.o = 1 - state.rotors.get(key(e.x, e.y));

  level.inv = { mirror: cfg.mirrors || 0, prism: cfg.prisms || 0 };
  if (cfg.spare) level.inv.mirror += cfg.spare;
  const res = solve(level, { maxDepth: want, nodeLimit: cfg.nodeLimit ?? 150000, countLimit: 40 });
  if (res.aborted || res.par === null) return null;
  if (res.par < (cfg.minPar ?? want)) return null;
  // trivial if the level is solved without touching anything
  if (trace(level, emptyState(), map).solved) return null;
  level.par = res.par;
  level.solCount = res.count;
  level.nodes = res.nodes;
  level.solution = serializeState(res.solutions[0]);
  return level;
}

function nearLight(level, x, y) {
  return level.entities.some((e) => e.t === 'light' && Math.abs(e.x - x) + Math.abs(e.y - y) <= 1);
}

export function serializeState(s) {
  return {
    placed: [...s.placed].map(([k, p]) => [k, p]),
    rotors: [...s.rotors].map(([k, o]) => [k, o]),
  };
}

export function deserializeState(o) {
  return { placed: new Map(o.placed.map(([k, p]) => [k, { ...p }])), rotors: new Map(o.rotors) };
}
