/** Scenes around a boss fight: puts the boss and Kenji on their marks and keeps whoever matters in the picture. */
import * as THREE from 'three';
import { ANCHORS, ARENAS } from '../core/layout';
import type { ActorView, EnemyKind } from '../core/types';
import { bossActor, type ArenaId } from '../enemies';
import { actor, cine, frame, G, isFree, type Rig, type Shot } from './core';

interface Body { pos: THREE.Vector3; yaw: number; h: number; r: number }
const FOV = 42;
const head = (b: Body, k = 0.82) => new THREE.Vector3(b.pos.x, b.pos.y + b.h * k, b.pos.z);

/** Is the camera spot in the open, with a clear view of them and nobody in the way? */
function clear(from: THREE.Vector3, b: Body, others: Body[]): boolean {
  const ph = G.ctx.physics, to = head(b), d = from.clone().sub(to), l = d.length();
  if (from.y < ph.heightAt(from.x, from.z) + 0.3) return false;
  if (ph.raycast(to, d.divideScalar(l), l + 0.4) < l + 0.35) return false;
  for (const o of others) {
    const t = THREE.MathUtils.clamp(((o.pos.x - to.x) * d.x + (o.pos.z - to.z) * d.z) / (d.x * d.x + d.z * d.z || 1), 0, l);
    if (Math.hypot(to.x + d.x * t - o.pos.x, to.z + d.z * t - o.pos.z) < o.r + 0.35) return false;
  }
  return true;
}
/** Push in on somebody, from in front and a little to one side. `part`: how much of their height fills the picture. */
function on(b: Body, part: number, side: number, others: Body[]): Rig {
  const dist = (b.h * part) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * 0.72) + b.r;
  const la = head(b, part > 0.8 ? 0.55 : 0.84), up = part > 0.8 ? 0.62 : 0.88;
  const spot = (a: number, d: number) => new THREE.Vector3(b.pos.x + Math.sin(b.yaw + a) * d, b.pos.y + b.h * up, b.pos.z + Math.cos(b.yaw + a) * d);
  let best = 0.4 * side;
  for (const a of [0.4, -0.4, 0.75, -0.75, 0.1, 1.15, -1.15, 1.6, -1.6]) if (clear(spot(a * side, dist * 1.25), b, others) && clear(spot(a * side, dist), b, others)) { best = a * side; break; }
  return { a: spot(best, dist * 1.25), b: spot(best, dist), la, lb: la };
}
/** Over Kenji's shoulder at the boss. */
function over(k: Body, b: Body): Rig {
  const dx = Math.sin(k.yaw), dz = Math.cos(k.yaw), ph = G.ctx.physics;
  const spot = (back: number, s: number) => {
    const o = head(k, 1), v = new THREE.Vector3(-dx * back - dz * s, 0.35 + back * 0.06, -dz * back + dx * s), l = v.length();
    return o.addScaledVector(v.divideScalar(l), Math.min(l, Math.max(0.8, ph.raycast(o, v, l + 0.4) - 0.4)));
  };
  const la = head(b, 0.6).lerp(head(k, 0.9), 0.12);
  return { a: spot(3, 1.5), b: spot(2.1, 1.15), la, lb: la };
}

export interface Staged { shots: Shot[]; cast: ActorView[]; mark: THREE.Vector3 }
/**
 * Re-films the shots that are set in the arena. Shots elsewhere keep their own camera.
 * `body`: where a beaten boss went down; without it this is the scene before the fight, and Kenji is walked to his mark.
 */
export function stageBoss(kind: EnemyKind, arena: ArenaId, shots: Shot[], body?: { pos: THREE.Vector3; yaw: number }): Staged | null {
  const { ctx } = G, A = ARENAS[arena], P = ctx.player, v = bossActor(ctx, kind);
  if (!v) return null;
  const floor = (x: number, z: number) => new THREE.Vector3(x, ctx.physics.floorAt(x, z, ctx.world.heightAt(x, z) + 1).y, z);
  let mark: THREE.Vector3;
  if (body) mark = floor(body.pos.x, body.pos.z);
  else {
    const dx = A.x - P.pos.x, dz = A.z - P.pos.z, l = Math.hypot(dx, dz) || 1, k = Math.min(A.r * 0.35, 8);
    mark = floor(A.x + (dx / l) * k, A.z + (dz / l) * k);
    let gap = 8;
    while (gap < 13 && !isFree(mark.x - (dx / l) * gap, mark.z - (dz / l) * gap, 0.6)) gap++;
    P.teleport(mark.x - (dx / l) * gap, mark.z - (dz / l) * gap, Math.atan2(dx, dz));
  }
  const yaw = Math.atan2(P.pos.x - mark.x, P.pos.z - mark.z), size = (v.root.userData.size as number) ?? 1;
  v.root.position.copy(mark);
  v.root.rotation.y = yaw;
  ctx.scene.add(v.root);
  const kenji = (): Body => ({ pos: P.pos, yaw: P.yaw, h: P.view.height, r: P.view.radius });
  const boss = (): Body => ({ pos: v.root.position, yaw, h: v.height * size, r: v.radius * size });
  let n = 0;
  const out = shots.map((s, i): Shot => {
    const mine = s.at === arena;
    const talk = s.say?.[0] === 'kenji' ? P.view : mine && s.say && !['kingger', 'kioff', 'crowd', 'sign', 'rickley', 'phil'].includes(s.say[0]) ? v : undefined;
    if (!mine) return s;
    const side = n++ % 2 ? -1 : 1;
    return {
      ...s, talk, fov: FOV,
      on: () => { if (talk === v && !body) v.play(i ? 'taunt' : 'talk'); else if (talk === v) v.play('talk', { loop: true }); s.on?.(); },
      rig: () => (!body && i === 0 ? over(kenji(), boss()) : talk === P.view ? on(kenji(), 0.62, side, [boss()]) : on(boss(), talk ? 0.62 : 1.05, side, [kenji()])),
    };
  });
  return { shots: out, cast: [v], mark };
}
/** Allen, when he is only watching from his porch. */
export function extras(shots: Shot[]): ActorView[] {
  const porch = frame('hwangManor', [0, 0, -6]);
  return shots.some((s) => s.at === 'hwangManor' && s.say?.[0] === 'allen') ? [actor('allen', [porch.x, porch.z], ANCHORS.hwangManor.yaw, 'eat')] : [];
}
export async function bossCine(kind: EnemyKind, arena: ArenaId, shots: Shot[], body?: { pos: THREE.Vector3; yaw: number }): Promise<THREE.Vector3 | undefined> {
  const s = stageBoss(kind, arena, shots, body), cast = s?.cast ?? [];
  cast.push(...extras(shots));
  await cine(s?.shots ?? shots, cast);
  return s?.mark;
}
