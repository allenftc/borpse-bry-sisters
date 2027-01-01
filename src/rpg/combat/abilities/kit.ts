import * as THREE from 'three';
import type { Combatant, DamageMap, DamageType, HitInfo } from '../../core/types';
import type { Kenji } from '../player';

export interface HitOpts { stagger?: number; kb?: number; status?: number; crit?: number; tags?: string[] }
const base = (k: Kenji, damage: DamageMap, o: HitOpts): Omit<HitInfo, 'dir' | 'point' | 'source'> => ({
  damage: k.power(damage), critChance: o.crit ?? 0.12, critMult: 2, statusChance: o.status ?? 0.25, stagger: o.stagger ?? 40, knockback: o.kb ?? 4, kind: 'ability', tags: o.tags ?? ['ability'],
});

/** Hit one victim. */
export function strike(k: Kenji, c: Combatant, damage: DamageMap, o: HitOpts = {}) {
  const dir = new THREE.Vector3(c.pos.x - k.pos.x, 0, c.pos.z - k.pos.z);
  if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
  return k.combat.deal(c, { ...base(k, damage, o), dir: dir.normalize(), point: new THREE.Vector3(c.pos.x, c.pos.y + c.height * 0.6, c.pos.z), source: k });
}
/** Everyone hostile around a point. Draws nothing. */
export function blast(k: Kenji, at: THREE.Vector3, r: number, damage: DamageMap, o: HitOpts = {}) {
  k.combat.explode(k, at, r, { ...base(k, damage, o), tags: [...(o.tags ?? ['ability']), 'quiet'] }, 0.3);
}
export const around = (k: Kenji, r: number, at: THREE.Vector3 = k.pos) => k.combat.query(k, at, r);
export const status = (k: Kenji, c: Combatant, t: DamageType, stacks: number, dps = 0) => k.combat.applyStatus(c, t, dps ? k.power({ [t]: dps })[t]! : 0, k, stacks);

/** Horizontal direction the camera faces. */
export const facing = (k: Kenji) => new THREE.Vector3(Math.sin(k.camYaw), 0, Math.cos(k.camYaw));
export const ground = (k: Kenji, p: THREE.Vector3) => { p.y = k.ctx.physics.floorAt(p.x, p.z, p.y + 2).y; return p; };
/** Where the crosshair meets the world, kept within `range` and on the floor. */
export function aimSpot(k: Kenji, range: number): THREE.Vector3 {
  const t = k.rig.target ?? k.rig.best(k.ctx, 0.25, range);
  if (t) return ground(k, t.pos.clone());
  const p = k.ranged.aimPoint(range + 6).clone();
  const dx = p.x - k.pos.x, dz = p.z - k.pos.z, d = Math.hypot(dx, dz);
  if (d > range) { p.x = k.pos.x + (dx / d) * range; p.z = k.pos.z + (dz / d) * range; }
  p.y = Math.min(p.y, k.pos.y + 3);
  return ground(k, p);
}
/** Move Kenji along the ground for `sec`, calling `each` per frame. */
export function dash(k: Kenji, dir: THREE.Vector3, dist: number, sec: number, each?: () => void, done?: () => void) {
  k.enter('cast', sec);
  k.turnTo(Math.atan2(dir.x, dir.z), true);
  k.yaw = Math.atan2(dir.x, dir.z);
  k.shielded(sec + 0.1);
  const sp = dist / sec;
  k.tasks.run((_, t) => {
    if (!k.alive) return false;
    if (t >= sec) { k.vel.x *= 0.25; k.vel.z *= 0.25; done?.(); return false; }
    k.vel.x = dir.x * sp;
    k.vel.z = dir.z * sp;
    each?.();
    return true;
  });
}
/** Call `fn` now and every `every` seconds for `dur` seconds. */
export function pulse(k: Kenji, dur: number, every: number, fn: (i: number) => void, end?: () => void) {
  let i = 0;
  return k.tasks.run((_, t) => {
    while (t >= i * every && i * every < dur) fn(i++);
    if (t < dur) return true;
    end?.();
    return false;
  });
}
export const chest = (c: Combatant) => new THREE.Vector3(c.pos.x, c.pos.y + c.height * 0.6, c.pos.z);
