import * as THREE from 'three';
import { TILE, waveHeight, MAX_BEAMS } from './scene.js';
import { key, trace, buildMap, COLORS } from './core/beam.js';
import * as Mdl from './models.js';

// Owns every 3D object of one level: fixed entities, player pieces and beams.
export class Board {
  constructor(world, level) {
    this.world = world;
    this.level = level;
    this.map = buildMap(level);
    this.group = new THREE.Group();
    this.beams = new THREE.Group();
    this.group.add(this.beams);
    world.scene.add(this.group);
    this.entityObjs = new Map();
    this.pieceObjs = new Map();
    this.bobbers = [];
    this.spinners = [];
    this.pools = [];
    this.sailing = null;
    const { w, h } = level;
    this.ox = -((w - 1) / 2) * TILE;
    this.oz = -((h - 1) / 2) * TILE;
    world.uniforms.uBoard.value.set(this.ox - TILE / 2, this.oz - TILE / 2, this.ox + (w - 0.5) * TILE, this.oz + (h - 0.5) * TILE);

    let shipIndex = 0;
    for (const e of level.entities) {
      let o;
      if (e.t === 'rock') o = Mdl.makeRock();
      else if (e.t === 'light') {
        o = Mdl.makeLighthouse(e.c);
        // a lit window on the side that faces the beam
        const win = Mdl.glowSprite(Mdl.colorOf(e.c), 0.9);
        const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        win.position.set(dirs[e.d][0] * 0.38, 0.42, dirs[e.d][1] * 0.38);
        o.add(win);
      } else if (e.t === 'ship') {
        o = Mdl.makeShip(e.c);
        o.rotation.y = (((e.x * 7 + e.y * 13) % 5) - 2) * 0.18;
        o.userData.index = shipIndex++;
      } else if (e.t === 'filter') o = Mdl.makeFilter(e.c);
      else if (e.t === 'rotor') o = Mdl.makeRotor(e.o, false);
      else if (e.t === 'fixed') o = Mdl.makeRotor(e.o, true);
      else if (e.t === 'pool') { o = Mdl.makePool(e.p); this.pools.push(o.userData.poolMat); }
      if (!o) continue;
      this.place(o, e.x, e.y);
      if (e.t === 'rock' || e.t === 'light' || e.t === 'pool' || e.t === 'fixed' || e.t === 'rotor') o.userData.still = true;
      this.entityObjs.set(key(e.x, e.y), o);
      this.group.add(o);
      if (o.userData.spin) this.spinners.push(o.userData.spin);
    }
    this.ghost = null;
    this.lastLit = new Set();
  }

  cellToWorld(x, y) {
    return new THREE.Vector3(this.ox + x * TILE, 0, this.oz + y * TILE);
  }
  worldToCell(p) {
    const x = Math.round((p.x - this.ox) / TILE), y = Math.round((p.z - this.oz) / TILE);
    if (x < 0 || y < 0 || x >= this.level.w || y >= this.level.h) return null;
    return { x, y };
  }
  place(o, x, y) {
    const p = this.cellToWorld(x, y);
    o.position.copy(p);
    o.userData.base = p.clone();
    o.userData.phase = x * 1.7 + y * 2.3;
    this.bobbers.push(o);
  }

  setPiece(k, p) {
    const old = this.pieceObjs.get(k);
    if (old) { this.group.remove(old); this.bobbers = this.bobbers.filter((b) => b !== old); this.spinners = this.spinners.filter((s) => s !== old.userData.spin); }
    this.pieceObjs.delete(k);
    if (!p) return;
    const [x, y] = k.split(',').map(Number);
    const o = p.t === 'mirror' ? Mdl.makeMirror(p.o) : Mdl.makePrism();
    this.place(o, x, y);
    o.userData.pop = 0;
    if (o.userData.spin) this.spinners.push(o.userData.spin);
    this.group.add(o);
    this.pieceObjs.set(k, o);
  }

  setRotor(k, o) {
    const obj = this.entityObjs.get(k);
    if (obj) obj.userData.targetAngle = Mdl.mirrorAngle(o);
  }

  showGhost(cell, tool) {
    if (this.ghost) { this.group.remove(this.ghost); this.ghost = null; }
    if (!cell || !tool) return;
    const o = tool === 'mirror' ? Mdl.makeMirror(0) : Mdl.makePrism();
    o.traverse((m) => {
      if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.35; m.material.depthWrite = false; }
    });
    o.position.copy(this.cellToWorld(cell.x, cell.y));
    this.ghost = o;
    this.group.add(o);
  }

  // Rebuild beams from the current state. Returns the trace.
  update(state) {
    const t = trace(this.level, state, this.map);
    while (this.beams.children.length) this.beams.remove(this.beams.children[0]);
    const u = this.world.uniforms;
    let n = 0;
    for (const s of t.segs) {
      const a = this.cellToWorld(s.x0, s.y0), b = this.cellToWorld(s.x1, s.y1);
      const len = a.distanceTo(b);
      if (len < 0.01) continue;
      const col = Mdl.colorOf(s.c);
      const beam = Mdl.makeBeam(col, len);
      beam.position.set((a.x + b.x) / 2, 0.42, (a.z + b.z) / 2);
      beam.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      this.beams.add(beam);
      if (n < MAX_BEAMS) {
        u.uBeamA.value[n].set(a.x, a.z, b.x, b.z);
        u.uBeamC.value[n].set(col.r, col.g, col.b);
        n++;
      }
    }
    u.uBeamCount.value = n;
    const newly = [];
    for (const s of t.ships) {
      const o = this.entityObjs.get(key(s.e.x, s.e.y));
      const was = o.userData.good;
      Mdl.setShipLight(o, s.r, s.good);
      if (s.good && !was) newly.push(o.userData.index);
    }
    return { t, newly };
  }

  sailAway() {
    this.sailing = { t: 0 };
  }

  tick(time, dt) {
    for (const o of this.bobbers) {
      const b = o.userData.base;
      if (!o.userData.still) {
        o.position.y = waveHeight(b.x, b.z, time);
        o.rotation.x = Math.sin(time * 1.3 + o.userData.phase) * 0.05;
        o.rotation.z = Math.cos(time * 1.1 + o.userData.phase) * 0.05;
      }
      if (o.userData.pop !== undefined && o.userData.pop < 1) {
        o.userData.pop = Math.min(1, o.userData.pop + dt * 5);
        const p = o.userData.pop;
        o.scale.setScalar(0.6 + 0.4 * (1 + Math.sin(p * Math.PI) * 0.25));
        if (p >= 1) o.scale.setScalar(1);
      }
      if (o.userData.panel && o.userData.targetAngle !== undefined) {
        const pnl = o.userData.panel;
        pnl.rotation.y += (o.userData.targetAngle - pnl.rotation.y) * Math.min(1, dt * 12);
      }
    }
    for (const s of this.spinners) if (s.isMesh) s.rotation.y += dt * 0.9; else s.rotation.y += dt * 0.6;
    for (const p of this.pools) p.uniforms.uTime.value = time;
    for (const [, o] of this.entityObjs) {
      if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(time * 3 + o.userData.phase) * 0.4;
      if (o.userData.ring) o.userData.ring.scale.setScalar(1 + Math.sin(time * 2.5 + o.userData.phase) * 0.05);
    }
    if (this.sailing) {
      this.sailing.t += dt;
      const k = Math.min(1, this.sailing.t / 5);
      for (const [, o] of this.entityObjs) {
        if (o.userData.want === undefined) continue;
        const e = k * k * 14;
        const dir = new THREE.Vector3(Math.cos(o.rotation.y), 0, -Math.sin(o.rotation.y));
        o.position.x = o.userData.base.x + dir.x * e;
        o.position.z = o.userData.base.z + dir.z * e;
        o.visible = k < 1;
      }
    }
  }

  // ships go back to their berths (used when the player resets after a win)
  dock() {
    this.sailing = null;
    for (const [, o] of this.entityObjs) {
      if (o.userData.want === undefined) continue;
      o.position.x = o.userData.base.x;
      o.position.z = o.userData.base.z;
      o.visible = true;
    }
  }

  dispose() {
    this.world.scene.remove(this.group);
    this.world.uniforms.uBeamCount.value = 0;
  }
}

export const colorName = (c) => COLORS[c]?.name ?? '';
