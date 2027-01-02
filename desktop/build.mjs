// Makes the desktop app: node desktop/build.mjs [win32|linux|darwin] [outDir]
// Needs `electron` and `@electron/packager` once: npm i --no-save electron @electron/packager (or TOOLS=<folder that has them>)
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = dirname(here);
const platform = process.argv[2] ?? 'win32', out = resolve(process.argv[3] ?? join(root, 'dist-desktop'));
const tools = createRequire(join(resolve(process.env.TOOLS ?? root), 'x.js'));
const stage = join(out, 'stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const run = (c, a) => execFileSync(c, a, { cwd: root, stdio: 'inherit' });
run('npx', ['vite', 'build', '--outDir', join(stage, 'game'), '--emptyOutDir']);
run('npx', ['esbuild', 'server/index.ts', '--bundle', '--platform=node', '--format=esm', '--target=node20', `--outfile=${join(stage, 'server.mjs')}`]);
for (const f of ['main.cjs', 'package.json', 'icon.png', 'icon.ico']) if (existsSync(join(here, f))) cpSync(join(here, f), join(stage, f));
const { packager } = await import(pathToFileURL(tools.resolve('@electron/packager')).href);
const [dir] = await packager({
  dir: stage, out, platform, arch: 'x64', overwrite: true, asar: false, prune: false, electronVersion: tools('electron/package.json').version, executableName: platform === 'linux' ? 'borpse' : 'Borpse Bry Sisters',
  icon: join(here, platform === 'win32' ? 'icon.ico' : 'icon.png'), win32metadata: { CompanyName: 'Borpse Bry Farm', FileDescription: 'Borpse Bry Sisters' },
});
if (platform === 'win32') writeFileSync(join(dir, 'Host for friends.bat'), '@echo off\r\nrem Starts the game so that other computers can join it. Windows may ask to allow it through the firewall.\r\nstart "" "%~dp0Borpse Bry Sisters.exe" --lan\r\n');
rmSync(stage, { recursive: true, force: true });
console.log(dir);
