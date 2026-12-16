// Kara Solar, the boat: the solar canoe bobbing in clear, shallow tropical water under a clean sky,
// the film (Wiñajai) on the backdrop in the sky behind it.
// Water: Gerstner swell plus fine ripples; refraction through to a sandy bed with caustics and the
// boat's shadow, the submerged hull seen through the surface (from a first pass without the water),
// sky reflection with Fresnel, and a sun glint. Sky: Preetham (three's Sky), also the boat's light.
import {
  Scene, Color, Vector3, Vector2, Matrix4, Group, Mesh, PlaneGeometry, ShaderMaterial, MeshPhysicalMaterial,
  DirectionalLight, HemisphereLight, PMREMGenerator, CubeCamera, WebGLCubeRenderTarget, WebGLRenderTarget,
  DepthTexture, CanvasTexture, HalfFloatType, ACESFilmicToneMapping, PCFShadowMap, RepeatWrapping,
  SRGBColorSpace, DoubleSide, LinearMipmapLinearFilter, DataTexture, RedFormat, FloatType, SphereGeometry, BackSide
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ring } from '../diorama.js';

// Swell: direction, wavelength (m), amplitude (m). Calm lagoon.
const WAVES = [
  [[1.0, 0.35], 11.0, 0.055],
  [[-0.45, 1.0], 6.0, 0.032],
  [[0.75, -0.6], 3.4, 0.016],
  [[0.2, 0.95], 15.0, 0.05]
].map(([d, L, A]) => {
  const n = Math.hypot(...d), k = 2 * Math.PI / L;
  return { dx: d[0] / n, dz: d[1] / n, k, A, w: Math.sqrt(9.81 * k) };
});

export function lagoon(ctx) {
  const { renderer, camera, config, dpr, small } = ctx;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = config.exposure || 0.5;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  camera.near = 0.1; camera.far = 4000;

  const scene = new Scene();
  const sunDir = new Vector3(...(config.sun || [0.55, 0.8, -0.25])).normalize();

  // Sky, then a cube capture of it for the water's reflections and the boat's image-based light.
  const sky = makeSky(sunDir);
  scene.add(sky);
  const cubeRT = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const capture = new Scene();
  capture.add(makeSky(sunDir, false));
  new CubeCamera(1, 2000, cubeRT).update(renderer, capture);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromCubemap(cubeRT.texture).texture;
  scene.environmentIntensity = 0.5;

  const sun = new DirectionalLight(0xfff4e2, 3.4);
  sun.position.copy(sunDir).multiplyScalar(30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  const sc = sun.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 5; sc.far = 60;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  scene.add(new HemisphereLight(0xbfe3ff, 0x4fb6b0, 0.35));     // sky above, turquoise bounce from the water

  // The boat, in its own group so it can heave, pitch and roll on the swell.
  const boat = new Group();
  scene.add(boat);
  const draft = config.draft ?? 0.24;

  // First pass without the water: what lies under the surface (the submerged hull), with depth.
  const refrRT = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  refrRT.depthTexture = new DepthTexture(1, 1);

  const water = makeWater(cubeRT.texture, refrRT, sunDir, small);
  // Diorama: a disc of lagoon round the boat, fading out, a ring at its edge; no sky drawn.
  const disc = config.disc || 7;
  if (ctx.diorama) {
    water.material.transparent = true;
    water.material.uniforms.uDisc.value.set(disc * 0.62, disc * 0.98);
    water.material.uniforms.uDeep.value = 2.6;             // deeper, darker water: it sits over a film, not a sky
    water.material.uniforms.uDim.value = 0.42;
    scene.add(ring(disc, { y: 0.09, width: 0.006 }));
  }
  scene.add(water);
  const wu = water.material.uniforms;

  let progressCb = null;
  const load = () => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(config.model, gltf => {
      const model = gltf.scene;
      const panelTex = solarCells(renderer);
      const mats = {
        hull: new MeshPhysicalMaterial({ color: 0xefede7, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.12, side: DoubleSide }),
        canopy: new MeshPhysicalMaterial({ color: 0xe9e7e1, roughness: 0.6, side: DoubleSide }),
        metal: new MeshPhysicalMaterial({ color: 0xc9cdd2, roughness: 0.3, metalness: 1 }),
        panel: new MeshPhysicalMaterial({ color: 0xffffff, map: panelTex, roughness: 0.22, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, side: DoubleSide }),
        seat: new MeshPhysicalMaterial({ color: 0x14607a, roughness: 0.45, sheen: 0.4, sheenColor: new Color(0x6fc2d6) }),
        motor: new MeshPhysicalMaterial({ color: 0x1b1c1e, roughness: 0.3, clearcoat: 0.6 }),
        fitting: new MeshPhysicalMaterial({ color: 0x5d6166, roughness: 0.5, metalness: 0.2 })
      };
      model.traverse(o => {
        if (!o.isMesh) return;
        o.material = mats[o.material.name] || mats.fitting;
        o.castShadow = true; o.receiveShadow = true;
      });
      // Waterline outline of the hull, measured from the mesh: the water is not drawn inside it,
      // and it shapes the boat's shadow on the sand and the wet line.
      wu.uHull.value = hullProfile(model, draft);
      model.position.y = -draft;
      boat.add(model);
      resolve();
    }, e => { if (progressCb && e.total) progressCb(e.loaded / e.total); }, reject);
  });

  // Swell height at a point (the vertical part of the Gerstner sum; enough for the boat's motion).
  const height = (x, z, t) => {
    let h = 0;
    for (const w of WAVES) h += w.A * Math.sin(w.k * (w.dx * x + w.dz * z) - w.w * t);
    return h;
  };
  const motion = { y: 0, pitch: 0, roll: 0 };
  const inv = new Matrix4();
  const res = new Vector2();

  const api = {
    scene, animated: true, load, onProgress: cb => { progressCb = cb; }, turn: 0,
    resize(w, h) {
      const s = small ? 0.5 : 0.75;
      refrRT.setSize(Math.round(w * dpr * s), Math.round(h * dpr * s));
      res.set(w * dpr, h * dpr);
      wu.uRes.value.copy(res);
    },
    render(cam, clock, dt) {
      // Boat motion: heave from the swell under the hull, pitch from bow against stern, roll from side to side.
      const t = clock;
      const bow = height(0, 4.2, t), stern = height(0, -4.2, t), port = height(-0.8, 0, t), stbd = height(0.8, 0, t);
      const k = 1 - Math.exp(-dt * 2.5);
      motion.y += ((bow + stern + port + stbd) * 0.25 - motion.y) * k;
      motion.pitch += (Math.atan2(bow - stern, 8.4) * 0.7 - motion.pitch) * k;
      motion.roll += (Math.atan2(stbd - port, 1.6) * 0.5 + Math.sin(t * 0.9) * 0.012 - motion.roll) * k;
      boat.position.y = motion.y;
      boat.rotation.set(-motion.pitch, api.turn + Math.sin(t * 0.07) * 0.012, motion.roll);
      boat.updateMatrixWorld(true);
      inv.copy(boat.matrixWorld).invert();
      wu.uBoatInv.value.copy(inv);
      wu.uTime.value = t;
      wu.uNear.value = cam.near; wu.uFar.value = cam.far;

      water.visible = false;
      if (api.previewMesh) api.previewMesh.visible = false;     // the film's backdrop has no place under water
      renderer.setRenderTarget(refrRT);
      renderer.render(scene, cam);
      water.visible = true;
      if (api.previewMesh) api.previewMesh.visible = true;
      if (ctx.diorama) sky.visible = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
      sky.visible = true;
    }
  };
  return api;
}

function makeWater(skyCube, refrRT, sunDir, small) {
  const size = 900, seg = small ? 160 : 256;
  const geo = new PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const ripples = rippleNormals();
  const waveDecl = WAVES.map((w, i) => `const vec4 W${i} = vec4(${w.dx.toFixed(5)}, ${w.dz.toFixed(5)}, ${w.k.toFixed(5)}, ${w.A.toFixed(5)}); const float S${i} = ${w.w.toFixed(5)};`).join('\n');
  const waveSum = (body) => WAVES.map((_, i) => body.replace(/W\b/g, `W${i}`).replace(/S\b/g, `S${i}`)).join('\n');
  const mat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSky: { value: skyCube }, uRipples: { value: ripples },
      uRefr: { value: refrRT.texture }, uDepth: { value: refrRT.depthTexture }, uRes: { value: new Vector2(1, 1) },
      uNear: { value: 0.1 }, uFar: { value: 4000 }, uSun: { value: sunDir.clone() }, uBoatInv: { value: new Matrix4() },
      uHull: { value: null }, uDisc: { value: new Vector2(1e6, 2e6) }, uDeep: { value: 0 }, uDim: { value: 1 }
    },
    vertexShader: /* glsl */`
      ${waveDecl}
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vView;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 d = vec3(0.0);
        float fade = 1.0 - smoothstep(60.0, 260.0, length(p.xz));
        ${waveSum(`{ float ph = W.z * dot(W.xy, p.xz) - S * uTime; d.y += W.w * sin(ph); d.xz += 0.6 * W.w * W.xy * cos(ph); }`)}
        p += d * fade;
        vWorld = p;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      #include <packing>
      ${waveDecl}
      uniform float uTime, uNear, uFar;
      uniform vec2 uDisc;
      uniform float uDeep, uDim;
      uniform samplerCube uSky;
      uniform sampler2D uRipples, uRefr, uDepth;
      uniform vec2 uRes;
      uniform vec3 uSun;
      uniform mat4 uBoatInv;
      uniform sampler2D uHull;
      varying vec3 vWorld;
      varying vec3 vView;

      // Hull and canopy outlines in the boat's frame (x across, y along), < 0 inside.
      float hullShape(vec2 q) {
        float u = (q.y - ${HULL_Z[0].toFixed(1)}) / ${(HULL_Z[1] - HULL_Z[0]).toFixed(1)};
        if (u < 0.0 || u > 1.0) return 1.0;
        float halfW = texture2D(uHull, vec2(u, 0.5)).r;
        return halfW < 0.0 ? 1.0 : abs(q.x) - halfW;
      }
      float canopyShape(vec2 q) { return max(abs(q.x) - 1.02, abs(q.y + 1.56) - 3.82); }
      vec2 toBoat(vec3 p) { return (uBoatInv * vec4(p, 1.0)).xz; }

      float caustic(vec2 p, float t) {
        vec2 q = p;
        for (int k = 0; k < 3; k++) {
          float fk = float(k);
          q += 0.55 * vec2(sin(q.y * 1.25 + t * 0.8 + fk * 1.3), cos(q.x * 1.15 - t * 0.7 + fk * 2.1));
        }
        float a = abs(sin(q.x * 1.7) * sin(q.y * 1.7));
        return pow(1.0 - a, 7.0);
      }

      void main() {
        vec3 V = normalize(vWorld - cameraPosition);      // from eye to surface
        float dist = length(vWorld - cameraPosition);

        // Normal: analytic swell slope plus two scrolling ripple layers, flattened with distance.
        vec2 grad = vec2(0.0);
        ${waveSum(`{ float ph = W.z * dot(W.xy, vWorld.xz) - S * uTime; grad += W.w * W.z * cos(ph) * W.xy; }`)}
        vec3 n1 = texture2D(uRipples, vWorld.xz * 0.11 + vec2(uTime * 0.012, uTime * 0.008)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uRipples, vWorld.xz * 0.043 - vec2(uTime * 0.006, -uTime * 0.01)).xyz * 2.0 - 1.0;
        float far = smoothstep(15.0, 140.0, dist);
        vec2 rip = (n1.xy * 0.55 + n2.xy * 0.45) * mix(0.32, 0.08, far);
        vec3 N = normalize(vec3(-grad.x + rip.x, 1.0, -grad.y + rip.y));

        // Reflection: the sky, with Fresnel, and the sun's glint.
        vec3 R = reflect(V, N);
        R.y = abs(R.y);
        vec3 sky = textureCube(uSky, R).rgb;
        float cosT = max(dot(N, -V), 0.0);
        float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
        float sd = max(dot(R, uSun), 0.0);
        vec3 glint = vec3(1.0, 0.95, 0.86) * (pow(sd, 900.0) * 60.0 + pow(sd, 120.0) * 1.6);

        // Refraction down to a sandy bed: shallow around the boat, falling away toward the horizon.
        vec3 T = refract(V, N, 1.0 / 1.333);
        float r = length(vWorld.xz);
        float bedDepth = 2.1 + uDeep + smoothstep(12.0, 90.0, r) * 7.0 + 0.25 * sin(vWorld.x * 0.21) * sin(vWorld.z * 0.17);
        float tBed = (vWorld.y + bedDepth) / max(-T.y, 0.05);
        vec3 bed = vWorld + T * tBed;
        // Light on the sand: caustics, ripple marks, and the boat's shadow cast along the sun.
        float cs = caustic(bed.xz * 0.9, uTime * 1.2) * 0.65 + caustic(bed.xz * 1.7 + 3.1, uTime * 1.5) * 0.35;
        vec3 sand = vec3(0.86, 0.78, 0.62) * (0.9 + 0.1 * sin(bed.x * 3.1 + sin(bed.z * 1.3) * 2.0));
        vec2 hullAt = toBoat(bed + uSun * ((0.1 - bed.y) / uSun.y));
        vec2 roofAt = toBoat(bed + uSun * ((1.6 - bed.y) / uSun.y));
        float shade = 1.0 - 0.72 * max(1.0 - smoothstep(-0.25, 0.25, hullShape(hullAt)), 1.0 - smoothstep(-0.35, 0.35, canopyShape(roofAt)));
        vec3 bedLit = sand * (0.55 + 1.6 * cs * shade) * shade * 2.2;
        float path = tBed + bedDepth;                       // down through the water and back up, roughly

        // What the first pass saw under the surface (the submerged hull), if anything.
        vec2 suv = gl_FragCoord.xy / uRes;
        vec2 duv = suv + N.xz * 0.035 / max(dist * 0.08, 1.0);
        float waterZ = -vView.z;
        float sceneZ = -perspectiveDepthToViewZ(texture2D(uDepth, duv).r, uNear, uFar);
        if (sceneZ < waterZ) { duv = suv; sceneZ = -perspectiveDepthToViewZ(texture2D(uDepth, duv).r, uNear, uFar); }
        vec3 under = bedLit;
        if (sceneZ > waterZ && sceneZ < waterZ + 30.0) { under = texture2D(uRefr, duv).rgb; path = (sceneZ - waterZ) * 1.6; }

        vec3 absorb = vec3(0.42, 0.075, 0.058);
        vec3 trans = exp(-absorb * path);
        vec3 scatter = vec3(0.02, 0.36, 0.42) * (1.0 - trans) * 1.4;
        vec3 body = under * trans + scatter;

        // Not inside the boat; a wet line and a little white water where the hull meets the surface.
        float hs = hullShape(toBoat(vWorld));
        if (hs < -0.015) discard;
        float foam = (1.0 - smoothstep(0.0, 0.22, hs)) * step(-0.05, hs) * (0.5 + 0.5 * n1.z);
        body = mix(body, vec3(1.6), foam * 0.35);

        vec3 col = mix(body, sky * 0.85, F) + glint * (1.0 - far * 0.6);
        // Haze into the horizon.
        vec3 horizon = textureCube(uSky, normalize(vec3(V.x, 0.02, V.z))).rgb;
        col = mix(col, horizon, smoothstep(120.0, 600.0, dist));
        gl_FragColor = vec4(col * uDim, 1.0 - smoothstep(uDisc.x, uDisc.y, length(vWorld.xz)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const m = new Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
}

// Clear tropical sky: deep blue overhead to pale cyan at the horizon, a warm glow round the sun.
function makeSky(sunDir, disc = true) {
  const m = new Mesh(new SphereGeometry(1500, 48, 24), new ShaderMaterial({
    uniforms: { uSun: { value: sunDir.clone() } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position + cameraPosition, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.04, 0.17, 0.58), mid = vec3(0.12, 0.38, 0.82), horizon = vec3(0.56, 0.78, 0.93);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.16, h));
        col = mix(col, zenith, smoothstep(0.18, 0.9, h));
        col = mix(col, horizon * 0.9, smoothstep(0.0, -0.08, d.y));
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.93, 0.8) * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.5);
        ${disc ? 'col += vec3(1.0, 0.96, 0.9) * smoothstep(0.99955, 0.9998, s) * 40.0;' : ''}
        gl_FragColor = vec4(col * 1.6, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: BackSide, depthWrite: false
  }));
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

// Half-width of the hull where the waterline plane cuts it, in bins along the length.
const HULL_Z = [-5.4, 5.4];
function hullProfile(model, draft) {
  const bins = 256, half = new Float32Array(bins).fill(-1);
  model.updateMatrixWorld(true);
  const hull = model.getObjectByName('hull');
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const put = (x, z) => {
    const i = Math.round((z - HULL_Z[0]) / (HULL_Z[1] - HULL_Z[0]) * (bins - 1));
    if (i >= 0 && i < bins) half[i] = Math.max(half[i], Math.abs(x));
  };
  const cut = (p, q) => {
    const dp = p.y - draft, dq = q.y - draft;
    if ((dp < 0) === (dq < 0)) return;
    const t = dp / (dp - dq);
    put(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t);
  };
  hull.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index;
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, idx.getX(i + 1)).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, idx.getX(i + 2)).applyMatrix4(o.matrixWorld);
      cut(a, b); cut(b, c); cut(c, a);
    }
  });
  // Fill single-bin gaps between measured bins.
  for (let i = 1; i < bins - 1; i++) if (half[i] < 0 && half[i - 1] >= 0 && half[i + 1] >= 0) half[i] = (half[i - 1] + half[i + 1]) / 2;
  const t = new DataTexture(half, bins, 1, RedFormat, FloatType);   // nearest: float textures need not filter
  t.needsUpdate = true;
  return t;
}

// Tileable ripple normal map: a height field of integer-frequency waves (so it wraps), as normals.
function rippleNormals() {
  const N = 256, h = new Float32Array(N * N);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const waves = Array.from({ length: 28 }, () => {
    const a = rnd() * Math.PI * 2, f = 2 + Math.floor(rnd() * 14);
    return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rnd() * 6.283, 1 / (f * 0.7)];
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const [fx, fy, ph, amp] of waves) v += amp * Math.sin(2 * Math.PI * (fx * x + fy * y) / N + ph);
    h[y * N + x] = v;
  }
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N];
    const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const nx = -dx * 2.2, ny = -dy * 2.2, l = Math.hypot(nx, ny, 1);
    const i = (y * N + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Solar panel face: dark blue cells in a 6 × 10 grid with silver busbars, a frame round the edge.
function solarCells(renderer) {
  const W = 384, H = 640, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, W, H);
  const m = 10, cols = 6, rows = 10, gap = 3;
  const cw = (W - 2 * m - (cols - 1) * gap) / cols, ch = (H - 2 * m - (rows - 1) * gap) / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const x = m + k * (cw + gap), y = m + r * (ch + gap);
    const grd = g.createLinearGradient(x, y, x + cw, y + ch);
    grd.addColorStop(0, '#16233f'); grd.addColorStop(1, '#0d1730');
    g.fillStyle = grd; g.fillRect(x, y, cw, ch);
    g.fillStyle = 'rgba(190,200,215,0.55)';
    for (let b = 1; b <= 3; b++) g.fillRect(x + (cw * b) / 4 - 0.6, y, 1.2, ch);
    g.fillStyle = 'rgba(20,32,60,1)';
    const cut = 5;                       // clipped corners of mono cells
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + cut, y); g.lineTo(x, y + cut); g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
