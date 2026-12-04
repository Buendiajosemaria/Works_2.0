// Real-time 3D stages, one per main 3D project. Each boots when it comes within a screen or so
// of the viewport, so the page opens on the showreel without paying for three WebGL scenes.
// Build: npm run build  ->  assets/js/stage.min.js
import { runStage } from './rig.js';
import { aston } from './scenes/aston.js';
import { chair } from './scenes/chair.js';
import { lagoon } from './scenes/lagoon.js';
import { xo } from './scenes/xo.js';
import { cloud } from './scenes/cloud.js';

const SCENES = {
  smoke: Object.assign(aston, { antialias: false }),
  studio: Object.assign(chair, { antialias: true, alpha: true }),
  still: Object.assign(xo, { antialias: true, alpha: true }),
  lagoon: Object.assign(lagoon, { antialias: true, alpha: true, maxDpr: 1.5 }),
  cloud: Object.assign(cloud, { antialias: false, alpha: true })
};

const boot = root => {
  if (root.dataset.booted) return;
  root.dataset.booted = '1';
  const factory = SCENES[root.dataset.scene];
  if (factory) runStage(root, factory);
};

const roots = [...document.querySelectorAll('[data-stage]')];
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { boot(e.target); io.unobserve(e.target); }
  }, { rootMargin: '120% 0px' });
  roots.forEach(r => io.observe(r));
} else roots.forEach(boot);
