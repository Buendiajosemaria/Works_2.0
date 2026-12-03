// Kara Solar boat, step 2 of 2: welded parts -> web GLB.
//   node scripts/boat.mjs build/boat assets/models/boat-raw.glb
//   gltf-transform meshopt assets/models/boat-raw.glb assets/models/boat.glb
// Each part is simplified on its own (absolute error, so tiny dense parts collapse and the hull keeps
// its lines), then parts are merged per material class with creased normals.
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import { BufferGeometry, BufferAttribute } from 'three';
import { toCreasedNormals, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const [,, base, out] = process.argv;
const read = (ext, T) => { const b = fs.readFileSync(`${base}.${ext}.bin`); return new T(b.buffer, b.byteOffset, b.byteLength / T.BYTES_PER_ELEMENT); };
const P = read('pos', Float32Array), F = read('idx', Uint32Array), C = read('cls', Uint8Array), K = read('cmp', Uint16Array), UV = read('uv', Float32Array);
await MeshoptSimplifier.ready;

// name, error in metres, crease angle
const CLASSES = [
  ['hull', 0.0025, 40], ['canopy', 0.003, 40], ['metal', 0.002, 40], ['panel', 0.002, 30],
  ['seat', 0.002, 45], ['motor', 0.0025, 40], ['fitting', 0.003, 40]
];

const parts = new Map();
for (let f = 0; f < K.length; f++) { const k = K[f]; if (!parts.has(k)) parts.set(k, []); parts.get(k).push(f); }

const perClass = CLASSES.map(() => ({ pos: [], uv: [] }));
let before = 0, after = 0;
for (const faces of parts.values()) {
  const cls = C[faces[0]];
  const remap = new Map(), pos = [], uv = [], idx = [];
  for (const f of faces) for (let j = 0; j < 3; j++) {
    const v = F[f * 3 + j];
    if (!remap.has(v)) { remap.set(v, pos.length / 3); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); uv.push(UV[v * 2], UV[v * 2 + 1]); }
    idx.push(remap.get(v));
  }
  let ind = new Uint32Array(idx);
  before += ind.length / 3;
  if (ind.length > 300) {
    const [r] = MeshoptSimplifier.simplify(ind, new Float32Array(pos), 3, 0, CLASSES[cls][1], ['ErrorAbsolute', 'Prune']);
    ind = r;
  }
  after += ind.length / 3;
  const o = perClass[cls];
  for (const v of ind) { o.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); o.uv.push(uv[v * 2], uv[v * 2 + 1]); }
}

const doc = new Document();
const buf = doc.createBuffer();
const scene = doc.createScene('boat');
const group = doc.createNode('KaraSolarBoat');
scene.addChild(group);
CLASSES.forEach(([name, , crease], i) => {
  const o = perClass[i]; if (!o.pos.length) return;
  let g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(o.pos), 3));
  if (name === 'panel') g.setAttribute('uv', new BufferAttribute(new Float32Array(o.uv), 2));
  g = toCreasedNormals(g, crease * Math.PI / 180);
  g = mergeVertices(g, 1e-5);
  const acc = (a, type) => doc.createAccessor().setType(type).setArray(a.array.constructor === Float32Array ? a.array : new Float32Array(a.array)).setBuffer(buf);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc(g.attributes.position, 'VEC3'))
    .setAttribute('NORMAL', acc(g.attributes.normal, 'VEC3'))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(g.index.array)).setBuffer(buf))
    .setMaterial(doc.createMaterial(name));
  if (g.attributes.uv) prim.setAttribute('TEXCOORD_0', acc(g.attributes.uv, 'VEC2'));
  group.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  console.log(name, g.index.count / 3, 'tris', g.attributes.position.count, 'verts');
});
console.log('triangles', before, '->', after);
await new NodeIO().write(out, doc);
