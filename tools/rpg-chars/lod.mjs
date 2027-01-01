// Simplifies the meshes dumped by export.py with meshoptimizer (already in node_modules through three's tooling).
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer/meshopt_simplifier.module.js';
await S.ready;
const d = process.argv[2];
const f32 = (f) => { const b = readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
JSON.parse(readFileSync(d + '/j.json')).forEach((m, k) => {
  const pos = f32(`${d}/${k}.p`), idx = new Uint32Array(f32(`${d}/${k}.i`).buffer);
  m.ratios.forEach((r, l) => {
    const target = Math.max(36, Math.floor(m.ni * r / 3) * 3);
    const [out] = S.simplify(idx, pos, 3, target, 1);
    writeFileSync(`${d}/${k}.${l}.o`, Buffer.from(out.buffer, out.byteOffset, out.byteLength));
  });
});
