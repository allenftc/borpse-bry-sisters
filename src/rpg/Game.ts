import * as THREE from 'three';
import { Bus } from './core/bus';
import { Input } from './core/input';
import { createInteract } from './core/interact';
import { ANCHORS, type AnchorId } from './core/layout';
import { Pacer } from './core/pace';
import { Physics } from './core/physics';
import { SaveStore } from './core/save';
import type { Ctx, Quality, System } from './core/types';
import { createAudio } from './audio/audio';
import { createChars } from './chars/chars';
import { createArsenal } from './combat/arsenal';
import { createCombat } from './combat/combat';
import { createPlayer } from './combat/player';
import { createVfx } from './combat/vfx';
import { createEnemies } from './enemies/enemies';
import { createQuests } from './quests/quests';
import { createCoop } from './net/coop';
import { createUi } from './ui/ui';
import { createGfx, weakCard, type GfxExtra } from './world/gfx';
import { warmUp } from './world/warm';
import { createWorld } from './world/world';

declare global {
  interface Window { __game?: Ctx & { ready: boolean; step(seconds: number): void; tick(dt: number): void } }
}

const QKEY = 'borpse-rpg-quality';

/**
 * Boots every system in order and runs the frame loop.
 * Dev URL options: ?at=<anchor>  ?hour=17  ?q=low|medium|high|ultra  ?play (skip the title)  ?fresh (ignore the save)
 */
export async function startGame(canvas: HTMLCanvasElement, onProgress: (f: number, label: string) => void): Promise<Ctx> {
  const url = new URLSearchParams(location.search);
  if (url.has('fresh')) try { localStorage.removeItem('borpse-rpg-save-v1'); } catch { /* storage blocked */ }
  const bus = new Bus();
  let stored: Quality | null = null;
  try { stored = localStorage.getItem(QKEY) as Quality | null; } catch { /* storage blocked */ }
  const touch = matchMedia('(pointer: coarse)').matches;
  const quality = (url.get('q') as Quality | null) ?? stored ?? (touch ? 'low' : 'high');
  let stop = 0;
  let stopScale = 1;
  const ctx = {
    time: 0, paused: false, timeScale: 1, quality,
    hitStop(s: number, scale = 0.05) { if (s > stop) { stop = s; stopScale = scale; } },
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 2600),
    bus, input: new Input(canvas), physics: new Physics(), save: new SaveStore(bus),
  } as unknown as Ctx;
  ctx.camera.position.set(0, 20, 40);
  ctx.gfx = createGfx(canvas);
  ctx.chars = createChars();
  ctx.world = createWorld();
  ctx.vfx = createVfx();
  ctx.audio = createAudio();
  ctx.arsenal = createArsenal();
  ctx.combat = createCombat();
  ctx.player = createPlayer();
  ctx.enemies = createEnemies();
  ctx.interact = createInteract();
  ctx.quests = createQuests();
  ctx.ui = createUi();
  ctx.coop = createCoop();
  const order: [string, System][] = [
    ['Waking the renderer', ctx.gfx], ['Dressing the sisters', ctx.chars], ['Growing the valley', ctx.world], ['Lighting the grills', ctx.vfx],
    ['Tuning the banjo', ctx.audio], ['Sharpening tusks', ctx.arsenal], ['Measuring hitboxes', ctx.combat], ['Feeding Kenji', ctx.player],
    ['Marinating enemies', ctx.enemies], ['Hanging signs', ctx.interact], ['Writing letters', ctx.quests], ['Setting the table', ctx.ui], ['Counting pigs', ctx.coop],
  ];
  for (let i = 0; i < order.length; i++) {
    onProgress((i / order.length) * 0.6, order[i][0]);
    await new Promise((r) => setTimeout(r, 0));
    const t = performance.now();
    await order[i][1].init?.(ctx);
    const ms = performance.now() - t;
    if (ms > 250) console.info(`[boot] ${order[i][1].name} ${ms.toFixed(0)}ms`);
  }
  if (!url.has('nowarm')) {
    const t = performance.now();
    await warmUp(ctx, (f) => onProgress(0.6 + f * 0.4, 'Showing your graphics card around')).catch((e) => console.error('[warm]', e));
    console.info(`[boot] warm-up ${Math.round(performance.now() - t)}ms`);
  }
  onProgress(1, 'Oink.');
  const systems = order.map((o) => o[1]);
  const broken = new Set<string>();
  const safe = (s: System, k: 'update' | 'lateUpdate', dt: number) => {
    try {
      s[k]?.(dt, ctx);
    } catch (e) {
      const id = s.name + k;
      if (!broken.has(id)) { broken.add(id); console.error(`[${s.name}.${k}]`, e); }
    }
  };
  const tick = (raw: number, draw: boolean) => {
    ctx.time += raw;
    ctx.input.begin();
    if (stop > 0) { stop -= raw; ctx.timeScale = stopScale; } else ctx.timeScale = 1;
    // nobody can stop the clock on everybody else
    const dt = ctx.paused && !ctx.coop!.active ? 0 : raw * ctx.timeScale;
    for (const s of systems) safe(s, 'update', s === ctx.ui || s === ctx.gfx || s === ctx.audio || s === ctx.coop ? raw : dt);
    for (const s of systems) safe(s, 'lateUpdate', s === ctx.ui || s === ctx.gfx || s === ctx.audio ? raw : dt);
    ctx.save.update(raw);
    ctx.input.end();
    if (draw) ctx.gfx.render(raw);
  };
  const pacer = new Pacer();
  await pacer.measure();
  addEventListener('resize', () => pacer.reset());
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (!pacer.due(now)) return;
    pacer.drew(now);
    const raw = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!window.__frozen) tick(raw, true);
  };
  addEventListener('resize', () => ctx.gfx.resize());
  // tests drive time themselves: __frozen = true, then step(seconds)
  window.__game = Object.assign(ctx, { ready: false, tick(dt: number) { tick(dt, false); }, step(sec: number) { for (let t = 0; t < sec; t += 1 / 30) tick(1 / 30, false); tick(1 / 60, true); } });
  const card = (ctx.gfx as typeof ctx.gfx & GfxExtra).card;
  console.info(`[boot] drawing with ${card}`);
  if (weakCard(card)) {
    const off = bus.on('game:start', () => { off(); setTimeout(() => ctx.ui.toast('Running on the slow graphics chip', 'If this PC has a real graphics card, see Settings > Picture.', 'screen'), 6000); });
  }
  const at = url.get('at');
  if (url.has('play') || at) { ctx.save.enabled = true; bus.emit('game:start', { fresh: !ctx.save.existed }); ctx.ui.close(); }
  else ctx.ui.open('title');
  if (at && at in ANCHORS) { const a = ANCHORS[at as AnchorId]; ctx.player.teleport(a.x + Math.sin(a.yaw) * 5, a.z + Math.cos(a.yaw) * 5, a.yaw + Math.PI); }
  if (url.has('hour')) ctx.gfx.setHour(Number(url.get('hour')));
  requestAnimationFrame((t) => { last = t; window.__game!.ready = true; frame(t); ctx.save.bootOk(); });
  return ctx;
}
export function saveQuality(q: Quality) { try { localStorage.setItem(QKEY, q); } catch { /* storage blocked */ } }
declare global { interface Window { __frozen?: boolean } }
