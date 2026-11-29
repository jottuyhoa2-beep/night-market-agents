// Pure puzzle logic for Lumen Harbor. No DOM, no Three.js: runs in Node too.
//
// Grid coordinates: x grows east, y grows south. Directions: 0=N 1=E 2=S 3=W.
// Colours are RGB bitmasks: 1 red, 2 green, 4 blue, 3 amber, 5 violet, 6 teal, 7 white.

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

export const COLORS = {
  1: { name: 'Red', hex: 0xff4a3d },
  2: { name: 'Green', hex: 0x4dff7a },
  3: { name: 'Amber', hex: 0xffc23d },
  4: { name: 'Blue', hex: 0x4a8dff },
  5: { name: 'Violet', hex: 0xd65cff },
  6: { name: 'Teal', hex: 0x3df0e6 },
  7: { name: 'White', hex: 0xfff4dc },
};

// '/' mirror (o=0) and '\' mirror (o=1)
const SLASH = [1, 0, 3, 2];
const BACK = [3, 2, 1, 0];
export function reflect(o, d) {
  return o === 0 ? SLASH[d] : BACK[d];
}

export const key = (x, y) => x + ',' + y;

// Fixed entity kinds in a level:
//  light {x,y,d,c}   lighthouse, emits colour c toward d, blocks beams
//  rock  {x,y}       blocks
//  ship  {x,y,c}     absorbs, wants exactly colour c (OR of everything it receives)
//  filter{x,y,c}     coloured glass buoy, colour &= c
//  rotor {x,y,o}     fixed mirror the player can turn (o is the starting angle)
//  pool  {x,y,p}     whirlpool, pairs share p; beam leaves the twin in the same direction
//  fixed {x,y,o}     fixed mirror that cannot be turned
// Player pieces (placed on empty sea): mirror {o}, prism {} (splits left + right)

export function buildMap(level) {
  const m = new Map();
  for (const e of level.entities) m.set(key(e.x, e.y), e);
  return m;
}

export function isFree(level, map, placed, x, y) {
  if (x < 0 || y < 0 || x >= level.w || y >= level.h) return false;
  const k = key(x, y);
  return !map.has(k) && !placed.has(k);
}

// state: { placed: Map(key -> {t:'mirror',o}|{t:'prism'}), rotors: Map(key -> o) }
export function trace(level, state, map = buildMap(level)) {
  const segs = []; // {x0,y0,x1,y1,c} in cell units (centres are integers)
  const received = new Map(); // ship key -> colour mask
  const lit = new Set(); // cells a beam passes through (centre)
  const seen = new Set();
  const stack = [];
  for (const e of level.entities) {
    if (e.t === 'light') stack.push({ x: e.x, y: e.y, d: e.d, c: e.c });
  }
  let guard = 0;
  while (stack.length && guard++ < 4000) {
    let { x, y, d, c } = stack.pop();
    let sx = x, sy = y;
    for (;;) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h) {
        // leave the board: draw to the edge and a little beyond
        segs.push({ x0: sx, y0: sy, x1: x + DX[d] * 0.9, y1: y + DY[d] * 0.9, c, out: true });
        break;
      }
      x = nx; y = ny;
      const sk = x + ',' + y + ',' + d + ',' + c;
      if (seen.has(sk)) { segs.push({ x0: sx, y0: sy, x1: x, y1: y, c }); break; }
      seen.add(sk);
      const k = key(x, y);
      lit.add(k);
      const e = map.get(k);
      const p = state.placed.get(k);
      if (p) {
        segs.push({ x0: sx, y0: sy, x1: x, y1: y, c });
        if (p.t === 'mirror') { d = reflect(p.o, d); sx = x; sy = y; continue; }
        if (p.t === 'prism') {
          stack.push({ x, y, d: (d + 1) % 4, c });
          stack.push({ x, y, d: (d + 3) % 4, c });
          break;
        }
      }
      if (!e) continue;
      if (e.t === 'rock' || e.t === 'light') {
        segs.push({ x0: sx, y0: sy, x1: x - DX[d] * 0.45, y1: y - DY[d] * 0.45, c, hit: true });
        break;
      }
      if (e.t === 'ship') {
        segs.push({ x0: sx, y0: sy, x1: x - DX[d] * 0.2, y1: y - DY[d] * 0.2, c, hit: true });
        received.set(k, (received.get(k) || 0) | c);
        break;
      }
      if (e.t === 'filter') {
        const nc = c & e.c;
        segs.push({ x0: sx, y0: sy, x1: x, y1: y, c });
        if (!nc) break;
        c = nc; sx = x; sy = y;
        continue;
      }
      if (e.t === 'rotor' || e.t === 'fixed') {
        const o = e.t === 'rotor' ? (state.rotors.get(k) ?? e.o) : e.o;
        segs.push({ x0: sx, y0: sy, x1: x, y1: y, c });
        d = reflect(o, d); sx = x; sy = y;
        continue;
      }
      if (e.t === 'pool') {
        segs.push({ x0: sx, y0: sy, x1: x, y1: y, c });
        const twin = level.entities.find((q) => q.t === 'pool' && q.p === e.p && q !== e);
        if (!twin) break;
        x = twin.x; y = twin.y; sx = x; sy = y;
        lit.add(key(x, y));
        continue;
      }
    }
  }
  let ok = 0, total = 0;
  const ships = [];
  for (const e of level.entities) {
    if (e.t !== 'ship') continue;
    total++;
    const r = received.get(key(e.x, e.y)) || 0;
    const good = r === e.c;
    if (good) ok++;
    ships.push({ e, r, good });
  }
  return { segs, received, lit, ships, solved: total > 0 && ok === total, ok, total };
}

export function emptyState() {
  return { placed: new Map(), rotors: new Map() };
}

export function cloneState(s) {
  return { placed: new Map(s.placed), rotors: new Map(s.rotors) };
}
