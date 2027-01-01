/** What each status does, and for how long. Pure: reads and edits `Combatant.statuses`. */
import type { Combatant, DamageType, StatusInstance } from '../core/types';

export const STATUS_TIME: Record<DamageType, number> = {
  blunt: 6, pierce: 7, slash: 6, heat: 6, cold: 6, shock: 5, toxin: 6, blast: 1.6, corrosive: 9, gas: 6, magnetic: 7, radiation: 8, viral: 7, true: 0,
};
export const MAX_STACKS = 10;
export const BOSS_STACKS = 5;
/** Damage per second per stack as a share of the hit that caused it. */
export const DOT_SHARE: Partial<Record<DamageType, number>> = { slash: 0.3, heat: 0.3, toxin: 0.3, gas: 0.25, shock: 0.3, blast: 0.9 };
export const SHOCK_RANGE = 5;
export const GAS_RANGE = 3.6;
/** Chill stacks at which a target freezes solid, and for how long. */
export const FREEZE_AT = 6;
export const FREEZE_TIME = 3;

export const getStatus = (c: Combatant, t: DamageType): StatusInstance | undefined => c.statuses.find((s) => s.type === t);
export const stacksOf = (c: Combatant, t: DamageType) => getStatus(c, t)?.stacks ?? 0;

/** Add stacks and refresh the timer. Returns the instance, or null when nothing was added. */
export function addStatus(c: Combatant, type: DamageType, dps: number, stacks: number, timeMult: number): StatusInstance | null {
  const time = STATUS_TIME[type] * timeMult * (c.isBoss && type !== 'blast' ? 0.6 : 1);
  if (time <= 0) return null;
  const cap = c.isBoss ? BOSS_STACKS : MAX_STACKS;
  let s = getStatus(c, type);
  if (!s) c.statuses.push((s = { type, stacks: 0, time: 0, dps: 0 }));
  for (let i = 0; i < stacks; i++) {
    if (s.stacks < cap) { s.stacks++; s.dps += dps; }
    else s.dps += Math.max(0, dps - s.dps / s.stacks);
  }
  // the fuse keeps burning; everything else refreshes
  s.time = type === 'blast' && s.stacks > stacks ? s.time : Math.max(s.time, time);
  return s;
}
/** Movement and attack speed left from Chill alone. */
export function chillFactor(c: Combatant): number {
  const n = stacksOf(c, 'cold');
  return n ? Math.max(c.isBoss ? 0.65 : 0.35, 0.85 - (n - 1) * 0.1) : 1;
}
/** Colour a status tints its victim, strongest wins. */
const TINT: [DamageType, number, number][] = [
  ['cold', 0x8fd0ff, 0.35], ['heat', 0xff6a20, 0.3], ['toxin', 0x7fb83a, 0.25], ['radiation', 0xf0c840, 0.3], ['corrosive', 0xb8c83a, 0.25], ['viral', 0xff7fb0, 0.22], ['magnetic', 0x9a78ff, 0.22], ['gas', 0x88aa50, 0.2],
];
export function tintOf(c: Combatant): [number, number] | null {
  for (const [t, col, a] of TINT) { const n = stacksOf(c, t); if (n) return [col, Math.min(0.7, a + n * 0.03)]; }
  return null;
}
