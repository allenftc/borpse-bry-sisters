/** Shared plumbing for the quest track: the live context, save data, timers, positions, dialogue scripts and cutscenes. */
import * as THREE from 'three';
import { ANCHORS, type AnchorId } from '../core/layout';
import type { ActorView, AnimName, CharId, Ctx, DialogueChoice, DialogueLine, QuestView } from '../core/types';

/* ───────────── save data ───────────── */
export interface QuestSave { st: 'active' | 'ready' | 'done'; stage: number; have: number[]; mask: number[]; d: Record<string, number> }
export interface PlotSave { planted: boolean; g: number; wet: number; gold: boolean; trampled: boolean }
export interface BountySave { id: string; seed: number; kind: string; tier: number; mod: string; st: 'available' | 'active' | 'done'; have: number }
export interface QSave {
  v: number;
  /** Who is walking with Kenji. */
  pal?: string;
  quests: Record<string, QuestSave>;
  tracked: string;
  flags: Record<string, number>;
  shrines: string[];
  lastShrine: string;
  lore: string[];
  chests: string[];
  golden: number[];
  tuts: string[];
  book: string[];
  plots: PlotSave[];
  bounty: { period: number; list: BountySave[]; streak: number; total: number; lastPeriod: number };
  buffet: { best: number; runs: number };
  raid: { next: number; count: number; won: number; lost: number; trampled: boolean };
  rematch: Record<string, number>;
  tier: number;
  tierMax: number;
  floors: number;
  uprising: number;
  tax: number;
  /** Seconds of actual play. */
  play: number;
  yard: Record<string, number>;
}
export const freshSave = (): QSave => ({
  v: 1, quests: {}, tracked: '', flags: {}, shrines: [], lastShrine: '', lore: [], chests: [], golden: [], tuts: [], book: [],
  plots: Array.from({ length: 6 }, () => ({ planted: false, g: 0, wet: 0, gold: false, trampled: false })),
  bounty: { period: -1, list: [], streak: 0, total: 0, lastPeriod: -1 },
  buffet: { best: 0, runs: 0 }, raid: { next: 1500, count: 0, won: 0, lost: 0, trampled: false },
  rematch: {}, tier: 0, tierMax: 0, floors: 0, uprising: 1500, tax: 0, play: 0, yard: {},
});

/** The running game. Set once per boot by quests.ts. */
export const G = {
  ctx: null as unknown as Ctx,
  s: freshSave(),
  /** Bumped on every boot: timers from an older boot never fire. */
  epoch: 0,
  started: false,
  /** A conversation or cutscene is running. */
  busy: false,
  /** Something loud is happening (boss, raid, buffet…): only one at a time. */
  event: '',
  /** Cross-module hooks, filled at boot so files don't import each other in circles. */
  view: null as ((id: string) => QuestView | null) | null,
};
export const flag = (k: string) => G.s.flags[k] ?? 0;
export function setFlag(k: string, v = 1) {
  if (G.s.flags[k] === v) return;
  G.s.flags[k] = v;
  G.ctx.bus.emit('flag:set', { key: k, value: v });
}
export const questDone = (id: string) => G.s.quests[id]?.st === 'done';
export const questLive = (id: string) => { const q = G.s.quests[id]?.st; return q === 'active' || q === 'ready'; };
export const stageOf = (id: string) => (G.s.quests[id]?.st === 'active' ? G.s.quests[id].stage : -1);

/* ───────────── small helpers ───────────── */
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
/** Seeded 0..1 generator for things that must be the same on every load. */
export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const playerDist = (p: { x: number; z: number }) => d2(G.ctx.player.pos, p);
export const sfx = (n: string, pos?: THREE.Vector3, volume?: number) => G.ctx.audio.sfx(n, { pos, volume });

/** XP for a level-up at `lv`, near enough; rewards are written as shares of it. */
export const xpFor = (lv: number, share: number) => Math.round(((100 + lv * 60 + lv * lv * 9) * share) / 5) * 5;

/* ───────────── timers on game time ───────────── */
interface Timer { t: number; fn: () => void; test?: () => boolean; epoch: number }
let timers: Timer[] = [];
export function tickTimers(dt: number) {
  for (let i = timers.length - 1; i >= 0; i--) {
    const t = timers[i];
    t.t -= dt;
    if (t.t <= 0 || t.test?.()) { timers.splice(i, 1); if (t.epoch === G.epoch) t.fn(); }
  }
}
export const resetTimers = () => { timers = []; radioQ.length = 0; radioT = 0; };
export const wait = (sec: number) => new Promise<void>((fn) => timers.push({ t: sec, fn, epoch: G.epoch }));
export const until = (test: () => boolean, max = 1e9) => new Promise<void>((fn) => timers.push({ t: max, test, fn, epoch: G.epoch }));
export function later(sec: number, fn: () => void): () => void {
  const t: Timer = { t: sec, fn, epoch: G.epoch };
  timers.push(t);
  return () => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); };
}

/* ───────────── positions ───────────── */
/** An anchor, an anchor plus an offset in metres, or plain world x/z. */
export type Pos = AnchorId | [number, number] | [AnchorId, number, number];
export const xz = (p: Pos): { x: number; z: number; yaw: number } => {
  if (typeof p === 'string') return ANCHORS[p];
  if (p.length === 2) return { x: p[0], z: p[1], yaw: 0 };
  const a = ANCHORS[p[0]];
  return { x: a.x + p[1], z: a.z + p[2], yaw: a.yaw };
};
/** Standing room: nothing solid between shin and head height, and not under water. */
export function isFree(x: number, z: number, r = 0.7): boolean {
  const { world, physics } = G.ctx;
  const y = world.heightAt(x, z);
  const w = world.waterAt(x, z);
  if (w !== null && w !== undefined && w > y + 0.45) return false;
  for (const c of physics.near(x, z, r + 1)) {
    if (c.y1 < y + 0.5 || c.y0 > y + 1.7) continue;
    const dx = x - c.x, dz = z - c.z;
    if (c.kind === 'cyl') { if (Math.hypot(dx, dz) < c.r + r) return false; continue; }
    const lx = Math.abs(dx * c.cos - dz * c.sin), lz = Math.abs(dx * c.sin + dz * c.cos);
    if (lx < c.hx + r && lz < c.hz + r) return false;
  }
  return true;
}
const spotCache = new Map<string, THREE.Vector3>();
export const clearSpots = () => spotCache.clear();
/** Nearest usable ground to a wished-for position. Stable for the whole session. Copy it before changing it. */
export function spot(p: Pos, r = 0.7): THREE.Vector3 {
  const a = xz(p);
  const key = `${a.x.toFixed(1)},${a.z.toFixed(1)},${r}`;
  const hit = spotCache.get(key);
  if (hit) return hit;
  let x = a.x, z = a.z;
  if (!isFree(x, z, r)) {
    search: for (let d = 1; d <= 16; d += 1) {
      const n = Math.ceil(d * 4);
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2 + d;
        if (isFree(a.x + Math.sin(t) * d, a.z + Math.cos(t) * d, r)) { x = a.x + Math.sin(t) * d; z = a.z + Math.cos(t) * d; break search; }
      }
    }
  }
  const v = new THREE.Vector3(x, groundY(x, z), z);
  spotCache.set(key, v);
  return v;
}
/** Walkable height including porches, docks and steps. */
export const groundY = (x: number, z: number) => G.ctx.physics.floorAt(x, z, G.ctx.world.heightAt(x, z) + 1.1, 0).y;

/* ───────────── who is talking ───────────── */
export const WHO = {
  kenji: ['Kenji', 'kenji'], rickley: ['Rickley', 'rickley'], kingger: ['Kingger', 'kingger'], allen: ['Allen', 'allen'], king: ['The Kebab King', 'kebabking'],
  earwhen: ['Earwhen', 'earwhen'], charig: ['Charig', 'charig'], kioff: ['Kioff', 'kioff'], trout: ['Trout', 'trout'], guppy: ['Path Guppy', 'pathguppy'],
  kian: ['Kian', 'kian'], quincy: ['Quincy', 'quincy'], theodore: ['Theodore', 'theodore'], young: ['Allen, aged eleven', 'allen'],
  herb: ['Herb', 'hog'], eric: ['Eric', 'hog'], farsight: ['Farsight', 'hog'], marin: ['Marin', 'hog'], horse: ['emulsifiedhorsemeat', 'hog'], witch: ['evilwitchwhoisachicken', null],
  phil: ['Falafel Phil', 'falafelphil'], baba: ['Baba Ganoush', 'babaganoush'], tzatziki: ['Tzatziki', 'tzatziki'], shawarma: ['Captain Shawarma', 'shawarma'],
  mayor: ['Mayor Apple', 'mayorapple'], granny: ['Granny Smith', 'grannysmith'], pete: ['Cider Pete', 'ciderpete'],
  guard: ['Kebab Guard', 'guard'], captain: ['Guard Captain', 'guardCaptain'], grillbot: ['Grillbot', null], phone: ['The Phone', null], sign: ['', null], merchant: ['Toll Hog', 'hog'],
  kebabM: ['Citizen', 'kebabM1'], kebabF: ['Citizen', 'kebabF1'], villager: ['Villager', 'villagerM1'], villagerF: ['Villager', 'villagerF1'], wireframe: ['The Wireframe', null],
  crowd: ['Everybody', null],
} as const satisfies Record<string, readonly [string, CharId | null]>;
export type Who = keyof typeof WHO;
export const nameOf = (w: Who) => WHO[w][0];

/* ───────────── dialogue scripts ───────────── */
export type Say = readonly [Who, string];
export interface Opt { t: string; tag?: string; r?: Script | (() => Script); do?: () => void; /** hide when it returns false */ if?: () => boolean; /** ask the same question again afterwards */ back?: boolean }
export interface Ask { ask: Say; o: Opt[] }
export type Node = Say | Ask | (() => Script | void);
export type Script = readonly Node[];
const isSay = (n: Node): n is Say => Array.isArray(n);
const line = (s: Say): DialogueLine => ({ who: WHO[s[0]][0], char: WHO[s[0]][1] ?? undefined, text: s[1] });

/** Ask a question. Resolves to the picked option's index, or -1 when the box was closed. */
export async function ask(before: readonly Say[], q: Say, opts: { t: string; tag?: string }[]): Promise<number> {
  let got = -1;
  const choices: DialogueChoice[] = opts.map((o, i) => ({ text: o.t, tag: o.tag, onPick: () => { got = i; } }));
  await G.ctx.ui.dialogue([...before.map(line), { ...line(q), choices }]);
  return got;
}
/** Play a whole script: lines are batched into one box, questions branch. */
export async function runScript(s: Script): Promise<void> {
  let buf: Say[] = [];
  const flush = async () => {
    if (!buf.length) return;
    const b = buf;
    buf = [];
    await G.ctx.ui.dialogue(b.map(line));
  };
  for (const n of s) {
    if (typeof n === 'function') {
      await flush();
      const more = n();
      if (more) await runScript(more);
    } else if (isSay(n)) buf.push(n);
    else {
      for (let again = true; again;) {
        again = false;
        const opts = n.o.filter((o) => !o.if || o.if());
        const b = buf;
        buf = [];
        const i = await ask(b, n.ask, opts);
        const o = opts[i];
        if (!o) break;
        o.do?.();
        if (o.r) await runScript(typeof o.r === 'function' ? o.r() : o.r);
        again = !!o.back;
      }
    }
  }
  await flush();
}

/* ───────────── radio: subtitles over gameplay, one at a time ───────────── */
const radioQ: { who: Who; text: string; epoch: number }[] = [];
let radioT = 0;
export const lineTime = (t: string) => THREE.MathUtils.clamp(1.5 + t.length * 0.052, 2.2, 8);
export function radio(...l: Say[]) { for (const [who, text] of l) radioQ.push({ who, text, epoch: G.epoch }); }
/** Say it right now if nobody is talking; otherwise drop it. */
export function bark(who: Who | string, text: string): boolean {
  if (radioT > 0 || radioQ.length || G.busy) return false;
  const nm = who in WHO ? WHO[who as Who][0] : who;
  G.ctx.ui.subtitle(nm, text, lineTime(text));
  radioT = lineTime(text) * 0.9;
  return true;
}
export function tickRadio(dt: number) {
  if (radioT > 0) radioT -= dt;
  if (radioT <= 0 && radioQ.length && !G.busy) {
    const l = radioQ.shift()!;
    G.ctx.ui.subtitle(nameOf(l.who), l.text, lineTime(l.text));
    radioT = lineTime(l.text) + 0.15;
  }
}
export const radioBusy = () => radioT > 0 || radioQ.length > 0;

/* ───────────── locking the player ───────────── */
let locks = 0;
export function lock(on: boolean) {
  locks = Math.max(0, locks + (on ? 1 : -1));
  G.ctx.player.locked = locks > 0;
  G.ctx.player.invulnerable = locks > 0;
}
export const resetLocks = () => { locks = 0; };

/* ───────────── cutscenes ───────────── */
/** Camera points are [right, up, forward] in the frame of `at`, measured from the ground there. */
type V3 = readonly [number, number, number];
export interface Shot {
  at: Pos; yaw?: number;
  from: V3; to?: V3; look: V3; look2?: V3;
  sec?: number; say?: Say; fov?: number;
  on?: () => void;
  /** Works the camera out when the shot starts, in place of from/to/look. */
  rig?: () => Rig;
  /** Moves their mouth during the line. */
  talk?: ActorView;
}
export interface Rig { a: THREE.Vector3; b: THREE.Vector3; la: THREE.Vector3; lb: THREE.Vector3 }
let cam: { a: THREE.Vector3; b: THREE.Vector3; la: THREE.Vector3; lb: THREE.Vector3; t: number; d: number; fov: number } | null = null;
let skipOne = false, skipAll = false, curCast: ActorView[] = [];
const P = new THREE.Vector3(), L = new THREE.Vector3();
export function frame(at: Pos, v: V3, yaw?: number): THREE.Vector3 {
  const a = xz(at);
  const y = yaw ?? a.yaw, s = Math.sin(y), c = Math.cos(y);
  // right = (-cos, 0, sin) for a viewer facing +forward
  const x = a.x + s * v[2] - c * v[0], z = a.z + c * v[2] + s * v[0];
  return new THREE.Vector3(x, G.ctx.world.heightAt(a.x, a.z) + v[1], z);
}
/** A temporary actor for a scene. Pass it in `cast` so it gets animated and removed. */
export function actor(id: CharId, at: Pos, yaw = xz(at).yaw, anim?: AnimName): ActorView {
  const v = G.ctx.chars.create(id);
  const a = xz(at);
  v.root.position.set(a.x, groundY(a.x, a.z), a.z);
  v.root.rotation.y = yaw;
  if (anim) v.play(anim, { loop: true });
  G.ctx.scene.add(v.root);
  return v;
}
const HIP = new THREE.Vector3();
/** The sitting clip sits on nothing in particular: put somebody's hips on a seat `h` above the ground. Small creatures perch on it. */
export function sitOn(v: ActorView, x: number, z: number, yaw: number, h: number) {
  const r = v.root.position, y = groundY(x, z);
  let hips: THREE.Object3D | undefined;
  v.root.traverse((n) => { if (n.name === 'hips') hips ??= n; });
  v.root.rotation.y = yaw;
  r.set(x, y + h, z);
  if (!hips) return;
  v.root.updateMatrixWorld(true);
  hips.getWorldPosition(HIP).sub(r);
  r.set(x - HIP.x, y + h + 0.12 - HIP.y, z - HIP.z);
}
export const inCine = () => cam !== null;
/**
 * Letterboxed scene. Interact skips to the next shot, jump skips the lot. `cast` are temporary actors, removed at the end.
 * Everything in `on` still runs when skipped, so scenes are safe to put story effects in.
 */
export async function cine(shots: Shot[], cast: ActorView[] = []): Promise<void> {
  const { ctx } = G;
  const epoch = G.epoch;
  await until(() => !G.busy && ctx.ui.menu === 'none', 30);
  G.busy = true;
  lock(true);
  ctx.ui.cinematic(true);
  const fov0 = ctx.camera.fov;
  skipAll = false;
  curCast = cast;
  for (const s of shots) {
    if (epoch !== G.epoch) return;
    s.on?.();
    if (skipAll) continue;
    const R = s.rig?.(), a = R?.a ?? frame(s.at, s.from, s.yaw), la = R?.la ?? frame(s.at, s.look, s.yaw);
    const sec = Math.max(s.sec ?? 2.5, s.say ? lineTime(s.say[1]) : 0);
    cam = { a, b: R?.b ?? (s.to ? frame(s.at, s.to, s.yaw) : a), la, lb: R?.lb ?? (s.look2 ? frame(s.at, s.look2, s.yaw) : la), t: 0, d: sec, fov: s.fov ?? 46 };
    if (s.say) ctx.ui.subtitle(nameOf(s.say[0]), s.say[1], sec);
    skipOne = false;
    s.talk?.setTalking(true);
    await until(() => skipOne || skipAll, sec);
    s.talk?.setTalking(false);
  }
  cam = null;
  curCast = [];
  ctx.camera.fov = fov0;
  ctx.camera.updateProjectionMatrix();
  for (const v of cast) { v.root.removeFromParent(); v.dispose(); }
  ctx.ui.cinematic(false);
  lock(false);
  G.busy = false;
}
export function tickCine(dt: number) {
  for (const v of curCast) v.update(dt);
  if (!cam) return;
  cam.t += dt;
  const i = G.ctx.input;
  if (cam.t > 0.35) {
    if (i.rawPressed('jump') || i.rawPressed('pause')) skipAll = true;
    else if (i.rawPressed('interact') || i.rawPressed('light')) skipOne = true;
  }
}
/** Something other than the player or a cutscene holds the camera (the truck). */
let held: ((c: THREE.PerspectiveCamera) => void) | null = null;
export const holdCamera = (fn: typeof held) => { held = fn; };
/** Cutscene framing, after the player's own camera. */
export function lateCine() {
  const c = G.ctx.camera;
  if (!cam) { held?.(c); return; }
  {
    const f = THREE.MathUtils.smootherstep(cam.t / cam.d, 0, 1);
    P.lerpVectors(cam.a, cam.b, f);
    P.y = Math.max(P.y, G.ctx.world.heightAt(P.x, P.z) + 0.35);
    c.position.copy(P);
    c.lookAt(L.lerpVectors(cam.la, cam.lb, f));
    if (c.fov !== cam.fov) { c.fov = cam.fov; c.updateProjectionMatrix(); }
  }
}
