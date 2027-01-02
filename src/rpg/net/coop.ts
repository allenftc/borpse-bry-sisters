/**
 * Playing together. There is no referee: every enemy is run by the game that spawned it and everyone else sees a
 * puppet of it; every pig is run by its own player. Damage crosses over as events ("your grillbot lost 40", "you
 * were hit for 12") and the owner has the last word. Quests, loot and saves stay each player's own.
 */
import { realmAt } from '../core/layout';
import * as THREE from 'three';
import type { Combat } from '../combat/combat';
import { mainType, TYPE_INFO } from '../combat/damage';
import type { ArsenalX } from '../combat/arsenal';
import type { Kenji } from '../combat/player';
import { makeShot } from '../combat/weapons';
import type { AnimName, CharId, Combatant, CoopApi, Ctx, DamageMap, DamageType, Enemy, EnemyKind, HitInfo, NetHooks, ProjectileSpec } from '../core/types';
import { BOSSES } from '../enemies/bosses';
import { finishBoss, MUSIC, REGION_MOOD, TITLES } from '../enemies/bosses/common';
import type { Enemies } from '../enemies/enemies';
import { AFFIX, type Affix, type Foe } from '../enemies/foe';
import type { HazardSpec } from '../enemies/hazards';
import { KINDS } from '../enemies/kinds';
import * as P from '../enemies/props';
import { rooms } from '../regions/b/endless';
import { Pal, playSent, Puppet, STANCES } from './bodies';
import { advertise, bestWay, cleanName, connect, normCode, type Link, type Way } from './link';
import { arr, has, Inbox, num, obj, Outbox, r1, r2, str } from './wire';

export const LOOKS: CharId[] = ['kenji', 'kingger', 'rickley', 'allen', 'charig'];
export const LINES = ['Oink!', 'Over here!', 'Help!', 'Wait for me!', 'Nice one!', 'Back to the farm?'];
const MOVES: (AnimName | null)[] = ['wave', 'wave', null, 'wave', 'cheer', null];
const MAX_PALS = 3, TICK = 1 / 15, SEE = 110, BUDGET = 3700, TYPES = Object.keys(TYPE_INFO) as DamageType[], KINDS_OF: HitInfo['kind'][] = ['melee', 'ranged', 'ability', 'status', 'hazard'];
const ZONES = ['fire', 'chili', 'cream', 'garlic', 'spore', 'glitch', 'acid'], SHAPES = ['circle', 'cone', 'line'] as const, WEATHER = ['clear', 'rain', 'fog'] as const;
const ME = 'borpse-rpg-me';
const SHOTS: Record<string, () => THREE.Object3D> = { ember: P.shotEmber, chili: P.shotChili, chili2: P.shotChili, skewer: P.shotSkewer, pixel: P.shotPixel, seed: P.shotApple, bubble: P.shotCream, straw: P.shotFeather, spore: P.shotSpore };

interface Other { pal: Pal; fresh: boolean; main: Inbox; show: Inbox; desc: Map<number, unknown[]>; foes: Map<number, Puppet>; heard: number; offs: (() => void)[] }
interface Owed { sh: number; hp: number; stagger: number; kb: number; dx: number; dz: number; type: number; kind: number; tags: string }

export class Coop implements CoopApi {
  readonly name = 'coop';
  active = false;
  busy = false;
  code = '';
  way: Way | null = null;
  me: { name: string; look: CharId } = { name: '', look: 'kenji' };
  hooks: NetHooks | null = null;
  /** Bumped when the list of players or the state of the connection changes. */
  version = 0;
  trouble = '';
  private ctx!: Ctx;
  private link: Link | null = null;
  private others = new Map<string, Other>();
  private list: Pal[] = [];
  private main = new Outbox(1, 160);
  private show = new Outbox(0.45, 90);
  private sendT = 0; private wallT = 0; private seq = 0; private descAt = 0; private t = 0; private joined = 0; private retry = 0;
  private owed = new Map<Puppet, Owed>();
  private loco: number[] = [0, 0, 0, 1, 0];
  private watched = new WeakSet<object>();
  private told = new WeakSet<Foe>();
  /** Shared clock: whoever last changed the time of day on purpose leads. */
  private clock = { ep: 0, by: '', hour: 0 };
  private muted = false;
  get pals() { return this.list; }
  private get E() { return this.ctx.enemies as Enemies; }
  private get kenji() { return this.ctx.player as unknown as Kenji; }

  init(ctx: Ctx) {
    this.ctx = ctx;
    try { const s = obj(JSON.parse(localStorage.getItem(ME) ?? '{}')); if (s.name) this.me.name = cleanName(s.name); if (LOOKS.includes(s.look as CharId)) this.me.look = s.look as CharId; } catch { /* first time */ }
    this.E.lowerPeer = (p) => !!p && !!this.link && p < this.link.me;
    ctx.bus.on('enemy:killed', ({ enemy, hit }) => { if (this.active && !enemy.echo) this.main.push(this.t, 'k', enemy.id, r2(hit.dir.x), r2(hit.dir.z), r1(hit.knockback)); });
    ctx.bus.on('player:death', () => { if (this.active && this.near(ctx.player.pos.x, ctx.player.pos.z, 90)) ctx.ui.toast('Hang in there', 'A friend can come and help you up', 'heart'); });
    document.addEventListener('visibilitychange', () => { if (this.active) this.send(document.hidden); });
    addEventListener('pagehide', () => { if (this.active) this.link?.close(); });
  }
  remember() { try { localStorage.setItem(ME, JSON.stringify(this.me)); } catch { /* storage blocked */ } this.version++; }

  /* ── coming and going ── */
  async join(raw: string, host = false): Promise<void> {
    const code = normCode(raw);
    if (code.length !== 4) throw new Error('A farm code is four letters.');
    if (this.busy) return;
    this.leave();
    this.busy = true; this.version++;
    try {
      this.way ??= await bestWay();
      if (!this.way) throw new Error('There is nothing to connect through here.');
      this.attach(await connect(this.way, code));
      this.code = code;
      this.active = true;
      this.hooks = this.makeHooks();
      this.joined = this.t; this.retry = 0; this.trouble = '';
      this.clock = { ep: host ? 1 : 0, by: this.link!.me, hour: this.ctx.gfx.hour };
      this.main.clear(); this.show.clear();
      this.watchMe();
      for (const f of this.E.list) this.watch(f);
      if (this.way === 'room') advertise({ code, name: cleanName(this.me.name) });
      this.send(false);
    } finally { this.busy = false; this.version++; }
  }
  private attach(l: Link) {
    this.link = l;
    l.onState = (p, s) => { try { this.hear(p, s); } catch (e) { console.warn('[coop] bad packet', e); } };
    l.onLeave = (p) => this.drop(p, true);
    l.onEnd = (why) => this.lost(why);
  }
  private lost(why: string) {
    if (!this.active) return;
    for (const p of [...this.others.keys()]) this.drop(p, false);
    const { code, way } = this, n = ++this.retry;
    if (way !== 'server' || n > 5) { this.leave(why); return; }
    this.link = null; this.trouble = 'Reconnecting…'; this.version++;
    setTimeout(() => {
      if (!this.active || this.link || this.code !== code) return;
      connect(way, code).then((l) => {
        if (!this.active || this.code !== code) { l.close(); return; }
        this.attach(l); this.retry = 0; this.trouble = ''; this.clock.by = l.me; this.version++;
      }, () => this.lost(why));
    }, n * 1200);
  }
  leave(why?: string) {
    if (!this.active) return;
    for (const p of [...this.others.keys()]) this.drop(p, false);
    const l = this.link;
    this.link = null; this.active = false; this.hooks = null; this.code = ''; this.trouble = ''; this.owed.clear();
    if (l) { l.onEnd = () => undefined; l.close(); }
    if (this.way === 'room') advertise(null);
    this.ctx.paused = this.ctx.ui.menu !== 'none';
    this.version++;
    if (why) this.ctx.ui.toast('You are on your own again', why, 'hand');
  }
  private drop(peer: string, say: boolean) {
    const o = this.others.get(peer);
    if (!o) return;
    this.others.delete(peer);
    this.list = [...this.others.values()].map((x) => x.pal);
    for (const f of o.foes.values()) { f.leave(); this.owed.delete(f); }
    for (const f of o.offs) f();
    this.ctx.combat.unregister(o.pal);
    o.pal.dispose();
    if (this.clock.by === peer && this.link) this.clock.by = this.link.me;
    this.version++;
    if (say) this.ctx.ui.toast(`${o.pal.name} went home`, undefined, 'hand');
  }
  near(x: number, z: number, r: number) { let n = 0; for (const p of this.list) if (p.alive && !p.away && Math.hypot(p.pos.x - x, p.pos.z - z) < r) n++; return n; }

  /* ── what we tell the others ── */
  private audience(p: THREE.Vector3) { for (const o of this.list) if (!o.away && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < SEE) return true; return false; }
  private makeHooks(): NetHooks {
    const v3 = (p: THREE.Vector3) => [r1(p.x), r1(p.y), r1(p.z)];
    const puppet = (t: Combatant) => t as Puppet;
    return {
      shot: (p) => {
        if (p.source.echo || p.source.relay || !this.audience(p.from)) return;
        const key = (p.mesh?.userData.pool as string | undefined) ?? '';
        this.show.push(this.t, 'p', ...v3(p.from), r1(p.vel.x), r1(p.vel.y), r1(p.vel.z), p.gravity ?? 0, r1(p.life ?? 5), r2(p.radius ?? 0.18), TYPES.indexOf(mainType(p.hit.damage)), key, p.source.isPlayer ? 0 : p.source.id, p.blast ?? 0, r2(p.homing ?? 0), r2(p.trail ?? 0), p.bounces ?? 0);
      },
      telegraph: (s, sec, color) => { if (!this.muted && this.audience(s.pos)) this.show.push(this.t, 't', SHAPES.indexOf(s.kind), ...v3(s.pos), r1(s.radius), r2(s.yaw ?? 0), r2(s.arc ?? 0), r1(s.length ?? 0), r2(sec), color); },
      boom: (p, r, type) => { if (this.audience(p)) this.show.push(this.t, 'b', ...v3(p), r1(r), TYPES.indexOf(type)); },
      zone: (z) => { if (this.audience(z.pos)) this.show.push(this.t, 'z', ZONES.indexOf(z.kind), ...v3(z.pos), r1(z.r), r1(z.life)); },
      hurt: (t, sh, hp, hit) => {
        const f = puppet(t), o = this.owed.get(f), type = TYPES.indexOf(mainType(hit.damage));
        f.note(hp, this.t);
        const tags = (hit.tags ?? []).filter((x) => x === 'launch' || x === 'knockdown').join(' ');
        if (!o) this.owed.set(f, { sh, hp, stagger: hit.stagger, kb: hit.knockback, dx: hit.dir.x, dz: hit.dir.z, type, kind: KINDS_OF.indexOf(hit.kind), tags });
        else { o.sh += sh; o.hp += hp; o.stagger += hit.stagger; if (hit.knockback > o.kb) { o.kb = hit.knockback; o.dx = hit.dir.x; o.dz = hit.dir.z; } if (tags) o.tags = tags; if (hit.kind !== 'status') o.kind = KINDS_OF.indexOf(hit.kind); }
      },
      status: (t, type, dps, n) => this.main.push(this.t, 's', puppet(t).peer, puppet(t).far, TYPES.indexOf(type), r1(dps), n),
      stun: (t, sec) => this.main.push(this.t, 'u', puppet(t).peer, puppet(t).far, 0, r2(sec)),
      stick: (t, sec) => this.main.push(this.t, 'u', puppet(t).peer, puppet(t).far, 2, r2(sec)),
      open: (t, sec) => this.main.push(this.t, 'u', puppet(t).peer, puppet(t).far, 1, r2(sec)),
      // friends share the credit when they are around for it
      credit: (t, hit, mine) => mine || (!!hit.source?.relay && this.ctx.player.pos.distanceTo(t.pos) < 75),
    };
  }
  /** Copy the animations a body plays to everyone. */
  private tap(v: { play: (n: AnimName, o?: { loop?: boolean; speed?: number; fade?: number; layer?: 'full' | 'upper'; hold?: boolean }) => number; stop: (f?: number) => void }, who: () => number, on: () => boolean) {
    if (this.watched.has(v)) return;
    this.watched.add(v);
    const play = v.play.bind(v), stop = v.stop.bind(v);
    let last = '', lastT = -1;
    v.play = (n, o) => {
      if (on()) {
        const e = [n, r2(o?.speed ?? 1), o?.loop ? 1 : 0, o?.layer === 'upper' ? 1 : 0, o?.hold ? 1 : 0], sig = e.join();
        // the same pose asked for again within a blink (length probes, loops restated every frame) goes once
        if (sig !== last || this.t - lastT > 0.25) this.show.push(this.t, 'a', who(), ...e);
        last = sig; lastT = this.t;
      }
      return play(n, o);
    };
    v.stop = (f) => { if (on() && last) { last = ''; this.show.push(this.t, 'a', who(), ''); } stop(f); };
  }
  watch(e: Enemy) { if (e.echo) return; this.tap(e.view, () => e.id, () => this.active && e.alive && this.audience(e.pos)); }
  private watchMe() {
    const v = this.ctx.player.view;
    if (this.watched.has(v)) return;
    const loco = v.locomotion.bind(v);
    v.locomotion = (s) => { this.loco = [r1(s.vx), r1(s.vz), r1(s.vy ?? 0), s.grounded ? 1 : 0, Math.max(0, STANCES.indexOf(s.stance ?? 'normal'))]; loco(s); };
    this.tap(v, () => 0, () => this.active);
  }
  private send(hidden: boolean) {
    const { ctx } = this, p = this.kenji, l = this.link;
    if (!l) return;
    for (const [f, o] of this.owed) if (f.alive) this.main.push(this.t, 'd', f.peer, f.far, r1(o.sh), r1(o.hp), r1(o.stagger), r1(o.kb), r2(o.dx), r2(o.dz), o.type, o.kind, o.tags);
    this.owed.clear();
    const s: Record<string, unknown> = {
      v: 1, q: ++this.seq, n: cleanName(this.me.name), c: this.me.look, a: hidden ? 1 : 0,
      p: [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.yaw), ...this.loco, p.sneaking ? 1 : 0, p.alive ? 1 : 0, this.safe() ? 1 : 0],
      h: [Math.round(p.hp), Math.round(p.maxHp), Math.round(p.shield), Math.round(p.maxShield), p.level],
      w: [(ctx.arsenal as ArsenalX).meleeModel(), ctx.arsenal.equipped.ranged, p.weaponMode === 'ranged' || p.aiming ? 1 : 0],
      k: [this.clock.ep, r2(ctx.gfx.hour), WEATHER.indexOf(ctx.gfx.weather), this.clock.by === l.me ? 1 : 0], f: [], d: [], e: [], x: [],
    };
    if (!hidden) {
      let room = BUDGET - JSON.stringify(s).length;
      const e = this.main.take(this.t, Math.min(room, 1900));
      s.e = e; room -= JSON.stringify(e).length;
      const near = (f: Foe) => { let d = 1e9; for (const o of this.list) if (!o.away) d = Math.min(d, Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z)); return d; };
      const mine: [Foe, number][] = [];
      for (const f of this.E.list) if (!f.echo && f.alive && !f.passive) { const d = near(f); if (d < SEE) mine.push([f, d]); }
      mine.sort((a, b) => a[1] - b[1]);
      const rows: unknown[][] = [], cards: unknown[][] = [];
      const card = (f: Foe) => [f.id, f.kind, f.level, f.elite ? 1 : 0, f.affix ?? '', f.seed, f.tag, Math.round(f.maxHp), Math.round(f.maxShield), r2(f.scale)];
      for (const [f] of mine.slice(0, 30)) {
        const row = [f.id, r1(f.pos.x), r1(f.pos.y), r1(f.pos.z), r2(f.yaw), Math.ceil(f.hp), Math.round(f.shield), (f.alerted ? 1 : 0) | (f.invulnerable ? 2 : 0) | (f.armored ? 4 : 0) | (f.exposed > 1 ? 8 : 0)], n = JSON.stringify(row).length + 1;
        if (room - n < 260) break;
        room -= n; rows.push(row);
      }
      // what each one is: new ones first, then round and round for people who just walked up
      const shown = mine.slice(0, rows.length).map((m) => m[0]), fresh = shown.filter((f) => !this.told.has(f)).slice(0, 5);
      for (const f of fresh) this.told.add(f);
      for (let i = 0; i < 3 && shown.length; i++) fresh.push(shown[this.descAt++ % shown.length]);
      for (const f of new Set(fresh)) { const c = card(f), n = JSON.stringify(c).length + 1; if (room - n < 60) break; room -= n; cards.push(c); }
      s.f = rows; s.d = cards;
      s.x = this.show.take(this.t, room - 40);
    }
    l.send(s);
  }
  /** In a menu or a conversation: the world goes on, but leaves you alone. */
  private safe() { const m = this.ctx.ui.menu; return (m !== 'none' && m !== 'death') || this.kenji.locked; }

  /* ── what they tell us ── */
  private hear(peer: string, raw: unknown) {
    const s = obj(raw);
    if (!this.active || s.v !== 1 || !Array.isArray(s.p)) return;
    let o = this.others.get(peer);
    if (!o) {
      if (this.others.size >= MAX_PALS) return;
      const pal = new Pal(this.ctx, peer);
      o = { pal, fresh: true, main: new Inbox(), show: new Inbox(), desc: new Map(), foes: new Map(), heard: this.t, offs: [] };
      pal.look(LOOKS.includes(s.c as CharId) ? (s.c as CharId) : 'kenji');
      pal.relay = (hit) => this.passOn(pal, hit);
      this.others.set(peer, o);
      this.list = [...this.others.values()].map((x) => x.pal);
      this.ctx.combat.register(pal);
      o.offs.push(this.ctx.interact.add({ id: 'pal:' + peer, pos: pal.pos, radius: 2.6, hold: 1.6, prompt: () => (pal.alive || pal.away ? null : `Help ${pal.name} up`), onUse: () => { this.main.push(this.t, 'r', peer); this.ctx.audio.sfx('heal'); } }));
    }
    const { pal } = o, name = cleanName(s.n), look = LOOKS.includes(s.c as CharId) ? (s.c as CharId) : 'kenji';
    o.heard = this.t;
    if (pal.name !== name || pal.char !== look || pal.away !== (s.a === 1)) this.version++;
    pal.name = name; pal.look(look);
    pal.away = s.a === 1;
    const p = arr(s.p, 12);
    pal.read(p, arr(s.h, 5), arr(s.w, 3), this.t);
    pal.invulnerable = pal.away || p[11] === 1;
    if (o.fresh) this.ctx.ui.toast(`${name} is here`, 'Enemies get tougher with company', 'hand');
    this.time(peer, arr(s.k, 4));
    for (const d of arr(s.d, 40)) { const c = arr(d, 10); o.desc.set(num(c[0], 0, 1e12), c); }
    if (o.desc.size > 200) o.desc.clear();
    for (const f of arr(s.f, 40)) this.foe(peer, o, arr(f, 8));
    if (pal.away) for (const f of o.foes.values()) f.leave();
    for (const e of o.main.read(s.e, o.fresh)) this.event(peer, o, e);
    for (const e of o.show.read(s.x, o.fresh)) this.sight(o, e);
    o.fresh = false;
  }
  private time(peer: string, k: unknown[]) {
    const ep = num(k[0], 0, 1e9), g = this.ctx.gfx, c = this.clock, me = this.link!.me;
    if (k[3] === 1 && (ep > c.ep || (ep === c.ep && peer < c.by && peer !== c.by))) { c.ep = ep; c.by = peer; }
    if (c.by !== peer || c.by === me) return;
    const h = num(k[1], 0, 24, g.hour), d = Math.abs(h - g.hour), w = WEATHER[num(k[2], 0, 2)];
    if (Math.min(d, 24 - d) > 0.12) g.setHour(h);
    c.hour = g.hour;
    if (w && g.weather !== w) g.setWeather(w);
  }
  private foe(peer: string, o: Other, row: unknown[]) {
    const id = num(row[0], 1, 1e12);
    let f = o.foes.get(id);
    if (!f) {
      const c = o.desc.get(id);
      if (!c || o.foes.size > 40) return;
      const kind = str(c[1], 24) as EnemyKind, def = KINDS[kind] ?? BOSSES[kind];
      if (!def) return;
      const E = this.E, seed = num(c[5], 0, Math.max(0, (def.seeds ?? 1) - 1)), view = def.view(this.ctx, seed), at = new THREE.Vector3(num(row[1]), num(row[2]), num(row[3]));
      const affix = has(AFFIX, str(c[4])) ? (c[4] as Affix) : undefined;
      f = new Puppet(E, kind, def, at, view, seed, { level: num(c[2], 1, 200, 1), elite: c[3] === 1 && !!affix, affix });
      f.maxHp = num(c[7], 1, 1e9, f.maxHp); f.maxShield = num(c[8], 0, 1e9); f.hp = f.maxHp;
      const sc = num(c[9], 0.3, 4, f.scale);
      view.root.scale.multiplyScalar(sc / f.scale); f.scale = sc;
      f.radius = view.radius * sc; f.height = view.height * sc;
      const tag = str(c[6], 60);
      // quest and camp enemies count for everybody; the rest belongs to events only their owner is running
      f.tag = /^(camp|road|q):/.test(tag) ? tag : 'net:' + tag;
      f.peer = peer; f.far = id;
      const me = f;
      f.onReact = (r, sec) => { if (r === 'open' || r === 'stagger') this.main.push(this.t, 'u', me.peer, me.far, 1, r2(sec)); };
      view.setOpacity(0);
      this.ctx.scene.add(view.root);
      E.list.push(f); this.ctx.combat.register(f);
      o.foes.set(id, f);
      if (f.isBoss) this.bossCame(f);
    }
    f.read(row, this.t);
  }
  private bossCame(f: Puppet) {
    const c = this.ctx, own = this.E.boss;
    // two games started the same boss at once: keep the one from the lower id
    if (own && own.kind === f.kind && own.alive && this.link && f.peer < this.link.me) finishBoss(c, false);
    if (c.player.pos.distanceTo(f.pos) > 70) return;
    const t = TITLES[f.kind] ?? [f.name, ''];
    f.alerted = true;
    c.ui.banner(t[0], t[1], 'boss');
    c.audio.music(MUSIC[f.kind] ?? 'boss');
  }
  private bossGone(f: Puppet) { const c = this.ctx; if (f.isBoss && !this.E.boss && !this.E.list.some((q) => q !== f && q.isBoss && q.alive)) c.audio.music(REGION_MOOD[c.world.region] ?? 'farm'); }

  /** Something here hit a friend: tell them. They decide whether they dodged. */
  private passOn(pal: Pal, hit: HitInfo) {
    const dmg: Record<string, number> = {};
    let total = 0;
    for (const k in hit.damage) { const v = r1(hit.damage[k as DamageType]!); dmg[k] = v; total += v; }
    if (pal.away || hit.source?.echo) return { total: 0, crit: 0, killed: false, blocked: false, procs: [] };
    this.main.push(this.t, 'h', pal.peer, hit.source?.id ?? 0, dmg, r1(hit.stagger), r1(hit.knockback), r2(hit.dir.x), r2(hit.dir.z), KINDS_OF.indexOf(hit.kind), r2(hit.statusChance), (hit.tags ?? []).join(' ').slice(0, 40), hit.source?.level ?? 1);
    return { total, crit: 0, killed: false, blocked: false, procs: [] };
  }
  private mine(id: unknown): Foe | undefined { return this.E.list.find((f) => f.id === id && !f.echo); }
  private event(peer: string, o: Other, e: unknown[]) {
    const c = this.ctx, X = c.combat as Combat, me = this.link!.me, k = e[1];
    if (k === 'd' && e[2] === me) {
      const f = this.mine(e[3]);
      if (!f?.alive) return;
      const type = TYPES[num(e[10], 0, TYPES.length - 1)] ?? 'blunt', dx = num(e[8], -1, 1), dz = num(e[9], -1, 1), sh = num(e[4], 0, 1e8), hp = num(e[5], 0, 1e8);
      const tags = str(e[12]).split(' ').filter(Boolean);
      X.landed(f, sh, hp, { damage: { [type]: sh + hp } as DamageMap, critChance: 0, critMult: 1, statusChance: 0, stagger: num(e[6], 0, 1e4), knockback: num(e[7], 0, 60), dir: new THREE.Vector3(dx, 0, dz), point: f.at(0, f.height * 0.6), source: o.pal, kind: KINDS_OF[num(e[11], 0, 4)], tags });
    } else if (k === 's' && e[2] === me) {
      const f = this.mine(e[3]), type = TYPES[num(e[4], 0, TYPES.length - 1)];
      if (f?.alive && type) X.applyStatus(f, type, num(e[5], 0, 1e7), o.pal, Math.round(num(e[6], 1, 20, 1)));
    } else if (k === 'u' && e[2] === me) {
      const f = this.mine(e[3]), s = num(e[5], 0, 6);
      if (!f?.alive) return;
      if (e[4] === 1) { if (!f.isBoss) X.open(f, s); } else if (e[4] === 2) X.stick(f, s); else X.stun(f, s);
    } else if (k === 'h' && e[2] === me) {
      if (this.safe() || !c.player.alive) return;
      const src = o.foes.get(num(e[3], 0, 1e12)) ?? null, damage: DamageMap = {};
      for (const [t, v] of Object.entries(obj(e[4]))) if (TYPES.includes(t as DamageType)) damage[t as DamageType] = num(v, 0, 1e6);
      const p = c.player, dir = new THREE.Vector3(num(e[7], -1, 1), 0, num(e[8], -1, 1));
      if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
      X.deal(p, { damage, critChance: 0.04, critMult: 1.5, statusChance: num(e[10], 0, 1), stagger: num(e[5], 0, 500), knockback: num(e[6], 0, 60), dir, point: new THREE.Vector3(p.pos.x - dir.x * 0.4, p.pos.y + 0.9, p.pos.z - dir.z * 0.4), source: src, kind: KINDS_OF[num(e[9], 0, 4)], tags: str(e[11]).split(' ').filter(Boolean) });
    } else if (k === 'k') {
      const f = o.foes.get(num(e[2], 0, 1e12));
      if (!f?.alive) return;
      o.foes.delete(f.far); this.owed.delete(f);
      const dir = new THREE.Vector3(num(e[3], -1, 1), 0, num(e[4], -1, 1));
      f.fall(dir.x, dir.z, num(e[5], 0, 30));
      const byPlayer = c.player.pos.distanceTo(f.pos) < 75;
      c.bus.emit('enemy:killed', { enemy: f, byPlayer, hit: { damage: {}, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, dir, point: f.pos.clone(), source: null, kind: c.player.weaponMode === 'ranged' ? 'ranged' : 'melee' } });
      if (f.isBoss) { if (byPlayer) { c.ui.banner((TITLES[f.kind] ?? [f.name])[0], 'Beaten together', 'victory'); c.audio.sfx('bossDown', { pos: f.pos }); } this.bossGone(f); }
    } else if (k === 'r' && e[2] === me) {
      const p = this.kenji;
      if (p.alive) return;
      const { x, z } = p.pos, yaw = p.yaw;
      p.restore();
      p.hp = p.maxHp * 0.45; p.shield = 0;
      // quests may want to send the fallen elsewhere; being picked up means staying put
      setTimeout(() => { if (p.alive && Math.hypot(p.pos.x - x, p.pos.z - z) > 4) p.teleport(x, z, yaw); }, 250);
      c.ui.toast(`${o.pal.name} helped you up`, undefined, 'heart');
    } else if (k === 'w') rooms.now?.hear(Math.round(num(e[2], -500, 500)), Math.round(num(e[3], -500, 500)), Math.round(num(e[4], 0, 1e6)));
    else if (k === 'm') {
      const i = num(e[2], 0, LINES.length - 1), q = o.pal.pos;
      c.vfx.text(new THREE.Vector3(q.x, q.y + o.pal.height + 0.5, q.z), LINES[i], '#ffe9b8');
      c.ui.subtitle(o.pal.name, LINES[i], 2.6);
      if (MOVES[i] && o.pal.alive) o.pal.view.play(MOVES[i]!, { layer: 'upper' });
    } else if (k === 'g') this.mark(new THREE.Vector3(num(e[2]), num(e[3]), num(e[4])), o.pal.name);
    void peer;
  }
  /** Things that are only for looking at. */
  private sight(o: Other, e: unknown[]) {
    const c = this.ctx, X = c.combat as Combat, k = e[1];
    if (k === 'a') { const id = num(e[2], 0, 1e12), v = id ? o.foes.get(id) : o.pal; if (v?.alive) playSent(v.view, e.slice(3)); return; }
    const at = (i: number) => new THREE.Vector3(num(e[i]), num(e[i + 1]), num(e[i + 2]));
    if (k === 't') {
      this.muted = true;
      try { X.telegraph({ kind: SHAPES[num(e[2], 0, 2)], pos: at(3), radius: num(e[6], 0.1, 60, 1), yaw: num(e[7], -1e3, 1e3), arc: num(e[8], 0, 6.3) || undefined, length: num(e[9], 0, 90) || undefined }, num(e[10], 0.05, 12, 1), num(e[11], 0, 0xffffff, 0xff5a2a)); } finally { this.muted = false; }
    } else if (k === 'p') {
      const type = TYPES[num(e[11], 0, TYPES.length - 1)] ?? 'blunt', key = str(e[12], 40), id = num(e[13], 0, 1e12), source: Combatant | undefined = id ? o.foes.get(id) : o.pal;
      if (!source) return;
      const spec: ProjectileSpec = { from: at(2), vel: at(5), gravity: num(e[8], 0, 60), life: num(e[9], 0.05, 12, 3), radius: num(e[10], 0.02, 3, 0.2), source, hit: { damage: { [type]: 1 }, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, kind: 'ranged' }, blast: num(e[14], 0, 20) || undefined, homing: num(e[15], 0, 20) || undefined, trail: num(e[16], 0, 1) || undefined, bounces: num(e[17], 0, 9), ghost: true, mesh: this.shotMesh(X, key) };
      X.projectile(spec);
      if (!id) c.audio.sfx('throw', { pos: spec.from, volume: 0.4 });
    } else if (k === 'b') c.vfx.explosion(at(2), num(e[5], 0.2, 30, 1), TYPE_INFO[TYPES[num(e[6], 0, TYPES.length - 1)] ?? 'blast'].color);
    else if (k === 'z') { const kind = ZONES[num(e[2], 0, ZONES.length - 1)] as HazardSpec['kind']; this.E.hazards.add({ kind, pos: at(3), r: num(e[6], 0.2, 20, 1), life: num(e[7], 0.3, 40, 2), src: o.pal, hit: null }, true); }
  }
  private shotMesh(X: Combat, key: string): THREE.Object3D | undefined {
    const known = key ? X.projectiles.known(key) : null;
    if (known) return known;
    if (/^shot_\w+$/.test(key)) try { return X.projectiles.mesh(key, () => makeShot(this.ctx.gfx, key.slice(5))); } catch { return undefined; }
    const m = key.startsWith('foe:') ? key.slice(4) : '';
    return has(SHOTS, m) ? X.projectiles.mesh(key, SHOTS[m]) : undefined;
  }

  /* ── hello ── */
  private mark(p: THREE.Vector3, who: string) {
    const c = this.ctx, b = c.vfx.beam(p, 0xffc94f);
    c.vfx.ring(p, 2.5, 0xffc94f, 0.8);
    c.audio.sfx('ui_tick', { pos: p });
    this.pings = this.pings.filter((x) => { if (x.who === who) x.b.remove(); return x.who !== who; });
    this.pings.push({ p, who, t: this.t + 7, b });
  }
  pings: { p: THREE.Vector3; who: string; t: number; b: { remove(): void } }[] = [];
  ping() {
    const c = this.ctx;
    if (!this.active || !c.player.alive) return;
    const d = c.camera.getWorldDirection(new THREE.Vector3()), o = c.camera.position.clone().addScaledVector(d, 3.5), t = Math.min(c.physics.raycast(o, d, 120), 120);
    o.addScaledVector(d, t);
    o.y = Math.max(c.physics.floorAt(o.x, o.z, o.y + 0.6).y, c.world.heightAt(o.x, o.z));
    this.main.push(this.t, 'g', r1(o.x), r1(o.y), r1(o.z));
    this.mark(o, cleanName(this.me.name));
  }
  say(i: number) {
    if (!this.active || !LINES[i]) return;
    const c = this.ctx, p = c.player;
    this.main.push(this.t, 'm', i);
    c.vfx.text(new THREE.Vector3(p.pos.x, p.pos.y + 2, p.pos.z), LINES[i], '#ffe9b8');
  }
  /** Why not, or null after going there. */
  visit(peer: string): string | null {
    const pal = this.others.get(peer)?.pal, c = this.ctx;
    if (!pal || pal.away) return 'They are not around right now.';
    if (!c.player.alive) return 'Get up first.';
    if (this.E.boss) return 'Not in the middle of a boss fight.';
    if (pal.pos.x > 2000 || realmAt(pal.pos.x, pal.pos.z) !== realmAt(c.player.pos.x, c.player.pos.z)) return 'There is no way in from here. Use the door like everyone else.';
    c.player.teleport(pal.pos.x - Math.sin(pal.yaw) * 1.6, pal.pos.z - Math.cos(pal.yaw) * 1.6, pal.yaw);
    return null;
  }

  update(raw: number) {
    this.t += raw;
    if (!this.active) return;
    const c = this.ctx, g = c.gfx, k = this.clock;
    if (this.pings.length) this.pings = this.pings.filter((x) => { if (x.t < this.t) x.b.remove(); return x.t >= this.t; });
    for (const [peer, o] of this.others) {
      o.pal.update(raw);
      if (!o.pal.away && this.t - o.heard > 9) { this.drop(peer, true); continue; }
      for (const [id, f] of o.foes) if (this.t - f.seenAt > 1.6) { f.leave(); o.foes.delete(id); this.owed.delete(f); this.bossGone(f); }
    }
    // a bed, a shrine or a quest moved the sun: everyone follows whoever did it
    const d = Math.abs(g.hour - k.hour);
    if (Math.min(d, 24 - d) > 0.1 && this.link) { k.ep++; k.by = this.link.me; }
    k.hour = g.hour;
    // the Backrooms move behind everybody's back: agree on which walls are where
    if ((this.wallT -= raw) <= 0) {
      this.wallT = 0.6;
      const p = c.player.pos;
      if (rooms.now && realmAt(p.x, p.z) === 'backrooms' && this.others.size) for (const q of rooms.now.share()) this.main.push(this.t, 'w', q[0], q[1], q[2]);
    }
    if (this.safe() && c.player.alive) this.kenji.shielded(0.25);
    if (c.ui.menu === 'none' && c.input.pressed('ping')) this.ping();
    if ((this.sendT += raw) >= TICK) { this.sendT = Math.min(this.sendT - TICK, TICK); this.send(false); }
  }
  get since() { return this.t - this.joined; }
}
export const createCoop = (): CoopApi => new Coop();
