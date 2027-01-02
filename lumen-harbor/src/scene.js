import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export const TILE = 1.25;
export const MAX_BEAMS = 48;

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a1330, 0.018);
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);

  // lights: cool moonlight and a warm glow from the town
  scene.add(new THREE.HemisphereLight(0x6a84c8, 0x1a1830, 1.5));
  const lamp = new THREE.PointLight(0xffd2a0, 30, 30, 1.6);
  lamp.position.set(0, 7, 3);
  scene.add(lamp);
  const moon = new THREE.DirectionalLight(0xb8cdff, 1.6);
  moon.position.set(-30, 40, -60);
  scene.add(moon);
  const warm = new THREE.DirectionalLight(0xffb070, 0.55);
  warm.position.set(40, 10, 30);
  scene.add(warm);

  const uniforms = {
    uTime: { value: 0 },
    uBoard: { value: new THREE.Vector4(0, 0, 1, 1) }, // minX, minZ, maxX, maxZ
    uHover: { value: new THREE.Vector3(0, 0, 0) }, // x, z, strength
    uBeamCount: { value: 0 },
    uBeamA: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector4()) },
    uBeamC: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector3()) },
    uMoonDir: { value: new THREE.Vector3(-30, 40, -60).normalize() },
    uFogColor: { value: new THREE.Color(0x0a1330) },
    uGrid: { value: 1 },
  };

  const sky = makeSky();
  scene.add(sky);
  const ocean = makeOcean(uniforms);
  scene.add(ocean);
  const backdrop = makeBackdrop();
  scene.add(backdrop.group);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.75, 0.5, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, composer, uniforms, ocean, backdrop, resize };
}

export function waveHeight(x, z, t) {
  // same as the ocean shader, damped near the board centre so pieces stay readable
  const r = Math.sqrt(x * x + z * z);
  const damp = 0.25 + 0.75 * Math.min(1, r / 14);
  return damp * (
    Math.sin(x * 0.55 + t * 1.1) * 0.09 +
    Math.sin(z * 0.7 - t * 0.9 + x * 0.2) * 0.07 +
    Math.sin((x + z) * 1.3 + t * 1.7) * 0.025
  );
}

function makeOcean(uniforms) {
  const geo = new THREE.PlaneGeometry(320, 320, 220, 220);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vPos;
      varying vec3 vN;
      float h(vec2 p) {
        float r = length(p);
        float damp = 0.25 + 0.75 * min(1.0, r / 14.0);
        return damp * (sin(p.x * 0.55 + uTime * 1.1) * 0.09 + sin(p.y * 0.7 - uTime * 0.9 + p.x * 0.2) * 0.07
          + sin((p.x + p.y) * 1.3 + uTime * 1.7) * 0.025);
      }
      void main() {
        vec3 p = position;
        p.y = h(p.xz);
        float e = 0.08;
        float hx = h(p.xz + vec2(e, 0.0)) - h(p.xz - vec2(e, 0.0));
        float hz = h(p.xz + vec2(0.0, e)) - h(p.xz - vec2(0.0, e));
        vN = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec4 uBoard;
      uniform vec3 uHover;
      uniform int uBeamCount;
      uniform vec4 uBeamA[${MAX_BEAMS}];
      uniform vec3 uBeamC[${MAX_BEAMS}];
      uniform vec3 uMoonDir;
      uniform vec3 uFogColor;
      uniform float uGrid;
      varying vec3 vPos;
      varying vec3 vN;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float segDist(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a, ba = b - a;
        float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
        return length(pa - ba * t);
      }
      void main() {
        vec3 V = normalize(cameraPosition - vPos);
        // small ripples
        vec2 q = vPos.xz;
        float n1 = 0.5 * (sin(q.x * 2.1 + q.y * 0.7 + uTime * 1.3) * sin(q.y * 1.7 - uTime * 0.9)) + 0.25 * sin(q.x * 4.3 - q.y * 3.1 + uTime * 2.1);
        float n2 = 0.5 * (sin(q.y * 2.6 - q.x * 0.9 - uTime * 1.1) * sin(q.x * 1.3 + uTime * 0.7)) + 0.25 * sin(q.y * 5.1 + q.x * 2.2 - uTime * 1.7);
        vec3 N = normalize(vN + vec3(n1 * 0.12, 0.0, n2 * 0.12));
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 deep = vec3(0.004, 0.011, 0.032);
        vec3 skyc = vec3(0.05, 0.08, 0.17);
        vec3 col = mix(deep, skyc, fres * 0.85);
        // moon glitter
        vec3 R = reflect(-V, N);
        float spec = pow(max(dot(R, uMoonDir), 0.0), 400.0);
        col += vec3(0.75, 0.82, 1.0) * spec * 1.1;
        col += vec3(0.35, 0.45, 0.8) * pow(max(dot(R, uMoonDir), 0.0), 40.0) * 0.05;
        // warm town reflections toward +x
        col += vec3(1.0, 0.55, 0.2) * pow(max(dot(R, normalize(vec3(1.0, 0.05, 0.25))), 0.0), 60.0) * 0.5;

        // board grid
        vec2 p = vPos.xz;
        float inside = step(uBoard.x, p.x) * step(p.x, uBoard.z) * step(uBoard.y, p.y) * step(p.y, uBoard.w);
        vec2 g = (p - uBoard.xy) / ${TILE.toFixed(3)};
        vec2 gf = abs(fract(g) - 0.5);
        float line = smoothstep(0.47, 0.5, max(gf.x, gf.y));
        float edge = 1.0 - smoothstep(0.0, 0.05, min(min(p.x - uBoard.x, uBoard.z - p.x), min(p.y - uBoard.y, uBoard.w - p.y)));
        col += vec3(0.35, 0.45, 0.75) * line * inside * 0.07 * uGrid;
        col += vec3(1.0, 0.8, 0.5) * edge * inside * 0.18 * uGrid;
        col += vec3(0.006, 0.012, 0.026) * inside * uGrid;
        // hover cell
        vec2 hd = abs(p - uHover.xy) / ${TILE.toFixed(3)};
        float hv = (1.0 - smoothstep(0.42, 0.5, max(hd.x, hd.y))) * uHover.z;
        float hl = smoothstep(0.38, 0.47, max(hd.x, hd.y)) * hv;
        col += vec3(1.0, 0.85, 0.55) * (hv * 0.05 + hl * 0.35);

        // light from the beams on the water
        vec3 glow = vec3(0.0);
        for (int i = 0; i < ${MAX_BEAMS}; i++) {
          if (i >= uBeamCount) break;
          float d = segDist(p, uBeamA[i].xy, uBeamA[i].zw);
          float flick = 0.9 + 0.1 * sin(p.x * 3.0 + p.y * 2.0 + uTime * 3.0);
          glow += uBeamC[i] * (exp(-d * d * 6.0) * 0.55 + exp(-d * 1.6) * 0.10) * flick;
        }
        col += glow * (0.6 + 0.6 * fres + max(n1, 0.0) * 1.4);

        // distance fog
        float dist = length(cameraPosition - vPos);
        float f = 1.0 - exp(-pow(dist * 0.016, 1.6));
        col = mix(col, uFogColor, clamp(f, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'ocean';
  return m;
}

function makeSky() {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(200, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {},
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
    fragmentShader: `varying vec3 vD;
      void main(){
        float h = vD.y;
        vec3 top = vec3(0.01, 0.02, 0.07);
        vec3 mid = vec3(0.05, 0.08, 0.2);
        vec3 hor = vec3(0.16, 0.13, 0.26);
        vec3 c = mix(hor, mid, smoothstep(-0.02, 0.18, h));
        c = mix(c, top, smoothstep(0.18, 0.75, h));
        // warm haze toward the town
        c += vec3(0.35, 0.16, 0.05) * pow(max(dot(normalize(vD), normalize(vec3(1.0, 0.0, 0.3))), 0.0), 6.0) * (1.0 - smoothstep(0.0, 0.3, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  group.add(new THREE.Mesh(geo, mat));

  // stars
  const n = 1800;
  const pos = new Float32Array(n * 3);
  const sizes = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = Math.random() * 0.95 + 0.05;
    const th = u * Math.PI * 2, ph = Math.acos(1 - v);
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * 180;
    pos[i * 3 + 1] = Math.cos(ph) * 180;
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 180;
    sizes[i] = Math.random() ** 3 * 2.2 + 0.4;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const sm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float size; uniform float uTime; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        vA = 0.55 + 0.45 * sin(uTime * (0.6 + size) + position.x);
        gl_PointSize = size * 2.0; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(0.9,0.93,1.0) * a, a); }`,
  });
  const stars = new THREE.Points(sg, sm);
  group.add(stars);
  group.userData.stars = sm;

  // moon
  const moonTex = radialTexture([[0, 'rgba(255,250,235,1)'], [0.32, 'rgba(255,245,225,1)'], [0.36, 'rgba(200,210,255,0.35)'], [1, 'rgba(120,140,255,0)']]);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true, color: 0xffffff }));
  moon.scale.set(34, 34, 1);
  moon.position.copy(new THREE.Vector3(-30, 40, -60).normalize().multiplyScalar(170));
  group.add(moon);
  return group;
}

export function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// distant islands, a harbour town with lit windows, and lantern strings
function makeBackdrop() {
  const group = new THREE.Group();
  const hill = new THREE.MeshStandardMaterial({ color: 0x0c1226, roughness: 1, flatShading: true });
  const rnd = mulberry(7);
  const addIsland = (x, z, s, hgt) => {
    const g = new THREE.ConeGeometry(s, hgt, 7, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > -hgt / 2 + 0.01) { p.setX(i, p.getX(i) * (0.8 + rnd() * 0.4)); p.setZ(i, p.getZ(i) * (0.8 + rnd() * 0.4)); }
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, hill);
    m.position.set(x, hgt / 2 - 0.6, z);
    m.scale.z = 0.6;
    group.add(m);
  };
  for (let i = 0; i < 9; i++) {
    const a = -2.4 + i * 0.32 + rnd() * 0.15;
    addIsland(Math.cos(a) * (70 + rnd() * 30), Math.sin(a) * (70 + rnd() * 30), 10 + rnd() * 16, 5 + rnd() * 10);
  }

  // town on the east shore
  const town = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a1418, roughness: 0.9 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });
  const shore = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 70), new THREE.MeshStandardMaterial({ color: 0x141826, roughness: 1 }));
  shore.position.set(0, 0, 0);
  town.add(shore);
  const winGeo = new THREE.PlaneGeometry(0.35, 0.45);
  for (let i = 0; i < 26; i++) {
    const w = 1.6 + rnd() * 1.6, h = 1.6 + rnd() * 2.4, d = 1.6 + rnd() * 1.4;
    const z = -32 + i * 2.5 + rnd() * 0.6;
    const x = -3 + rnd() * 6;
    const house = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), wallMat);
    house.position.set(x, 0.6 + h / 2, z);
    town.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.1 + rnd(), 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, 0.6 + h + 0.5, z);
    town.add(roof);
    for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
      if (rnd() < 0.3) continue;
      const wm = new THREE.Mesh(winGeo, winMat);
      wm.position.set(x - d / 2 - 0.01, 1.1 + rnd() * (h - 0.8), z - w / 3 + rnd() * (w * 0.66));
      wm.rotation.y = -Math.PI / 2;
      town.add(wm);
    }
  }
  // lantern strings
  const lanternGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const lanternCols = [0xff5a3a, 0xffb347, 0xff7a5a, 0xffd36b];
  for (let s = 0; s < 6; s++) {
    const z0 = -30 + s * 11;
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const m = new THREE.Mesh(lanternGeo, new THREE.MeshBasicMaterial({ color: lanternCols[(k + s) % 4] }));
      m.position.set(-4.2, 4.2 - Math.sin(t * Math.PI) * 1.1, z0 + t * 9);
      town.add(m);
    }
  }
  town.position.set(46, 0, -4);
  town.rotation.y = -0.25;
  group.add(town);
  return { group, town };
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
