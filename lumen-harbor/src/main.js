import * as THREE from 'three';
import './style.css';
import { createWorld, TILE } from './scene.js';
import { Board } from './board.js';
import { Sound } from './audio.js';
import { makeSkyLanterns } from './models.js';
import { key, emptyState, cloneState, buildMap } from './core/beam.js';
import { hint as findHint, solve } from './core/solver.js';
import { deserializeState } from './core/generate.js';
import CHAPTERS from './levels.json';
import { ICONS, STAR } from './icons.js';
import { startPlatform, markReady, unlock, submitScore } from './platform.js';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';

const $ = (s) => document.querySelector(s);
document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = ICONS[el.dataset.icon]));
const world = createWorld($('#c'));
const sound = new Sound();
startPlatform(sound);
const lanterns = makeSkyLanterns(260);
world.scene.add(lanterns);

// ---------- progress ----------
let progress = { stars: {}, endlessBest: 0, daily: {} };
try { progress = { ...progress, ...JSON.parse(localStorage.getItem('lh-progress') || '{}') }; } catch (e) {}
const save = () => { try { localStorage.setItem('lh-progress', JSON.stringify(progress)); } catch (e) {} };

const ALL = [];
CHAPTERS.forEach((ch, ci) => ch.levels.forEach((l, li) => l && ALL.push({ ...l, id: `${ci + 1}-${li + 1}`, ci, li, chapter: ch })));

const TIPS = {
  '1-1': 'Click the sea where the beam passes to drop a mirror. Light the boat and it can find its way home.',
  '1-2': 'Click a mirror again to turn it. Right click takes it back into your hands.',
  '1-3': 'Mirrors with a gold ring are anchored in place, but you can click them to turn them.',
  '1-4': 'Grey stone mirrors without a ring never move.',
  '1-5': 'Stuck? Press H for a hint. Using the fewest pieces earns three stars.',
  '1-7': 'Two lighthouses tonight. Every boat must be lit at the same moment.',
  '2-1': 'Lantern glass lets only its own colour through. A boat wants exactly the colour of its sail.',
  '2-2': 'Red light and blue light are different lights. Send each one to its sail.',
  '2-3': 'Amber glass keeps red and green. Teal glass keeps green and blue. Light through both turns green.',
  '2-5': 'These lighthouses already burn violet and teal.',
  '3-1': 'A prism splits a beam to the left and the right. Press 2 to pick it up.',
  '3-6': 'Two colours landing on one sail mix: red and blue make violet.',
  '4-1': 'Light that falls into a whirlpool rises from its twin and keeps going the same way.',
};

// ---------- game state ----------
let mode = 'title'; // title | play | won
let current = null; // level object
let board = null;
let state = null;
let undo = [];
let tool = 'mirror';
let hover = null;
let solvedOnce = false;
let hintsUsed = 0;
let solution = null;
let endless = null; // { streak, daily }

const cam = { yaw: 0, tyaw: 0, dist: 14, tdist: 14, pitch: 0.92, tpitch: 0.92, tx: 0, ly: 0, target: new THREE.Vector3(), orbit: false };

function invLeft(t) {
  const used = [...state.placed.values()].filter((p) => p.t === t).length;
  return (current.inv[t] || 0) - used;
}

function loadLevel(level, opts = {}) {
  if (board) board.dispose();
  if (opts.showcase) mode = 'title';
  current = level;
  board = new Board(world, level);
  state = emptyState();
  undo = [];
  hintsUsed = 0;
  solvedOnce = false;
  solution = level.solution ? deserializeState(level.solution) : null;
  tool = (level.inv.mirror || 0) > 0 ? 'mirror' : 'prism';
  const span = Math.max(level.w, level.h * 1.15) * TILE;
  cam.tdist = span * 1.55 + 3.5;
  cam.target.set(0, 0, 0.6);
  cam.tyaw = 0;
  cam.orbit = !!opts.showcase;
  cam.tpitch = opts.showcase ? 0.42 : 0.92;
  cam.tx = 0;
  if (opts.showcase) cam.tdist = span * 1.3 + 4;
  world.uniforms.uGrid.value = opts.showcase ? 0 : 1;
  if (opts.showcase && solution) {
    state = cloneState(solution);
    for (const [k, p] of state.placed) board.setPiece(k, p);
    for (const [k, o] of state.rotors) board.setRotor(k, o);
  }
  if (!opts.showcase) mode = 'play';
  refresh(true);
  if (!opts.showcase) {
    show('#hud');
    $('#lvl-chapter').textContent = level.endless ? (level.daily ? "Tonight's tide" : `Endless tides · streak ${endless.streak}`) : `${level.chapter.name} · Night ${level.li + 1}`;
    $('#lvl-title').textContent = level.endless ? level.title : levelTitle(level);
    const tip = TIPS[level.id];
    $('#tip').textContent = tip || '';
    $('#tip').classList.toggle('hidden', !tip);
    renderToolbar();
  }
}

const NAMES = ['First Light', 'Two Turns', 'Gold Ring', 'Stone Mirror', 'Narrow Channel', 'Turning Tide', 'Twin Towers', 'Long Way Round',
  'Red Glass', 'Two Colours', 'Green Water', 'Three Glasses', 'Violet Keeper', 'Amber Shoal', 'Painted Fog', 'Festival Fleet',
  'Split Light', 'Crystal Fork', 'Coloured Fork', 'Ring and Prism', 'Three Sails', 'Violet Sail', 'Glass Reef', 'Mixing Bowl',
  'The Whirlpool', 'Deep Turn', 'Spiral Fork', 'Twin Pools', 'Undertow', 'Violet Vortex', 'Two Lights Out', 'Homecoming'];
const levelTitle = (l) => NAMES[l.ci * 8 + l.li] || `Night ${l.li + 1}`;

function refresh(silent) {
  const { t, newly } = board.update(state);
  if (!silent) newly.forEach((i) => sound.shipLit(i));
  board.lastTrace = t;
  if (mode === 'play' || mode === 'won') {
    $('#ships-count').innerHTML = `Boats lit <b>${t.ok}</b> / ${t.total}`;
    renderToolbar();
  }
  if (mode === 'play' && t.solved && !solvedOnce) onWin();
}

function renderToolbar() {
  const tb = $('#toolbar');
  tb.innerHTML = '';
  const tools = [
    ['mirror', ICONS.mirror, 'Mirror', '1'],
    ['prism', ICONS.prism, 'Prism', '2'],
  ];
  for (const [t, ic, name, k] of tools) {
    if (!(current.inv[t] > 0)) continue;
    const b = document.createElement('button');
    const left = invLeft(t);
    b.className = 'tool' + (tool === t ? ' sel' : '') + (left <= 0 ? ' empty' : '');
    b.innerHTML = `<span class="k">${k}</span><span class="ic">${ic}</span>${name} <span class="n">×${left}</span>`;
    b.onclick = () => { tool = t; sound.turn(); renderToolbar(); };
    tb.appendChild(b);
  }
}

function push() { undo.push(cloneState(state)); if (undo.length > 200) undo.shift(); }

function clickCell(cell, button) {
  if (mode !== 'play' || !cell) return;
  const k = key(cell.x, cell.y);
  const ent = board.map.get(k);
  const placed = state.placed.get(k);
  if (button === 2) {
    if (placed) { push(); state.placed.delete(k); board.setPiece(k, null); sound.remove(); refresh(); }
    return;
  }
  if (ent) {
    if (ent.t === 'rotor') {
      push();
      const o = 1 - (state.rotors.get(k) ?? ent.o);
      state.rotors.set(k, o);
      board.setRotor(k, o);
      sound.turn();
      refresh();
    } else sound.nope();
    return;
  }
  if (placed) {
    push();
    if (placed.t === 'mirror' && tool === 'mirror') state.placed.set(k, { t: 'mirror', o: 1 - placed.o });
    else if (placed.t !== tool && invLeft(tool) > 0) state.placed.set(k, tool === 'mirror' ? { t: 'mirror', o: 0 } : { t: 'prism' });
    else if (placed.t === 'mirror') state.placed.set(k, { t: 'mirror', o: 1 - placed.o });
    else { undo.pop(); sound.nope(); return; }
    board.setPiece(k, state.placed.get(k));
    sound.turn();
    refresh();
    return;
  }
  if (invLeft(tool) <= 0) {
    const other = tool === 'mirror' ? 'prism' : 'mirror';
    if (invLeft(other) > 0 && current.inv[other] > 0) tool = other;
    else { sound.nope(); flashTip('No pieces left. Right click a piece to pick it back up.'); return; }
  }
  push();
  const p = tool === 'mirror' ? { t: 'mirror', o: 0 } : { t: 'prism' };
  // a fresh mirror faces the way that bends the beam toward a boat if one way is clearly better
  if (p.t === 'mirror' && current.ci === 0 && current.li < 2) p.o = bestOrientation(k);
  state.placed.set(k, p);
  board.setPiece(k, p);
  sound.place();
  refresh();
}

function bestOrientation(k) {
  let best = 0, bestOk = -1;
  for (const o of [0, 1]) {
    const s = cloneState(state);
    s.placed.set(k, { t: 'mirror', o });
    const t = board.update(s).t;
    const score = t.ok * 10 + t.ships.filter((x) => x.r).length;
    if (score > bestOk) { bestOk = score; best = o; }
  }
  board.update(state);
  return best;
}

let tipTimer = 0;
function flashTip(text) {
  const el = $('#tip');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => { const t = TIPS[current?.id]; if (t && mode === 'play') el.textContent = t; else el.classList.add('hidden'); }, 3500);
}

function doUndo() {
  if (mode !== 'play' || !undo.length) return;
  applyState(undo.pop());
  sound.remove();
}
function doReset() {
  if (mode === 'won') { $('#win').classList.add('hidden'); mode = 'play'; board.dock(); cam.tx = 0; }
  if (mode !== 'play') return;
  push();
  applyState(emptyState());
  solvedOnce = false;
  sound.remove();
}
function applyState(s) {
  for (const k of new Set([...state.placed.keys(), ...s.placed.keys()])) board.setPiece(k, s.placed.get(k));
  state = s;
  for (const e of current.entities) if (e.t === 'rotor') { const k = key(e.x, e.y); board.setRotor(k, state.rotors.get(k) ?? e.o); }
  refresh(true);
}

function doHint() {
  if (mode !== 'play') return;
  if (!solution) {
    const r = solve(current, { maxDepth: 6, nodeLimit: 120000 });
    if (r.solutions.length) solution = r.solutions[0];
  }
  if (!solution) return;
  const h = findHint(current, state, solution);
  if (!h) return;
  hintsUsed++;
  push();
  const [x, y] = h.k.split(',').map(Number);
  if (h.kind === 'remove') { state.placed.delete(h.k); board.setPiece(h.k, null); flashTip('That piece was in the way. It is back in your hands.'); }
  else if (h.kind === 'rotor') { state.rotors.set(h.k, h.o); board.setRotor(h.k, h.o); flashTip('The ringed mirror needed a turn.'); }
  else {
    // if the inventory is full, free a wrong piece first (findHint already returns wrong ones first)
    state.placed.set(h.k, { ...h.p });
    board.setPiece(h.k, h.p);
    flashTip(h.p.t === 'prism' ? 'A prism belongs here.' : 'A mirror belongs here.');
  }
  sound.place();
  refresh();
  void x; void y;
}

function starsFor() {
  const used = state.placed.size;
  const par = current.par ?? used;
  let s = used <= par ? 3 : used <= par + 1 ? 2 : 1;
  if (hintsUsed > 0) s = Math.min(s, used <= par && hintsUsed === 1 ? 2 : 1);
  return s;
}

function onWin() {
  solvedOnce = true;
  mode = 'won';
  sound.win();
  const stars = starsFor();
  lanternBoost = 1;
  setTimeout(() => board.sailAway(), 700);
  let next = null;
  if (current.endless) {
    if (current.daily) { progress.daily[current.dailyKey] = Math.max(progress.daily[current.dailyKey] || 0, stars); }
    else { endless.streak++; progress.endlessBest = Math.max(progress.endlessBest, endless.streak); }
    save();
    if (current.daily) unlock('tonights_tide');
    else {
      if (endless.streak >= 5) unlock('endless_5');
      if (endless.streak >= 10) unlock('endless_10');
      submitScore('endless_streak', endless.streak, { mode: 'endless' });
    }
    $('#win-title').textContent = current.daily ? "Tonight's fleet is home" : 'The fleet is home';
    $('#win-text').textContent = current.daily ? 'A new tide comes in tomorrow night.' : `Streak ${endless.streak} · best ${progress.endlessBest}`;
    $('#btn-next').textContent = current.daily ? 'Endless tides' : 'Next tide';
  } else {
    progress.stars[current.id] = Math.max(progress.stars[current.id] || 0, stars);
    save();
    checkAchievements();
    const i = ALL.findIndex((l) => l.id === current.id);
    next = ALL[i + 1] || null;
    const lit = current.entities.filter((e) => e.t === 'ship').length;
    $('#win-title').textContent = lit > 1 ? 'The boats are home' : 'The boat is home';
    $('#win-text').textContent = `You used ${state.placed.size} piece${state.placed.size === 1 ? '' : 's'}. The keeper's best is ${current.par}.` + (hintsUsed ? ` Hints used: ${hintsUsed}.` : '');
    $('#btn-next').textContent = next ? 'Next night' : 'Back to the harbour';
  }
  $('#win-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">${STAR}</span>`).join('');
  setTimeout(() => { if (mode === 'won') { show('#win', true); cam.tx = -3.2; } }, 1500);
  winNext = next;
}
let winNext = null;

const CH_IDS = ['calm_bay', 'lantern_glass', 'prism_reef', 'whirlpool_night'];
function checkAchievements() {
  unlock('first_light');
  CHAPTERS.forEach((ch, ci) => {
    const ids = ALL.filter((l) => l.ci === ci).map((l) => l.id);
    if (ids.every((id) => progress.stars[id])) unlock(CH_IDS[ci]);
    if (ids.every((id) => progress.stars[id] === 3)) unlock('keepers_best');
  });
  if (ALL.every((l) => progress.stars[l.id])) unlock('every_night');
  const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  submitScore('stars', total, { label: `${Object.keys(progress.stars).length} nights` });
}
let lanternBoost = 0;

function goNext() {
  $('#win').classList.add('hidden');
  if (current.endless) { startEndless(false); return; }
  if (!winNext) { openSelect(); return; }
  startLevel(winNext);
}

function startLevel(l) {
  sound.start();
  hideScreens();
  if (l.li === 0) {
    $('#cc-num').textContent = `Chapter ${l.ci + 1}`;
    $('#cc-name').textContent = l.chapter.name;
    $('#cc-blurb').textContent = l.chapter.blurb;
    loadLevel(l);
    $('#hud').classList.add('hidden');
    show('#chapter-card', true);
    $('#chapter-card').onclick = () => { $('#chapter-card').classList.add('hidden'); show('#hud', true); };
  } else loadLevel(l);
}

// ---------- endless (generated in a worker) ----------
let worker = null;
const ENDLESS_TIERS = [
  { w: 6, h: 6, lights: [7], mirrors: 2, rocks: 3, ships: 1, rotors: 1 },
  { w: 6, h: 6, lights: [7, 7], mirrors: 2, filters: [1, 4], rocks: 3, ships: 2, needColors: 2 },
  { w: 7, h: 7, lights: [7], mirrors: 2, prisms: 1, filters: [3, 6], rocks: 4, ships: 2 },
  { w: 7, h: 7, lights: [7, 7], mirrors: 3, pools: 1, filters: [1, 2, 4], rocks: 5, ships: 2, needColors: 2 },
  { w: 7, h: 7, lights: [7], mirrors: 3, prisms: 1, pools: 1, filters: [1, 4], rotors: 1, rocks: 5, ships: 2, nodeLimit: 60000 },
];
const TIDE_NAMES = ['Salt Wind', 'Low Moon', 'Quiet Swell', 'Ember Night', 'Glass Calm', 'Far Bell', 'Ink Water', 'Paper Sky', 'Slow Current', 'Lantern Rain'];

function startEndless(daily) {
  sound.start();
  hideScreens();
  show('#loading', true);
  if (!endless || daily) endless = { streak: 0 };
  let cfg, seed;
  if (daily) {
    const d = new Date();
    const dk = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    cfg = { ...ENDLESS_TIERS[3 + (Number(dk) % 2)] };
    seed = Number(dk);
    endless.dailyKey = dk;
  } else {
    cfg = { ...ENDLESS_TIERS[Math.min(ENDLESS_TIERS.length - 1, Math.floor(endless.streak / 2))] };
    seed = Math.floor(Math.random() * 1e9);
  }
  if (!worker) worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (ev) => {
    $('#loading').classList.add('hidden');
    const level = ev.data;
    if (!level) { startEndless(daily); return; }
    level.endless = true;
    level.daily = daily;
    level.dailyKey = endless.dailyKey;
    level.title = TIDE_NAMES[seed % TIDE_NAMES.length];
    level.id = 'endless';
    loadLevel(level);
  };
  worker.postMessage({ cfg, seed });
}

// ---------- screens ----------
function hideScreens() { document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden')); }
function show(sel, keep) {
  if (!keep && sel !== '#hud') hideScreens();
  $(sel).classList.remove('hidden');
}

function openSelect() {
  mode = 'title';
  $('#hud').classList.add('hidden');
  showcase();
  const box = $('#chapters');
  box.innerHTML = '';
  const nextId = ALL.find((l) => !progress.stars[l.id])?.id;
  CHAPTERS.forEach((ch, ci) => {
    const d = document.createElement('div');
    d.className = 'chapter';
    const got = ch.levels.reduce((a, l, li) => a + (progress.stars[`${ci + 1}-${li + 1}`] || 0), 0);
    d.innerHTML = `<h3>${ci + 1}. ${ch.name} <small class="got">${STAR} ${got} / ${ch.levels.length * 3}</small></h3><p>${ch.blurb}</p>`;
    const grid = document.createElement('div');
    grid.className = 'levels';
    ch.levels.forEach((l, li) => {
      if (!l) return;
      const id = `${ci + 1}-${li + 1}`;
      const st = progress.stars[id] || 0;
      const b = document.createElement('button');
      b.className = 'lv' + (st ? ' done' : '') + (id === nextId ? ' next' : '');
      b.innerHTML = `${li + 1}<span class="st">${[1, 2, 3].map((n) => `<span class="${n <= st ? 'on' : ''}">${STAR}</span>`).join('')}</span>`;
      b.title = NAMES[ci * 8 + li];
      b.onclick = () => startLevel(ALL.find((x) => x.id === id));
      grid.appendChild(b);
    });
    d.appendChild(grid);
    box.appendChild(d);
  });
  show('#select');
}

function showcase() {
  const l = ALL.find((x) => x.id === '2-8') || ALL[ALL.length - 1];
  loadLevel(l, { showcase: true });
  mode = 'title';
}

function toTitle() {
  mode = 'title';
  $('#hud').classList.add('hidden');
  showcase();
  show('#title');
}

$('#btn-play').onclick = () => {
  sound.start();
  const next = ALL.find((l) => !progress.stars[l.id]);
  if (!Object.keys(progress.stars).length) startLevel(ALL[0]);
  else openSelect();
  void next;
};
$('#btn-endless').onclick = () => startEndless(false);
$('#btn-daily').onclick = () => startEndless(true);
$('#btn-next').onclick = goNext;
$('#btn-stay').onclick = () => { $('#win').classList.add('hidden'); cam.tx = 0; };
$('#btn-levels').onclick = openSelect;
document.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => act(b.dataset.act)));
function act(a) {
  if (a === 'undo') doUndo();
  else if (a === 'reset') doReset();
  else if (a === 'hint') doHint();
  else if (a === 'sound') { sound.start(); sound.setOn(!sound.on); syncSound(); }
  else if (a === 'menu') { if (current?.endless) toTitle(); else openSelect(); }
  else if (a === 'title') toTitle();
}
function syncSound() { document.querySelector('[data-act="sound"]').classList.toggle('off', !sound.on); }
syncSound();

// ---------- input ----------
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1);
const ndc = new THREE.Vector2();
function cellAt(ev) {
  if (!board) return null;
  ndc.set((ev.clientX / window.innerWidth) * 2 - 1, -(ev.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, world.camera);
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, p)) return null;
  return board.worldToCell(p);
}
const canvas = $('#c');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointermove', (ev) => {
  if (mode !== 'play') { world.uniforms.uHover.value.z = 0; return; }
  const c = cellAt(ev);
  const same = hover && c && hover.x === c.x && hover.y === c.y;
  hover = c;
  if (!same) updateHover();
});
function updateHover() {
  const u = world.uniforms.uHover.value;
  if (!hover || mode !== 'play') { u.z = 0; board?.showGhost(null); return; }
  const p = board.cellToWorld(hover.x, hover.y);
  u.set(p.x, p.z, 1);
  const k = key(hover.x, hover.y);
  const free = !board.map.has(k) && !state.placed.has(k);
  board.showGhost(free && invLeft(tool) > 0 ? hover : null, tool);
  canvas.style.cursor = !board.map.has(k) || board.map.get(k).t === 'rotor' ? 'pointer' : 'default';
}
canvas.addEventListener('pointerdown', (ev) => {
  sound.start();
  if (mode !== 'play') return;
  const c = cellAt(ev);
  if (ev.button === 1) return;
  clickCell(c, ev.button === 2 || ev.shiftKey ? 2 : 0);
  updateHover();
});
canvas.addEventListener('wheel', (ev) => {
  cam.tdist = Math.max(6, Math.min(30, cam.tdist * (1 + Math.sign(ev.deltaY) * 0.08)));
}, { passive: true });
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'escape') {
    if (!$('#chapter-card').classList.contains('hidden')) { $('#chapter-card').click(); return; }
    if (mode === 'play' || mode === 'won') act('menu'); else toTitle();
    return;
  }
  if (!$('#chapter-card').classList.contains('hidden') && (k === ' ' || k === 'enter')) { $('#chapter-card').click(); return; }
  if (mode === 'won' && (k === 'enter' || k === ' ')) { goNext(); return; }
  if (k === 'z' || (ev.ctrlKey && k === 'z')) doUndo();
  else if (k === 'r') doReset();
  else if (k === 'h') doHint();
  else if (k === 'm') act('sound');
  else if (k === '1' && current?.inv.mirror) { tool = 'mirror'; renderToolbar(); updateHover(); }
  else if (k === '2' && current?.inv.prism) { tool = 'prism'; renderToolbar(); updateHover(); }
  else if (k === 'q' || k === 'arrowleft') cam.tyaw -= Math.PI / 8;
  else if (k === 'e' || k === 'arrowright') cam.tyaw += Math.PI / 8;
  else if (k === 'arrowup') cam.tdist = Math.max(6, cam.tdist * 0.92);
  else if (k === 'arrowdown') cam.tdist = Math.min(30, cam.tdist * 1.08);
});

// ---------- loop ----------
const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  const u = world.uniforms;
  u.uTime.value = time;
  world.scene.children.forEach((c) => c.userData?.stars && (c.userData.stars.uniforms.uTime.value = time));
  lanterns.material.uniforms.uTime.value = time;
  lanternBoost = Math.max(0, lanternBoost - dt * 0.08);
  lanterns.material.uniforms.uBoost.value = lanternBoost;
  if (cam.orbit) cam.tyaw += dt * 0.05;
  cam.yaw += (cam.tyaw - cam.yaw) * Math.min(1, dt * 5);
  cam.dist += (cam.tdist - cam.dist) * Math.min(1, dt * 4);
  cam.pitch += (cam.tpitch - cam.pitch) * Math.min(1, dt * 2.5);
  cam.target.x += (cam.tx - cam.target.x) * Math.min(1, dt * 2.5);
  const c = world.camera;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const bob = cam.orbit ? Math.sin(time * 0.3) * 0.4 : 0;
  c.position.set(cam.target.x + Math.sin(cam.yaw) * cam.dist * cp, cam.dist * sp + bob, cam.target.z + Math.cos(cam.yaw) * cam.dist * cp);
  cam.ly += ((cam.orbit ? 3.2 : 0) - cam.ly) * Math.min(1, dt * 2.5);
  c.lookAt(cam.target.x, cam.ly, cam.target.z - (cam.orbit ? 0 : 0.4));
  if (board) board.tick(time, dt);
  world.composer.render();
  requestAnimationFrame(frame);
}

toTitle();
frame();
requestAnimationFrame(() => markReady());
window.__lh = {
  cellScreen(x, y) { const v = board.cellToWorld(x, y); v.y = 0.1; v.project(world.camera); return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight }; }, get state() { return state; }, get current() { return current; }, get mode() { return mode; }, ALL, clickCell, act, startLevel, applyState: (s) => applyState(s), solutionOf: () => solution, buildMap };
