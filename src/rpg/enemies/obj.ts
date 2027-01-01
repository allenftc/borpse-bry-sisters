import * as THREE from 'three';
import type { ActorView, AnimName, Combatant, Ctx, Faction, HealthClass, HitInfo } from '../core/types';

let id = 500000;
/** A smashable thing (sauce jar, snack cart, fake clone…) as a Combatant around any object. */
export function makeTarget(ctx: Ctx, o: { name: string; mesh: THREE.Object3D; pos: THREE.Vector3; r: number; h: number; hp: number; level: number; faction: Faction; hc?: HealthClass; onDeath(hit: HitInfo): void; solid?: boolean }): Combatant & { remove(): void } {
  const root = new THREE.Group();
  root.add(o.mesh);
  root.position.copy(o.pos);
  ctx.scene.add(root);
  let wob = 0;
  const view: ActorView = {
    root, height: o.h, radius: o.r, play: (_n: AnimName) => 0.5, stop() {}, locomotion() {}, attach() {}, slotPos: (_s, out) => out.copy(root.position).setY(root.position.y + o.h * 0.6),
    flash() { wob = 1; }, tint() {}, setOpacity() {}, setTalking() {}, lookAt() {}, dispose() {},
    update(dt) { wob = Math.max(0, wob - dt * 4); root.rotation.set(Math.sin(ctx.time * 34) * 0.06 * wob, 0, Math.cos(ctx.time * 29) * 0.06 * wob); },
  };
  const col = o.solid === false ? null : ctx.physics.addCylinder(o.pos.x, o.pos.z, o.r, o.pos.y, o.pos.y + o.h, { soft: true, tag: 'target' });
  let gone = false;
  const c = {
    id: id++, name: o.name, faction: o.faction, level: o.level, pos: o.pos.clone(), vel: new THREE.Vector3(), yaw: 0, radius: o.r, height: o.h, hp: o.hp, maxHp: o.hp, shield: 0, maxShield: 0, armor: 0,
    healthClass: o.hc ?? 'armor', alive: true, invulnerable: false, statuses: [], view, isPlayer: false, isBoss: false,
    onDeath(h: HitInfo) { o.onDeath(h); c.remove(); },
    remove() { if (gone) return; gone = true; c.alive = false; ctx.combat.unregister(c); root.removeFromParent(); if (col) ctx.physics.remove(col); },
  } as Combatant & { remove(): void };
  ctx.combat.register(c);
  return c;
}
