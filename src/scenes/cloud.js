// Kara Solar, the map: Sharamentsa as the drone survey saw it, 426k points in their own colours
// (assets/models/sharamentsa.bin, from scripts/lidar.py), seen at an angle from above. A scan line
// sweeps the village slowly, as on the opening flyover. The film plays on the backdrop behind.
import { Scene, Color, Group, Points, BufferGeometry, BufferAttribute, ShaderMaterial, NoToneMapping } from 'three';

export function cloud(ctx) {
  const { renderer, camera, config, dpr, small, reduceMotion } = ctx;
  renderer.toneMapping = NoToneMapping;     // the points keep the photos' own colours
  camera.far = 1000;                        // the village is seen from far up; the film's backdrop is further still

  const bg = new Color(config.background || '#0a0a0a');
  const scene = new Scene();
  scene.background = bg;
  const subject = new Group();              // turned gently by the scroll
  subject.rotation.y = (config.yaw || 0) * Math.PI / 180;
  scene.add(subject);
  const base = subject.rotation.y;

  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSize: { value: (config.pointSize || 1.6) * dpr }, uBg: { value: bg },
      uFade: { value: config.fade || [40, 80] }
    },
    vertexShader: /* glsl */`
      attribute vec3 aColor;
      uniform float uTime, uSize;
      uniform vec2 uFade;
      varying vec3 vColor;
      varying float vGlow, vFog;
      void main() {
        // the scan: a band crossing the village along its length every ~16 s, a soft trail behind it
        float s = position.x * 0.5 + 0.5;
        float band = fract(uTime / 16.0) * 1.3 - 0.15;
        float d = s - band;
        vGlow = exp(-d * d / 0.00035) + 0.35 * exp(-max(-d, 0.0) * 14.0) * step(d, 0.0);
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * 34.0 / -mv.z, 1.0, 5.0 * uSize);
        vFog = smoothstep(uFade.x, uFade.y, -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uBg;
      varying vec3 vColor;
      varying float vGlow, vFog;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        if (dot(q, q) > 0.25) discard;
        vec3 c = vColor * (1.12 + vGlow * 0.9) + vec3(0.55, 0.92, 1.0) * vGlow * 0.28;
        gl_FragColor = vec4(mix(c, uBg, vFog), 1.0);
      }`
  });

  let progressCb = null;
  const load = async () => {
    const res = await fetch(config.model);
    if (!res.ok) throw new Error(`${config.model}: ${res.status}`);
    const total = +res.headers.get('content-length') || 0;
    let buf;
    if (res.body && total && progressCb) {
      const reader = res.body.getReader(), parts = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; progressCb(got / total); }
      buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
      buf = buf.buffer;
    } else buf = await res.arrayBuffer();
    const head = new DataView(buf);
    if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== 'PTC1') throw new Error('not a PTC1 point file');
    const n = head.getUint32(4, true);
    const scale = [head.getFloat32(8, true), head.getFloat32(12, true), head.getFloat32(16, true)];
    const pos = new Int16Array(buf, 20, n * 3);
    const col = new Uint8Array(buf, 20 + n * 6, n * 3);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3, true));
    g.setAttribute('aColor', new BufferAttribute(col, 3, true));
    // points are shuffled in the file, so a prefix is an even sample: phones draw 60%
    g.setDrawRange(0, small ? Math.floor(n * 0.6) : n);
    g.boundingSphere = null;
    const pts = new Points(g, material);
    pts.scale.set(scale[0], scale[1] * (config.relief || 3), scale[2]);
    pts.frustumCulled = false;
    subject.add(pts);
  };

  const api = {
    scene, animated: !reduceMotion, load, onProgress: cb => { progressCb = cb; }, turn: 0,
    resize() {},
    render(camera, clock) {
      subject.rotation.y = base + api.turn;
      material.uniforms.uTime.value = clock;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  };
  return api;
}
