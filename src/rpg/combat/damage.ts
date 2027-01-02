/** Pure damage maths: element pairing, effectiveness tables, armour, shields and crits. No three.js, no DOM. */
import type { BaseElement, ComboElement, DamageMap, DamageType, Faction, HealthClass, PhysicalType, StatusInstance } from '../core/types';

export const PHYSICAL: PhysicalType[] = ['blunt', 'pierce', 'slash'];
export const BASE_ELEMENTS: BaseElement[] = ['heat', 'cold', 'shock', 'toxin'];
export const COMBO_ELEMENTS: ComboElement[] = ['blast', 'corrosive', 'gas', 'magnetic', 'radiation', 'viral'];
export const ALL_TYPES: DamageType[] = [...PHYSICAL, ...BASE_ELEMENTS, ...COMBO_ELEMENTS, 'true'];

/** Name, icon and colour of each damage type, for the HUD, damage numbers and hit sparks. */
export const TYPE_INFO: Record<DamageType, { name: string; icon: string; color: number; proc: string }> = {
  blunt: { name: 'Blunt', icon: '🔨', color: 0xe8ddc8, proc: 'Wobble: staggers, and every stack makes the next stagger bigger' },
  pierce: { name: 'Pierce', icon: '📌', color: 0xdfe6ea, proc: 'Deflated: deals 30% less damage and is easier to crit' },
  slash: { name: 'Slash', icon: '🔪', color: 0xf3cdb4, proc: 'Juice: leaks marinade, true damage that ignores armour' },
  heat: { name: 'Heat', icon: '🔥', color: 0xff8a3c, proc: 'Sizzle: burns, and melts half the armour while it lasts' },
  cold: { name: 'Cold', icon: '❄️', color: 0x9fdcff, proc: 'Chill: slows more with each stack, then freezes solid' },
  shock: { name: 'Shock', icon: '⚡', color: 0xa9c4ff, proc: 'Jolt: arcs to everyone nearby and stuns for a moment' },
  toxin: { name: 'Toxin', icon: '🧪', color: 0xa6d65a, proc: 'Food Poisoning: damage over time that goes straight through marinade' },
  blast: { name: 'Blast', icon: '💥', color: 0xffc06a, proc: 'Delayed Oven: detonates after a moment, harder per stack' },
  corrosive: { name: 'Corrosive', icon: '🍋', color: 0xd3e04a, proc: 'Pickled: strips 8% armour per stack' },
  gas: { name: 'Gas', icon: '💨', color: 0x9fc46c, proc: 'Cloud: the target carries a cloud that harms everyone around it' },
  magnetic: { name: 'Magnetic', icon: '🧲', color: 0xb58cff, proc: 'Fridge Magnet: marinade takes far more damage and stops refilling' },
  radiation: { name: 'Radiation', icon: '☢️', color: 0xf5d76e, proc: 'Microwaved: forgets whose side it is on' },
  viral: { name: 'Viral', icon: '🦠', color: 0xff9ac0, proc: 'Gone Viral: all damage to health is multiplied' },
  true: { name: 'True', icon: '✨', color: 0xffffff, proc: '' },
};

const PAIRS: Record<string, ComboElement> = {
  'cold+heat': 'blast', 'shock+toxin': 'corrosive', 'heat+toxin': 'gas', 'cold+shock': 'magnetic', 'heat+shock': 'radiation', 'cold+toxin': 'viral',
};
export function pairElement(a: BaseElement, b: BaseElement): ComboElement | null {
  return PAIRS[[a, b].sort().join('+')] ?? null;
}
export const isBase = (t: string): t is BaseElement => (BASE_ELEMENTS as string[]).includes(t);

/**
 * Pair up base elements in the order given (the weapon's mod slots, innate elements last).
 * The same element twice merges at its first position. 1st+2nd combine, then 3rd+4th.
 */
export function combineElements(order: { type: DamageType; amount: number }[]): DamageMap {
  const base: { type: BaseElement; amount: number }[] = [];
  const out: DamageMap = {};
  for (const e of order) {
    if (e.amount <= 0) continue;
    if (!isBase(e.type)) { out[e.type] = (out[e.type] ?? 0) + e.amount; continue; }
    const same = base.find((b) => b.type === e.type);
    if (same) same.amount += e.amount;
    else base.push({ type: e.type, amount: e.amount });
  }
  for (let i = 0; i < base.length; i += 2) {
    const a = base[i], b = base[i + 1];
    const t: DamageType = b ? pairElement(a.type, b.type)! : a.type;
    out[t] = (out[t] ?? 0) + a.amount + (b?.amount ?? 0);
  }
  return out;
}

type Table = Partial<Record<DamageType, number>>;
/** Damage multiplier by what the health bar is made of. Missing = ×1. */
export const HEALTH_TABLE: Record<HealthClass, Table> = {
  flesh: { slash: 1.25, blunt: 0.9, heat: 1.25, toxin: 1.5, viral: 1.5, gas: 1.25, magnetic: 0.75 },
  machine: { blunt: 1.25, slash: 0.75, shock: 1.5, magnetic: 1.25, corrosive: 1.25, toxin: 0.5, viral: 0.75, gas: 0.6 },
  armor: { pierce: 1.5, slash: 0.6, corrosive: 1.75, radiation: 1.5, heat: 0.8, blast: 0.85, viral: 0.75 },
  produce: { slash: 1.5, blunt: 1.25, heat: 1.5, cold: 1.25, pierce: 0.8, toxin: 0.75, shock: 0.6, radiation: 0.8 },
  digital: { shock: 1.5, magnetic: 1.75, viral: 1.5, radiation: 1.25, heat: 0.5, toxin: 0.25, gas: 0.25, pierce: 0.9 },
};
/** Extra multiplier by faction, on top of the health table. */
export const FACTION_TABLE: Record<Faction, Table> = {
  pig: {},
  kitchen: { corrosive: 1.25, cold: 1.25, heat: 0.75 },
  kebab: { cold: 1.35, radiation: 1.25, viral: 1.15, heat: 0.5 },
  orchard: { gas: 1.5, heat: 1.15, toxin: 1.15, corrosive: 0.85 },
  wild: { heat: 1.2, blast: 1.25, toxin: 0.75 },
  glitch: { magnetic: 1.2, blast: 1.15, cold: 0.75 },
};
/** Multiplier against marinade (shields). Toxin ignores them altogether. */
export const SHIELD_TABLE: Table = { magnetic: 1.75, cold: 1.5, shock: 1.25, blunt: 1.25, heat: 0.75, slash: 0.85, corrosive: 0.75, radiation: 0.9 };

export function effectiveness(t: DamageType, hc: HealthClass, f: Faction): number {
  return (HEALTH_TABLE[hc][t] ?? 1) * (FACTION_TABLE[f][t] ?? 1);
}
/** Fraction of damage that gets through `armor` points. 300 armour halves damage. */
export const ARMOR_K = 300;
export const armorPass = (armor: number) => ARMOR_K / (ARMOR_K + Math.max(0, armor));
/** Fighting above your level is harder, below it easier. Gentle: gear matters more. */
export function levelFactor(src: number, tgt: number): number {
  const d = src - tgt;
  return d >= 0 ? Math.min(1.3, 1 + d * 0.025) : Math.max(0.5, 1 + d * 0.03);
}

const find = (s: StatusInstance[], t: DamageType) => s.find((i) => i.type === t);
/** Armour left after Sizzle and Pickled. */
export function armorAfterStatus(armor: number, s: StatusInstance[]): number {
  const c = find(s, 'corrosive')?.stacks ?? 0;
  return armor * (1 - Math.min(0.8, c * 0.08)) * (find(s, 'heat') ? 0.5 : 1);
}
export function viralFactor(s: StatusInstance[]): number {
  const v = find(s, 'viral')?.stacks ?? 0;
  return v ? 1.75 + (v - 1) * 0.15 : 1;
}
export function shieldVulnerability(s: StatusInstance[]): number {
  const m = find(s, 'magnetic')?.stacks ?? 0;
  return m ? 1.75 + (m - 1) * 0.15 : 1;
}
/** What a Deflated attacker's damage is multiplied by. */
export const weakenFactor = (s: StatusInstance[]) => (find(s, 'pierce') ? 0.7 : 1);

/** Crit chance above 100% guarantees a tier and rolls for the next: 1 yellow, 2 orange, 3 red. */
export function critTier(chance: number, rnd: number): number {
  const c = Math.max(0, chance);
  return Math.floor(c) + (rnd < c - Math.floor(c) ? 1 : 0);
}
export const critFactor = (tier: number, mult: number) => 1 + tier * (Math.max(1, mult) - 1);

export interface Defence { healthClass: HealthClass; faction: Faction; armor: number; shield: number; level: number; statuses: StatusInstance[] }
export interface Split { shield: number; health: number; /** share of each type in what was dealt, before mitigation */ raw: number }
/** Run a damage map through shields, tables and armour. `mult` covers crits, buffs and levels. */
export function resolve(damage: DamageMap, d: Defence, mult: number): Split {
  let raw = 0, sh = 0;
  const sv = shieldVulnerability(d.statuses);
  for (const k in damage) {
    const t = k as DamageType;
    const a = (damage[t] ?? 0) * mult;
    raw += a;
    if (t !== 'toxin') sh += a * (SHIELD_TABLE[t] ?? 1) * sv;
  }
  const through = d.shield <= 0 || sh <= 0 ? 1 : Math.max(0, 1 - d.shield / sh);
  const absorbed = d.shield <= 0 ? 0 : Math.min(d.shield, sh);
  const pass = armorPass(armorAfterStatus(d.armor, d.statuses));
  const vf = viralFactor(d.statuses);
  let health = 0;
  for (const k in damage) {
    const t = k as DamageType;
    const a = (damage[t] ?? 0) * mult * (t === 'toxin' ? 1 : through);
    if (a > 0) health += a * effectiveness(t, d.healthClass, d.faction) * (t === 'true' ? 1 : pass) * vf;
  }
  return { shield: absorbed, health, raw };
}
export function total(d: DamageMap): number {
  let s = 0;
  for (const k in d) s += d[k as DamageType] ?? 0;
  return s;
}
/** Scale into `out` (cleared first), so per-hit maps can be reused. */
export function scale(d: DamageMap, k: number, out: DamageMap = {}): DamageMap {
  for (const t in out) delete out[t as DamageType];
  for (const t in d) out[t as DamageType] = (d[t as DamageType] ?? 0) * k;
  return out;
}
/** Which types proc: chance over 100% gives several; types are picked by their share of the damage. */
export function rollProcs(damage: DamageMap, chance: number, rnd: () => number, out: DamageType[] = []): DamageType[] {
  let n = Math.floor(chance) + (rnd() < chance - Math.floor(chance) ? 1 : 0);
  const sum = total(damage) - (damage.true ?? 0);
  if (sum <= 0) return out;
  while (n-- > 0) {
    let r = rnd() * sum;
    for (const k in damage) {
      if (k === 'true') continue;
      r -= damage[k as DamageType] ?? 0;
      if (r <= 0) { out.push(k as DamageType); break; }
    }
  }
  return out;
}

/** The dominant type of a hit, for colour. */
export function mainType(d: DamageMap): DamageType {
  let best: DamageType = 'blunt', b = -1;
  for (const k in d) {
    const t = k as DamageType;
    const v = (d[t] ?? 0) * ((PHYSICAL as string[]).includes(t) ? 0.7 : 1.3);
    if (v > b) { b = v; best = t; }
  }
  return best;
}

/** Suggested enemy growth. Base numbers are for level 1. */
export const enemyHealth = (base: number, level: number) => base * (1 + 0.2 * (level - 1) + 0.04 * (level - 1) ** 2);
/** Extra health per boss so that each fight, at its own level with a plausible build, runs 3-6 minutes. */
export const BOSS_HP: Record<string, number> = { boss_pathguppy: 4.2, boss_glitchcharig: 3.6, boss_wireframe: 1.8, boss_kebabking: 1.35, boss_earwhen: 1.4, boss_allen: 0.85 };
export const enemyArmor = (base: number, level: number) => base * (1 + 0.045 * (level - 1));
export const enemyDamage = (base: number, level: number) => base * 1.8 * (1 + 0.12 * (level - 1) + 0.004 * (level - 1) ** 2);

/** Total xp needed to be at a level (1..40). */
export const MAX_LEVEL = 40;
export const xpForLevel = (l: number) => 80 * (l - 1) ** 2 + 70 * (l - 1);
export function levelFromXp(xp: number): number {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++;
  return l;
}
