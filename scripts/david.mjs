// Pack the David head scan for the ASCII cards: weld, centre, scale to unit height, turn it to face
// +z, and write positions as int16 and indices as uint16 (assets/models/david-head.bin, ~50 KB).
// Source: SMK – Statens Museum for Kunst / Scan the World, CC0; optimised by Thomas Flynn (CC BY 4.0).
// Usage: node scripts/david.mjs <input.glb> assets/models/david-head.bin [yawDegrees]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld } from '@gltf-transform/functions';
import fs from 'fs';

const [, , input, output, yawArg = '0'] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
await doc.transform(weld());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION').getArray();
const idx = prim.getIndices().getArray();
const n = pos.length / 3;

// The scan is Y-up in millimetres. Centre on x/z, feet of the bust at y = 0, height 1.
let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[3 * i + k]); max[k] = Math.max(max[k], pos[3 * i + k]); }
const h = max[1] - min[1], cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
const yaw = Number(yawArg) * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw);
const out = new Float32Array(n * 3);
let r = 0;
for (let i = 0; i < n; i++) {
  const x = (pos[3 * i] - cx) / h, y = (pos[3 * i + 1] - min[1]) / h - 0.5, z = (pos[3 * i + 2] - cz) / h;
  out[3 * i] = x * c + z * s; out[3 * i + 1] = y; out[3 * i + 2] = -x * s + z * c;
  r = Math.max(r, Math.abs(out[3 * i]), Math.abs(out[3 * i + 1]), Math.abs(out[3 * i + 2]));
}
// int16 positions scaled by r, uint16 indices; header: magic, vertex count, triangle count, scale
const tris = idx.length / 3;
const buf = Buffer.alloc(16 + n * 6 + tris * 6);
buf.write('DAV1', 0); buf.writeUInt32LE(n, 4); buf.writeUInt32LE(tris, 8); buf.writeFloatLE(r, 12);
for (let i = 0; i < n * 3; i++) buf.writeInt16LE(Math.round(out[i] / r * 32767), 16 + i * 2);
for (let i = 0; i < idx.length; i++) buf.writeUInt16LE(idx[i], 16 + n * 6 + i * 2);
fs.writeFileSync(output, buf);
console.log(`${n} vertices, ${tris} triangles, ${(buf.length / 1024).toFixed(1)} KB -> ${output}`);
