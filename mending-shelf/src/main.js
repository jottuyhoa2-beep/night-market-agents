import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { UI, MARK, INTRO, CHAPTERS, REACT, FINALE, partsIn, isTrue, oddOne } from './story.js';
import { loadModels, buildPart, markImg, buildRoom, buildGranny } from './models.js';
import { startSound, sfx } from './sound.js';

const $ = (id) => document.getElementById(id), store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let L = (store.get('ms-lang') ?? (navigator.language || '').startsWith('vi') * 1) * 1; const t = (x) => x[L];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FAST = /[?&]fast/.test(location.search); // used by the automatic play-through on machines without a GPU
const S = { ch: -1, slots: {}, found: new Set(), done: [], held: null, busy: false, wrongs: 0, finale: false, picked: false, endLine: null };
const R = new T.WebGLRenderer({ canvas: $('c'), antialias: true }); R.shadowMap.enabled = !FAST; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new T.Scene(); scene.background = new T.Color('#1d3432'); scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.28;
const cam = new T.PerspectiveCamera(40, 1, 0.1, 60); scene.add(cam);
scene.add(new T.HemisphereLight('#a9d0d2', '#5a3420', 0.55));
const lamp = new T.SpotLight('#ffd092', 95, 16, 0.95, 0.6, 1.7); lamp.position.set(0, 5.4, 1.6); lamp.target.position.set(0, 0, 0.9); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.03; scene.add(lamp, lamp.target);
const front = new T.DirectionalLight('#ffe7c4', 0.75); front.position.set(2, 4, 8); scene.add(front);
const shelfLight = new T.PointLight('#ffb866', 0, 7, 1.6); shelfLight.position.set(0, 3.3, -1.6); scene.add(shelfLight);
const room = buildRoom(scene), granny = buildGranny(); scene.add(granny.g);
const veil = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ color: '#0c1a19', opacity: 0.72, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false })); veil.position.z = -4.6; veil.renderOrder = 5; veil.visible = false; cam.add(veil);
const handLight = new T.PointLight('#fff0d6', 0, 9, 1.2); handLight.position.set(-0.9, 1.1, -0.6); cam.add(handLight);

// ---------- pieces ----------
let pieces = {}; const shelf = [], STAND = 0.105;
const tweens = []; const ease = (x) => 1 - Math.pow(1 - x, 3);
function move(o, to, ms = 420, done) { // to: {p, q, s} in world space
  for (let i = tweens.length; i--;) if (tweens[i].o === o) tweens.splice(i, 1);
  const a = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.x }; tweens.push({ o, a, to: { p: to.p || a.p, q: to.q || a.q, s: to.s ?? a.s }, t: 0, ms: FAST ? 60 : calm ? 1 : ms, done });
}
const chapter = () => CHAPTERS[S.ch], part = (id) => chapter().parts.find((p) => p.id === id), slotOf = (id) => Object.keys(S.slots).find((s) => S.slots[s] === id);
const tall = () => innerWidth / innerHeight < 0.95;
function homes() { // where loose pieces lie
  const ch = chapter(), out = {}, n = partsIn(ch, 'body').length, by = ch.slots.map((s) => partsIn(ch, s).filter((p) => !S.done.includes(p.set)));
  // order inside each kind is fixed but never lines up with the answer
  const mixed = by.map((a, k) => a.map((_, i) => a[(i * (n === 3 ? 2 : 1) + k) % a.length]));
  if (tall()) mixed.forEach((a, r) => a.forEach((p, i) => (out[p.id] = { p: new T.Vector3((i - (a.length - 1) / 2) * 1.16, 0, 1.45 + r * 1.3), s: 0.62 })));
  else { const all = mixed.flat(), gap = 0.5, w = all.length * 0.86 + (mixed.length - 1) * gap; let x = -w / 2 + 0.43; mixed.forEach((a, k) => { a.forEach((p) => { out[p.id] = { p: new T.Vector3(x, 0, 2.05 + Math.abs(x) * -0.06), s: 0.68 }; x += 0.86; }); x += gap; }); }
  return out;
}
const level = (slot) => { let y = STAND; for (const s of chapter().slots) { if (s === slot) return y; const id = S.slots[s]; y += id ? pieces[id].userData.h : { base: 0.4, body: 1, top: 0.5 }[s]; } return y; };
const UP = new T.Quaternion();
function settle(ms) { const h = homes(); for (const id in pieces) { if (S.held === id) continue; const s = slotOf(id), o = pieces[id]; if (s) move(o, { p: new T.Vector3(0, level(s), 0), q: UP, s: 1 }, ms); else if (h[id]) move(o, { p: h[id].p, q: UP, s: h[id].s }, ms); } }

// ---------- holding a piece ----------
const lift = (o, on) => o.traverse((m) => { if (m.isMesh) { m.renderOrder = on ? 10 : 0; m.castShadow = !on; } });
let turned = 0; const spin = { q: new T.Quaternion(), v: new T.Vector2() };
function holdPose(o) { const d = 3.4, hgt = 2 * d * Math.tan(cam.fov * Math.PI / 360), w = hgt * cam.aspect, s = Math.min(hgt * 0.4, w * 0.62) / 1.2; return { d, s, y: hgt * (tall() ? 0.0 : 0.02) }; }
function hold(id) {
  if (S.busy || S.held === id) return; S.held = id; S.picked = true; sfx.pick(); const o = pieces[id]; lift(o, true); veil.visible = true; handLight.intensity = 9; spin.pitch = 0.35; spin.yaw = 2.0 - Math.atan2(o.userData.marks[0].n.x, o.userData.marks[0].n.z); turn(0, 0); spin.v.set(0, 0); turned = 0; placeHeld.k = 0; placeHeld.from = { p: o.position.clone(), s: o.scale.x, q: o.quaternion.clone() }; for (let i = tweens.length; i--;) if (tweens[i].o === o) tweens.splice(i, 1); draw();
}
function placeHeld(dt) {
  const o = pieces[S.held]; placeHeld.k = Math.min(1, (placeHeld.k || 0) + dt / (calm || FAST ? 0.03 : 0.38)); const e = ease(placeHeld.k), h = holdPose(o), f = placeHeld.from;
  const q = cam.quaternion.clone().multiply(spin.q), c = new T.Vector3(0, o.userData.h / 2, 0).multiplyScalar(h.s).applyQuaternion(q), p = cam.localToWorld(new T.Vector3(0, h.y, -h.d)).sub(c);
  o.position.lerpVectors(f.p, p, e); o.quaternion.slerpQuaternions(f.q, q, e); o.scale.setScalar(f.s + (h.s - f.s) * e);
}
function letGo() { if (!S.held) return; lift(pieces[S.held], false); S.held = null; veil.visible = false; handLight.intensity = 0; }
function putDown() { stepDone(); const id = S.held, s = slotOf(id); letGo(); sfx.drop(); if (s && putDown.take) delete S.slots[s]; putDown.take = false; settle(); draw(); }
const stepDone = () => { if (S.ch > 0) S.guide = false; };
function fit() { stepDone(); const id = S.held, p = part(id); letGo(); S.slots[p.slot] = id; sfx.fit(); settle(); say(null); draw(); }

// ---------- input ----------
const ray = new T.Raycaster(), ptr = { down: false, x: 0, y: 0, moved: 0 };
const toScreen = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, p.z]; };
function markAt(x, y) { let best = null, bd = 64; for (const m of pieces[S.held].userData.marks) { const n = new T.Vector3(0, 0, 1).applyQuaternion(m.mesh.getWorldQuaternion(new T.Quaternion())), w = m.mesh.getWorldPosition(new T.Vector3()); if (n.dot(cam.getWorldPosition(new T.Vector3()).sub(w).normalize()) < 0.18) continue; const [a, b] = toScreen(w), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = m; } } return best; }
function pieceAt(x, y) {
  ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); const objs = Object.values(pieces), hit = ray.intersectObjects(objs, true)[0];
  if (hit) { let o = hit.object; while (o && !o.userData.part) o = o.parent; if (o) return o.userData.part.id; }
  let best = null, bd = 34; for (const o of objs) { const [a, b] = toScreen(new T.Vector3(0, o.userData.h / 2, 0).multiplyScalar(o.scale.x).add(o.position)), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = o.userData.part.id; } } return best;
}
const cv = $('c');
cv.addEventListener('pointerdown', (e) => { ptr.down = true; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved = 0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (!ptr.down) { cv.style.cursor = S.held ? 'grab' : S.ch >= 0 && !S.busy && !S.finale && pieceAt(e.clientX, e.clientY) ? 'pointer' : ''; return; }
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved += Math.hypot(dx, dy); if (S.held) { spin.v.set(dx, dy); turn(dx * 0.011, dy * 0.011); }
});
cv.addEventListener('pointerup', (e) => { ptr.down = false; if (ptr.moved > 9 || S.busy || S.ch < 0 || S.finale) return; if (S.held) { const m = markAt(e.clientX, e.clientY); if (m) find(m); } else { const id = pieceAt(e.clientX, e.clientY); if (id) hold(id); } });
cv.addEventListener('pointercancel', () => (ptr.down = false));
function turn(a, b) { turned += Math.abs(a) + Math.abs(b); spin.yaw += a; spin.pitch = Math.max(-1.1, Math.min(1.3, spin.pitch + b)); spin.q.setFromEuler(new T.Euler(spin.pitch, spin.yaw, 0, 'XYZ')); }
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('sheet').hidden) return closeSheet(); if (S.held) putDown(); } if (!S.held) return; const k = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key]; if (k) { turn(...k); e.preventDefault(); } });
const faces = (m) => new T.Vector3(0, 0, 1).applyQuaternion(m.mesh.getWorldQuaternion(new T.Quaternion())).dot(cam.getWorldPosition(new T.Vector3()).sub(m.mesh.getWorldPosition(new T.Vector3())).normalize());
function reveal() { if (turned > 0.25) for (const m of pieces[S.held].userData.marks) if (!S.found.has(m.key) && faces(m) > 0.66) find(m); }
function find(m) { if (!S.found.has(m.key)) { S.found.add(m.key); sfx.mark(); } draw(m.key); }

// ---------- showing it to Mrs. Lin ----------
const wait = (ms) => new Promise((r) => setTimeout(r, FAST ? ms * 0.3 : ms));
const fitted = () => chapter().slots.map((s) => S.slots[s] && part(S.slots[s]));
async function show() {
  const ps = fitted(); if (S.busy || S.held || ps.includes(undefined)) return; S.busy = true; say(null); draw(); sfx.bell(); await wait(700);
  if (isTrue(ps)) {
    const set = ps[0].set; granny.mood(1); sfx.right(S.ch + set); shelfLight.intensity = 14; say(t(REACT[chapter().id][set]), 'good'); await wait(3600);
    const g = new T.Group(); g.position.set(0, STAND, 0); scene.add(g); const ys = chapter().slots.map((s) => level(s) - STAND); chapter().slots.forEach((s, k) => { const o = pieces[S.slots[s]]; for (let i = tweens.length; i--;) if (tweens[i].o === o) tweens.splice(i, 1); o.position.set(0, ys[k], 0); o.quaternion.copy(UP); o.scale.setScalar(1); g.add(o); delete pieces[S.slots[s]]; if (o.userData.glow) o.userData.glow.emissiveIntensity = 0.9; });
    shelf.push({ g, line: ps.map((p) => p.say) }); S.slots = {}; S.done.push(set); S.wrongs = 0; placeShelf(900); settle(700); granny.mood(0);
    if (S.done.length === new Set(chapter().parts.map((p) => p.set)).size) { await wait(1400); S.busy = false; return S.ch + 1 < CHAPTERS.length ? openChapter(S.ch + 1) : openFinale(); }
    say(null);
  } else { S.wrongs++; granny.mood(-1); sfx.wrong(); const odd = oddOne(ps) || ps[ps.length - 1]; delete S.slots[odd.slot]; settle(700); wobble = { o: pieces[odd.id], t: -0.8 }; say(t(UI.wrong) + (odd.odd ? ' ' + t(odd.odd) : ''), 'bad'); setTimeout(() => granny.mood(0), 2600); }
  S.busy = false; draw();
}
function shelfSpot(i, n) { const w = tall() ? 3.1 : 4.3; return { p: new T.Vector3((tall() ? 0 : -0.45) - w / 2 + w * i / (n - 1), (tall() ? 2.5 : 2.6), -2.95), s: tall() ? 0.38 : 0.46 }; }
function placeShelf(ms = 1) { const total = CHAPTERS.reduce((n, c) => n + new Set(c.parts.map((p) => p.set)).size, 0); shelf.forEach((x, i) => { const p = shelfSpot(i, total); move(x.g, p, ms); }); }
// The next sensible step. Level 1 always shows it; later levels show it on request.
const allFound = (p) => p.marks.every((_, i) => S.found.has(p.id + i));
function next() {
  const ch = chapter(), ps = fitted(), on = ps.filter(Boolean), ref = on.find((p) => p.id !== S.held);
  if (S.held) { const p = part(S.held); if (!allFound(p)) return ['turn', UI.gTurn]; if (slotOf(p.id)) return ref && ref.set !== p.set ? ['#bk', UI.gDiff] : ['#ft', UI.gFit]; return !ref ? ['#ft', UI.gFit] : ref.set === p.set ? ['#ft', UI.gSame] : ['#bk', UI.gDiff]; }
  const bad = on.find((p) => p.set !== on[0].set); if (bad) return [bad.id, UI.gOff];
  if (on.length === ps.length) return ['#ring', UI.gRing];
  const left = ch.parts.filter((p) => !S.done.includes(p.set)), want = on[0] ? on[0].set : left[0].set, slot = ch.slots.find((s, i) => !ps[i]), c = left.filter((p) => p.slot === slot);
  return [(on[0] && c.find((p) => !allFound(p)) || c.find((p) => p.set === want)).id, UI.gTake];
}
function hint() { S.guide = true; draw(); }
let wobble = null;

// ---------- chapters ----------
function openChapter(i) {
  Object.values(pieces).forEach((o) => scene.remove(o)); pieces = {}; S.ch = i; S.slots = {}; S.done = []; S.wrongs = 0; S.held = null; S.guide = i === 0;
  for (const p of chapter().parts) { const o = buildPart(chapter(), p); pieces[p.id] = o; scene.add(o); }
  const h = homes(); for (const id in pieces) { pieces[id].position.copy(h[id].p).add(new T.Vector3(0, 3.5, 0)); pieces[id].scale.setScalar(h[id].s); } settle(800);
  say(null); draw(); rules();
}
const icon = (k) => `<img alt="" src="${imgs[k]}">`, imgs = {}; for (const c of CHAPTERS) for (const p of c.parts) for (const m of p.marks) if (!imgs[m.kind] || !m.label) imgs[m.kind] = markImg(m);
function rules() { const ch = chapter(), k = [0, 1].map((s) => ch.parts.filter((p) => p.set === s).map((p) => p.marks.map((m) => m.kind)).reduce((a, b) => a.filter((x) => b.includes(x)))[0]), n = ch.slots.length;
  sheet(t(ch.title), `<p>${t(ch.note)}</p><div class="rule"><span>${icon(k[0]).repeat(n)}</span><b class="ok">✓ ${t(UI.sameOk)}</b><span>${icon(k[0]).repeat(n - 1)}${icon(k[1])}</span><b class="no">✗ ${t(UI.diffNo)}</b></div>`); }
async function openFinale() {
  S.finale = true; S.slots = {}; const ch = CHAPTERS[2], g = new T.Group(); let y = STAND; for (const [slot, paint] of [['base', '#d9a441'], ['body', '#f0d9a8'], ['top', '#b8423a']]) { const o = buildPart(ch, { id: 'z' + slot, slot, paint, marks: [] }); o.position.y = y; y += o.userData.h; g.add(o); if (o.userData.glow) S.glow = o.userData.glow; } scene.add(g); S.last = g;
  say(null); draw(); sheet(t(FINALE.title), `<p>${t(FINALE.intro)}</p>`);
}
function choose(i) { if (S.endLine !== null) return; S.endLine = i; sfx.right(2); S.glow.emissiveIntensity = 1.6; const l = new T.PointLight('#ffd08a', 26, 9, 1.5); l.position.set(0, 1.2, 0.2); S.last.add(l); lamp.intensity = 34; shelfLight.intensity = 26; granny.mood(1); draw(); }

// ---------- interface ----------
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
let line = null; function say(x, cls) { line = x ? { x, cls } : null; drawLine(); }
function drawLine() { const e = $('line'); e.hidden = !line; if (line) { e.textContent = line.x; e.className = line.cls || ''; } }
function draw(fresh) {
  document.documentElement.lang = L ? 'vi' : 'en'; $('lang').textContent = L ? 'EN' : 'VI'; $('lang').setAttribute('aria-label', L ? 'English' : 'Tiếng Việt'); $('noteB').textContent = t(UI.note); 
  const on = S.ch >= 0; $('top').hidden = $('dock').hidden = !on; if (!on) { $('introT').textContent = t(INTRO); $('subT').textContent = t(UI.sub); $('start').textContent = t(UI.start); return; }
  const ch = chapter(); $('noteB').hidden = S.finale; $('title').textContent = S.finale ? t(FINALE.title) : t(ch.title);
  $('prog').textContent = S.finale ? '' : `${S.done.length}/${new Set(ch.parts.map((p) => p.set)).size} ${t(UI.mended)}`;
  const H = $('held'), hp = S.held && part(S.held); H.hidden = !hp; $('bench').hidden = !!hp || S.finale; $('fin').hidden = !S.finale;
  if (hp) { const fittedNow = slotOf(hp.id), got = hp.marks.map((m, i) => S.found.has(hp.id + i) ? `<li class="${fresh === hp.id + i ? 'new' : ''}">${icon(m.kind)}<span><b>${t(MARK[m.kind])}</b><br>${esc(t(m.text))}</span></li>` : '<li class="un"><i>?</i></li>').join('');
    H.innerHTML = `<ul>${got}</ul><div class="row"><button id="bk">${t(fittedNow ? UI.off : UI.back)}</button><button id="ft" class="go">${t(fittedNow ? UI.keep : UI.fit)}</button></div>`; $('bk').onclick = () => { putDown.take = !!fittedNow; putDown(); }; $('ft').onclick = fittedNow ? () => { putDown.take = false; putDown(); } : fit; }
  else if (!S.finale) {
    const ps = fitted(), full = ps.every(Boolean); $('memory').innerHTML = ps.map((p, i) => p ? `<button data-s="${p.id}">${esc(t(p.say))}</button>` : `<span class="gap">${t(ch.slotNames[i])}</span>`).join(' ');
    $('memory').querySelectorAll('button').forEach((b) => (b.onclick = () => hold(b.dataset.s)));
    $('ins').textContent = S.busy ? '' : t(UI.goal)(ch.slots.length); $('ring').textContent = t(UI.ring); $('ring').disabled = !full || S.busy; $('ring').hidden = !full; $('hint').textContent = t(UI.hint); $('hint').hidden = S.busy || S.guide;
  } else {
    $('fin').innerHTML = S.endLine === null ? `<p class="mem">${esc(t(FINALE.lead))}…</p><div class="col">${FINALE.choices.map((c, i) => `<button data-i="${i}">${esc(t(c))}</button>`).join('')}</div>` : `<p class="mem">${esc(t(FINALE.lead))} ${esc(t(FINALE.choices[S.endLine]))}</p><p>${esc(t(FINALE.end))}</p><div class="row"><button id="again" class="go">${t(UI.play)}</button></div>`;
    $('fin').querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => choose(+b.dataset.i))); if ($('again')) $('again').onclick = restart;
  }
}
function restart() { S.finale = false; S.endLine = null; S.found.clear(); shelf.splice(0).forEach((x) => scene.remove(x.g)); scene.remove(S.last); lamp.intensity = 95; shelfLight.intensity = 0; granny.mood(0); openChapter(0); }
let sheetAt = null; function sheet(h, html) { sheetAt = document.activeElement; $('sheetH').textContent = h; $('sheetB').innerHTML = html; $('ok').textContent = t(UI.close); $('sheet').hidden = false; $('ok').focus(); }
function closeSheet() { $('sheet').hidden = true; sheetAt?.focus?.(); }
$('ok').onclick = closeSheet; $('sheet').onclick = (e) => { if (e.target === $('sheet')) closeSheet(); };
$('noteB').onclick = rules;
$('ring').onclick = show; $('hint').onclick = hint; $('lang').onclick = () => { L = 1 - L; store.set('ms-lang', L); say(null); closeSheet(); draw(); };
$('snd').onclick = () => { const m = sfx.mute(); $('snd').setAttribute('aria-pressed', m); $('snd').classList.toggle('off', m); };
$('start').disabled = true; loadModels().then(() => ($('start').disabled = false));
$('start').onclick = () => { startSound(); $('intro').hidden = true; openChapter(Math.min(2, (location.search.match(/level=(\d)/)?.[1] || 1) - 1)); };

// ---------- camera and loop ----------
function size() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(FAST ? 0.5 : Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h;
  if (tall()) { cam.fov = 50; cam.position.set(0, 6.3, 9.4); cam.lookAt(0, 0.55, 0.75); granny.g.position.set(1.05, 0, -1.9); granny.g.scale.setScalar(0.95); if (cam.aspect < 0.5) cam.position.multiplyScalar(1.06); }
  else { cam.fov = 36; const k = Math.max(1, 1.6 / cam.aspect); cam.position.set(0, 3.5 * k, 10.1 * k); cam.lookAt(0, 1.0, 0); granny.g.position.set(3.1, 0, -1.75); granny.g.scale.setScalar(1.12); }
  granny.g.rotation.y = -Math.atan2(granny.g.position.x, 5); cam.setViewOffset(w, h, 0, h * (tall() ? 0.055 : 0.085), w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  room.lamp.visible = !tall(); room.plank.position.y = tall() ? 2.45 : 2.55; if (S.ch >= 0) { settle(1); placeShelf(1); }
}
addEventListener('resize', size); size(); draw();
const tags = {};
function badges() {
  const show = S.ch >= 0 && !S.held && !S.finale && $('sheet').hidden, seen = new Set(), box = $('tags');
  if (S.ch >= 0) for (const p of chapter().parts) { const o = pieces[p.id]; if (!o) continue; seen.add(p.id); let e = tags[p.id]; if (!e) { e = tags[p.id] = document.createElement('div'); box.append(e); }
    const key = L + p.marks.map((_, i) => +S.found.has(p.id + i)).join(''); if (e.dataset.k !== key) { e.dataset.k = key; e.innerHTML = p.marks.map((m, i) => S.found.has(p.id + i) ? `<span>${icon(m.kind)}${t(MARK[m.kind])}</span>` : '<span class="un"><i>?</i></span>').join(''); }
    const s = slotOf(p.id), [x, y] = toScreen(new T.Vector3(s ? -0.62 : 0, s ? STAND + 0.25 + chapter().slots.indexOf(s) * 0.72 - o.position.y : o.userData.h + 0.06, 0).multiplyScalar(o.scale.x).add(o.position)); e.className = s ? 'side' : ''; e.style.transform = `translate(${x}px,${y}px)`; }
  for (const k in tags) if (!seen.has(k)) { tags[k].remove(); delete tags[k]; } box.hidden = !show; box.classList.toggle('two', S.ch === 2);
  const A = $('arrow'), g = S.ch >= 0 && S.guide && !S.busy && !S.finale && $('sheet').hidden && next(); A.hidden = !g; $('dock').classList.toggle('guided', !!g && g[0][0] === '#'); if (!g) return;
  let x, y, up = false; const [to, txt] = g; A.classList.toggle('turn', to === 'turn');
  if (to === 'turn') { x = innerWidth / 2; y = innerHeight * (tall() ? 0.62 : 0.6); } else if (to[0] === '#') { const b = $(to.slice(1)).getBoundingClientRect(); x = b.x + b.width / 2; y = b.y - 4; } else { const o = pieces[to], s = slotOf(to); [x, y] = toScreen(new T.Vector3(0, o.userData.h * (s ? 0.9 : 1), 0).multiplyScalar(o.scale.x).add(o.position)); if (!s) y -= (tags[to]?.offsetHeight || 0) + 2; }
  if ($('arrowT').textContent !== t(txt)) $('arrowT').textContent = t(txt); const w = $('arrowT').offsetWidth / 2 + 8; $('arrowT').style.marginLeft = `${Math.max(w - x, 0) + Math.min(innerWidth - w - x, 0)}px`; A.style.transform = `translate(${x}px,${y}px)`;
}
let last = performance.now(), clock = 0;
function tick(now) {
  const dt = Math.min(FAST ? 1 : 0.05, (now - last) / 1000); last = now; clock += dt;
  for (let i = tweens.length; i--;) { const w = tweens[i]; w.t += dt * 1000; const e = ease(Math.min(1, w.t / w.ms)); w.o.position.lerpVectors(w.a.p, w.to.p, e); w.o.quaternion.slerpQuaternions(w.a.q, w.to.q, e); w.o.scale.setScalar(w.a.s + (w.to.s - w.a.s) * e); if (w.t >= w.ms) { tweens.splice(i, 1); w.done?.(); } }
  if (S.held) { if (!ptr.down && spin.v.lengthSq() > 0.02) { turn(spin.v.x * 0.011, spin.v.y * 0.011); spin.v.multiplyScalar(0.92); } else if (ptr.down) spin.v.multiplyScalar(0.7); placeHeld(dt); reveal(); }
  for (const id in pieces) for (const m of pieces[id].userData.marks) { m.ring.visible = S.held === id && !S.found.has(m.key); if (m.ring.visible) { const k = 1 + Math.sin(clock * 4) * 0.12; m.ring.scale.setScalar(k); } }
  if (wobble) { wobble.t += dt; if (wobble.t > 0) wobble.o.rotation.z = Math.sin(wobble.t * 26) * 0.13 * Math.max(0, 1 - wobble.t / 1.6); if (wobble.t > 1.6) { wobble.o.rotation.z = 0; wobble = null; } }
  if (!calm) room.tickRain(dt); granny.tick(calm ? 0.001 : dt); badges(); R.render(scene, cam); requestAnimationFrame(tick);
}
document.fonts?.ready.then(() => requestAnimationFrame(tick));
// test hook: where things are on screen, never how to solve them
window.__shelf = { slots: () => ({ ...S.slots }), guide: () => S.ch >= 0 && S.guide && !S.busy && !S.finale ? next()[0] : null, state: () => ({ ch: S.ch, done: [...S.done], held: S.held, busy: S.busy, finale: S.finale, found: S.found.size, fps: 0 }), at: (id) => toScreen(new T.Vector3(0, pieces[id].userData.h / 2, 0).multiplyScalar(pieces[id].scale.x).add(pieces[id].position)), hit: (x, y) => pieceAt(x, y),
  marks: () => pieces[S.held].userData.marks.map((m) => { const w = m.mesh.getWorldPosition(new T.Vector3()), s = toScreen(w); return { key: m.key, x: s[0], y: s[1], seen: markAt(s[0], s[1]) === m, found: S.found.has(m.key) }; }), ids: () => Object.keys(pieces) };
