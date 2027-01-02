/** What quests and regions use besides `ctx.enemies`. */
import * as THREE from 'three';
import { ARENAS } from '../core/layout';
import type { ActorView, Ctx, Enemy, EnemyKind } from '../core/types';
import { BOSSES } from './bosses';
import { beginBoss, finishBoss } from './bosses/common';
import type { Enemies } from './enemies';
import type { Affix, Foe } from './foe';

export type { Affix, Foe } from './foe';
export { AFFIX } from './foe';
export type ArenaId = keyof typeof ARENAS;

/** Walk a loop of points (y matters on roofs). Pass an empty list to stop. */
export function setPatrol(e: Enemy, pts: THREE.Vector3[], speed?: number) { const f = e as Foe; f.patrol = pts.length ? pts.map((p) => p.clone()) : null; f.patrolSpeed = speed ?? 0; }
/** Passive enemies stroll about and never notice or fight you. */
export function setPassive(e: Enemy, on: boolean) { const f = e as Foe; f.passive = on; if (on) { f.stopScript(); f.alerted = false; f.notice = 0; f.target = null; f.view.stop(); } }
/** Put a boss in its arena and start the fight: intro line, banner, music, `boss:start`. */
export function startBoss(ctx: Ctx, kind: EnemyKind, arenaId: ArenaId, level: number, at?: THREE.Vector3): Enemy { return beginBoss(ctx, kind, ARENAS[arenaId], arenaId, level, at); }
/** The boss as a bare actor, at fighting size, for the scenes around the fight. */
export function bossActor(ctx: Ctx, kind: EnemyKind): ActorView | null {
  const d = BOSSES[kind];
  if (!d) return null;
  const v = d.view(ctx, 0), s = d.scale ?? 1;
  v.root.scale.multiplyScalar(s); v.root.userData.size = s;
  return v;
}
/** Call the fight off (player fled or fell). Emits `boss:end` with won = false. */
export function endBoss(ctx: Ctx) { finishBoss(ctx, false); }
/** A ring of alerted enemies around a centre. */
export function spawnWave(ctx: Ctx, o: { kinds: EnemyKind[]; n: number; level?: number; center: { x: number; z: number }; radius: number; tag: string; elite?: number; affix?: Affix; passive?: boolean }): Enemy[] {
  const out: Enemy[] = [], E = ctx.enemies as Enemies, a0 = Math.random() * 6.28;
  for (let i = 0; i < o.n; i++) {
    let x = 0, z = 0;
    for (let t = 0; t < 8; t++) { const a = a0 + (i / o.n) * 6.28 + t * 0.35, r = o.radius * (1 - t * 0.06); x = o.center.x + Math.sin(a) * r; z = o.center.z + Math.cos(a) * r; if (ctx.physics.near(x, z, 1.2).every((c) => c.y1 < ctx.physics.heightAt(x, z) + 0.5 || Math.hypot(c.x - x, c.z - z) > (c.r || Math.hypot(c.hx, c.hz)) + 1)) break; }
    const f = E.spawn(o.kinds[i % o.kinds.length], new THREE.Vector3(x, ctx.physics.heightAt(x, z), z), { level: o.level, tag: o.tag, alerted: !o.passive, elite: i < (o.elite ?? 0), affix: o.affix, leash: 200 });
    if (o.passive) setPassive(f, true);
    ctx.vfx.dust(f.pos.clone(), 8);
    out.push(f);
  }
  return out;
}
