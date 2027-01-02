// Stand-in models built in code. Each part may later be replaced by a Tripo GLB with the same
// joint (radius J, origin at the bottom centre), so the puzzle code never changes.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export const J = 0.34;
// Tripo models, by name (a part id such as "fa"). The build puts assets/models/*.glb in window.GLB.
const real = {};
export async function loadModels() {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = window.GLB || {};
  await Promise.all(Object.keys(files).map(async (k) => { try { const b = Uint8Array.from(atob(files[k]), (c) => c.charCodeAt(0)); real[k] = (await L.parseAsync(b.buffer, '')).scene; } catch (e) { console.warn('model ' + k + ' did not load, using the stand-in', e); } }));
}
// Same box as the stand-in: bottom centre at the origin, full height, and a width that never drifts far from the model's own shape.
function fitted(name, like, turn = 0) {
  const src = real[name]; if (!src) return null; const m = src.clone(true), inner = new T.Group(), g = new T.Group(); m.rotation.y += turn; inner.add(m); g.add(inner);
  const want = new T.Box3().setFromObject(like), W = want.getSize(new T.Vector3()), b = new T.Box3().setFromObject(inner), S = b.getSize(new T.Vector3()), k = W.y / S.y, lim = (x) => Math.max(0.75, Math.min(1.35, x));
  const sx = k * lim(W.x / (S.x * k)), sz = k * lim(W.z / (S.z * k)), c = b.getCenter(new T.Vector3()); inner.scale.set(sx, k, sz); inner.position.set(-c.x * sx, want.min.y - b.min.y * k, -c.z * sz);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = o.material.clone(); } }); g.updateMatrixWorld(true); return g;
}
const cache = {};
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08, ...o });
function paintTex(hex) { // worn enamel
  if (cache[hex]) return cache[hex];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = hex; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(30,10,0,.06)'; g.fillRect(r() * 256, r() * 256, 2 + r() * 14, 1 + r() * 5); }
  for (let i = 0; i < 22; i++) { g.fillStyle = 'rgba(60,40,30,.5)'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 2, r() * 3, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return (cache[hex] = t);
}
const enamel = (hex, o) => new T.MeshStandardMaterial({ map: paintTex(hex), roughness: 0.42, metalness: 0.15, ...o });
const brass = () => std('#b58a45', { metalness: 0.75, roughness: 0.35 });
const dark = () => std('#3b2a22', { roughness: 0.8 });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const lathe = (pts, m, seg = 48) => mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg), m);
const cyl = (a, b, h, m, x, y, z, s = 40) => mesh(new T.CylinderGeometry(a, b, h, s), m, x, y, z);

// h = height of the piece; spots = where marks sit: [position, normal, size]
const FAMILY = {
  flasks: {
    body: (hex) => { const g = new T.Group();
      g.add(lathe([[0, 0], [0.42, 0], [0.46, 0.05], [0.46, 0.95], [0.43, 1.08], [J, 1.2], [0, 1.2]], enamel(hex)), cyl(0.475, 0.475, 0.06, brass(), 0, 0.06, 0), cyl(0.468, 0.468, 0.03, brass(), 0, 0.94, 0));
      const h = mesh(new T.TorusGeometry(0.24, 0.035, 12, 30, Math.PI), dark(), 0.45, 0.58, 0); h.rotation.z = -Math.PI / 2; g.add(h);
      return { g, h: 1.2, spots: [[[-0.27, 0.62, 0.39], [-0.57, 0, 0.82], 0.36], [[0, 0.5, -0.475], [0, 0, -1], 0.5]] }; },
    top: (hex) => { const g = new T.Group();
      g.add(lathe([[0, 0], [J, 0], [0.37, 0.04], [0.33, 0.42], [0.28, 0.5], [0, 0.52]], enamel(hex)), cyl(0.375, 0.375, 0.05, brass(), 0, 0.05, 0), mesh(new T.SphereGeometry(0.07, 20, 14), brass(), 0, 0.56, 0));
      return { g, h: 0.62, spots: [[[0.16, 0.26, -0.325], [0.44, 0.1, -0.9], 0.3]] }; },
  },
  clocks: {
    base: (hex) => { const g = new T.Group();
      g.add(mesh(new T.BoxGeometry(1.05, 0.26, 0.62), enamel(hex), 0, 0.2, 0), mesh(new T.BoxGeometry(0.86, 0.08, 0.5), dark(), 0, 0.36, 0), cyl(0.2, 0.26, 0.06, brass(), 0, 0.42, 0));
      for (const x of [-0.42, 0.42]) for (const z of [-0.22, 0.22]) g.add(mesh(new T.SphereGeometry(0.075, 16, 12), brass(), x, 0.06, z));
      return { g, h: 0.44, spots: [[[0.26, 0.2, 0.316], [0, 0, 1], 0.24], [[-0.1, 0.2, -0.316], [0, 0, -1], 0.4]] }; },
    body: (hex, p) => { const g = new T.Group(), b = enamel(hex), c = cyl(0.5, 0.5, 0.36, b, 0, 0.5, 0, 56); c.rotation.x = Math.PI / 2;
      const ring = mesh(new T.TorusGeometry(0.47, 0.045, 14, 56), brass(), 0, 0.5, 0.18); g.add(c, ring);
      const f = mesh(new T.CircleGeometry(0.44, 48), new T.MeshStandardMaterial({ map: dial(p), roughness: 0.5 }), 0, 0.5, 0.186); g.add(f);
      return { g, h: 1.0, spots: [[[0.2, 0.3, 0.2], [0, 0, 1], 0.24], [[0, 0.5, -0.19], [0, 0, -1], 0.5]] }; },
    top: (hex) => { const g = new T.Group(), m = enamel(hex);
      for (const s of [-1, 1]) { const b = mesh(new T.SphereGeometry(0.24, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), m, s * 0.27, 0.1, 0); b.rotation.z = -s * 0.35; g.add(b, cyl(0.025, 0.025, 0.2, brass(), s * 0.24, 0.05, 0)); }
      const h = mesh(new T.TorusGeometry(0.27, 0.03, 12, 30, Math.PI), brass(), 0, 0.2, 0); g.add(h, cyl(0.02, 0.02, 0.26, brass(), 0, 0.14, 0), mesh(new T.SphereGeometry(0.055, 14, 10), dark(), 0, 0.28, 0));
      return { g, h: 0.5, spots: [[[0.3, 0.21, 0.2], [0.25, 0.45, 0.85], 0.22], [[-0.3, 0.21, -0.2], [-0.25, 0.45, -0.85], 0.24]] }; },
  },
  lanterns: {
    base: (hex) => { const g = new T.Group();
      g.add(lathe([[0, 0], [0.5, 0], [0.52, 0.05], [0.5, 0.2], [0.4, 0.28], [J, 0.34], [0, 0.34]], enamel(hex), 6), cyl(0.53, 0.53, 0.04, brass(), 0, 0.05, 0, 6));
      return { g, h: 0.34, spots: [[[0.22, 0.14, 0.43], [0.5, 0.1, 0.86], 0.22], [[-0.22, 0.14, -0.43], [-0.5, 0.1, -0.86], 0.26]] }; },
    body: (hex) => { const g = new T.Group(), pts = [[J, 0]]; for (let i = 1; i < 20; i++) { const a = (i / 20) * Math.PI; pts.push([J + Math.sin(a) * 0.3, i / 20 * 1.0]); } pts.push([J, 1]);
      const m = enamel(hex, { roughness: 0.85, metalness: 0, emissive: hex, emissiveIntensity: 0.16, side: T.DoubleSide }); g.add(lathe(pts, m)); g.userData.glow = m;
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, c = new T.CatmullRomCurve3(pts.filter((_, i) => i % 2 === 0).map(([r, y]) => new T.Vector3(Math.cos(a) * (r + 0.006), y, Math.sin(a) * (r + 0.006)))); g.add(mesh(new T.TubeGeometry(c, 20, 0.009, 5), dark())); }
      g.add(cyl(J + 0.03, J + 0.03, 0.05, brass(), 0, 0.02, 0), cyl(J + 0.03, J + 0.03, 0.05, brass(), 0, 0.98, 0));
      return { g, h: 1.0, spots: [[[0.3, 0.45, 0.58], [0.46, 0, 0.89], 0.42], [[-0.2, 0.5, -0.635], [-0.3, 0, -0.95], 0.42]] }; },
    top: (hex) => { const g = new T.Group();
      g.add(lathe([[0, 0], [J, 0], [0.44, 0.04], [0.4, 0.1], [0.2, 0.26], [0.07, 0.32], [0, 0.32]], enamel(hex), 6), cyl(0.035, 0.035, 0.12, brass(), 0, 0.36, 0), mesh(new T.TorusGeometry(0.12, 0.025, 12, 30), brass(), 0, 0.52, 0));
      return { g, h: 0.66, spots: [[[0.17, 0.18, 0.25], [0.4, 0.75, 0.55], 0.26], [[-0.17, 0.18, -0.25], [-0.4, 0.75, -0.55], 0.26]] }; },
  },
};
function dial(p) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#efe3c8'; g.fillRect(0, 0, 512, 512); g.translate(256, 256);
  g.fillStyle = '#33241c'; g.font = '600 58px Fraunces, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(i, Math.sin(a) * 196, -Math.cos(a) * 196); }
  const hand = (a, l, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); g.stroke(); };
  const [h, m] = ({ d1: [3, 40], d2: [8, 0], d3: [2, 15] })[p?.id] || [10, 10], T2 = Math.PI * 2;
  hand((h + m / 60) / 12 * T2, 105, 15, '#33241c'); hand(m / 60 * T2, 155, 9, '#33241c'); g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fillStyle = '#a5322b'; g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// Visible marks, drawn to look like what the text says.
export const markImg = (mk) => markTex(mk).image.toDataURL();
function markTex(mk) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = mk.kind.length * 7919 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const blobs = (cols, n, a, b, al) => { for (let i = 0; i < n; i++) { const d = Math.sqrt(r()) * 104, t = r() * 7; g.globalAlpha = al * (1 - d / 140); g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); g.arc(128 + Math.cos(t) * d, 128 + Math.sin(t) * d * 0.7, a + r() * b, 0, 7); g.fill(); } g.globalAlpha = 1; };
  const lines = (col, n, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = 50 + r() * 150, y = 60 + r() * 130; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r() * 70 - 35, y + r() * 70 - 35, x + r() * 110 - 55, y + r() * 60 - 30); g.stroke(); } };
  const label = (bg, ink) => { if (bg) { g.fillStyle = bg; g.fillRect(8, 82, 240, 92); } g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 58; do g.font = `600 ${z--}px Fraunces, serif`; while (g.measureText(mk.label).width > 220); g.fillText(mk.label, 128, 130); };
  const k = mk.kind;
  if (mk.label) label({ tape: '#efe6d2', tag: '#d9bd84', time: '#efe3c8' }[k], { tape: '#a5322b', tag: '#3a2418', time: '#3a2418' }[k] || '#fff3da');
  else if (k === 'tea') { g.strokeStyle = 'rgba(70,34,10,.85)'; g.lineWidth = 15; g.beginPath(); g.ellipse(128, 128, 92, 76, 0.2, 0, 7); g.stroke(); blobs(['#4a260c'], 30, 3, 8, 0.5); }
  else if (k === 'grease') { g.strokeStyle = 'rgba(50,38,8,.7)'; g.lineWidth = 24; g.beginPath(); g.ellipse(128, 128, 84, 68, 0, 0, 7); g.stroke(); }
  else if (k === 'ginger') lines('#f3d36a', 16, 8);
  else if (k === 'flour') blobs(['#fff8ea', '#f2e6cf'], 170, 2, 16, 0.9);
  else if (k === 'salt') for (let i = 0; i < 13; i++) { const d = i ? 78 : 0, a = i / 12 * 6.28, z = i ? 15 + r() * 8 : 34; g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(r() * 3); g.fillStyle = '#eefbff'; g.fillRect(-z, -z, z * 2, z * 2); g.strokeStyle = '#7fb4c4'; g.lineWidth = 5; g.strokeRect(-z, -z, z * 2, z * 2); g.restore(); }
  else if (k === 'chalk') ['#ff8fa8', '#ffe98a', '#8fd0ff'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 30; g.lineCap = 'round'; g.beginPath(); g.moveTo(54, 74 + i * 50); g.quadraticCurveTo(120, 44 + i * 50, 202, 76 + i * 50); g.stroke(); });
  else if (k === 'rust') { blobs(['#8a3d14', '#5e260c', '#b3602a'], 170, 4, 16, 0.9); }
  else if (k === 'wax') { g.fillStyle = '#f4ead0'; for (let i = 0; i < 5; i++) { const x = 50 + i * 38, h = 50 + r() * 110; g.beginPath(); g.roundRect(x, 50, 27, h, 14); g.fill(); } g.fillRect(50, 46, 180, 26); }
  else if (k === 'rope') { lines('#e6d4a6', 9, 13); lines('#a98f5b', 9, 3); }
  else if (k === 'wire') { g.strokeStyle = '#f0995a'; g.lineWidth = 15; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(80 + i * 48, 128, 25, 66, 0.3, 0, 7); g.stroke(); } }
  else if (k === 'ash') { g.lineCap = 'round'; for (const x of [-42, 0, 42]) { g.strokeStyle = '#a5322b'; g.lineWidth = 11; g.beginPath(); g.moveTo(128 + x * 0.4, 190); g.lineTo(128 + x, 62); g.stroke(); g.fillStyle = '#ffb04a'; g.beginPath(); g.arc(128 + x, 58, 11, 0, 7); g.fill(); } g.fillStyle = '#c9c4bc'; g.beginPath(); g.ellipse(128, 196, 78, 22, 0, 0, 7); g.fill(); }
  else if (k === 'mud') blobs(['#4a3220', '#6a4a30'], 80, 5, 20, 0.95);
  else if (k === 'scrap') { g.fillStyle = '#e02f26'; g.beginPath(); g.moveTo(50, 60); g.lineTo(205, 78); g.lineTo(188, 196); g.lineTo(120, 176); g.lineTo(66, 205); g.fill(); g.fillStyle = '#f6c95a'; g.font = '110px serif'; g.textAlign = 'center'; g.fillText('福', 126, 168); }
  else if (k === 'star') { g.fillStyle = '#ffcf3f'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, d = i % 2 ? 42 : 100; g.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); } g.fill(); }
  else if (k === 'fur') lines('#fff', 45, 3);
  else if (k === 'burn') { const q = g.createRadialGradient(128, 128, 20, 128, 128, 80); q.addColorStop(0, '#0d0705'); q.addColorStop(0.55, '#2a130a'); q.addColorStop(1, 'rgba(90,45,10,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  else if (k === 'patch') { g.fillStyle = '#f3e7c9'; g.fillRect(52, 62, 152, 132); g.strokeStyle = '#b79b62'; g.lineWidth = 5; g.setLineDash([14, 9]); g.strokeRect(60, 70, 136, 116); }
  else if (k === 'boat') { g.fillStyle = '#fff3da'; g.beginPath(); g.moveTo(36, 150); g.lineTo(220, 150); g.lineTo(184, 200); g.lineTo(72, 200); g.fill(); g.beginPath(); g.moveTo(122, 138); g.lineTo(122, 36); g.lineTo(200, 138); g.fill(); g.fillStyle = '#b8423a'; g.beginPath(); g.moveTo(112, 138); g.lineTo(112, 62); g.lineTo(56, 138); g.fill(); }
  else if (k === 'cat') { g.strokeStyle = '#fff'; g.lineWidth = 10; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.arc(128, 136, 62, 0, 7); g.moveTo(76, 100); g.lineTo(78, 44); g.lineTo(112, 76); g.moveTo(144, 76); g.lineTo(178, 44); g.lineTo(180, 100); g.moveTo(40, 130); g.lineTo(90, 140); g.moveTo(216, 130); g.lineTo(166, 140); g.stroke(); g.fillStyle = '#fff'; for (const x of [106, 150]) { g.beginPath(); g.arc(x, 126, 9, 0, 7); g.fill(); } g.beginPath(); g.arc(128, 152, 7, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
let ringTex;
function ring() { if (ringTex) return ringTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#ffe9a8'; g.lineWidth = 7; g.shadowColor = '#ffc94d'; g.shadowBlur = 16; g.beginPath(); g.arc(64, 64, 44, 0, 7); g.stroke(); return (ringTex = new T.CanvasTexture(c)); }

export function buildPart(ch, part) {
  const standIn = FAMILY[ch.id][part.slot](part.paint, part), { h, spots } = standIn, swap = fitted(part.id, standIn.g), g = swap || standIn.g, skins = [];
  if (swap) swap.traverse((o) => { if (o.isMesh) { skins.push(o); if (ch.id === 'lanterns' && part.slot === 'body') { o.material.emissive = new T.Color('#ffffff'); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.16; g.userData.glow = o.material; } } });
  const root = new T.Group(); root.add(g); root.userData = { part, h, marks: [], glow: g.userData.glow };
  (part.marks || []).forEach((mk, i) => {
    const [pos, n, size] = spots[part.marks.length === 1 ? spots.length - 1 : i], N = new T.Vector3(...n).normalize(), P = new T.Vector3(...pos);
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(N, new T.Vector3(), new T.Vector3(0, 1, 0)));
    const mat = new T.MeshStandardMaterial({ map: markTex(mk), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    let geo = new T.PlaneGeometry(size, size), lift = 0.035;
    if (skins.length) { // lay the mark onto the real surface
      const hit = new T.Raycaster(P.clone().addScaledVector(N, 1.5), N.clone().negate()).intersectObjects(skins, false)[0];
      if (hit) { P.copy(hit.point); const e = new T.Euler().setFromQuaternion(q), d = new DecalGeometry(hit.object, P, e, new T.Vector3(size, size, size * 0.9)); if (d.attributes.position.count) { d.applyMatrix4(new T.Matrix4().compose(P, q, new T.Vector3(1, 1, 1)).invert()); geo = d; lift = 0.004; } }
    }
    const d = new T.Mesh(geo, mat); d.position.copy(P).addScaledVector(N, lift); d.quaternion.copy(q);
    const o = new T.Mesh(new T.PlaneGeometry(size * 1.5, size * 1.5), new T.MeshBasicMaterial({ map: ring(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.position.z = geo.type === 'PlaneGeometry' ? 0.012 : 0.05; o.visible = false; d.add(o);
    root.add(d); root.userData.marks.push({ mesh: d, ring: o, n: N.clone(), key: part.id + i, data: mk });
  });
  return root;
}

export function buildRoom(scene) {
  const wood = (a, b) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 512, 256); let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + r() * 0.13; g.strokeStyle = b; g.lineWidth = 1 + r() * 3; const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + r() * 14 - 7, 340, y + r() * 14 - 7, 512, y); g.stroke(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const bench = mesh(new T.BoxGeometry(15, 0.3, 11), new T.MeshStandardMaterial({ map: wood('#7a4b2c', '#2b1408'), roughness: 0.6 }), 0, -0.15, 3.1); scene.add(bench);
  const wall = mesh(new T.PlaneGeometry(22, 12), std('#2f5a57', { roughness: 0.95 }), 0, 3, -3.4); wall.castShadow = false; scene.add(wall);
  const plankT = wood('#5a3420', '#1d0c04'); const plank = mesh(new T.BoxGeometry(4.9, 0.1, 0.7), new T.MeshStandardMaterial({ map: plankT, roughness: 0.7 }), -0.45, 2.55, -3.0); scene.add(plank); 
  // window with rain, left of the shelf
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, '#16324a'); gr.addColorStop(1, '#3d6c80'); g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
  for (const [x, y, col, d] of [[50, 250, '#ffb45e', 40], [190, 220, '#ff7d5a', 30], [130, 275, '#ffd88a', 26]]) { const q = g.createRadialGradient(x, y, 2, x, y, d); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 320); }
  const wt = new T.CanvasTexture(c); wt.colorSpace = T.SRGBColorSpace; scene.add(mesh(new T.PlaneGeometry(2.2, 2.7), new T.MeshBasicMaterial({ map: wt }), -4.3, 2.2, -3.36));
  for (const [w, h, x, y] of [[2.5, 0.14, -4.3, 3.6], [2.5, 0.14, -4.3, 0.84], [0.14, 2.9, -5.45, 2.2], [0.14, 2.9, -3.15, 2.2], [0.07, 2.7, -4.3, 2.2]]) scene.add(mesh(new T.BoxGeometry(w, h, 0.14), dark(), x, y, -3.3));
  const n = 90, pos = new Float32Array(n * 6), rain = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pos, 3)), new T.LineBasicMaterial({ color: '#b9dbe6', transparent: true, opacity: 0.45 })); const d = Array.from({ length: n }, () => [-5.35 + Math.random() * 2.1, Math.random() * 2.6, 2 + Math.random() * 2]);
  rain.frustumCulled = false; scene.add(rain);
  const tickRain = (dt) => { d.forEach((p, i) => { p[1] -= p[2] * dt; if (p[1] < 0) p[1] = 2.6; const y = 0.9 + p[1]; pos.set([p[0], y, -3.34, p[0] - 0.02, Math.min(3.5, y + 0.16), -3.34], i * 6); }); rain.geometry.attributes.position.needsUpdate = true; };
  // turntable, tools, coil of copper wire
  scene.add(cyl(0.8, 0.86, 0.08, dark(), 0, 0.04, 0, 56), cyl(0.7, 0.7, 0.03, brass(), 0, 0.09, 0, 56));
  for (let i = 0; i < 4; i++) { const t = mesh(new T.TorusGeometry(0.2, 0.018, 8, 40), std('#d9793a', { metalness: 0.7, roughness: 0.35 }), -2.2, 0.03 + i * 0.03, 0.1); t.rotation.x = Math.PI / 2; scene.add(t); }
  const drv = new T.Group(); drv.add(cyl(0.05, 0.06, 0.4, std('#b8423a'), 0, 0, 0, 16), cyl(0.016, 0.016, 0.5, std('#bbb', { metalness: 0.9, roughness: 0.3 }), 0, 0.42, 0, 10)); drv.rotation.set(Math.PI / 2, 0, 0.7); drv.position.set(-2.9, 0.06, 0.5); scene.add(drv);
  const lampC = lathe([[0.1, 0.5], [0.16, 0.42], [0.6, 0]], std('#d9a441', { side: T.DoubleSide, metalness: 0.3 })); lampC.position.set(0, 4.15, 0.3); lampC.castShadow = false; scene.add(lampC);
  return { tickRain, plank, lamp: lampC };
}

export function buildGranny() {
  const g = new T.Group(), skin = std('#e2b08d', { roughness: 0.75 }), coat = std('#7c3f58', { roughness: 0.95 }), hair = std('#dedbd6', { roughness: 0.95 });
  g.add(lathe([[0, 0], [0.78, 0], [0.8, 0.3], [0.66, 0.95], [0.34, 1.3], [0.16, 1.38], [0, 1.38]], coat));
  const scarf = mesh(new T.TorusGeometry(0.27, 0.1, 14, 32), std('#d9a441', { roughness: 1 }), 0, 1.34, 0.02); scarf.rotation.x = Math.PI / 2; g.add(scarf);
  const head = new T.Group(); head.position.y = 1.8; g.add(head);
  const skull = mesh(new T.SphereGeometry(0.42, 36, 26), skin); skull.scale.set(0.95, 1.05, 0.95); head.add(skull);
  const cap = mesh(new T.SphereGeometry(0.455, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.04, -0.045); cap.rotation.x = -0.35; head.add(cap, mesh(new T.SphereGeometry(0.19, 22, 16), hair, 0, 0.42, -0.24));
  const eyes = []; for (const s of [-1, 1]) { const r = mesh(new T.TorusGeometry(0.115, 0.014, 10, 30), brass(), s * 0.145, 0.02, 0.4); const e = mesh(new T.SphereGeometry(0.032, 12, 10), dark(), s * 0.145, 0.02, 0.385); eyes.push(e); head.add(r, e);
    const br = mesh(new T.CapsuleGeometry(0.014, 0.1, 4, 8), hair, s * 0.15, 0.17, 0.385); br.rotation.z = Math.PI / 2; br.userData.s = s; head.add(br); eyes['b' + s] = br; const ch = mesh(new T.SphereGeometry(0.07, 14, 10), std('#db8d78', { transparent: true, opacity: 0.55 }), s * 0.22, -0.11, 0.31); ch.scale.z = 0.4; ch.castShadow = false; head.add(ch); }
  head.add(mesh(new T.SphereGeometry(0.05, 14, 10), skin, 0, -0.07, 0.42));
  const mouth = mesh(new T.TorusGeometry(0.085, 0.013, 8, 20, Math.PI), std('#8c3b3b'), 0, -0.17, 0.375); mouth.rotation.z = Math.PI; head.add(mouth);
  for (const s of [-1, 1]) { const a = mesh(new T.CapsuleGeometry(0.15, 0.5, 8, 16), coat, s * 0.6, 0.62, 0.34); a.rotation.set(-0.95, 0, s * -0.35); g.add(a, mesh(new T.SphereGeometry(0.12, 16, 12), skin, s * 0.42, 0.42, 0.66)); }
  let mood = 0, target = 0, t = 0, blink = 2;
  return { g, mood: (m) => (target = m), tick(dt) { t += dt; mood += (target - mood) * Math.min(1, dt * 5); blink -= dt; if (blink < -0.12) blink = 2 + Math.random() * 3; const k = blink < 0 ? 0.1 : 1; eyes.forEach((e) => (e.scale.y = k));
    head.rotation.set(0.1 + Math.sin(t * 0.9) * 0.025, Math.sin(t * 0.5) * 0.06, mood < 0 ? mood * -0.2 : Math.sin(t * 3) * 0.05 * mood); for (const s of [-1, 1]) { eyes['b' + s].rotation.z = Math.PI / 2 + s * mood * -0.35 * (mood < 0 ? 1 : 0.4); eyes['b' + s].position.y = 0.17 + Math.max(0, mood) * 0.03; }
    mouth.scale.set(1, mood < 0 ? -0.5 : 0.7 + mood * 0.6, 1); g.position.y = Math.sin(t * 1.3) * 0.012; } };
}
