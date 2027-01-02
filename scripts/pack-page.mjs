// Builds the game for hosts that only serve text, images and audio: node scripts/pack-page.mjs <outDir>
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'dist-page');
execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { stdio: 'inherit', env: { ...process.env, VITE_PACK: 'json' } });
const dir = join(out, 'rpg/chars');
for (const f of readdirSync(dir).filter((n) => n.endsWith('.bin'))) {
  writeFileSync(join(dir, f.replace(/bin$/, 'json')), JSON.stringify({ gzip: readFileSync(join(dir, f)).toString('base64') }));
  rmSync(join(dir, f));
}
