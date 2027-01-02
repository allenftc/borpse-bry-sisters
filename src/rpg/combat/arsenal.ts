import type { ArsenalApi, Ctx, DamageMap, GearSlot, ModDef, OwnedGear, OwnedMod, Polarity, StatId } from '../core/types';
import { levelFromXp, TYPE_INFO } from './damage';
import { capacityOf, compute, dissolveValue, GEAR, installError, MAX_RANK, rankCost, rankFromXp, setBonuses, slotCount, xpForRank, type Part, type Stats } from './gear';
import { ITEMS, maxStack } from './items';
import { MODS, modText, SETS, stanceOf } from './mods';
import { QUEST_NAMES, RECIPES } from './recipes';

interface Saved {
  mods: OwnedMod[]; gear: OwnedGear[]; equipped: Record<GearSlot, string>; items: Record<string, number>; uid: number;
  /** Highest rank ever reached per gear: survives polarizing, feeds mastery. */
  best: Record<string, number>;
  quick: string;
  /** What the silicone in your trotters is shaped like, while the Mold Suit is on. */
  mold?: string;
}
/** Extras beyond ArsenalApi: `ctx.arsenal as ArsenalX`. */
export interface ArsenalX extends ArsenalApi {
  /** Rank (1-based) of a special mod active on worn gear, 0 when absent. Set bonuses report 1. */
  special(name: string): number;
  stance(): string | null;
  /** Total of best gear ranks / 10. */
  mastery(): { rank: number; points: number; next: number };
  modText(d: ModDef, rank: number): string[];
  sets(): { id: string; name: string; have: number; bonuses: { need: number; text: string; active: boolean }[] }[];
  addGearXp(slot: GearSlot, xp: number): void;
  /** 0..1 towards the next rank. */
  rankProgress(gearId: string): number;
  stats(slot: GearSlot): Stats;
  saved: Saved;
  /** The melee weapon as it behaves right now: what you carry, or what the silicone has been molded into. */
  melee(): string;
  /** The same for drawing it: '~' on the end means made of silicone. */
  meleeModel(): string;
  /** Re-mold: pass an id, or nothing for the next shape along. Returns the new shape. */
  remold(id?: string): string;
}
const emptyBuild = (s: GearSlot): (number | null)[] => Array<number | null>(slotCount(s)).fill(null);
const newGear = (id: string): OwnedGear => {
  const d = GEAR[id];
  return { id, xp: 0, rank: 0, supercharged: false, polarities: [...d.polarities], builds: [emptyBuild(d.slot), emptyBuild(d.slot), emptyBuild(d.slot)], build: 0 };
};
const SLOTS: GearSlot[] = ['suit', 'melee', 'ranged'];

function starter(): Saved {
  const gear = ['suit_classic', 'tusks', 'slingshot'].map(newGear);
  const ids = ['hearty_trough', 'heavy_hoof', 'overloaded', 'quick_trotters', 'chili_rub'];
  const mods = ids.map((id, i) => ({ uid: i + 1, id, rank: 0 }));
  gear[1].builds[0][0] = 2;
  return { mods, gear, equipped: { suit: 'suit_classic', melee: 'tusks', ranged: 'slingshot' }, items: { truffle: 60, slop: 40, potion: 3 }, uid: ids.length + 1, best: {}, quick: 'potion' };
}

export function createArsenal(): ArsenalApi {
  let ctx: Ctx;
  let s: Saved = starter();
  let cache: { v: number; lv: number; stats: Record<GearSlot, Stats>; specials: Map<string, number>; stance: string | null; counts: Record<string, number> } | null = null;
  const mod = (uid: number) => s.mods.find((m) => m.uid === uid);
  const own = (id: string) => s.gear.find((g) => g.id === id);
  const level = () => levelFromXp(ctx?.player?.xp ?? 0);
  const bump = () => { api.version++; };

  const part = (og: OwnedGear): Part => ({
    def: GEAR[og.id], rank: og.rank,
    mods: og.builds[og.build].flatMap((u) => { const o = u === null ? undefined : mod(u); return o && MODS[o.id] ? [{ def: MODS[o.id], rank: o.rank }] : []; }),
  });
  /** What's worn, optionally with one piece swapped in (for stat sheets of gear in the cupboard). */
  const worn = (swap?: OwnedGear): Part[] => SLOTS.flatMap((k) => {
    const g = swap && GEAR[swap.id].slot === k ? swap : own(s.equipped[k]);
    return g ? [k === 'melee' && !swap ? { ...part(g), def: GEAR[form()] } : part(g)] : [];
  });
  const form = () => (s.equipped.suit === 'suit_silicone' && s.mold && GEAR[s.mold]?.slot === 'melee' ? s.mold : s.equipped.melee);
  const live = () => {
    const lv = level();
    if (cache && cache.v === api.version && cache.lv === lv) return cache;
    const w = worn();
    const specials = new Map<string, number>();
    let stance: string | null = null;
    for (const p of w) for (const m of p.mods) {
      if (!m.def.special) continue;
      const st = stanceOf(m.def);
      if (st) stance = st;
      else specials.set(m.def.special, m.rank + 1);
    }
    const sb = setBonuses(w);
    for (const k of sb.specials) specials.set(k, 1);
    const stats = {} as Record<GearSlot, Stats>;
    for (const p of w) stats[p.def.slot] = compute(p, w, lv);
    cache = { v: api.version, lv, stats, specials, stance, counts: sb.counts };
    return cache;
  };
  const lockOf = (r: (typeof RECIPES)[number]): string | null => {
    if (r.quest && !ctx.quests.isDone(r.quest)) return `Finish "${QUEST_NAMES[r.quest]}"`;
    if (r.flag && !ctx.quests.flag(r.flag)) return r.locked ?? 'Not yet';
    return null;
  };
  /** Drop anything a newer version no longer knows, and repair odd shapes. */
  const repair = () => {
    s.mods = s.mods.filter((m) => MODS[m.id]);
    s.gear = s.gear.filter((g) => GEAR[g.id]);
    const uids = new Set(s.mods.map((m) => m.uid));
    for (const id of ['suit_classic', 'tusks', 'slingshot']) if (!own(id)) s.gear.push(newGear(id));
    for (const g of s.gear) {
      const n = slotCount(GEAR[g.id].slot);
      while (g.builds.length < 3) g.builds.push(emptyBuild(GEAR[g.id].slot));
      for (const b of g.builds) { while (b.length < n) b.push(null); b.forEach((u, i) => { if (u !== null && !uids.has(u)) b[i] = null; }); }
      g.build = Math.min(2, Math.max(0, g.build | 0));
    }
    for (const k of SLOTS) if (!own(s.equipped[k])) s.equipped[k] = { suit: 'suit_classic', melee: 'tusks', ranged: 'slingshot' }[k];
    api.ownedMods = s.mods; api.ownedGear = s.gear; api.equipped = s.equipped; api.items = s.items; api.saved = s;
  };
  const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;
  const num = (v: number) => (Math.abs(v) >= 100 ? String(Math.round(v)) : String(+v.toFixed(1)));

  const api: ArsenalX = {
    name: 'arsenal', version: 1, mods: MODS, gear: GEAR, ownedMods: s.mods, ownedGear: s.gear, equipped: s.equipped, items: s.items, saved: s,
    init(c) { ctx = c; s = c.save.section<Saved>('arsenal', starter); repair(); bump(); },
    addItem(id, n, silent) {
      if (!n) return;
      s.items[id] = Math.min(maxStack(id), Math.max(0, (s.items[id] ?? 0) + n));
      bump();
      if (!silent && n > 0) ctx.bus.emit('item:gain', { id, n });
    },
    takeItem(id, n) {
      if (api.count(id) < n) return false;
      s.items[id] -= n;
      bump();
      return true;
    },
    count: (id) => s.items[id] ?? 0,
    itemInfo: (id) => ITEMS[id] ?? GEARINFO(id) ?? { name: id, desc: '', icon: '📦', rarity: 'common' },
    addMod(id, rank = 0) {
      const o = { uid: s.uid++, id, rank: Math.min(rank, MODS[id]?.maxRank ?? 0) };
      if (!MODS[id]) { console.warn('[arsenal] unknown mod', id); return o; }
      s.mods.push(o);
      bump();
      ctx.bus.emit('mod:gain', { id });
      return o;
    },
    grantGear(id) {
      if (!GEAR[id] || own(id)) return false;
      s.gear.push(newGear(id));
      bump();
      ctx.bus.emit('gear:gain', { id });
      return true;
    },
    equip(slot, id) {
      if (!own(id) || GEAR[id].slot !== slot || s.equipped[slot] === id) return;
      s.equipped[slot] = id;
      bump();
    },
    installMod(gearId, slotIdx, uid) {
      const g = own(gearId);
      if (!g) return "You don't own that.";
      const b = g.builds[g.build];
      if (uid === null) {
        const old = b[slotIdx];
        b[slotIdx] = null;
        const c = capacityOf(g, mod);
        // taking an aura out must not leave the build over budget
        if (c.used > c.max && old !== null && MODS[mod(old)?.id ?? '']?.drain < 0) { b[slotIdx] = old; return 'The rest of the build needs that capacity. Take something else out first.'; }
        bump();
        return null;
      }
      const m = mod(uid);
      if (!m) return "You don't own that mod.";
      const err = installError(g, slotIdx, m, mod);
      if (err) return err;
      const from = b.indexOf(uid);
      if (from >= 0) b[from] = b[slotIdx];
      b[slotIdx] = uid;
      bump();
      ctx.bus.emit('mod:install', { gearId, modId: m.id });
      return null;
    },
    rankUpCost(uid) {
      const m = mod(uid);
      return m ? rankCost(MODS[m.id], m.rank) : { slop: 0, truffles: 0 };
    },
    rankUpMod(uid) {
      const m = mod(uid);
      if (!m) return 'No such mod.';
      const d = MODS[m.id];
      if (m.rank >= d.maxRank) return 'Already at full flavour.';
      const c = rankCost(d, m.rank);
      if (api.count('slop') < c.slop) return `Needs ${c.slop} slop.`;
      if (api.count('truffle') < c.truffles) return `Needs ${c.truffles} truffles.`;
      m.rank++;
      // one rank too many for some loadout? say so instead of silently breaking it
      for (const g of s.gear) {
        const k = g.build;
        for (let i = 0; i < 3; i++) {
          if (!g.builds[i].includes(uid)) continue;
          g.build = i;
          const cap = capacityOf(g, mod);
          if (cap.used > cap.max) { g.build = k; m.rank--; return `${GEAR[g.id].name} (build ${i + 1}) has no capacity left for that. Make room first.`; }
        }
        g.build = k;
      }
      api.takeItem('slop', c.slop);
      api.takeItem('truffle', c.truffles);
      bump();
      return null;
    },
    dissolveMod(uid) {
      const i = s.mods.findIndex((m) => m.uid === uid);
      if (i < 0) return 0;
      const m = s.mods[i], n = dissolveValue(MODS[m.id], m.rank);
      s.mods.splice(i, 1);
      for (const g of s.gear) for (const b of g.builds) { const k = b.indexOf(uid); if (k >= 0) b[k] = null; }
      api.addItem('slop', n, true);
      bump();
      return n;
    },
    supercharge(gearId) {
      const g = own(gearId);
      if (!g) return "You don't own that.";
      if (g.supercharged) return 'Already humming.';
      if (!api.takeItem('supercharger', 1)) return 'You need a Supercharger.';
      g.supercharged = true;
      bump();
      return null;
    },
    polarize(gearId, slotIdx, p) {
      const g = own(gearId);
      if (!g) return "You don't own that.";
      if (slotIdx < 0 || slotIdx >= slotCount(GEAR[g.id].slot)) return 'No such slot.';
      if (g.rank < MAX_RANK) return `Only gear at rank ${MAX_RANK} can take it. This is rank ${g.rank}.`;
      if (g.polarities[slotIdx] === p) return 'That slot already points that way.';
      if (!api.takeItem('polarizer', 1)) return 'You need a Polarizer.';
      g.polarities[slotIdx] = p as Polarity;
      g.rank = 0;
      g.xp = 0;
      // capacity just fell: unload from the back until each build fits
      const k = g.build;
      for (let i = 0; i < 3; i++) {
        g.build = i;
        for (let j = 7; j >= 0; j--) { const c = capacityOf(g, mod); if (c.used <= c.max) break; const u = g.builds[i][j]; if (u !== null && MODS[mod(u)?.id ?? '']?.drain >= 0) g.builds[i][j] = null; }
      }
      g.build = k;
      bump();
      return null;
    },
    setBuild(gearId, build) { const g = own(gearId); if (g && build >= 0 && build < 3) { g.build = build; bump(); } },
    capacity(gearId) { const g = own(gearId); return g ? capacityOf(g, mod) : { used: 0, max: 0 }; },
    statSheet(gearId) {
      const def = GEAR[gearId];
      if (!def) return [];
      const g = own(gearId) ?? newGear(gearId), lv = level();
      const bare: Part = { def, rank: g.rank, mods: [] };
      const a = compute(bare, [bare], lv), b = compute(part(g), worn(g), lv);
      const out: { label: string; base: string; value: string; better: boolean }[] = [];
      const row = (label: string, k: StatId, f: (v: number) => string, less = false) => {
        const x = a.v[k] ?? 0, y = b.v[k] ?? 0;
        out.push({ label, base: f(x), value: f(y), better: less ? y < x - 1e-6 : y > x + 1e-6 });
      };
      if (def.slot === 'suit') {
        row('Health', 'health', num); row('Marinade', 'shield', num); row('Armour', 'armor', num); row('Energy', 'energy', num); row('Stamina', 'stamina', num);
        row('Sprint speed', 'speed', (v) => v.toFixed(2)); row('Ability strength', 'abilityStrength', pct); row('Ability duration', 'abilityDuration', pct);
        row('Ability range', 'abilityRange', pct); row('Ability efficiency', 'abilityEfficiency', pct); row('Loot luck', 'lootLuck', pct); row('XP gain', 'xpGain', pct);
        return out;
      }
      const types = new Set([...Object.keys(a.damage), ...Object.keys(b.damage)]);
      for (const t of types) {
        const x = a.damage[t as keyof DamageMap] ?? 0, y = b.damage[t as keyof DamageMap] ?? 0;
        out.push({ label: TYPE_INFO[t as keyof DamageMap].name, base: num(x), value: num(y), better: y > x + 0.01 });
      }
      row('Total damage', 'damage', num); row('Crit chance', 'critChance', pct); row('Crit damage', 'critMult', (v) => `${v.toFixed(1)}x`); row('Status chance', 'statusChance', pct);
      if (def.slot === 'melee') {
        row('Attack speed', 'attackSpeed', (v) => v.toFixed(2)); row('Reach', 'reach', (v) => `${v.toFixed(1)} m`); row('Combo duration', 'comboDuration', (v) => `${v.toFixed(1)} s`); row('Heavy attack', 'heavyDamage', (v) => `${v.toFixed(2)}x`);
      } else {
        row('Fire rate', 'fireRate', (v) => `${v.toFixed(1)}/s`); row('Magazine', 'magazine', num); row('Reload', 'reload', (v) => `${v.toFixed(2)} s`, true); row('Multishot', 'multishot', (v) => v.toFixed(2)); row('Punch-through', 'punch', num);
      }
      // average hit × rate, crits included
      const dps = (x: Stats) => (x.v.damage ?? 0) * (1 + (x.v.critChance ?? 0) * ((x.v.critMult ?? 1) - 1)) * (def.slot === 'melee' ? (x.v.attackSpeed ?? 1) * 1.9 : (x.v.fireRate ?? 1) * (x.v.multishot ?? 1));
      out.push({ label: 'Burst DPS', base: num(dps(a)), value: num(dps(b)), better: dps(b) > dps(a) + 0.5 });
      return out;
    },
    stat: (slot, id) => live().stats[slot]?.v[id] ?? 0,
    weaponDamage: (slot) => live().stats[slot]?.damage ?? {},
    recipes: () => RECIPES.map((r) => {
      const info = r.kind === 'gear' ? GEAR[r.out] : r.kind === 'mod' ? MODS[r.out] : ITEMS[r.out];
      return { id: r.id, name: r.n > 1 ? `${info.name} ×${r.n}` : info.name, desc: info.desc, out: r.out, kind: r.kind, cost: r.cost, owned: r.kind === 'gear' ? !!own(r.out) : r.kind === 'mod' ? s.mods.some((m) => m.id === r.out) : false, locked: lockOf(r) };
    }),
    craft(id) {
      const r = RECIPES.find((x) => x.id === id);
      if (!r) return 'Kingger has no plans for that.';
      const lock = lockOf(r);
      if (lock) return lock;
      if (r.kind === 'gear' && own(r.out)) return 'You already have one. Kingger refuses to make a spare.';
      for (const k in r.cost) if (api.count(k) < r.cost[k]) return `Not enough ${ITEMS[k]?.name ?? k} (${api.count(k)}/${r.cost[k]}).`;
      if (r.kind === 'item' && api.count(r.out) >= maxStack(r.out)) return 'Your pocket is full of those.';
      for (const k in r.cost) api.takeItem(k, r.cost[k]);
      if (r.kind === 'gear') api.grantGear(r.out);
      else if (r.kind === 'mod') api.addMod(r.out);
      else api.addItem(r.out, r.n);
      return null;
    },
    melee: form,
    meleeModel: () => form() + (s.equipped.suit === 'suit_silicone' && s.mold ? '~' : ''),
    remold(id) {
      const l = Object.values(GEAR).filter((g) => g.slot === 'melee').map((g) => g.id);
      s.mold = id ?? l[(l.indexOf(form()) + 1) % l.length];
      bump();
      return s.mold;
    },
    special: (name) => live().specials.get(name) ?? 0,
    stance: () => live().stance,
    stats: (slot) => live().stats[slot],
    mastery() {
      let points = 0;
      for (const g of s.gear) points += Math.max(g.rank, s.best[g.id] ?? 0);
      const rank = Math.floor(points / 30);
      return { rank, points, next: (rank + 1) * 30 };
    },
    modText,
    sets() {
      const c = live().counts;
      return Object.entries(SETS).map(([id, d]) => ({ id, name: d.name, have: c[id] ?? 0, bonuses: d.bonuses.map((b) => ({ need: b.need, text: b.text, active: (c[id] ?? 0) >= b.need })) }));
    },
    addGearXp(slot, xp) {
      const g = own(s.equipped[slot]);
      if (!g || g.rank >= MAX_RANK) return;
      g.xp += xp;
      const r = rankFromXp(g.xp);
      if (r <= g.rank) return;
      g.rank = r;
      s.best[g.id] = Math.max(s.best[g.id] ?? 0, r);
      bump();
      if (r % 5 === 0 || r === MAX_RANK) ctx.ui.toast(`${GEAR[g.id].name} · rank ${r}`, r === MAX_RANK ? 'Fully ranked. It can be polarized now.' : 'More mod capacity', GEAR[g.id].icon, r === MAX_RANK ? 'legendary' : 'uncommon');
    },
    rankProgress(id) { const g = own(id); return !g ? 0 : g.rank >= MAX_RANK ? 1 : Math.max(0, Math.min(1, (g.xp - xpForRank(g.rank)) / (xpForRank(g.rank + 1) - xpForRank(g.rank)))); },
  };
  return api;
}
const GEARINFO = (id: string) => {
  if (GEAR[id]) return { name: GEAR[id].name, desc: GEAR[id].desc, icon: GEAR[id].icon, rarity: 'rare' as const };
  return MODS[id] ? { name: MODS[id].name, desc: MODS[id].desc, icon: MODS[id].icon, rarity: MODS[id].rarity } : null;
};
