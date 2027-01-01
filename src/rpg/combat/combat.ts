import { stub } from '../core/stub';
import type { Combatant, CombatApi } from '../core/types';
export function createCombat(): CombatApi {
  const combatants: Combatant[] = [];
  return stub<CombatApi>('combat', { combatants, register(c) { combatants.push(c); }, unregister(c) { const i = combatants.indexOf(c); if (i >= 0) combatants.splice(i, 1); }, query: () => [], isHostile: () => false, deal: () => ({ total: 0, crit: 0, killed: false, blocked: false, procs: [] }), telegraph: () => () => undefined });
}
