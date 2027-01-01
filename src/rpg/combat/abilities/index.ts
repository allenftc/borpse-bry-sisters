import type { Ability } from './types';
export type { Ability } from './types';
export const ABILITIES: Record<string, Ability[]> = {};
export const abilitiesOf = (suit: string): Ability[] => ABILITIES[suit] ?? [];
