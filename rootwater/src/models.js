import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

// one shared material per plain colour
const cache = new Map();
const col = (hex, o) => {
  const k = hex + JSON.stringify(o || '');
  if (!cache.has(k)) cache.set(k, std(hex, o));
  return cache.get(k);
};
const add = (g, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n);

// Bake the still parts of a model into one mesh per material, so a busy board stays cheap to draw.
// Parts marked userData.live keep moving on their own.
function bake(g) {
  g.updateMatrixWorld(true);
  const by = new Map(), live = [];
  const walk = (o) => {
    if (o.userData.live) { live.push(o); return; }
    if (o.isMesh) {
      const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
      if (!by.has(o.material)) by.set(o.material, []);
      by.get(o.material).push(geo);
    }
    o.children.forEach(walk);
  };
  g.children.forEach(walk);
  const out = new THREE.Group();
  for (const [mat, geos] of by) out.add(new THREE.Mesh(mergeGeometries(geos), mat));
  live.forEach((o) => out.add(o));
  out.userData = g.userData;
  return out;
}

export const MAT = {
  bark: std(0x5b4636),
  root: std(0x6e5843),
  leaf: std(0x4f9440, { flatShading: true }),
  crown: std(0xffffff, { flatShading: true }), // tinted tree by tree
  seedling: std(0xffffff, { vertexColors: true, flatShading: true }),
  wood: std(0x8a6a48),
  woodDark: std(0x5e4630),
  thatch: std(0xb79a5e, { flatShading: true }),
  tin: std(0x8c8f8a, { metalness: 0.4, roughness: 0.5 }),
  tile: std(0xa4492f, { flatShading: true }),
  plaster: std(0xe8dcc2),
  concrete: std(0xc6c3ba, { roughness: 0.95 }),
  oyster: std(0xf3eee6, { flatShading: true, emissive: 0x3a3544 }),
  oysterDark: std(0xb7a8cc, { flatShading: true }),
  pondWater: new THREE.MeshStandardMaterial({ color: 0x25b0b4, roughness: 0.25, metalness: 0.05, emissive: 0x0a3a3e }),
  pondSick: new THREE.MeshStandardMaterial({ color: 0x8a8230, roughness: 0.5 }),
  window: new THREE.MeshBasicMaterial({ color: 0xffc070 }),
  rice: std(0x9be03c, { flatShading: true }),
  riceGold: std(0xf2c438, { flatShading: true }),
  riceSalt: std(0x8a6b4a, { flatShading: true }),
  shrimp: std(0xff8a5c, { flatShading: true, emissive: 0x4a1a08 }),
  sail: std(0xa8462f, { side: THREE.DoubleSide }),
  flag: new THREE.MeshBasicMaterial({ color: 0xd8382b, side: THREE.DoubleSide }),
};

// A mangrove tree: arched prop roots, a slim trunk and a layered crown.
export function mangroveGeometries() {
  const roots = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * 0.34, -0.05, Math.sin(a) * 0.34),
      new THREE.Vector3(Math.cos(a) * 0.28, 0.42, Math.sin(a) * 0.28),
      new THREE.Vector3(0, 0.5, 0),
    );
    roots.push(new THREE.TubeGeometry(curve, 6, 0.022, 4, false));
  }
  const trunk = new THREE.CylinderGeometry(0.045, 0.07, 0.9, 6);
  trunk.translate(0, 0.9, 0);
  const wood = mergeGeometries([...roots, trunk]);
  const crowns = [];
  const blobs = [[0, 1.45, 0, 0.42], [0.22, 1.3, 0.1, 0.3], [-0.2, 1.32, -0.08, 0.32], [0.05, 1.68, -0.05, 0.28]];
  for (const [x, y, z, r] of blobs) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const n = 0.85 + Math.sin(p.getX(k) * 13 + p.getY(k) * 7) * 0.12;
      p.setXYZ(k, p.getX(k) * n, p.getY(k) * n * 0.72, p.getZ(k) * n);
    }
    g.translate(x, y, z);
    crowns.push(g);
  }
  const crown = mergeGeometries(crowns);
  crown.computeVertexNormals();
  // a seedling: a few big leaves tied to a bamboo stake with a red ribbon, so new planting is easy to spot
  const tint = (geo, hex) => {
    const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  };
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.02, 0.028, 0.42, 5); stem.translate(0, 0.21, 0); parts.push(tint(stem, 0x7a9a3a));
  for (let k = 0; k < 5; k++) {
    const l = new THREE.ConeGeometry(0.075, 0.26, 4); l.scale(1, 1, 0.45); l.translate(0, 0.13, 0); l.rotateZ(-0.95); l.rotateY(k * 1.257); l.translate(0, 0.3 + (k % 2) * 0.09, 0);
    parts.push(tint(l, k % 2 ? 0x8fdc4a : 0x6cc23a));
  }
  const pole = new THREE.CylinderGeometry(0.014, 0.014, 0.72, 5); pole.translate(0.07, 0.36, 0); parts.push(tint(pole, 0xe0c27a));
  const ribbon = new THREE.BoxGeometry(0.15, 0.07, 0.012); ribbon.translate(0.15, 0.66, 0); parts.push(tint(ribbon, 0xff5a3c));
  const seedling = mergeGeometries(parts);
  return { wood, crown, seedling };
}

const WALLS = [0xf1e3c4, 0x8fc4d6, 0xa9d3a4, 0xf0c48a];
export function makeHouse(rnd = Math.random, dmg = 0) {
  const g = new THREE.Group();
  const w = 0.74, d = 0.54;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, cyl(0.03, 0.036, 0.52, 6), MAT.woodDark, sx * w * 0.42, 0.26, sz * d * 0.42);
  add(g, box(w * 1.06, 0.05, d * 1.25), MAT.wood, 0, 0.5, 0.05);
  add(g, box(w * 0.9, 0.34, d * 0.85), col(WALLS[Math.floor(rnd() * WALLS.length)]), 0, 0.69, 0);
  const shape = new THREE.Shape();
  shape.moveTo(-d * 0.72, 0); shape.lineTo(0, 0.36); shape.lineTo(d * 0.72, 0); shape.lineTo(-d * 0.72, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w * 1.18, bevelEnabled: false });
  geo.translate(0, 0, -w * 0.59);
  add(g, geo, MAT.thatch, 0, 0.84, 0).rotation.y = Math.PI / 2;
  add(g, box(w * 1.2, 0.045, 0.07), MAT.woodDark, 0, 1.2, 0);
  const front = d * 0.43 + 0.003;
  add(g, box(0.13, 0.24, 0.01), MAT.woodDark, -0.16, 0.64, front);
  add(g, new THREE.PlaneGeometry(0.15, 0.12), dmg ? MAT.woodDark : MAT.window, 0.14, 0.71, front + 0.004);
  // the ladder, and a jar of rain water
  for (const sx of [-0.05, 0.05]) { const r = add(g, box(0.018, 0.56, 0.018), MAT.wood, -0.16 + sx, 0.25, 0.44); r.rotation.x = -0.3; }
  for (let i = 0; i < 4; i++) add(g, box(0.11, 0.016, 0.02), MAT.wood, -0.16, 0.08 + i * 0.12, 0.49 - i * 0.037);
  add(g, new THREE.SphereGeometry(0.075, 8, 6), col(0xa4582e), 0.28, 0.06, 0.3);
  if (dmg) {
    // a blue tarpaulin over the torn roof, and boards on the ground
    const t = add(g, box(0.5, 0.02, 0.42), col(0x2f7fe0), 0.1, 1.04, 0.2); t.rotation.x = 0.74;
    add(g, box(0.5, 0.03, 0.08), MAT.wood, 0.1, 0.04, 0.42).rotation.y = 0.5;
    add(g, box(0.4, 0.03, 0.07), MAT.woodDark, -0.25, 0.05, 0.36).rotation.y = -0.7;
  }
  return bake(g);
}

export function makeHall() {
  const g = new THREE.Group();
  add(g, box(0.98, 0.14, 0.82), MAT.concrete, 0, 0.05, 0);
  add(g, box(0.34, 0.08, 0.14), MAT.concrete, 0, 0.03, 0.46);
  add(g, box(0.82, 0.46, 0.6), col(0xf7c948), 0, 0.34, -0.03);
  const tier = (w, h, d, y) => {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0); s.lineTo(0, h); s.lineTo(d / 2, 0); s.lineTo(-d / 2, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    geo.translate(0, 0, -w / 2);
    add(g, geo, col(0xd63a22, { flatShading: true }), 0, y, -0.03).rotation.y = Math.PI / 2;
  };
  tier(1.06, 0.3, 0.92, 0.55);
  add(g, box(0.5, 0.2, 0.34), col(0xf7c948), 0, 0.84, -0.03);
  tier(0.68, 0.26, 0.52, 0.93);
  for (const x of [-0.38, -0.14, 0.14, 0.38]) add(g, cyl(0.028, 0.028, 0.44, 8), col(0xfff4dc), x, 0.34, 0.33);
  add(g, box(0.17, 0.28, 0.01), col(0x8a2f1c), 0, 0.26, 0.275);
  for (const x of [-0.26, 0.26]) add(g, new THREE.PlaneGeometry(0.13, 0.16), MAT.window, x, 0.36, 0.275);
  add(g, cyl(0.016, 0.016, 1.35, 5), col(0xfff4dc), 0.45, 0.67, 0.4);
  const geo = new THREE.PlaneGeometry(0.34, 0.2); geo.translate(0.17, 0, 0);
  const flag = add(g, geo, MAT.flag, 0.45, 1.22, 0.4);
  flag.userData.live = true;
  g.userData.flag = flag;
  return bake(g);
}

// An oyster farm: bamboo racks that stand clear of the water, hung with pale shells. depth: water over the bed.
export function makeOyster(rnd = Math.random, depth = 0.4) {
  const g = new THREE.Group();
  const shell = (x, y, z, r, mat) => {
    const geo = new THREE.SphereGeometry(r, 6, 4);
    geo.scale(1, 0.55, 0.8); geo.rotateY(rnd() * 3); geo.rotateZ((rnd() - 0.5) * 0.7);
    add(g, geo, mat, x, y, z);
  };
  const top = depth + 0.1;
  const bamboo = col(0xe3c070);
  for (const x of [-0.4, 0, 0.4]) for (const z of [-0.3, 0.3]) add(g, cyl(0.022, 0.022, top + 0.16, 5), bamboo, x, (top + 0.16) / 2, z);
  for (const z of [-0.3, 0.3]) { add(g, cyl(0.02, 0.02, 0.96, 5), bamboo, 0, top, z).rotation.z = Math.PI / 2; }
  for (const x of [-0.4, 0, 0.4]) { add(g, cyl(0.02, 0.02, 0.7, 5), bamboo, x, top, 0).rotation.x = Math.PI / 2; }
  for (const z of [-0.3, 0, 0.3]) for (let i = 0; i < 6; i++) shell(-0.37 + i * 0.148 + (rnd() - 0.5) * 0.03, top + 0.035, z + (rnd() - 0.5) * 0.05, 0.085 + rnd() * 0.02, (i + Math.round(z * 10)) % 3 ? MAT.oyster : MAT.oysterDark);
  for (let i = 0; i < 9; i++) shell((rnd() - 0.5) * 0.8, rnd() * 0.1, (rnd() - 0.5) * 0.8, 0.1, MAT.oysterDark);
  return bake(g);
}

// a little curled shrimp, big enough to read from above
function shrimp(g, x, y, z, turn, size = 1, mat = MAT.shrimp) {
  const s = new THREE.Group();
  const body = new THREE.TorusGeometry(0.07, 0.03, 6, 9, Math.PI * 1.15);
  body.rotateX(-Math.PI / 2);
  add(s, body, mat);
  add(s, new THREE.ConeGeometry(0.045, 0.09, 4), mat, 0.07, 0, 0.045).rotation.x = Math.PI / 2;
  add(s, new THREE.SphereGeometry(0.038, 6, 5), mat, -0.07, 0, 0.01);
  s.position.set(x, y, z); s.rotation.y = turn; s.scale.setScalar(size);
  g.add(s);
}

// raised earth banks around a square plot
function banks(g, mat, t = 0.09) {
  const h = 0.34, y = 0.13 - h / 2, o = 0.49 - t / 2;
  add(g, box(0.98, h, t), mat, 0, y, -o); add(g, box(0.98, h, t), mat, 0, y, o);
  add(g, box(t, h, 0.98), mat, -o, y, 0); add(g, box(t, h, 0.98), mat, o, y, 0);
}

export function makePond(sick = 0) {
  const g = new THREE.Group();
  banks(g, col(0x2b3138), 0.07); // black plastic liner
  add(g, box(0.86, 0.3, 0.86), sick ? MAT.pondSick : MAT.pondWater, 0, -0.06, 0);
  const foam = col(0xf4fbfb);
  const wheels = [];
  for (const [x, z] of [[-0.17, -0.2], [0.17, 0.16]]) {
    if (!sick) for (let i = 0; i < 7; i++) add(g, cyl(0.05, 0.05, 0.012, 8), foam, x + Math.cos(i * 0.9) * 0.13, 0.095, z + Math.sin(i * 0.9) * 0.13);
    const wheel = new THREE.Group();
    for (let i = 0; i < 6; i++) { const b = add(wheel, box(0.14, 0.2, 0.03), i % 2 ? col(0xffffff) : col(0xff4d2e)); b.rotation.x = (i / 6) * Math.PI; }
    wheel.position.set(x, 0.17, z);
    wheel.userData.live = true;
    g.add(wheel); wheels.push(wheel);
  }
  if (sick) for (const [x, z, t] of [[-0.25, 0.22, 1], [0.05, -0.05, 2.2], [0.28, -0.25, 4], [0, 0.3, 3], [-0.3, -0.05, 5]]) shrimp(g, x, 0.1, z, t, 1.05, foam);
  else { shrimp(g, -0.24, 0.1, 0.24, 0.6, 1.2); shrimp(g, 0.26, 0.1, -0.24, 2.6, 1.2); }
  // the pump hut
  add(g, box(0.2, 0.24, 0.16), col(0x2f7fe0), 0.38, 0.23, -0.4);
  add(g, box(0.26, 0.03, 0.22), col(0xeef2f4), 0.38, 0.36, -0.4).rotation.x = 0.15;
  g.userData.wheels = sick ? [] : wheels;
  return bake(g);
}

export function makeDike(h, cracked = false) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.44, -0.3); s.lineTo(-0.16, h); s.lineTo(0.16, h); s.lineTo(0.44, -0.3); s.lineTo(-0.44, -0.3);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  add(g, geo, MAT.concrete).rotation.y = Math.PI / 2;
  // joints between the slabs, and a red and white rail along the crest
  const slope = Math.atan2(0.28, h + 0.3);
  for (const x of [-0.5, 0, 0.5]) { const j = add(g, box(0.025, (h + 0.3) * 1.02, 0.02), col(0x8f8c84), x, (h - 0.3) / 2, 0.302); j.rotation.x = -slope; }
  for (let i = 0; i < 4; i++) add(g, box(0.25, 0.09, 0.1), col(i % 2 ? 0xffffff : 0xe23b2a), -0.375 + i * 0.25, h + 0.045, 0.06);
  if (cracked) for (const [x, y, r] of [[-0.2, 0.62, 0.6], [-0.12, 0.42, -0.5], [-0.2, 0.24, 0.5], [0.26, 0.55, -0.5], [0.2, 0.36, 0.6]]) {
    const c = add(g, box(0.035, 0.2, 0.03), col(0x2a2622), x, y * h, 0.44 - 0.28 * ((y * h + 0.3) / (h + 0.3)) + 0.005);
    c.rotation.set(-slope, 0, r);
  }
  return bake(g);
}

export function makeRiceTufts(rnd = Math.random, cols = 6, width = 0.78) {
  const geos = [];
  const n = 6;
  for (let r = 0; r < n; r++) for (let c = 0; c < cols; c++) {
    const h = 0.22 + rnd() * 0.06;
    const t = new THREE.ConeGeometry(0.058, h, 5);
    t.rotateX(Math.PI); // a sheaf: narrow at the foot, full at the top
    t.translate((cols > 1 ? -width / 2 + (c / (cols - 1)) * width : 0) + (rnd() - 0.5) * 0.03, 0.08 + h / 2, -0.37 + r * (0.74 / (n - 1)) + (rnd() - 0.5) * 0.03);
    geos.push(t);
  }
  return mergeGeometries(geos);
}

const bund = () => col(0xb98a4e);
// state: 'wet' green in the rains, 'dry' golden, 'salt' dead stalks on a white crust
export function makeRice(geo, state) {
  const g = new THREE.Group();
  banks(g, bund());
  add(g, box(0.84, 0.3, 0.84), state === 'salt' ? col(0xefe9da) : state === 'wet' ? col(0x5f9a3a) : col(0xb8862c), 0, -0.07, 0);
  const t = add(g, geo, state === 'salt' ? MAT.riceSalt : state === 'wet' ? MAT.rice : MAT.riceGold);
  if (state === 'salt') t.scale.y = 0.62;
  return bake(g);
}

export function makeBoat() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0.06); shape.quadraticCurveTo(-0.3, -0.06, 0, -0.06); shape.quadraticCurveTo(0.3, -0.06, 0.5, 0.08); shape.lineTo(-0.5, 0.08);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false }), MAT.woodDark);
  hull.geometry.translate(0, 0, -0.1);
  g.add(hull);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 8, 1, true, 0, Math.PI), MAT.thatch);
  canopy.rotation.z = Math.PI / 2;
  canopy.position.set(-0.05, 0.08, 0);
  g.add(canopy);
  const rower = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.07, 8), std(0xd9c27a));
  rower.position.set(0.3, 0.2, 0);
  g.add(rower);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 5), std(0x3a5a8a));
  body.position.set(0.3, 0.12, 0);
  g.add(body);
  g.scale.setScalar(0.8);
  return g;
}

// White storks that return when the forest grows
export function makeBird() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), std(0xf4f1ea));
  body.scale.set(2, 0.8, 0.8);
  g.add(body);
  const wingGeo = new THREE.PlaneGeometry(0.22, 0.07);
  wingGeo.translate(0, 0, 0.11);
  const wl = new THREE.Mesh(wingGeo, new THREE.MeshStandardMaterial({ color: 0xf4f1ea, side: THREE.DoubleSide }));
  const wr = wl.clone();
  wl.rotation.x = -Math.PI / 2; wr.rotation.x = Math.PI / 2;
  g.add(wl, wr);
  g.userData = { wl, wr };
  return g;
}

// a concrete sluice gate across the river, with a steel gate leaf and a walkway
export function makeSluice(h) {
  const g = new THREE.Group();
  for (const sx of [-0.44, 0, 0.44]) add(g, box(0.13, h + 0.5, 0.5), MAT.concrete, sx, (h + 0.5) / 2, 0);
  for (const sx of [-0.22, 0.22]) {
    add(g, box(0.33, h * 0.95, 0.07), col(0x1f78d8, { emissive: 0x06203c }), sx, h * 0.5, 0.1);
    add(g, box(0.33, 0.035, 0.09), col(0xffffff), sx, h * 0.8, 0.1);
    const wheel = add(g, new THREE.TorusGeometry(0.1, 0.024, 6, 14), col(0xe23b2a), sx, h + 0.72, 0.1);
    wheel.rotation.x = -0.5;
    add(g, cyl(0.016, 0.016, 0.2, 5), col(0x3a3a3a), sx, h + 0.6, 0.06);
  }
  add(g, box(1.06, 0.09, 0.58), col(0xffc62e), 0, h + 0.5, 0);
  return bake(g);
}

// rice and shrimp on one field: flooded paddy, green rice in the rains, open water in the dry season
export function makeMixed(wet) {
  const g = new THREE.Group();
  banks(g, bund());
  // left half rice, right half a shrimp channel
  add(g, box(0.42, 0.3, 0.84), wet ? col(0x5f9a3a) : col(0xb8862c), -0.21, -0.07, 0);
  add(g, box(0.42, 0.3, 0.84), MAT.pondWater, 0.21, -0.065, 0);
  add(g, box(0.05, 0.3, 0.84), bund(), 0, -0.03, 0);
  add(g, makeRiceTufts(() => 0.5, 3, 0.26), wet ? MAT.rice : MAT.riceGold, -0.23, 0, 0);
  for (const [z, t] of [[-0.25, 0.4], [0.02, 2.4], [0.28, 1.2]]) shrimp(g, 0.22, 0.1, z, t, 1.15);
  return bake(g);
}

// a villager in a conical leaf hat
const SHIRTS = [0x2f5d8a, 0xb2452f, 0xe6dcc4, 0x3e6b3a, 0x7a4a7e, 0xc79a3a];
export function makePerson(rnd = Math.random) {
  const g = new THREE.Group();
  const shirt = std(SHIRTS[Math.floor(rnd() * SHIRTS.length)]);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.08, 6), std(0x2b2620));
  legs.position.y = 0.04;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.09, 7), shirt);
  body.position.y = 0.125;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), std(0xc89a72));
  head.position.y = 0.19;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.04, 12), std(0xe2cf96, { flatShading: true }));
  hat.position.y = 0.215;
  for (const m of [legs, body, head, hat]) { m.castShadow = true; g.add(m); }
  return g;
}

// Ground a little picture of one thing stands on, for the toolbar and the map guide.
export function makeTrees(geo, stage) {
  const g = new THREE.Group();
  const spots = stage ? [[-0.24, -0.1, 0.9], [0.22, -0.16, 1], [0.02, 0.2, 0.85]] : [[-0.26, -0.05, 1], [0.05, -0.2, 1], [0.2, 0.18, 1]];
  for (const [x, z, k] of spots) {
    if (!stage) { add(g, geo.seedling, MAT.seedling, x, 0, z).scale.setScalar(k); continue; }
    for (const [part, mat] of [[geo.wood, MAT.bark], [geo.crown, col(0x3f9a3e, { flatShading: true })]]) { const m = add(g, part, mat, x, 0, z); m.scale.setScalar(k * 0.62); m.rotation.y = x * 9; }
  }
  return g;
}
