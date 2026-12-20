// Shared runner for the scroll-driven 3D stages: renderer, one fixed framing per stage, chapters,
// progress and visibility. Since round 12 the model plays in a small window at the lower right of
// its project (.stage-model; the film is a page element, site.js): `box` in the stage's JSON holds
// the framing for that window.
// The camera holds still: scrolling turns the model gently (`turn`, degrees in total across the
// whole section) and the pointer adds a small sway. No camera moves, no close-ups: the web
// versions of the models do not hold up to them.
// Each scene module (scenes/*.js) builds its own world and renders it; this file drives it.
import { WebGLRenderer, PerspectiveCamera, Vector3, SRGBColorSpace, Timer, MathUtils } from 'three';

export function runStage(root, sceneFactory) {
  const canvas = root.querySelector('canvas');
  const status = root.querySelector('[data-stage-status]');
  const chapters = [...root.querySelectorAll('[data-chapter]')];
  const progressBar = root.querySelector('[data-stage-progress]');
  const config = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  // In a window (the model's, or the centre slot for a live piece) the canvas is its own size, and
  // the window's framing replaces the full-screen one. In the model's window the scene is a
  // diorama (src/diorama.js): a transparent canvas over the film, its floor fading to a disc.
  const boxed = !!canvas.closest('.stage-model, .stage-film');
  const diorama = !!canvas.closest('.stage-model');
  if (boxed && config.box) for (const [k, v] of Object.entries(config.box)) {
    config[k] = v && typeof v === 'object' && !Array.isArray(v) && config[k] ? { ...config[k], ...v } : v;
  }
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 719px)').matches;
  const testMode = /[?&]smoke=hi\b/.test(location.search);     // test mode: no easing, top quality

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: !!sceneFactory.antialias, alpha: !!sceneFactory.alpha || diorama, powerPreference: 'high-performance' });
    if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 needed');
  } catch (err) {
    root.classList.add('is-fallback');
    return { dispose() {} };
  }
  // Everything this run hooks into the page, so closing the stage can undo it.
  const cleanups = [];
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
  let disposed = false;
  // Test mode renders at the screen's full pixel ratio (poster captures at 2×).
  const dpr = testMode ? devicePixelRatio : Math.min(devicePixelRatio, small ? 1.5 : sceneFactory.maxDpr || 1.75);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  if (diorama) renderer.setClearColor(0x000000, 0);

  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  // `view`: this screen's framing (pull-back, look shift, lens slot) and the eased pointer, for
  // scenes that frame a second camera the same way (scenes/kara.js).
  const view = { distance: 1, lookShift: 1, lensIndex: 0, px: 0, py: 0 };
  const ctx = { root, renderer, camera, config, dpr, small, reduceMotion, testMode, view, diorama, requestRender: () => requestRender() };
  const world = sceneFactory(ctx);

  // One framing per stage.
  const basePos = new Vector3(...config.camera.pos), baseLook = new Vector3(...config.camera.look);
  const turn = MathUtils.degToRad(config.turn ?? 7);

  if (testMode) (window.__stages = window.__stages || {})[root.id] = { world, camera, ctx };

  // A project can start (load, compile) while it is still a strip, so it's ready the moment it
  // opens (site.js): until then it draws nothing and its film stays paused.
  const shown = () => !root.hasAttribute('data-collapsible') || root.classList.contains('is-open');
  const timer = new Timer();
  let ready = false;
  world.load().then(() => {
    if (disposed) return;
    ready = true;
    if (!shown()) { try { renderer.compile(world.scene, camera); } catch (err) { /* compiled on first draw instead */ } }
    root.classList.add('is-ready');
    if (status) status.textContent = '';
    requestRender();
  }, err => {
    if (disposed) return;
    console.error(err);
    root.classList.add('is-fallback');
  });
  if (world.onProgress && status) world.onProgress(p => { status.textContent = `Loading model ${Math.round(p * 100)}%`; });

  // Scroll progress through the pinned section, eased toward the target each frame.
  let target = 0, progress = 0, pointerX = 0, pointerY = 0, px = 0, py = 0;
  const pin = root.querySelector('.stage-pin');
  const readScroll = () => {
    const r = root.getBoundingClientRect();
    const travel = r.height - pin.offsetHeight;        // the pinned stretch (the pin is taller by its crawl)
    target = travel > 0 ? MathUtils.clamp(-r.top / travel, 0, 1) : 0;
    requestRender();
  };
  if (!reduceMotion) {
    on(window, 'scroll', readScroll, { passive: true });
    on(window, 'pointermove', e => {
      pointerX = e.clientX / innerWidth - 0.5;
      pointerY = e.clientY / innerHeight - 0.5;
      if (visible) requestRender();
    }, { passive: true });
  }

  let distance = 1, lookShift = 1, converge = 16;
  const lens = config.lens || [30, 38, 50];
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    // The canvas is taller than the screen by the crawl (site.js). The framing is designed for the
    // screen-sized top of it; the extra strip below shows more of the floor as the stage crawls up.
    const frameH = boxed ? h : Math.max(1, h - (+root.dataset.crawl || 0));
    camera.aspect = w / frameH;
    if (frameH < h) camera.setViewOffset(w, frameH, 0, 0, w, h); else camera.clearViewOffset();
    // Narrow screens: wider lens, camera further back, subject centred, so it stays in frame.
    const a = camera.aspect;
    view.lensIndex = a < 0.8 ? 2 : a < 1.2 ? 1 : 0;
    camera.fov = lens[view.lensIndex];
    distance = view.distance = a < 0.8 ? 1.55 : a < 1.2 ? 1.2 : 1;
    lookShift = view.lookShift = a < 0.8 ? 0 : a < 1.2 ? 0.5 : 1;
    camera.updateProjectionMatrix();
    framing(pos, look);
    world.resize(w, h);
    converge = 16;
    requestRender();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  cleanups.push(() => ro.disconnect());

  // Animate only while the stage is on screen and the tab is visible.
  let visible = false, raf = 0;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) requestRender();
  });
  io.observe(root);
  cleanups.push(() => io.disconnect());
  on(document, 'visibilitychange', () => { if (!document.hidden) requestRender(); });
  function requestRender() {
    if (!raf && visible && shown() && !document.hidden && !disposed) raf = requestAnimationFrame(frame);
  }
  // Opened or folded back (site.js): lay out again for the new size, then draw or stop.
  on(root, 'stage:shown', () => { readScroll(); resize(); converge = 16; requestRender(); });

  const pos = new Vector3(), look = new Vector3();
  // The framing for this screen shape (narrow screens pull back and centre the subject).
  function framing(p, l) {
    l.copy(baseLook); l.x *= lookShift;
    p.copy(basePos).sub(l).multiplyScalar(distance).add(l);
  }
  framing(pos, look);
  let lastChapter = -1, clock = world.clockStart || 0;
  function frame() {
    raf = 0;
    timer.update();
    const dtRaw = timer.getDelta();
    const dt = Math.min(dtRaw, 0.1);
    if (!reduceMotion) clock += dt;
    if (world.adapt && !testMode) world.adapt(dtRaw * 1000);

    progress = testMode ? target : progress + (target - progress) * (1 - Math.exp(-dt * 6));
    px += (pointerX - px) * (1 - Math.exp(-dt * 3));
    py += (pointerY - py) * (1 - Math.exp(-dt * 3));
    view.px = px; view.py = py;
    const sway = config.sway ?? 1;
    camera.position.set(pos.x + px * 0.5 * sway, pos.y - py * 0.25 * sway, pos.z);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    world.turn = reduceMotion ? 0 : (progress - 0.5) * turn;

    world.render(camera, clock, dt, progress);

    const i = Math.min(chapters.length - 1, Math.floor(progress * chapters.length + 0.0001));
    if (i !== lastChapter) {
      chapters.forEach((el, n) => el.classList.toggle('is-active', n === i));
      root.classList.toggle('is-last', i === chapters.length - 1);
      lastChapter = i;
    }
    if (progressBar) progressBar.style.transform = `scaleX(${progress})`;

    const settling = Math.abs(target - progress) > 0.0005 || Math.abs(pointerX - px) + Math.abs(pointerY - py) > 0.002;
    if (settling || !ready) converge = 16;
    if (ready && !reduceMotion && world.animated) requestRender();   // smoke and water keep moving
    else if (converge-- > 0) requestRender();
  }

  readScroll();
  resize();

  // Closing the stage (site.js collapses it): stop, unhook, and give the GPU memory back. A lost
  // context can't be revived, so the next opening gets a fresh canvas.
  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf); raf = 0;
      cleanups.forEach(f => f());
      world.dispose?.();
      renderer.dispose();
      renderer.forceContextLoss();
      root.classList.remove('is-ready', 'is-last');
      chapters.forEach((el, n) => el.classList.toggle('is-active', n === 0));
      if (progressBar) progressBar.style.transform = '';
      if (status) status.textContent = 'Loading model';
      canvas.replaceWith(canvas.cloneNode(false));
      if (testMode && window.__stages) delete window.__stages[root.id];
    }
  };
}
