// Makes the kit parts lighter for the web (run once after copying parts in):
// - every character file shares the same animation set, so only
//   character-male-a keeps it
// - textures are dropped from every part: the game gives each part its
//   pack's one shared Textures/colormap.png at load time (src/kit/kit.ts),
//   instead of decoding and uploading a copy per file
// - tangents go too (no normal maps)
import { NodeIO } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'public/assets/kits';
const keepAnims = 'character-male-a.glb';
const io = new NodeIO();
let before = 0;
let after = 0;
for (const pack of readdirSync(root)) {
  const dir = join(root, pack);
  if (!statSync(dir).isDirectory()) continue;
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.glb'))) {
    const path = join(dir, f);
    before += statSync(path).size;
    const doc = await io.read(path);
    if (pack === 'characters' && f !== keepAnims) for (const a of doc.getRoot().listAnimations()) a.dispose();
    for (const t of doc.getRoot().listTextures()) t.dispose();
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('TANGENT', null);
    await doc.transform(prune({ keepAttributes: true, keepLeaves: true }));
    await io.write(path, doc);
    after += statSync(path).size;
  }
}
console.log(`kit parts: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
