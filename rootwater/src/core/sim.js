// Rootwater simulation: a Mekong delta village between the sea and its forest.
// Pure logic, no DOM. Grid rows run from the village (row 0, north) to the open sea (last row).

export const W = 12;
export const H = 14;
export const SEASONS = 24;

export const COST = { mangrove: 20, oyster: 40, rice: 25, mixed: 30, pond: 30, dike: 80, sluice: 90, hall: 120, restore: 15 };

export const TOOLS = {
  mangrove: { name: 'Mangrove seedlings', cost: COST.mangrove, help: 'Plant on mud near the waterline. They grow, trap silt and break waves.' },
  oyster: { name: 'Oyster reef', cost: COST.oyster, help: 'Lay in shallow sea. Softens waves and lets silt settle behind it.' },
  rice: { name: 'Rice field', cost: COST.rice, help: 'Steady food and money on dry land, unless salt water floods it.' },
  mixed: { name: 'Rice and shrimp', cost: COST.mixed, help: 'Rice in the rains, shrimp in the salty dry season. Earns less than rice, but salt cannot ruin it.' },
  pond: { name: 'Shrimp pond', cost: COST.pond, help: 'Big money at first. Clears the forest, pumps groundwater and falls sick.' },
  dike: { name: 'Concrete dike', cost: COST.dike, help: 'Stops waves cold, until a storm is taller than it. The sea scours its foot.' },
  sluice: { name: 'Salt sluice gate', cost: COST.sluice, help: 'Build across the river. Keeps dry-season salt out of fields upstream, but holds back some river silt.' },
  hall: { name: 'Community house', cost: COST.hall, help: 'A school, a clinic, a place to meet. Raises hope every season.' },
  restore: { name: 'Restore', cost: COST.restore, help: 'Break a pond or a dike back into open mud.' },
};

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const idx = (x, z) => z * W + x;

// three coasts to play: how fast the sea climbs, how fast the land sinks, how hard storms hit
export const COASTS = {
  bay: { name: 'Sheltered bay', blurb: 'A calmer shore to learn on. The sea rises slowly.', rise: 0.024, sink: 0.007, storm: 0.9, money: 160, score: 0.85 },
  open: { name: 'Open coast', blurb: 'The real Mekong coast: the sea climbs, the storms grow.', rise: 0.028, sink: 0.008, storm: 1.0, money: 140, score: 1 },
  sinking: { name: 'Sinking delta', blurb: 'Too much groundwater pumped. The land drops fast.', rise: 0.032, sink: 0.013, storm: 1.12, money: 125, score: 1.35 },
};

// Cell: { e: elevation in metres above today's mean sea level, k: kind, s: stage/age,
//         salt: seasons of salt left, sick: seasons of disease left, dmg: house damage 0..2, h: dike height }
export function newGame(seed = 1, coast = 'open') {
  const r = rng(seed);
  const C = COASTS[coast] || COASTS.open;
  const cells = [];
  const river = 3 + Math.floor(r() * 6); // river column
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      // a gentle slope from village land to the sea shelf
      const t = z / (H - 1);
      let e = 1.9 - t * 4.2 + (r() - 0.5) * 0.25 + Math.sin(x * 0.9 + seed) * 0.12;
      if (x === river || (x === river + 1 && z > 7)) e = Math.min(e, -0.9 - t * 0.6);
      cells.push({ e: +e.toFixed(3), k: 'none', s: 0, salt: 0, sick: 0, dmg: 0, h: 0, river: x === river });
    }
  }
  const g = { seed, coast: COASTS[coast] ? coast : 'open', season: 0, sea: 0, money: C.money, hope: 70, cells, river, log: [], storms: [], over: null, stats: { built: {}, stormsSurvived: 0, housesLost: 0 } };
  // village: a row of stilt houses on high ground, rice behind the shore
  const homes = [[2, 0], [5, 0], [8, 1], [3, 1], [10, 0], [6, 1]];
  for (const [x, z] of homes) {
    const c = g.cells[idx(x === river ? x + 1 : x, z)];
    c.k = 'house';
  }
  for (const [x, z] of [[1, 2], [4, 2], [7, 2], [9, 2]]) {
    const c = g.cells[idx(x === river ? x + 1 : x, z)];
    if (c.k === 'none' && c.e > 0.3) c.k = 'rice';
  }
  // a thin fringe of old forest that survived
  for (let x = 0; x < W; x++) {
    const c = g.cells[idx(x, 7)];
    if (!c.river && r() < 0.35) { c.k = 'mangrove'; c.s = 3; }
  }
  g.rand = r;
  g.forecast = forecastFor(g);
  g.hist = [snapshot(g)];
  return g;
}

export const isWet = (g) => g.season % 2 === 1; // odd seasons are the wet monsoon
export const year = (g) => Math.floor(g.season / 2) + 1;
const coastOf = (g) => COASTS[g.coast] || COASTS.open;

// what the ending chart needs from each season: the sea, the shore land, the village ground
export function snapshot(g) {
  let shore = 0, n = 0, village = 0, vn = 0, mature = 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = g.cells[idx(x, z)];
    if (c.river) continue;
    if (z >= 6 && z <= 9) { shore += c.e; n++; }
    if (z <= 2) { village += c.e; vn++; }
    if (c.k === 'mangrove' && c.s >= 3) mature++;
  }
  return { sea: +g.sea.toFixed(3), shore: +(shore / n).toFixed(3), village: +(village / vn).toFixed(3), mature, homes: g.cells.filter((c) => c.k === 'house').length };
}

export function forecastFor(g, season = g.season) {
  const wet = (season % 2) === 1;
  const p = season / (SEASONS - 1);
  // storms come every wet season and grow; dry seasons bring a king tide
  const k = coastOf(g).storm;
  if (wet) return { kind: 'storm', surge: +((1.0 + p * 1.8) * k).toFixed(2), chance: Math.min(0.95, (0.55 + p * 0.45) * (0.8 + 0.2 * k)) };
  return { kind: 'tide', surge: +((0.35 + p * 0.35) * (0.7 + 0.3 * k)).toFixed(2), chance: 1, salt: Math.max(0, H - 1 - Math.round((5 + p * 9) * k)) };
}

export function inRange(x, z) { return x >= 0 && z >= 0 && x < W && z < H; }

export function canBuild(g, tool, x, z) {
  if (!inRange(x, z)) return 'Outside the delta';
  const c = g.cells[idx(x, z)];
  const L = g.sea;
  if (c.k === 'house') return 'Someone lives here';
  if (tool === 'restore') return ['pond', 'dike', 'rice', 'mixed', 'sluice'].includes(c.k) ? null : 'Nothing to restore here';
  if (c.k !== 'none') return 'This ground is already used';
  if (tool === 'sluice') {
    if (!c.river) return 'A sluice gate goes across the river';
    if (g.money < COST[tool]) return 'Not enough money';
    return z >= 1 && z <= 9 ? null : 'Too far out to sea for a gate';
  }
  if (c.river) return 'The river must keep flowing';
  if (g.money < COST[tool]) return 'Not enough money';
  const d = c.e - L;
  if (tool === 'mangrove') return d >= -0.7 && d <= 0.6 ? null : d < -0.7 ? 'Too deep for seedlings' : 'Too high and dry for mangroves';
  if (tool === 'oyster') return d < -0.3 && d >= -1.8 ? null : d >= -0.3 ? 'Oysters need water over them' : 'Too deep for a reef';
  if (tool === 'rice') return d > 0.35 ? null : 'Too low: the tide would salt it';
  if (tool === 'mixed') return d > 0.2 ? null : 'Too low: the tide would drown it';
  if (tool === 'pond') return d > -0.3 && d < 1.2 ? null : 'Ponds need low, flat land';
  if (tool === 'dike') return d > -0.5 ? null : 'Too deep to build a dike';
  if (tool === 'hall') return d > 0.8 ? null : 'Build it on high, safe ground';
  return 'Unknown tool';
}

export function build(g, tool, x, z) {
  const why = canBuild(g, tool, x, z);
  if (why) return why;
  const c = g.cells[idx(x, z)];
  g.money -= COST[tool];
  g.stats.built[tool] = (g.stats.built[tool] || 0) + 1;
  if (tool === 'restore') { c.k = 'none'; c.s = 0; c.h = 0; c.sick = 0; return null; }
  c.k = tool;
  c.s = 0;
  if (tool === 'dike') c.h = 1.6;
  return null;
}

// ---------- waves ----------
const TRANS = {
  none: 0.92, rice: 0.92, house: 0.9, pond: 0.96, oyster: 0.66, dike: 0,
};
function transmission(g, c) {
  const d = c.e - g.sea;
  if (c.k === 'mangrove') return [0.95, 0.86, 0.74, 0.6][Math.min(3, c.s)];
  if (c.k === 'dike') return 0;
  if (d < -1.4) return 0.985; // deep water carries the swell
  if (d < -0.4) return c.k === 'oyster' ? TRANS.oyster : 0.96;
  return TRANS[c.k] ?? 0.92;
}

// Energy reaching each cell from a surge rolling in from the sea (south edge).
export function waveField(g, surge) {
  const E = new Float32Array(W * H);
  const blocked = new Uint8Array(W * H); // dike that held
  let row = new Float32Array(W).fill(1);
  for (let z = H - 1; z >= 0; z--) {
    const next = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      const c = g.cells[idx(x, z)];
      E[idx(x, z)] = row[x];
      let t = transmission(g, c);
      if (c.k === 'dike') {
        const top = c.e + c.h;
        const level = g.sea + surge * row[x];
        if (level > top) { t = 0.85; } else { blocked[idx(x, z)] = 1; }
      }
      next[x] = row[x] * t;
    }
    // waves spread sideways a little, so a gap in the forest leaks
    for (let x = 0; x < W; x++) {
      const l = next[Math.max(0, x - 1)], r = next[Math.min(W - 1, x + 1)];
      row[x] = next[x] * 0.7 + (l + r) * 0.15;
    }
  }
  return { E, blocked };
}

// Water depth over each cell during a surge (0 if dry).
export function floodMap(g, surge) {
  const { E, blocked } = waveField(g, surge);
  const depth = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const c = g.cells[i];
    const top = c.k === 'dike' ? c.e + c.h : c.e;
    depth[i] = Math.max(0, g.sea + surge * E[i] - top);
  }
  return { E, depth, blocked };
}

// What a storm of this size would do now (used by the risk overlay).
export function previewDamage(g, surge) {
  const f = floodMap(g, surge);
  let houses = 0, rice = 0;
  for (let i = 0; i < W * H; i++) {
    const c = g.cells[i];
    if (c.k === 'house' && f.depth[i] > 0.05) houses++;
    if (c.k === 'rice' && f.depth[i] > 0.02) rice++;
  }
  const salt = saltMap(g, g.forecast && g.forecast.salt);
  let saltRice = 0;
  for (let i = 0; i < W * H; i++) if (salt[i] && g.cells[i].k === 'rice' && f.depth[i] <= 0.02) saltRice++;
  return { ...f, houses, rice, salt, saltRice };
}

// Dry-season salt: the sea pushes up the river to row `front`, into fields beside it,
// unless a sluice gate stands across the river further downstream.
export function saltMap(g, front) {
  const m = new Uint8Array(W * H);
  if (front == null) return m;
  let gate = -1;
  for (let z = 0; z < H; z++) if (g.cells[idx(g.river, z)].k === 'sluice') gate = Math.max(gate, z);
  for (let z = Math.max(0, front); z < H; z++) {
    if (gate >= 0 && z < gate) continue;
    for (let x = 0; x < W; x++) if (Math.abs(x - g.river) <= 2 && g.cells[idx(x, z)].e - g.sea > -0.2) m[idx(x, z)] = 1;
  }
  return m;
}

const nbrs = (x, z) => [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].filter(([a, b]) => inRange(a, b));

// What one cell earns or costs in a season.
export function yieldOf(c, wet) {
  if (c.k === 'rice') return c.salt ? 0 : wet ? 7 : 5;
  if (c.k === 'mixed') return 5;
  if (c.k === 'pond') return c.sick ? 0 : Math.max(8, 34 - c.s * 2);
  if (c.k === 'mangrove') return c.s >= 3 ? 1 : 0;
  if (c.k === 'oyster') return c.s >= 2 ? 4 : 0;
  if (c.k === 'house') return -4;
  if (c.k === 'dike') return -3;
  if (c.k === 'sluice') return -2;
  return 0;
}

export function economy(g, cells = g.cells) {
  const t = { rice: 0, pond: 0, forest: 0, oyster: 0, houses: 0, mature: 0, halls: 0, dikeCost: 0 };
  for (const c of cells) {
    const y = yieldOf(c, isWet(g));
    if (c.k === 'house') t.houses++;
    else if (c.k === 'hall') t.halls++;
    else if (c.k === 'dike' || c.k === 'sluice') t.dikeCost -= y;
    else if (c.k === 'rice' || c.k === 'mixed') t.rice += y;
    else if (c.k === 'pond') t.pond += y;
    else if (c.k === 'oyster') t.oyster += y;
    else if (c.k === 'mangrove') { t.forest += y; if (c.s >= 3) t.mature++; }
  }
  t.tour = t.mature >= 24 ? 14 : t.mature >= 12 ? 7 : 0;
  t.income = t.rice + t.pond + t.forest + t.oyster + t.tour - t.houses * 4 - t.dikeCost;
  return t;
}

// The cells as they will stand when this season is paid out, if no water comes over the land.
export function nextCells(g) {
  const salt = saltMap(g, g.forecast && g.forecast.salt);
  return g.cells.map((c, i) => ({ ...c,
    s: c.k === 'pond' || c.k === 'oyster' ? c.s + 1 : c.s,
    salt: c.k === 'rice' && salt[i] ? 2 : Math.max(0, c.salt - 1),
    sick: Math.max(0, c.sick - 1) }));
}
export const expectedIncome = (g) => economy(g, nextCells(g)).income;

// Share of a wave that this cell takes away, 0 to 1.
export const waveBreak = (g, c) => 1 - transmission(g, c);

// ---------- one season ----------
export function endSeason(g) {
  const r = g.rand;
  const rep = { lines: [], income: 0, storm: null, grown: 0, spread: 0, died: 0, flooded: [], housesHit: 0, housesLost: 0, events: [] };
  const L0 = g.sea;
  const fc = g.forecast;

  // 1. the sea and the land move
  const CO = coastOf(g);
  g.sea = +(g.sea + CO.rise).toFixed(3);
  let pumping = 0;
  const gated = g.cells.some((c) => c.k === 'sluice');
  for (const c of g.cells) if (c.k === 'pond') pumping++;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = g.cells[idx(x, z)];
    const d = c.e - L0;
    // the delta sinks a little everywhere, more when shrimp farms pump groundwater
    c.e -= CO.sink + pumping * 0.0012;
    // silt: the river mouth feeds nearby shallows, roots and reefs hold it
    if (d < 0.6) {
      let silt = 0;
      const mouthDist = Math.abs(x - g.river) + Math.max(0, 8 - z) * 0.5;
      silt += Math.max(0, 0.03 - mouthDist * 0.004) * (gated ? 0.5 : 1);
      if (c.k === 'mangrove') silt += 0.012 + c.s * 0.01;
      for (const [a, b] of nbrs(x, z)) {
        const n = g.cells[idx(a, b)];
        if (b === z + 1 && n.k === 'oyster') silt += 0.02;
        if (n.k === 'mangrove' && n.s >= 2) silt += 0.005;
      }
      if (blockedBySeaDike(g, x, z)) silt *= 0.2;
      c.e += silt;
    }
  }

  // 2. growth
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = g.cells[idx(x, z)];
    const d = c.e - g.sea;
    if (c.k === 'mangrove') {
      if (d < -1.0) { c.k = 'none'; c.s = 0; rep.died++; continue; }
      if (c.s < 3 && r() < (d > -0.8 && d < 0.8 ? 0.75 : 0.25)) { c.s++; rep.grown++; }
      if (c.s >= 3) {
        for (const [a, b] of nbrs(x, z)) {
          const n = g.cells[idx(a, b)];
          const nd = n.e - g.sea;
          if (n.k === 'none' && !n.river && nd > -0.6 && nd < 0.5 && r() < 0.09) { n.k = 'mangrove'; n.s = 0; rep.spread++; }
        }
      }
    }
    if (c.k === 'oyster') c.s++;
    if (c.k === 'pond') c.s++;
    if (c.salt > 0) c.salt--;
    if (c.sick > 0) c.sick--;
    if (c.k === 'dike') {
      // the sea undercuts the foot of a dike: the cell in front loses ground
      const front = inRange(x, z + 1) ? g.cells[idx(x, z + 1)] : null;
      if (front && front.e - g.sea < 0.3 && front.k !== 'dike') front.e -= 0.03;
    }
  }

  // 3. weather
  const hit = r() < fc.chance;
  const surge = fc.surge * (hit ? 0.85 + r() * 0.3 : 0);
  if (hit && surge > 0) {
    const f = floodMap(g, surge);
    rep.storm = { kind: fc.kind, surge: +surge.toFixed(2), depth: f.depth, E: f.E };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, z);
      const c = g.cells[i];
      const dep = f.depth[i];
      const en = f.E[i];
      if (c.k === 'dike' && !f.blocked[i] && g.sea + surge * en > c.e + c.h) {
        c.h = Math.max(0.4, c.h - 0.6);
        rep.events.push('A dike was overtopped and cracked.');
      }
      if (c.k === 'dike' && f.blocked[i]) {
        const front = inRange(x, z + 1) ? g.cells[idx(x, z + 1)] : null;
        if (front && front.k !== 'dike') front.e -= 0.06 * surge;
      }
      if (dep <= 0.02) continue;
      rep.flooded.push(i);
      // bare mud washes away in strong surf
      if (c.k === 'none' && c.e - g.sea > -0.8 && en > 0.45) c.e -= 0.05 * en * surge;
      if (c.k === 'mangrove' && c.s <= 1 && en * surge > 0.7) { c.k = 'none'; c.s = 0; rep.died++; }
      if (c.k === 'rice') c.salt = 3;
      if (c.k === 'pond' && dep > 0.15) { c.sick = Math.max(c.sick, 2); }
      if (c.k === 'hall' && dep > 0.3) { c.k = 'none'; rep.events.push('The sea took the community house.'); }
      if (c.k === 'house' && dep > 0.05) {
        rep.housesHit++;
        c.dmg += dep > 0.45 ? 2 : 1;
        if (c.dmg >= 2) { c.k = 'none'; c.dmg = 0; rep.housesLost++; g.stats.housesLost++; }
      }
    }
    if (fc.kind === 'storm') g.stats.stormsSurvived++;
  }

  // 3b. salt creeps up the river in the dry season
  if (fc.salt != null) {
    const sm = saltMap(g, fc.salt);
    let n = 0;
    for (let i = 0; i < W * H; i++) if (sm[i] && g.cells[i].k === 'rice') { if (!g.cells[i].salt) n++; g.cells[i].salt = Math.max(g.cells[i].salt, 2); }
    rep.saltRows = H - fc.salt;
    rep.salted = n;
    if (n) rep.events.push(`Salt water crept up the river and spoiled ${n} rice field${n > 1 ? 's' : ''}.`);
  }

  // 4. disease in crowded ponds
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = g.cells[idx(x, z)];
    if (c.k !== 'pond' || c.sick) continue;
    let ponds = 0, forest = 0;
    for (const [a, b] of nbrs(x, z)) {
      const n = g.cells[idx(a, b)];
      if (n.k === 'pond') ponds++;
      if (n.k === 'mangrove' && n.s >= 2) forest++;
    }
    const p = 0.06 + c.s * 0.015 + ponds * 0.05 - forest * 0.04;
    if (r() < p) { c.sick = 2; rep.events.push('Disease swept through a shrimp pond.'); }
  }

  // 5. money
  const { rice, pond, forest, oyster, tour, houses, mature, halls, dikeCost, income } = economy(g);
  g.halls = halls;
  g.money += income;
  rep.income = income;
  rep.lines = [
    ['Rice fields', rice], ['Shrimp ponds', pond], ['Forest crabs and honey', forest], ['Oysters', oyster], ['Visitors to the forest', tour], ['Village needs', -houses * 4], ['Dike repairs', -dikeCost],
  ].filter(([, v]) => v !== 0);

  // 6. hope
  let dh = 0;
  if (rep.housesLost) dh -= 18 * rep.housesLost;
  if (rep.housesHit) dh -= 6 * (rep.housesHit - rep.housesLost);
  if (g.money < 0) dh -= 10;
  if (income > 30) dh += 4;
  if (mature >= 10) dh += 3;
  dh += halls * 2;
  if (hit && rep.housesHit === 0 && fc.kind === 'storm') dh += 6;
  dh += 1;
  g.hope = Math.max(0, Math.min(100, g.hope + dh));
  rep.hope = dh;

  // repair: damaged houses mend in a dry season
  for (const c of g.cells) if (c.k === 'house' && c.dmg && !isWet(g)) c.dmg = 0;

  // 7. the village grows when people believe in it
  if (g.season % 4 === 3 && g.hope >= 60 && g.money >= 60) {
    const spot = findHomeSpot(g);
    if (spot !== null) { g.cells[spot].k = 'house'; rep.events.push('A new family built a stilt house.'); }
  }

  g.season++;
  const housesLeft = g.cells.filter((c) => c.k === 'house').length;
  if (housesLeft === 0) g.over = 'lost-homes';
  else if (g.hope <= 0) g.over = 'lost-hope';
  else if (g.season >= SEASONS) g.over = 'survived';
  g.hist.push(snapshot(g));
  g.forecast = g.over ? null : forecastFor(g);
  rep.houses = housesLeft;
  g.storms.push(rep.storm ? rep.storm.surge : 0);
  return rep;
}

function blockedBySeaDike(g, x, z) {
  for (let zz = z + 1; zz < H; zz++) if (g.cells[idx(x, zz)].k === 'dike') return true;
  return false;
}

function findHomeSpot(g) {
  let best = null, bestScore = -1e9;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = g.cells[idx(x, z)];
    if (c.k !== 'none' || c.river || c.e - g.sea < 0.9) continue;
    const near = nbrs(x, z).some(([a, b]) => g.cells[idx(a, b)].k === 'house');
    const s = (near ? 5 : 0) + (c.e - g.sea) - z * 0.3;
    if (s > bestScore) { bestScore = s; best = idx(x, z); }
  }
  return best;
}

export function summary(g) {
  let houses = 0, mature = 0, forest = 0, ponds = 0, dikes = 0, land = 0, halls = 0;
  for (const c of g.cells) {
    if (c.k === 'house') houses++;
    if (c.k === 'mangrove') { forest++; if (c.s >= 3) mature++; }
    if (c.k === 'pond') ponds++;
    if (c.k === 'dike') dikes++;
    if (c.k === 'hall') halls++;
    if (c.e > g.sea) land++;
  }
  const score = Math.round((houses * 10 + halls * 25 + mature * 2 + Math.round(g.hope / 2) + land) * coastOf(g).score);
  return { score, halls, houses, mature, forest, ponds, dikes, land, hope: g.hope, money: g.money, season: g.season, sea: g.sea };
}
