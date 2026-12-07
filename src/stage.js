// Real-time 3D stages, one per main 3D project.
// Build: npm run build  ->  assets/js/stage.min.js
import { runStage } from './rig.js';
import { aston } from './scenes/aston.js';
import { chair } from './scenes/chair.js';
import { xo } from './scenes/xo.js';
import { kara } from './scenes/kara.js';
import { overpressure } from './scenes/overpressure.js';

const SCENES = {
  smoke: Object.assign(aston, { antialias: false }),
  studio: Object.assign(chair, { antialias: true, alpha: true }),
  still: Object.assign(xo, { antialias: true, alpha: true }),
  kara: Object.assign(kara, { antialias: true, alpha: true, maxDpr: 1.5 }),   // the boat, then the village
  pressure: Object.assign(overpressure, { antialias: false, maxDpr: 1.75 })    // the smoke study
};

// Each project is collapsed until the visitor opens it (site.js), and only the open one runs: it
// boots on 'stage:open' and is disposed on 'stage:close', so a phone never holds more than one
// WebGL context.
const runs = new Map();
const open = root => {
  if (runs.has(root)) return;
  const factory = SCENES[root.dataset.scene];
  if (factory) runs.set(root, runStage(root, factory));
};
const close = root => { runs.get(root)?.dispose(); runs.delete(root); };
for (const root of document.querySelectorAll('[data-stage]')) {
  root.addEventListener('stage:open', () => open(root));
  root.addEventListener('stage:close', () => close(root));
  if (root.classList.contains('is-open')) open(root);
}
