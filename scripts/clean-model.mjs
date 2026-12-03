// Keep only the visible car (body + four wheels) from the Blender export; drop rig empties,
// rigid-body proxies, particle emitters, ground planes and animations, then prune the rest.
// Also straightens decals whose UVs are warped on flat faces (see `decals` below).
// Usage: node scripts/clean-model.mjs assets/models/source.glb assets/models/clean.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup } from '@gltf-transform/functions';

const [, , input, output] = process.argv;
const keep = new Set(['Body_Baked', 'WheelBL', 'WheelBR', 'WheelFL', 'WheelFR']);

// Decals that read warped on the model. The texture itself is clean; the UVs of the face
// under it are not. Each entry finds the face by the decal's patch in the texture atlas
// (seed: u0, u1, v0, v1, 0–1, v down), grows across the flat face it sits on, and replaces
// that face's UVs with one rotation + scale projection fitted to the old ones, so the decal
// keeps its proportions and position but loses the warping.
const decals = [
  { name: 'BOSS, front-left wing endplate', node: 'Body_Baked', seed: [0.968, 0.996, 0.66, 0.71], within: [0.9, 1.0, 0.55, 0.82] }
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const root = doc.getRoot();
for (const node of root.listNodes()) if (!keep.has(node.getName())) node.dispose();
for (const anim of root.listAnimations()) anim.dispose();
await doc.transform(prune(), dedup());
for (const d of decals) straighten(d);
await io.write(output, doc);
console.log('kept:', root.listNodes().map(n => n.getName()).join(', '));

function straighten({ name, node: nodeName, seed, within }) {
  const node = root.listNodes().find(n => n.getName() === nodeName);
  const prim = node && node.getMesh() && node.getMesh().listPrimitives()[0];
  if (!prim) { console.warn(`decal "${name}": node ${nodeName} not found, skipped`); return; }
  const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
  const T = idx.getCount() / 3;
  const tri = t => [idx.getScalar(3 * t), idx.getScalar(3 * t + 1), idx.getScalar(3 * t + 2)];
  const P = v => pos.getElement(v, [0, 0, 0]);
  const U = v => uv.getElement(v, [0, 0]);
  const centre = t => tri(t).map(U).reduce((s, c) => [s[0] + c[0] / 3, s[1] + c[1] / 3], [0, 0]);
  const inside = (c, b) => c[0] > b[0] && c[0] < b[1] && c[1] > b[2] && c[1] < b[3];

  const seeds = [];
  for (let t = 0; t < T; t++) if (inside(centre(t), seed)) seeds.push(t);
  if (!seeds.length) { console.warn(`decal "${name}": no faces under the seed patch, skipped`); return; }

  // Plane of the face: average normal and a point from the seed triangles.
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  let n = [0, 0, 0];
  for (const t of seeds) {
    const [a, b, c] = tri(t).map(P);
    let m = cross(sub(b, a), sub(c, a));
    if (dot(m, n) < 0) m = m.map(x => -x);
    n = n.map((x, i) => x + m[i]);
  }
  n = norm(n);
  const o = P(tri(seeds[0])[0]);
  const flat = t => tri(t).every(v => Math.abs(dot(sub(P(v), o), n)) < 0.004);

  // Grow over the flat face without crossing a UV seam out of the neighbourhood.
  const byVert = new Map();
  for (let t = 0; t < T; t++) for (const v of tri(t)) (byVert.get(v) || byVert.set(v, []).get(v)).push(t);
  const face = new Set(seeds.filter(flat)), queue = [...face];
  while (queue.length) {
    const t = queue.pop();
    for (const v of tri(t)) for (const m of byVert.get(v)) if (!face.has(m) && flat(m) && inside(centre(m), within)) { face.add(m); queue.push(m); }
  }
  const verts = [...new Set([...face].flatMap(tri))];
  if (verts.some(v => byVert.get(v).some(t => !face.has(t)))) { console.warn(`decal "${name}": face shares vertices with its neighbours, skipped`); return; }

  // 2D coordinates on the face, then a least-squares similarity fit (rotation + uniform scale,
  // with or without a mirror) from face coordinates to the old UVs.
  const e1 = norm(Math.abs(n[0]) < 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0])), e2 = cross(n, e1);
  const pts = verts.map(v => { const d = sub(P(v), o); return [dot(d, e1), dot(d, e2), ...U(v)]; });
  const fit = mirror => {
    // u = a x - s b y + tu ; v = b x + s a y + tv, where s = 1 (rotation) or -1 (mirror)
    const s = mirror ? -1 : 1, N = pts.length;
    let sx = 0, sy = 0, su = 0, sv = 0;
    for (const [x, y, u, v] of pts) { sx += x; sy += y; su += u; sv += v; }
    const mx = sx / N, my = sy / N, mu = su / N, mv = sv / N;
    let A = 0, B = 0, D = 0;
    for (const [x, y, u, v] of pts) {
      const X = x - mx, Y = y - my, Uc = u - mu, Vc = v - mv;
      A += X * Uc + s * Y * Vc; B += X * Vc - s * Y * Uc; D += X * X + Y * Y;
    }
    const a = A / D, b = B / D;
    const map = (x, y) => [a * (x - mx) - s * b * (y - my) + mu, b * (x - mx) + s * a * (y - my) + mv];
    const err = pts.reduce((e, [x, y, u, v]) => { const m = map(x, y); return e + (m[0] - u) ** 2 + (m[1] - v) ** 2; }, 0);
    return { map, err };
  };
  const best = [fit(false), fit(true)].sort((p, q) => p.err - q.err)[0];
  const before = Math.max(...pts.map(([x, y, u, v]) => { const m = best.map(x, y); return Math.hypot(m[0] - u, m[1] - v); }));
  verts.forEach((v, i) => uv.setElement(v, best.map(pts[i][0], pts[i][1])));
  console.log(`decal "${name}": ${face.size} faces straightened (largest UV shift ${(before * 100).toFixed(2)}% of the atlas)`);
}
