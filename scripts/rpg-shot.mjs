/**
 * Screenshot / drive the RPG in headless Chromium (software GL, so keep sizes small).
 *   node scripts/rpg-shot.mjs out.png "at=rickley&hour=10&q=medium" [--size 960x540] [--step 1.5] [--eval "js using g (ctx) and THREE-free code"] [--cam "x,y,z,tx,ty,tz"] [--page chars.html] [--more "evalJS=>out2.png"]...
 * Time is frozen once the game is ready; --step advances it. Only one runs at a time (file lock).
 * PORT env = dev server port (default 5199).
 */
import { execSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
const g = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(g + '/')('playwright');
const [out, query = '', ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const all = (k) => rest.flatMap((v, i) => (v === '--' + k ? [rest[i + 1]] : []));
const LOCK = '/tmp/rpg-shot.lock';
for (;;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - statSync(LOCK).mtimeMs > 300000) rmSync(LOCK, { recursive: true }); } catch { /* raced */ }
    await new Promise((r) => setTimeout(r, 500));
  }
}
let browser;
try {
  const [w, h] = opt('size', '960x540').split('x').map(Number);
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('console', (m) => { if (['error', 'warning', 'info'].includes(m.type()) && !/DevTools|GPU stall|swiftshader/i.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 500)); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack ?? '').split('\n')[1] ?? ''));
  page.setDefaultTimeout(280000);
  await page.goto(`http://localhost:${process.env.PORT ?? 5199}/${opt('page', '')}?play&fresh&${query}`);
  await page.waitForFunction(() => window.__game?.ready || window.__ready, null, { polling: 300 });
  await page.evaluate(() => { window.__frozen = true; });
  const run = async (js, step, cam, file) => {
    const r = await page.evaluate(async ({ js, step, cam }) => {
      const g = window.__game;
      let res;
      if (js) res = await (new Function('g', `return (async()=>{${js}})()`))(g);
      if (g) {
        g.step(step);
        if (cam) { g.camera.position.set(cam[0], cam[1], cam[2]); g.camera.lookAt(cam[3], cam[4], cam[5]); g.camera.updateMatrixWorld(); g.gfx.render(0.016); }
      }
      return res === undefined ? undefined : JSON.stringify(res);
    }, { js, step, cam });
    if (r !== undefined) console.log('=>', r);
    if (file && file !== '-') { await page.screenshot({ path: file }); console.log('saved', file); }
  };
  const cam = opt('cam')?.split(',').map(Number);
  await run(opt('eval', ''), Number(opt('step', '0.5')), cam, out);
  for (const m of all('more')) { const i = m.lastIndexOf('=>'); await run(m.slice(0, i), Number(opt('step', '0.5')), null, m.slice(i + 2)); }
} finally {
  await browser?.close();
  rmSync(LOCK, { recursive: true, force: true });
}
