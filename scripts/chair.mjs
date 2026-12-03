// Andrea Lounge Chair: the delivery GLB -> web GLB.
//   node scripts/chair.mjs Andrea_Chair.glb build/chair-clean.glb
//   gltf-transform optimize build/chair-clean.glb assets/models/chair.glb --compress meshopt --texture-compress webp --texture-size 1024
// Drops the render set (frosted-glass panel, three backdrop planes) and the fabric's transmission
// (a Cycles trick that would cost an extra pass in the browser). Keeps sheen for the textile.
// Sets the frame to red.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const [,, src, out] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
for (const n of root.listNodes()) {
  if (/^(Cube|Plane)/.test(n.getName())) n.dispose();
}
for (const m of root.listMaterials()) {
  for (const e of m.listExtensions()) {
    const name = e.extensionName;
    const describe = JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('_') && typeof e[k] !== 'function').slice(0, 0)));
    if (name === 'KHR_materials_transmission') {
      console.log(m.getName(), 'transmission', e.getTransmissionFactor(), '-> removed');
      m.setExtension(name, null);
    } else if (name === 'KHR_materials_clearcoat') {
      console.log(m.getName(), 'clearcoat', e.getClearcoatFactor(), 'rough', e.getClearcoatRoughnessFactor());
    } else if (name === 'KHR_materials_sheen') {
      console.log(m.getName(), 'sheen', e.getSheenColorFactor(), 'rough', e.getSheenRoughnessFactor());
    } else if (name === 'KHR_materials_specular') {
      console.log(m.getName(), 'specular', e.getSpecularFactor(), e.getSpecularColorFactor());
    } else if (name === 'KHR_materials_ior') {
      console.log(m.getName(), 'ior', e.getIOR());
    }
    void describe;
  }
}
// The frame is lacquered red like the upholstery (the delivery file had it blue).
for (const m of root.listMaterials()) if (/^Legs/.test(m.getName())) m.setBaseColorFactor([0.2, 0.012, 0.01, 1]);
await doc.transform(prune());
for (const e of root.listExtensionsUsed()) if (!root.listMaterials().some(m => m.getExtension(e.extensionName))) e.dispose();
await io.write(out, doc);
console.log('nodes', root.listNodes().map(n => n.getName()).join(', '));
