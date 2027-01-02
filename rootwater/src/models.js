import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
export const MAT = {
  bark: std(0x5b4636),
  root: std(0x6e5843),
  leaf: std(0x3f7a3a, { flatShading: true }),
  leafDark: std(0x2f6030, { flatShading: true }),
  wood: std(0x8a6a48),
  woodDark: std(0x5e4630),
  thatch: std(0xb79a5e, { flatShading: true }),
  tin: std(0x8c8f8a, { metalness: 0.4, roughness: 0.5 }),
  tile: std(0xa4492f, { flatShading: true }),
  plaster: std(0xe8dcc2),
  concrete: std(0x9a9893, { roughness: 0.95 }),
  oyster: std(0xb9b2a4, { flatShading: true }),
  pondWater: new THREE.MeshStandardMaterial({ color: 0x4f7a6a, roughness: 0.2, metalness: 0.1 }),
  pondSick: new THREE.MeshStandardMaterial({ color: 0x6b5a33, roughness: 0.4 }),
  window: new THREE.MeshBasicMaterial({ color: 0xffc070 }),
  rice: std(0x7fb446, { flatShading: true }),
  riceGold: std(0xd2b24a, { flatShading: true }),
  riceSalt: std(0x8a7a52, { flatShading: true }),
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
  // a seedling: a stick with two leaves
  const s1 = new THREE.CylinderGeometry(0.015, 0.02, 0.35, 4); s1.translate(0, 0.17, 0);
  const l1 = new THREE.ConeGeometry(0.06, 0.18, 4); l1.rotateZ(1.1); l1.translate(0.07, 0.33, 0);
  const l2 = new THREE.ConeGeometry(0.06, 0.18, 4); l2.rotateZ(-1.1); l2.translate(-0.07, 0.3, 0);
  const seedling = mergeGeometries([s1, l1.toNonIndexed ? l1 : l1, l2]);
  return { wood, crown, seedling };
}

export function makeHouse(rnd = Math.random) {
  const g = new THREE.Group();
  const w = 0.62, d = 0.46;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.62, 5), MAT.woodDark);
    st.position.set(sx * w * 0.42, 0.31, sz * d * 0.42);
    st.castShadow = true;
    g.add(st);
  }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), MAT.wood);
  floor.position.y = 0.6;
  g.add(floor);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.32, d * 0.85), rnd() < 0.5 ? MAT.wood : MAT.plaster);
  walls.position.y = 0.78;
  walls.castShadow = true;
  g.add(walls);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-d * 0.62, 0); roofShape.lineTo(0, 0.3); roofShape.lineTo(d * 0.62, 0); roofShape.lineTo(-d * 0.62, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: w * 1.15, bevelEnabled: false }), rnd() < 0.6 ? MAT.thatch : MAT.tin);
  roof.geometry.translate(0, 0, -w * 0.575);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 0.93;
  roof.castShadow = true;
  g.add(roof);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), MAT.window);
  win.position.set(0.08, 0.8, d * 0.43 + 0.002);
  g.add(win);
  // a ladder and a water jar
  const jar = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), std(0x7a4a2a));
  jar.position.set(-0.22, 0.06, 0.3);
  g.add(jar);
  g.userData.win = win;
  return g;
}

export function makeHall() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.66), MAT.concrete);
  base.position.y = 0.06;
  g.add(base);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.54), MAT.plaster);
  walls.position.y = 0.33;
  walls.castShadow = true;
  g.add(walls);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.38, 0); roofShape.lineTo(0, 0.32); roofShape.lineTo(0.38, 0); roofShape.lineTo(-0.38, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 0.92, bevelEnabled: false }), MAT.tile);
  roof.geometry.translate(0, 0, -0.46);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 0.54;
  roof.castShadow = true;
  g.add(roof);
  for (let i = 0; i < 3; i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.14), MAT.window);
    win.position.set(-0.24 + i * 0.24, 0.36, 0.271);
    g.add(win);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 4), MAT.concrete);
  pole.position.set(0.48, 0.4, 0.3);
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), MAT.flag);
  flag.position.set(0.59, 0.72, 0.3);
  g.add(flag);
  g.userData.flag = flag;
  return g;
}

export function makeOyster(rnd = Math.random) {
  const geos = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.SphereGeometry(0.08 + rnd() * 0.06, 5, 4);
    s.scale(1, 0.45, 0.8);
    s.rotateY(rnd() * 3);
    s.translate((rnd() - 0.5) * 0.75, rnd() * 0.12, (rnd() - 0.5) * 0.75);
    geos.push(s);
  }
  const m = new THREE.Mesh(mergeGeometries(geos), MAT.oyster);
  m.castShadow = true;
  return m;
}

export function makePond() {
  const g = new THREE.Group();
  const bank = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.96), std(0x7d6440));
  bank.position.y = 0.0;
  g.add(bank);
  const water = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.13, 0.8), MAT.pondWater);
  water.position.y = 0.005;
  g.add(water);
  // paddle-wheel aerator
  const wheel = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.05), std(0xd94b2b));
    b.rotation.x = (i / 6) * Math.PI * 2;
    b.position.set(0, Math.sin((i / 6) * Math.PI * 2) * 0.06, Math.cos((i / 6) * Math.PI * 2) * 0.06);
    wheel.add(b);
  }
  wheel.position.set(0.1, 0.1, 0.05);
  g.add(wheel);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), std(0x2a5fa0));
  motor.position.set(0.22, 0.12, 0.05);
  g.add(motor);
  g.userData = { water, wheel };
  return g;
}

export function makeDike(h) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1, 0.5), MAT.concrete);
  body.scale.y = h;
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.56), std(0x7c7a75));
  cap.position.y = h;
  g.add(cap);
  g.userData = { body, cap };
  return g;
}

export function makeRiceTufts(rnd = Math.random) {
  const geos = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const t = new THREE.ConeGeometry(0.05, 0.2 + rnd() * 0.06, 4);
    t.translate(-0.33 + c * 0.22 + (rnd() - 0.5) * 0.04, 0.1, -0.33 + r * 0.22 + (rnd() - 0.5) * 0.04);
    geos.push(t);
  }
  return mergeGeometries(geos);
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
  for (const sx of [-0.46, 0.46]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.5), MAT.concrete);
    p.position.set(sx, h / 2, 0);
    p.castShadow = true; p.receiveShadow = true;
    g.add(p);
  }
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.8, h * 0.82, 0.06), std(0x51606a, { metalness: 0.5, roughness: 0.45 }));
  leaf.position.set(0, h * 0.41, 0.05);
  leaf.castShadow = true;
  g.add(leaf);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.6), std(0x7c7a75));
  deck.position.y = h + 0.03;
  deck.castShadow = true;
  g.add(deck);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 16), std(0xc8462c));
  wheel.position.set(0, h + 0.17, 0);
  g.add(wheel);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), std(0x3a3a3a));
  post.position.set(0, h + 0.1, 0);
  g.add(post);
  return g;
}

// rice and shrimp on one field: flooded paddy, green rice in the rains, open water in the dry season
export function makeMixed(riceGeo, wet) {
  const g = new THREE.Group();
  const bank = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.96), std(0x7d6440));
  g.add(bank);
  const water = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.11, 0.84), new THREE.MeshStandardMaterial({ color: 0x5a7a58, roughness: 0.25, metalness: 0.05 }));
  water.position.y = 0.004;
  g.add(water);
  if (wet) {
    const r = new THREE.Mesh(riceGeo, MAT.rice);
    r.scale.set(0.9, 0.8, 0.9);
    r.position.y = 0.04;
    r.castShadow = true;
    g.add(r);
  } else {
    // bamboo shrimp trap stakes
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), MAT.wood);
      s.position.set(-0.25 + i * 0.17, 0.1, 0.18 - (i % 2) * 0.3);
      g.add(s);
    }
  }
  return g;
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
