import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { W, H, idx } from './core/sim.js';

export const VS = 0.45; // vertical scale: metres to world units
export const MARGIN = 7; // extra cells of landscape around the play grid
const RES = 4; // terrain vertices per cell

// Weather presets: dry afternoon, wet overcast, storm.
const LOOKS = {
  dry: { skyTop: 0x3a6ea8, skyHor: 0xf2c28a, sun: 0xffd9a0, sunI: 2.4, amb: 0.9, fog: 0xc9b392, fogD: 0.008, sunDir: [0.6, 0.55, 0.4] },
  wet: { skyTop: 0x4b5b70, skyHor: 0xa9b3b8, sun: 0xd8e2ee, sunI: 1.3, amb: 1.0, fog: 0x9aa6ad, fogD: 0.013, sunDir: [-0.3, 0.8, 0.4] },
  storm: { skyTop: 0x1a2028, skyHor: 0x46525a, sun: 0x9fb0c8, sunI: 0.45, amb: 0.55, fog: 0x39434b, fogD: 0.034, sunDir: [-0.2, 0.9, 0.3] },
};

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd9b98f, 0.014);
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 500);

  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x5a4a30, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 80;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const sky = makeSky();
  scene.add(sky.mesh);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.35, 0.6, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const look = { cur: blendable(LOOKS.dry), target: 'dry', storm: 0 };

  function setLook(name) { look.target = name; }
  function updateLook(dt) {
    const t = LOOKS[look.target];
    const k = Math.min(1, dt * 1.2);
    const c = look.cur;
    c.skyTop.lerp(new THREE.Color(t.skyTop), k);
    c.skyHor.lerp(new THREE.Color(t.skyHor), k);
    c.sun.lerp(new THREE.Color(t.sun), k);
    c.fog.lerp(new THREE.Color(t.fog), k);
    c.sunI += (t.sunI - c.sunI) * k;
    c.amb += (t.amb - c.amb) * k;
    c.fogD += (t.fogD - c.fogD) * k;
    c.sunDir.lerp(new THREE.Vector3(...t.sunDir).normalize(), k);
    sky.uniforms.uTop.value.copy(c.skyTop);
    sky.uniforms.uHor.value.copy(c.skyHor);
    sky.uniforms.uSunDir.value.copy(c.sunDir);
    sky.uniforms.uSunCol.value.copy(c.sun);
    sun.color.copy(c.sun);
    sun.intensity = c.sunI;
    sun.position.copy(c.sunDir).multiplyScalar(40);
    hemi.intensity = c.amb;
    scene.fog.color.copy(c.fog);
    scene.fog.density = c.fogD;
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  return { renderer, scene, camera, composer, sun, sky, setLook, updateLook, look };
}

function blendable(l) {
  return {
    skyTop: new THREE.Color(l.skyTop), skyHor: new THREE.Color(l.skyHor), sun: new THREE.Color(l.sun), fog: new THREE.Color(l.fog),
    sunI: l.sunI, amb: l.amb, fogD: l.fogD, sunDir: new THREE.Vector3(...l.sunDir).normalize(),
  };
}

function makeSky() {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uTime: { value: 0 },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uTime; varying vec3 vD;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
      void main(){
        float h = max(vD.y, 0.0);
        vec3 c = mix(uHor, uTop, pow(smoothstep(0.0, 0.6, h), 0.8));
        float s = max(dot(vD, normalize(uSunDir)), 0.0);
        c += uSunCol * (pow(s, 400.0) * 3.0 + pow(s, 8.0) * 0.25);
        // soft clouds
        vec2 q = vD.xz / (vD.y + 0.15) * 1.4 + vec2(uTime * 0.01, 0.0);
        float n = noise(q) * 0.6 + noise(q * 2.3) * 0.3 + noise(q * 5.1) * 0.1;
        float cl = smoothstep(0.5, 0.85, n) * smoothstep(0.02, 0.2, vD.y);
        c = mix(c, mix(uHor, vec3(1.0), 0.55) * (0.75 + 0.35 * s), cl * 0.6);
        if (vD.y < 0.0) c = uHor * 0.9;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return { mesh, uniforms };
}

// ---------- terrain ----------
// Elevation at any world point, sampled from the grid with smooth falloff outside it.
export function makeTerrain(scene) {
  const cw = W + MARGIN * 2, ch = H + MARGIN * 2;
  const geo = new THREE.PlaneGeometry(cw, ch, cw * RES, ch * RES);
  geo.rotateX(-Math.PI / 2);
  const colors = new Float32Array(geo.attributes.position.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp;
      float th(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float tn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(th(i), th(i+vec2(1,0)), u.x), mix(th(i+vec2(0,1)), th(i+vec2(1,1)), u.x), u.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gr = tn(vWp.xz * 3.0) * 0.6 + tn(vWp.xz * 11.0) * 0.4;
        diffuseColor.rgb *= 0.82 + gr * 0.32;`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);
  return { mesh, geo, cw, ch };
}

// a coarser ring of land and sea floor out to the horizon, under the detailed terrain
export function makeFarLand(scene, mat) {
  const cw = W + MARGIN * 2 + 140, ch = H + MARGIN * 2 + 140;
  const geo = new THREE.PlaneGeometry(cw, ch, cw, ch);
  geo.rotateX(-Math.PI / 2);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, geo };
}

export const cellWorld = (x, z) => new THREE.Vector3(x - (W - 1) / 2, 0, z - (H - 1) / 2);

// sample a field defined on cell centres; outside the grid, extend it naturally
export function sampleField(field, wx, wz, outside) {
  const gx = wx + (W - 1) / 2, gz = wz + (H - 1) / 2;
  const x0 = Math.floor(gx), z0 = Math.floor(gz);
  const fx = gx - x0, fz = gz - z0;
  const get = (x, z) => {
    if (x >= 0 && z >= 0 && x < W && z < H) return field[idx(x, z)];
    return outside(x, z, field);
  };
  const a = get(x0, z0), b = get(x0 + 1, z0), c = get(x0, z0 + 1), d = get(x0 + 1, z0 + 1);
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(fx), v = s(fz);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

export function outsideElevation(x, z, field) {
  const cx = Math.max(0, Math.min(W - 1, x)), cz = Math.max(0, Math.min(H - 1, z));
  let e = field[idx(cx, cz)];
  if (z < 0 && e >= 0) e = Math.max(e, 1.6) + 1.6 * (1 - Math.exp(z / 6)) + Math.sin(x * 0.7) * 0.15 * Math.min(1, -z / 3); // low hills behind the village
  if (z >= H) e -= Math.min(4, (z - H + 1) * 0.35); // the shelf falls away to sea
  if (x < 0 || x >= W) e += Math.sin(z * 0.8 + x) * 0.08;
  return e;
}

// ---------- water ----------
export function makeWater(scene) {
  const cw = W + MARGIN * 2 + 60, ch = H + MARGIN * 2 + 60;
  const geo = new THREE.PlaneGeometry(cw, ch, 160, 160);
  geo.rotateX(-Math.PI / 2);
  // per-cell water level and ground height as textures
  const levelData = new Float32Array(W * H * 4);
  const levelTex = new THREE.DataTexture(levelData, W, H, THREE.RGBAFormat, THREE.FloatType);
  levelTex.magFilter = THREE.NearestFilter; levelTex.minFilter = THREE.NearestFilter;
  levelTex.needsUpdate = true;
  const uniforms = {
    uTime: { value: 0 }, uSea: { value: 0 }, uLevel: { value: levelTex }, uGrid: { value: new THREE.Vector2(W, H) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.55, 0.4).normalize() }, uSunCol: { value: new THREE.Color(0xffd9a0) },
    uSky: { value: new THREE.Color(0x9cb8d0) }, uFog: { value: new THREE.Color(0xd9b98f) }, uFogD: { value: 0.014 },
    uStorm: { value: 0 }, uVS: { value: VS },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, uniforms, fog: false,
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uSea; uniform sampler2D uLevel; uniform vec2 uGrid; uniform float uStorm; uniform float uVS;
      varying vec3 vPos; varying float vDepth; varying float vSurge;
      void main(){
        vec3 p = position;
        vec2 uv = (p.xz + (uGrid - 1.0) * 0.5 + 0.5) / uGrid;
        // manual bilinear filtering of a nearest-sampled float texture
        vec2 g = clamp(p.xz + (uGrid - 1.0) * 0.5, vec2(0.0), uGrid - 1.0);
        vec2 g0 = floor(g); vec2 f = g - g0; vec2 g1 = min(g0 + 1.0, uGrid - 1.0);
        vec4 a = texture2D(uLevel, (vec2(g0.x, g0.y) + 0.5) / uGrid);
        vec4 b = texture2D(uLevel, (vec2(g1.x, g0.y) + 0.5) / uGrid);
        vec4 c = texture2D(uLevel, (vec2(g0.x, g1.y) + 0.5) / uGrid);
        vec4 d = texture2D(uLevel, (vec2(g1.x, g1.y) + 0.5) / uGrid);
        vec4 lv = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float surge = inside * lv.r;
        vec2 half_ = (uGrid - 1.0) * 0.5;
        float ground = lv.g - max(0.0, p.z - half_.y) * 0.35 - max(0.0, abs(p.x) - half_.x) * 0.05;
        float amp = 0.03 + uStorm * 0.12;
        float w = sin(p.x * 0.9 + uTime * 1.3) * amp + sin(p.z * 1.4 - uTime * 1.7 + p.x * 0.3) * amp * 0.8;
        p.y = (uSea + surge) * uVS + w;
        vDepth = (uSea + surge - ground);
        vSurge = surge;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uFog; uniform float uFogD; uniform float uStorm;
      varying vec3 vPos; varying float vDepth; varying float vSurge;
      void main(){
        vec3 V = normalize(cameraPosition - vPos);
        vec2 q = vPos.xz;
        float n1 = sin(q.x * 3.1 + uTime * 1.7) + sin(q.y * 4.3 - uTime * 1.2 + q.x * 1.3) * 0.7 + sin((q.x + q.y) * 7.0 + uTime * 2.6) * 0.35;
        float n2 = cos(q.y * 2.9 + uTime * 1.3) + sin(q.x * 5.1 - q.y * 2.0 - uTime * 1.9) * 0.6 + cos((q.x - q.y) * 8.0 - uTime * 2.2) * 0.3;
        vec3 N = normalize(vec3(n1 * 0.07, 1.0, n2 * 0.07));
        float fres = 0.08 + 0.92 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
        // Mekong water: silty brown in the shallows, green-grey further out
        vec3 silt = vec3(0.13, 0.095, 0.045);
        vec3 deep = vec3(0.022, 0.06, 0.065);
        vec3 col = mix(silt, deep, smoothstep(0.1, 2.2, vDepth));
        col = mix(col, uSky, clamp(fres * 0.6, 0.0, 0.6));
        vec3 R = reflect(-V, N);
        col += uSunCol * pow(max(dot(R, normalize(uSunDir)), 0.0), 160.0) * 1.4;
        col += uSunCol * pow(max(dot(R, normalize(uSunDir)), 0.0), 12.0) * 0.08;
        // foam along the shore and on surge fronts
        float foam = smoothstep(0.18, 0.0, vDepth) * (0.6 + 0.4 * sin(uTime * 2.0 + q.x * 4.0 + q.y * 3.0));
        foam += smoothstep(0.2, 1.2, vSurge) * 0.25 * pow(0.5 + 0.5 * sin(q.y * 3.2 + uTime * 5.0 + sin(q.x * 1.3 + uTime * 0.7) * 1.4 + sin(q.x * 3.7) * 0.5), 3.0) * (1.5 + 0.5 * n2);
        col = mix(col, vec3(0.75, 0.72, 0.66), clamp(foam, 0.0, 1.0) * 0.5);
        col *= 1.0 - uStorm * 0.35;
        float a = smoothstep(-0.02, 0.12, vDepth) * mix(0.82, 0.95, smoothstep(0.0, 1.5, vDepth));
        float dist = length(cameraPosition - vPos);
        col = mix(col, uFog, 1.0 - exp(-dist * uFogD * dist * uFogD * 0.6));
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  scene.add(mesh);
  return { mesh, uniforms, levelData, levelTex };
}
