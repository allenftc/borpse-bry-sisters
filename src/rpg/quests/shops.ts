/** What each shopkeeper sells. Mod shelves rotate with the bounty board. */
import type { GearSlot, ModDef, Rarity, ShopItem, StatId } from '../core/types';
import { G, flag, questDone, rng } from './core';

const PRICE: Record<Rarity, number> = { common: 45, uncommon: 110, rare: 260, legendary: 700 };
export const PERIOD = 30 * 60;
export const period = () => Math.floor(Date.now() / 1000 / PERIOD);
const off = () => 1 - 0.05 * Math.min(4, G.s.tier);
const cost = (n: number, kebab = false) => Math.max(1, Math.round(n * off() * (kebab && flag('kebab.conquered') ? 0.7 : 1)));

/** A few mods from a category, changing every half hour. */
function shelf(key: number, n: number, ok: (m: ModDef) => boolean, kebab = false): ShopItem[] {
  const all = Object.values(G.ctx.arsenal.mods).filter((m) => ok(m) && m.rarity !== 'legendary').sort((a, b) => (a.id < b.id ? -1 : 1));
  const r = rng(period() * 131 + key);
  const out: ShopItem[] = [];
  while (out.length < n && all.length) {
    const m = all.splice(Math.floor(r() * all.length), 1)[0];
    out.push({ id: m.id, kind: 'mod', price: cost(PRICE[m.rarity], kebab), currency: 'truffle', stock: 1 });
  }
  return out;
}
const slot = (...s: (GearSlot | 'any')[]) => (m: ModDef) => s.includes(m.slot);
const has = (...s: StatId[]) => (m: ModDef) => s.some((k) => m.stats[k]);
const item = (id: string, price: number, o: { currency?: string; stock?: number; locked?: string | null; kebab?: boolean } = {}): ShopItem =>
  ({ id, kind: 'item', price: cost(price, o.kebab), currency: o.currency ?? 'truffle', stock: o.stock, locked: o.locked });
function gear(id: string, price: number, locked: string | null = null, currency = 'truffle'): ShopItem[] {
  const a = G.ctx.arsenal;
  if (!a.gear[id] || a.ownedGear.some((g) => g.id === id)) return [];
  return [{ id, kind: 'gear', price: currency === 'truffle' ? cost(price) : price, currency, stock: 1, locked }];
}
const after = (q: string, why: string) => (questDone(q) ? null : why);

export const SHOPS = {
  kingger: { title: 'Kingger Labs', verb: 'Show me the prototypes.', items: (): ShopItem[] => [
    item('potion', 12), item('energydrink', 18), item('slop', 2), item('scrap', 4), item('circuit', 22),
    ...shelf(1, 3, has('energy', 'abilityStrength', 'abilityDuration', 'abilityEfficiency', 'shock')),
    item('supercharger', 420, { locked: after('q3_path', 'After The Path') }), item('polarizer', 900, { locked: after('q6_office', 'After Office Hours') }),
  ] },
  herb: { title: "Herb's Truffle Trade", verb: 'Trade some forest bits.', items: (): ShopItem[] => [
    item('truffle', 1, { currency: 'mushcap' }), { id: 'potion', kind: 'item', price: 3, currency: 'mushcap' }, { id: 'pie', kind: 'item', price: 2, currency: 'boarhide' },
    item('mushcap', 6), item('boarhide', 8), ...shelf(2, 3, has('health', 'lootLuck', 'toxin', 'armor')),
  ] },
  witch: { title: 'Cauldron & Coop', verb: 'What potions have you got?', items: (): ShopItem[] => [
    item('potion', 9), item('energydrink', 14), item('chilioil', 30), item('tofu', 34, { locked: after('q4_upstream', 'She has never seen tofu. Yet') }),
    ...shelf(3, 2, has('toxin', 'statusChance', 'statusDuration', 'cold')),
  ] },
  trout: { title: 'The Upstream Dojo', verb: 'Teach me something.', items: (): ShopItem[] => [
    ...shelf(4, 5, (m) => slot('melee')(m)), ...gear('troutblades', 480, after('q4_upstream', 'Earn the belt first')), ...gear('suit_rivermonk', 1200, after('q4_upstream', 'Earn the belt first')), item('guppyscale', 14),
  ] },
  charig: { title: "Charig's Stash", verb: "What's in the stash?", items: (): ShopItem[] => [
    item('potion', 11), item('energydrink', 15), ...shelf(5, 4, (m) => slot('ranged')(m) || has('critChance', 'critMult')(m)),
    ...gear('slingshot', 180), ...gear('suit_speedrunner', 1500, after('q5_lag', 'After Lag Spike')), item('pixel', 12),
  ] },
  theodore: { title: "Theodore's", verb: 'Burger, please. And whatever is in the back.', items: (): ShopItem[] => [
    item('pie', 18), item('potion', 12), ...shelf(23, 4, has('abilityDuration', 'abilityRange', 'abilityStrength')), item('cream', 14), item('spice', 12),
  ] },
  kioff: { title: "Kioff's Render Farm", verb: 'Show me the glitch gear.', items: (): ShopItem[] => [
    ...shelf(6, 4, has('abilityRange', 'abilityStrength', 'multishot', 'punch', 'speed')), ...gear('zapper', 620), ...gear('suit_wireframe', 2200, after('q6_office', 'After Office Hours')),
    item('polygon', 14), item('almondwater', 30), item('pixel', 14),
  ] },
  phil: { title: 'Falafel Phil (Politically Neutral)', verb: 'Something to eat.', items: (): ShopItem[] => [
    item('pie', 16, { kebab: true }), item('potion', 10, { kebab: true }), item('tofu', 28, { kebab: true }), item('chilioil', 24, { kebab: true }), ...shelf(7, 2, has('health', 'stamina', 'lifesteal'), true),
  ] },
  baba: { title: 'The Smoked Scholar', verb: 'Let me see your spices.', items: (): ShopItem[] => [
    item('spice', 10, { kebab: true }), item('chilioil', 22, { kebab: true }), item('chilicore', 48, { kebab: true }), ...shelf(8, 3, has('heat', 'damage', 'statusChance'), true), item('goldleaf', 60, { kebab: true, locked: after('q7_king', "King's monopoly") }),
  ] },
  tzatziki: { title: 'Things You Did Not Hear', verb: 'Sell me a secret.', items: (): ShopItem[] => [
    ...shelf(9, 4, has('dodge', 'speed', 'slideCrit', 'critChance', 'cold'), true), item('energydrink', 14, { kebab: true }), item('skewer', 7, { kebab: true }),
  ] },
  shawarma: { title: "Quartermaster's Hat", verb: 'What did you take from the armoury?', items: (): ShopItem[] => [
    item('skewer', 6, { kebab: true }), ...shelf(10, 4, has('armor', 'shield', 'blunt', 'heavyDamage', 'pierce'), true), ...gear('tenderizer', 950, after('q7_king', 'After the kingdom is free')),
  ] },
  granny: { title: "Granny Smith's Windowsill", verb: 'Is that pie for sale?', items: (): ShopItem[] => [
    item('pie', 12), item('apple', 3), item('boarhide', 9), ...gear('rollingpin', 320), item('rareapple', 400, { stock: 1, locked: after('s_pests', 'She has to like you first') }), ...shelf(11, 2, has('health', 'blunt', 'lifesteal')),
  ] },
  pete: { title: "Cider Pete's (Non-Alcoholic)", verb: 'Pour me one.', items: (): ShopItem[] => [
    item('cider', 8), item('energydrink', 12), item('potion', 12), ...gear('applelauncher', 1100, after('s_cider', 'After Hold My Cider')), ...shelf(12, 3, has('fireRate', 'reload', 'magazine', 'damage')),
  ] },
  merchant: { title: 'The Toll Hog', verb: 'What are you selling?', items: (): ShopItem[] => [
    item('potion', 14), ...shelf(13, 4, () => true), item('supercharger', 380, { stock: 1 }), item('chilicore', 40), item('goldleaf', 70),
  ] },
};
