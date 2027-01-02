/** Friendly people: placing, animating, chatting. Content is in people.ts and folk.ts. */
import * as THREE from 'three';
import type { ActorView, AnimName, CharId, RegionId, ShopItem } from '../core/types';
import { G, WHO, ask, bark, groundY, playerDist, rng, runScript, sfx, spot, xz, type Opt, type Pos, type Say, type Script, type Who } from './core';
import { QUESTS, finish, npcInfo, offersOf, runs, scriptOf, start, talkFor, turnInsOf } from './engine';
import { chickenView } from './props';

export interface NpcDef {
  id: string;
  char: CharId | 'chicken';
  name?: string;
  region: RegionId;
  /** Where they stand; a function when the story moves them. null = away. */
  at: Pos | (() => Pos | null);
  yaw?: number;
  anim?: AnimName;
  /** Sits on a bench built for them: how far the clip has to come down, and they don't swivel. */
  seat?: number;
  scale?: number;
  seed?: number;
  /** Stroll radius for townsfolk. */
  roam?: number;
  if?: () => boolean;
  barks?: readonly string[] | (() => readonly string[]);
  /** Opening line. Townsfolk with only `barks` just say one of those. */
  hi?: () => Say;
  topics?: readonly Opt[] | (() => readonly Opt[]);
  shop?: { title: string; verb: string; items: () => ShopItem[] };
  bye?: string;
}
interface Npc {
  def: NpcDef; view: ActorView | null; pos: THREE.Vector3; home: THREE.Vector3; yaw: number; homeYaw: number;
  vel: THREE.Vector3; ground: boolean; near: boolean; puppet: boolean; talking: boolean; barkT: number; acc: number; looping: boolean;
  goal: THREE.Vector3 | null; pauseT: number; off: (() => void) | null; released: boolean;
}
const npcs = new Map<string, Npc>();
const order: Npc[] = [];
let sortT = 0, tickN = 0, current: Npc | null = null;
const RANGE = 85, MAX = 15;

export function addNpcs(l: readonly NpcDef[]) {
  for (const def of l) {
    const n: Npc = {
      def, view: null, pos: new THREE.Vector3(), home: new THREE.Vector3(), yaw: 0, homeYaw: 0, vel: new THREE.Vector3(), ground: true, near: false, puppet: false,
      talking: false, barkT: 4 + Math.random() * 14, acc: 0, looping: false, goal: null, pauseT: Math.random() * 6, off: null, released: false,
    };
    npcs.set(def.id, n);
    order.push(n);
    goHome(n);
  }
}
export function resetNpcs() {
  for (const n of order) { n.off?.(); n.view?.dispose(); n.view?.root.removeFromParent(); }
  npcs.clear();
  order.length = 0;
  current = null;
}
/** Somebody is out visiting: where, or null when they are at home. Filled in by bonds.ts. */
export const visits = { of: (_id: string): Pos | null => null, fresh: (_id: string): boolean => false };
const where = (n: Npc): Pos | null => visits.of(n.def.id) ?? (typeof n.def.at === 'function' ? n.def.at() : n.def.at);
function goHome(n: Npc) {
  const w = where(n);
  if (!w) return;
  const a = xz(w);
  if (typeof w === 'string') n.home.set(a.x, groundY(a.x, a.z), a.z);
  else n.home.copy(spot(w, 0.6));
  n.homeYaw = n.def.yaw ?? a.yaw;
  n.pos.copy(n.home);
  n.yaw = n.homeYaw;
  n.goal = null;
}
const shown = (n: Npc) => n.puppet || ((n.def.if?.() ?? true) && where(n) !== null);
export const npcName = (n: NpcDef) => n.name ?? (n.id in WHO ? WHO[n.id as Who][0] : n.id);
export const npcPos = (id: string): THREE.Vector3 | null => { const n = npcs.get(id); return n && shown(n) ? n.pos : null; };
export const npcView = (id: string) => npcs.get(id)?.view ?? null;
export const npcDefs = () => order.map((n) => n.def);
/** Turn two people towards each other for a chat. */
export function faceEach(a: string, b: string) {
  const p = npcs.get(a), q = npcs.get(b);
  if (!p || !q) return;
  p.homeYaw = Math.atan2(q.pos.x - p.pos.x, q.pos.z - p.pos.z);
  q.homeYaw = Math.atan2(p.pos.x - q.pos.x, p.pos.z - q.pos.z);
}
/** Key people near enough to matter on the map. */
export function npcPins(): { id: string; name: string; pos: THREE.Vector3; shop: boolean }[] {
  return order.filter((n) => n.def.hi && shown(n)).map((n) => ({ id: n.def.id, name: npcName(n.def), pos: n.pos, shop: !!n.def.shop }));
}

function makeView(n: Npc) {
  const { ctx } = G;
  n.view = n.def.char === 'chicken' ? chickenView() : ctx.chars.create(n.def.char, { lod: true, seed: n.def.seed ?? n.def.id.length * 7 + n.def.id.charCodeAt(0), scale: n.def.scale });
  ctx.scene.add(n.view.root);
  n.looping = false;
}
function loop(n: Npc) {
  if (n.looping || !n.view || n.talking) return;
  n.looping = true;
  if (n.def.anim && !n.goal && !(n.def.anim === 'sit' && visits.of(n.def.id))) n.view.play(n.def.anim, { loop: true, fade: 0.25 });
  else n.view.stop(0.25);
}
function setNear(n: Npc, on: boolean) {
  if (n.near === on) return;
  n.near = on;
  if (n.view) n.view.root.visible = on;
  if (on) {
    if (n.released) { n.released = false; goHome(n); }
    n.off = G.ctx.interact.add({
      id: `npc:${n.def.id}`, pos: n.pos, radius: 3.1,
      prompt: () => (G.busy || !shown(n) || G.event.startsWith('boss') ? null : `Talk to ${npcName(n.def)}${visits.fresh(n.def.id) ? ' (something new to say)' : ''}`),
      onUse: () => void talk(n.def.id),
    });
  } else { n.off?.(); n.off = null; }
}
const V = new THREE.Vector3(), H = new THREE.Vector3();
const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, t);
function step(n: Npc, to: THREE.Vector3, speed: number, dt: number) {
  V.copy(to).sub(n.pos);
  V.y = 0;
  const d = V.length();
  if (d > 0.01) { V.divideScalar(d); n.yaw = turn(n.yaw, Math.atan2(V.x, V.z), dt * 7); }
  n.vel.x = V.x * speed;
  n.vel.z = V.z * speed;
  n.vel.y = n.ground ? -1 : n.vel.y - 20 * dt;
  n.ground = G.ctx.physics.move(n.pos, n.vel, 0.35, 1.4, dt, n.ground).grounded;
  n.view?.locomotion({ vx: 0, vz: speed, grounded: true });
}

export function updateNpcs(dt: number, raw: number) {
  const { ctx } = G;
  tickN++;
  sortT -= raw;
  if (sortT <= 0) {
    sortT = 0.4;
    for (const n of order) if (!n.puppet && !n.near) { const w = where(n); if (w) { const a = xz(w); if (Math.hypot(a.x - n.home.x, a.z - n.home.z) > 17) goHome(n); } }
    order.sort((a, b) => playerDist(a.pos) - playerDist(b.pos));
    const range = ctx.quality === 'low' ? 55 : RANGE;
    let c = 0;
    for (const n of order) {
      const on = shown(n) && (n.puppet || (c < MAX && playerDist(n.pos) < (n.near ? range + 12 : range)));
      if (on) c++;
      setNear(n, on);
    }
  }
  let made = false;
  for (const n of order) {
    if (!n.near) continue;
    if (!n.view) { if (made) continue; made = true; makeView(n); }
    const v = n.view!;
    const d = playerDist(n.pos);
    const t = n.talking ? raw : dt;
    // far people animate at a third of the rate
    n.acc += t;
    if (d > 32 && !n.puppet && (tickN + n.def.id.length) % 3) continue;
    const h = Math.min(0.1, n.acc);
    n.acc = 0;
    if (!n.puppet) {
      const sat = n.def.seat !== undefined && !visits.of(n.def.id);
      const face = (d < 5 || n.talking) && !sat;
      if (n.def.roam && !n.talking) roam(n, h, face);
      if (face) n.yaw = turn(n.yaw, Math.atan2(ctx.player.pos.x - n.pos.x, ctx.player.pos.z - n.pos.z), h * 4);
      else if (!n.goal) n.yaw = turn(n.yaw, n.homeYaw, h * 2);
      loop(n);
      if (d < 9) v.lookAt(H.copy(ctx.player.pos).setY(ctx.player.pos.y + 1.2)); else v.lookAt(null);
      n.barkT -= t;
      if (n.barkT <= 0) {
        n.barkT = 16 + Math.random() * 22;
        if (d < 9 && ctx.ui.menu === 'none' && n.def.barks && !G.event) { const b = typeof n.def.barks === 'function' ? n.def.barks() : n.def.barks; if (b.length) bark(npcName(n.def), b[Math.floor(Math.random() * b.length)]); }
      }
    }
    v.root.position.copy(n.pos);
    if (n.def.seat && n.looping && !n.puppet && !visits.of(n.def.id)) v.root.position.y -= n.def.seat;
    v.root.rotation.y = n.yaw;
    v.update(h);
  }
}
function roam(n: Npc, dt: number, stopped: boolean) {
  if (stopped) { if (n.goal) { n.goal = null; n.looping = false; n.pauseT = 3; n.view?.locomotion({ vx: 0, vz: 0, grounded: true }); } return; }
  if (!n.goal) {
    n.pauseT -= dt;
    if (n.pauseT > 0) return;
    const a = Math.random() * 6.28, r = Math.random() * n.def.roam!;
    V.set(n.home.x + Math.sin(a) * r, 0, n.home.z + Math.cos(a) * r);
    n.goal = spot([V.x, V.z], 0.6).clone();
    n.looping = false;
    n.pauseT = 14;
    return;
  }
  n.pauseT -= dt;
  step(n, n.goal, 1.35, dt);
  if (n.pauseT <= 0 || Math.hypot(n.goal.x - n.pos.x, n.goal.z - n.pos.z) < 0.6) { n.goal = null; n.looping = false; n.pauseT = 4 + Math.random() * 10; n.view?.locomotion({ vx: 0, vz: 0, grounded: true }); }
}

/** Take over somebody for an escort or a scene. */
export function puppet(id: string) {
  const n = npcs.get(id)!;
  n.puppet = true;
  n.goal = null;
  sortT = 0;
  n.view?.stop(0.2);
  n.looping = false;
  return {
    who: n.def.id in WHO ? (n.def.id as Who) : npcName(n.def),
    pos: n.pos,
    place(p: THREE.Vector3, yaw = n.yaw) { n.pos.copy(p); n.yaw = yaw; n.ground = true; n.vel.set(0, 0, 0); },
    walk(to: THREE.Vector3, speed: number, dt: number) { step(n, to, speed, dt); },
    idle(dt: number, face = false) {
      n.view?.locomotion({ vx: 0, vz: 0, grounded: true });
      if (face) n.yaw = turn(n.yaw, Math.atan2(G.ctx.player.pos.x - n.pos.x, G.ctx.player.pos.z - n.pos.z), dt * 4);
    },
    scared(_dt: number) { n.view?.locomotion({ vx: 0, vz: 0, grounded: true, stance: 'sneak' }); },
    /** Hand them back; they go home once you're out of sight. */
    release() { if (!npcs.has(id)) return; n.puppet = false; n.home.copy(n.pos); n.homeYaw = n.yaw; n.looping = false; n.released = true; },
  };
}

/* ───────────── conversations ───────────── */
/** Services that NPCs offer depending on the story (arena, tiers…), filled by other modules. */
const sources = new Map<string, Map<string, () => Opt[]>>();
export function addTopics(npc: string, key: string, fn: () => Opt[]) {
  let m = sources.get(npc);
  if (!m) sources.set(npc, (m = new Map()));
  m.set(key, fn);
}
const topicsFor = (npc: string) => [...(sources.get(npc)?.values() ?? [])].flatMap((f) => f());

export async function talk(id: string): Promise<void> {
  const n = npcs.get(id);
  if (!n || G.busy) return;
  const { ctx } = G;
  const epoch = G.epoch;
  G.busy = true;
  n.talking = true;
  current = n;
  const p = ctx.player;
  p.yaw = Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z);
  p.vel.x = p.vel.z = 0;
  n.view?.setTalking(true);
  n.view?.play('talk', { loop: true, fade: 0.25 });
  ctx.bus.emit('npc:talk', { npc: id });
  let after: (() => void) | null = null;
  try { after = await converse(n.def); } catch (e) { console.error('[talk]', e); }
  if (epoch !== G.epoch) return;
  n.talking = false;
  current = null;
  n.looping = false;
  n.view?.setTalking(false);
  n.view?.stop(0.25);
  G.busy = false;
  after?.();
}
async function converse(def: NpcDef): Promise<(() => void) | null> {
  const t = talkFor(def.id);
  if (t) {
    const o = t.run.stage.o[t.i];
    if (o.t === 'talk') {
      await runScript(scriptOf(o.s));
      for (const k in o.take ?? {}) G.ctx.arsenal.takeItem(k, o.take![k]);
      return () => t.run.add(t.i);
    }
  }
  const back = turnInsOf(def.id)[0];
  if (back) { await runScript(back.ready); return () => finish(back.id); }
  if (!def.hi) { await runScript([[whoOf(def), pickLine(def)]]); return null; }
  let hi: Say = def.hi();
  for (let guard = 0; guard < 40; guard++) {
    const offers = offersOf(def.id);
    const live = [...runs.values()].filter((r) => r.def.giver === def.id && r.s?.st === 'active');
    const topics = [...(typeof def.topics === 'function' ? def.topics() : def.topics ?? []), ...topicsFor(def.id)].filter((o) => !o.if || o.if());
    type Row = { t: string; tag?: string; go: () => Promise<(() => void) | null | 'more'> };
    const rows: Row[] = [
      ...offers.slice(0, 4).map((q): Row => ({ t: q.title, tag: q.kind === 'main' ? 'Main quest' : 'Quest', go: async () => {
        const last = q.offer[q.offer.length - 1];
        const line: Say = Array.isArray(last) ? (last as Say) : [whoOf(def), 'So?'];
        await runScript(Array.isArray(last) ? q.offer.slice(0, -1) : q.offer);
        const i = await ask([], line, [{ t: q.yes ?? "I'm in.", tag: 'Accept' }, { t: q.no ?? 'Not right now.', tag: 'Later' }]);
        return i === 0 ? () => start(q.id) : null;
      } })),
      ...live.slice(0, 2).map((r): Row => ({ t: `Remind me: ${r.def.title}`, go: async () => { await runScript([[whoOf(def), r.def.hint ?? `${r.stage.o.find((_, i) => !r.isDone(i))?.text ?? 'Keep at it'}. That's the job.`]]); return 'more'; } })),
      ...(def.shop ? [{ t: def.shop.verb, tag: 'Shop', go: async () => () => { sfx('shop'); G.ctx.ui.shop(def.shop!.title, def.char === 'chicken' ? 'hog' : def.char, def.shop!.items()); } } as Row] : []),
      ...topics.map((o): Row => ({ t: o.t, tag: o.tag, go: async () => { o.do?.(); if (o.r) { await runScript(typeof o.r === 'function' ? o.r() : o.r); return 'more'; } return null; } })),
      { t: def.bye ?? 'See you.', tag: 'Leave', go: async () => null },
    ];
    const i = await ask([], hi, rows);
    if (i < 0) return null;
    const res = await rows[i].go();
    if (res !== 'more') return res;
    hi = [whoOf(def), pickMore(def.id)];
  }
  return null;
}
const MORE: Record<string, string[]> = {
  rickley: ["What else ya need?", "I'm listenin'.", 'Go on.'], kingger: ['Further questions? I have slides.', 'Next query.', 'Continue, test subject K.'],
  trout: ['Speak, pig.', 'What else ripples your pond?'], charig: ['Anything else? No rush. Well, some rush. I time things.', 'Ask away.'], kioff: ['Yeah? Rendering. Talk.', 'Next slide.'],
  kian: ['Ask. The tea is still hot.', 'Mm? Sit, sit.'], quincy: ['What else?', "I got time. I got nothing BUT time."], theodore: ['…Yeah?', 'Mm.'],
  herb: ['Mm? *sniff*', 'Ask on. My snout is listening.'], witch: ['BAWK. Yes?', 'Speak, mortal. Cluck.'], phil: ['What else, my friend?', 'Ask quickly. The chickpeas have ears.'],
};
const pickMore = (id: string) => { const l = MORE[id] ?? ['Anything else?', 'Mm-hm?']; return l[Math.floor(Math.random() * l.length)]; };
const whoOf = (d: NpcDef): Who => {
  if (d.id in WHO) return d.id as Who;
  // borrow the matching generic speaker; the name shown is theirs
  const c = d.char;
  return c.startsWith('kebabM') ? 'kebabM' : c.startsWith('kebabF') ? 'kebabF' : c.startsWith('villagerF') ? 'villagerF' : c.startsWith('villager') ? 'villager' : 'guard';
};
const pickLine = (d: NpcDef) => { const b = typeof d.barks === 'function' ? d.barks() : d.barks ?? ['…']; return b[Math.floor(Math.random() * b.length)]; };
export const talkingTo = () => current?.def.id ?? null;
/** Scripts said by someone outside the WHO table. */
export const asScript = (s: Script) => s;
npcInfo.name = (id) => { const n = npcs.get(id); return n ? npcName(n.def) : id in WHO ? WHO[id as Who][0] : id; };
npcInfo.pos = npcPos;
export { QUESTS, rng };
