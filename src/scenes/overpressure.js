// 06 Overpressure: a smoke study. A burst of pressure throws a ring of smoke that tears itself
// apart in about eight seconds, built from José's own simulation. Keep its look: one neutral ivory,
// no disc, never seen straight from above, nothing named but the study itself. The motion is a particle cache from an offline simulation (packed by
// tools/pack.py into OVP2, 94k particles, a key every 2 frames), played back on the GPU:
//  - positions come from a uint32 texture (11/11/10 bits), Catmull-Rom between keys, so the
//    playback is smooth at any speed and the velocity comes for free;
//  - each particle is drawn as a short streak along its velocity (motion blur), added up in light;
//  - the viewer sets rings off: click to fire one where you point, hold for more pressure (bigger,
//    faster). Each burst sends a pressure wave out through the other rings; the cursor stirs them.
// Everything the viewer does is layered on top of the cached motion in the vertex shader, so it
// costs nothing to keep and never drifts.
import {
  Scene, InstancedBufferGeometry, BufferGeometry, BufferAttribute, Mesh, Points, ShaderMaterial, DataTexture,
  RedIntegerFormat, UnsignedIntType, NearestFilter, AdditiveBlending, Vector2, Vector3, Vector4, Color, MathUtils,
  Raycaster, Plane, LineLoop, LineBasicMaterial, NoToneMapping
} from 'three';

const TEX_W = 2048;
const MAX_PULSES = 8;

// Read OVP2 (gzipped): header, counts per key, residual byte planes -> packed uint32 per point.
export async function decodeOVP(gzBytes) {
  const stream = new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  const dv = new DataView(buf);
  const magic = String.fromCharCode(...new Uint8Array(buf, 0, 4));
  if (magic !== 'OVP2') throw new Error('not an OVP2 file');
  const M = dv.getUint32(4, true), K = dv.getUint32(8, true);
  const step = dv.getFloat32(12, true), fps = dv.getFloat32(16, true);
  const lo = [0, 1, 2].map(i => dv.getFloat32(20 + i * 4, true));
  const hi = [0, 1, 2].map(i => dv.getFloat32(32 + i * 4, true));
  const counts = new Uint32Array(buf.slice(44, 44 + K * 4));
  const offs = new Uint32Array(K + 1);
  for (let k = 0; k < K; k++) offs[k + 1] = offs[k] + counts[k];
  const N = offs[K];
  const bytes = new Uint8Array(buf, 44 + K * 4);
  const comp = [new Int32Array(N), new Int32Array(N), new Int32Array(N)];   // x, z, y (quantized)
  for (let c = 0; c < 3; c++) {
    const L = bytes.subarray(c * N, (c + 1) * N), H = bytes.subarray((3 + c) * N, (4 + c) * N), out = comp[c];
    for (let k = 0; k < K; k++) {
      const n = counts[k], o = offs[k], o1 = k > 0 ? offs[k - 1] : 0, o2 = k > 1 ? offs[k - 2] : 0;
      for (let i = 0; i < n; i++) {
        const z = L[o + i] | (H[o + i] << 8);
        const r = (z >>> 1) ^ -(z & 1);
        const pred = k === 0 ? 0 : k === 1 ? out[o1 + i] : 2 * out[o1 + i] - out[o2 + i];
        out[o + i] = pred + r;
      }
    }
  }
  const rows = Math.ceil(N / TEX_W);
  const packed = new Uint32Array(rows * TEX_W);
  for (let i = 0; i < N; i++) packed[i] = (comp[0][i] | (comp[1][i] << 11) | (comp[2][i] << 22)) >>> 0;
  return { M, K, step, fps, lo, hi, counts, offs, packed, rows };
}

const VERT = /* glsl */`
  precision highp float;
  precision highp int;
  precision highp usampler2D;
  uniform usampler2D uPos;
  uniform ivec4 uOff, uCnt;         // keys k-1, k, k+1, k+2: texel offset and how many are alive
  uniform float uU, uKeyDt;         // fraction between keys k and k+1; seconds per key
  uniform vec3 uLo, uHi;
  uniform vec3 uOrigin;
  uniform float uYaw, uScale, uAlpha, uCharge, uRun, uTime, uTrail, uWidth;
  uniform vec2 uRes;
  uniform vec4 uPulse[${MAX_PULSES}];   // centre, birth (s)
  uniform vec4 uPulseB[${MAX_PULSES}];  // strength, run id
  uniform vec3 uRayO, uRayD;
  uniform float uStir;
  attribute vec2 corner;             // x: 0 tail, 1 head; y: side -1..1
  varying vec2 vUv;
  varying float vA, vHeat;

  vec3 fetchP(int off, int i) {
    int t = off + i;
    uint v = texelFetch(uPos, ivec2(t % ${TEX_W}, t / ${TEX_W}), 0).r;
    vec3 q = vec3(float(v & 2047u) / 2047.0, float(v >> 22) / 1023.0, float((v >> 11) & 2047u) / 2047.0);
    return mix(uLo, uHi, q);
  }
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

  // the pressure waves other bursts send out: a front running outward; what it has passed is
  // pushed out and up, and slowly settles back
  vec3 pressure(vec3 p, float t, inout float heat) {
    vec3 d = vec3(0.0);
    for (int j = 0; j < ${MAX_PULSES}; j++) {
      vec4 P = uPulse[j];
      float age = t - P.w;
      if (age < 0.0 || age > 6.0 || uPulseB[j].y == uRun) continue;
      float s = uPulseB[j].x;
      vec3 r = p - P.xyz;
      float dist = length(r) + 1e-3;
      float R = age * (150.0 + 140.0 * s);
      float passed = smoothstep(R + 14.0, R - 14.0, dist);
      float fall = exp(-dist / (70.0 + 110.0 * s));
      float relax = exp(-age * 0.7);
      d += (r / dist + vec3(0.0, 0.45, 0.0)) * passed * fall * relax * s * 46.0;
      float f = (dist - R) / 9.0;
      heat += exp(-f * f) * fall * exp(-age * 0.9) * s * 1.6;
    }
    return d;
  }

  void main() {
    int i = gl_InstanceID;
    vec3 p1 = fetchP(uOff.y, i);
    vec3 p2 = i < uCnt.z ? fetchP(uOff.z, i) : p1;
    vec3 p0 = i < uCnt.x ? fetchP(uOff.x, i) : 2.0 * p1 - p2;
    if (i >= uCnt.z) p2 = 2.0 * p1 - p0;                 // gone by the next key: carry on, fade out
    vec3 p3 = i < uCnt.w ? fetchP(uOff.w, i) : 2.0 * p2 - p1;
    float u = uU, u2 = u * u, u3 = u2 * u;
    vec3 a = -p0 + p2, b = 2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3, c = -p0 + 3.0 * p1 - 3.0 * p2 + p3;
    vec3 pos = 0.5 * (2.0 * p1 + a * u + b * u2 + c * u3);
    vec3 vel = 0.5 * (a + 2.0 * b * u + 3.0 * c * u2) / uKeyDt;

    // held, not yet fired: the pocket trembles
    float hid = float(i);
    pos += (vec3(hash(hid + floor(uTime * 30.0)), hash(hid * 1.7 + floor(uTime * 30.0)), hash(hid * 2.3 + floor(uTime * 30.0))) - 0.5) * uCharge * 2.2;

    float cy = cos(uYaw), sy = sin(uYaw);
    mat3 rot = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
    vec3 head = rot * pos * uScale + uOrigin;
    vec3 v = rot * vel * uScale;
    vec3 tail = head - v * uTrail;

    float heat = 0.0, heat2 = 0.0;
    head += pressure(head, uTime, heat);
    tail += pressure(tail, uTime - uTrail * 1.5, heat2);
    // the cursor stirs what is near it: pushed off its line of sight, with a turn
    vec3 w = head - uRayO;
    vec3 q = w - uRayD * dot(w, uRayD);
    float dq = length(q) + 1e-3;
    float st = uStir * exp(-dq * dq / 900.0);
    vec3 stir = (q / dq * 13.0 + cross(uRayD, q / dq) * 9.0) * st;
    head += stir;
    tail += stir * 0.7;              // a short wake, not a bristle
    heat += st * 0.9;

    vec4 ch = projectionMatrix * viewMatrix * vec4(head, 1.0);
    vec4 ct = projectionMatrix * viewMatrix * vec4(tail, 1.0);
    vec2 sh = ch.xy / ch.w * uRes * 0.5, stt = ct.xy / ct.w * uRes * 0.5;
    vec2 dir = sh - stt;
    float len = length(dir);
    dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
    vec2 nrm = vec2(-dir.y, dir.x);
    float wpx = clamp(uWidth * 340.0 / ch.w, 0.6, 3.2 * uWidth);
    vec4 cc = corner.x > 0.5 ? ch : ct;
    vec2 off = nrm * corner.y * wpx + dir * (corner.x > 0.5 ? wpx : -wpx);
    cc.xy += off / (uRes * 0.5) * cc.w;
    gl_Position = cc;
    vUv = vec2(corner.x, corner.y);

    float life = i >= uCnt.z ? 1.0 - smoothstep(0.0, 1.0, u) : 1.0;
    // longer streaks carry the same light over more pixels
    float spread = wpx / (wpx + len * 0.2);
    vA = uAlpha * life * spread;
    vHeat = max(heat, heat2) + uCharge * 0.6;
  }`;

const FRAG = /* glsl */`
  precision highp float;
  uniform vec3 uTint;
  varying vec2 vUv;
  varying float vA, vHeat;
  void main() {
    float across = 1.0 - abs(vUv.y);
    float a = across * across * mix(0.25, 1.0, vUv.x) * vA;
    vec3 c = uTint * (1.0 + vHeat * 1.4) + vec3(vHeat * 0.35);
    gl_FragColor = vec4(c, a);
  }`;

// A stage scene for rig.js. The rig owns the renderer, the canvas, the projection (with the crawl's
// view offset) and the loop; this scene steers the camera itself: it orbits the field (drag; on
// touch, sideways drags only, so the page still scrolls), drifts when idle, and the scroll adds a
// little turn. Click or tap to fire a ring where you point; hold for more pressure.
export function overpressure(ctx) {
  const { renderer, camera, config, root, small, reduceMotion, testMode } = ctx;
  const canvas = root.querySelector('canvas');
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(new Color(config.background || '#0a0a0a'), 1);
  camera.near = 1; camera.far = 3000;
  const scene = new Scene();
  const res = new Vector2(1, 1);

  // Camera: orbit around the field, never straight down (the ring from above is not the point).
  const target = new Vector3(0, 16, 0);
  const view = { az: 0.55, polar: 1.18, dist: 340, gAz: 0.55, gPolar: 1.18 };
  const POLAR = [0.86, 1.45];

  // The field: a faint dot grid on the ground, so a ring has somewhere to stand.
  const gridPts = [];
  for (let x = -260; x <= 260; x += 20) for (let z = -260; z <= 260; z += 20) if (x * x + z * z < 260 * 260) gridPts.push(x, 0, z);
  const gridGeo = new BufferGeometry();
  gridGeo.setAttribute('position', new BufferAttribute(new Float32Array(gridPts), 3));
  scene.add(new Points(gridGeo, new ShaderMaterial({
    vertexShader: `varying float vF; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = ${(small ? 1.5 : 2.0).toFixed(1)}; vF = 1.0 - smoothstep(120.0, 260.0, length(position.xz)); }`,
    fragmentShader: `varying float vF; void main() { gl_FragColor = vec4(vec3(0.42), 0.7 * vF); }`,
    transparent: true, depthWrite: false
  })));

  // Where the next ring goes: a ring on the ground that grows with the pressure held.
  const retGeo = new BufferGeometry();
  const rp = []; for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; rp.push(Math.cos(a), 0, Math.sin(a)); }
  retGeo.setAttribute('position', new BufferAttribute(new Float32Array(rp), 3));
  const reticle = new LineLoop(retGeo, new LineBasicMaterial({ color: 0xededed, transparent: true, opacity: 0, depthWrite: false }));
  scene.add(reticle);

  const shared = {
    uPos: { value: null }, uLo: { value: new Vector3() }, uHi: { value: new Vector3() }, uRes: { value: res },
    uTime: { value: 0 }, uTrail: { value: 0.05 }, uWidth: { value: small ? 0.9 : 1.0 },
    uPulse: { value: Array.from({ length: MAX_PULSES }, () => new Vector4(0, 0, 0, -1e9)) },
    uPulseB: { value: Array.from({ length: MAX_PULSES }, () => new Vector4(0, -1, 0, 0)) },
    uRayO: { value: new Vector3() }, uRayD: { value: new Vector3(0, -1, 0) }, uStir: { value: 0 },
    uTint: { value: new Vector3(0.93, 0.91, 0.86) }
  };

  let data = null;
  const quad = new BufferGeometry();
  quad.setAttribute('corner', new BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2));
  quad.setIndex([0, 1, 2, 0, 2, 3]);

  // Rings: each one a draw of the same cache with its own clock, place, size and turn.
  const MAX_RUNS = small ? 3 : 4;
  const CAP = small ? 32000 : 1e9;
  let runSeq = 0;
  const makeRun = () => {
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('corner', quad.getAttribute('corner'));
    geo.setIndex(quad.getIndex());
    geo.instanceCount = 0;
    const material = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        ...shared,
        uOff: { value: new Int32Array(4) }, uCnt: { value: new Int32Array(4) }, uU: { value: 0 }, uKeyDt: { value: 1 },
        uOrigin: { value: new Vector3() }, uYaw: { value: 0 }, uScale: { value: 1 }, uAlpha: { value: 1 }, uCharge: { value: 0 }, uRun: { value: -2 }
      },
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending
    });
    const mesh = new Mesh(geo, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, geo, u: material.uniforms, active: false, t0: 0, kt: 0, rate: 1, scale: 1, yaw: 0, origin: new Vector3(), id: -1, fade: 1 };
  };
  const runs = Array.from({ length: MAX_RUNS }, makeRun);
  const pending = makeRun();               // the pocket being charged

  let clock = 0, speed = 1, lastFire = -1e9, interacted = false, held = false;
  const holdDist = testMode && Number(new URLSearchParams(location.search).get('opd')) || 0;   // stills: camera distance
  // Pressure waves, one per burst.
  let pulseNext = 0;
  const addPulse = (p, strength, runId) => {
    shared.uPulse.value[pulseNext].set(p.x, p.y, p.z, clock);
    shared.uPulseB.value[pulseNext].set(strength, runId, 0, 0);
    pulseNext = (pulseNext + 1) % MAX_PULSES;
  };
  const params = c => ({ rate: 0.72 + 0.66 * c, scale: 0.6 + 0.5 * c });
  const fire = (origin, charge) => {
    if (!data) return;
    let r = runs.find(x => !x.active);
    if (!r) r = runs.reduce((a, b) => (a.t0 < b.t0 ? a : b));        // the oldest gives way
    const { rate, scale } = params(charge);
    Object.assign(r, { active: true, t0: clock, kt: 0, rate, scale, yaw: Math.random() * Math.PI * 2, id: runSeq++, fade: 1 });
    r.origin.copy(origin);
    addPulse(new Vector3(origin.x, origin.y + 14 * scale, origin.z), 0.35 + 0.75 * charge, r.id);
    lastFire = clock;
  };

  const setKeys = (r, kt) => {
    const K = data.K;
    const k = Math.min(Math.floor(kt), K - 1), u = kt - k;
    const off = r.u.uOff.value, cnt = r.u.uCnt.value;
    for (let j = 0; j < 4; j++) {
      const key = k - 1 + j;
      const ok = key >= 0 && key < K;
      off[j] = ok ? data.offs[key] : 0;
      cnt[j] = ok ? data.counts[key] : 0;
    }
    r.u.uU.value = u;
    // phones draw at most CAP per ring (the longest-lived come first, so the cut falls on the burst)
    const n = Math.min(data.counts[k], CAP);
    r.geo.instanceCount = n;
    // the dense burst carries less light per particle, so it reads as a flash, not a white disc
    r.u.uAlpha.value = MathUtils.clamp(16000 / Math.max(1, n), 0.2, 0.95) * r.fade;
    return n;
  };

  // Pointer: press to charge where you point, release to fire; drag to orbit; hover to stir.
  const ray = new Raycaster(), ground = new Plane(new Vector3(0, 1, 0), 0), ndc = new Vector2();
  const aim = new Vector3();
  const pointer = { x: 0, y: 0, down: false, mode: null, sx: 0, sy: 0, t: 0, lastX: 0, lastY: 0, stir: 0, over: false };
  const aimAt = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(ground, aim)) aim.set(0, 0, 0);
    const d = Math.hypot(aim.x, aim.z);
    if (d > 170) aim.multiplyScalar(170 / d);
    shared.uRayO.value.copy(ray.ray.origin); shared.uRayD.value.copy(ray.ray.direction);
  };
  const gauge = root.querySelector('[data-gauge]');
  const charge = () => 0.22 + 0.78 * MathUtils.smoothstep(clock - pointer.t, 0.08, 1.7);
  const onDown = e => {
    if (e.button !== undefined && e.button !== 0) return;
    interacted = true;
    pointer.down = true; pointer.mode = 'charge'; pointer.sx = pointer.lastX = e.clientX; pointer.sy = pointer.lastY = e.clientY; pointer.t = clock;
    aimAt(e.clientX, e.clientY);
    ctx.requestRender();
  };
  const onMove = e => {
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (pointer.down) {
      if (pointer.mode === 'charge' && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > 9) {
        pointer.mode = 'orbit';
        canvas.setPointerCapture?.(e.pointerId);
      }
      if (pointer.mode === 'orbit') {
        view.gAz -= (e.clientX - pointer.lastX) * 0.0055;
        if (e.pointerType !== 'touch') view.gPolar = MathUtils.clamp(view.gPolar - (e.clientY - pointer.lastY) * 0.004, POLAR[0], POLAR[1]);
      }
    } else if (e.pointerType === 'mouse') {
      pointer.stir = Math.min(1, pointer.stir + Math.hypot(e.clientX - pointer.lastX, e.clientY - pointer.lastY) / 60);
    }
    pointer.lastX = e.clientX; pointer.lastY = e.clientY;
    if (pointer.mode !== 'orbit') aimAt(e.clientX, e.clientY);
  };
  const onUp = () => {
    if (pointer.down && pointer.mode === 'charge') fire(aim.clone(), charge());
    pointer.down = false; pointer.mode = null;
  };
  const onCancel = () => { pointer.down = false; pointer.mode = null; };
  // Holding a finger down to charge must not bring up the browser's selection or menu.
  const onMenu = e => e.preventDefault();
  const onOver = () => { pointer.over = true; }, onLeave = () => { pointer.over = false; };
  // the foot's buttons
  const slow = root.querySelector('[data-op-slow]'), clear = root.querySelector('[data-op-clear]');
  const onSlow = () => { speed = speed === 1 ? 0.3 : 1; slow.setAttribute('aria-pressed', String(speed !== 1)); };
  const onClear = () => { runs.forEach(r => { r.active = false; r.mesh.visible = false; }); lastFire = clock; interacted = true; };
  const fireBtn = root.querySelector('[data-op-fire]');
  const onFire = () => { interacted = true; const a = Math.random() * Math.PI * 2, d = 70 * Math.random(); fire(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), 0.55 + 0.4 * Math.random()); };
  const hooks = [[canvas, 'pointerdown', onDown], [window, 'pointermove', onMove], [window, 'pointerup', onUp],
    [window, 'pointercancel', onCancel], [canvas, 'pointerenter', onOver], [canvas, 'pointerleave', onLeave],
    [canvas, 'contextmenu', onMenu], [canvas, 'selectstart', onMenu],
    [slow, 'click', onSlow], [clear, 'click', onClear], [fireBtn, 'click', onFire]].filter(h => h[0]);
  if (!reduceMotion) hooks.forEach(([t, ev, f]) => t.addEventListener(ev, f));

  let onProgress = null;
  const api = {
    scene, animated: true, turn: 0,
    onProgress: cb => { onProgress = cb; },
    async load() {
      const r = await fetch(config.model);
      if (!r.ok) throw new Error(`${config.model}: ${r.status}`);
      const total = +r.headers.get('content-length') || 0;
      const reader = r.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        if (total && onProgress) onProgress(got / total);
      }
      data = await decodeOVP(new Blob(parts));
      const tex = new DataTexture(data.packed, TEX_W, data.rows, RedIntegerFormat, UnsignedIntType);
      tex.internalFormat = 'R32UI';
      tex.minFilter = tex.magFilter = NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      shared.uPos.value = tex;
      shared.uLo.value.set(...data.lo); shared.uHi.value.set(...data.hi);
      if (reduceMotion) { fire(new Vector3(), 0.62); runs[0].kt = 16; speed = 0; }   // one still ring
      // test mode: ?opkt=<key> holds one ring at that key, for stills of the system
      const hold = testMode && new URLSearchParams(location.search).get('opkt');
      if (hold && !reduceMotion) { fire(new Vector3(), Number(new URLSearchParams(location.search).get('opc') || 0.62)); runs[0].kt = Number(hold); speed = 0; held = true; }
    },
    resize(w, h) {
      res.set(w, h);
      const a = camera.aspect;
      view.dist = holdDist || (a < 0.8 ? 760 : a < 1.2 ? 440 : 340);
      target.y = a < 0.8 ? -18 : 16;      // portrait: the ring sits higher, clear of the captions
    },
    render(cam, t, dt) {
      clock = t;
      shared.uTime.value = clock;
      // idle: the view drifts round; until the viewer joins in, a ring goes off now and then
      if (!pointer.down && !reduceMotion) view.gAz += dt * 0.03;
      view.az += (view.gAz - view.az) * (1 - Math.exp(-dt * 5));
      view.polar += (view.gPolar - view.polar) * (1 - Math.exp(-dt * 5));
      const az = view.az + api.turn * 2.5, s = Math.sin(view.polar);
      cam.position.set(target.x + view.dist * s * Math.sin(az), target.y + view.dist * Math.cos(view.polar), target.z + view.dist * s * Math.cos(az));
      cam.lookAt(target);
      cam.updateMatrixWorld();
      if (data && !reduceMotion && !runs.some(r => r.active) && clock - lastFire > (interacted ? 7 : 1.2)) {
        const a = Math.random() * Math.PI * 2, d = interacted ? 60 * Math.random() : 0;
        fire(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), interacted ? 0.5 : 0.62);
      }
      pointer.stir *= Math.exp(-dt * 2.2);
      shared.uStir.value = pointer.over ? pointer.stir : 0;

      if (data) {
        for (const r of runs) {
          if (!r.active) { r.mesh.visible = false; continue; }
          const kt = r.kt += dt * data.fps * r.rate * speed / data.step;      // its own clock, so slow motion eases in place
          if (kt >= data.K - 1) { r.active = false; r.mesh.visible = false; continue; }
          r.u.uKeyDt.value = data.step / (data.fps * r.rate * (held ? 1 : Math.max(speed, 0.05)));   // a held still keeps its streaks
          r.u.uOrigin.value.copy(r.origin); r.u.uYaw.value = r.yaw; r.u.uScale.value = r.scale; r.u.uRun.value = r.id; r.u.uCharge.value = 0;
          r.mesh.visible = setKeys(r, kt) > 0;
        }
        const charging = pointer.down && pointer.mode === 'charge';
        if (charging) {
          const c = charge();
          const { scale } = params(c);
          pending.u.uOrigin.value.copy(aim); pending.u.uYaw.value = clock * 0.6; pending.u.uScale.value = scale * (1 - 0.3 * c);
          pending.u.uCharge.value = c; pending.u.uRun.value = -3; pending.u.uKeyDt.value = 1;
          setKeys(pending, 0);
          pending.geo.instanceCount = Math.min(pending.geo.instanceCount, 14000);   // a pocket, not a lamp
          pending.u.uAlpha.value = 0.16 + 0.3 * c;
          pending.mesh.visible = true;
          if (gauge) { gauge.hidden = false; gauge.textContent = `Pressure ${Math.round(c * 100)}%`; gauge.style.transform = `translate(${pointer.x + 18}px, ${pointer.y - 30}px)`; }
        } else {
          pending.mesh.visible = false;
          if (gauge) gauge.hidden = true;
        }
        const showRet = (pointer.over || charging) && pointer.mode !== 'orbit';
        reticle.material.opacity += ((showRet ? (charging ? 0.55 : 0.18) : 0) - reticle.material.opacity) * (1 - Math.exp(-dt * 8));
        reticle.position.set(aim.x, 0.2, aim.z); reticle.scale.setScalar(charging ? 14 + 40 * charge() : 10);
      }
      renderer.render(scene, cam);
    },
    dispose() {
      hooks.forEach(([t, ev, f]) => t.removeEventListener(ev, f));
      if (gauge) gauge.hidden = true;
      shared.uPos.value?.dispose();
    }
  };
  return api;
}
