import * as THREE from 'three';
import { W, H, idx } from './core/sim.js';
import { VS, MARGIN, makeTerrain, makeFarLand, makeWater, cellWorld, sampleField, outsideElevation } from './world.js';
import * as M from './models.js';


// Everything the player sees of the delta, kept in sync with the simulation.
export class Board {
  constructor(world) {
    this.world = world;
    this.terrain = makeTerrain(world.scene);
    this.far = makeFarLand(world.scene, this.terrain.mesh.material);
    this.water = makeWater(world.scene);
    this.surge = new Float32Array(W * H);

    this.objects = new THREE.Group();
    world.scene.add(this.objects);
    this.cellObj = new Array(W * H).fill(null);
    this.cellSig = new Array(W * H).fill('');

    const geo = M.mangroveGeometries();
    const N = W * H * 3 + 400;
    this.trees = {
      wood: new THREE.InstancedMesh(geo.wood, M.MAT.bark, N),
      crown: new THREE.InstancedMesh(geo.crown, M.MAT.leaf, N),
      seed: new THREE.InstancedMesh(geo.seedling, M.MAT.leaf, N),
    };
    for (const m of Object.values(this.trees)) { m.castShadow = true; m.receiveShadow = true; m.count = 0; world.scene.add(m); }
    this.treeAnim = new Map(); // cell -> displayed scale, for growth tweening

    this.riceGeo = M.makeRiceTufts(() => 0.5);
    this.boats = [];
    this.birds = [];
    this.selection = this.makeSelection();
    this.risk = this.makeRiskLayer();
  }

  makeSelection() {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 4, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.PI / 4;
    m.renderOrder = 10;
    m.visible = false;
    this.world.scene.add(m);
    return m;
  }

  makeRiskLayer() {
    const group = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.92, 0.92);
    geo.rotateX(-Math.PI / 2);
    const cells = [];
    for (let i = 0; i < W * H; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x3fa0ff, transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
      m.renderOrder = 9;
      group.add(m);
      cells.push(m);
    }
    group.visible = false;
    this.world.scene.add(group);
    return { group, cells };
  }

  groundY(i) {
    return this.g.cells[i].e * VS;
  }

  // Full sync with game state g.
  sync(g, opts = {}) {
    this.g = g;
    const elev = g.cells.map((c) => {
      let e = c.e;
      if (c.k === 'pond') e -= 0.15;
      return e;
    });
    this.elev = elev;
    this.updateTerrain(g, elev);
    this.updateWaterTex(g);
    this.water.uniforms.uSea.value = g.sea;
    this.updateObjects(g, opts.animate);
    this.updateTrees(g, opts.animate);
  }

  updateTerrain(g, elev) {
    this.colourTerrain(g, elev, this.terrain.geo, 0);
    if (this.farFor !== g) { this.colourTerrain(g, elev, this.far.geo, (W + MARGIN * 2) / 2 - 0.6); this.farFor = g; }
  }

  colourTerrain(g, elev, geo, hole) {
    const pos = geo.attributes.position;
    const col = geo.attributes.color;
    const c = new THREE.Color();
    const mud = new THREE.Color(0x67573c), wetMud = new THREE.Color(0x4f3f2a), grass = new THREE.Color(0x6f8f3e), lush = new THREE.Color(0x4f7a32);
    const sand = new THREE.Color(0x8a7550), rice = new THREE.Color(0x8fbf4a), salt = new THREE.Color(0x9c8f6a), path = new THREE.Color(0x9a7f55);
    const kindField = (k) => g.cells.map((cell) => (cell.k === k ? 1 : 0));
    const riceF = g.cells.map((cell) => (cell.k === 'rice' ? (cell.salt ? 0.5 : 1) : 0));
    const saltF = g.cells.map((cell) => (cell.salt ? 1 : 0));
    const forestF = g.cells.map((cell) => (cell.k === 'mangrove' ? 0.3 + cell.s * 0.2 : 0));
    const houseF = kindField('house').map((v, i) => v || (g.cells[i].k === 'hall' ? 1 : 0));
    const zero = () => 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const e = sampleField(elev, x, z, outsideElevation);
      const inHole = hole && Math.abs(x) < hole && Math.abs(z) < hole + 1;
      pos.setY(i, e * VS - (inHole ? 0.5 : hole ? 0.06 : 0));
      const d = e - g.sea;
      if (d < -0.1) c.copy(sand).lerp(wetMud, 0.4);
      else if (d < 0.35) c.copy(wetMud).lerp(mud, Math.min(1, (d + 0.1) / 0.45));
      else c.copy(mud).lerp(grass, Math.min(1, (d - 0.35) / 0.3));
      if (d > 0.9) c.lerp(lush, Math.min(1, (d - 0.9) * 0.8));
      const r = sampleField(riceF, x, z, zero);
      if (r > 0.05) c.lerp(rice, Math.min(1, r * 1.3) * 0.85);
      const s = sampleField(saltF, x, z, zero);
      if (s > 0.05) c.lerp(salt, s * 0.6);
      const f = sampleField(forestF, x, z, zero);
      if (f > 0.05) c.lerp(new THREE.Color(0x3d3a24), f * 0.5);
      const h = sampleField(houseF, x, z, zero);
      if (h > 0.05) c.lerp(path, h * 0.6);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
  }

  updateWaterTex(g) {
    for (let i = 0; i < W * H; i++) {
      const c = g.cells[i];
      const top = c.k === 'dike' ? c.e + c.h : c.e;
      this.water.levelData[i * 4] = this.surge[i];
      this.water.levelData[i * 4 + 1] = top;
    }
    this.water.levelTex.needsUpdate = true;
  }

  setSurge(arr) {
    this.surge.set(arr);
    this.updateWaterTex(this.g);
  }

  updateObjects(g, animate) {
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, z);
      const c = g.cells[i];
      const sig = c.k + (c.k === 'dike' ? c.h.toFixed(1) : '') + (c.k === 'pond' ? (c.sick ? 's' : 'ok') : '') + (c.k === 'rice' ? (c.salt ? 's' : 'ok') : '') + (c.k === 'house' ? c.dmg : '') + (c.k === 'mixed' ? g.season % 2 : '') + (c.k === 'sluice' ? g.sea.toFixed(1) : '');
      const base = cellWorld(x, z);
      const y = c.e * VS;
      if (this.cellSig[i] === sig && this.cellObj[i]) { this.cellObj[i].position.y = this.cellObj[i].userData.yOff + y; continue; }
      if (this.cellObj[i]) { this.objects.remove(this.cellObj[i]); this.cellObj[i] = null; }
      this.cellSig[i] = sig;
      let o = null;
      const rnd = seeded(i * 31 + 7);
      if (c.k === 'house') { o = M.makeHouse(rnd); o.rotation.y = (rnd() - 0.5) * 0.5; if (c.dmg) o.rotation.z = 0.08; }
      else if (c.k === 'hall') { o = M.makeHall(); o.rotation.y = (rnd() - 0.5) * 0.3; }
      else if (c.k === 'oyster') o = M.makeOyster(rnd);
      else if (c.k === 'pond') { o = M.makePond(); if (c.sick) o.userData.water.material = M.MAT.pondSick; }
      else if (c.k === 'dike') o = M.makeDike(c.h * VS);
      else if (c.k === 'sluice') o = M.makeSluice(Math.max(0.3, (g.sea + 1.3 - c.e) * VS));
      else if (c.k === 'mixed') o = M.makeMixed(this.riceGeo, g.season % 2 === 1);
      else if (c.k === 'rice') {
        o = new THREE.Mesh(this.riceGeo, c.salt ? M.MAT.riceSalt : g.season % 2 ? M.MAT.rice : M.MAT.riceGold);
        o.castShadow = true;
      }
      if (!o) continue;
      o.userData.yOff = c.k === 'pond' ? -0.04 : 0;
      o.position.set(base.x, y + o.userData.yOff, base.z);
      if (animate) { o.scale.setScalar(0.01); o.userData.grow = 0; }
      o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      this.objects.add(o);
      this.cellObj[i] = o;
    }
  }

  updateTrees(g, animate) {
    const dummy = new THREE.Object3D();
    let nw = 0, ns = 0;
    const { wood, crown, seed } = this.trees;
    const green = new THREE.Color();
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, z);
      const c = g.cells[i];
      if (c.k !== 'mangrove') { this.treeAnim.delete(i); continue; }
      const target = [0.0, 0.45, 0.72, 1.0][c.s];
      if (!this.treeAnim.has(i)) this.treeAnim.set(i, animate ? 0 : target);
      const rnd = seeded(i * 97 + 3);
      const base = cellWorld(x, z);
      const count = c.s === 0 ? 3 : 3 + (c.s >= 2 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const ox = (rnd() - 0.5) * 0.7, oz = (rnd() - 0.5) * 0.7;
        const ry = rnd() * 6.28;
        const sv = 0.75 + rnd() * 0.4;
        const gy = sampleField(this.elev, base.x + ox, base.z + oz, outsideElevation) * VS;
        dummy.position.set(base.x + ox, gy - 0.02, base.z + oz);
        dummy.rotation.set(0, ry, 0);
        if (c.s === 0) {
          dummy.scale.setScalar(sv * 0.9);
          dummy.updateMatrix();
          seed.setMatrixAt(ns++, dummy.matrix);
        } else {
          dummy.scale.setScalar(sv * target * 0.8);
          dummy.updateMatrix();
          wood.setMatrixAt(nw, dummy.matrix);
          crown.setMatrixAt(nw, dummy.matrix);
          green.setHSL(0.27 + rnd() * 0.06, 0.45, 0.24 + rnd() * 0.08);
          crown.setColorAt(nw, green);
          nw++;
        }
      }
    }
    wood.count = crown.count = nw;
    seed.count = ns;
    wood.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = seed.instanceMatrix.needsUpdate = true;
    if (crown.instanceColor) crown.instanceColor.needsUpdate = true;
  }

  showRisk(preview) {
    if (!preview) { this.risk.group.visible = false; return; }
    this.risk.group.visible = true;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, z);
      const m = this.risk.cells[i];
      const c = this.g.cells[i];
      const d = preview.depth[i];
      const base = cellWorld(x, z);
      const top = (c.k === 'dike' ? c.e + c.h : c.e);
      m.position.set(base.x, Math.max(top, this.g.sea) * VS + 0.05, base.z);
      const land = c.e > this.g.sea;
      if (d > 0.02 && land) {
        const danger = c.k === 'house' || c.k === 'hall' || c.k === 'rice';
        m.material.color.set(danger ? 0xff4a3a : 0x3fa0ff);
        m.material.opacity = Math.min(0.75, 0.25 + d * 0.6);
      } else if (land && preview.salt && preview.salt[i]) {
        m.material.color.set(c.k === 'rice' ? 0xffa21f : 0xe8d27a);
        m.material.opacity = c.k === 'rice' ? 0.6 : 0.22;
      } else if (!land) {
        // show wave energy over water as a faint blue to white
        m.material.color.setRGB(0.3 + preview.E[i] * 0.7, 0.5 + preview.E[i] * 0.5, 1);
        m.material.opacity = preview.E[i] * 0.22;
      } else {
        m.material.color.set(0x7dff9a);
        m.material.opacity = 0.12;
      }
    }
  }

  setSelection(cell, ok) {
    if (!cell) { this.selection.visible = false; return; }
    const i = idx(cell.x, cell.z);
    const c = this.g.cells[i];
    const base = cellWorld(cell.x, cell.z);
    this.selection.visible = true;
    this.selection.position.set(base.x, Math.max(c.e, this.g.sea) * VS + 0.06, base.z);
    this.selection.material.color.set(ok === null ? 0xffffff : ok ? 0x9dff8a : 0xff7a6a);
  }

  ambient(g) {
    // boats on the river, storks over a grown forest
    if (!this.boats.length) {
      for (let k = 0; k < 2; k++) {
        const b = M.makeBoat();
        b.userData.t = k * 0.5;
        this.boats.push(b);
        this.world.scene.add(b);
      }
    }
    let mature = 0;
    for (const c of g.cells) if (c.k === 'mangrove' && c.s >= 3) mature++;
    const wantBirds = Math.min(9, Math.floor(mature / 4));
    while (this.birds.length < wantBirds) {
      const b = M.makeBird();
      b.userData.ph = Math.random() * 6.28;
      b.userData.r = 2 + Math.random() * 3;
      b.userData.cx = (Math.random() - 0.5) * 6;
      b.userData.cz = 1 + Math.random() * 3;
      b.userData.h = 2.2 + Math.random() * 1.2;
      this.birds.push(b);
      this.world.scene.add(b);
    }
    while (this.birds.length > wantBirds) this.world.scene.remove(this.birds.pop());
    // villagers walk between homes and fields
    if (!this.people) this.people = [];
    const homes = g.cells.filter((c) => c.k === 'house').length;
    const wantPeople = Math.min(12, homes + 2);
    while (this.people.length < wantPeople) {
      const p = M.makePerson(seeded(this.people.length * 13 + 5));
      p.userData = { from: null, to: null, t: 1, wait: Math.random() * 3 };
      this.people.push(p);
      this.world.scene.add(p);
    }
    while (this.people.length > wantPeople) this.world.scene.remove(this.people.pop());
    this.spots = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const c = g.cells[idx(x, z)];
      if (['house', 'rice', 'mixed', 'hall', 'pond'].includes(c.k) && c.e - g.sea > 0.2) this.spots.push(cellWorld(x, z));
    }
    for (const p of this.people) p.userData.t = 1;
  }

  walkPeople(g, dt) {
    if (!this.people || !this.spots || !this.spots.length) return;
    const stormy = this.surge.some((v) => v > 0.05);
    for (const p of this.people) {
      const u = p.userData;
      p.visible = !stormy;
      if (stormy) continue;
      if (u.t >= 1) {
        u.wait -= dt;
        if (u.wait > 0 && u.to) continue;
        u.from = u.to ? u.to.clone() : this.spots[Math.floor(Math.random() * this.spots.length)].clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
        u.to = this.spots[Math.floor(Math.random() * this.spots.length)].clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
        u.len = Math.max(0.3, u.from.distanceTo(u.to));
        u.t = 0;
        u.wait = 1 + Math.random() * 4;
      }
      u.t = Math.min(1, u.t + dt * 0.32 / u.len);
      const x = u.from.x + (u.to.x - u.from.x) * u.t, z = u.from.z + (u.to.z - u.from.z) * u.t;
      const e = sampleField(this.elev, x, z, outsideElevation);
      p.position.set(x, Math.max(e, g.sea) * VS + Math.abs(Math.sin(u.t * u.len * 22)) * 0.012, z);
      p.rotation.y = Math.atan2(u.to.x - u.from.x, u.to.z - u.from.z);
    }
  }

  tick(time, dt) {
    const g = this.g;
    if (!g) return;
    // grow animations
    for (const o of this.objects.children) {
      if (o.userData.grow !== undefined && o.userData.grow < 1) {
        o.userData.grow = Math.min(1, o.userData.grow + dt * 3);
        const p = o.userData.grow;
        o.scale.setScalar(Math.max(0.01, 1 + Math.sin(p * Math.PI) * 0.15 - (1 - p)));
        if (p >= 1) o.scale.setScalar(1);
      }
      if (o.userData.wheel) o.userData.wheel.rotation.x += dt * 4;
      if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(time * 3) * 0.2;
    }
    let changed = false;
    for (const [i, s] of this.treeAnim) {
      const c = g.cells[i];
      const target = [0.0, 0.45, 0.72, 1.0][c.s];
      if (Math.abs(s - target) > 0.002) { this.treeAnim.set(i, s + (target - s) * Math.min(1, dt * 2.5)); changed = true; }
    }
    if (changed) this.updateTreesAnimated(g);
    // boats drift down the river
    const rx = cellWorld(g.river, 0).x;
    this.boats.forEach((b, k) => {
      b.userData.t = (b.userData.t + dt * 0.018) % 1;
      const t = b.userData.t;
      const z = -H / 2 - 2 + t * (H + 8);
      b.position.set(rx + (k ? 0.18 : -0.18) + Math.sin(t * 9) * 0.08, (g.sea + this.surge[idx(g.river, Math.max(0, Math.min(H - 1, Math.round(z + (H - 1) / 2))))]) * VS + 0.02, z);
      b.rotation.y = Math.PI / 2 + Math.sin(t * 9) * 0.1;
    });
    for (const b of this.birds) {
      const u = b.userData;
      u.ph += dt * 0.35;
      b.position.set(u.cx + Math.cos(u.ph) * u.r, u.h + Math.sin(u.ph * 2) * 0.2, u.cz + Math.sin(u.ph) * u.r * 0.6);
      b.rotation.y = -u.ph - Math.PI / 2 + Math.PI;
      const f = Math.sin(time * 6 + u.ph * 3) * 0.6;
      u.wl.rotation.x = -Math.PI / 2 + f;
      u.wr.rotation.x = Math.PI / 2 - f;
    }
    this.walkPeople(g, dt);
    this.water.uniforms.uTime.value = time;
  }

  updateTreesAnimated(g) {
    const dummy = new THREE.Object3D();
    let nw = 0;
    const { wood, crown } = this.trees;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, z);
      const c = g.cells[i];
      if (c.k !== 'mangrove' || c.s === 0) continue;
      const sc = this.treeAnim.get(i) ?? 1;
      const rnd = seeded(i * 97 + 3);
      const base = cellWorld(x, z);
      const count = 3 + (c.s >= 2 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const ox = (rnd() - 0.5) * 0.7, oz = (rnd() - 0.5) * 0.7;
        const ry = rnd() * 6.28;
        const sv = 0.75 + rnd() * 0.4;
        rnd(); rnd(); // keep the colour draws in step with updateTrees
        const gy = sampleField(this.elev, base.x + ox, base.z + oz, outsideElevation) * VS;
        dummy.position.set(base.x + ox, gy - 0.02, base.z + oz);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.setScalar(sv * sc * 0.8);
        dummy.updateMatrix();
        wood.setMatrixAt(nw, dummy.matrix);
        crown.setMatrixAt(nw, dummy.matrix);
        nw++;
      }
    }
    wood.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
  }

  cellAt(ray) {
    // march the ray against the terrain heights
    const p = new THREE.Vector3();
    for (let t = 0; t < 120; t += 0.05) {
      p.copy(ray.direction).multiplyScalar(t).add(ray.origin);
      const gx = Math.round(p.x + (W - 1) / 2), gz = Math.round(p.z + (H - 1) / 2);
      let ground = -5;
      if (gx >= 0 && gz >= 0 && gx < W && gz < H) ground = Math.max(this.g.cells[idx(gx, gz)].e, this.g.sea) * VS;
      if (p.y <= ground) {
        if (gx >= 0 && gz >= 0 && gx < W && gz < H) return { x: gx, z: gz };
        return null;
      }
    }
    return null;
  }
}

function seeded(s) {
  let a = s >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { MARGIN };
