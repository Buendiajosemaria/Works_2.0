// AUDITIVA, told with its renders (the 3D scene is lost). Pinned scroll section:
//  1. the driftwood overgrows as you scroll, in Unreal's lighting-only pass (on black, like the page);
//  2. a wipe, left to right, reveals the final colour render of the same frame (the two passes are
//     frame-matched); the captions blend by difference, so they read on either side of the wipe;
//  3. the TouchDesigner side: a window with the live network playing the sequence;
//  4. the title and a round button into the film.
// Frames: assets/seq/auditiva/{l,c}00..71.webp, extracted from the renders at matching times.
(() => {
  const root = document.querySelector('[data-auditiva]');
  if (!root) return;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = root.querySelector('.aud-canvas');
  const boxed = !!canvas.closest('.stage-film');          // round 12: the wipe plays in the film's box
  const g = canvas.getContext('2d');
  const split = root.querySelector('.aud-split');
  const win = root.querySelector('.aud-window');
  const winVideo = win.querySelector('video');
  const disc = root.querySelector('.disc');
  const discVideo = disc.querySelector('video');
  const steps = [...root.querySelectorAll('[data-aud-step]')];
  const bar = root.querySelector('[data-aud-progress]');
  const N = 72, DIR = 'assets/seq/auditiva/';
  const CLAY = '#0a0a0a', COLOUR = 'rgb(212,212,212)';
  const frames = { l: new Array(N), c: new Array(N) };

  // Load coarse to fine: every 8th frame first, so the scrub works early and sharpens as it loads.
  let started = false, gen = 0;
  const load = () => {
    if (started) return; started = true;
    const mine = ++gen;
    const order = [];
    for (const stepSize of [8, 4, 2, 1]) for (let i = 0; i < N; i += stepSize) if (!order.includes(i)) order.push(i);
    if (reduceMotion) order.splice(0, order.length, N - 1);
    let k = 0, inflight = 0;
    const next = () => {
      while (inflight < 6 && k < order.length) {
        const i = order[k++];
        for (const pass of ['l', 'c']) {
          inflight++;
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => { if (mine !== gen) return; frames[pass][i] = img; inflight--; draw(); next(); };
          img.onerror = () => { if (mine !== gen) return; inflight--; next(); };
          img.src = `${DIR}${pass}${String(i).padStart(2, '0')}.webp`;
        }
      }
    };
    next();
    winVideo.src = winVideo.dataset.src;
    discVideo.src = discVideo.dataset.src;
  };
  const nearest = (pass, i) => {
    const f = frames[pass];
    for (let d = 0; d < N; d++) { if (f[i - d]) return f[i - d]; if (f[i + d]) return f[i + d]; }
    return null;
  };

  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  };

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let target = 0, progress = 0, raf = 0, visible = false;
  const state = { frame: 0, wipe: 0, win: 0, end: 0 };

  function draw() {
    if (!W) return;
    const p = reduceMotion ? 1 : progress;
    state.frame = Math.round(smooth(0, 0.52, p) * (N - 1));
    state.wipe = smooth(0.2, 0.5, p);           // 0: all lighting pass, 1: all colour
    state.win = smooth(0.56, 0.66, p);
    state.end = smooth(0.8, 0.9, p);

    const cw = canvas.width, ch = canvas.height;
    const sx = Math.round(cw * state.wipe);         // the wipe travels left to right: colour behind it
    // Fit: cover on wide screens, a little wider than the screen on tall ones (the ground colours
    // around the frame match each pass, so the edges do not show).
    // In the film's box (round 12) the canvas is its own size; full-bleed, it is taller than the
    // screen by the crawl (site.js), so it lays out in its screen-sized top.
    const ch0 = boxed ? ch : Math.max(1, ch - (+root.dataset.crawl || 0) * dpr);
    const fa = 16 / 9, ca = cw / ch0;
    let fw, fh;
    if (ca >= fa * 0.85) { fw = Math.max(cw, ch0 * fa); fh = fw / fa; }
    else { fw = cw * 1.25; fh = fw / fa; }
    // Full-bleed, the render steps back and up late in the piece to make room for the window.
    const shrink = boxed ? 1 : 1 - 0.18 * state.win;
    fw *= shrink; fh *= shrink;
    const fx = (cw - fw) / 2, fy = (ch0 - fh) / 2 - (boxed ? 0 : ch0 * 0.08 * state.win);
    // Grounds: black for the lighting pass; for the colour pass the render's own backdrop, lighter
    // toward its top centre, so the edge of the frame does not show when it steps back.
    g.fillStyle = CLAY; g.fillRect(sx, 0, cw - sx, ch);
    const bg = g.createRadialGradient(fx + fw / 2, fy + fh * 0.1, 0, fx + fw / 2, fy + fh * 0.1, fw * 0.62);
    bg.addColorStop(0, 'rgb(226,226,226)'); bg.addColorStop(1, COLOUR);
    g.fillStyle = bg; g.fillRect(0, 0, sx, ch);
    const clay = nearest('l', state.frame), col = nearest('c', state.frame);
    if (clay && sx < cw) { g.save(); g.beginPath(); g.rect(sx, 0, cw - sx, ch); g.clip(); g.drawImage(clay, fx, fy, fw, fh); g.restore(); }
    if (col && sx > 0) { g.save(); g.beginPath(); g.rect(0, 0, sx, ch); g.clip(); g.drawImage(col, fx, fy, fw, fh); g.restore(); }

    // DOM layers follow the same timeline.
    const showSplit = state.wipe > 0.001 && state.wipe < 0.999;
    split.style.transform = `translate3d(${(sx / dpr).toFixed(1)}px,0,0)`;
    split.classList.toggle('is-on', showSplit);
    root.classList.toggle('is-light', state.wipe > 0.5);
    win.style.setProperty('--in', state.win.toFixed(3));
    disc.style.setProperty('--end', state.end.toFixed(3));
    const i = Math.min(steps.length - 1, Math.floor(p * steps.length + 0.0001));
    steps.forEach((el, n) => el.classList.toggle('is-active', n === i));
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (winVideo.src && visible && !reduceMotion) {
      const on = boxed || state.win > 0.05;                // in its own window it plays throughout
      if (on && winVideo.paused) winVideo.play().catch(() => {});
      else if (!on && !winVideo.paused) winVideo.pause();
    }
  }

  const frame = () => {
    raf = 0;
    progress += (target - progress) * 0.18;
    if (Math.abs(target - progress) < 0.0005) progress = target;
    draw();
    if (progress !== target) raf = requestAnimationFrame(frame);
  };
  const pin = root.querySelector('.aud-pin');
  const readScroll = () => {
    const r = root.getBoundingClientRect();
    const travel = r.height - pin.offsetHeight;         // the pinned stretch (the pin is taller by its crawl)
    target = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
    if (!raf && visible) raf = requestAnimationFrame(frame);
  };

  // Runs only between 'stage:open' and 'stage:close' (site.js sends them as it comes near and goes
  // away): nothing loads or plays before, and closing lets go of the frames and the videos.
  let awake = !root.hasAttribute('data-collapsible');
  if (awake) load();
  const release = () => {
    gen++; started = false;
    frames.l.fill(undefined); frames.c.fill(undefined);
    for (const v of [winVideo, discVideo]) { v.pause(); v.removeAttribute('src'); v.load(); }
    g.clearRect(0, 0, canvas.width, canvas.height);
  };
  // It may load while still a strip (the next one up): it only draws and plays once opened.
  const opened = () => !root.hasAttribute('data-collapsible') || root.classList.contains('is-open');
  let inView = false;
  const update = () => {
    visible = inView && awake && opened();
    if (visible) { resize(); readScroll(); if (discVideo.src && !reduceMotion) discVideo.play().catch(() => {}); }
    else { winVideo.pause(); discVideo.pause(); }
  };
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; update(); }).observe(root);
  root.addEventListener('stage:open', () => { awake = true; load(); update(); });
  root.addEventListener('stage:close', () => { awake = false; update(); release(); });
  root.addEventListener('stage:shown', update);
  root.addEventListener('stage:hidden', update);
  if (!reduceMotion) addEventListener('scroll', readScroll, { passive: true });
  new ResizeObserver(resize).observe(canvas);
  window.__auditiva = { set: p => { target = progress = p; draw(); }, state };
})();
