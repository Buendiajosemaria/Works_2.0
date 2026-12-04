// Kara Solar, the map: Sharamentsa as the drone survey saw it, 426k points in their own colours
// (assets/models/sharamentsa.bin, from scripts/lidar.py), seen at an angle from above. Used as the
// second half of the Kara Solar stage (scenes/kara.js): the boat gives way to it on the scroll.
//  reveal  a front crosses the village and the points light up as it passes (0: none, 1: all)
//  scan    once revealed, a scan line sweeps the village slowly, as on the opening flyover
//  pointer the cursor (or a finger, while it scrolls) parts the points and lights them; a tap or a
//          click sends a ripple out through them
import { Scene, Color, Group, Points, BufferGeometry, BufferAttribute, ShaderMaterial, Vector3, Vector4 } from 'three';

export function cloudLayer(cfg, { dpr, small }) {
  const bg = new Color(cfg.background || '#0a0a0a');
  const bgOut = bg.clone().convertLinearToSRGB();      // the shader writes straight to the screen
  const scene = new Scene();
  const subject = new Group();
  subject.rotation.y = (cfg.yaw || 0) * Math.PI / 180;
  scene.add(subject);
  const base = subject.rotation.y;

  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSize: { value: (cfg.pointSize || 1.6) * dpr },
      uBg: { value: new Vector3(bgOut.r, bgOut.g, bgOut.b) }, uFade: { value: cfg.fade || [40, 80] },
      uReveal: { value: 0 }, uScan: { value: 0 }, uAspect: { value: 1 },
      uMouse: { value: new Vector3(0, 0, 0) },          // pointer in clip space, strength
      uPulse: { value: new Vector4(0, 0, 0, 0) }        // ripple: clip xy, age (s), strength
    },
    vertexShader: /* glsl */`
      attribute vec3 aColor;
      uniform float uTime, uSize, uReveal, uScan, uAspect;
      uniform vec2 uFade;
      uniform vec3 uMouse;
      uniform vec4 uPulse;
      varying vec3 vColor;
      varying float vGlow, vFog;
      float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      void main() {
        float s = position.x * 0.5 + 0.5;               // along the village's length
        // the reveal: a ragged front, points light up as it reaches them
        float r = s + hash(float(gl_VertexID)) * 0.22 - (uReveal * 1.45 - 0.25);
        if (r > 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        float lit = exp(-r * r / 0.0025) * (1.0 - uScan);
        // the scan: a band crossing every ~16 s, a soft trail behind it
        float band = fract(uTime / 16.0) * 1.3 - 0.15;
        float d = s - band;
        float scan = exp(-d * d / 0.00035) + 0.35 * exp(-max(-d, 0.0) * 14.0) * step(d, 0.0);
        vGlow = scan * uScan + lit * 1.6;
        vColor = aColor;

        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec4 clip = projectionMatrix * mv;
        vec2 ndc = clip.xy / clip.w;
        vec2 k = vec2(uAspect, 1.0);
        // the pointer parts the points around it, with a little turn
        vec2 dm = (ndc - uMouse.xy) * k;
        float rm = length(dm);
        float f = uMouse.z * exp(-rm * rm / 0.03);
        vec2 dir = dm / (rm + 1e-3);
        // the ripple: a ring running outward from a tap
        vec2 dq = (ndc - uPulse.xy) * k;
        float rq = length(dq);
        float ring = uPulse.w * exp(-pow(rq - uPulse.z * 1.1, 2.0) / 0.006);
        // (soft at the very centre, so it parts the canopy rather than punching a hole in it)
        vec2 push = (dir * 0.055 * smoothstep(0.0, 0.14, rm) + vec2(-dir.y, dir.x) * 0.012) * f + dq / (rq + 1e-3) * ring * 0.035;
        clip.xy += push / k * clip.w;
        vGlow += f * 1.1 + ring;
        gl_Position = clip;
        gl_PointSize = clamp(uSize * 34.0 / -mv.z, 1.0, 5.0 * uSize) * (1.0 + f * 0.5 + ring * 0.4);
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

  const load = async () => {
    const res = await fetch(cfg.model);
    if (!res.ok) throw new Error(`${cfg.model}: ${res.status}`);
    const buf = await res.arrayBuffer();
    const head = new DataView(buf);
    if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== 'PTC1') throw new Error('not a PTC1 point file');
    const n = head.getUint32(4, true);
    const scale = [head.getFloat32(8, true), head.getFloat32(12, true), head.getFloat32(16, true)];
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Int16Array(buf, 20, n * 3), 3, true));
    g.setAttribute('aColor', new BufferAttribute(new Uint8Array(buf, 20 + n * 6, n * 3), 3, true));
    // points are shuffled in the file, so a prefix is an even sample: phones draw 60%
    g.setDrawRange(0, small ? Math.floor(n * 0.6) : n);
    const pts = new Points(g, material);
    pts.scale.set(scale[0], scale[1] * (cfg.relief || 3), scale[2]);
    pts.frustumCulled = false;
    subject.add(pts);
    layer.loaded = true;
  };

  const layer = {
    scene, material, bg, bgOut, loaded: false, load,
    setTurn(t) { subject.rotation.y = base + t; }
  };
  return layer;
}
