/** Friends who turn up for the last fight: they stand at the gate and lob help at whatever is attacking. */
import * as THREE from 'three';
import type { ActorView, AnimName, CharId } from '../core/types';
import { G, actor, bark, flag, d2, playerDist, pick, type Pos } from './core';
import type { CombatX } from '../combat/combat';
import type { AnchorId } from '../core/layout';

interface Ally { v: ActorView; cd: number; id: CharId; color: number; anim: AnimName; cry: string[]; who: string }
let allies: Ally[] = [], at: THREE.Vector3 | null = null;
const CREW: [CharId, string, number, number, number, AnimName, string[]][] = [
  ['rickley', 'Rickley', -9, -5, 0xd8b070, 'throw', ['Git off my friends!', "That's for the corn!"]], ['kingger', 'Kingger', -10, 2, 0x8fd8ff, 'cast', ['1.21 JIGGAWATTS!', "Taste Ohm's Law!"]],
  ['trout', 'Trout', -7, 6, 0x7fe0d0, 'kick', ['From the HIP!', 'I was in the bucket the WHOLE TIME!']], ['charig', 'Charig', -12, -2, 0xff5a5a, 'cast', ['COMBO! C-C-COMBO!', 'Frame perfect!']],
  ['kioff', 'Kioff', -13, 5, 0xc08aff, 'castRaise', ['Deleting you. Undo is disabled.', "I'm OUTSIDE and I'm HELPING!"]], ['falafelphil', 'Falafel Phil', -8, -9, 0xe8c060, 'throw', ['FREE SAMPLES!', 'It is a LEGUME!']],
  ['quincy', 'Quincy', -11, 8, 0xe09a5a, 'throw', ["Wasn't FUNNY, Allen!", 'Table four says HI!']], ['theodore', 'Theodore', -14, -7, 0x8ff0dc, 'throw', ['You live there now.', 'Ahh.']],
  ['kian', 'Kian', -11, -7.5, 0x8fd06a, 'throw', ['Her biji!', 'Out of the way, this door is CLOSING!']],
];
/** The late arrivals only come if somebody made friends with them. */
export const comes = (id: string) => (id === 'quincy' ? flag('quincy.in') > 0 : id === 'theodore' ? flag('theodore.in') > 0 : true);
export const alliesHere = () => allies.length > 0;
export function alliesOn(a: AnchorId) {
  alliesOff();
  at = new THREE.Vector3();
  for (const [id, who, x, z, color, anim, cry] of CREW) {
    if (!comes(id)) continue;
    const v = actor(id, [a, x, z] as Pos, Math.PI / 2);
    at.copy(v.root.position);
    allies.push({ v, cd: 2 + Math.random() * 5, id, color, anim, cry, who });
  }
}
export function alliesOff() {
  for (const a of allies) { a.v.root.removeFromParent(); a.v.dispose(); }
  allies = [];
  at = null;
}
const P = new THREE.Vector3(), D = new THREE.Vector3();
export function tickAllies(dt: number) {
  if (!allies.length || !at) return;
  if (playerDist(at) > 130) { alliesOff(); return; }
  const { ctx } = G;
  for (const a of allies) {
    a.v.update(dt);
    a.cd -= dt;
    if (a.cd > 0) continue;
    a.cd = 0.8;
    const e = ctx.enemies.list.find((q) => q.alive && !q.isBoss && d2(q.pos, a.v.root.position) < 26);
    if (!e) continue;
    a.cd = 4 + Math.random() * 3;
    a.v.root.rotation.y = Math.atan2(e.pos.x - a.v.root.position.x, e.pos.z - a.v.root.position.z);
    a.v.play(a.anim);
    a.v.slotPos('handR', P);
    ctx.vfx.bolt(P, D.copy(e.pos).setY(e.pos.y + 1), a.color);
    D.copy(e.pos).sub(a.v.root.position).setY(0).normalize();
    ctx.combat.deal(e, { damage: { true: e.maxHp * 0.09 }, critChance: 0, critMult: 1, statusChance: 0, stagger: 20, knockback: 2, dir: D.clone(), point: e.pos.clone().setY(e.pos.y + 1), source: ctx.player, kind: 'ability', tags: ['ally'] });
    if (a.id === 'theodore') (ctx.combat as CombatX).stick(e, 4);
    if (Math.random() < 0.3) bark(a.who, pick(a.cry));
  }
}
