/**
 * Honest-play bot for the RPG. It drives the running game (dev server on PORT, default 5199) with real inputs only:
 * keys, stick and look, with ~250 ms reactions and imperfect dodging. No rendering, so it runs faster than real time.
 * Each part is its own browser and can run beside the others.
 *   node scripts/run-ts.mjs scripts/rpg-playbot.ts story <fromQuest 1-9> <toQuest> [--snap dir]
 *   node scripts/run-ts.mjs scripts/rpg-playbot.ts sides <chunk> <of> | boss | misc | save | walk | soak [minutes]
 * Story runs write the save after each quest to <dir>/after_qN.json; later parts start from those.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BOT } from './rpg-playbot-page';
import { PARTS } from './rpg-playbot-parts';

const g = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(g + '/')('playwright');
const base = `http://localhost:${process.env.PORT ?? 5199}/`;
const argv = process.argv.slice(2);
const flag = argv.indexOf('--snap');
const snapDir = flag >= 0 ? argv.splice(flag, 2)[1] : (process.env.SNAP ?? '/tmp/rpg-playbot');
mkdirSync(snapDir, { recursive: true });
const part = argv[0] ?? 'story';

export interface Harness {
  /** Load a fresh page. `snapshot` is a file in the snapshot dir to start from; undefined keeps storage as it is. */
  boot(snapshot?: string | null, query?: string): Promise<void>;
  /** Run plain JavaScript in the page with `b` (bot), `g` (game) and `m` (quest modules). */
  js<T = unknown>(code: string): Promise<T>;
  save(name: string): Promise<void>;
  report(name: string, value: unknown): void;
  fail(name: string, e: unknown): void;
  has(snapshot: string): boolean;
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors = new Map<string, number>();
let failed = 0;
const t0 = Date.now();
try {
  const context = await browser.newContext({ viewport: { width: 320, height: 180 } });
  let page = await context.newPage();
  const watch = () => {
    const note = (s: string) => errors.set(s.slice(0, 300), (errors.get(s.slice(0, 300)) ?? 0) + 1);
    page.on('pageerror', (e: Error) => note(e.message + ' ' + (e.stack ?? '').split('\n')[1]));
    page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') note(m.text()); else if (m.text().startsWith('PROGRESS')) console.log(m.text()); });
  };
  watch();
  const h: Harness = {
    async boot(snapshot, query = 'play&q=low') {
      if (page.url() !== 'about:blank') { await page.close(); page = await context.newPage(); watch(); }
      await page.goto(base + 'dev/none', { timeout: 280000 }).catch(() => undefined);
      if (snapshot === null) await page.evaluate(() => localStorage.removeItem('borpse-rpg-save-v1'));
      else if (snapshot) await page.evaluate((s: string) => localStorage.setItem('borpse-rpg-save-v1', s), readFileSync(`${snapDir}/${snapshot}`, 'utf8'));
      await page.goto(`${base}?${query}`, { timeout: 280000 });
      await page.waitForFunction('window.__game?.ready', null, { polling: 300, timeout: 280000 });
      await page.evaluate('window.__frozen = true');
      await page.evaluate(BOT);
      await page.evaluate('window.__botInit()');
    },
    js: (code) => page.evaluate(`(async () => { const b = window.__bot, g = window.__game, m = b.m; ${code} })()`),
    async save(name) {
      const s = await page.evaluate(() => { const c = window as unknown as { __game: { save: { enabled: boolean; write(): void } } }; c.__game.save.enabled = true; c.__game.save.write(); return localStorage.getItem('borpse-rpg-save-v1'); });
      if (s) writeFileSync(`${snapDir}/${name}`, s);
    },
    report(name, value) { console.log(`${name} ${JSON.stringify(value)} (${Math.round((Date.now() - t0) / 1000)}s)`); },
    fail(name, e) { failed++; console.log(`FAIL ${name} ${String((e as Error).message ?? e).slice(0, 900)}`); },
    has: (s) => existsSync(`${snapDir}/${s}`),
  };
  const run = PARTS[part];
  if (!run) throw new Error(`unknown part ${part}`);
  await run(h, argv.slice(1));
} finally {
  await browser.close();
}
console.log(`${failed} failed, ${errors.size} distinct console errors`);
for (const [e, n] of [...errors].slice(0, 12)) console.log(`  ${n}x ${e}`);
process.exit(failed ? 1 : 0);
