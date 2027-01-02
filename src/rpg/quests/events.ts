/** Loud repeatable things: farm raids, the Midnight Buffet, boss rematches, kingdom uprisings and world tiers. */
import type { EnemyKind } from '../core/types';
import { ARENAS } from '../core/layout';
import { endBoss, startBoss, type ArenaId, type Group } from './bridge';
import { G, flag, later, pick, questDone, radio, sfx, type Opt } from './core';
import type { MapMarker, RaidView, RematchView, TierView } from './index';
import { addTopics } from './npcs';
import { note } from './objectives';
import { pickTwists } from './twists';
import { Waves } from './waves';

const YARD = ARENAS.farmYard;
const PLAZA = { x: 40, z: -480 };
const lv = () => G.ctx.player.playerLevel() || 1;
const randomMod = (rarity: 'uncommon' | 'rare') => { const l = Object.values(G.ctx.arsenal.mods).filter((m) => m.rarity === rarity); if (l.length) G.ctx.arsenal.addMod(pick(l).id); };
const loot = (truffles: number, slop: number, xp: number) => { const a = G.ctx.arsenal; a.addItem('truffle', truffles); a.addItem('slop', slop); G.ctx.player.addXp(xp); };

/* ───────────── farm raids ───────────── */
const RAID_WAVES: Group[] = [[['grillbot', 4]], [['grillbot', 3], ['spitter', 2]], [['skewerhound', 3], ['bomber', 2]], [['tenderizer', 2], ['grillbot', 3]], [['tenderizer', 2], ['bomber', 2], ['spitter', 2]]];
const FARM_MAX = 100;
let raid: { phase: 'warning' | 'fight'; eta: number; hp: number; waves: Waves | null; n: number; allen: boolean; boss: boolean; drainT: number; total: number } | null = null;
/** Raids only ever happen to a farm with somebody on it: walk off and he loses interest, no harm done. */
const HOME = 100, GONE = 125;
const fromYard = () => Math.hypot(G.ctx.player.pos.x - YARD.x, G.ctx.player.pos.z - YARD.z);
let homeT = 0, goneT = 0;
const nextRaid = () => G.s.play + 1200 + Math.random() * 900;
export const raidView = (): RaidView | null => raid && { phase: raid.phase, eta: Math.max(0, raid.eta), wave: raid.waves?.n ?? 0, waves: raid.total, farmHp: raid.hp, farmMax: FARM_MAX, allen: raid.allen };
export function startRaid(warning = 60) {
  if (raid) return;
  goneT = 0;
  const allen = questDone('q2_tusks') && G.s.raid.count % 3 === 2;
  raid = { phase: 'warning', eta: warning, hp: FARM_MAX, waves: null, n: 0, allen, boss: false, drainT: 0, total: Math.min(RAID_WAVES.length, 3 + (questDone('q5_lag') ? 1 : 0) + (questDone('q8_apple') ? 1 : 0)) };
  sfx('horn');
  G.ctx.ui.banner('The dinner bell!', allen ? 'Allen is coming to the farm IN PERSON' : "Allen's kitchen is raiding the farm", 'danger');
  radio(['kingger', `Incoming! Roughly ${Math.round(warning)} seconds! Stand by the pantry!`], ['rickley', allen ? "It's HIM. He's wearin' the bib, Kenji." : 'Them robots again. Move your hams!']);
}
function beginRaid() {
  const r = raid!;
  r.phase = 'fight';
  G.event = 'raid';
  G.ctx.bus.emit('raid:start', { region: 'farm' });
  G.ctx.ui.banner('Farm Raid', 'Do not let them reach the pantry', 'danger');
  G.ctx.audio.music('fight');
  r.waves = new Waves({
    tag: 'raid', at: YARD, r: 30, waves: r.total, level: Math.max(3, lv() - 2), gap: 5, press: 50, leave: 1e9,
    wave: (n) => RAID_WAVES[Math.min(RAID_WAVES.length, n) - 1],
    onWave: (n) => G.ctx.ui.toast('Farm raid', `Wave ${n} of ${r.total}`, '🔔'),
    onEnd: (won) => { if (won && r.allen) { r.boss = true; later(1.5, () => { if (raid !== r) return; radio(['allen', 'Fine. I will serve MYSELF.']); const e = startBoss('boss_allen', 'farmYard', Math.max(6, lv() - 2)); if (e) { e.maxHp *= 0.4; e.hp = e.maxHp; } }); } else endRaid(won); },
  });
}
function endRaid(won: boolean) {
  const r = raid;
  if (!r) return;
  raid = null;
  r.waves?.end(false);
  const { ctx } = G, s = G.s.raid, a = ctx.arsenal;
  ctx.ui.bar('farm', null);
  if (r.boss && !won) endBoss();
  G.event = '';
  s.count++;
  s.next = nextRaid();
  if (won) {
    s.won++;
    const pay = 150 + lv() * 20 + Math.round(r.hp * 2);
    loot(pay, 60 + lv() * 3, 250 + lv() * 60);
    a.addItem('scrap', 6);
    if (r.allen) { a.addItem('supercharger', 1); randomMod('rare'); } else if (s.won % 2 === 0) randomMod('uncommon');
    ctx.ui.banner('Farm held', `${pay} truffles. Rickley is pretending not to be moved`, 'victory');
    sfx('victory');
    radio(['rickley', r.allen ? "He ran! Did ya see that? Took the gate with him, but he RAN." : "Well. Still standin'. Both of us."]);
  } else {
    s.lost++;
    const taken = Math.min(500, Math.floor(a.count('truffle') * 0.1));
    if (taken) a.takeItem('truffle', taken);
    for (const p of G.s.plots) { p.planted = false; p.g = 0; p.trampled = true; }
    s.trampled = true;
    ctx.ui.banner('The farm was raided', taken ? `He took ${taken} truffles and trampled the garden` : 'He trampled the garden', 'danger');
    sfx('fail');
    radio(['rickley', "He ate the pantry. He ate the SHELF. Rake up them beds when you get a minute."]);
  }
  ctx.bus.emit('raid:end', { won });
  ctx.save.write();
}
/** Nobody home: it just stops. Nothing is taken and it does not count. */
function callOff() {
  const r = raid;
  if (!r) return;
  raid = null;
  r.waves?.end(false);
  G.ctx.ui.bar('farm', null);
  if (r.boss) endBoss();
  if (r.phase === 'fight') { G.event = ''; G.ctx.bus.emit('raid:end', { won: false }); }
  G.s.raid.next = G.s.play + 600;
  G.ctx.ui.toast('Raid called off', 'Nobody was home, so they went home too. Nothing was taken', '🔔');
  radio(['rickley', pick(["They up and left the second you did. I think it's YOU they like.", "Gone. Soon as you stepped off the land. Ain't touched a thing."])]);
}
function tickRaid(dt: number) {
  const d = fromYard();
  homeT = d < HOME ? homeT + dt : 0;
  if (raid && !G.busy) {
    goneT = d > GONE ? goneT + dt : 0;
    if (goneT > 5) { callOff(); return; }
  }
  if (!raid) {
    if (homeT < 25) return;
    if (G.s.play < G.s.raid.next || !questDone('q2_tusks') || G.event || G.busy || G.ctx.enemies.boss || G.ctx.player.pos.x > 2000 || G.ctx.quests.wanted > 0) return;
    startRaid();
    return;
  }
  const r = raid;
  if (r.phase === 'warning') {
    if (G.busy || (G.event && G.event !== 'raid') || G.ctx.enemies.boss) return;
    r.eta -= dt;
    G.ctx.ui.bar('farm', { label: `Raid on the farm in ${Math.ceil(r.eta)}s`, value: Math.max(0, r.eta), max: 60, color: '#e8b23a' });
    if (r.eta <= 0) beginRaid();
    return;
  }
  if (G.busy) return;
  r.waves?.update(dt);
  if (raid !== r) return;
  r.drainT -= dt;
  if (r.drainT > 0) return;
  r.drainT = 0.5;
  // every raider left standing is eating something
  let n = 0;
  for (const e of G.ctx.enemies.list) if (e.alive && (e.tag === 'raid' || (r.boss && e === G.ctx.enemies.boss))) n++;
  r.hp -= Math.min(8, n) * 0.06;
  G.ctx.ui.bar('farm', { label: 'The farm', value: Math.max(0, r.hp), max: FARM_MAX, color: r.hp < 35 ? '#e5483a' : '#8fc34a' });
  if (r.hp <= 0) endRaid(false);
}

/* ───────────── the Midnight Buffet ───────────── */
const BUFFET: Group[] = [[['grillbot', 4]], [['skewerhound', 3], ['spitter', 1]], [['mushling', 4], ['boar', 2]], [['rottenApple', 4], ['codlingDrone', 2]], [['glitchFighter', 3], ['glitchTurret', 1]], [['nullMesh', 3], ['bomber', 2]], [['kebabGuard', 4], ['kebabArcher', 2]]];
let buffet: { w: Waves; cleared: number } | null = null;
export const buffetView = () => ({ active: !!buffet, wave: buffet?.w.n ?? 0, best: G.s.buffet.best, unlocked: questDone('q2_tusks') });
export function startBuffet() {
  if (buffet || G.event || !questDone('q2_tusks')) return false;
  G.event = 'buffet';
  G.s.buffet.runs++;
  G.ctx.gfx.setHour(23.5);
  G.ctx.ui.banner('Midnight Buffet', 'They keep coming. So does the loot. Walk away to cash out', 'danger');
  G.ctx.audio.music('fight');
  const base = Math.max(2, lv() - 1);
  const tw = () => (buffet && buffet.w.n >= 5 ? pickTwists(G.s.buffet.runs * 31 + Math.floor(buffet.w.n / 5), Math.min(3, Math.floor(buffet.w.n / 5))) : []);
  const opts = {
    tag: 'buffet', at: YARD, r: 24, waves: 1e9, level: base, gap: 5, press: 60, leave: 65, twists: [] as ReturnType<typeof pickTwists>,
    wave: (n: number): Group => {
      const g = BUFFET[(n - 1) % BUFFET.length].map(([k, c]): [EnemyKind, number] => [k, c + Math.floor(n / 7)]);
      return n % 5 === 0 ? [...g, [n % 10 === 0 ? 'tandoorGolem' : 'tenderizer', 1]] : g;
    },
    onWave: (n: number) => { opts.level = base + Math.floor(n / 2); G.ctx.ui.toast(`Buffet wave ${n}`, `Best: ${G.s.buffet.best}`, '🌙'); },
    onClear: (n: number) => {
      if (!buffet) return;
      buffet.cleared = n;
      G.s.buffet.best = Math.max(G.s.buffet.best, n);
      loot(15 + n * 6, 8 + n * 2, 40 + n * 15);
      if (n % 5 === 0) {
        note('buffet5');
        G.ctx.player.restore();
        randomMod(n % 10 === 0 ? 'rare' : 'uncommon');
        if (n % 15 === 0) G.ctx.arsenal.addItem('supercharger', 1);
        const t = tw();
        opts.twists.splice(0, opts.twists.length, ...t);
        G.ctx.ui.banner(`${n} courses down`, t.length ? 'New house rules: ' + t.map((x) => x.name).join(', ') : 'Have a breath', 'victory');
        tierUp(n >= 10);
      }
      G.ctx.save.write();
    },
    onEnd: () => {
      const n = buffet?.cleared ?? 0;
      buffet = null;
      G.event = '';
      G.ctx.ui.banner('Buffet closed', `${n} waves cleared. Best ${G.s.buffet.best}`, 'victory');
      G.ctx.save.write();
    },
  };
  buffet = { w: new Waves(opts), cleared: 0 };
  return true;
}
export const stopBuffet = () => buffet?.w.end(false);

/* ───────────── boss rematches ───────────── */
const BOSSES: { kind: EnemyKind; name: string; arena: ArenaId; lv: number; quest: string; prize: string }[] = [
  { kind: 'boss_pathguppy', name: 'Path Guppy', arena: 'guppyEnd', lv: 8, quest: 'q3_path', prize: 'guppyscale' },
  { kind: 'boss_glitchcharig', name: 'Glitch Charig (sparring)', arena: 'arcadeArena', lv: 14, quest: 'q5_lag', prize: 'pixel' },
  { kind: 'boss_wireframe', name: 'The Wireframe', arena: 'backroomsCore', lv: 18, quest: 'q6_office', prize: 'polygon' },
  { kind: 'boss_kebabking', name: 'The Kebab King (no relation)', arena: 'kebabArena', lv: 22, quest: 'q7_king', prize: 'goldleaf' },
  { kind: 'boss_earwhen', name: 'Earwhen', arena: 'hwangCourt', lv: 27, quest: 'q8_apple', prize: 'cream' },
  { kind: 'boss_allen', name: 'Allen B. Hwang', arena: 'hwangCourt', lv: 32, quest: 'q9_feast', prize: 'goldleaf' },
];
let rematch: (typeof BOSSES)[number] | null = null;
export const rematchList = (): RematchView[] => BOSSES.map((b) => ({ kind: b.kind, name: b.name, level: b.lv + (G.s.rematch[b.kind] ?? 0) * 3, wins: G.s.rematch[b.kind] ?? 0, unlocked: questDone(b.quest) }));
export function startRematch(kind: EnemyKind): boolean {
  const b = BOSSES.find((x) => x.kind === kind);
  if (!b || !questDone(b.quest) || G.event || G.ctx.enemies.boss || G.busy) { G.ctx.ui.toast('No rematch right now', undefined, '⚔️'); return false; }
  rematch = b;
  G.event = `boss:${b.kind}`;
  const A = ARENAS[b.arena];
  void (async () => {
    await G.ctx.ui.fade(true, 0.5);
    G.ctx.player.teleport(A.x, A.z + A.r * 0.6, Math.PI);
    G.ctx.player.restore();
    await G.ctx.ui.fade(false, 0.6);
    if (rematch !== b) return;
    startBoss(b.kind, b.arena, b.lv + (G.s.rematch[b.kind] ?? 0) * 3);
  })();
  return true;
}
function endRematch(won: boolean) {
  const b = rematch;
  if (!b) return;
  rematch = null;
  G.event = '';
  if (!won) { endBoss(); return; }
  const n = (G.s.rematch[b.kind] = (G.s.rematch[b.kind] ?? 0) + 1);
  loot(200 + b.lv * 15, 80 + n * 10, 300 + b.lv * 40);
  G.ctx.arsenal.addItem(b.prize, 3 + Math.min(6, n));
  randomMod(n % 3 === 0 ? 'rare' : 'uncommon');
  if (n % 5 === 0) G.ctx.arsenal.addItem('polarizer', 1);
  G.ctx.ui.toast(`${b.name} beaten again`, `Victory ${n}. Next time: three levels angrier`, '⚔️', 'rare');
  tierUp(true);
  G.ctx.save.write();
}

/* ───────────── kingdom uprisings ───────────── */
let uprising: Waves | null = null;
const uprisingDue = () => flag('kebab.conquered') > 0 && G.s.play >= G.s.uprising;
export function startUprising() {
  if (uprising || G.event || !flag('kebab.conquered')) return false;
  G.event = 'uprising';
  const n = flag('kebab.uprisings');
  G.ctx.ui.banner('Royalist Uprising', 'They want the crown back. Any crown', 'danger');
  uprising = new Waves({
    tag: 'uprising', at: PLAZA, r: 20, waves: 3 + Math.min(2, n), level: Math.max(18, lv()), gap: 4, press: 45, leave: 100,
    wave: (w) => ([[['kebabGuard', 4]], [['kebabGuard', 3], ['kebabArcher', 2]], [['kebabCaptain', 1], ['kebabGuard', 3]], [['tandoorGolem', 1], ['kebabArcher', 3]], [['kebabCaptain', 2], ['tandoorGolem', 1]]] as Group[])[w - 1],
    onWave: (w) => G.ctx.ui.toast('Uprising', `Wave ${w}`, '🔥'),
    onEnd(won) {
      uprising = null;
      G.event = '';
      G.s.uprising = G.s.play + (won ? 1500 : 300);
      if (!won) { G.ctx.ui.toast('The royalists hold the plaza', 'Try again soon', '🔥'); return; }
      G.s.flags['kebab.uprisings'] = n + 1;
      loot(350 + n * 60, 90, 900);
      G.ctx.arsenal.addItem('spice', 5);
      G.ctx.arsenal.addItem('goldleaf', 2);
      randomMod(n % 2 ? 'rare' : 'uncommon');
      G.ctx.ui.banner('Republic restored', 'Somebody put a crown on the falafel again', 'victory');
      G.ctx.save.write();
    },
  });
  return true;
}

/* ───────────── world tiers ───────────── */
const TIERS = ['Rare', 'Medium Rare', 'Medium', 'Well Done', 'Burnt'];
export const tierView = (): TierView => ({ tier: G.s.tier, max: questDone('q9_feast') ? Math.max(1, G.s.tierMax) : 0, names: TIERS });
export function setTier(t: number) {
  const max = tierView().max;
  G.s.tier = Math.max(0, Math.min(max, Math.round(t)));
  G.ctx.enemies.worldTier = G.s.tier;
  G.ctx.ui.banner(`World Tier: ${TIERS[G.s.tier]}`, G.s.tier ? 'Tougher foes, richer pockets, cheaper shops' : 'Back to how it was', 'area');
  G.ctx.save.write();
}
/** Winning something hard at your highest tier opens the next. */
function tierUp(hard: boolean) {
  if (!hard || !questDone('q9_feast') || G.s.tier < Math.max(1, G.s.tierMax) || G.s.tier >= TIERS.length - 1) return;
  G.s.tierMax = G.s.tier + 1;
  G.ctx.ui.toast('A hotter tier opens', `${TIERS[G.s.tierMax]}. Ask Rickley`, '🌡️', 'legendary');
}

/* ───────────── Rickley's and Phil's menus ───────────── */
const rickleyTopics = (): Opt[] => {
  const o: Opt[] = [];
  if (questDone('q2_tusks') && !G.event) o.push({ t: 'Open the Midnight Buffet.', tag: 'Endless', r: [['rickley', `Yard's clear. Dinner bell at midnight and they come till you drop. Best so far: ${G.s.buffet.best || 'none'}.`], { ask: ['rickley', 'You hungry for it?'], o: [{ t: 'Ring the bell.', do: () => { later(0.3, startBuffet); } }, { t: 'Not tonight.' }] }] });
  if (buffet) o.push({ t: 'Close the Buffet.', tag: 'Cash out', do: () => { later(0.3, stopBuffet); } });
  if (G.ctx.quests.isDone('q3_path') && !G.event) {
    const open = rematchList().filter((r) => r.unlocked);
    o.push({ t: 'I want a rematch.', tag: 'Bosses', r: [{ ask: ['rickley', "Somebody you already whupped? I can send word. Who?"], o: [...open.map((r): Opt => ({ t: `${r.name} (level ${r.level}, ${r.wins} won)`, do: () => { later(0.4, () => startRematch(r.kind)); } })), { t: 'Nobody. Never mind.' }] }] });
  }
  if (questDone('q9_feast')) {
    const t = tierView();
    o.push({ t: 'How hot do we want it?', tag: 'World tier', r: [{ ask: ['rickley', `Valley's runnin' ${TIERS[t.tier]}. Turn it?`], o: [...TIERS.slice(0, t.max + 1).map((name, i): Opt => ({ t: `${name}${i === t.tier ? ' (current)' : ''}`, do: () => setTier(i) })), { t: 'Leave it.' }] }] });
  }
  return o;
};
const philTopics = (): Opt[] => (uprisingDue() && !G.event ? [{ t: 'Is there trouble?', tag: 'Uprising', r: [['phil', 'Royalists! In the plaza! They have a crown made of cardboard and they are VERY committed.'], { ask: ['phil', 'Will you help, Commander?'], o: [{ t: 'To the plaza.', do: () => { later(0.4, startUprising); } }, { t: 'Give me a minute.' }] }] }] : []);

/* ───────────── lifecycle ───────────── */
let offs: (() => void)[] = [];
export function initEvents() {
  disposeEvents();
  addTopics('rickley', 'events', rickleyTopics);
  addTopics('phil', 'events', philTopics);
  const b = G.ctx.bus;
  offs = [
    b.on('boss:end', ({ kind, won }) => {
      if (raid?.boss && kind === 'boss_allen') endRaid(won);
      else if (rematch && kind === rematch.kind) endRematch(won);
    }),
    b.on('enemy:killed', ({ enemy }) => {
      if (raid?.boss && enemy.kind === 'boss_allen') later(0.5, () => endRaid(true));
      else if (rematch && enemy.kind === rematch.kind) later(0.5, () => endRematch(true));
    }),
    b.on('player:death', () => { if (!raid) G.s.raid.next = Math.max(G.s.raid.next, G.s.play + 240); if (raid?.boss) endRaid(false); else if (rematch) later(0.1, () => endRematch(false)); }),
    b.on('quest:done', ({ id }) => {
      if (id === 'q2_tusks') G.s.raid.next = G.s.play + 900;
      if (id === 'q7_king') G.s.uprising = G.s.play + 900;
    }),
  ];
}
export function disposeEvents() {
  for (const f of offs) f();
  offs = [];
  raid = null;
  buffet = null;
  rematch = null;
  uprising = null;
}
export function updateEvents(dt: number) {
  tickRaid(dt);
  buffet?.w.update(dt);
  uprising?.update(dt);
}
export function markersEvents(): MapMarker[] {
  const out: MapMarker[] = [];
  if (raid) out.push({ id: 'raid', label: raid.phase === 'warning' ? `Raid in ${Math.ceil(raid.eta)}s` : 'Farm under attack', icon: '🔔', pos: G.ctx.world.ground(YARD.x, YARD.z), kind: 'raid' });
  if (uprising || uprisingDue()) out.push({ id: 'uprising', label: 'Royalist uprising', icon: '🔥', pos: G.ctx.world.ground(PLAZA.x, PLAZA.z), kind: 'event' });
  return out;
}
