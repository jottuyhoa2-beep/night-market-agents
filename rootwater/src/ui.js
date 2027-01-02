// The parts of the interface that explain the map: info panel, map guide, pins, season timeline, tooltips.
import * as THREE from 'three';
import { W, H, SEASONS, TOOLS, COST, forecastFor } from './core/sim.js';
import { GUIDE, COLOUR, LOOKS, lookOf } from './guide.js';
import { ICONS } from './icons.js';
import { cellWorld, VS } from './world.js';
import { makeThumbs } from './thumbs.js';

const $ = (s) => document.querySelector(s);
const thumbs = makeThumbs();
const TOOL_LOOK = { mangrove: 'forest' };
export const pic = (id, kind = id) => (thumbs[id] ? `<img src="${thumbs[id]}" alt="" draggable="false">` : ICONS[kind] || ICONS.home);
export const toolPic = (t) => (t === 'restore' ? ICONS.restore : pic(TOOL_LOOK[t] || t, t));

// ---------- info panel for the chosen tool ----------
export function renderInfo(t, g) {
  const i = GUIDE[t], short = COST[t] - g.money;
  const el = $('#info');
  el.style.setProperty('--kind', COLOUR[t]);
  el.innerHTML = `<div class="info-head"><div class="info-pic">${toolPic(t)}</div><div><b>${TOOLS[t].name}</b>
    <span class="price">${ICONS.coin}${COST[t]}${short > 0 ? `<em>${short} short</em>` : ''}</span></div></div>
    <dl><dt>Where</dt><dd>${i.where}</dd><dt>Gives</dt><dd>${i.gives}</dd><dt class="good">Good</dt><dd>${i.good}</dd><dt class="care">Careful</dt><dd>${i.care}</dd></dl>`;
}

// ---------- map guide: what everything looks like, and how many there are ----------
let guideHTML = '';
export function renderGuide(g, onPoint) {
  const html = LOOKS.map((l) => {
    const n = g.cells.filter(l.test).length;
    return `<div class="look${n ? '' : ' none'}${l.bad ? ' bad' : ''}" data-look="${l.id}" style="--kind:${COLOUR[l.kind]}"><span class="look-pic">${pic(l.id, l.kind)}</span><span>${l.name}</span><b>${n || ''}</b></div>`;
  }).join('');
  if (html === guideHTML) return;
  guideHTML = html;
  $('#guide-list').innerHTML = html;
  document.querySelectorAll('[data-look]').forEach((el) => {
    const l = LOOKS.find((k) => k.id === el.dataset.look);
    el.onpointerenter = () => onPoint(l);
    el.onpointerleave = () => onPoint(null);
  });
}

// ---------- pins over the map: one for each group of touching cells of the same look ----------
let pins = [];
export function buildPins(g, board) {
  const seen = new Set();
  const box = $('#pins');
  box.innerHTML = '';
  pins = [];
  for (let i = 0; i < W * H; i++) {
    const look = lookOf(g.cells[i]);
    if (!look || seen.has(i)) continue;
    const group = [], todo = [i];
    seen.add(i);
    while (todo.length) {
      const k = todo.pop(), x = k % W, z = Math.floor(k / W);
      group.push(k);
      for (const [a, b] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
        const n = b * W + a;
        if (a < 0 || b < 0 || a >= W || b >= H || seen.has(n) || lookOf(g.cells[n]) !== look) continue;
        seen.add(n); todo.push(n);
      }
    }
    // stand the pin on the cell nearest the middle of the group
    const mx = group.reduce((s, k) => s + (k % W), 0) / group.length, mz = group.reduce((s, k) => s + Math.floor(k / W), 0) / group.length;
    const far = (k) => (k % W - mx) ** 2 + (Math.floor(k / W) - mz) ** 2;
    const at = group.reduce((a, b) => (far(b) < far(a) ? b : a));
    const el = document.createElement('div');
    el.className = 'pin' + (look.bad ? ' bad' : '');
    el.style.setProperty('--kind', COLOUR[look.kind]);
    el.innerHTML = `<i>${look.kind === 'house' ? ICONS.home : ICONS[look.kind]}</i>${group.length > 1 ? `<b>${group.length}</b>` : ''}`;
    box.appendChild(el);
    const tall = { house: 1.3, hall: 1.4, mangrove: [0.8, 0.9, 1.25, 1.6][g.cells[at].s], dike: 1, sluice: 1.3, oyster: 0.5 }[look.kind] || 0.5;
    const p = cellWorld(at % W, Math.floor(at / W));
    pins.push({ el, pos: new THREE.Vector3(p.x, Math.max(g.cells[at].e, g.sea) * VS + tall, p.z) });
  }
}
const v = new THREE.Vector3();
export function movePins(camera) {
  for (const p of pins) {
    v.copy(p.pos).project(camera);
    p.el.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
  }
}

// ---------- twelve years at a glance ----------
// outcomes: for each past season, 'dry' (all homes dry), 'hit' or 'lost'
export function renderTimeline(g, outcomes) {
  const max = forecastFor(g, SEASONS - 1).surge;
  const word = { dry: 'every home stayed dry', hit: 'homes were flooded', lost: 'homes were lost' };
  let h = '';
  for (let s = 0; s < SEASONS; s++) {
    const f = forecastFor(g, s), now = s === g.season;
    const what = s < g.season ? word[outcomes[s]] : `${f.kind === 'storm' ? 'storm' : 'king tide'} of about ${f.surge.toFixed(1)} m`;
    h += `<span class="${f.kind} ${s < g.season ? 'past ' + outcomes[s] : ''}${now ? ' now' : ''}" data-tip="<b>Year ${Math.floor(s / 2) + 1}, ${s % 2 ? 'monsoon' : 'dry season'}</b>${now ? ' (now)' : ''}: ${what}"><i style="height:${Math.round(18 + 82 * f.surge / max)}%"></i></span>`;
  }
  $('#timeline').innerHTML = h;
}

// ---------- tooltips for anything with data-tip ----------
export function startTooltips() {
  const el = $('#uitip');
  let on = null;
  document.addEventListener('pointerover', (ev) => {
    const t = ev.target.closest ? ev.target.closest('[data-tip]') : null;
    if (t === on) return;
    on = t;
    el.classList.toggle('hidden', !t);
    if (!t) return;
    el.innerHTML = t.dataset.tip;
    const r = t.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2)) + 'px';
    el.style.top = (r.bottom + b.height + 16 > innerHeight ? r.top - b.height - 8 : r.bottom + 8) + 'px';
  });
}
