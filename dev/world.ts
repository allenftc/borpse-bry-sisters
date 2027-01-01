/** Isolated view of gfx + world. ?noregions skips the region builders; ?q= ?hour= as in the game. */
import * as THREE from 'three';
import { Bus } from '../src/rpg/core/bus';
import { Physics } from '../src/rpg/core/physics';
import { SaveStore } from '../src/rpg/core/save';
import type { Ctx, Quality } from '../src/rpg/core/types';
import { createGfx } from '../src/rpg/world/gfx';
import { createWorld } from '../src/rpg/world/world';

const u = new URLSearchParams(location.search);
const bus = new Bus();
const ctx = {
  time: 0, paused: false, timeScale: 1, quality: (u.get('q') ?? 'high') as Quality, hitStop() {}, scene: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 2600), bus, physics: new Physics(), save: new SaveStore(bus),
  player: { pos: new THREE.Vector3(0, 12, 16) },
} as unknown as Ctx;
const canvas = document.getElementById('c') as HTMLCanvasElement;
ctx.gfx = createGfx(canvas);
ctx.world = createWorld(u.has('noregions') ? () => undefined : undefined);
const t0 = performance.now();
await ctx.gfx.init!(ctx);
const t1 = performance.now();
await ctx.world.init!(ctx);
console.info(`gfx ${(t1 - t0) | 0}ms world ${(performance.now() - t1) | 0}ms`);
ctx.gfx.setHour(Number(u.get('hour') ?? 10));
const tick = (dt: number, draw: boolean) => {
  ctx.time += dt;
  for (const s of [ctx.gfx, ctx.world]) s.update?.(dt, ctx);
  for (const s of [ctx.gfx, ctx.world]) s.lateUpdate?.(dt, ctx);
  if (draw) ctx.gfx.render(dt);
};
const look = (x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
  const hy = ctx.world.heightAt(x, z), ht = ctx.world.heightAt(tx, tz);
  ctx.camera.position.set(x, hy + y, z);
  ctx.camera.lookAt(tx, ht + ty, tz);
  ctx.camera.updateMatrixWorld();
  ctx.player.pos.set(x, hy, z);
};
/** view(x, heightAboveGround, z, tx, aboveGround, tz, hour): several frames so region, mood and shadows settle. */
const view = (x: number, y: number, z: number, tx: number, ty: number, tz: number, hour?: number) => {
  look(x, y, z, tx, ty, tz);
  for (let i = 0; i < 40; i++) tick(0.25, false);
  if (hour !== undefined) ctx.gfx.setHour(hour);
  tick(0.01, false);
  const r = ctx.gfx.renderer;
  r.info.autoReset = false; r.info.reset();
  tick(0.016, true);
  return { region: ctx.world.region, calls: r.info.render.calls, tris: r.info.render.triangles };
};
Object.assign(window, { __game: Object.assign(ctx, { ready: true, step: () => undefined, view }) });
