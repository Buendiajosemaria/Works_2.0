// Stamps every local CSS/JS reference in index.html with a short content hash
// (?v=1a2b3c4d), so a fresh page never runs against stale cached styles or
// scripts. GitHub Pages caches files for ten minutes; without this, the new
// HTML can arrive with last week's site.css and stage.min.js.
//
// Runs after esbuild in `npm run build`. Safe to run repeatedly.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const page = 'index.html';
const html = readFileSync(page, 'utf8');
const seen = new Map();

const out = html.replace(
  /(href|src)="(assets\/(?:css|js)\/[^"?#]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"/g,
  (_, attr, path) => {
    if (!seen.has(path)) {
      const hash = createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 8);
      seen.set(path, hash);
    }
    return `${attr}="${path}?v=${seen.get(path)}"`;
  }
);

if (out !== html) writeFileSync(page, out);
for (const [path, hash] of seen) console.log(`${hash}  ${path}`);
