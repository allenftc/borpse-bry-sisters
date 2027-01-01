import * as THREE from 'three';
import type { ArsenalX } from './arsenal';
import { CONSUMABLES } from './items';
import type { Kenji } from './player';

export const usable = (a: ArsenalX): string[] => CONSUMABLES.filter((c) => a.count(c) > 0);
const at = new THREE.Vector3();
/** Eat it. False when it would be wasted or there is none. */
export function useItem(k: Kenji, id: string): boolean {
  const c = k.ctx;
  const no = (s: string) => { k.vfx.text(at.set(k.pos.x, k.pos.y + 1.8, k.pos.z), s, '#ffd0b0'); c.audio.sfx('denied', { volume: 0.4 }); return false; };
  if (!k.ars.count(id)) return no('NONE LEFT');
  const glow = (color: number) => k.vfx.emit(k.chest(at), { tile: 0, count: 14, color, size: [0.05, 0.12], speed: [0.6, 1.8], life: [0.5, 1], gravity: -2, add: true, gain: 1.8, area: 0.5 });
  switch (id) {
    case 'potion':
      if (k.hp >= k.maxHp) return no('ALREADY FULL');
      k.combat.heal(k, k.maxHp * 0.45);
      glow(0x8be28b);
      break;
    case 'energydrink':
      if (k.energy >= k.maxEnergy) return no('ALREADY FULL');
      k.gainEnergy(75);
      glow(0x8fb4ff);
      break;
    case 'pie': k.buffs.add('pie', 'Farmhouse Pie', '🥧', 15, { regen: 0.05 }); glow(0xffc27a); break;
    case 'chilioil': k.buffs.add('chilioil', 'Chili Oil', '🌶️', 40, { heat: 0.45 }); glow(0xff7030); break;
    case 'tofu': k.shield = k.maxShield * 1.6; glow(0xfff4dc); k.vfx.ring(k.pos, 2, 0xfff0d0, 0.5); break;
    default: return false;
  }
  k.ars.takeItem(id, 1);
  c.audio.sfx(id === 'pie' || id === 'tofu' ? 'eat' : 'drink');
  if (!k.melee.busy) k.anim.play(id === 'pie' || id === 'tofu' ? 'eat' : 'use', 0.7, 'upper');
  return true;
}
