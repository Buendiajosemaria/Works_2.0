// Andrea Lounge Chair: a dark terracotta studio after the film's backdrop, one warm key, a cool rim.
// Shown in the small model window beside the film (the film itself is a page element, site.js).
import {
  Group, Scene, Color, Fog, Vector3, Box3, Mesh, PlaneGeometry, CircleGeometry, SphereGeometry, MeshBasicMaterial,
  MeshStandardMaterial, SpotLight, HemisphereLight, PMREMGenerator, CanvasTexture, ACESFilmicToneMapping,
  PCFShadowMap, BackSide
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fadeFloor, ring } from '../diorama.js';

export function chair(ctx) {
  const { renderer, config, small } = ctx;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = config.exposure || 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const bg = new Color(config.background || '#0a0908');
  const scene = new Scene();
  const disc = config.disc || 1.3;                 // diorama: the radius of its floor, in metres
  if (!ctx.diorama) { scene.background = bg; scene.fog = new Fog(bg, 5.5, 13); }

  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(softboxes(), 0.04).texture;
  scene.environmentIntensity = 0.7;

  // Key: warm, high front-left. A spot, so the floor falls away into the dark.
  const key = new SpotLight(0xfff0dc, 70, 0, 0.42, 0.85, 2);
  key.position.set(-2.1, 3.5, 2.3);
  key.target.position.set(0, 0.35, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.camera.near = 1; key.shadow.camera.far = 10;
  key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015;
  scene.add(key, key.target);
  // Rim: cool, behind right, to draw the shell's outline against the dark.
  const rim = new SpotLight(0xc9d6ff, 38, 0, 0.5, 1, 2);
  rim.position.set(2.2, 2.4, -2.6);
  rim.target.position.set(0, 0.45, 0);
  scene.add(rim, rim.target);
  scene.add(new HemisphereLight(0x5a4a44, 0x120908, 0.25));

  // Floor: the film's terracotta, taken down to near black. Pool of light from the key.
  const floor = new Mesh(new CircleGeometry(30, 64), new MeshStandardMaterial({ color: 0x5a2a20, roughness: 0.92, metalness: 0, envMapIntensity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  if (ctx.diorama) { fadeFloor(floor.material, disc * 0.45, disc * 0.96); floor.renderOrder = -1; scene.add(ring(disc)); }

  const subject = new Group();                      // the chair and its contact shadow, turned by the scroll
  scene.add(subject);

  let progressCb = null;
  const load = () => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(config.model, gltf => {
      const model = gltf.scene;
      model.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const m = o.material;
        if (m.name === 'displacement') {            // the textile: the Cycles file used transmission; sheen stands in for it here
          m.color.multiplyScalar(1.2);
          m.sheen = 1; m.sheenColor = new Color(0.55, 0.12, 0.1); m.sheenRoughness = 0.5;
          m.roughness = 0.92;
          if (m.normalScale) m.normalScale.set(0.8, 0.8);
        } else if (/^Legs/.test(m.name)) {          // lacquered steel, red like the upholstery
          m.color.setRGB(0.2, 0.012, 0.01);
          m.roughness = 0.3; m.clearcoat = 1; m.clearcoatRoughness = 0.06; m.envMapIntensity = 1.2;
        }
      });
      model.rotation.y = (config.modelRotationY || 0) * Math.PI / 180;
      model.updateMatrixWorld(true);
      const box = new Box3().setFromObject(model, true);
      const c = box.getCenter(new Vector3());
      model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y;
      subject.add(model);
      const s = box.getSize(new Vector3());
      subject.add(contactShadow(s));
      resolve();
    }, e => { if (progressCb && e.total) progressCb(e.loaded / e.total); }, reject);
  });

  const api = {
    scene, animated: false, load, onProgress: cb => { progressCb = cb; }, turn: 0,
    resize() {},
    render(camera) {
      subject.rotation.y = api.turn;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  };
  return api;
}

function softboxes() {
  const env = new Scene();
  env.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: 0x060504, side: BackSide })));
  const box = (w, h, x, y, z, rx, ry, r, g, b) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(r, g, b) }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.lookAt(0, 0.5, 0);
    env.add(m);
  };
  box(6, 4, -6, 8, 6, 0, 0, 3.2, 2.9, 2.5);     // key softbox
  box(3, 6, 7, 4, -6, 0, 0, 1.2, 1.4, 1.8);     // cool strip behind right
  box(8, 2, 0, 9, -2, 0, 0, 0.8, 0.7, 0.6);     // faint overhead
  return env;
}

function contactShadow(size) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.75)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(size.x * 1.5, size.z * 1.5), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}
