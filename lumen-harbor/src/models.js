import * as THREE from 'three';
import { COLORS } from './core/beam.js';
import { radialTexture } from './scene.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o });
const glowTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);

export function glowSprite(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.set(size, size, 1);
  return s;
}

export const colorOf = (c) => new THREE.Color(COLORS[c]?.hex ?? 0xffffff);

const M = {
  rock: std(0x2c3140, { flatShading: true, roughness: 0.95 }),
  rockTop: std(0x3b4254, { flatShading: true, roughness: 0.95 }),
  white: std(0xe9e4da),
  red: std(0xb3342e),
  dark: std(0x1c2030, { roughness: 0.6 }),
  wood: std(0x6b4a2f, { roughness: 0.9 }),
  woodDark: std(0x47301f, { roughness: 0.9 }),
  stone: std(0x5c6070, { roughness: 0.9, flatShading: true }),
  gold: std(0xd9a441, { metalness: 0.8, roughness: 0.3, emissive: 0x3a2408 }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xdfe8ff, metalness: 0.9, roughness: 0.12, emissive: 0x4a5a80, emissiveIntensity: 0.55 }),
  foam: new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.18, depthWrite: false }),
};

function foamRing(r) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.85, r * 1.15, 24), M.foam);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

let seedN = 1;
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };

export function makeRock() {
  const g = new THREE.Group();
  const n = 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const geo = new THREE.IcosahedronGeometry(0.32 + rnd() * 0.22, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.8 + rnd() * 0.4), p.getY(k) * (0.7 + rnd() * 0.8), p.getZ(k) * (0.8 + rnd() * 0.4));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, i === 0 ? M.rock : M.rockTop);
    m.position.set((rnd() - 0.5) * 0.45, 0.05 + rnd() * 0.15, (rnd() - 0.5) * 0.45);
    m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(m);
  }
  g.add(foamRing(0.5));
  return g;
}

export function makeLighthouse(c) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.35, 9), M.stone);
  base.position.y = 0.05;
  g.add(base);
  const h = 1.9;
  const stripes = 4;
  for (let i = 0; i < stripes; i++) {
    const r0 = 0.36 - (i / stripes) * 0.12, r1 = 0.36 - ((i + 1) / stripes) * 0.12;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h / stripes, 18), i % 2 ? M.red : M.white);
    seg.position.y = 0.22 + (i + 0.5) * (h / stripes);
    g.add(seg);
  }
  const top = 0.22 + h;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 18), M.dark);
  gallery.position.y = top;
  g.add(gallery);
  const col = colorOf(c);
  const lampMat = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2) });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12), lampMat);
  lamp.position.y = top + 0.18;
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.32, 12), M.red);
  cap.position.y = top + 0.49;
  g.add(cap);
  const halo = glowSprite(col, 1.5);
  halo.material.opacity = 0.7;
  halo.position.y = top + 0.18;
  g.add(halo);
  g.add(foamRing(0.72));
  g.userData.beamY = 0.42;
  return g;
}

export function makeShip(c) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0.1);
  shape.quadraticCurveTo(-0.45, -0.12, -0.2, -0.16);
  shape.lineTo(0.3, -0.16);
  shape.quadraticCurveTo(0.52, -0.08, 0.62, 0.14);
  shape.lineTo(-0.5, 0.14);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), M.wood);
  hull.geometry.translate(0, 0, -0.18);
  hull.position.y = 0.1;
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.32), M.woodDark);
  deck.position.y = 0.25;
  g.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.15, 6), M.woodDark);
  mast.position.set(0.02, 0.8, 0);
  g.add(mast);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.quadraticCurveTo(0.22, 0.45, 0.04, 0.95);
  sailShape.lineTo(-0.5, 0.05);
  sailShape.lineTo(0, 0);
  const col = colorOf(c);
  const sailMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.25), emissive: col, emissiveIntensity: 0.12, side: THREE.DoubleSide, roughness: 0.8 });
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape, 8), sailMat);
  sail.position.set(0.04, 0.3, 0);
  g.add(sail);
  // pennant with the wanted colour so it is readable from any angle
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.12), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
  flag.position.set(0.15, 1.33, 0);
  g.add(flag);
  // lantern at the bow shows what light the boat is getting
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), lanternMat);
  lantern.position.set(0.55, 0.42, 0);
  g.add(lantern);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4), M.woodDark);
  post.position.set(0.55, 0.32, 0);
  g.add(post);
  const halo = glowSprite(col, 0.01);
  halo.position.copy(lantern.position);
  g.add(halo);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);
  g.add(foamRing(0.55));
  g.userData = { sailMat, lanternMat, halo, ring, flag, col, want: c };
  return g;
}

export function setShipLight(ship, received, good) {
  const u = ship.userData;
  if (!received) {
    u.lanternMat.color.set(0x222222);
    u.halo.scale.setScalar(0.01);
  } else {
    const c = colorOf(received);
    u.lanternMat.color.copy(c).multiplyScalar(2.5);
    u.halo.material.color.copy(c);
    u.halo.scale.setScalar(good ? 0.9 : 0.6);
  }
  u.sailMat.emissiveIntensity = good ? 0.9 : 0.12;
  u.ring.material.opacity = good ? 0.0 : 0.35;
  u.good = good;
}

export function makeFilter(c) {
  const g = new THREE.Group();
  const col = colorOf(c);
  const float = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.2, 14), M.dark);
  float.position.y = 0.06;
  g.add(float);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 6, 20), M.gold);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.1;
  g.add(band);
  for (let i = 0; i < 4; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 4), M.gold);
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    post.position.set(Math.cos(a) * 0.17, 0.36, Math.sin(a) * 0.17);
    g.add(post);
  }
  const glass = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.2, flatShading: true }));
  glass.position.y = 0.42;
  glass.scale.y = 1.3;
  g.add(glass);
  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.15, 4), M.gold);
  lid.position.y = 0.66;
  lid.rotation.y = Math.PI / 4;
  g.add(lid);
  const halo = glowSprite(col, 1.2);
  halo.position.y = 0.42;
  halo.material.opacity = 0.6;
  g.add(halo);
  g.add(foamRing(0.4));
  g.userData.spin = glass;
  return g;
}

function mirrorPanel(mat = M.mirror) {
  const g = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.5, 0.05), mat);
  panel.position.y = 0.45;
  g.add(panel);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.08), M.gold);
  frameTop.position.y = 0.72;
  g.add(frameTop);
  return g;
}

// o=0 is '/', o=1 is '\' (grid y grows toward +z)
export const mirrorAngle = (o) => (o === 0 ? Math.PI / 4 : -Math.PI / 4);

export function makeMirror(o) {
  const g = new THREE.Group();
  const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.12, 8), M.wood);
  raft.position.y = 0.05;
  g.add(raft);
  const panel = mirrorPanel();
  panel.rotation.y = mirrorAngle(o);
  g.add(panel);
  g.add(foamRing(0.48));
  g.userData.panel = panel;
  return g;
}

export function makeRotor(o, fixed) {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.26, 10), M.stone);
  ped.position.y = 0.06;
  g.add(ped);
  if (!fixed) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 28), M.gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    g.add(ring);
    // arrows hint that it turns
    for (let i = 0; i < 2; i++) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), M.gold);
      a.position.set(i ? 0.46 : -0.46, 0.22, 0);
      a.rotation.x = Math.PI / 2;
      a.rotation.z = i ? 0 : Math.PI;
      g.add(a);
    }
  }
  const panel = mirrorPanel(fixed ? new THREE.MeshStandardMaterial({ color: 0x9aa4bb, metalness: 0.8, roughness: 0.35, emissive: 0x262c3c }) : M.mirror);
  panel.position.y = 0.05;
  panel.rotation.y = mirrorAngle(o);
  g.add(panel);
  g.add(foamRing(0.55));
  g.userData.panel = panel;
  return g;
}

export function makePrism() {
  const g = new THREE.Group();
  const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.43, 0.12, 6), M.wood);
  raft.position.y = 0.05;
  g.add(raft);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: 0xcfe9ff, emissive: 0x6fa8ff, emissiveIntensity: 0.7, transparent: true, opacity: 0.8, roughness: 0.1, metalness: 0.2, flatShading: true }));
  crystal.position.y = 0.55;
  crystal.scale.set(0.8, 1.25, 0.8);
  g.add(crystal);
  const halo = glowSprite(new THREE.Color(0x9fd0ff), 1.3);
  halo.position.y = 0.55;
  g.add(halo);
  g.add(foamRing(0.45));
  g.userData.spin = crystal;
  return g;
}

const POOL_COLS = [0x3df0e6, 0xff6ad5, 0xffd36b];
export function makePool(p) {
  const g = new THREE.Group();
  const col = new THREE.Color(POOL_COLS[p % POOL_COLS.length]);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCol: { value: col } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
    fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
        float s = sin(a * 3.0 + r * 9.0 - uTime * 3.0) * 0.5 + 0.5;
        float m = smoothstep(1.0, 0.75, r) * (0.25 + 0.75 * s) * (0.35 + r * 0.8);
        float core = smoothstep(0.25, 0.0, r);
        gl_FragColor = vec4(uCol * (m * 0.9 + core * 0.4), 1.0); }`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.58, 40), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.05;
  g.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.03, 6, 32), new THREE.MeshBasicMaterial({ color: col }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  g.userData.poolMat = mat;
  return g;
}

// A glowing beam segment: a bright core inside a soft shell.
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
beamGeo.rotateZ(Math.PI / 2); // along x
export function makeBeam(color, len) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar(2.2), toneMapped: false }));
  core.scale.set(len, 0.035, 0.035);
  g.add(core);
  const shell = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.9), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  shell.scale.set(len, 0.12, 0.12);
  g.add(shell);
  return g;
}

// Sky lanterns that drift up over the harbour.
export function makeSkyLanterns(count) {
  const tex = radialTexture([[0, 'rgba(255,240,200,1)'], [0.18, 'rgba(255,170,80,0.95)'], [0.45, 'rgba(255,110,40,0.35)'], [1, 'rgba(255,90,30,0)']]);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 120 + 30;
    pos[i * 3 + 1] = Math.random() * 40;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 120 - 20;
    seed[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uTex: { value: tex }, uBoost: { value: 0 } },
    vertexShader: `attribute float seed; uniform float uTime; uniform float uBoost; varying float vA;
      void main(){ vec3 p = position; float t = uTime * (0.25 + seed * 0.35) + seed * 50.0;
        p.y = mod(p.y + t, 46.0) - 2.0; p.x += sin(t * 0.3 + seed * 9.0) * 2.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = smoothstep(-2.0, 3.0, p.y) * (1.0 - smoothstep(34.0, 44.0, p.y)) * (0.35 + uBoost * 0.65);
        gl_PointSize = (90.0 + seed * 60.0) / -mv.z; }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; void main(){ vec4 c = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(c.rgb * vA, c.a * vA); }`,
  });
  return new THREE.Points(geo, mat);
}
