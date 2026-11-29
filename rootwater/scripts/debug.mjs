import { newGame, endSeason, canBuild, build, W, H, idx, waveField } from '../src/core/sim.js';
const g = newGame(1);
const villageE = () => g.cells.filter(c=>c.k==='house').map(c=>c.e.toFixed(2)).join(' ');
console.log('houses e', villageE(), 'river', g.river);
for (let z=0; z<H; z++) console.log(z, g.cells.slice(z*W,(z+1)*W).map(c=>c.e.toFixed(1).padStart(5)).join(''));
while (!g.over) {
  for (let x = 0; x < W; x++) for (let z = H - 1; z >= 0; z--) { if (!canBuild(g, 'dike', x, z)) { if (g.money >= 80) build(g, 'dike', x, z); break; } }
  const fc = g.forecast;
  const r = endSeason(g);
  const { E } = waveField(g, 1);
  const hE = g.cells.map((c,i)=>c.k==='house'?E[i].toFixed(2):null).filter(Boolean).join(' ');
  console.log(g.season, fc.kind, fc.surge, r.storm ? r.storm.surge : '-', 'hit', r.housesHit, 'lost', r.housesLost, 'hope', g.hope, 'money', g.money, 'sea', g.sea, 'E@houses', hE, r.events.filter(e=>e.includes('dike')).length);
}
