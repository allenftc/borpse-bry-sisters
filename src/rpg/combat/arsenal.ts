import { stub } from '../core/stub';
import type { ArsenalApi } from '../core/types';
export function createArsenal(): ArsenalApi {
  return stub<ArsenalApi>('arsenal', { mods: {}, gear: {}, ownedMods: [], ownedGear: [], items: {}, equipped: { suit: '', melee: '', ranged: '' }, version: 0, recipes: () => [], statSheet: () => [], count: () => 0, stat: () => 0, weaponDamage: () => ({ blunt: 10 }), itemInfo: (id) => ({ name: id, desc: '', icon: '•', rarity: 'common' }) });
}
