/** Gear registry and the pure build maths (mods + rank + level → final numbers). Runs in Node for tests. */
import type { DamageMap, DamageType, GearDef, GearSlot, ModDef, OwnedGear, OwnedMod, Polarity, StatId } from '../core/types';
import { BASE_ELEMENTS, combineElements, PHYSICAL, total } from './damage';
import { isAura, MODS, SETS, SUIT_STATS } from './mods';

const P: Record<string, Polarity | null> = { t: 'tusk', r: 'trotter', s: 'snout', c: 'curl', '-': null };
const pol = (s: string) => [...s].map((c) => P[c]);
const g = (slot: GearSlot, id: string, kind: string, name: string, icon: string, polarities: string, source: string, base: Record<string, number>, desc: string): GearDef =>
  ({ id, slot, name, desc, icon, polarities: pol(polarities), source, base, kind });

const LIST: GearDef[] = [
  /* suits: 8 slots + aura */
  g('suit', 'suit_classic', 'classic', 'The Classic Onesie', '🐷', 'r--c----t', 'Yours. Always was.',
    { health: 120, shield: 60, armor: 60, energy: 100, stamina: 100, speed: 1 },
    'Cream fleece, reinforced seat, red neckerchief. Passive, Snack Metabolism: kills give back 3% health, and food you pick up does twice the good.'),
  g('suit', 'suit_tesla', 'tesla', 'Kingger Mk. IV', '⚡', 's-c--s--r', "Kingger's lab",
    { health: 90, shield: 130, armor: 40, energy: 130, stamina: 90, speed: 1 },
    'Copper piping, forty metres of wire and a waiver. Passive, Grounded: shock damage you deal refills your marinade, and marinade refills a second sooner.'),
  g('suit', 'suit_rivermonk', 'rivermonk', 'River Monk Gi', '🐟', 'c-s-r---s', "Trout's trials",
    { health: 100, shield: 80, armor: 50, energy: 120, stamina: 130, speed: 1.03 },
    'Woven from river reeds and silence. Passive, Be the Current: perfect dodges and parries add 8 combo and chill everyone near.'),
  g('suit', 'suit_speedrunner', 'speedrunner', 'Any% Tracksuit', '👟', 's--s-c--s', "Charig's closet",
    { health: 85, shield: 70, armor: 30, energy: 120, stamina: 150, speed: 1.14 },
    "Smells of energy drink and a cleared schedule. Passive, Momentum: the faster you're moving, the harder you hit, up to +40%."),
  g('suit', 'suit_wireframe', 'wireframe', 'The Wireframe', '🔷', 'c-c--s--c', "Kioff's render farm",
    { health: 80, shield: 110, armor: 20, energy: 160, stamina: 100, speed: 1.05 },
    'Textures sold separately. Passive, Noclip: one hit in six passes straight through you.'),
  g('suit', 'suit_kebabking', 'kebabking', 'Royal Regalia', '👑', 't-rc---tt', 'The Kebab throne',
    { health: 150, shield: 90, armor: 110, energy: 110, stamina: 90, speed: 0.96 },
    'Taken in for a smaller king. Passive, Divine Right: every kill adds 3% damage for 12 seconds, up to +30%. Peasants tip better.'),
  g('suit', 'suit_silicone', 'silicone', 'The Mold Suit', '🫠', 's-rc--t-', "Theodore's back room",
    { health: 110, shield: 100, armor: 70, energy: 130, stamina: 110, speed: 1.02 },
    'Food-grade, oven-safe to 230°. Passive, Flexible: one hit in five bounces off, and anything stuck to the floor takes 20% more damage from you.'),
  /* melee */
  g('melee', 'tusks', 'tusks', 'Twin Tusks', '🦷', 't-s-----', 'Grew them yourself',
    { blunt: 8, pierce: 10, slash: 10, critChance: 0.18, critMult: 2, statusChance: 0.12, attackSpeed: 1.1, reach: 2.1, comboDuration: 5, heavyDamage: 1, stagger: 10 },
    'Shed, sharpened and strapped to the trotters. Quick, even-handed and very personal.'),
  g('melee', 'pitchfork', 'pitchfork', "Rickley's Pitchfork", '🔱', 't--r----', "Kingger's lab",
    { blunt: 4, pierce: 32, slash: 6, critChance: 0.22, critMult: 2.2, statusChance: 0.1, attackSpeed: 0.95, reach: 3.3, comboDuration: 5, heavyDamage: 1.1, stagger: 13 },
    'Three points, all of them good. Long thrusts that line enemies up like hay bales.'),
  g('melee', 'rollingpin', 'rollingpin', 'The Rolling Pin', '🥖', 'r-t-----', "Kingger's lab",
    { blunt: 38, pierce: 0, slash: 2, critChance: 0.12, critMult: 1.8, statusChance: 0.28, attackSpeed: 1, reach: 2.4, comboDuration: 6, heavyDamage: 1.15, stagger: 20 },
    'Solid maple. Every hit wobbles something. Flour included.'),
  g('melee', 'troutblades', 'troutblades', 'Trout Blades', '🗡️', 's-c-----', "Trout's dojo",
    { blunt: 2, pierce: 6, slash: 16, cold: 8, critChance: 0.16, critMult: 1.9, statusChance: 0.26, attackSpeed: 1.35, reach: 2.2, comboDuration: 5, heavyDamage: 0.95, stagger: 8 },
    'Forged in meltwater, shaped like regret. The fastest pair on the river, with a chill built in.'),
  g('melee', 'greatfork', 'greatfork', "Hwang's Greatfork", '🍴', 't--t----', 'The Grand Feast',
    { blunt: 26, pierce: 48, slash: 20, critChance: 0.26, critMult: 2.5, statusChance: 0.16, attackSpeed: 0.74, reach: 3.6, comboDuration: 6, heavyDamage: 1.35, stagger: 30 },
    "Allen's own. Two metres of cutlery with an appetite. Slow, enormous, unforgiving."),
  g('melee', 'tenderizer', 'tenderizer', 'The Tenderizer', '🔨', 't-r-----', "Kingger's lab",
    { blunt: 74, pierce: 10, slash: 0, critChance: 0.14, critMult: 2, statusChance: 0.24, attackSpeed: 0.68, reach: 2.9, comboDuration: 7, heavyDamage: 1.5, stagger: 38 },
    'A mallet from a robot the size of a shed. Every blow shakes the ground and everyone on it.'),
  g('melee', 'royalskewer', 'royalskewer', 'The Royal Skewer', '🍢', 't-c-----', 'Kebab Kingdom',
    { blunt: 0, pierce: 24, slash: 8, heat: 14, critChance: 0.3, critMult: 2.3, statusChance: 0.2, attackSpeed: 1.12, reach: 2.9, comboDuration: 5, heavyDamage: 1.05, stagger: 10 },
    "The King's duelling skewer, still warm. Precise, elegant, and it goes in one side of a conversation and out the other."),
  /* ranged */
  g('ranged', 'slingshot', 'slingshot', 'Walnut Slingshot', '🪃', 't-s-----', 'Whittled by Rickley',
    { blunt: 30, pierce: 10, slash: 0, critChance: 0.2, critMult: 2.2, statusChance: 0.15, fireRate: 2, magazine: 12, reload: 1.1, multishot: 1, punch: 0, reserve: 96, spread: 0.006, recoil: 0.6, charge: 0.55, speed: 46, stagger: 14 },
    'Hold to draw, let go to ruin an afternoon. A full draw doubles the damage and always staggers.'),
  g('ranged', 'corncannon', 'corncannon', 'Corn Cannon', '🌽', 't--r----', "Kingger's lab",
    { blunt: 7, pierce: 7, slash: 2, critChance: 0.12, critMult: 1.8, statusChance: 0.14, fireRate: 9.5, magazine: 60, reload: 2.1, multishot: 1, punch: 0, reserve: 420, spread: 0.022, recoil: 0.35, stagger: 3 },
    'Fully automatic sweetcorn. Kernels leave at the speed of sound and arrive lightly buttered.'),
  g('ranged', 'zapper', 'zapper', 'Kingger Zapper', '🔫', 's-c-----', "Kingger's lab",
    { shock: 11, critChance: 0.1, critMult: 2, statusChance: 0.2, fireRate: 9, magazine: 80, reload: 1.6, multishot: 1, punch: 0, reserve: 400, spread: 0, recoil: 0.06, range: 17, beam: 1, stagger: 2 },
    'A continuous arc that hops to two more targets. The safety is a drawing of a safety.'),
  g('ranged', 'chopstickbow', 'chopstickbow', 'Chopstick Bow', '🏹', 't-t-----', "Kingger's lab",
    { blunt: 4, pierce: 66, slash: 14, critChance: 0.34, critMult: 2.6, statusChance: 0.12, fireRate: 1.5, magazine: 1, reload: 0.55, multishot: 1, punch: 2, reserve: 60, spread: 0.002, recoil: 0.9, charge: 0.85, speed: 78, stagger: 24 },
    "Strung with noodle. Release just as it's fully drawn for a perfect shot: +50% crit."),
  g('ranged', 'creamcannon', 'creamcannon', 'Cream Cannon', '🍦', 'c-r-----', "Earwhen's creamery",
    { blunt: 22, cold: 20, critChance: 0.08, critMult: 1.8, statusChance: 0.42, fireRate: 3.4, magazine: 18, reload: 2.4, multishot: 1, punch: 0, reserve: 126, spread: 0.02, recoil: 0.7, speed: 27, gravity: 12, blastR: 2.4, stagger: 18 },
    'Four hundred PSI of whipped dairy. Splashes, chills and freezes. Earwhen will want it back.'),
  g('ranged', 'applelauncher', 'applelauncher', 'Apple Launcher', '🍎', 'r-t-----', "Cider Pete's shed",
    { blunt: 34, pierce: 0, slash: 12, blast: 62, critChance: 0.16, critMult: 2, statusChance: 0.3, fireRate: 1.7, magazine: 6, reload: 2.5, multishot: 1, punch: 0, reserve: 42, spread: 0.008, recoil: 1.6, speed: 31, gravity: 17, blastR: 4.4, bounces: 1, stagger: 45 },
    'Fermented past the point of no return. One bounce, one bang, a strong smell of October.'),
];
export const GEAR: Record<string, GearDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));
export const MAX_RANK = 30;
export const xpForRank = (r: number) => 28 * r * r;
export const rankFromXp = (xp: number) => Math.min(MAX_RANK, Math.floor(Math.sqrt(xp / 28)));

/* ── capacity ── */
export function drainOf(d: ModDef, rank: number, slot: Polarity | null): number {
  const match = slot === d.polarity;
  if (d.drain < 0) {
    const gain = -d.drain + rank;
    return -(match ? gain * 2 : slot ? Math.floor(gain * 0.75) : gain);
  }
  const n = d.drain + rank;
  return match ? Math.ceil(n / 2) : slot ? Math.ceil(n * 1.25) : n;
}
export function capacityOf(og: OwnedGear, mod: (uid: number) => OwnedMod | undefined): { used: number; max: number } {
  let used = 0, max = (10 + og.rank) * (og.supercharged ? 2 : 1);
  og.builds[og.build].forEach((uid, i) => {
    const o = uid === null ? undefined : mod(uid);
    if (!o) return;
    const d = drainOf(MODS[o.id], o.rank, og.polarities[i] ?? null);
    if (d < 0) max -= d;
    else used += d;
  });
  return { used, max };
}
export const slotCount = (s: GearSlot) => (s === 'suit' ? 9 : 8);

/* ── fusion ── */
const RARE = { common: 1, uncommon: 1.6, rare: 2.6, legendary: 4.5 } as const;
export const rankCost = (d: ModDef, rank: number) => ({ slop: Math.round(6 * RARE[d.rarity] * 1.75 ** rank), truffles: Math.round(10 * RARE[d.rarity] * 1.55 ** rank) });
export function dissolveValue(d: ModDef, rank: number): number {
  let s = 5 * RARE[d.rarity];
  for (let r = 0; r < rank; r++) s += rankCost(d, r).slop * 0.6;
  return Math.round(s);
}

/* ── final numbers ── */
export interface Stats {
  /** Final values, see `stat()` in arsenal.ts for units. */
  v: Partial<Record<StatId, number>>;
  /** Raw summed bonuses. */
  b: Partial<Record<StatId, number>>;
  damage: DamageMap;
  base: Record<string, number>;
}
export interface Part { def: GearDef; rank: number; mods: { def: ModDef; rank: number }[] }

/** Sets and specials active across everything worn. */
export function setBonuses(parts: Part[]): { stats: Partial<Record<StatId, number>>; specials: string[]; counts: Record<string, number> } {
  const counts: Record<string, number> = {};
  for (const p of parts) for (const m of p.mods) if (m.def.set) counts[m.def.set] = (counts[m.def.set] ?? 0) + 1;
  const stats: Partial<Record<StatId, number>> = {};
  const specials: string[] = [];
  for (const k in counts) for (const b of SETS[k].bonuses) {
    if (counts[k] < b.need) continue;
    for (const s in b.stats) stats[s as StatId] = (stats[s as StatId] ?? 0) + b.stats[s as StatId]!;
    if (b.special) specials.push(b.special);
  }
  return { stats, specials, counts };
}

/** Everything `part` ends up with, given the other worn pieces (`worn` includes part) and Kenji's level. */
export function compute(part: Part, worn: Part[], level: number): Stats {
  const suit = part.def.slot === 'suit';
  const b: Partial<Record<StatId, number>> = {};
  const elems: { type: DamageType; bonus: number }[] = [];
  const add = (k: StatId, v: number) => {
    b[k] = (b[k] ?? 0) + v;
    if ((BASE_ELEMENTS as string[]).includes(k)) elems.push({ type: k as DamageType, bonus: v });
  };
  const take = (stats: Partial<Record<StatId, number>>, k: number) => {
    for (const s in stats) if (SUIT_STATS.has(s as StatId) === suit) add(s as StatId, stats[s as StatId]! * k);
  };
  // own mods first: their slot order decides how elements pair
  for (const m of part.mods) take(m.def.stats, m.rank + 1);
  for (const p of worn) {
    if (p.def.slot === part.def.slot) continue;
    // the suit lends weapon stats to both weapons; weapons lend body stats to the suit. Weapons don't share with each other.
    if (suit || p.def.slot === 'suit') for (const m of p.mods) take(m.def.stats, m.rank + 1);
  }
  take(setBonuses(worn).stats, 1);
  const base = part.def.base, B = (k: StatId) => b[k] ?? 0;
  const rk = part.rank / MAX_RANK;
  const v: Partial<Record<StatId, number>> = {};
  let damage: DamageMap = {};
  if (suit) {
    const grow = 1 + (level - 1) * 0.085 + rk * 0.25;
    v.health = Math.round(base.health * (grow + B('health') * (1 + (level - 1) * 0.06)));
    v.shield = Math.round(base.shield * (grow + B('shield') * (1 + (level - 1) * 0.06)));
    v.armor = Math.round(base.armor * (1 + (level - 1) * 0.02) * (1 + B('armor')) + B('armor') * 40);
    v.energy = Math.round(base.energy * (1 + rk * 0.3 + B('energy')));
    v.stamina = Math.round(base.stamina * (1 + B('stamina')));
    v.speed = Math.max(0.6, base.speed * (1 + B('speed')));
    v.abilityStrength = Math.max(0.3, 1 + B('abilityStrength'));
    v.abilityDuration = Math.max(0.3, 1 + B('abilityDuration'));
    v.abilityRange = Math.max(0.35, 1 + B('abilityRange'));
    v.abilityEfficiency = Math.min(1.75, Math.max(0.4, 1 + B('abilityEfficiency')));
    v.lootLuck = 1 + B('lootLuck');
    v.xpGain = 1 + B('xpGain');
    v.dodge = 1 + B('dodge');
  } else {
    const dm = (1 + B('damage')) * (1 + rk * 0.3) * levelDamage(level);
    let T = 0;
    for (const k of PHYSICAL) T += base[k] ?? 0;
    for (const k of BASE_ELEMENTS) T += base[k] ?? 0;
    T += base.blast ?? 0;
    const order: { type: DamageType; amount: number }[] = elems.map((e) => ({ type: e.type, amount: T * e.bonus * dm }));
    for (const k of BASE_ELEMENTS) if (base[k]) order.push({ type: k, amount: base[k] * dm });
    if (base.blast) order.push({ type: 'blast', amount: base.blast * dm });
    damage = combineElements(order);
    for (const k of PHYSICAL) if (base[k]) damage[k] = base[k] * (1 + B(k)) * dm;
    v.damage = total(damage);
    v.critChance = (base.critChance ?? 0) * (1 + B('critChance'));
    v.critMult = 1 + ((base.critMult ?? 1.5) - 1) * (1 + B('critMult'));
    v.statusChance = (base.statusChance ?? 0) * (1 + B('statusChance'));
    v.statusDuration = 1 + B('statusDuration');
    v.attackSpeed = (base.attackSpeed ?? 1) * (1 + B('attackSpeed'));
    v.reach = (base.reach ?? 0) * (1 + B('reach'));
    v.comboDuration = (base.comboDuration ?? 5) * (1 + B('comboDuration'));
    v.heavyDamage = (base.heavyDamage ?? 1) * (1 + B('heavyDamage'));
    v.slideCrit = B('slideCrit');
    v.fireRate = (base.fireRate ?? 1) * (1 + B('fireRate'));
    v.magazine = Math.max(1, Math.round((base.magazine ?? 0) * (1 + B('magazine'))));
    v.reload = (base.reload ?? 1) / (1 + B('reload') + B('fireRate') * 0.25);
    v.multishot = (base.multishot ?? 1) + B('multishot');
    v.punch = (base.punch ?? 0) + B('punch');
    v.lifesteal = B('lifesteal');
  }
  for (const k of [...PHYSICAL, ...BASE_ELEMENTS]) v[k] = B(k);
  return { v, b, damage, base };
}
/** Weapon damage from Kenji's level alone. */
export const levelDamage = (level: number) => 1 + (level - 1) * 0.075;

/** Why a mod can't go in a slot, or null. `others` are the mods already in the build (not the target slot). */
export function installError(og: OwnedGear, slotIdx: number, mod: OwnedMod, lookup: (uid: number) => OwnedMod | undefined): string | null {
  const d = MODS[mod.id], def = GEAR[og.id];
  if (!d) return 'Kingger squints at it. That is not a mod.';
  if (slotIdx < 0 || slotIdx >= slotCount(def.slot)) return 'No such slot.';
  if (d.slot !== def.slot && !(d.slot === 'any' && def.slot !== 'suit')) return `That fits a ${d.slot === 'any' ? 'weapon' : d.slot}, not this.`;
  if (isAura(d) !== (def.slot === 'suit' && slotIdx === 8)) return isAura(d) ? 'Auras go in the aura slot.' : 'The aura slot only takes auras.';
  const b = og.builds[og.build];
  for (let i = 0; i < b.length; i++) {
    const uid = b[i];
    if (i === slotIdx || uid === null || uid === mod.uid) continue;
    const o = lookup(uid);
    if (!o) continue;
    if (o.id === mod.id) return 'One of each per build. The warranty was clear.';
    if (d.special?.startsWith('stance:') && MODS[o.id].special?.startsWith('stance:')) return 'One stance at a time. Trout insists.';
  }
  const trial: OwnedGear = { ...og, builds: og.builds.map((x) => [...x]) };
  const row = trial.builds[og.build], from = row.indexOf(mod.uid);
  if (from >= 0) row[from] = row[slotIdx];
  row[slotIdx] = mod.uid;
  const now = capacityOf(og, lookup), c = capacityOf(trial, lookup);
  if (c.used > c.max && c.used - c.max >= now.used - now.max) return `Not enough capacity (${c.used}/${c.max}). Rank up, match the polarity, or fit a Supercharger.`;
  return null;
}
