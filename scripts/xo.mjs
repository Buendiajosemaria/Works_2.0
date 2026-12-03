// XO Archviz still life: the studio's side table (Unreal glTF) with two vases and the chrome jack
// (FBX, converted to GLB with three's FBXLoader + GLTFExporter, see DESIGN.md) -> one web GLB.
//   node scripts/xo.mjs <dir with SM_Coffe_Table_1.gltf and SM_*.glb> build/xo-raw.glb
//   gltf-transform optimize build/xo-raw.glb assets/models/xo.glb --compress meshopt --texture-compress webp --texture-size 2048
// Each piece keeps its own node (table, vase3, vase5, jack); the scene arranges them.
// The FBX pieces are in centimetres and carry collision hulls (UCX_*): converted to metres, hulls dropped.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, unpartition, prune } from '@gltf-transform/functions';

const [,, dir, out] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(`${dir}/SM_Coffe_Table_1.gltf`);
const root = doc.getRoot();
const scene = root.listScenes()[0];
scene.listChildren()[0].setName('table');

for (const [file, name] of [['SM_Vase_3', 'vase3'], ['SM_Vase_5', 'vase5'], ['SM_Decor_1', 'jack']]) {
  const src = await io.read(`${dir}/${file}.glb`);
  const map = mergeDocuments(doc, src);
  const srcScene = src.getRoot().listScenes()[0];
  const piece = map.get(srcScene.listChildren()[0]);
  piece.setName(name);
  piece.setScale(piece.getScale().map(s => s * 0.01));
  scene.addChild(piece);
  map.get(srcScene).dispose();
}
for (const n of root.listNodes()) if (/^UCX_/.test(n.getName())) n.dispose();
await doc.transform(unpartition(), prune());
await io.write(out, doc);
console.log(root.listNodes().map(n => `${n.getName()}${n.getMesh() ? ' (mesh)' : ''}`).join(', '));
console.log(root.listMaterials().map(m => m.getName()).join(', '));
