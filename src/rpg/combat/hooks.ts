import * as THREE from 'three';
import type { Combatant, HitInfo } from '../core/types';
import type { PlayerHooks } from './combat';
import { scale, total } from './damage';
import type { Kenji } from './player';

/** Where special mods, set bonuses and suit passives touch the damage pipeline. */
export function playerHooks(k: Kenji): PlayerHooks {
  const o = { mult: 1, crit: 0, critMult: 0, status: 0 };
  let hits = 0, busy = false;
  const sp = (s: string) => k.ars.special(s);
  return {
    statusTime: () => (k.ars.stat(k.weaponMode === 'ranged' || k.aiming ? 'ranged' : 'melee', 'statusDuration') || 1),
    cheatDeath: () => k.cheatDeath(),
    outgoing(target: Combatant, hit: HitInfo) {
      const melee = hit.kind === 'melee', gun = hit.kind === 'ranged', tags = hit.tags;
      o.crit = k.buffs.sum('crit');
      o.critMult = 0;
      o.status = k.buffs.sum('status');
      let m = 1 + k.buffs.sum('damage') + (melee ? k.buffs.sum('melee') : gun ? k.buffs.sum('ranged') : 0);
      const suit = k.ars.equipped.suit;
      if (suit === 'suit_speedrunner') m += Math.min(0.4, Math.hypot(k.vel.x, k.vel.z) * 0.033);
      if (suit === 'suit_silicone' && k.combat.isStuck(target)) m += 0.2;
      if (k.critNext > 0 && hit.kind !== 'ability' && !tags?.includes('beam')) { o.crit += 1; k.critNext = 0; }
      if (melee) {
        const step = k.comboMult - 1;
        o.crit += step * 0.07 * sp('hogWild') * 0.5;
        o.status += step * 0.06 * sp('weepingOnions') * 0.5;
        const ch = sp('charcuterie');
        if (ch) m *= 1 + 0.16 * ch * target.statuses.length;
      }
      if (gun) {
        if (tags?.includes('firstBite')) m *= 1 + 0.4 * sp('firstBite');
        if (tags?.includes('hangTime')) m *= 1 + 0.15 * sp('hangTime');
      }
      const dread = sp('auraDread');
      if (dread && target.armor > 0 && target.pos.distanceToSquared(k.pos) < 400) m *= (300 + target.armor) / (300 + target.armor * (1 - 0.04 * dread));
      // sneak attack on someone looking the other way
      if (k.sneaking && !target.isBoss && target.hp >= target.maxHp && !(target as { alerted?: boolean }).alerted) { m *= 2.5; o.crit += 0.5; }
      o.mult = m;
      return o;
    },
    dealt(target, hit, res) {
      k.noteCombat();
      if (busy || res.total <= 0) return;
      busy = true;
      try {
        const weapon = hit.kind === 'melee' || hit.kind === 'ranged';
        if (res.crit) {
          const ep = sp('energyPork');
          if (ep && Math.random() < 0.25) k.gainEnergy(2 * ep);
          if (weapon && sp('setButcher') && !res.killed) k.combat.applyStatus(target, 'slash', total(hit.damage) * 0.25, k);
        }
        // elemental buffs ride along as their own small hit
        if (weapon && !res.killed) for (const e of ['heat', 'cold', 'shock'] as const) {
          const v = k.buffs.sum(e);
          if (v > 0) k.combat.deal(target, { ...hit, damage: { [e]: total(hit.damage) * v }, critChance: 0, statusChance: 0.25, stagger: 0, knockback: 0, kind: 'ability', tags: ['extra'] });
        }
        if (k.ars.equipped.suit === 'suit_tesla' && (hit.damage.shock || hit.damage.radiation || hit.damage.magnetic)) k.shield = Math.min(k.maxShield, k.shield + Math.min(k.maxShield * 0.04, res.total * 0.05));
        if (weapon && sp('setStorm') && ++hits % 12 === 0) {
          const at = new THREE.Vector3(target.pos.x, target.pos.y + target.height, target.pos.z);
          k.vfx.bolt(at.clone().setY(at.y + 11), at);
          k.vfx.light(at, 0xa9c4ff, 50, 0.25);
          k.ctx.audio.sfx('thunder', { pos: at, volume: 0.6 });
          k.combat.explode(k, target.pos.clone(), 3, { damage: k.power({ shock: 70 }), critChance: 0.2, critMult: 2, statusChance: 1, stagger: 25, knockback: 2, kind: 'ability', tags: ['quiet'] });
        }
        const rc = sp('ricochet');
        if (rc && hit.kind === 'ranged' && !hit.tags?.includes('beam') && !hit.tags?.includes('hotPotato')) {
          const next = nearestTo(k, target, 9);
          if (next) {
            const to = new THREE.Vector3(next.pos.x, next.pos.y + next.height * 0.6, next.pos.z);
            k.vfx.tracer(hit.point, to, 0.03, 0xffe0a0, 0.12);
            k.combat.deal(next, { ...hit, damage: scale(hit.damage, 0.22 * rc, {}), dir: to.clone().sub(hit.point).normalize(), point: to, tags: ['ricochet'] });
          }
        }
        if (res.killed && sp('popcorn') && hit.tags?.includes('headshot')) {
          const c = new THREE.Vector3(target.pos.x, target.pos.y + target.height * 0.6, target.pos.z);
          k.vfx.emit(c, { tile: 15, count: 30, color: 0xfff2d0, color2: 0xf2d890, size: [0.05, 0.12], speed: [4, 10], life: [0.6, 1.2], gravity: 15 });
          k.combat.explode(k, c, 5, { damage: { blast: target.maxHp * 0.2 * sp('popcorn') }, critChance: 0, critMult: 1, statusChance: 0.3, stagger: 30, knockback: 6, kind: 'ability' });
        }
      } finally { busy = false; }
    },
  };
}
export function nearestTo(k: Kenji, from: Combatant, range: number, skip?: Set<number>): Combatant | null {
  let b: Combatant | null = null, bd = range;
  for (const c of k.combat.combatants) {
    if (c === from || !c.alive || skip?.has(c.id) || !k.combat.isHostile(k, c)) continue;
    const d = c.pos.distanceTo(from.pos);
    if (d < bd) { bd = d; b = c; }
  }
  return b;
}
