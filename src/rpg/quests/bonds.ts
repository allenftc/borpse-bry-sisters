/**
 * What holds everybody together: people have something new to say after every chapter, they visit each other, talk among themselves,
 * ring you up, come along when asked, and sit down to supper at the farm.
 */
import * as THREE from 'three';
import type { AnimName, CharId, RegionId } from '../core/types';
import type { CombatX } from '../combat/combat';
import type { Kenji } from '../combat/player';
import { alliesHere } from './allies';
import { driving } from './drive';
import { offersOf, runs, turnInsOf } from './engine';
import { G, actor, bark, cine, d2, flag, groundY, inCine, later, pick, playerDist, questDone, radio, radioBusy, setFlag, sfx, sitOn, spot, until, xz, type Pos, type Say, type Script, type Shot, type Who } from './core';
import { addTopics, faceEach, npcPos, npcView, puppet, visits } from './npcs';
import { realm } from './realms';
import { CHATS, CHATTER, CALLS, NEWS, SUPPERS, TRIPS, type Pal } from './talk';

const key = (id: string, k: string) => `n.${id}.${k}`;
/* ───────────── something new to say ───────────── */
const unread = (id: string) => (NEWS[id as Who] ?? []).filter((n) => questDone(n.q) && !flag(key(id, n.q)));
function news() {
  for (const id in NEWS) addTopics(id, 'news', () => {
    // newest first, two at a time: old gossip keeps until it is asked for
    const l = unread(id).reverse().slice(0, 2);
    return l.map((n) => ({ t: n.t, tag: 'New', r: () => { setFlag(key(id, n.q)); G.ctx.player.addXp(40 + G.ctx.player.playerLevel() * 12); return n.r as Script; } }));
  });
  visits.fresh = (id) => unread(id).length > 0;
}

/* ───────────── visiting ───────────── */
/** Wanted at home: quests need people where their waypoints say. */
const busy = (id: string) => offersOf(id).some((q) => q.kind === 'main') || turnInsOf(id).length > 0 || [...runs.values()].some((r) => r.s?.st === 'active' && r.stage?.o.some((o, i) => (o.t === 'talk' && o.npc === id && !r.isDone(i)) || (o.t === 'escort' && o.who === id)));
const cache = new Map<string, { t: number; p: Pos | null }>();
visits.of = (id) => {
  if (!G.started) return null;
  const c = cache.get(id);
  if (c && G.ctx.time - c.t < 1.5) return c.p;
  const h = G.ctx.gfx.hour;
  const t = TRIPS.find((q) => q.id === id && h >= q.from && h < q.to && questDone(q.q) && !(q.not && questDone(q.not)) && (!q.f || flag(q.f) > 0));
  const p = t && !busy(id) ? t.at : null;
  cache.set(id, { t: G.ctx.time, p });
  return p;
};

/* ───────────── people talking to each other ───────────── */
let chatT = 12;
const heard = new Map<string, number>();
function chats(dt: number) {
  if ((chatT -= dt) > 0) return;
  chatT = 2;
  if (G.busy || G.event || radioBusy() || G.ctx.ui.menu !== 'none') return;
  let best: (typeof CHATS)[number] | null = null, n = 99;
  for (const c of CHATS) {
    if (!questDone(c.q) || (c.not && questDone(c.not))) continue;
    const a = npcPos(c.a), b = npcPos(c.b);
    if (!a || !b || d2(a, b) > 11 || playerDist(a) > 16 || !npcView(c.a) || !npcView(c.b)) continue;
    const k = heard.get(c.a + c.b + c.l[0][1]) ?? 0;
    if (k < n) { n = k; best = c; }
  }
  if (!best || n > 1) return;
  const k = best.a + best.b + best.l[0][1];
  heard.set(k, n + 1);
  faceEach(best.a, best.b);
  radio(...best.l);
  chatT = 35 + Math.random() * 25;
}

/* ───────────── ringing up ───────────── */
function calls() {
  G.ctx.bus.on('quest:done', ({ id }) => {
    const l = CALLS[id];
    if (!l) return;
    const go = () => { if (G.busy || G.event || radioBusy() || realm() === 'war') later(12, go); else { sfx('tick'); radio(...l); } };
    later(50, go);
  });
}

/* ───────────── coming along ───────────── */
interface PalDef { char: CharId; if: () => boolean; color: number; anim: AnimName; cd: number; range: number; cry: string[]; hit(k: Kenji, e: import('../core/types').Enemy, x: CombatX): void; yes: string; bye: string; does: string }
const PALS: Record<Pal, PalDef> = {
  charig: { char: 'charig', if: () => questDone('q5_lag'), color: 0xff5a5a, anim: 'cast', cd: 3.2, range: 20, cry: ['COMBO!', 'Nice string! NICE STRING!', "That's a punish!"], does: 'Keeps your combo going', hit: (k) => { k.melee.addCombo(2); }, yes: "YES. Co-op! Let me just tell Uncle's to hold my dice.", bye: "GG! I'll be at Uncle's. I'm always at Uncle's." },
  trout: { char: 'trout', if: () => questDone('q4_upstream'), color: 0x7fe0d0, anim: 'kick', cd: 3.6, range: 15, cry: ['From the HIP!', 'Flow, pig! FLOW!', 'Blub! HA!'], does: 'Knocks people over', hit: (_k, e, x) => { x.stun(e, 1.2); }, yes: 'The bucket is portable. Lead on.', bye: 'Back to the pond. Practise.' },
  kingger: { char: 'kingger', if: () => questDone('q8_apple'), color: 0x8fd8ff, anim: 'cast', cd: 3.8, range: 22, cry: ["Taste Ohm's Law!", 'For SCIENCE!', 'Note that down! Who is noting that down?'], does: 'Shocks them', hit: (k, e, x) => { x.applyStatus(e, 'shock', 6 + k.playerLevel() * 2, k, 2); }, yes: 'Fieldwork! Outdoors! On purpose! I have been under a desk for fourteen years. Give me a moment. …Ready.', bye: 'I shall write this up. Title: "I Went Outside".' },
  kioff: { char: 'kioff', if: () => questDone('q6_office'), color: 0xc08aff, anim: 'castRaise', cd: 4.5, range: 22, cry: ['Deleting you.', "That's not a bug, that's you.", 'Undo is disabled.'], does: 'Strips their armour', hit: (_k, e, x) => { x.applyStatus(e, 'corrosive', 0, G.ctx.player, 2); }, yes: 'Outside? With the sun? …Fine. Two hours. I have a render.', bye: "It was… fine. It was good. Don't tell Kian I said that." },
  kian: { char: 'kian', if: () => flag('kian.home') > 0, color: 0x8fd06a, anim: 'throw', cd: 4.2, range: 18, cry: ['Her biji!', 'Mind your head!', 'This is a WRENCH, you see?'], does: 'Patches you up', hit: (k) => { k.combat.heal(k, k.maxHp * 0.03); }, yes: 'Of course. I will bring the flask. You will drink when I say drink.', bye: 'Go well. Eat something.' },
  quincy: { char: 'quincy', if: () => flag('quincy.in') > 0, color: 0xe09a5a, anim: 'throw', cd: 2.9, range: 20, cry: ['Order UP.', "That's for the song.", 'Tray!'], does: 'Hits hardest', hit: () => undefined, yes: "Yeah. Bench'll still be there.", bye: "See you at the bench. This was good. Don't make it weird." },
  theodore: { char: 'theodore', if: () => flag('theodore.in') > 0, color: 0x8ff0dc, anim: 'throw', cd: 5.5, range: 20, cry: ['You live there now.', 'Ahh.', "Don't pull. It makes it worse."], does: 'Sticks them to the ground', hit: (_k, e, x) => { x.stick(e, 3.5); }, yes: "Okay. Let me flip the sign. …The sign's stuck. It's fine.", bye: 'Mm. Burger time.' },
};
let pal: { id: Pal; p: ReturnType<typeof puppet>; cd: number; talkT: number; stuck: number; hidden: boolean } | null = null;
let beat = 0;
export const companion = () => pal?.id ?? null;
function join(id: Pal) {
  leave(false);
  const p = puppet(id);
  pal = { id, p, cd: 2, talkT: 20, stuck: 0, hidden: false };
  G.s.pal = id;
  radio([id as Who, PALS[id].yes]);
  G.ctx.ui.toast(p.who === id ? PALS[id].char[0].toUpperCase() + id.slice(1) : id, `Coming along. ${PALS[id].does}`, '🤝', 'uncommon');
}
function leave(say = true) {
  if (!pal) return;
  const { id, p } = pal;
  if (say) radio([id as Who, PALS[id].bye]);
  const v = npcView(id); if (v) v.root.visible = true;
  p.release();
  pal = null;
  G.s.pal = '';
}
const A = new THREE.Vector3(), B = new THREE.Vector3();
function follow(dt: number) {
  if (!pal) return;
  const { ctx } = G, me = PALS[pal.id], p = pal.p, pl = ctx.player;
  const away = inCine() || alliesHere() || driving() || realm() === 'war';
  const v = npcView(pal.id);
  if (away !== pal.hidden) { pal.hidden = away; if (!away) p.place(behind(A), pl.yaw); }
  if (v) v.root.visible = !away;
  if (away) { p.pos.set(pl.pos.x, pl.pos.y - 60, pl.pos.z); return; }
  if (G.busy) { p.idle(dt, true); return; }
  // keep up: two steps behind and to the side, and never stuck behind a fence for long
  const d = d2(p.pos, pl.pos), dy = Math.abs(p.pos.y - pl.pos.y);
  pal.stuck = d > 9 ? pal.stuck + dt : 0;
  if (d > 30 || dy > 9 || pal.stuck > 5) { p.place(behind(A), pl.yaw); pal.stuck = 0; ctx.vfx.ring(A, 1, me.color, 0.3); return; }
  const foe = ctx.enemies.list.find((e) => e.alive && e.alerted && !(e as { passive?: boolean }).passive && d2(e.pos, p.pos) < me.range) ?? null;
  if (d > (foe ? 8 : 3.6)) p.walk(pl.pos, d > 7 ? 7.6 : 4.2, dt); else p.idle(dt, !foe);
  if (foe && v && (pal.cd -= dt) <= 0) {
    pal.cd = me.cd * (0.85 + Math.random() * 0.4);
    p.place(p.pos, Math.atan2(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z));
    v.play(me.anim);
    v.slotPos('handR', A);
    const x = ctx.combat as CombatX, k = pl as unknown as Kenji;
    ctx.vfx.bolt(A, B.copy(foe.pos).setY(foe.pos.y + foe.height * 0.6), me.color);
    const dir = B.clone().sub(A).setY(0).normalize(), hard = pal.id === 'quincy' ? 1.7 : 1;
    x.deal(foe, { damage: { true: Math.min(foe.maxHp * (foe.isBoss ? 0.004 : 0.07), 30 + pl.playerLevel() * 14) * hard }, critChance: 0, critMult: 1, statusChance: 0, stagger: 18, knockback: 1, dir, point: B.clone(), source: pl, kind: 'ability', tags: ['ally'] });
    if (foe.alive) me.hit(k, foe, x);
    if (Math.random() < 0.22) bark(pal.id, pick(me.cry));
  }
  // and talk, when it is quiet
  if (!foe && !G.event && (pal.talkT -= dt) <= 0) {
    pal.talkT = 75 + Math.random() * 60;
    const r = ctx.world.regionAt(pl.pos.x, pl.pos.z) as RegionId;
    const l = CHATTER[pal.id].map((c, i) => ({ c, i })).filter(({ c, i }) => (!c.r || c.r === r) && !flag(`c.${pal!.id}.${i}`));
    const g = l.find(({ c }) => c.r) ?? l[0];
    if (g) { setFlag(`c.${pal.id}.${g.i}`); radio(...g.c.l); }
  }
}
function behind(o: THREE.Vector3) {
  const p = G.ctx.player;
  o.set(p.pos.x - Math.sin(p.yaw) * 1.8 + Math.cos(p.yaw) * 0.9, p.pos.y, p.pos.z - Math.cos(p.yaw) * 1.8 - Math.sin(p.yaw) * 0.9);
  const f = G.ctx.physics.floorAt(o.x, o.z, p.pos.y + 0.8);
  if (Math.abs(f.y - p.pos.y) > 1.5) o.copy(p.pos); else o.y = f.y;
  return o;
}
function pals() {
  for (const id of Object.keys(PALS) as Pal[]) addTopics(id, 'pal', () => {
    if (!PALS[id].if()) return [];
    if (pal?.id === id) return [{ t: 'Head home. Thanks for coming.', tag: 'Company', do: () => later(0.1, () => leave()) }];
    return [{ t: `Come with me. (${PALS[id].does.toLowerCase()})`, tag: 'Company', do: () => later(0.1, () => join(id)) }];
  });
}

/* ───────────── supper ───────────── */
const SEATS: [number, number, number][] = [[-1.9, -1.05, 0], [-0.65, -1.05, 0], [0.65, -1.05, 0], [1.9, -1.05, 0], [-1.9, 1.05, Math.PI], [1.9, 1.05, Math.PI], [0.65, 1.05, Math.PI], [-0.65, 1.05, Math.PI]];
export const supperDue = () => SUPPERS.filter((s) => questDone(s.q) && !flag(`sup.${s.q}`))[0] ?? null;
const evening = () => G.ctx.gfx.hour >= 17.5 && G.ctx.gfx.hour < 23;
async function supper() {
  const s = supperDue();
  const { ctx } = G;
  const food = () => { (ctx.player as unknown as Kenji).buffs.add('supper', 'Well Fed', '🍲', 600, { damage: 0.12, regen: 0.004, speed: 0.04 }); ctx.combat.heal(ctx.player, 1e6); sfx('eat'); };
  if (!s) {
    food();
    radio(pick<Say[]>([[['rickley', "Same as yesterday. Yesterday was good."]], [['kingger', 'The stew has achieved structural integrity.'], ['rickley', "It's called a CRUST."]], [['rickley', 'Eat. You can save the world with your mouth full.']]])[0]);
    ctx.ui.toast('Supper', 'Well Fed: stronger and healing for ten minutes', '🍲');
    return;
  }
  const at = 'supper' as const, who = s.who.filter((w) => w !== 'quincy' || flag('quincy.in')).filter((w) => w !== 'theodore' || flag('theodore.in'));
  if (!evening()) ctx.gfx.setHour(18.4);
  const cast = who.map((w, i) => { const [x, z, yaw] = SEATS[i], v = actor(w === 'herb' ? 'hog' : w === 'phil' ? 'falafelphil' : w === 'granny' ? 'grannysmith' : w === 'guppy' ? 'pathguppy' : (w as CharId), [at, x, z], yaw, 'sit'); return v; });
  const k = actor('kenji', [at, 0, 1.12], Math.PI, 'sit');
  cast.push(k);
  const seats = [...who.map((_, i) => SEATS[i]), [0, 1.12, Math.PI] as [number, number, number]];
  // bodies load a moment late, so look again at every cut
  const settle = () => cast.forEach((v, i) => { const [x, z, yaw] = seats[i], o = xz([at, x, z]); sitOn(v, o.x, o.z, yaw, 0.43); });
  const lamp = new THREE.PointLight(0xffc98a, 26, 11, 1.6);
  const mid = xz(at);
  lamp.position.set(mid.x, groundY(mid.x, mid.z) + 2.5, mid.z);
  const guests = who.map((w) => npcView(w)?.root).filter((q) => !!q);
  const seat = (w: Who): [number, number, number] | null => { if (w === 'kenji') return [0, 1.12, Math.PI]; const i = who.indexOf(w); return i < 0 ? null : SEATS[i]; };
  const built = (v: (typeof cast)[number]) => { let n = 0; v.root.traverse((q) => { if ((q as THREE.Mesh).isMesh) n++; }); return n > 0; };
  const shots: Shot[] = [{ at, yaw: 0, from: [3, 2.3, 5.6], to: [1.8, 2, 4.6], look: [0, 0.9, 0], sec: 4 }];
  s.l.forEach((l, i) => {
    const q = seat(l[0]);
    if (l[0] !== 'kenji' && l[0] !== 'sign' && l[0] !== 'crowd' && !q) return;
    const sec = Math.min(8, 1.7 + l[1].length * 0.056);
    if (!q) { shots.push({ at, yaw: 0, from: [-2.6, 2.2, 4.9], to: [-2, 2, 4.3], look: [0, 0.9, 0], sec, say: l }); return; }
    // over the table, from the far side; frame() has x to the right of somebody facing +z
    const s1 = q[1] < 0 ? 1 : -1, off = (i % 2 ? 0.4 : -0.4);
    shots.push({ at, yaw: 0, from: [-q[0] + off, 1.52, s1 * 0.36], to: [-q[0] + off * 0.7, 1.46, s1 * 0.24], look: [-q[0], 1.06, q[1]], sec, fov: 48, say: l, talk: l[0] === 'kenji' ? k : cast[who.indexOf(l[0])] });
  });
  shots.push({ at, yaw: 0, from: [1.8, 2.2, 4.6], to: [2.4, 4.4, 8], look: [0, 0.8, 0], sec: 3.5 });
  const v = ctx.player.view.root;
  v.visible = false;
  for (const q of guests) q.visible = false;
  ctx.scene.add(lamp);
  for (const q of shots) q.on = settle;
  setFlag(`sup.${s.q}`);
  G.busy = true;
  await ctx.ui.fade(true, 0.35);
  await until(() => cast.every(built), 4);
  for (const q of cast) q.update(0.05);
  settle();
  G.busy = false;
  void ctx.ui.fade(false, 0.5);
  try { await cine(shots, cast); } finally { v.visible = true; for (const q of guests) q.visible = true; lamp.removeFromParent(); }
  food();
  ctx.player.addXp(120 + ctx.player.playerLevel() * 40);
  ctx.ui.toast('Supper', 'Well Fed: stronger and healing for ten minutes', '🍲', 'uncommon');
  ctx.save.write();
}
function table() {
  const at = 'supper' as const, p = spot([at, 3.4, 0]).clone();
  G.ctx.interact.add({
    id: 'supper', pos: p, radius: 3.4,
    prompt: () => (G.busy || G.event || !questDone('q1_bacon') ? null : supperDue() ? (evening() ? 'Sit down to supper (everybody is here)' : 'Ring for supper (wait until evening)') : evening() ? 'Have some supper' : null),
    onUse: () => { if (!G.busy && !G.event) void supper(); },
  });
}

/* ───────────── wiring ───────────── */
export function initBonds() {
  pal = null; chatT = 12; heard.clear(); cache.clear();
  news(); calls(); pals(); table();
}
let told = '';
export function tickBonds(dt: number) {
  const want = G.s.pal as Pal | undefined;
  if (!pal && want && PALS[want]?.if()) { pal = { id: want, p: puppet(want), cd: 2, talkT: 30, stuck: 0, hidden: true }; }
  follow(dt);
  chats(dt);
  // the radio mentions supper once a chapter, in the evening, when there is nothing else on
  if ((beat -= dt) > 0) return;
  beat = 5;
  const s = supperDue();
  if (s && told !== s.q && evening() && realm() === 'valley' && !G.busy && !G.event && !radioBusy()) { told = s.q; radio(['rickley', pick(["Supper's on. I laid you a place.", 'Table\'s full and there\'s one chair empty and it\'s yours.', "Food's gettin' cold, Kenji. It started cold. It's gettin' colder."])]); }
}
