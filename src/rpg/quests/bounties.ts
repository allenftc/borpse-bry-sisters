/** The bounty board: three contracts that change every half hour, generated from a seed so they survive a reload. */
import { CAMPS } from '../core/layout';
import type { EnemyKind, RegionId } from '../core/types';
import type { Group } from './bridge';
import { G, pick, questDone, rng, xpFor } from './core';
import type { DoEvent, Obj, QuestDef, Reward } from './defs';
import { QUESTS, runs, start } from './engine';
import { note } from './objectives';
import { PERIOD, period } from './shops';
import { addTopics } from './npcs';

const NAMES = ['Greasy', 'Big', 'Double', 'Sad', 'Uncle', 'Crispy', 'The Honourable', 'Little', 'Two-Time', 'Undercooked'], LAST = ['Skillet', 'Gristle', 'Margarine', 'Colander', 'Brisket', 'Ladle', 'Crouton', 'Spatchcock', 'Dripping', 'Whisk'];
const KN: Partial<Record<EnemyKind, string>> = {
  grillbot: 'grillbots', spitter: 'sriracha spitters', skewerhound: 'skewer hounds', tenderizer: 'tenderizers', bomber: 'kettle bombers', mushling: 'mushlings', boar: 'boars', guppyling: 'guppylings', glitchFighter: 'glitch fighters', glitchTurret: 'glitch turrets',
  nullMesh: 'null meshes', rottenApple: 'rotten apples', codlingDrone: 'codling drones', scarecrow: 'scarecrows', kebabGuard: 'royal guards', kebabArcher: 'royal archers',
};
const WHY: Record<string, string[]> = {
  farm: ["Somebody's been grilling by my fence. The fence is getting IDEAS.", 'The goose filed a complaint. I can\'t read it but the tone is clear.'],
  folkvalley: ["Eric says the bins have been gone through. Eric is livid. You can tell 'cause he blinked.", 'Something keeps moving Marin\'s "coral". They\'re pinecones, but it\'s the principle.'],
  troutlake: ['Trout says the noise is scaring the lake.', 'Somebody put a lemon on the dock. It is being treated as a threat.'],
  arcade: ['They keep teabagging the noodle bar.', 'Charig says it is "griefing". I said so is that tongue.'],
  gened: ['Campus security is a cone. We are asking a lot of the cone.', 'They have been marking people absent. PHYSICALLY.'],
  kebab: ['Royal patrol keeps "confiscating" travellers\' lunches. Then wearing them.', 'They charged me a toll for having a shadow.'],
  puyallup: ['My orchard bit my cousin. He had it coming but still.', "The mayor says there's no problem. He said it from up a tree."],
  wilds: ["There's a camp on the road and the road would like it gone.", 'Wagons keep arriving lighter than they left, and crunchier.'],
};
const STYLE: [DoEvent, string, number][] = [['perfect', 'Perfect dodges', 6], ['parry', 'Parries', 6], ['slam', 'Ground slams', 8], ['ability', 'Abilities used', 12], ['status', 'Statuses inflicted', 30], ['heavy', 'Heavy attacks', 20], ['combo', 'Reach a 15-hit combo', 3], ['slide', 'Slides', 10]];
const regionOk = (r: RegionId) => (r === 'folkvalley' ? questDone('q2_tusks') : r === 'troutlake' ? questDone('q3_path') : r === 'arcade' ? questDone('q4_upstream') : r === 'gened' ? questDone('q5_lag') : r === 'kebab' ? questDone('q6_office') && !questDone('q7_king') : r === 'puyallup' ? questDone('q7_king') : true);

/** Same seed and tier, same contract. */
function make(seed: number, tier: number, camps: number[]): QuestDef {
  const r = rng(seed * 7919 + 13);
  const camp = CAMPS[camps[Math.floor(r() * camps.length)]];
  const kinds = camp.kinds as EnemyKind[];
  const id = `b:${seed}:${tier}:${camps.join('.')}`;
  const lv = Math.max(1, 2 + tier * 3);
  const at: [number, number] = [camp.x, camp.z];
  const type = Math.floor(r() * 4);
  const why = WHY[camp.region] ?? WHY.wilds;
  const desc = why[Math.floor(r() * why.length)];
  let title = '', obj: Obj[] = [], mult = 1;
  const k0 = kinds[Math.floor(r() * kinds.length)];
  if (type === 0) {
    const n = 8 + Math.floor(r() * 3) * 2;
    title = `Pest Control: ${KN[k0] ?? k0}`;
    obj = [{ t: 'kill', kinds: [k0], n, text: `Defeat ${KN[k0] ?? k0}`, at }];
  } else if (type === 1) {
    const nm = `${NAMES[Math.floor(r() * NAMES.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
    title = `Wanted: ${nm}`;
    mult = 1.3;
    obj = [{ t: 'kill', text: `Take down ${nm} and friends`, camps: [{ at, g: [[k0, 1]], elite: true, r: 2, say: ['sign', `${nm.toUpperCase()}: "You'll never take me to-go!"`] }, { at: [camp.x + 9, camp.z + 6], g: [[kinds[0], 2 + Math.floor(tier / 3)]] as Group, r: 5 }] }];
  } else if (type === 2) {
    title = 'Clear the Campsite';
    mult = 1.15;
    obj = [{ t: 'kill', text: 'Clear the camp, both shifts', camps: [{ at, g: kinds.map((k) => [k, 2] as const), r: 9 }, { at: [camp.x + 12, camp.z - 10], g: kinds.map((k) => [k, 2] as const), r: 9 }] }];
  } else {
    const [ev, label, n] = STYLE[Math.floor(r() * STYLE.length)];
    title = `Show-Off: ${label}`;
    mult = 1.1;
    obj = [{ t: 'do', ev, n, text: label }, { t: 'kill', kinds: undefined, n: 12, text: 'Defeat anything that objects', at }];
  }
  const reward: Reward = { xp: xpFor(lv, 0.4 * mult), truffles: Math.round((55 + tier * 32) * mult), items: { slop: 15 + tier * 8, ...(r() < 0.3 ? { potion: 2 } : r() < 0.3 ? { circuit: 2 + tier } : {}) } };
  return { id, title, giver: 'rickley', region: camp.region, kind: 'bounty', level: lv, desc, offer: [], stages: [{ o: obj }], ready: [], turnIn: '', reward, onDone: () => paid(id) };
}
const parse = (id: string): QuestDef | null => { const p = id.split(':'); return p.length === 4 ? make(Number(p[1]), Number(p[2]), p[3].split('.').map(Number)) : null; };

export const streakBonus = () => Math.min(1, G.s.bounty.streak * 0.1);
function paid(id: string) {
  const b = G.s.bounty, q = QUESTS[id];
  if (b.lastPeriod < period() - 1) b.streak = 0;
  b.streak++;
  b.total++;
  b.lastPeriod = period();
  const extra = Math.round((q.reward.truffles ?? 0) * streakBonus());
  const a = G.ctx.arsenal;
  a.addItem('truffle', extra);
  if (b.streak % 3 === 0) {
    const pool = Object.values(a.mods).filter((m) => m.rarity === (b.streak % 9 === 0 ? 'rare' : 'uncommon'));
    if (pool.length) a.addMod(pick(pool).id);
  }
  if (b.total % 10 === 0) a.addItem('supercharger', 1);
  G.ctx.ui.toast(`Streak ×${b.streak}`, extra ? `Rickley adds ${extra} truffles` : 'Three in a row pays a mod', '🔥', 'uncommon');
  note('bounty');
}
/** Three fresh contracts when the half hour turns; running ones stay. */
export function refresh(force = false) {
  const b = G.s.bounty, p = period();
  if (!force && b.period === p && b.list.length) return;
  b.period = p;
  for (const x of b.list) if (G.s.quests[x.id]?.st === 'done' || !G.s.quests[x.id]) { delete G.s.quests[x.id]; delete QUESTS[x.id]; }
  b.list = b.list.filter((x) => G.s.quests[x.id]);
  const lv = G.ctx.player.playerLevel() || 1;
  const fit = CAMPS.map((c, i) => ({ i, r: c.region, lo: G.ctx.enemies.levelAt?.(c.x, c.z) ?? 1 })).filter((c) => regionOk(CAMPS[c.i].region)).sort((x, y) => Math.abs(x.lo - lv) - Math.abs(y.lo - lv)).slice(0, 8).map((c) => c.i);
  for (let i = 0; b.list.length < 3; i++) {
    const tier = Math.max(0, Math.min(13, Math.floor((lv - 1) / 3) + (i === 2 ? 1 : 0)));
    const q = make(p * 10 + i, tier, fit);
    QUESTS[q.id] = q;
    b.list.push({ id: q.id, seed: p * 10 + i, kind: '', tier, mod: '', st: 'available', have: 0 });
  }
}
export function initBounties() {
  for (const x of G.s.bounty.list) { const q = parse(x.id); if (q) QUESTS[q.id] = q; }
  addTopics('rickley', 'bounties', () => [{ t: "What's on the bounty board?", tag: 'Bounties', do: () => { void Promise.resolve().then(() => setTimeout(openBoard, 60)); } }]);
}
export const openBoard = () => { refresh(); G.ctx.ui.open('bounties'); };
export const bountyIds = () => G.s.bounty.list.map((b) => b.id);
export const refreshIn = () => PERIOD - ((Date.now() / 1000) % PERIOD);
export function accept(id: string) {
  const q = QUESTS[id];
  if (!q || runs.has(id)) return;
  if (q.kind === 'bounty' && [...runs.values()].filter((r) => r.def.kind === 'bounty').length >= 3) return;
  start(id);
}
