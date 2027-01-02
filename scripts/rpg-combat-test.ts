// Combat maths checks and a time-to-kill / time-to-death model.
//   node scripts/run-ts.mjs scripts/rpg-combat-test.ts
import { readFileSync, readdirSync } from 'node:fs';
import { resolve as path } from 'node:path';
import { armorPass, BOSS_HP, combineElements, critTier, effectiveness, enemyArmor, enemyDamage, enemyHealth, levelFactor, total } from '../src/rpg/combat/damage';
import { compute, GEAR, type Part } from '../src/rpg/combat/gear';
import { MODS } from '../src/rpg/combat/mods';
import { comboMult, MOVES } from '../src/rpg/combat/stances';
import type { DamageType, Faction, HealthClass } from '../src/rpg/core/types';

let failed = 0;
const ok = (c: boolean, msg: string) => { if (!c) { failed++; console.error('FAIL', msg); } };

/* ── maths ── */
ok(Object.keys(MODS).length >= 70, 'at least 70 mods');
ok(Object.values(GEAR).filter((g) => g.slot === 'suit').length === 6, '6 suits');
ok(Object.values(GEAR).filter((g) => g.slot === 'melee').length === 7, '7 melee');
ok(Object.values(GEAR).filter((g) => g.slot === 'ranged').length === 6, '6 ranged');
const c = combineElements([{ type: 'heat', amount: 10 }, { type: 'cold', amount: 5 }, { type: 'toxin', amount: 2 }]);
ok(c.blast === 15 && c.toxin === 2, 'elements combine in order');
ok(critTier(1.5, 0.4) === 2 && critTier(1.5, 0.6) === 1, 'crit tiers');
ok(Math.abs(armorPass(300) - 0.5) < 1e-9, '300 armour halves');
ok(comboMult(0) === 1 && comboMult(6) === 2 && comboMult(999) === 12, 'combo steps');
for (const m of Object.values(GEAR).filter((g) => g.slot === 'melee')) ok(!!MOVES[m.kind], `move set for ${m.id}`);

/* ── the model ── */
const part = (id: string, rank: number, mods: [string, number][]): Part => ({ def: GEAR[id], rank, mods: mods.map(([m, r]) => ({ def: MODS[m], rank: Math.min(r, MODS[m].maxRank) })) });
const BUILDS: Record<number, { rank: number; suit: [string, number][]; melee: [string, number][]; ranged: [string, number][] }> = {
  1: { rank: 0, suit: [], melee: [['heavy_hoof', 0]], ranged: [] },
  10: { rank: 12, suit: [['hearty_trough', 3], ['extra_marinade', 3]], melee: [['heavy_hoof', 3], ['sharp_tusks', 2], ['chili_rub', 2]], ranged: [['overloaded', 3], ['split_kernel', 2]] },
  20: { rank: 22, suit: [['hearty_trough', 5], ['extra_marinade', 4], ['crackling_hide', 3]], melee: [['heavy_hoof', 5], ['sharp_tusks', 4], ['prime_cut', 3], ['chili_rub', 4], ['quick_whisk', 3]], ranged: [['overloaded', 5], ['split_kernel', 4], ['eagle_snout', 3], ['hot_sauce', 3]] },
  30: { rank: 30, suit: [['hearty_trough', 5], ['extra_marinade', 5], ['crackling_hide', 5], ['prime_vigor', 5]], melee: [['heavy_hoof', 5], ['sharp_tusks', 5], ['prime_cut', 5], ['static_bristles', 5], ['dodgy_prawn', 5], ['quick_whisk', 5], ['secret_ingredient', 3]], ranged: [['overloaded', 5], ['split_kernel', 5], ['eagle_snout', 5], ['golden_ratio', 5], ['bad_wiring', 5], ['mystery_sauce', 5]] },
};
const dir = path('src/rpg/enemies');
const src = [readFileSync(`${dir}/kinds.ts`, 'utf8'), ...readdirSync(`${dir}/bosses`).map((f) => readFileSync(`${dir}/bosses/${f}`, 'utf8'))].join('\n');
const foe = (name: string) => {
  const m = src.match(new RegExp(`name: '${name}', faction: '(\\w+)', hc: '(\\w+)', hp: (\\d+), armor: (\\d+),(?: shield: \\d+,)? dmg: (\\d+)`));
  if (!m) throw new Error('no stats for ' + name);
  return { faction: m[1] as Faction, hc: m[2] as HealthClass, hp: +m[3], armor: +m[4], dmg: +m[5] };
};
function model(level: number, enemy: string, weapon = 'tusks', gun = 'corncannon') {
  const b = BUILDS[level], e = foe(enemy);
  const worn = [part('suit_classic', b.rank, b.suit), part(weapon, b.rank, b.melee), part(gun, b.rank, b.ranged)];
  const [suit, melee, ranged] = worn.map((p) => compute(p, worn, level));
  const pass = armorPass(enemyArmor(e.armor, level));
  const through = (d: Partial<Record<DamageType, number>>) => Object.entries(d).reduce((s, [t, v]) => s + v! * effectiveness(t as DamageType, e.hc, e.faction), 0) * pass;
  const moves = MOVES[GEAR[weapon].kind].neutral;
  const mult = moves.reduce((s, m) => s + m.m * (m.hits ?? 1), 0), time = moves.reduce((s, m) => s + m.t, 0) / melee.v.attackSpeed!;
  // a fight sits around combo x3
  const crit = (v: typeof melee.v, combo: number) => 1 + v.critChance! * (1 + combo) * (v.critMult! - 1);
  const hit = through(melee.damage) * crit(melee.v, 0.12), dps = (hit * mult * crit(melee.v, 0.12) / crit(melee.v, 0)) / time;
  const gdps = through(ranged.damage) * ranged.v.multishot! * ranged.v.fireRate! * crit(ranged.v, 0);
  const hp = enemyHealth(e.hp, level);
  // what hurts: marinade first, then health behind armour
  const pool = suit.v.shield! + suit.v.health! / armorPass(suit.v.armor!);
  const blow = enemyDamage(e.dmg, level) * levelFactor(level, level);
  return { hit, hits: Math.ceil(hp / (through(melee.damage) * moves[0].m)), dps, gdps, ttk: hp / dps, hp, blows: pool / blow, pool, blow };
}

const f = (n: number) => n.toFixed(n < 10 ? 1 : 0).padStart(6);
console.log('lv enemy            hp   lightHits meleeDps gunDps  ttk(s)  blowsToDown');
for (const lv of [1, 10, 20, 30]) for (const n of ['Grillbot', 'Kebab Guard', 'Tenderizer']) {
  const m = model(lv, n);
  console.log(String(lv).padEnd(3) + n.padEnd(14) + f(m.hp) + f(m.hits) + f(m.dps) + f(m.gdps) + f(m.ttk) + f(m.blows));
  if (n === 'Grillbot') ok(m.hits >= 2 && m.hits <= 6, `lv${lv} grillbot takes ${m.hits} light hits`);
  if (n === 'Kebab Guard') ok(m.blows >= 6 && m.blows <= 14, `lv${lv} guard needs ${m.blows.toFixed(1)} blows`);
}
/* Bosses at their own level. A good fight spends about 45% of its time attacking; abilities and finishers add a quarter. */
console.log('boss            lv     hp   fight(s)  blowsToDown');
for (const [n, lv, build, kind] of [['Path Guppy', 8, 10, 'pathguppy'], ['Charig, Lag Incarnate', 14, 10, 'glitchcharig'], ['The Wireframe', 18, 20, 'wireframe'], ['The Kebab King', 22, 20, 'kebabking'], ['Earwhen', 27, 30, 'earwhen'], ['Allen B. Hwang', 32, 30, 'allen']] as const) {
  const b = BUILDS[build];
  BUILDS[lv] = b;
  const m = model(lv, n);
  m.hp *= BOSS_HP['boss_' + kind];
  const secs = m.hp / (m.dps * 0.45 * 1.25);
  console.log(n.slice(0, 14).padEnd(15) + String(lv).padStart(3) + f(m.hp) + f(secs) + f(m.blows));
  // boss health is tuned on honest story saves (rpg-playbot, 3-6 min); these maxed-out builds get through faster
  ok(secs >= 75 && secs <= 510, `${n} fight lasts ${secs.toFixed(0)}s`);
  ok(m.blows >= 4 && m.blows <= 12, `${n} needs ${m.blows.toFixed(1)} blows`);
}
ok(total(compute(part('tusks', 0, []), [part('tusks', 0, [])], 1).damage) === 28, 'bare tusks hit 28');
console.log(failed ? `${failed} FAILED` : 'all combat checks passed');
if (failed) process.exitCode = 1;
