// Small pictures of the real 3D models, so the toolbar and the guide look exactly like the map.
import * as THREE from 'three';
import * as M from './models.js';

export function makeThumbs(size = 128) {
  const rnd = () => 0.35;
  const trees = M.mangroveGeometries();
  const tufts = M.makeRiceTufts(rnd);
  const models = {
    house: () => M.makeHouse(rnd),
    'house-hit': () => M.makeHouse(rnd, 1),
    seedling: () => M.makeTrees(trees, 0),
    young: () => { const g = M.makeTrees(trees, 1); g.scale.setScalar(0.6); return g; },
    forest: () => M.makeTrees(trees, 3),
    oyster: () => M.makeOyster(rnd, 0.15),
    rice: () => M.makeRice(tufts, 'dry'),
    'rice-salt': () => M.makeRice(tufts, 'salt'),
    mixed: () => M.makeMixed(true),
    pond: () => M.makePond(0),
    'pond-sick': () => M.makePond(2),
    dike: () => M.makeDike(0.72),
    sluice: () => M.makeSluice(0.5),
    hall: () => M.makeHall(),
  };
  const out = {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch (e) { return out; } // no pictures: the line icons are used instead
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 2.2));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.8);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  const dir = new THREE.Vector3(0.55, 0.75, 1).normalize();
  const sphere = new THREE.Sphere(), bounds = new THREE.Box3();
  for (const [id, make] of Object.entries(models)) {
    const o = make();
    scene.add(o);
    bounds.setFromObject(o).getBoundingSphere(sphere);
    const r = sphere.radius * 0.86;
    cam.left = cam.bottom = -r; cam.right = cam.top = r;
    cam.position.copy(sphere.center).addScaledVector(dir, 6);
    cam.lookAt(sphere.center);
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    out[id] = renderer.domElement.toDataURL();
    scene.remove(o);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
