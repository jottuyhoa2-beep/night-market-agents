import * as THREE from 'three';
import './style.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import { createWorld, VS } from './world.js';
import { Board } from './board.js';
import { Sound } from './audio.js';
import { ICONS, STAR } from './icons.js';
import { pickLetter } from './letters.js';
import { startPlatform, markReady, unlock, submitScore, topScores } from './platform.js';
import { renderInfo, renderGuide, buildPins, movePins, renderTimeline, startTooltips, pic, toolPic } from './ui.js';
import { GUIDE, COLOUR, lookOf } from './guide.js';
import { yieldOf, nextCells, expectedIncome, waveBreak, COASTS, newGame, endSeason, canBuild, build, previewDamage, summary, TOOLS, COST, W, H, idx, isWet, year, SEASONS } from './core/sim.js';

const $ = (s) => document.querySelector(s);
document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = ICONS[el.dataset.icon]));

const world = createWorld($('#c'));
const board = new Board(world);
const sound = new Sound();
startPlatform(sound);

let g = newGame(Math.floor(Math.random() * 1e6));
board.sync(g);
let mode = 'title'; // title | play | busy | report | ending
let tool = 'mangrove';
let hover = null;
let riskOn = false;
let pointed = null; // the kind of thing pointed at in the map guide
let before = null; // the numbers a season ago, for the small changes beside them
let outcomes = []; // how each past season went for the homes
let undoStack = []; // what was built this season

const TOOL_ORDER = ['mangrove', 'oyster', 'rice', 'mixed', 'pond', 'dike', 'sluice', 'hall', 'restore'];

// ---------- camera ----------
const cam = { yaw: 0.0, tyaw: 0.0, dist: 17, tdist: 17, pitch: 0.82, tpitch: 0.82, orbit: true, target: new THREE.Vector3(0, 0, -0.8) };

// ---------- tips for the first seasons ----------
const TIPS = [
  '<b>The dry season.</b> Waves come from the sea in the south. Plant <b>mangrove seedlings</b> on the brown mud near the waterline: they take three seasons to grow into a forest.',
  '<b>The first monsoon is coming.</b> Press <b>F</b> to see where the storm surge would reach. Red marks homes and fields that would flood.',
  'Grown mangroves spread on their own and catch silt, so the mud rises with the sea. <b>Oyster reefs</b> in shallow water calm waves in front of them.',
  'Homes cost upkeep each season. <b>Rice</b> on high ground earns steadily. <b>Shrimp ponds</b> earn fast, but they sink the land and fall sick.',
  'When hope is high and you have savings, new families arrive. A <b>community house</b> keeps hope rising.',
];

// ---------- coasts and best scores ----------
let coast = 'open';
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
coast = store.get('rw-coast', 'open');
if (!COASTS[coast]) coast = 'open';
function renderCoasts() {
  const best = store.get('rw-best', {});
  $('#coasts').innerHTML = Object.entries(COASTS).map(([id, c]) => `<button data-coast="${id}" class="${id === coast ? 'on' : ''}">
    <b>${c.name}</b><span>${c.blurb}</span><small>${best[id] ? `Best ${best[id].score} · ${'★'.repeat(best[id].stars)}${'☆'.repeat(3 - best[id].stars)}` : 'Not played yet'}</small></button>`).join('');
  document.querySelectorAll('[data-coast]').forEach((b) => (b.onclick = () => { coast = b.dataset.coast; store.set('rw-coast', coast); sound.start(); renderCoasts(); }));
}
renderCoasts();

TIPS[6] = 'Each dry season <b>salt water creeps up the river</b> a little further and spoils rice beside it. A <b>sluice gate</b> across the river keeps it out upstream. <b>Rice and shrimp</b> fields do not mind salt.';

let lettersSeen = new Set();

function startGame() {
  lettersSeen = new Set();
  before = null; outcomes = []; undoStack = [];
  sound.start();
  g = newGame(Math.floor(Math.random() * 1e6), coast);
  board.sync(g);
  board.ambient(g);
  mode = 'play';
  cam.orbit = false;
  cam.tyaw = 0;
  cam.tpitch = 0.86;
  cam.tdist = 17.2;
  hideScreens();
  $('#hud').classList.remove('hidden');
  setRisk(false);
  updateHUD();
  renderToolbar();
  world.setLook('dry');
  sound.weather('dry');
}

// a small "+3" or "-2" beside a number
function change(id, v, digits = 0, upIsGood = true) {
  const el = $(id), show = Math.abs(v) >= 0.5 * 10 ** -digits;
  el.textContent = show ? (v > 0 ? '+' : '−') + Math.abs(v).toFixed(digits) : '';
  el.className = v > 0 === upIsGood ? 'up' : 'down';
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function updateHUD() {
  const sm = summary(g);
  $('#t-season').textContent = `${COASTS[g.coast].name} · ${isWet(g) ? 'monsoon' : 'dry season'}`;
  $('#t-year').textContent = `Year ${Math.min(year(g), SEASONS / 2)} of ${SEASONS / 2}`;
  $('#t-money').textContent = g.money;
  $('#t-money').style.color = g.money < 0 ? '#ff9b85' : '';
  $('#t-hope').style.width = g.hope + '%';
  $('#n-hope').textContent = g.hope;
  $('#t-homes').textContent = sm.houses;
  $('#t-forest').textContent = sm.mature;
  $('#t-sea').textContent = '+' + g.sea.toFixed(2) + ' m';
  change('#d-money', g.over ? 0 : expectedIncome(g));
  const b = before || { ...sm };
  change('#d-hope', g.hope - b.hope);
  change('#d-homes', sm.houses - b.houses);
  change('#d-forest', sm.mature - b.mature);
  change('#d-sea', g.sea - b.sea, 2, false);
  const fc = g.forecast;
  if (fc) {
    const pd = previewDamage(g, fc.surge);
    const storm = fc.kind === 'storm';
    $('#fc-title').textContent = storm ? 'A monsoon storm is coming' : 'A king tide is coming';
    $('#fc-title').className = 'fc-title' + (storm ? ' storm' : '');
    const row = (icon, name, val, cls = '') => `<div class="fc-row ${cls}">${ICONS[icon]}<span>${name}</span><b>${val}</b></div>`;
    const chance = Math.round(fc.chance * 100);
    $('#fc-body').innerHTML = row('wave', 'Surge height', `about ${fc.surge.toFixed(1)} m`)
      + row('dice', 'Chance', chance + '%')
      + row('home', 'Homes that would flood', pd.houses ? `${pd.houses} of ${sm.houses}` : 'none', pd.houses ? 'bad' : 'fine')
      + row('rice', 'Rice that would flood', pd.rice || 'none', pd.rice ? 'bad' : 'fine')
      + (fc.salt != null ? row('drop', `Salt, ${plural(H - fc.salt, 'row')} up river`, pd.saltRice ? `spoils ${pd.saltRice} rice` : 'no rice in its way', pd.saltRice ? 'bad' : 'fine') : '');
    if (riskOn) board.showRisk(pd);
  }
  const tip = TIPS[g.season];
  $('#tip').innerHTML = tip || '';
  $('#tip').classList.toggle('hidden', !tip);
  if (!g.over) renderTimeline(g, outcomes);
  renderGuide(g, (l) => { pointed = l; updateMarks(); });
  buildPins(g, board);
  renderInfo(tool, g);
  $('[data-act="undo"]').disabled = mode !== 'play' || !undoStack.length;
  updateMarks();
}

// frames on the ground: the thing pointed at in the guide, or else where the chosen tool can go
function updateMarks() {
  if (mode !== 'play') { board.showMarks([]); return; }
  const all = g.cells.map((c, i) => i);
  if (pointed) board.showMarks(all.filter((i) => pointed.test(g.cells[i])), 0xffe26a, 0.95);
  else if (riskOn) board.showMarks([]);
  else board.showMarks(all.filter((i) => !canBuild(g, tool, i % W, Math.floor(i / W))), 0xe6ffc4, 0.38);
}

function chooseTool(t) {
  tool = t;
  renderToolbar();
  renderInfo(tool, g);
  updateMarks();
  refreshHover();
}

function renderToolbar() {
  const tb = $('#toolbar');
  tb.innerHTML = '';
  TOOL_ORDER.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'tool' + (tool === t ? ' sel' : '') + (g.money < COST[t] ? ' poor' : '');
    b.style.setProperty('--kind', COLOUR[t]);
    b.innerHTML = `<span class="k">${i + 1}</span><span class="tool-pic">${toolPic(t)}</span><span class="n">${TOOLS[t].name}</span><span class="cost">${ICONS.coin}${COST[t]}</span>`;
    b.onclick = () => chooseTool(t);
    b.onpointerenter = () => renderInfo(t, g);
    b.onpointerleave = () => renderInfo(tool, g);
    tb.appendChild(b);
  });
}
$('#how-tools').innerHTML = TOOL_ORDER.map((t) => `<div style="--kind:${COLOUR[t]}"><span class="info-pic">${toolPic(t)}</span><p><b>${TOOLS[t].name}</b> (${COST[t]})<br>${TOOLS[t].help}</p></div>`).join('');

function setLabels(on) {
  store.set('rw-labels', on);
  $('#pins').classList.toggle('hidden', !on);
  $('[data-act="labels"]').classList.toggle('off', !on);
}
function setGuide(on) {
  store.set('rw-guide', on);
  $('#guide').classList.toggle('hidden', !on);
  $('#side [data-act="guide"]').classList.toggle('off', !on);
  if (!on && pointed) { pointed = null; updateMarks(); }
}
setLabels(store.get('rw-labels', true));
setGuide(store.get('rw-guide', true));
startTooltips();
const fit = () => document.documentElement.style.setProperty('--z', Math.max(0.72, Math.min(1.35, innerWidth / 1366, innerHeight / 768)).toFixed(3));
fit();
window.addEventListener('resize', fit);

function setRisk(on) {
  riskOn = on;
  $('#btn-risk').classList.toggle('on', on);
  $('#btn-risk span').textContent = on ? 'Hide flood risk' : 'Show flood risk';
  $('#risk-key').classList.toggle('hidden', !on);
  board.showRisk(on && g.forecast ? previewDamage(g, g.forecast.surge) : null);
  updateMarks();
}

// ---------- describing a cell ----------
const KIND = { none: 'Open ground', house: 'Stilt house', rice: 'Rice field', mixed: 'Rice and shrimp field', sluice: 'Salt sluice gate', pond: 'Shrimp pond', dike: 'Concrete dike', oyster: 'Oyster reef', mangrove: 'Mangroves', hall: 'Community house' };
function describe(x, z) {
  const c = g.cells[idx(x, z)];
  const d = c.e - g.sea;
  let name = KIND[c.k];
  if (c.k === 'none') name = c.river ? 'River channel' : d < -0.3 ? 'Open water' : d < 0.4 ? 'Mudflat' : 'Dry land';
  if (c.k === 'mangrove') name = ['Mangrove seedlings', 'Young mangroves', 'Growing mangroves', 'Mangrove forest'][c.s];
  const look = lookOf(c);
  const rows = [['Ground', d >= 0 ? `${d.toFixed(2)} m above the sea` : `${(-d).toFixed(2)} m under water`]];
  const y = yieldOf(nextCells(g)[idx(x, z)], isWet(g));
  if (y) rows.push([y > 0 ? 'Earns' : 'Costs', `${Math.abs(y)} this season`]);
  if (c.k === 'mangrove' && c.s < 3) rows.push(['Growing', `stage ${c.s + 1} of 4`]);
  if (c.k === 'mangrove' || c.k === 'oyster') rows.push(['Breaks', `${Math.round(waveBreak(g, c) * 100)}% of each wave`]);
  if (c.k === 'dike') rows.push(['Top', `${(c.e + c.h - g.sea).toFixed(1)} m above the sea`]);
  if (c.k === 'hall') rows.push(['Hope', '+2 a season']);
  let bad = '';
  if (c.salt) bad = `Salted: no harvest for ${plural(c.salt, 'more season')}`;
  if (c.sick) bad = `Sick: no harvest for ${plural(c.sick, 'more season')}`;
  if (c.k === 'house' && c.dmg) bad = 'Damaged: another flood would destroy it';
  if (c.k === 'dike' && c.h < 1.5) bad = 'Cracked and lower than before';
  return `<div class="h-head">${look ? pic(look.id, look.kind) : ''}<b>${name}</b></div>${rows.map(([a, v]) => `<div class="h-row"><span>${a}</span>${v}</div>`).join('')}${bad ? `<div class="bad">${bad}</div>` : ''}`;
}

function refreshHover() {
  const el = $('#hover');
  if (!hover || mode !== 'play') { el.classList.add('hidden'); board.setSelection(null); return; }
  const why = canBuild(g, tool, hover.x, hover.z);
  const used = g.cells[idx(hover.x, hover.z)].k !== 'none' && tool !== 'restore';
  board.setSelection(hover, used ? null : !why);
  const clearable = used && !canBuild(g, 'restore', hover.x, hover.z);
  const line = !why ? `<div class="ok">Click: ${TOOLS[tool].name} for ${COST[tool]}</div>`
    : used ? (clearable ? '<div class="dim">Press 9 to clear this ground</div>' : '')
      : `<div class="bad">${TOOLS[tool].name}: ${why}</div>`;
  el.innerHTML = describe(hover.x, hover.z) + line;
  el.classList.remove('hidden');
  moveHover();
}
let mouse = { x: 0, y: 0 };
function moveHover() {
  const el = $('#hover');
  const r = el.getBoundingClientRect();
  el.style.left = (mouse.x + 18 + r.width > innerWidth ? mouse.x - r.width - 14 : mouse.x + 18) + 'px';
  el.style.top = Math.min(innerHeight - r.height - 8, mouse.y + 14) + 'px';
}

// ---------- the turn ----------
function place(cell) {
  if (mode !== 'play' || !cell) return;
  const i = idx(cell.x, cell.z);
  const was = { i, cell: { ...g.cells[i] }, money: g.money, tool };
  const why = build(g, tool, cell.x, cell.z);
  if (why) { sound.nope(); return; }
  undoStack.push(was);
  if (tool === 'mangrove') sound.plant(); else sound.build();
  board.sync(g, { animate: true });
  updateHUD();
  renderToolbar();
  refreshHover();
}

function undo() {
  const was = mode === 'play' && undoStack.pop();
  if (!was) return;
  g.cells[was.i] = was.cell;
  g.money = was.money;
  g.stats.built[was.tool]--;
  sound.nope();
  board.sync(g);
  updateHUD();
  renderToolbar();
  refreshHover();
}

async function nextSeason() {
  if (mode !== 'play') return;
  mode = 'busy';
  hurry = 1;
  $('#btn-end').disabled = true;
  $('#btn-end small').textContent = 'Click to hurry';
  setRisk(false);
  board.setSelection(null);
  $('#hover').classList.add('hidden');
  const wasWet = isWet(g);
  before = { ...summary(g) };
  undoStack = [];
  $('[data-act="undo"]').disabled = true;
  $('#hud').classList.add('busy');
  const rep = endSeason(g);
  outcomes.push(rep.housesLost ? 'lost' : rep.housesHit ? 'hit' : 'dry');
  if (rep.storm) {
    const strong = rep.storm.kind === 'storm';
    world.setLook(strong ? 'storm' : wasWet ? 'wet' : 'dry');
    sound.weather(strong ? 'storm' : 'wet');
    rain.visible = strong;
    await wait(strong ? 1400 : 300);
    if (strong) { flash(); sound.thunder(); }
    sound.wave();
    await animateSurge(rep.storm, strong ? 5200 : 3800);
    rain.visible = false;
  } else {
    await wait(600);
  }
  board.setSurge(new Float32Array(W * H));
  board.sync(g, { animate: true });
  board.ambient(g);
  world.setLook(isWet(g) ? 'wet' : 'dry');
  sound.weather(isWet(g) ? 'wet' : 'dry');
  if (rep.housesLost) sound.sad(); else if (rep.income > 0) sound.coin();
  checkSeasonAchievements(rep);
  showReport(rep, wasWet);
}

function checkSeasonAchievements(rep) {
  const sm = summary(g);
  if (rep.storm && rep.storm.kind === 'storm' && !rep.housesHit) unlock('storm_dry');
  if (sm.mature >= 12) unlock('storks_return');
  if (sm.mature >= 30) unlock('forest_again');
  if (rep.events.some((e) => e.includes('new family'))) unlock('family_returns');
  if (g.cells.some((c) => c.k === 'sluice') && rep.saltRows && !rep.salted && g.cells.some((c) => c.k === 'rice')) unlock('fresh_water');
}

function animateSurge(st, dur) {
  return new Promise((resolve) => {
    let el = 0, last = performance.now();
    const arr = new Float32Array(W * H);
    const step = () => {
      const now = performance.now();
      el += (now - last) * hurry; last = now;
      const t = el / dur;
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        const i = idx(x, z);
        const arrive = ((H - 1 - z) / H) * 0.35;
        const rise = smooth((t - arrive) / 0.18);
        const fall = 1 - smooth((t - 0.72) / 0.25);
        arr[i] = st.surge * st.E[i] * rise * fall;
      }
      board.setSurge(arr);
      world.look.storm = Math.sin(Math.min(1, t) * Math.PI);
      if (t < 1) requestAnimationFrame(step);
      else { world.look.storm = 0; resolve(); }
    };
    step();
  });
}
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
let hurry = 1;
const wait = (ms) => new Promise((r) => { const t0 = performance.now(); const f = () => (hurry > 1 || performance.now() - t0 >= ms ? r() : setTimeout(f, 40)); f(); });

function showReport(rep, wasWet) {
  mode = 'report';
  $('#hud').classList.remove('busy');
  const y = Math.ceil(g.season / 2);
  let title = wasWet ? `The monsoon of year ${y} has passed` : `The dry season of year ${y} has passed`;
  let sub;
  if (rep.storm && rep.storm.kind === 'storm') sub = `A storm surge of ${rep.storm.surge.toFixed(1)} m rolled in from the sea.`;
  else if (rep.storm) sub = `A king tide of ${rep.storm.surge.toFixed(1)} m washed over the low ground.`;
  else sub = wasWet ? 'The storm turned away this year. The village breathed.' : 'The tides stayed gentle.';
  $('#r-title').textContent = title;
  $('#r-sub').textContent = sub;
  const lines = rep.lines.map(([n, v]) => `<div class="line"><span>${n}</span><span class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${v}</span></div>`).join('');
  $('#r-lines').innerHTML = lines + `<div class="line total"><span>This season</span><span class="${rep.income >= 0 ? 'pos' : 'neg'}">${rep.income >= 0 ? '+' : ''}${rep.income}</span></div>`;
  const ev = [];
  if (rep.housesLost) ev.push(`<p style="color:#ff9b85">${rep.housesLost} home${rep.housesLost > 1 ? 's were' : ' was'} washed away. The family moved to the city.</p>`);
  else if (rep.housesHit) ev.push(`<p style="color:#ffc08a">${rep.housesHit} home${rep.housesHit > 1 ? 's were' : ' was'} flooded and damaged.</p>`);
  else if (rep.storm && rep.storm.kind === 'storm') ev.push('<p style="color:#a8d67a">Every home stayed dry.</p>');
  if (rep.grown) ev.push(`<p>${rep.grown} mangrove stand${rep.grown > 1 ? 's' : ''} grew taller.</p>`);
  if (rep.spread) ev.push(`<p>The forest seeded ${rep.spread} new patch${rep.spread > 1 ? 'es' : ''} by itself.</p>`);
  if (rep.died) ev.push(`<p>${rep.died} young stand${rep.died > 1 ? 's were' : ' was'} lost to the water.</p>`);
  for (const e of new Set(rep.events)) ev.push(`<p>${e}</p>`);
  ev.push(`<p>Hope ${rep.hope >= 0 ? 'rose' : 'fell'} by ${Math.abs(rep.hope)}. The sea is now ${g.sea.toFixed(2)} m higher than when you began.</p>`);
  const note = pickLetter(rep, { ...summary(g), sea: g.sea, money: g.money }, lettersSeen);
  $('#r-events').innerHTML = ev.join('') + (note ? `<blockquote class="note">“${note.text}”<cite>${note.who}</cite></blockquote>` : '');
  $('#btn-next').textContent = g.over ? 'See how it ended' : 'Next season';
  $('#report').classList.remove('hidden');
  updateHUD();
}

function afterReport() {
  $('#report').classList.add('hidden');
  if (g.over) { showEnding(); return; }
  mode = 'play';
  $('#btn-end').disabled = false;
  $('#btn-end small').textContent = 'Space';
  updateHUD();
  renderToolbar();
}

function showEnding() {
  mode = 'ending';
  $('#hud').classList.add('hidden');
  const sm = summary(g);
  let stars = 0;
  let title, letter;
  if (g.over === 'survived') {
    stars = sm.score >= 300 ? 3 : sm.score >= 200 ? 2 : 1;
    title = stars === 3 ? 'The village has roots' : stars === 2 ? 'The village held on' : 'The village survived';
    letter = sm.mature >= 25
      ? `Twelve years ago the sea came to our doors. Now the forest stands between us, the storks are back, and the children fish for crabs under the roots. The water is higher than ever. So is the land.`
      : sm.dikes >= 4
        ? `The wall kept us dry, and we are grateful. But the mud in front of it is gone, and every year the sea stands a little taller against the concrete. We will need to plant soon.`
        : sm.houses > 6
          ? `We are still here, and there are more of us than when we began. The storms were hard, but our houses still stand above the water, and the river still brings silt in the rains.`
          : `We are still here. Some years were hard and some families left, but our houses still stand above the water, and the river still brings silt in the rains.`;
  } else {
    title = g.over === 'lost-homes' ? 'The sea took the village' : 'The families left';
    letter = g.over === 'lost-homes'
      ? `The last house went in the monsoon of year ${Math.ceil(g.season / 2)}. The people of the village live in the city now, and on quiet evenings they talk about the river.`
      : `There was no money and no hope left, and one by one the families took the bus north. The houses are still there, standing in the water.`;
  }
  $('#e-title').textContent = title;
  $('#e-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">${STAR}</span>`).join('');
  $('#e-letter').textContent = letter;
  $('#e-chart').innerHTML = chartSVG(g.hist || []);
  const best = store.get('rw-best', {});
  const prev = best[g.coast];
  if (!prev || sm.score > prev.score) { best[g.coast] = { score: sm.score, stars }; store.set('rw-best', best); }
  $('#e-coast').textContent = `${COASTS[g.coast].name}${prev && sm.score > prev.score ? ' · new best!' : prev ? ` · best ${prev.score}` : ''}`;
  renderCoasts();
  if (g.over === 'survived') {
    unlock('twelve_years');
    if (stars === 3) unlock('three_stars');
    if (g.coast === 'sinking') unlock('sinking_survived');
    if (!g.stats.built.dike) unlock('no_concrete');
  }
  showBoard(sm.score, stars);
  $('#e-stats').innerHTML = [
    ['Homes', sm.houses], ['Grown mangroves', sm.mature], ['Community houses', sm.halls],
    ['Hope', sm.hope], ['Seasons', `${g.season} / ${SEASONS}`], ['Score', sm.score],
  ].map(([n, v]) => `<div><b>${v}</b>${n}</div>`).join('');
  $('#ending').classList.remove('hidden');
  if (g.over === 'survived') sound.happy(); else sound.sad();
  cam.orbit = true;
  cam.tpitch = 0.62;
  cam.tdist = 18;
}

async function showBoard(score, stars) {
  const el = $('#e-board');
  el.innerHTML = '';
  const key = `score_${g.coast}`;
  await submitScore(key, score, { mode: g.coast, label: `${stars} star${stars === 1 ? '' : 's'}` });
  const top = await topScores(key);
  if (!top || !top.length || mode !== 'ending') return;
  el.innerHTML = `<h4>Best villages on the ${COASTS[g.coast].name.toLowerCase()}</h4>` + top.map((e) => `<div class="${e.isMe ? 'me' : ''}"><span>${e.rank}. ${String(e.name ?? 'A keeper').replace(/[<>&]/g, '')}</span><b>${e.score}</b></div>`).join('');
}

// the story of the twelve years: the sea climbing against the shore and the village ground
function chartSVG(hist) {
  if (hist.length < 2) return '';
  const Wd = 560, Ht = 170, pl = 44, pr = 26, pt = 14, pb = 26;
  const vals = hist.flatMap((h) => [h.sea, h.shore, h.village]);
  const lo = Math.floor(Math.min(...vals) * 4) / 4 - 0.1, hi = Math.ceil(Math.max(...vals) * 4) / 4 + 0.1;
  const X = (i) => pl + (i / (SEASONS)) * (Wd - pl - pr);
  const Y = (v) => pt + (1 - (v - lo) / (hi - lo)) * (Ht - pt - pb);
  const line = (k) => hist.map((h, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(h[k]).toFixed(1)}`).join('');
  const area = `${line('sea')}L${X(hist.length - 1).toFixed(1)},${Ht - pb}L${X(0)},${Ht - pb}Z`;
  let grid = '';
  for (let v = Math.ceil(lo * 2) / 2; v <= hi; v += 0.5) grid += `<line x1="${pl}" x2="${Wd - pr}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v > 0 ? '+' : ''}${v.toFixed(1)} m</text>`;
  for (let y = 0; y <= 12; y += 3) grid += `<text x="${X(y * 2)}" y="${Ht - 8}" text-anchor="middle">${y ? 'year ' + y : 'start'}</text>`;
  return `<svg viewBox="0 0 ${Wd} ${Ht}" role="img" aria-label="Sea level and land height over twelve years">${grid}
    <path d="${area}" class="sea-a"/><path d="${line('sea')}" class="sea"/><path d="${line('shore')}" class="shore"/><path d="${line('village')}" class="village"/></svg>
    <div class="legend"><span class="k sea"></span>Sea level <span class="k shore"></span>Shore mud <span class="k village"></span>Village ground</div>`;
}

// ---------- screens ----------
function hideScreens() { document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden')); }
function toTitle() {
  mode = 'title';
  hideScreens();
  $('#hud').classList.add('hidden');
  $('#title').classList.remove('hidden');
  cam.orbit = true;
  cam.tpitch = 0.5;
  cam.tdist = 16;
}

$('#btn-start').onclick = startGame;
$('#btn-how').onclick = () => { sound.start(); $('#how').classList.remove('hidden'); };
$('#btn-end').onclick = nextSeason;
$('#btn-next').onclick = afterReport;
$('#btn-again').onclick = startGame;
$('#btn-title').onclick = toTitle;
$('#btn-risk').onclick = () => setRisk(!riskOn);
document.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => act(b.dataset.act)));
function act(a) {
  if (a === 'sound') { sound.start(); sound.setOn(!sound.on); $('[data-act="sound"]').classList.toggle('off', !sound.on); }
  else if (a === 'help') $('#how').classList.remove('hidden');
  else if (a === 'close-how') $('#how').classList.add('hidden');
  else if (a === 'menu') toTitle();
  else if (a === 'undo') undo();
  else if (a === 'guide') setGuide($('#guide').classList.contains('hidden'));
  else if (a === 'labels') setLabels($('#pins').classList.contains('hidden'));
}
$('[data-act="sound"]').classList.toggle('off', !sound.on);

// ---------- input ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const canvas = $('#c');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let drag = null;
canvas.addEventListener('pointermove', (ev) => {
  if (drag) {
    cam.tyaw -= (ev.clientX - drag.x) * 0.006;
    cam.tpitch = Math.max(0.45, Math.min(1.25, cam.tpitch + (ev.clientY - drag.y) * 0.004));
    drag.x = ev.clientX; drag.y = ev.clientY;
    return;
  }
  mouse = { x: ev.clientX, y: ev.clientY };
  moveHover();
  if (mode !== 'play') return;
  ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, world.camera);
  const c = board.cellAt(ray.ray);
  if ((c && hover && c.x === hover.x && c.z === hover.z) || (!c && !hover)) return;
  hover = c;
  refreshHover();
});
canvas.addEventListener('pointerdown', (ev) => {
  sound.start();
  if (ev.button === 2 || ev.button === 1) { drag = { x: ev.clientX, y: ev.clientY }; return; }
  if (mode === 'play') place(hover);
  else if (mode === 'busy') hurry = 4;
});
window.addEventListener('pointerup', () => (drag = null));
canvas.addEventListener('pointerleave', () => { hover = null; refreshHover(); });
canvas.addEventListener('wheel', (ev) => { cam.tdist = Math.max(8, Math.min(30, cam.tdist * (1 + Math.sign(ev.deltaY) * 0.08))); }, { passive: true });
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'escape') { if (!$('#how').classList.contains('hidden')) act('close-how'); else if (mode === 'play') toTitle(); return; }
  if (mode === 'report' && (k === ' ' || k === 'enter')) { ev.preventDefault(); afterReport(); return; }
  if (mode === 'busy' && k === ' ') { ev.preventDefault(); hurry = 4; return; }
  if (mode !== 'play') return;
  const n = parseInt(k, 10);
  if (n >= 1 && n <= TOOL_ORDER.length) chooseTool(TOOL_ORDER[n - 1]);
  else if (k === ' ') { ev.preventDefault(); nextSeason(); }
  else if (k === 'f') setRisk(!riskOn);
  else if (k === 'q') cam.tyaw -= Math.PI / 8;
  else if (k === 'e') cam.tyaw += Math.PI / 8;
  else if (k === 'm') act('sound');
  else if (k === 'z') undo();
  else if (k === 'g') act('guide');
  else if (k === 'l') act('labels');
  else if (k === '?' || k === 'h') act('help');
});

// ---------- rain and lightning ----------
const rain = (() => {
  const n = 3000;
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 40, y = Math.random() * 16, z = (Math.random() - 0.5) * 40;
    pos.set([x, y, z, x + 0.06, y - 0.45, z], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xb8c6d4, transparent: true, opacity: 0.35 }));
  m.visible = false;
  world.scene.add(m);
  return m;
})();
let flashT = 0;
function flash() { flashT = 1; }

// ---------- loop ----------
const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  world.updateLook(dt);
  world.sky.uniforms.uTime.value = time;
  const wu = board.water.uniforms;
  wu.uSunDir.value.copy(world.look.cur.sunDir);
  wu.uSunCol.value.copy(world.look.cur.sun);
  wu.uSky.value.copy(world.look.cur.skyHor).lerp(world.look.cur.skyTop, 0.75);
  wu.uFog.value.copy(world.look.cur.fog);
  wu.uFogD.value = world.look.cur.fogD;
  wu.uStorm.value += ((world.look.target === 'storm' ? 1 : 0) - wu.uStorm.value) * Math.min(1, dt);
  if (rain.visible) { rain.position.y = -((time * 22) % 8); }
  if (flashT > 0) { flashT -= dt * 2.5; world.renderer.toneMappingExposure = 1 + Math.max(0, flashT) * 1.8; } else world.renderer.toneMappingExposure = 1;
  if (cam.orbit) cam.tyaw += dt * 0.04;
  cam.yaw += (cam.tyaw - cam.yaw) * Math.min(1, dt * 4);
  cam.pitch += (cam.tpitch - cam.pitch) * Math.min(1, dt * 2.5);
  cam.dist += (cam.tdist - cam.dist) * Math.min(1, dt * 3);
  const c = world.camera;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  // the camera looks north, from the sea toward the village
  c.position.set(cam.target.x + Math.sin(cam.yaw) * cam.dist * cp, cam.dist * sp, cam.target.z + Math.cos(cam.yaw) * cam.dist * cp);
  c.lookAt(cam.target.x, cam.orbit ? 1.2 : 0, cam.target.z - (cam.orbit ? 0 : 0.15));
  world.sun.target.position.set(0, 0, 0);
  board.tick(time, dt);
  if (mode !== 'title' && mode !== 'ending') { world.camera.updateMatrixWorld(); movePins(world.camera); }
  world.composer.render();
  requestAnimationFrame(frame);
}
board.ambient(g);
toTitle();
frame();
requestAnimationFrame(() => markReady());

window.__rw = { board, world, get g() { return g; }, get mode() { return mode; }, startGame, nextSeason, afterReport, place, setTool: chooseTool, updateHUD,
  cellScreen(x, z) { const v = new THREE.Vector3(x - (W - 1) / 2, Math.max(g.cells[idx(x, z)].e, g.sea) * VS, z - (H - 1) / 2); v.project(world.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; } };
