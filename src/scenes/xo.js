// XO Archviz: the still life from the studio's short films. Two vases side by side on the side
// table (the curved one lavender, the other white marble), the small chrome jack floating in front
// of them, toward the camera. Archviz light: a warm low sun through a window
// (the spot projects the window's panes), a cool sky fill, a dark micro-concrete floor.
// Shown in the small model window beside the film (the film itself is a page element, site.js).
import {
  Group, Scene, Color, Fog, Vector3, Box3, Mesh, PlaneGeometry, CircleGeometry, SphereGeometry, MeshBasicMaterial,
  MeshStandardMaterial, MeshPhysicalMaterial, SpotLight, HemisphereLight, PMREMGenerator, CanvasTexture,
  ACESFilmicToneMapping, PCFShadowMap, BackSide, SRGBColorSpace, RepeatWrapping
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fadeFloor, ring } from '../diorama.js';

export function xo(ctx) {
  const { renderer, config, small, reduceMotion } = ctx;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = config.exposure || 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const bg = new Color(config.background || '#0b0a09');
  const scene = new Scene();
  const disc = config.disc || 1.0;                 // diorama: the radius of its floor, in metres
  if (!ctx.diorama) { scene.background = bg; scene.fog = new Fog(bg, 4, 10); }

  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room(), 0.03).texture;
  scene.environmentIntensity = 0.8;

  // Sun through a window: warm, low from the front-left, the panes projected by the spot's map.
  const sun = new SpotLight(0xffe2b8, 90, 0, 0.36, 0.25, 2);
  sun.position.set(-2.4, 2.6, 1.9);
  sun.target.position.set(0.05, 0.42, -0.05);
  sun.map = windowPanes();
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 8;
  sun.shadow.radius = 2; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.01;
  scene.add(sun, sun.target);
  // Sky fill from the window side and a cool rim from behind.
  const rim = new SpotLight(0xbfd2ff, 14, 0, 0.6, 1, 2);
  rim.position.set(1.6, 1.8, -2.2);
  rim.target.position.set(0, 0.45, 0);
  scene.add(rim, rim.target);
  scene.add(new HemisphereLight(0x8fa3bf, 0x1a1512, 0.35));

  const floor = new Mesh(new CircleGeometry(20, 64), new MeshStandardMaterial({ color: 0x3a3632, roughness: 0.82, metalness: 0, envMapIntensity: 0.25 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  if (ctx.diorama) { fadeFloor(floor.material, disc * 0.45, disc * 0.96); floor.renderOrder = -1; scene.add(ring(disc)); }

  const subject = new Group();                       // the still life, turned gently by the scroll
  scene.add(subject);
  let jack = null, jackY = 0;

  let progressCb = null;
  const load = () => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(config.model, gltf => {
      const root = gltf.scene;
      const piece = name => {
        const n = root.getObjectByName(name);
        n.updateMatrixWorld(true);
        const g = new Group();
        g.add(n);
        // stand each piece on its own base, centred
        const box = new Box3().setFromObject(n, true), c = box.getCenter(new Vector3());
        n.position.x -= c.x; n.position.z -= c.z; n.position.y -= box.min.y;
        g.userData.size = box.getSize(new Vector3());
        g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return g;
      };
      const table = piece('table'), vase3 = piece('vase3'), vase5 = piece('vase5');
      jack = piece('jack');
      const top = table.userData.size.y;
      const L = config.layout || {};
      // Materials. The Unreal file brings the table's wood; the vases' and the jack's came without textures.
      table.traverse(o => { if (o.isMesh) { o.material.roughness = 0.42; o.material.envMapIntensity = 0.6; } });
      const ceramic = new MeshPhysicalMaterial({ color: new Color(L.lavender || '#b9a7d8'), roughness: 0.7, sheen: 0.5, sheenColor: new Color('#e6dcff') });
      const marble = new MeshPhysicalMaterial({ color: 0xffffff, map: marbleTexture(renderer), roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.15 });
      const chrome = new MeshStandardMaterial({ color: 0xf2f2f2, metalness: 1, roughness: 0.07, envMapIntensity: 1.3 });
      vase3.traverse(o => { if (o.isMesh) o.material = ceramic; });
      vase5.traverse(o => { if (o.isMesh) o.material = marble; });
      jack.traverse(o => { if (o.isMesh) o.material = chrome; });
      // Layout from the films: the vases side by side on the table, the jack floating in front.
      vase3.position.set(...(L.vase3 || [-0.085, 0, -0.01])); vase3.position.y += top;
      vase5.position.set(...(L.vase5 || [0.088, 0, 0.012])); vase5.position.y += top;
      vase3.rotation.y = 0.4; vase5.rotation.y = -0.3;
      jack.scale.setScalar(L.jackScale ?? 0.45);     // the jack is small in the films
      jack.position.set(...(L.jack || [0.1, 0.11, 0.2])); jack.position.y += top;
      jackY = jack.position.y;
      jack.rotation.set(0.5, 0.3, 0.25);
      subject.add(table, vase3, vase5, jack);
      subject.add(contactShadow(table.userData.size));
      resolve();
    }, e => { if (progressCb && e.total) progressCb(e.loaded / e.total); }, reject);
  });

  const api = {
    scene, animated: !reduceMotion, load, onProgress: cb => { progressCb = cb; }, turn: 0,
    resize() {},
    render(camera, clock) {
      subject.rotation.y = api.turn;
      if (jack) {                                     // floats: a slow bob and a slower turn
        jack.position.y = jackY + Math.sin(clock * 0.9) * 0.012;
        jack.rotation.y = 0.3 + clock * 0.18;
        jack.rotation.x = 0.5 + Math.sin(clock * 0.6) * 0.08;
      }
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  };
  return api;
}

// Window panes for the sun's projection: 2 × 3 panes, soft-edged mullions.
function windowPanes() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.filter = 'blur(3px)';
  g.fillStyle = '#fff';
  const m = 26, bar = 9, cols = 2, rows = 3;
  const pw = (256 - 2 * m - (cols - 1) * bar) / cols, ph = (256 - 2 * m - (rows - 1) * bar) / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) g.fillRect(m + k * (pw + bar), m + r * (ph + bar), pw, ph);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// A room for reflections: dark walls, a bright window to the left, a warm floor bounce.
function room() {
  const env = new Scene();
  env.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: 0x0b0a09, side: BackSide })));
  const panel = (w, h, x, y, z, r, g, b) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(r, g, b) }));
    m.position.set(x, y, z); m.lookAt(0, 0.5, 0);
    env.add(m);
  };
  panel(5, 6, -7, 3.5, 4, 4.0, 3.5, 2.8);       // the window
  panel(4, 1.5, 6, 6, -4, 0.7, 0.8, 1.0);       // cool skylight behind right
  panel(14, 3, 0, -2.5, 0, 0.18, 0.14, 0.1);    // floor bounce
  return env;
}

// White marble with grey veins, for the vase that used Unreal's marble texture.
function marbleTexture(renderer) {
  const N = 512, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const waves = Array.from({ length: 6 }, () => [1 + Math.floor(rnd() * 4), Math.floor(rnd() * 3), rnd() * 6.28, 0.5 + rnd()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    let w = 0;
    for (const [fx, fy, ph, a] of waves) w += a * Math.sin(2 * Math.PI * (fx * u + fy * v) + ph);
    const vein = Math.abs(Math.sin(2 * Math.PI * (u * 3 + v * 1.5) + w * 1.6));
    const t = Math.pow(1 - vein, 8) * 0.75 + Math.pow(1 - vein, 3) * 0.1;
    const base = 236 - t * 150, i = (y * N + x) * 4;
    img.data[i] = base; img.data[i + 1] = base - 2; img.data[i + 2] = base - 5; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

function contactShadow(size) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.7)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(size.x * 1.6, size.z * 1.6), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}
