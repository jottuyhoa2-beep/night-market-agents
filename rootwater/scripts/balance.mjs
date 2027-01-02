import { newGame, endSeason, canBuild, build, W, H, idx, summary, previewDamage } from '../src/core/sim.js';
const cellsBy = (g, tool, order) => {
  const out = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (!canBuild(g, tool, x, z)) out.push([x, z]);
  return order ? out.sort(order) : out;
};
const seaFirst = (a, b) => b[1] - a[1];
const landFirst = (a, b) => a[1] - b[1];
const halls = (g) => { for (const [x, z] of cellsBy(g, 'hall', landFirst)) if (g.money >= 200) build(g, 'hall', x, z); };
const strategies = {
  idle: () => {},
  ponds: (g) => {
    halls(g); for (const [x, z] of cellsBy(g, 'pond', landFirst)) if (g.money >= 30) build(g, 'pond', x, z); },
  dikes: (g) => {
    halls(g);
    // a dike line on the first row of mud above the sea
    for (let x = 0; x < W; x++) for (let z = H - 1; z >= 0; z--) { if (!canBuild(g, 'dike', x, z)) { if (g.money >= 80) build(g, 'dike', x, z); break; } }
    for (const [x, z] of cellsBy(g, 'rice', landFirst)) if (g.money >= 40) build(g, 'rice', x, z);
  },
  forest: (g) => {
    halls(g);
    for (const [x, z] of cellsBy(g, 'rice', landFirst).slice(0, 2)) if (g.money >= 45) build(g, 'rice', x, z);
    for (const [x, z] of cellsBy(g, 'mangrove', seaFirst)) if (g.money >= 20) build(g, 'mangrove', x, z);
  },
  saltwise: (g) => {
    halls(g);
    if (g.season >= 6 && !g.cells.some((c) => c.k === 'sluice')) for (const [x, z] of cellsBy(g, 'sluice', seaFirst).slice(0, 1)) if (g.money >= 110) build(g, 'sluice', x, z);
    for (const [x, z] of cellsBy(g, 'mixed', landFirst).slice(0, 2)) if (g.money >= 50) build(g, 'mixed', x, z);
    for (const [x, z] of cellsBy(g, 'oyster', seaFirst).slice(0, 1)) if (g.money >= 70) build(g, 'oyster', x, z);
    for (const [x, z] of cellsBy(g, 'mangrove', seaFirst)) if (g.money >= 25) build(g, 'mangrove', x, z);
  },
  balanced: (g) => {
    halls(g);
    for (const [x, z] of cellsBy(g, 'rice', landFirst).slice(0, 2)) if (g.money >= 45) build(g, 'rice', x, z);
    if (g.season < 6) for (const [x, z] of cellsBy(g, 'pond', landFirst).slice(0, 1)) if (g.money >= 60) build(g, 'pond', x, z);
    for (const [x, z] of cellsBy(g, 'oyster', seaFirst).slice(0, 1)) if (g.money >= 70) build(g, 'oyster', x, z);
    for (const [x, z] of cellsBy(g, 'mangrove', seaFirst)) if (g.money >= 25) build(g, 'mangrove', x, z);
  },
};
for (const [name, play] of Object.entries(strategies)) {
  const res = { score: 0, survived: 0, homes: 0, hope: 0, money: 0, mature: 0, endSeason: 0 };
  const N = 30;
  for (let s = 1; s <= N; s++) {
    const g = newGame(s, process.env.COAST || 'open');
    while (!g.over) { play(g); endSeason(g); }
    const sm = summary(g);
    if (g.over === 'survived') res.survived++;
    res.homes += sm.houses; res.score += sm.score; res.hope += sm.hope; res.money += sm.money; res.mature += sm.mature; res.endSeason += g.season;
  }
  console.log(name.padEnd(9), `survived ${res.survived}/${N}`, `homes ${(res.homes / N).toFixed(1)}`, `hope ${(res.hope / N).toFixed(0)}`, `money ${(res.money / N).toFixed(0)}`, `mature ${(res.mature / N).toFixed(0)}`, `lasted ${(res.endSeason / N).toFixed(1)}`, `score ${(res.score / N).toFixed(0)}`);
}
