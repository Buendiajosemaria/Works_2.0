// Aston Martin: the car on warm-lit asphalt in a bank of tyre smoke. Lighting and floor follow the film.
import {
  WebGLRenderTarget, DepthTexture, Scene, Color, Fog, Vector3, Box3, Group, Mesh, Points, PlaneGeometry,
  SphereGeometry, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial,
  DirectionalLight, SpotLight, HemisphereLight, PMREMGenerator, CanvasTexture, TextureLoader, SRGBColorSpace,
  NoToneMapping, PCFShadowMap, BackSide, AdditiveBlending, HalfFloatType, RepeatWrapping, MathUtils
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { SmokePipeline } from '../smoke.js';
import { fadeFloor, ring } from '../diorama.js';

export function aston(ctx) {
  const { renderer, config, dpr, small, testMode } = ctx;
  renderer.toneMapping = NoToneMapping;          // tone mapping happens in the composite pass
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const ground = new Color(config.background || '#0a0a0a');
  const scene = new Scene();
  const disc = config.disc || 4.2;                 // diorama: the radius of its floor, in metres
  if (!ctx.diorama) { scene.background = ground; scene.fog = new Fog(ground, 9, 21); }

  // Reflections: a black room with warm softboxes, mostly from behind, as in the film.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.03).texture;
  scene.environmentIntensity = 1.25;

  // Key: warm tungsten from behind and above-left. It rims the car and lights the smoke tops.
  const keyDir = new Vector3(-0.25, 0.93, -0.27).normalize();
  // A spot, so the floor falls off into darkness around the car instead of lighting to the horizon.
  const key = new SpotLight(0xffc887, 380, 0, 0.5, 1.0, 2);
  key.position.copy(keyDir).multiplyScalar(11);
  key.target.position.set(0, 0, -0.6);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.camera.near = 2; key.shadow.camera.far = 30;
  key.shadow.radius = 4; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rim = new DirectionalLight(0xffd9a8, 1.1);      // second rim from behind-right
  rim.position.set(5, 3, -6);
  scene.add(rim);
  const fill = new DirectionalLight(0x8494a8, 0.22);    // faint cool fill from the camera side
  fill.position.set(2, 2, 8);
  scene.add(fill);
  scene.add(new HemisphereLight(0x4a5260, 0x0d0a08, 0.12));

  // Floor: warm dark asphalt.
  const tl = new TextureLoader();
  const tex = (name, srgb) => {
    const t = tl.load(`assets/img/floor/asphalt-${name}.webp`, ctx.requestRender);
    t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(36, 36); t.anisotropy = 8;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
  };
  const floor = new Mesh(new PlaneGeometry(80, 80), new MeshStandardMaterial({
    map: tex('albedo', true), normalMap: tex('normal'), roughnessMap: tex('rough'),
    color: 0x4c4238, roughness: 1, metalness: 0, envMapIntensity: 0.25
  }));
  floor.material.normalScale.set(0.35, 0.35);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  if (ctx.diorama) { fadeFloor(floor.material, disc * 0.5, disc * 0.96); floor.renderOrder = -1; scene.add(ring(disc)); }

  const stage = new Group();
  scene.add(stage);

  // Embers drifting up through the smoke.
  const embers = makeEmbers(small ? 80 : 150, dpr);
  scene.add(embers);

  // Render targets: scene in linear HDR with depth, then smoke, then composite to screen.
  const sceneRT = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  sceneRT.depthTexture = new DepthTexture(1, 1);
  // Smoke resolution per tier, in CSS pixels (so retina and 1x screens get similar sharpness),
  // and march steps. Thin parts like wing slats need the smoke close to one sample per CSS pixel.
  const tiers = [[0.85, 44], [0.7, 34], [0.55, 26], [0.42, 20]];
  let tier = small ? 2 : 0;
  const quality = t => [Math.min(1, tiers[t][0] / dpr), tiers[t][1]];
  const smoke = new SmokePipeline(renderer, { scale: quality(tier)[0], steps: quality(tier)[1], alpha: !!ctx.diorama });

  let progressCb = null;
  const load = () => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(config.model, gltf => {
      const model = gltf.scene;
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      model.rotation.y = MathUtils.degToRad(config.modelRotationY || 0);
      model.updateMatrixWorld(true);
      // precise: quantized (meshopt) geometry reports loose bounding boxes
      let box = new Box3().setFromObject(model, true);
      const size = box.getSize(new Vector3());
      model.scale.setScalar(4.6 / Math.max(size.x, size.z));
      model.updateMatrixWorld(true);
      box = new Box3().setFromObject(model, true);
      const c = box.getCenter(new Vector3());
      model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y;
      stage.add(model);
      model.updateMatrixWorld(true);
      box = new Box3().setFromObject(model, true);
      const s = box.getSize(new Vector3());
      stage.add(contactShadow(s));

      // Smoke pours from the rear wheels and banks around the car.
      const rearZ = box.min.z + s.z * 0.13, wheelX = s.x * 0.4;
      const u = smoke.smokeMat.uniforms;
      u.uWheelL.value.set(-wheelX, rearZ);
      u.uWheelR.value.set(wheelX, rearZ);
      u.uCenter.value.set(0, rearZ + 0.4);
      u.uBank.value = s.y * 0.95;
      if (testMode) window.__stage = { scene, floor, smoke, key };
      resolve();
    }, e => { if (progressCb && e.total) progressCb(e.loaded / e.total); }, reject);
  });

  // Quality steps down if frames run long (smoke resolution and march steps).
  let slowFrames = 0;
  const adapt = ms => {
    if (ms > 26) { if (++slowFrames > 20 && tier < tiers.length - 1) { tier++; smoke.setQuality(...quality(tier)); slowFrames = 0; } }
    else slowFrames = Math.max(0, slowFrames - 1);
  };

  const api = {
    scene, previewScene: scene, animated: true, clockStart: 18,   // start the smoke already rolling
    turn: 0,
    load, adapt, onProgress: cb => { progressCb = cb; },
    resize(w, h) {
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      sceneRT.setSize(bw, bh);
      smoke.setSize(bw, bh);
    },
    render(camera, clock) {
      stage.rotation.y = api.turn;                    // the scroll turns the car gently
      embers.material.uniforms.uTime.value = clock;
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);
      smoke.render(sceneRT, camera, clock, config.exposure || 1.0);
    }
  };
  return api;
}

function studio() {
  const env = new Scene();
  env.add(new Mesh(new SphereGeometry(30, 32, 16), new MeshBasicMaterial({ color: 0x040302, side: BackSide })));
  const box = (w, h, x, y, z, ry, rx, r, g, b) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(r, g, b) }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    env.add(m);
  };
  box(14, 3, 0, 11, -2, 0, Math.PI / 2, 2.6, 2.1, 1.5);            // overhead, warm
  box(12, 6, -6, 5, -12, Math.PI / 6, 0, 4.0, 3.0, 1.8);           // big warm source behind-left
  box(2.5, 8, 12, 4, 0, -Math.PI / 2, 0, 0.35, 0.4, 0.5);          // faint cool strip right
  return env;
}

function contactShadow(size) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const m = new Mesh(new PlaneGeometry(size.x * 1.35, size.z * 1.2), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  return m;
}

function makeEmbers(count, dpr) {
  const pos = [], seed = [];
  for (let i = 0; i < count; i++) {
    pos.push((Math.random() - 0.5) * 9, Math.random() * 1.9, -6.5 + Math.random() * 9.5);
    seed.push(Math.random(), 0.08 + Math.random() * 0.22, 0.6 + Math.random() * 1.6);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new Float32BufferAttribute(seed, 3));
  const m = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: dpr * 38 } },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uScale;
      varying float vGlow;
      void main() {
        vec3 p = position;
        float s = aSeed.x * 6.2831;
        p.y = mod(position.y + uTime * aSeed.y, 1.9);
        p.x += sin(uTime * 0.6 + s) * 0.35;
        p.z += cos(uTime * 0.45 + s * 1.3) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSeed.z * uScale / -mv.z;
        float life = p.y / 1.9;
        vGlow = (0.55 + 0.45 * sin(uTime * 7.0 + s * 3.0)) * smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.6, 1.0, life));
      }`,
    fragmentShader: /* glsl */`
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.15, d) * vGlow;
        gl_FragColor = vec4(vec3(3.2, 1.35, 0.45) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending
  });
  const p = new Points(g, m);
  p.frustumCulled = false;
  return p;
}
