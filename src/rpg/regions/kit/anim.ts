import * as THREE from 'three';
import type { Ctx, RegionId } from '../../core/types';

/**
 * Frame hook for scenery. Regions have no update(), so one invisible mesh in the scene drives everything from
 * its onBeforeRender (once per frame, real time). Ticks of hidden regions are skipped.
 *   onTick(ctx, 'farm', (dt, t, night) => { blades.rotation.z = t; }, { x, z, r: 90 });   // only within 90 m of the camera
 * `night` is 0 by day … 1 at night, smoothed. Also runs the shared pool of night lights (addLight).
 */
export type TickFn = (dt: number, t: number, night: number) => void;
interface Tick { group: THREE.Object3D; fn: TickFn; x: number; z: number; r2: number }
export interface LightSpec { x: number; y: number; z: number; color?: number; intensity?: number; dist?: number; /** 0 steady … 1 candle */ flicker?: number; /** also lit in daytime (dark interiors) */ always?: boolean }
interface LightSrc extends Required<LightSpec> { group: THREE.Object3D; seed: number; d: number }
interface Slot { light: THREE.PointLight; src: LightSrc | null; a: number }
interface Driver { ticks: Tick[]; lights: LightSrc[]; slots: Slot[]; last: number; night: number; globals: TickFn[] }

const drivers = new WeakMap<THREE.Scene, Driver>();
/** Shared clock for wind shaders. */
export const windTime = { value: 0 };

export function nightAmount(hour: number): number {
  return Math.max(THREE.MathUtils.smoothstep(hour, 18.2, 19.8), 1 - THREE.MathUtils.smoothstep(hour, 5.2, 6.6));
}

function driver(ctx: Ctx): Driver {
  const known = drivers.get(ctx.scene);
  if (known) return known;
  const d: Driver = { ticks: [], lights: [], slots: [], last: ctx.time, night: 0, globals: [] };
  drivers.set(ctx.scene, d);
  // a fixed number of point lights, always in the scene: changing the count would recompile every shader
  const n = ctx.quality === 'low' ? 1 : ctx.quality === 'medium' ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const light = new THREE.PointLight(0xffb060, 0, 14, 1.7);
    light.name = 'kit-light';
    ctx.scene.add(light);
    d.slots.push({ light, src: null, a: 0 });
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  m.name = 'kit-driver';
  m.frustumCulled = false;
  m.renderOrder = -1000;
  m.onBeforeRender = () => {
    if (ctx.time === d.last) return;
    const dt = Math.min(0.1, Math.max(0, ctx.time - d.last));
    d.last = ctx.time;
    step(ctx, d, dt);
  };
  ctx.scene.add(m);
  return d;
}

function step(ctx: Ctx, d: Driver, dt: number) {
  const hour = typeof ctx.gfx.hour === 'number' ? ctx.gfx.hour : 12;
  d.night = nightAmount(hour);
  const t = ctx.time;
  windTime.value = t;
  for (const f of d.globals) f(dt, t, d.night);
  const cx = ctx.camera.position.x, cz = ctx.camera.position.z;
  for (const k of d.ticks) {
    if (!k.group.visible) continue;
    const dx = cx - k.x, dz = cz - k.z;
    if (dx * dx + dz * dz > k.r2) continue;
    k.fn(dt, t, d.night);
  }
  // nearest lights win a slot; a slot fades out before it moves
  const cy = ctx.camera.position.y;
  for (const l of d.lights) {
    const dx = cx - l.x, dy = cy - l.y, dz = cz - l.z;
    l.d = l.group.visible && (l.always || d.night > 0.02) ? dx * dx + dy * dy + dz * dz : Infinity;
  }
  for (const s of d.slots) {
    let keep = false;
    if (s.src && s.src.d < 4900) {
      let closer = 0;
      for (const l of d.lights) if (l.d < s.src.d * 0.8) closer++;
      keep = closer < d.slots.length;
    }
    if (!keep && s.a <= 0.01) {
      s.src = null;
      let best = 4900;
      for (const l of d.lights) if (l.d < best && !d.slots.some((o) => o.src === l)) { best = l.d; s.src = l; }
      keep = s.src !== null;
      if (s.src) { s.light.position.set(s.src.x, s.src.y, s.src.z); s.light.color.setHex(s.src.color); s.light.distance = s.src.dist; }
    }
    s.a = THREE.MathUtils.clamp(s.a + (keep ? dt : -dt) * 2.5, 0, 1);
    const l = s.src;
    const fl = l ? 1 - l.flicker * (0.18 + 0.18 * Math.sin(t * 11 + l.seed) * Math.sin(t * 7.3 + l.seed * 2)) : 0;
    s.light.intensity = l ? l.intensity * s.a * fl * (l.always ? 1 : d.night) : 0;
  }
}

/** Run `fn` every frame while the region is visible (and the camera within `near.r` metres of the spot, if given). */
export function onTick(ctx: Ctx, region: RegionId, fn: TickFn, near?: { x: number; z: number; r: number }): void {
  driver(ctx).ticks.push({ group: ctx.world.regionGroup(region), fn, x: near?.x ?? 0, z: near?.z ?? 0, r2: near ? near.r * near.r : Infinity });
}
/** Runs regardless of region visibility. For shared materials. */
export function onGlobalTick(ctx: Ctx, fn: TickFn): void {
  driver(ctx).globals.push(fn);
}
/** Register a warm light. Only the few nearest are really lit, so use as many as you like. World coordinates. */
export function addLight(ctx: Ctx, region: RegionId, s: LightSpec): void {
  driver(ctx).lights.push({ color: 0xffb060, intensity: 22, dist: 14, flicker: 0, always: false, ...s, group: ctx.world.regionGroup(region), seed: (s.x * 7.13 + s.z * 3.7) % 50, d: Infinity });
}
