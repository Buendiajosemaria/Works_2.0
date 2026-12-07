// Kara Solar · Wiñajai, one stage in two halves like the film's journey: the solar boat in its
// lagoon, then, as the scroll goes on, the day goes dark and the village of Sharamentsa comes up out
// of it, point by point, from the drone survey. The film plays on the same backdrop throughout.
//  scenes/lagoon.js  the boat, water and sky, framed by the stage's camera
//  scenes/cloud.js   the village, framed by its own camera (config.cloud.camera) the same way
// Between them (config.cloud.at, a stretch of the scroll): a veil darkens the lagoon, then the
// points are revealed by a front crossing the village. Past it, only the village is drawn.
// The points answer the pointer, and a finger as it scrolls; a tap or click sends a ripple.
import { Scene, Mesh, PlaneGeometry, PerspectiveCamera, ShaderMaterial, Vector3, MathUtils } from 'three';
import { lagoon } from './lagoon.js';
import { cloudLayer } from './cloud.js';
import { placeBackdrop } from '../preview.js';

export function kara(ctx) {
  const { renderer, camera, config, root, view, reduceMotion } = ctx;
  const water = lagoon(ctx);
  const cc = config.cloud;
  const cloud = cloudLayer(cc, ctx);
  const [a0, a1] = cc.at || [0.22, 0.46];

  // The village's camera: its own framing, pulled back and centred on narrow screens like the stage's.
  const cam = new PerspectiveCamera(30, 1, 1, 1000);
  const basePos = new Vector3(...cc.camera.pos), baseLook = new Vector3(...cc.camera.look);
  const pos = new Vector3(), look = new Vector3();
  const frame = () => {
    look.copy(baseLook); look.x *= view.lookShift;
    pos.copy(basePos).sub(look).multiplyScalar(view.distance).add(look);
  };

  // The veil over the lagoon, in the page's black (written as is: no tone mapping).
  const veilMat = new ShaderMaterial({
    uniforms: { uColor: { value: new Vector3(cloud.bgOut.r, cloud.bgOut.g, cloud.bgOut.b) }, uAlpha: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; void main() { gl_FragColor = vec4(uColor, uAlpha); }',
    transparent: true, depthTest: false, depthWrite: false
  });
  const veil = new Mesh(new PlaneGeometry(2, 2), veilMat);
  veil.frustumCulled = false;
  const veilScene = new Scene();
  veilScene.add(veil);

  // The film's backdrop again, for the village's camera: the same part of the screen, at the
  // village's depth, so the points in front of it hide it as before.
  let hole = null;
  const placeHole = (w, h) => {
    const p = api.preview;
    if (!p) return;
    if (!hole) { hole = new Mesh(new PlaneGeometry(1, 1), p.material); hole.renderOrder = 10; hole.frustumCulled = false; cloud.scene.add(hole); }
    placeBackdrop(hole, cam, pos, look, cc.depth ?? 30, p.rectFor(w, h));
  };

  // Pointer, in the canvas's clip space. A finger counts while it scrolls (touchmove is passive).
  const canvas = root.querySelector('canvas');   // this opening's canvas (a fresh one each time)
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, s: 0, last: -1e9 };
  const pulse = { x: 0, y: 0, t: -1e9 };
  let now = 0;
  const toClip = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    return [((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2];
  };
  const point = (cx, cy) => {
    const [x, y] = toClip(cx, cy);
    if (mouse.s < 0.05) { mouse.sx = x; mouse.sy = y; }
    mouse.x = x; mouse.y = y; mouse.last = now;
  };
  const tap = (cx, cy) => { const [x, y] = toClip(cx, cy); pulse.x = x; pulse.y = y; pulse.t = now; point(cx, cy); };
  let mix = 0;
  const listeners = [
    ['pointermove', e => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') point(e.clientX, e.clientY); }],
    ['touchmove', e => { const t = e.touches[0]; if (t) point(t.clientX, t.clientY); }],
    ['touchstart', e => { const t = e.touches[0]; if (t) point(t.clientX, t.clientY); }],
    ['pointerdown', e => { if (mix > 0.5 && e.target.closest('.stage-pin') === root.querySelector('.stage-pin') && !e.target.closest('a, button')) tap(e.clientX, e.clientY); }]
  ];
  if (!reduceMotion) listeners.forEach(([t, f]) => addEventListener(t, f, { passive: true }));

  let bright = true;
  const api = {
    scene: water.scene, animated: true, turn: 0,
    load: () => water.load().then(() => { cloud.load().catch(err => console.error(err)); }),
    dispose() { listeners.forEach(([t, f]) => removeEventListener(t, f, { passive: true })); },
    onProgress: cb => water.onProgress(cb),
    resize(w, h) {
      water.resize(w, h);
      cam.aspect = camera.aspect;
      cam.fov = (cc.lens || [30, 38, 50])[view.lensIndex];
      const v = camera.view;
      if (v && v.enabled) cam.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height);
      else cam.clearViewOffset();
      cam.updateProjectionMatrix();
      frame();
      placeHole(w, h);
      cloud.material.uniforms.uAspect.value = w / h;
    },
    render(cam0, clock, dt, progress) {
      now += dt;
      const m = mix = reduceMotion ? 0 : MathUtils.smoothstep(progress, a0, a1);
      if (bright !== m < 0.5) { bright = m < 0.5; root.classList.toggle('stage-bright', bright); }
      water.previewMesh = api.previewMesh;
      water.turn = api.turn;

      // The lagoon, until the village has fully taken over.
      if (m < 1) water.render(cam0, clock, dt);
      if (m <= 0) return;

      // The village's camera, swaying with the pointer like the stage's.
      if (!hole) placeHole(canvas.clientWidth, canvas.clientHeight);
      const sway = cc.sway ?? 1;
      cam.position.set(pos.x + view.px * 0.5 * sway, pos.y - view.py * 0.25 * sway, pos.z);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      cloud.setTurn(api.turn);

      const u = cloud.material.uniforms;
      u.uTime.value = clock;
      u.uReveal.value = cloud.loaded ? MathUtils.smoothstep(m, 0.05, 1) : 0;
      u.uScan.value = MathUtils.smoothstep(m, 0.9, 1);
      // Pointer: follows quickly, fades out a second after the last move.
      const k = 1 - Math.exp(-dt * 10);
      mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k;
      const goal = now - mouse.last < 1.2 ? 1 : 0;
      mouse.s += (goal - mouse.s) * (1 - Math.exp(-dt * (goal ? 6 : 1.6)));
      u.uMouse.value.set(mouse.sx, mouse.sy, mouse.s * m);
      const age = now - pulse.t;
      u.uPulse.value.set(pulse.x, pulse.y, age, Math.max(0, 1 - age / 1.6));

      if (m >= 1) {
        cloud.scene.background = cloud.bg;            // the village alone: clear to the page's black
        renderer.setRenderTarget(null);
        renderer.render(cloud.scene, cam);
        cloud.scene.background = null;
        return;
      }
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.clearDepth();
      veilMat.uniforms.uAlpha.value = MathUtils.smoothstep(m, 0, 0.7);
      renderer.render(veilScene, cam);
      renderer.render(cloud.scene, cam);
      renderer.autoClear = true;
    }
  };
  return api;
}
