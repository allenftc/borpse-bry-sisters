import * as THREE from 'three';
import { ANIM_IMPACT } from '../chars/animInfo';
import { CreatureView } from '../chars/creatures/view';
import type { CombatX } from '../combat/combat';
import { BOSS_HP, enemyArmor, enemyDamage, enemyHealth } from '../combat/damage';
import type { ActorView, AnimName, Combatant, Ctx, DamageMap, DamageType, Enemy, EnemyKind, Faction, HealthClass, HitInfo, HitResult, ProjectileSpec, StatusInstance } from '../core/types';
import type { Hazards } from './hazards';

/** An attack or behaviour that runs over several frames. `yield` = wait for the next tick; `f.dt` is this tick's time. */
export type Script = Generator<void, void, void>;
export type Hit = Omit<HitInfo, 'dir' | 'point' | 'source'>;
export interface Move {
  id: string;
  /** Usable distance to the target (surface to surface). */
  min: number; max: number;
  cd: number;
  /** Ranged moves use the ranged attack tokens. 'free' ones need no token. */
  token: 'melee' | 'ranged' | 'free';
  weight?: number;
  los?: boolean;
  when?(f: Foe): boolean;
  run(f: Foe): Script;
}
export interface KindDef {
  name: string; faction: Faction; hc: HealthClass;
  hp: number; armor: number; shield?: number; dmg: number; poise: number; mass: number;
  walk: number; run: number;
  view(ctx: Ctx, seed: number): ActorView;
  seeds?: number;
  scale?: number;
  /** Distance they like to fight at; ranged kinds back off inside `kite`. */
  range: number; kite?: number;
  sight: number; /** full cone in radians */ cone: number; hearing: number;
  /** Hover height for fliers. */
  fly?: number;
  /** Guards get suspicious before they attack. */
  guard?: boolean;
  water?: boolean;
  stance?: 'combat' | 'combat2H' | 'aim';
  moves: Move[];
  /** Spotted-you noise. */
  cry?: string;
  onDie?(f: Foe): void;
  onTick?(f: Foe, dt: number): void;
  /** Bosses drive themselves. */
  brain?(f: Foe): Script;
  onBreak?(f: Foe): void;
  preHit?(f: Foe, hit: HitInfo): HitInfo | null;
  /** Fades out instead of leaving a body behind. */
  ghost?: boolean;
}
export type Affix = 'crispy' | 'frozen' | 'shock' | 'juicy' | 'double' | 'marinade';
export const AFFIX: Record<Affix, { name: string; color: number; text: string }> = {
  crispy: { name: 'Extra Crispy', color: 0xff6a1e, text: 'leaves a trail of fire' },
  frozen: { name: 'Frozen Dinner', color: 0x8fd6ff, text: 'chills what it touches' },
  shock: { name: 'Electrified', color: 0xffe65a, text: 'arcs lightning' },
  juicy: { name: 'Juicy', color: 0xff7a8a, text: 'regenerates' },
  double: { name: 'Double Portion', color: 0xd59bff, text: 'splits in two' },
  marinade: { name: 'Marinated', color: 0xc07a2a, text: 'wrapped in a sauce shield' },
};
export interface Host {
  ctx: Ctx; cx: CombatX; hazards: Hazards; list: Foe[]; worldTier: number;
  spawn(kind: EnemyKind, pos: THREE.Vector3, o?: { level?: number; elite?: boolean; tag?: string; alerted?: boolean; leash?: number }): Foe;
  takeToken(f: Foe, kind: 'melee' | 'ranged'): boolean;
  dropToken(f: Foe): void;
  release(f: Foe): void;
}
export const TAU = Math.PI * 2;
export const clamp = THREE.MathUtils.clamp;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
export const angDiff = (a: number, b: number) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
let nextId = 1000;
const PROBE = [0, 0.6, -0.6, 1.15, -1.15, 1.8, -1.8];

export class Foe implements Enemy {
  id = nextId++;
  name: string; faction: Faction; level: number;
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = 0;
  radius: number; height: number;
  hp: number; maxHp: number; shield = 0; maxShield = 0; armor: number;
  healthClass: HealthClass;
  alive = true; invulnerable = false; statuses: StatusInstance[] = [];
  view: ActorView;
  isPlayer = false; isBoss: boolean;
  state = 'idle'; alerted = false; elite = false; tag = ''; home = new THREE.Vector3();
  /** Run by another player's game (see net/bodies.ts). */
  echo?: true;
  def: KindDef; ctx: Ctx; affix: Affix | null = null;
  /** Damage of a x1 attack. */
  power: number;
  target: Combatant | null = null;
  dt = 0; seed: number; scale = 1;
  /** Interrupt-proof while a big attack runs. */
  armored = false;
  /** Extra damage taken multiplier (broken guards, exhausted bosses). */
  exposed = 1;
  passive = false;
  leash = 38;
  patrol: THREE.Vector3[] | null = null; patrolSpeed = 0; private pi = 0; private pauseT = 0;
  script: Script | null = null; moveId = '';
  cds: Record<string, number> = {};
  /** Seconds between attacks. */
  rest = 0;
  /** Wanted horizontal velocity. */
  want = new THREE.Vector3();
  accel = 9;
  grounded = true;
  /** Height above ground for fliers and hovering bosses. */
  hover = 0;
  noGravity = false; ghostWalk = false;
  poise = 0;
  react: '' | 'stagger' | 'down' | 'rise' | 'open' = ''; reactT = 0;
  /** 0..1: how sure a guard is about you. */
  notice = 0;
  lastSeen = new THREE.Vector3(); seenT = 99; private senseT = Math.random() * 0.2; sees = false;
  private searchT = 0; private orbit = Math.random() < 0.5 ? 1 : -1; private orbitT = 0; private steer = 0; private steerT = 0; private idleT = rand(1, 5); private wander: THREE.Vector3 | null = null;
  private stuckT = 0; private lag = 0; private affT = 0;
  deadT = 0; fade = 0;
  token: '' | 'melee' | 'ranged' = '';
  /** Free-form memory for boss scripts. */
  mem: Record<string, number> = {};
  arena: { x: number; z: number; r: number } | null = null;
  cleanups: (() => void)[] = [];
  /** Side scripts that keep running whatever the main one does (rain, shockwaves, adds). */
  tasks: Script[] = [];
  /** Run once when this enemy leaves the world. */
  finals: (() => void)[] = [];
  bg(s: Script) { this.tasks.push(s); }
  stepT = 0;

  constructor(public host: Host, public kind: EnemyKind, def: KindDef, pos: THREE.Vector3, view: ActorView, seed: number, o: { level: number; elite?: boolean; affix?: Affix | null }) {
    this.def = def; this.ctx = host.ctx; this.view = view; this.seed = seed;
    this.name = def.name; this.faction = def.faction; this.healthClass = def.hc; this.level = Math.max(1, Math.round(o.level));
    this.isBoss = !!def.brain;
    const t = host.worldTier;
    this.power = enemyDamage(def.dmg, this.level) * (1 + 0.15 * t);
    this.maxHp = enemyHealth(def.hp, this.level) * (1 + 0.3 * t) * (BOSS_HP[kind] ?? 1);
    this.maxShield = def.shield ? enemyHealth(def.shield, this.level) : 0;
    this.armor = enemyArmor(def.armor, this.level);
    this.scale = def.scale ?? 1;
    if (o.elite && !this.isBoss) {
      this.elite = true;
      this.affix = o.affix ?? pick(Object.keys(AFFIX) as Affix[]);
      this.name = `${AFFIX[this.affix].name} ${def.name}`;
      this.maxHp *= 2.6; this.power *= 1.2; this.scale *= 1.16;
      if (this.affix === 'marinade') this.maxShield += this.maxHp * 0.5;
    }
    this.hp = this.maxHp; this.shield = this.maxShield;
    view.root.scale.setScalar(this.scale * (view.root.userData.base ?? (view.root.userData.base = view.root.scale.x)));
    this.radius = view.radius * this.scale; this.height = view.height * this.scale;
    this.pos.copy(pos); this.home.copy(pos); this.lastSeen.copy(pos);
    this.yaw = rand(0, TAU); this.hover = def.fly ?? 0;
    this.sync(0);
  }
  /* ── small helpers for scripts ── */
  get cx() { return this.host.cx; }
  fwd(o = new THREE.Vector3()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  at(fwd = 0, up = 0, side = 0, o = new THREE.Vector3()) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return o.set(this.pos.x + s * fwd + c * side, this.pos.y + up, this.pos.z + c * fwd - s * side); }
  /** Surface distance to the target. */
  dist(t = this.target) { return t ? Math.max(0, Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - t.radius - this.radius) : 99; }
  yawTo(p: THREE.Vector3) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  turn(yaw: number, rate: number) { const d = angDiff(this.yaw, yaw), m = rate * this.dt; this.yaw += clamp(d, -m, m); }
  face(rate = 7) { if (this.target) this.turn(this.yawTo(this.target.pos), rate); }
  halt() { this.want.set(0, 0, 0); }
  go(yaw: number, speed: number) { this.want.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed); }
  /** Play an attack so that it lands after `windup` seconds. Returns how long the clip goes on after that. */
  swing(name: AnimName, windup: number, o: { layer?: 'full' | 'upper' } = {}): number {
    const k = this.view instanceof CreatureView ? 0.42 : ANIM_IMPACT[name] ?? 0.45;
    const d = this.view.play(name, { ...o, fade: 0.1 });
    if (!isFinite(d)) return 0.5;
    const total = windup / k;
    this.view.play(name, { ...o, speed: d / total, fade: 0.1 });
    return total - windup;
  }
  hit(mult: number, type: DamageType, o: { stagger?: number; kb?: number; status?: number; tags?: string[]; mix?: DamageMap; kind?: HitInfo['kind'] } = {}): Hit {
    const d = this.power * mult, damage: DamageMap = {};
    if (o.mix) for (const k in o.mix) damage[k as DamageType] = d * o.mix[k as DamageType]!;
    else damage[type] = d;
    let status = o.status ?? 0.12;
    if (this.affix === 'frozen') { damage.cold = (damage.cold ?? 0) + d * 0.3; status += 0.25; }
    if (this.affix === 'crispy') damage.heat = (damage.heat ?? 0) + d * 0.2;
    if (this.affix === 'shock') damage.shock = (damage.shock ?? 0) + d * 0.25;
    return { damage, critChance: 0.04, critMult: 1.5, statusChance: status, stagger: o.stagger ?? 14, knockback: o.kb ?? 3, kind: o.kind ?? 'melee', tags: o.tags };
  }
  /** Hit everyone hostile in front. Returns how many were actually hurt. */
  slash(r: number, arc: number, h: Hit, o: { fwd?: number; ring?: [number, number]; once?: Set<number> } = {}): number {
    const c = this.at(o.fwd ?? 0, this.height * 0.4, 0, _a);
    let n = 0;
    for (const t of this.cx.query(this, c, r, this.fwd(_b), arc)) {
      if (o.once?.has(t.id)) continue;
      if (o.ring) { const d = Math.hypot(t.pos.x - c.x, t.pos.z - c.z); if (d + t.radius < o.ring[0] || d - t.radius > o.ring[1] || t.pos.y - this.pos.y > 1.1) continue; }
      if (this.strike(t, h)) { n++; o.once?.add(t.id); }
    }
    return n;
  }
  strike(t: Combatant, h: Hit, dir?: THREE.Vector3): boolean {
    const d = dir ? dir.clone() : new THREE.Vector3(t.pos.x - this.pos.x, 0, t.pos.z - this.pos.z);
    if (d.lengthSq() < 1e-5) d.set(0, 0, 1);
    const res = this.cx.deal(t, { ...h, dir: d.normalize(), point: new THREE.Vector3(t.pos.x - d.x * t.radius, t.pos.y + t.height * 0.6, t.pos.z - d.z * t.radius), source: this });
    return res.total > 0;
  }
  /** Where the target will be in `s` seconds. */
  lead(s: number, o = new THREE.Vector3()) { const t = this.target; if (!t) return this.at(6, 0, 0, o); return o.set(t.pos.x + clamp(t.vel.x, -8, 8) * s, t.pos.y, t.pos.z + clamp(t.vel.z, -8, 8) * s); }
  /** Straight (or homing) shot from `from` to a point. */
  shoot(from: THREE.Vector3, to: THREE.Vector3, speed: number, h: Hit, o: Partial<ProjectileSpec> & { spread?: number } = {}) {
    const v = new THREE.Vector3().subVectors(to, from);
    if (v.lengthSq() < 0.01) v.copy(this.fwd());
    v.normalize();
    if (o.spread) { const a = Math.atan2(v.x, v.z) + o.spread, l = Math.hypot(v.x, v.z); v.x = Math.sin(a) * l; v.z = Math.cos(a) * l; }
    this.cx.projectile({ life: 3.5, radius: 0.22, ...o, from: from.clone(), vel: v.multiplyScalar(speed), source: this, hit: { ...h, kind: 'ranged' } });
  }
  /** Ballistic lob that lands on `to` after `t` seconds. */
  lob(from: THREE.Vector3, to: THREE.Vector3, t: number, h: Hit, o: Partial<ProjectileSpec> = {}) {
    const g = 16, v = new THREE.Vector3((to.x - from.x) / t, (to.y - from.y) / t + 0.5 * g * t, (to.z - from.z) / t);
    this.cx.projectile({ life: t + 1.5, radius: 0.3, ...o, from: from.clone(), vel: v, gravity: g, source: this, hit: { ...h, kind: 'ranged' } });
  }
  tele(shape: { kind: 'circle' | 'cone' | 'line'; pos: THREE.Vector3; radius: number; yaw?: number; arc?: number; length?: number }, s: number, color?: number) {
    const off = this.cx.telegraph({ ...shape, pos: shape.pos.clone() }, s / Math.max(0.35, this.cx.timeScaleOf(this) || 1), color);
    this.cleanups.push(off);
    return off;
  }
  say(text: string, s?: number) { this.ctx.ui.subtitle(this.name, text, s); this.ctx.audio.voice(this.kind.replace('boss_', ''), text); }
  shout(text: string, color = '#ffb070') { this.ctx.vfx.text(_a.set(this.pos.x, this.pos.y + this.height + 0.3, this.pos.z), text, color); }
  sfx(n: string, o: { volume?: number; pitch?: number } = {}) { this.ctx.audio.sfx(n, { pos: this.pos, ...o }); }

  /* ── life cycle ── */
  start(s: Script, id: string) { this.stopScript(); this.script = s; this.moveId = id; }
  stopScript() {
    const s = this.script;
    this.script = null; this.moveId = ''; this.armored = false; this.noGravity = false; this.ghostWalk = false; this.hover = this.def.fly ?? 0;
    for (const c of this.cleanups) c();
    this.cleanups.length = 0;
    // a script can trigger its own end (self-inflicted damage); it cannot be closed while it runs
    if (s) try { s.return(); } catch { /* finishes on its own */ }
    this.host.dropToken(this);
  }
  despawn() { this.stopScript(); this.host.release(this); }
  /** Called by the system when the body is removed. */
  retire() { for (const t of this.tasks) t.return(); this.tasks.length = 0; for (const x of this.finals) x(); this.finals.length = 0; }
  preHit(h: HitInfo): HitInfo | null {
    const r = this.def.preHit ? this.def.preHit(this, h) : h;
    if (!r || this.exposed === 1) return r;
    const damage: DamageMap = {};
    for (const k in r.damage) damage[k as DamageType] = r.damage[k as DamageType]! * this.exposed;
    return { ...r, damage };
  }
  onHit(h: HitInfo, res: HitResult) {
    if (h.source && h.source !== this && !this.passive && !this.cx.isConfused(h.source)) this.alert(h.source, true);
    if (res.killed || h.kind === 'status') return;
    const kb = (h.knockback / 1) * (1 - Math.min(0.96, this.def.mass));
    if (kb > 0.2 && !this.armored) { this.vel.x += h.dir.x * kb; this.vel.z += h.dir.z * kb; }
    this.poise += h.stagger;
    const max = this.def.poise * (this.elite ? 1.5 : 1);
    const launch = h.tags?.includes('launch'), down = h.tags?.includes('knockdown');
    if (this.isBoss) {
      if (this.poise >= max && !this.armored && this.react === '') { this.poise = 0; this.def.onBreak?.(this); this.reactTo('stagger', 1.5); this.shout('STAGGERED', '#ffe08a'); }
      else if (!this.script) this.view.play('hitA', { layer: 'upper' });
      return;
    }
    if (this.armored && this.poise < max * 2.2) return;
    if ((launch || down || this.poise >= max * 2) && this.def.mass < 0.85) {
      this.poise = 0; if (launch) this.vel.y = Math.max(this.vel.y, 7 * (1 - this.def.mass)); this.reactTo('down', 1.3);
    } else if (this.poise >= max) { this.poise = 0; this.reactTo('stagger', 0.55); }
    else if (!this.script && this.react === '') this.view.play(Math.random() < 0.5 ? 'hitA' : 'hitB', { layer: 'upper', speed: 1.3 });
  }
  reactTo(r: 'stagger' | 'down' | 'open', s: number) {
    this.stopScript();
    this.react = r; this.reactT = s; this.halt();
    this.view.play(r === 'down' ? 'knockdown' : r === 'open' ? 'hitB' : 'hitB', { speed: r === 'open' ? 0.5 : 1 });
    this.rest = Math.max(this.rest, 0.4);
  }
  onDeath(h: HitInfo) {
    this.stopScript();
    for (const t of this.tasks) t.return();
    this.tasks.length = 0;
    this.state = 'dead'; this.react = ''; this.halt(); this.deadT = 0;
    this.vel.x += h.dir.x * h.knockback * 0.6 * (1 - this.def.mass * 0.7); this.vel.z += h.dir.z * h.knockback * 0.6 * (1 - this.def.mass * 0.7);
    if (this.isBoss) this.view.play('deathA', { hold: true, speed: 0.8 }); else { this.vel.y += 2 * (1 - this.def.mass); this.view.play(Math.random() < 0.5 ? 'deathA' : 'deathB', { hold: true }); }
    this.view.setTalking(false); this.view.lookAt(null);
    this.def.onDie?.(this);
    if (this.affix) this.affixDeath();
  }
  private affixDeath() {
    const { ctx } = this;
    if (this.affix === 'double') {
      for (const s of [-1, 1]) { const c = this.host.spawn(this.kind, this.at(0, 0.1, s * 1.1), { level: this.level, tag: this.tag, alerted: true }); c.maxHp *= 0.45; c.hp = c.maxHp; c.view.root.scale.multiplyScalar(0.72); c.radius *= 0.72; c.height *= 0.72; c.name = `Half Portion ${c.def.name}`; c.vel.set(this.fwd().z * s * 4, 4, -this.fwd().x * s * 4); }
      ctx.vfx.burst(this.at(0, 1), { count: 24, color: 0xd59bff, speed: 5, size: 0.14, life: 0.6 });
    } else if (this.affix === 'frozen') this.cx.explode(this, this.at(0, 0.4), 3.6, this.hit(0.9, 'cold', { status: 1, kind: 'hazard' }));
    else if (this.affix === 'crispy') this.host.hazards.add({ kind: 'fire', pos: this.pos, r: 2.4, life: 5, src: this, hit: this.hit(0.25, 'heat', { stagger: 0, kb: 0, status: 0.3, kind: 'hazard' }) });
  }

  /* ── perception ── */
  alert(by: Combatant | null, share: boolean) {
    if (by) { this.lastSeen.copy(by.pos); this.seenT = 0; }
    if (this.alerted || this.passive || !this.alive) return;
    this.alerted = true; this.notice = 1; this.state = 'combat'; this.wander = null;
    this.target = by ?? this.ctx.player;
    this.rest = rand(0.3, 1.1);
    this.shout('!', '#ff5a3a');
    this.sfx(this.def.cry ?? 'alert', { pitch: rand(0.9, 1.15) });
    if (!this.script && this.react === '') this.view.play('taunt', { speed: 1.5 });
    this.ctx.bus.emit('enemy:alert', { enemy: this });
    if (share) for (const o of this.host.list) if (o !== this && o.alive && !o.alerted && !o.passive && o.faction === this.faction && (o.tag === this.tag || o.def.guard) && o.pos.distanceToSquared(this.pos) < 20 * 20) { o.notice = 1; o.lastSeen.copy(this.lastSeen); setTimeout(() => { if (o.alive) o.alert(by, false); }, rand(150, 600)); }
  }
  private sense(me: Ctx['player']) {
    this.sees = false;
    let p: Combatant & { sneaking?: boolean } = me;
    if (this.ctx.coop?.active) {
      let bd = me.alive ? me.pos.distanceToSquared(this.pos) : 1e12;
      for (const o of this.cx.combatants) if (o.relay && o.alive && !o.invulnerable) { const d = o.pos.distanceToSquared(this.pos); if (d < bd) { bd = d; p = o; } }
    }
    if (!p.alive || this.passive) return;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    const inv = (p as unknown as { invisible?: boolean }).invisible;
    if (inv && d > 3) return;
    const sp = Math.hypot(p.vel.x, p.vel.z);
    let range = this.def.sight * (p.sneaking ? 0.55 : 1) * (this.ctx.gfx.isNight() ? 0.75 : 1) * (this.alerted ? 1.5 : 1);
    range = Math.min(range, 60);
    const ear = this.def.hearing * (p.sneaking ? 0.2 : sp > 6 ? 1.25 : sp > 1 ? 0.8 : 0.3);
    const infront = Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) < this.def.cone / 2;
    const heard = d < ear;
    if (d < range && (infront || this.alerted || heard)) {
      _a.set(this.pos.x, this.pos.y + this.height * 0.85, this.pos.z); _b.set(p.pos.x, p.pos.y + p.height * 0.7, p.pos.z);
      if (this.ctx.physics.los(_a, _b)) this.sees = true;
    }
    if (this.sees) {
      this.lastSeen.copy(p.pos); this.seenT = 0;
      const near = 1 - clamp(d / range, 0, 1);
      this.notice += 0.18 * (this.def.guard ? 0.45 + near * 2.6 : 1.6 + near * 4) * (p.sneaking ? 0.6 : 1);
    } else if (heard && !this.alerted) { this.notice += 0.08; this.lastSeen.copy(p.pos); }
    else if (!this.alerted) this.notice = Math.max(0, this.notice - 0.05);
    if (!this.alerted && this.notice >= 1) this.alert(p, true);
  }
  private retarget() {
    const p = this.ctx.player;
    if (this.cx.isConfused(this)) {
      let b: Combatant | null = null, bd = 18;
      for (const o of this.cx.combatants) if (o !== this && o.alive && !o.isPlayer) { const d = o.pos.distanceTo(this.pos); if (d < bd) { bd = d; b = o; } }
      if (b) { this.target = b; return; }
    }
    const was = this.target, pull = (c: Combatant) => c.pos.distanceTo(this.pos) * (c === was ? 0.75 : 1);
    let best: Combatant | null = p.alive && !(this.ctx.coop?.active && p.invulnerable && this.ctx.ui.menu !== 'none') ? p : null, bd = best ? (this.ctx.coop?.active ? pull(p) : p.pos.distanceTo(this.pos) * 0.75) : 1e9;
    for (const o of this.cx.combatants) if (!o.isPlayer && o.alive && o.faction === 'pig' && !o.invulnerable) { const d = pull(o); if (d < bd && d < (o.relay ? 70 : 22)) { bd = d; best = o; } }
    this.target = best;
  }

  /* ── main tick ── */
  update(dt: number) {
    const c = this.ctx, far = this.pos.distanceToSquared(c.camera.position);
    if (far > 80 * 80 && !this.isBoss && this.alive) { this.lag += dt; if (this.lag < 0.16) return; dt = Math.min(0.25, this.lag); this.lag = 0; }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt * 2); this.view.setOpacity(this.fade); }
    if (!this.alive) { this.dying(dt); return; }
    const ts = this.cx.timeScaleOf(this);
    this.dt = dt * ts;
    for (const k in this.cds) this.cds[k] -= this.dt;
    this.rest -= this.dt; this.seenT += dt; this.orbitT -= dt;
    this.poise = Math.max(0, this.poise - 20 * dt);
    if (this.affix) this.tickAffix(dt);
    this.def.onTick?.(this, this.dt);
    if ((this.senseT -= dt) <= 0) { this.senseT = 0.18; if (!this.isBoss) this.sense(c.player); if (this.alerted) this.retarget(); }
    if (this.tasks.length) { const d0 = this.dt; this.dt = dt; for (let i = this.tasks.length - 1; i >= 0; i--) { const g = this.tasks[i]; if (g.next().done) { const k = this.tasks.indexOf(g); if (k >= 0) this.tasks.splice(k, 1); } if (!this.alive) return; } this.dt = d0; }
    if (this.cx.isOpen(this) && !this.isBoss && this.react !== 'open') this.reactTo('open', 2);
    if (this.react !== '') {
      this.reactT -= dt; this.halt();
      if (this.reactT <= 0 || (this.react === 'open' && !this.cx.isOpen(this))) {
        if (this.react === 'down') { this.react = 'rise'; this.reactT = this.view.play('getUp', { speed: 1.2 }); }
        else { this.react = ''; this.view.stop(0.2); }
      }
    } else if (ts > 0) {
      if (this.script) {
        const r = this.script.next();
        if (r.done && this.script) { this.stopScript(); }
      } else if (this.def.brain) this.start(this.def.brain(this), 'brain');
      else this.think();
    } else this.halt();
    this.motion(dt, ts);
    this.sync(dt * (this.cx.isFrozen(this) ? 0 : Math.max(ts, this.react ? 1 : 0.25)));
  }
  protected dying(dt: number) {
    this.deadT += dt; this.halt();
    this.motion(dt, 1);
    if (this.isBoss) { if (this.deadT > 8) this.view.setOpacity(clamp(9 - this.deadT, 0, 1)); this.sync(dt); if (this.deadT > 9) this.host.release(this); return; }
    const end = this.def.ghost ? 1.1 : 2.6;
    if (this.deadT > end - 0.8) this.view.setOpacity(clamp((end - this.deadT) / 0.8, 0, 1));
    this.sync(dt);
    if (this.deadT > end) this.host.release(this);
  }
  private tickAffix(dt: number) {
    if ((this.affT -= dt) > 0) return;
    this.affT = 0.5;
    const col = AFFIX[this.affix!].color;
    this.ctx.vfx.burst(this.at(0, this.height * rand(0.2, 0.9), rand(-0.4, 0.4)), { count: 2, color: col, speed: 0.7, size: 0.1, life: 0.7, gravity: -1.5 });
    if (!this.statuses.length) this.view.tint(col, 0.28);
    if (this.affix === 'crispy' && this.vel.lengthSq() > 2 && this.alerted) this.host.hazards.add({ kind: 'fire', pos: this.pos, r: 0.8, life: 3, src: this, hit: this.hit(0.16, 'heat', { stagger: 0, kb: 0, status: 0.25, kind: 'hazard' }) });
    else if (this.affix === 'juicy' && this.hp < this.maxHp) this.cx.heal(this, this.maxHp * 0.009);
    else if (this.affix === 'shock' && this.alerted && Math.random() < 0.22) { const t = this.target; if (t && this.dist() < 4.5) { this.ctx.vfx.bolt(this.at(0, this.height * 0.7), new THREE.Vector3(t.pos.x, t.pos.y + 0.9, t.pos.z), 0xffe65a); this.strike(t, this.hit(0.3, 'shock', { stagger: 2, kb: 0, kind: 'hazard' })); } }
  }
  private think() {
    const t = this.target;
    if (this.passive) { this.state = 'passive'; this.stroll(); return; }
    if (this.alerted) {
      if (!t || !t.alive) { this.calm(); return; }
      const fromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
      if (fromHome > this.leash + (this.patrol ? 40 : 0) && this.dist() > 5) { this.calm(); return; }
      if (this.seenT > (this.def.guard ? 3 : 5) && !this.sees && t.isPlayer) { this.search(); return; }
      this.fight(t);
      return;
    }
    if (this.state === 'return') { if (this.moveTo(this.home, this.def.run * 0.8, 1.5)) this.state = 'idle'; if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.15 * this.dt); return; }
    if (this.def.guard && this.notice > 0.3) {
      if (this.state !== 'suspicious') { this.state = 'suspicious'; this.shout('?', '#ffe08a'); this.sfx('suspicious'); this.searchT = 2.2; }
      this.turn(this.yawTo(this.lastSeen), 4); this.halt();
      if ((this.searchT -= this.dt) < 0) { if (this.notice > 0.45) this.moveTo(this.lastSeen, this.def.walk, 2); else this.searchT = 0.5; }
      return;
    }
    this.state = this.patrol ? 'patrol' : 'idle';
    if (this.patrol) this.walkRoute(); else this.stroll();
  }
  calm() { this.alerted = false; this.target = null; this.notice = 0.2; this.state = this.patrol ? 'patrol' : 'return'; this.host.dropToken(this); this.halt(); }
  private search() {
    if (this.state !== 'search') { this.state = 'search'; this.searchT = this.def.guard ? 9 : 5; this.shout('?', '#ffe08a'); }
    this.searchT -= this.dt;
    if (this.moveTo(this.lastSeen, this.def.run * 0.7, 1.6)) { this.halt(); this.yaw += Math.sin(this.ctx.time * 1.4 + this.seed) * this.dt * 1.8; if (Math.random() < this.dt * 0.5) this.lastSeen.set(this.pos.x + rand(-7, 7), this.pos.y, this.pos.z + rand(-7, 7)); }
    if (this.searchT <= 0) this.calm();
  }
  private walkRoute() {
    const r = this.patrol!;
    if (this.pauseT > 0) { this.pauseT -= this.dt; this.halt(); this.yaw += Math.sin(this.ctx.time * 0.9 + this.seed) * this.dt * 0.6; return; }
    if (this.moveTo(r[this.pi % r.length], this.patrolSpeed || this.def.walk, 0.9)) { this.pi++; if (Math.random() < 0.3) this.pauseT = rand(1, 3.5); }
  }
  private stroll() {
    if (this.wander) { if (this.moveTo(this.wander, this.def.walk, 0.8) || (this.idleT -= this.dt) < -7) { this.wander = null; this.idleT = rand(2, 7); } return; }
    this.halt();
    if ((this.idleT -= this.dt) > 0) return;
    this.idleT = 0;
    const a = rand(0, TAU), d = rand(1.5, 6);
    this.wander = new THREE.Vector3(this.home.x + Math.sin(a) * d, this.home.y, this.home.z + Math.cos(a) * d);
  }
  private fight(t: Combatant) {
    this.state = 'combat';
    const d = this.dist(t), df = this.def;
    if (this.rest <= 0) {
      let sum = 0;
      const can = (m: Move) => (this.cds[m.id] ?? 0) <= 0 && d >= m.min && d <= m.max && (!m.los || this.sees || !t.isPlayer) && (!m.when || m.when(this));
      for (const m of df.moves) if (can(m)) sum += m.weight ?? 1;
      if (sum > 0) {
        let r = Math.random() * sum;
        for (const m of df.moves) if (can(m) && (r -= m.weight ?? 1) <= 0) {
          if (m.token !== 'free' && !this.host.takeToken(this, m.token)) break;
          this.cds[m.id] = m.cd * rand(0.85, 1.2); this.rest = rand(0.5, 1.2);
          this.start(m.run(this), m.id);
          this.script!.next();
          return;
        }
      }
    }
    this.face(6);
    // spacing: close in, hold the ring, or back away
    const want = df.range, toT = this.yawTo(t.pos);
    if (this.orbitT <= 0) { this.orbitT = rand(1.5, 3.5); if (Math.random() < 0.4) this.orbit *= -1; }
    if (df.kite !== undefined && d < df.kite) { this.go(this.probe(toT + Math.PI, 3), df.run * 0.75); return; }
    if (d > want + 2.2) { this.go(this.probe(toT + this.orbit * (d > want + 8 ? 0.2 : 0.5), 3), df.run); return; }
    if (d < want - 0.6) { this.go(toT + Math.PI + this.orbit * 0.6, df.walk * 0.9); return; }
    this.go(this.probe(toT + this.orbit * 1.45, 2), df.walk * 0.85);
  }
  /** First clear heading near the wanted one. */
  probe(yaw: number, len: number): number {
    if (this.def.fly) return yaw;
    if (this.steerT > 0) { this.steerT -= this.dt; return yaw + this.steer; }
    this.steerT = 0.22;
    const ph = this.ctx.physics, o = _a.set(this.pos.x, this.pos.y + Math.min(1, this.height * 0.5), this.pos.z);
    const s = this.orbit;
    for (const k of PROBE) {
      const y = yaw + k * s;
      _d.set(Math.sin(y), 0.05, Math.cos(y));
      if (ph.raycast(o, _d, len + this.radius) < len + this.radius - 0.05) continue;
      const nx = this.pos.x + _d.x * 2, nz = this.pos.z + _d.z * 2, w = this.def.water ? null : this.ctx.world.waterAt(nx, nz);
      if (w !== null && w !== undefined && w - this.ctx.world.heightAt(nx, nz) > 0.9) continue;
      this.steer = k * s;
      return y;
    }
    this.steer = Math.PI;
    return yaw + Math.PI;
  }
  /** Walk to a point with avoidance. True when there. */
  moveTo(p: THREE.Vector3, speed: number, near = 1): boolean {
    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (d < near) { this.halt(); this.stuckT = 0; return true; }
    const y = this.probe(this.yawTo(p), Math.min(2.2, d));
    this.turn(y, 6); this.go(y, speed);
    if (Math.hypot(this.vel.x, this.vel.z) < speed * 0.2) { if ((this.stuckT += this.dt) > 2.5) { this.stuckT = 0; this.orbit *= -1; return true; } } else this.stuckT = 0;
    return false;
  }
  private motion(dt: number, ts: number) {
    const v = this.vel, w = this.want;
    // feet in silicone: swing all you like, you are staying here
    if (this.alive && !this.noGravity && !this.ghostWalk && this.cx.isStuck(this)) {
      const x = this.pos.x, z = this.pos.z;
      v.set(0, -9, 0);
      this.grounded = this.ctx.physics.move(this.pos, v, Math.min(this.radius, 1.1), this.height, dt, true).grounded;
      this.pos.x = x; this.pos.z = z; v.x = v.z = 0;
      return;
    }
    // keep out of each other's pockets
    if (this.alive && !this.ghostWalk) for (const o of this.host.list) {
      if (o === this || !o.alive) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, r = this.radius + o.radius + 0.25, q = dx * dx + dz * dz;
      if (q < r * r && q > 1e-5) { const l = Math.sqrt(q), k = ((r - l) / l) * 5 * (o.def.mass > this.def.mass ? 1 : 0.4); v.x += dx * k * dt * 8; v.z += dz * k * dt * 8; }
    }
    const a = 1 - Math.exp(-(this.grounded || this.def.fly ? this.accel : 1.2) * dt);
    v.x += (w.x * ts - v.x) * a; v.z += (w.z * ts - v.z) * a;
    if (this.noGravity) { this.pos.addScaledVector(v, dt); return; }
    if (this.def.fly && this.alive) {
      const g = this.ctx.physics.floorAt(this.pos.x, this.pos.z, this.pos.y + 1).y, goal = g + this.hover + Math.sin(this.ctx.time * 1.7 + this.seed) * 0.18;
      v.y += (clamp((goal - this.pos.y) * 4, -7, 7) - v.y) * Math.min(1, dt * 6);
      const y = this.pos.y;
      this.pos.y += 0.01;
      this.ctx.physics.move(this.pos, v, this.radius * 0.8, this.height, dt, false);
      if (this.pos.y < g + 0.05) this.pos.y = Math.max(y, g + 0.05);
      return;
    }
    v.y -= 24 * dt;
    if (this.ghostWalk) { this.pos.x += v.x * dt; this.pos.z += v.z * dt; this.pos.y += v.y * dt; const g = this.ctx.physics.floorAt(this.pos.x, this.pos.z, this.pos.y + 0.5).y; if (this.pos.y <= g) { this.pos.y = g; v.y = 0; } }
    else this.grounded = this.ctx.physics.move(this.pos, v, Math.min(this.radius, 1.1), this.height, dt, this.grounded && v.y <= 0).grounded;
    // nobody walks along the lake bed out of reach: deep water floats them, chest out
    const wl = this.ctx.world.waterAt(this.pos.x, this.pos.z);
    if (wl !== null && wl !== undefined) { const surf = wl - this.height * 0.6; if (this.pos.y < surf && wl - this.ctx.world.heightAt(this.pos.x, this.pos.z) > this.height * 0.6) { this.pos.y = Math.min(surf, this.pos.y + 4 * dt); if (v.y < 0) v.y = 0; this.grounded = true; } }
    if (this.arena) { const A = this.arena, dx = this.pos.x - A.x, dz = this.pos.z - A.z, l = Math.hypot(dx, dz), m = A.r - this.radius; if (l > m) { this.pos.x = A.x + (dx / l) * m; this.pos.z = A.z + (dz / l) * m; } }
  }
  protected sync(dt: number) {
    const r = this.view.root;
    r.position.copy(this.pos); r.rotation.y = this.yaw;
    if (this.alive) {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), v = this.vel;
      this.view.locomotion({ vx: -(v.x * c - v.z * s), vz: v.x * s + v.z * c, grounded: this.grounded || !!this.def.fly, stance: this.alerted ? this.def.stance ?? 'combat' : 'normal', vy: v.y });
      const t = this.target ?? (this.sees ? this.ctx.player : null);
      this.view.lookAt(t ? _a.set(t.pos.x, t.pos.y + t.height * 0.8, t.pos.z) : null);
    }
    this.view.update(dt);
  }
}

/* ── script building blocks ── */
export function* wait(f: Foe, s: number, each?: (u: number) => void): Script { let t = 0; while (t < s) { each?.(t / s); yield; t += f.dt; } }
export interface MeleeOpt { anim: AnimName; wind: number; r: number; arc?: number; mult?: number; type?: DamageType; mix?: DamageMap; stagger?: number; kb?: number; lunge?: number; recover?: number; status?: number; tags?: string[]; sfx?: string; color?: number; quiet?: boolean; track?: number; armored?: boolean; fx?(f: Foe): void }
/** The standard telegraphed swing: turn, warn, lunge, hit, recover. */
export function* melee(f: Foe, o: MeleeOpt): Script {
  const arc = o.arc ?? 1.9, lun = o.lunge ?? 0;
  f.halt(); f.armored = !!o.armored;
  const after = f.swing(o.anim, o.wind);
  if (!o.quiet) f.tele({ kind: arc > 6 ? 'circle' : 'cone', pos: f.at(lun * 0.5), radius: o.r + f.radius, yaw: f.yaw, arc }, o.wind, o.color);
  yield* wait(f, o.wind, (u) => { if (u < 0.55 && !(o.quiet === undefined && u > 0.15)) f.face(o.track ?? 5); if (lun && u > 0.72) f.go(f.yaw, (lun / (o.wind * 0.28)) * 1); });
  f.sfx(o.sfx ?? 'swing');
  f.slash(o.r + f.radius, arc, f.hit(o.mult ?? 1, o.type ?? 'blunt', o));
  o.fx?.(f);
  f.halt();
  yield* wait(f, Math.min(after, 0.9) * 0.5 + (o.recover ?? 0.35));
}
/** Jump along an arc to a point; lands after `s` seconds. */
export function* leap(f: Foe, to: THREE.Vector3, s: number, h: number): Script {
  const a = f.pos.clone(), y1 = f.ctx.physics.floorAt(to.x, to.z, to.y + 2).y;
  f.noGravity = true; f.vel.set(0, 0, 0); f.halt();
  yield* wait(f, s, (u) => { f.pos.set(a.x + (to.x - a.x) * u, a.y + (y1 - a.y) * u + Math.sin(u * Math.PI) * h, a.z + (to.z - a.z) * u); f.vel.set(0, 0, 0); });
  f.pos.set(to.x, y1, to.z); f.noGravity = false; f.grounded = true;
}
