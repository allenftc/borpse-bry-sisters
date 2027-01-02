/** Things to find and pastimes: shrines and fast travel, pages, chests, golden truffles, the garden, pies, fishing and road encounters. */
import * as THREE from 'three';
import { barred } from './realms';
import { ANCHORS, type AnchorId } from '../core/layout';
import type { ActorView, RegionId } from '../core/types';
import { alive, spawnGroup, type Group } from './bridge';
import { G, actor, ask, later, pick, playerDist, questDone, sfx, spot, type Pos } from './core';
import type { MapMarker, PlotView, ShrineView } from './index';
import { CHESTS, GOLDEN, PAGES } from './lore';
import { timing } from './minigames';
import { note } from './objectives';
import { glint, prop, type PropId } from './props';
import { SHOPS } from './shops';

/* ───────────── shrines ───────────── */
const SHRINES: [AnchorId, string, RegionId][] = [
  ['shrine_farm', 'Borpse Bry Farm', 'farm'], ['shrine_folkvalley', 'Herb\'s Camp', 'folkvalley'], ['shrine_troutlake', 'Upstream Dojo', 'troutlake'], ['shrine_arcade', 'Smash Battles Strip', 'arcade'],
  ['shrine_gened', 'Gen Ed Campus', 'gened'], ['shrine_kebab', 'Kebab Road', 'kebab'], ['shrine_puyallup', 'Puyallup', 'puyallup'],
];
const found = (id: string) => id === 'shrine_farm' || G.s.shrines.includes(id);
export const shrineList = (): ShrineView[] => SHRINES.map(([id, name, region]) => ({ id, name, region, pos: G.ctx.world.ground(ANCHORS[id].x, ANCHORS[id].z), found: found(id) }));

export function travelTo(id: string): boolean {
  const { ctx } = G;
  const s = SHRINES.find((x) => x[0] === id);
  const why = !s || !found(id) ? 'You have not lit that shrine' : G.event ? 'Not in the middle of this' : ctx.enemies.boss ? 'Not during a boss fight' : ctx.quests.wanted > 0 ? 'Not while wanted' : G.busy ? 'Finish the conversation first' : barred(ANCHORS[s[0]].x, ANCHORS[s[0]].z);
  if (why) { ctx.ui.toast('Cannot travel', why, '⛩️'); return false; }
  const a = ANCHORS[s![0]];
  void (async () => {
    await ctx.ui.fade(true, 0.4);
    ctx.player.teleport(a.x + Math.sin(a.yaw) * 3, a.z + Math.cos(a.yaw) * 3, a.yaw + Math.PI);
    sfx('shrine');
    await ctx.ui.fade(false, 0.6);
    ctx.save.write();
  })();
  return true;
}
async function useShrine(id: AnchorId, name: string) {
  const { ctx } = G;
  if (!found(id)) {
    G.s.shrines.push(id);
    ctx.bus.emit('shrine:found', { id });
    ctx.ui.banner(name, 'Truffle Shrine lit', 'area');
    ctx.player.addXp(120);
  }
  G.s.lastShrine = id;
  ctx.player.restore();
  ctx.bus.emit('rest', { id });
  sfx('shrine');
  ctx.save.write();
  if (G.event || G.busy) return;
  G.busy = true;
  const i = await ask([], ['sign', `${name}. The truffle hums. You feel restored.`], [{ t: 'Wait until morning' }, { t: 'Wait until night' }, { t: 'Get moving', tag: 'Leave' }]);
  if (i === 0 || i === 1) { await ctx.ui.fade(true, 0.5); ctx.gfx.setHour(i === 0 ? 8 : 22); await ctx.ui.fade(false, 0.7); }
  G.busy = false;
}

/* ───────────── pages, chests, golden truffles ───────────── */
export const lorePages = () => PAGES.map((p) => ({ id: p.id, title: p.title, text: p.text, region: p.region, found: G.s.lore.includes(p.id) }));
export const goldenCount = () => ({ found: G.s.golden.length, total: GOLDEN.length });
export const chestTotals = () => ({ found: G.s.chests.length, total: CHESTS.length });
interface Find { pos: Pos; key: string; prop: PropId; verb: string; hold?: number; glint: number; taken(): boolean; take(): void; g: THREE.Group | null; off: (() => void) | null; p: THREE.Vector3 | null }
let finds: Find[] = [];
function buildFinds(): Find[] {
  const a = () => G.ctx.arsenal, xp = (n: number) => G.ctx.player.addXp(n);
  const base = { g: null, off: null, p: null };
  return [
    ...PAGES.map((pg): Find => ({ ...base, pos: pg.at, key: `page:${pg.id}`, prop: 'page', verb: 'Read the lost page', glint: 0x9fd8ff, taken: () => G.s.lore.includes(pg.id), take() {
      G.s.lore.push(pg.id);
      sfx('page');
      G.ctx.ui.toast(pg.title, `Lost page ${G.s.lore.length} of ${PAGES.length}. Read it in the journal`, '📄');
      G.ctx.ui.subtitle(pg.title, pg.text, 6);
      xp(90);
    } })),
    ...CHESTS.map((at, i): Find => ({ ...base, pos: at, key: `chest:${i}`, prop: 'chest', verb: 'Open the chest', hold: 0.8, glint: 0xffc060, taken: () => G.s.chests.includes(String(i)), take() {
      G.s.chests.push(String(i));
      const ar = a();
      sfx('chest');
      ar.addItem('truffle', 60 + (i % 5) * 30);
      ar.addItem('slop', 25 + (i % 3) * 15);
      ar.addItem(['scrap', 'circuit', 'mushcap', 'boarhide', 'chilicore', 'potion', 'energydrink', 'pie'][i % 8], 2 + (i % 3));
      if (i % 3 === 0) { const mods = Object.values(ar.mods).filter((m) => m.rarity === (i % 9 === 0 ? 'rare' : 'uncommon')); if (mods.length) ar.addMod(pick(mods).id); }
      if (i === 11 || i === 23) ar.addItem('polarizer', 1);
      xp(150);
    } })),
    ...GOLDEN.map((at, i): Find => ({ ...base, pos: at, key: `gold:${i}`, prop: 'goldtruffle', verb: 'Dig up the golden truffle', glint: 0xffe27a, taken: () => G.s.golden.includes(i), take() {
      G.s.golden.push(i);
      const ar = a(), n = G.s.golden.length;
      sfx('chest');
      ar.addItem('goldentruffle', 1);
      ar.addItem('truffle', 50);
      xp(120);
      G.ctx.ui.toast(`Golden truffle ${n} of ${GOLDEN.length}`, n % 5 ? 'Every fifth pays a prize' : 'A prize!', '✨', 'rare');
      if (n % 5 === 0) {
        if (n === 10 || n === 20) ar.addItem('supercharger', 1);
        else if (n === 30) { ar.addItem('polarizer', 2); ar.addItem('truffle', 3000); ar.addItem('goldleaf', 10); }
        else ar.addMod(['truffle_sense', 'lucky_wishbone', 'golden_ratio'][Math.floor(n / 10) % 3]);
      }
    } })),
  ];
}
/** Only the ones nearby exist in the scene. */
function streamFinds() {
  for (const f of finds) {
    if (f.taken()) continue;
    f.p ??= spot(f.pos, 0.6).clone();
    const d = playerDist(f.p);
    if (!f.g && d < 60) {
      const g = prop(f.prop), gl = glint(f.glint, 0.6);
      g.position.copy(f.p);
      gl.position.set(0, 0.9, 0);
      g.add(gl);
      G.ctx.scene.add(g);
      f.g = g;
      f.off = G.ctx.interact.add({ id: f.key, pos: f.p, radius: 2.3, hold: f.hold, prompt: () => (G.busy ? null : f.verb), onUse() { if (f.taken()) return; f.take(); drop(f); G.ctx.save.write(); } });
    } else if (f.g && d > 75) drop(f);
  }
}
function drop(f: Find) { f.off?.(); f.off = null; f.g?.removeFromParent(); f.g = null; }

/* ───────────── truffle garden ───────────── */
const PLOTS: [number, number][] = [[-46.4, 5.8], [-46.4, 10], [-46.4, 14.2], [-37.6, 5.8], [-37.6, 10], [-37.6, 14.2]];
const GROW = 360;
let plotViews: { g: THREE.Group; kind: string }[] = [];
export const gardenState = (): PlotView[] => G.s.plots.map((p, id) => ({ id, pos: G.ctx.world.ground(PLOTS[id][0], PLOTS[id][1]), planted: p.planted, grow: Math.min(1, p.g), wet: p.wet > 0, gold: p.gold, trampled: p.trampled }));
export function plotAction(i: number) {
  const p = G.s.plots[i], ar = G.ctx.arsenal, at = G.ctx.world.ground(PLOTS[i][0], PLOTS[i][1]);
  if (p.trampled) { p.trampled = false; sfx('dig', at); if (!G.s.plots.some((q) => q.trampled)) G.s.raid.trampled = false; G.ctx.ui.toast('Bed raked over', 'Ready to plant again', '🌱'); }
  else if (!p.planted) {
    if (!ar.takeItem('truffle', 20)) { G.ctx.ui.toast('Not enough truffles', 'Spawn costs 20', '🍄'); return; }
    Object.assign(p, { planted: true, g: 0, wet: 0, gold: Math.random() < 0.08 });
    sfx('plant', at);
    note('plant');
  } else if (p.g >= 1) {
    const n = p.gold ? 180 : 45 + Math.floor(Math.random() * 20);
    ar.addItem('truffle', n);
    if (p.gold) ar.addItem('goldleaf', 2);
    p.planted = false;
    sfx('harvest', at);
    G.ctx.vfx.burst(at.clone().setY(at.y + 0.5), { count: 20, color: p.gold ? 0xffd84a : 0x8a6a4a, speed: 3, size: 0.09, life: 0.8, up: 3 });
    G.ctx.player.addXp(p.gold ? 200 : 40);
    note('harvest');
  } else if (p.wet <= 0) { p.wet = 180; sfx('splash', at); G.ctx.vfx.burst(at.clone().setY(at.y + 0.8), { count: 16, color: 0x7ab8ff, speed: 1.5, size: 0.06, life: 0.6, gravity: 8 }); }
  G.ctx.save.write();
}
const plotPrompt = (i: number) => { const p = G.s.plots[i]; return G.busy || G.event ? null : p.trampled ? 'Rake the trampled bed' : !p.planted ? 'Plant truffle spawn (20)' : p.g >= 1 ? (p.gold ? 'Harvest the GOLD truffle' : 'Harvest') : p.wet <= 0 ? `Water (${Math.round(p.g * 100)}% grown)` : null; };
function tickGarden(dt: number) {
  for (let i = 0; i < G.s.plots.length; i++) {
    const p = G.s.plots[i];
    if (p.planted && p.g < 1) p.g += (dt / GROW) * (p.wet > 0 ? 2 : 1);
    if (p.wet > 0) p.wet -= dt;
    const kind = p.trampled ? 'hole' : !p.planted ? '' : p.g >= 1 && p.gold ? 'goldtruffle' : 'truffle';
    let v = plotViews[i];
    if (v?.kind !== kind) {
      v?.g.removeFromParent();
      const g = kind ? prop(kind as PropId) : new THREE.Group();
      g.position.copy(G.ctx.world.ground(PLOTS[i][0], PLOTS[i][1]));
      G.ctx.scene.add(g);
      v = plotViews[i] = { g, kind };
    }
    if (p.planted) v.g.scale.setScalar(0.35 + Math.min(1, p.g) * 0.75);
  }
}

/* ───────────── pies and fishing ───────────── */
interface Game { h: ReturnType<ReturnType<typeof timing>>; n: number }
let games: Game[] = [];
const PIE_AT: Pos = ['farmhouse', -5, 8], FISH_AT: Pos = [-266, 376];
function minigame(o: { at: Pos; verb: string; steps: string[]; zone: number; speed: number }, done: () => void): Game {
  const game = { n: 0 } as Game;
  game.h = timing(o)({
    tag: o.verb, level: 1, have: () => game.n, reset: () => { game.n = 0; },
    ok: (k = 1) => { game.n += k; if (game.n >= o.steps.length) { game.n = 0; done(); } },
  });
  return game;
}
function buildGames(): Game[] {
  const ar = () => G.ctx.arsenal;
  return [
    minigame({ at: PIE_AT, verb: 'Bake a pie (3 apples)', steps: ['Roll the crust', 'Fill it', 'Out of the oven'], zone: 0.26, speed: 0.6 }, () => {
      if (!ar().takeItem('apple', 3)) { G.ctx.ui.toast('No apples', 'A pie needs three. Granny Smith sells them; orchards drop them', '🍎'); return; }
      ar().addItem('pie', 2);
      G.ctx.ui.toast('Two pies', 'Rickley is pretending not to notice', '🥧', 'uncommon');
      G.ctx.player.addXp(60);
      note('bake');
    }),
    minigame({ at: FISH_AT, verb: 'Cast a line', steps: ['Strike', 'Reel', 'Land it'], zone: 0.22, speed: 0.75 }, () => {
      const roll = Math.random();
      const [name, id, n] = roll < 0.5 ? ['A modest fish', 'guppyscale', 1] as const : roll < 0.72 ? ['A boot full of truffles', 'truffle', 55] as const : roll < 0.9 ? ['A fat carp', 'guppyscale', 3] as const : roll < 0.97 ? ['A sealed tin of slop', 'slop', 60] as const : ['A golden koi', 'goldleaf', 3] as const;
      ar().addItem(id, n);
      G.s.flags.fish = (G.s.flags.fish ?? 0) + 1;
      G.ctx.ui.toast(name, `Catch number ${G.s.flags.fish}`, '🎣', roll > 0.9 ? 'rare' : 'common');
      G.ctx.player.addXp(45);
      note('fish');
    }),
  ];
}

/* ───────────── road encounters ───────────── */
let nextEnc = 240, enc: { tag: string; at: THREE.Vector3; views: ActorView[]; off: (() => void) | null; life: number; pay: () => void; label: string } | null = null;
const AMBUSH: Record<RegionId, Group> = {
  farm: [['grillbot', 3]], folkvalley: [['boar', 2], ['mushling', 2]], troutlake: [['guppyling', 4]], puyallup: [['rottenApple', 4], ['codlingDrone', 2]], kebab: [['skewerhound', 3]],
  arcade: [['glitchFighter', 3]], gened: [['nullMesh', 3]], backrooms: [['hallCrawler', 3]], i5: [['grillbot', 2]], war: [['grillbot', 2]], wilds: [['skewerhound', 2], ['bomber', 1], ['grillbot', 2]],
};
function endEncounter(won: boolean) {
  if (!enc) return;
  if (won) enc.pay();
  enc.off?.();
  for (const v of enc.views) { v.root.removeFromParent(); v.dispose(); }
  G.ctx.enemies.clear(enc.tag);
  enc = null;
}
export function startEncounter(kind?: number) {
  const { ctx } = G, p = ctx.player.pos, region = ctx.world.region;
  endEncounter(false);
  const a = Math.random() * 6.28;
  const at = spot([Math.round(p.x + Math.sin(a) * 24), Math.round(p.z + Math.cos(a) * 24)], 1.2).clone();
  const lv = ctx.player.playerLevel() || 1, k = kind ?? Math.floor(Math.random() * 4);
  const money = (n: number) => () => { ctx.arsenal.addItem('truffle', n); ctx.player.addXp(100 + lv * 25); ctx.ui.toast('Encounter won', `+${n} truffles`, '🎁'); };
  const e = { tag: 'encounter', at, views: [] as ActorView[], off: null as (() => void) | null, life: 150, pay: money(60 + lv * 10), label: '' };
  const v = (id: Parameters<typeof actor>[0], anim: 'idle' | 'wave' | 'cheer') => { const view = actor(id, [at.x, at.z], Math.atan2(p.x - at.x, p.z - at.z), anim); e.views.push(view); };
  if (k === 0) {
    e.label = 'Ambush';
    ctx.ui.toast('Ambush', 'Something smells you', '⚠️');
    spawnGroup(AMBUSH[region], at, { tag: e.tag, level: lv, alerted: true, r: 5 });
  } else if (k === 1) {
    e.label = 'A traveller in trouble';
    v(pick(['villagerM1', 'villagerF1', 'villagerM2', 'villagerF2'] as const), 'wave');
    ctx.ui.subtitle('Traveller', pick(['Help! They are eyeing my sandwich! And ME!', 'Excuse me! Bit of assistance! I am being catered!']), 4);
    spawnGroup(AMBUSH[region], { x: at.x + 5, z: at.z + 3 }, { tag: e.tag, level: lv, alerted: true, r: 4 });
    e.pay = () => { money(90 + lv * 12)(); ctx.arsenal.addItem('potion', 2); ctx.ui.subtitle('Traveller', 'Bless you, ham. Take these.', 3.5); };
  } else if (k === 2) {
    e.label = 'The Toll Hog';
    v('hog', 'idle');
    ctx.ui.subtitle('Toll Hog', 'Psst. Off-menu goods. Limited time. I am limited.', 4);
    e.off = ctx.interact.add({ id: 'enc:shop', pos: at, radius: 3, prompt: () => (G.busy ? null : 'See what the Toll Hog has'), onUse: () => { sfx('shop'); ctx.ui.shop(SHOPS.merchant.title, 'hog', SHOPS.merchant.items()); } });
    e.life = 120;
    e.pay = () => undefined;
  } else {
    e.label = 'Runaway lunch cart';
    const g = prop('crate'), gl = glint(0xffc060, 1);
    g.position.copy(at); g.scale.setScalar(1.4); gl.position.set(0, 1.2, 0); g.add(gl);
    ctx.scene.add(g);
    ctx.ui.toast('Runaway lunch cart', 'Somebody will want that back. Somebody will not get it', '🛒');
    const off = ctx.interact.add({ id: 'enc:cart', pos: at, radius: 2.6, hold: 1.2, prompt: 'Help yourself', onUse() { ctx.arsenal.addItem('pie', 2); ctx.arsenal.addItem('slop', 40); money(70)(); endEncounter(false); } });
    e.off = () => { off(); g.removeFromParent(); };
    e.life = 90;
  }
  enc = e;
}
function tickEncounter(dt: number) {
  if (enc) {
    enc.life -= dt;
    for (const v of enc.views) v.update(dt);
    const fight = enc.label === 'Ambush' || enc.label === 'A traveller in trouble';
    if (fight && alive(enc.tag) === 0 && enc.life < 148) endEncounter(true);
    else if (enc.life <= 0 || playerDist(enc.at) > 130) endEncounter(false);
    return;
  }
  const { ctx } = G, r = ctx.world.region;
  if (G.event || G.busy || ctx.enemies.boss || !questDone('q1_bacon') || r === 'farm' || r === 'backrooms' || r === 'i5' || r === 'war' || ctx.quests.wanted > 0) return;
  nextEnc -= dt;
  if (nextEnc <= 0) { nextEnc = 200 + Math.random() * 200; startEncounter(); }
}

/* ───────────── lifecycle ───────────── */
let offs: (() => void)[] = [], scan = 0, grow = 0;
export function initExplore() {
  disposeExplore();
  finds = buildFinds();
  games = buildGames();
  nextEnc = 240;
  for (const [id, name] of SHRINES) {
    const a = ANCHORS[id];
    offs.push(G.ctx.interact.add({ id, pos: G.ctx.world.ground(a.x, a.z), radius: 3.2, prompt: () => (G.busy || G.event ? null : found(id) ? 'Rest at the Truffle Shrine' : 'Light the Truffle Shrine'), onUse: () => void useShrine(id, name) }));
  }
  PLOTS.forEach(([x, z], i) => offs.push(G.ctx.interact.add({ id: `plot:${i}`, pos: G.ctx.world.ground(x, z), radius: 2, prompt: () => plotPrompt(i), onUse: () => plotAction(i) })));
  offs.push(G.ctx.bus.on('player:death', () => later(0.1, () => endEncounter(false))));
}
export function disposeExplore() {
  for (const f of offs) f();
  offs = [];
  for (const f of finds) drop(f);
  for (const g of games) g.h.clean?.();
  games = [];
  for (const v of plotViews) v?.g.removeFromParent();
  plotViews = [];
  if (enc) endEncounter(false);
}
export function updateExplore(dt: number) {
  scan -= dt;
  if (scan <= 0) { scan = 0.7; streamFinds(); }
  grow += dt;
  if (grow > 0.5) { tickGarden(grow); grow = 0; }
  for (const g of games) g.h.update?.(dt);
  tickEncounter(dt);
}
export function markersExplore(): MapMarker[] {
  const out: MapMarker[] = shrineList().filter((s) => s.found).map((s) => ({ id: s.id, label: s.name, icon: '⛩️', pos: s.pos, kind: 'shrine' }));
  const ripe = G.s.plots.filter((p) => p.planted && p.g >= 1).length;
  if (questDone('q3_path')) out.push({ id: 'garden', label: ripe ? `Truffle garden (${ripe} ripe)` : 'Truffle garden', icon: '🌱', pos: G.ctx.world.ground(-42, 10), kind: 'garden' });
  if (questDone('q4_upstream')) out.push({ id: 'fishing', label: 'Fishing spot', icon: '🎣', pos: spot(FISH_AT), kind: 'place' }, { id: 'pies', label: 'Pie oven', icon: '🥧', pos: spot(PIE_AT), kind: 'place' });
  if (enc) out.push({ id: 'encounter', label: enc.label, icon: '❗', pos: enc.at, kind: 'event' });
  return out;
}
