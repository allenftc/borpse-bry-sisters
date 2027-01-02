/// <reference types="vite/client" />
/** Spawning helpers on top of the enemies track, tolerant of anything it doesn't provide. */
import * as THREE from 'three';
import { ARENAS } from '../core/layout';
import type { Ctx, Enemy, EnemyKind } from '../core/types';
import { G, isFree } from './core';

export type ArenaId = keyof typeof ARENAS;
type EnemyMod = {
  startBoss?: (ctx: Ctx, kind: EnemyKind, arena: ArenaId, level: number, at?: THREE.Vector3) => Enemy;
  setPatrol?: (e: Enemy, pts: THREE.Vector3[], speed?: number) => void;
  setPassive?: (e: Enemy, on: boolean) => void;
};
let mod: EnemyMod = {};
try { mod = (Object.values(import.meta.glob('../enemies/index.ts', { eager: true }))[0] as EnemyMod | undefined) ?? {}; } catch { /* plain node */ }

export const setPatrol = (e: Enemy, pts: THREE.Vector3[], speed?: number) => mod.setPatrol?.(e, pts, speed);
export const setPassive = (e: Enemy, on: boolean) => mod.setPassive?.(e, on);

/** Kinds and counts, e.g. [['grillbot', 3], ['spitter', 1]]. */
export type Group = readonly [EnemyKind, number][];
export const groupSize = (g: Group) => g.reduce((a, [, n]) => a + n, 0);

/** Drop a mixed group around a point, on free ground. */
export function spawnGroup(g: Group, at: { x: number; z: number }, o: { tag: string; level: number; r?: number; elite?: boolean; alerted?: boolean; leash?: number }): Enemy[] {
  const out: Enemy[] = [];
  const total = groupSize(g), R = o.r ?? 4 + total * 0.5;
  let i = 0;
  for (const [kind, n] of g)
    for (let k = 0; k < n; k++, i++) {
      let x = at.x, z = at.z;
      for (let tries = 0; tries < 12; tries++) {
        const a = ((i + Math.random() * 0.6) / total) * Math.PI * 2 + tries, r = R * (0.45 + Math.random() * 0.55);
        x = at.x + Math.sin(a) * r; z = at.z + Math.cos(a) * r;
        if (isFree(x, z, 0.9)) break;
      }
      const e = G.ctx.enemies.spawn(kind, G.ctx.world.ground(x, z), { level: Math.round(o.level), elite: o.elite, tag: o.tag, alerted: o.alerted, leash: o.leash }) as Enemy | undefined;
      if (e) out.push(e);
    }
  return out;
}
export const alive = (tag: string) => { let n = 0; for (const e of G.ctx.enemies.list) if (e.tag === tag && e.alive) n++; return n; };

export function startBoss(kind: EnemyKind, arena: ArenaId, level: number, at?: THREE.Vector3): Enemy | null {
  const { ctx } = G;
  if (mod.startBoss) return mod.startBoss(ctx, kind, arena, level, at) ?? null;
  const a = ARENAS[arena];
  const e = ctx.enemies.spawn(kind, ctx.world.ground(a.x, a.z), { level, alerted: true, tag: 'boss' }) as Enemy | undefined;
  if (!e) return null;
  ctx.enemies.boss = e;
  ctx.bus.emit('boss:start', { enemy: e });
  return e;
}
/** Send the current boss home without a result (player fled or fell). */
export function endBoss() {
  const b = G.ctx.enemies.boss;
  if (!b) return;
  b.despawn();
  G.ctx.enemies.boss = null;
}
