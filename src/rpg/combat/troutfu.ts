/** Trout-Fu: five moves that work with any weapon, once Trout has taught them. Level 2 is the version he charges for. */
import * as THREE from 'three';
import type { Combatant, DamageMap } from '../core/types';
import type { Action } from '../core/input';
import { scale, total } from './damage';
import type { Kenji } from './player';

export type FuId = 'uppercut' | 'bellyflop' | 'cyclone' | 'tailwhip' | 'riverrush';
export interface FuDef { id: FuId; name: string; master: string; how: string; keys: Action[]; does: string; level2: string; cost: number }
export const TROUT_FU: FuDef[] = [
  { id: 'uppercut', name: 'Upstream Uppercut', master: 'Salmon Leap', how: 'Roll, then hit, during the roll or straight after it.', keys: ['dodge', 'light'], does: 'A rising corkscrew that takes you and whoever you hit into the air. Hit again up there for a Belly Flop.', level2: 'Wider, harder, and gives back 15 stamina when it lands.', cost: 350 },
  { id: 'bellyflop', name: 'Tidal Belly Flop', master: 'High Tide', how: 'Jump, then hit.', keys: ['jump', 'light'], does: 'You dive flat and hit the ground with a wave all round you.', level2: 'A bigger wave that also washes shots out of the air.', cost: 420 },
  { id: 'cyclone', name: 'Trout Cyclone', master: 'The Big Drain', how: 'Four light hits in a row. The fourth is the Cyclone.', keys: ['light', 'light', 'light', 'light'], does: 'A spinning vortex you can steer. Hits everyone round you twice.', level2: 'Wider, and every landed Cyclone takes 1.5 seconds off your abilities.', cost: 480 },
  { id: 'tailwhip', name: 'Tail-Whip Counter', master: 'Riptide Parry', how: 'Hold block, then heavy.', keys: ['block', 'heavy'], does: 'A sweep all round you that throws enemies back and knocks shots out of the air.', level2: 'Shots go back to whoever sent them.', cost: 520 },
  { id: 'riverrush', name: 'River Rush', master: 'Spring Flood', how: 'Land two or more light hits, then heavy.', keys: ['light', 'light', 'heavy'], does: 'You ride a wave straight through them. The more hits before it, the harder it lands.', level2: 'Hits 30% harder, and adds twice as much to the combo counter.', cost: 600 },
];
export const fuDef = (id: FuId) => TROUT_FU.find((f) => f.id === id)!;

const V = new THREE.Vector3();
/** Water thrown up and out round a point. */
export function surf(k: Kenji, at: THREE.Vector3, r: number, n = 40, up = 5) {
  k.vfx.ring(at, r, 0x8fe6ff, 0.42);
  k.vfx.emit(V.copy(at).setY(at.y + 0.2), { tile: 6, count: n, color: 0xbfe9ff, color2: 0xffffff, size: [0.06, 0.2], speed: [up * 0.6, up + r * 1.4], life: [0.3, 0.7], gravity: 15, dir: new THREE.Vector3(0, 1, 0), spread: 1.25, stretch: true, alpha: 0.85, area: 0.5 });
}
export function hitAll(k: Kenji, list: Combatant[], mult: number, o: { stagger: number; kb: number; up?: number; tag: string; each?: (c: Combatant) => void }): number {
  const wd = k.ars.weaponDamage('melee'), all = total(wd);
  // half what the weapon does, half river: it stays useful whatever you carry
  const damage: DamageMap = scale(wd, mult * 0.75, {});
  damage.cold = (damage.cold ?? 0) + all * mult * 0.3;
  let n = 0;
  for (const c of list) {
    const dir = new THREE.Vector3(c.pos.x - k.pos.x, 0, c.pos.z - k.pos.z).normalize();
    const r = k.combat.deal(c, { damage: { ...damage }, critChance: k.ars.stat('melee', 'critChance') * (1 + (k.comboMult - 1) * 0.06), critMult: k.ars.stat('melee', 'critMult'), statusChance: k.ars.stat('melee', 'statusChance'), stagger: o.stagger, knockback: o.kb, dir, point: new THREE.Vector3(c.pos.x, c.pos.y + c.height * 0.55, c.pos.z), source: k, kind: 'melee', tags: [o.tag] });
    if (r.total <= 0) continue;
    n++;
    if (o.up && !c.isBoss) c.vel.y = Math.max(c.vel.y, o.up);
    o.each?.(c);
  }
  return n;
}
