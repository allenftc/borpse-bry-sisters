import * as THREE from 'three';
import type { Combatant, CombatApi, Ctx, DamageMap, DamageType, Enemy, Faction, HitInfo, HitResult, ProjectileSpec } from '../core/types';
import { critFactor, critTier, levelFactor, mainType, resolve, rollProcs, total, TYPE_INFO, weakenFactor } from './damage';
import { Projectiles } from './projectiles';
import { addStatus, chillFactor, DOT_SHARE, FREEZE_AT, FREEZE_TIME, GAS_RANGE, getStatus, SHOCK_RANGE, stacksOf, tintOf } from './status';
import { Telegraphs, type TelegraphShape } from './telegraph';

/** Extra per-target state combat needs; kept out of the shared Combatant type. */
interface Extra {
  stun: number;
  /** Diminishing returns on stuns: 1 → 0.5 → 0.25…, recovering over time. */
  stunResist: number;
  open: number;
  frozen: number;
  /** Seconds left with their feet in something that has set. */
  stuck: number;
  tick: number;
  tinted: boolean;
  freezeImmune: number;
  lastHitByPlayer: number;
  deadSent: boolean;
}
/** Hooks the player module fills in: buffs, mod effects, finishing touches. */
export interface PlayerHooks {
  outgoing(target: Combatant, hit: HitInfo): { mult: number; crit: number; critMult: number; status: number };
  dealt(target: Combatant, hit: HitInfo, res: HitResult): void;
  statusTime(): number;
  /** Last chance to survive; return true when something saved Kenji. */
  cheatDeath(): boolean;
}
const NO_PROCS: DamageType[] = [];
const ZERO: HitResult = { total: 0, crit: 0, killed: false, blocked: false, procs: NO_PROCS };

/** CombatApi plus what the combat, enemy and boss code may use beyond the contract. */
export interface CombatX extends CombatApi {
  /** Stop a combatant acting. Bosses resist, and repeated stuns shrink. Returns the real duration. */
  stun(c: Combatant, seconds: number): number;
  /** Glue them to the spot: they can still swing, but not walk, jump or fly. Bosses pull free sooner. Returns the real duration. */
  stick(c: Combatant, seconds: number): number;
  isStuck(c: Combatant): boolean;
  isStunned(c: Combatant): boolean;
  isFrozen(c: Combatant): boolean;
  /** Multiply an enemy's move/attack dt by this: 0 stunned or frozen, <1 chilled. */
  timeScaleOf(c: Combatant): number;
  /** Radiation: attacks anyone, and anyone may attack it. */
  isConfused(c: Combatant): boolean;
  /** Leave a target open to a finisher. */
  open(c: Combatant, seconds: number): void;
  isOpen(c: Combatant): boolean;
  cleanse(c: Combatant): void;
  hooks: PlayerHooks | null;
  projectiles: Projectiles;
  /** Land a hit that another player's game already worked out. */
  landed(t: Combatant, shield: number, health: number, hit: HitInfo): void;
}

export class Combat implements CombatX {
  readonly name = 'combat';
  combatants: Combatant[] = [];
  hooks: PlayerHooks | null = null;
  projectiles = new Projectiles();
  private telegraphs = new Telegraphs();
  private extra = new WeakMap<Combatant, Extra>();
  private ctx!: Ctx;
  private depth = 0;
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();

  init(ctx: Ctx) {
    this.ctx = ctx;
    this.projectiles.init(ctx);
    this.telegraphs.init(ctx);
    ctx.bus.on('enemy:killed', (e) => { this.ex(e.enemy).deadSent = true; });
  }
  private get net() { return this.ctx.coop?.hooks ?? null; }
  private ex(c: Combatant): Extra {
    let e = this.extra.get(c);
    if (!e) this.extra.set(c, (e = { stun: 0, stunResist: 1, open: 0, frozen: 0, stuck: 0, tick: 0, tinted: false, freezeImmune: 0, lastHitByPlayer: -99, deadSent: false }));
    return e;
  }
  register(c: Combatant) { if (!this.combatants.includes(c)) this.combatants.push(c); }
  unregister(c: Combatant) {
    const i = this.combatants.indexOf(c);
    if (i >= 0) this.combatants.splice(i, 1);
  }
  isConfused(c: Combatant) { return !c.isPlayer && !c.isBoss && stacksOf(c, 'radiation') > 0; }
  isHostile(a: Combatant, b: Combatant): boolean {
    if (a === b) return false;
    if (side(a.faction) !== side(b.faction)) return true;
    return side(a.faction) !== 0 && (this.isConfused(a) || this.isConfused(b));
  }
  isStunned(c: Combatant) { const e = this.extra.get(c); return !!e && (e.stun > 0 || e.frozen > 0); }
  isFrozen(c: Combatant) { return (this.extra.get(c)?.frozen ?? 0) > 0; }
  isOpen(c: Combatant) { return c.alive && (this.extra.get(c)?.open ?? 0) > 0; }
  open(c: Combatant, seconds: number) { const e = this.ex(c); e.open = Math.max(e.open, seconds); if (c.echo) this.net?.open(c, seconds); }
  timeScaleOf(c: Combatant) { return this.isStunned(c) ? 0 : chillFactor(c); }
  stun(c: Combatant, seconds: number): number {
    if (c.isPlayer || !c.alive) return 0;
    const e = this.ex(c);
    const s = seconds * e.stunResist * (c.isBoss ? 0.4 : 1);
    e.stunResist = Math.max(0.15, e.stunResist * (c.isBoss ? 0.5 : 0.75));
    e.stun = Math.max(e.stun, s);
    if (c.echo) this.net?.stun(c, seconds);
    return s;
  }
  stick(c: Combatant, seconds: number): number {
    if (c.isPlayer || !c.alive) return 0;
    const s = seconds * (c.isBoss ? 0.35 : 1), e = this.ex(c);
    e.stuck = Math.max(e.stuck, s);
    if (c.echo) this.net?.stick(c, seconds);
    return s;
  }
  isStuck(c: Combatant) { return (this.extra.get(c)?.stuck ?? 0) > 0; }
  cleanse(c: Combatant) {
    c.statuses.length = 0;
    const e = this.ex(c);
    e.stun = e.frozen = e.open = e.stuck = 0;
  }

  deal(target: Combatant, hit0: HitInfo): HitResult {
    if (!target.alive || target.invulnerable) return ZERO;
    if (target.relay) return target.relay(hit0);
    let hit: HitInfo = hit0;
    if (target.preHit) {
      const h = target.preHit(hit);
      if (!h) return { total: 0, crit: 0, killed: false, blocked: true, procs: NO_PROCS };
      hit = h;
    }
    const src = hit.source;
    let mult = 1, cc = hit.critChance, cm = hit.critMult, sc = hit.statusChance;
    const e = this.ex(target);
    if (src) {
      mult *= levelFactor(src.level, target.level) * weakenFactor(src.statuses);
      if (src.isPlayer && this.hooks) {
        const o = this.hooks.outgoing(target, hit);
        mult *= o.mult;
        cc += o.crit;
        cm += o.critMult;
        sc += o.status;
      }
    }
    cc += stacksOf(target, 'pierce') * 0.04;
    if (e.frozen > 0) cm += 0.5;
    const head = !!hit.tags?.includes('headshot');
    if (head) { mult *= 2; cc += 0.1; }
    const crit = cc > 0 ? critTier(cc, Math.random()) : 0;
    mult *= critFactor(crit, cm);
    const sp = resolve(hit.damage, target, mult);
    const procs = sc > 0 && sp.raw > 0 && !target.isPlayer ? rollProcs(hit.damage, sc, Math.random) : target.isPlayer && sc > 0 ? rollProcs(hit.damage, Math.min(1, sc), Math.random) : NO_PROCS;
    const dealt = this.hurt(target, sp.shield, sp.health, hit);
    if (src?.isPlayer) e.lastHitByPlayer = this.ctx.time;
    const res: HitResult = { total: dealt, crit, killed: target.hp <= 0, blocked: false, procs };
    const mt = mainType(hit.damage);
    const byPlayer = !!src?.isPlayer;
    if (byPlayer || target.isPlayer) {
      this.ctx.vfx.hit(hit.point, mt, crit);
      if (byPlayer && dealt > 0.5) this.number(target, dealt, sp.shield > sp.health ? 'magnetic' : mt, crit, head);
    }
    if (!res.killed) {
      const base = total(hit.damage) * critFactor(crit, cm) * (head ? 2 : 1);
      for (const p of procs) this.proc(target, p, base, src);
      if (procs.includes('blunt') || stacksOf(target, 'blunt')) hit = { ...hit, stagger: hit.stagger * (1 + 0.15 * stacksOf(target, 'blunt')) + (procs.includes('blunt') ? 8 : 0) };
      // a soft nudge for anyone who doesn't do their own knockback
      target.view?.flash?.(crit > 1 ? 0xffb070 : 0xffffff, 0.07);
    }
    target.onHit?.(hit, res);
    this.ctx.bus.emit('combat:deal', { target, hit, res });
    if (byPlayer) this.hooks?.dealt(target, hit, res);
    if (res.killed) this.kill(target, hit);
    return res;
  }
  private number(t: Combatant, n: number, type: DamageType, crit: number, head: boolean) {
    const p = this.v1.copy(t.pos);
    p.x += (Math.random() - 0.5) * t.radius * 2;
    p.z += (Math.random() - 0.5) * t.radius * 2;
    p.y += t.height * (head ? 1.05 : 0.75 + Math.random() * 0.25);
    this.ctx.vfx.number(p, n, type, crit);
  }
  /** Take it off shields then health. Returns what was really lost. */
  private hurt(t: Combatant, sh: number, hp: number, hit: HitInfo): number {
    if (t.echo) {
      // its owner decides when it dies; until the answer comes back, show our guess
      const broke = t.shield > 0 && sh >= t.shield;
      t.shield = Math.max(0, t.shield - sh);
      t.hp = Math.max(1, t.hp - hp);
      if (broke) this.shieldBreak(t, hit);
      this.net?.hurt(t, sh, hp, hit);
      return sh + hp;
    }
    const s0 = t.shield, h0 = t.hp;
    t.shield = Math.max(0, t.shield - sh);
    if (s0 > 0 && t.shield <= 0) this.shieldBreak(t, hit);
    t.hp = Math.max(0, t.hp - hp);
    return s0 - t.shield + (h0 - t.hp);
  }
  private shieldBreak(t: Combatant, hit: HitInfo) {
    this.v1.copy(t.pos).y += t.height * 0.6;
    this.ctx.vfx.burst(this.v1, { count: 14, color: 0xffb36b, speed: 4, size: 0.1, life: 0.5, gravity: 9 });
    this.ctx.audio.sfx('shieldBreak', { pos: this.v1, volume: t.isPlayer ? 1 : 0.6 });
    const m = getStatus(t, 'magnetic');
    if (m && !t.echo && !t.isPlayer) {
      // the popped field arcs into the target's friends
      m.stacks = 0;
      m.time = 0;
      this.chain(t, hit.source, t.maxShield * 0.2, SHOCK_RANGE);
      this.stun(t, 1.2);
    }
  }
  private kill(t: Combatant, hit: HitInfo) {
    if (!t.alive) return;
    if (t.isPlayer && this.hooks?.cheatDeath()) return;
    t.alive = false;
    t.hp = 0;
    t.statuses.length = 0;
    t.view?.tint?.(null);
    t.onDeath?.(hit);
    const e = this.ex(t);
    if (!t.isPlayer && 'kind' in t && !e.deadSent) {
      const mine = !!hit.source?.isPlayer || this.ctx.time - e.lastHitByPlayer < 8, byPlayer = this.net?.credit(t, hit, mine) ?? mine;
      this.ctx.bus.emit('enemy:killed', { enemy: t as Enemy, byPlayer, hit });
    }
  }
  private proc(t: Combatant, type: DamageType, base: number, src: Combatant | null) {
    if (!t.alive) return;
    this.applyStatus(t, type, base * (DOT_SHARE[type] ?? 0), src);
    if (type === 'shock') this.chain(t, src, base * 0.35, SHOCK_RANGE);
  }
  /** Arc to up to three friends of the target. */
  private chain(t: Combatant, src: Combatant | null, dmg: number, range: number) {
    if (this.depth > 1) return;
    this.depth++;
    let n = 0;
    const a = this.v1.copy(t.pos);
    a.y += t.height * 0.6;
    for (const c of [...this.combatants]) {
      if (c === t || !c.alive || side(c.faction) !== side(t.faction) || c.pos.distanceToSquared(t.pos) > range * range) continue;
      const b = this.v2.copy(c.pos);
      b.y += c.height * 0.6;
      this.ctx.vfx.bolt(a, b, TYPE_INFO.shock.color);
      this.dot(c, 'shock', dmg, src);
      if (++n >= 3) break;
    }
    this.depth--;
  }
  heal(t: Combatant, amount: number) {
    if (!t.alive || amount <= 0 || t.relay || t.echo) return;
    const h = t.hp;
    t.hp = Math.min(t.maxHp, t.hp + amount);
    if (t.hp - h > 1 && t.isPlayer && amount > t.maxHp * 0.04) {
      this.v1.copy(t.pos).y += t.height * 1.05;
      this.ctx.vfx.text(this.v1, '+' + Math.round(t.hp - h), '#8be28b');
    }
  }
  applyStatus(t: Combatant, type: DamageType, dps: number, src: Combatant | null, stacks = 1) {
    if (!t.alive || t.invulnerable || type === 'true' || t.relay) return;
    if (t.echo) this.net?.status(t, type, dps, stacks);
    const e = this.ex(t);
    const s = addStatus(t, type, dps, stacks, src?.isPlayer && this.hooks ? this.hooks.statusTime() : t.isPlayer ? 0.6 : 1);
    if (!s) return;
    this.sources.set(s, src);
    if (type === 'cold' && !t.isBoss && !t.isPlayer && s.stacks >= FREEZE_AT && e.frozen <= 0 && e.freezeImmune <= 0) {
      e.frozen = FREEZE_TIME;
      e.freezeImmune = FREEZE_TIME + 5;
      this.v1.copy(t.pos).y += t.height * 0.5;
      this.ctx.vfx.burst(this.v1, { count: 20, color: 0xcfeeff, speed: 3, size: 0.12, life: 0.7, gravity: 4 });
      this.ctx.vfx.text(this.v1, 'FROZEN', '#bfe9ff');
      this.ctx.audio.sfx('freeze', { pos: t.pos });
    }
    if (type === 'shock') this.stun(t, 0.6);
    if (type === 'radiation' && s.stacks === stacks && !t.isBoss && !t.isPlayer) {
      this.v1.copy(t.pos).y += t.height;
      this.ctx.vfx.text(this.v1, 'CONFUSED', '#f5d76e');
    }
  }
  private sources = new WeakMap<object, Combatant | null>();
  /** Status damage: no crits, no procs, no dodging it. */
  private dot(t: Combatant, type: DamageType, amount: number, src: Combatant | null, tick = false) {
    if (!t.alive || t.invulnerable || amount <= 0 || t.relay) return;
    const d: DamageMap = type === 'slash' ? { true: amount } : { [type]: amount };
    const sp = resolve(d, t, src ? levelFactor(src.level, t.level) : 1);
    // ticking happens in the owner's game; here it is only a number
    if (tick && t.echo) { if (src?.isPlayer) this.number(t, sp.shield + sp.health, type, 0, false); return; }
    const hit: HitInfo = { damage: d, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, dir: new THREE.Vector3(0, 1, 0), point: t.pos.clone().setY(t.pos.y + t.height * 0.7), source: src, kind: 'status' };
    const dealt = this.hurt(t, sp.shield, sp.health, hit);
    const res: HitResult = { total: dealt, crit: 0, killed: t.hp <= 0, blocked: false, procs: NO_PROCS };
    if (src?.isPlayer && dealt > 0.5) this.number(t, dealt, type, 0, false);
    t.onHit?.(hit, res);
    this.ctx.bus.emit('combat:deal', { target: t, hit, res });
    if (res.killed) this.kill(t, hit);
  }

  query(src: Combatant, center: THREE.Vector3, radius: number, dir?: THREE.Vector3, arc = Math.PI * 2): Combatant[] {
    const out: Combatant[] = [];
    for (const c of this.combatants) {
      if (!c.alive || c === src || !this.isHostile(src, c)) continue;
      if (inArc(c, center, radius, dir, arc)) out.push(c);
    }
    return out;
  }
  explode(src: Combatant | null, center: THREE.Vector3, radius: number, hit: Omit<HitInfo, 'dir' | 'point' | 'source'>, falloff = 0.5) {
    if (!hit.tags?.includes('quiet')) this.ctx.vfx.explosion(center, radius, TYPE_INFO[mainType(hit.damage)].color);
    if (!this.projectiles.landing) this.net?.boom(center, radius, mainType(hit.damage));
    const eye = new THREE.Vector3(center.x, center.y + 0.6, center.z);
    for (const c of [...this.combatants]) {
      if (!c.alive || c === src || (src && !this.isHostile(src, c))) continue;
      const dy = Math.max(0, c.pos.y - center.y, center.y - (c.pos.y + c.height));
      const d = Math.max(0, Math.hypot(c.pos.x - center.x, c.pos.z - center.z) - c.radius);
      if (d * d + dy * dy > radius * radius) continue;
      const point = new THREE.Vector3(c.pos.x, c.pos.y + c.height * 0.55, c.pos.z);
      if (d > 1 && !this.ctx.physics.los(eye, point)) continue;
      const k = 1 - Math.min(1, Math.hypot(d, dy) / radius) * falloff;
      const damage: DamageMap = {};
      for (const t in hit.damage) damage[t as DamageType] = (hit.damage[t as DamageType] ?? 0) * k;
      const dir = new THREE.Vector3(c.pos.x - center.x, 0, c.pos.z - center.z);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
      this.deal(c, { ...hit, damage, dir: dir.normalize(), point, source: src, knockback: hit.knockback * k });
    }
  }
  landed(t: Combatant, shield: number, health: number, hit: HitInfo) {
    if (!t.alive || t.invulnerable) return;
    const dealt = this.hurt(t, shield, health, hit);
    const res: HitResult = { total: dealt, crit: 0, killed: t.hp <= 0, blocked: false, procs: NO_PROCS };
    if (hit.kind !== 'status') { this.ctx.vfx.hit(hit.point, mainType(hit.damage), 0); if (!res.killed) t.view?.flash?.(0xffffff, 0.07); }
    t.onHit?.(hit, res);
    this.ctx.bus.emit('combat:deal', { target: t, hit, res });
    if (res.killed) this.kill(t, hit);
  }
  projectile(p: ProjectileSpec) { if (!p.ghost) this.net?.shot(p); this.projectiles.fire(p); }
  warm() { this.telegraphs.warm(); }
  telegraph(shape: TelegraphShape, seconds: number, color = 0xff5a2a, onDone?: () => void) { this.net?.telegraph(shape, seconds, color); return this.telegraphs.add(shape, seconds, color, onDone); }

  update(dt: number, ctx: Ctx) {
    if (dt <= 0) return;
    this.projectiles.update(dt);
    this.telegraphs.update(dt);
    for (let i = this.combatants.length - 1; i >= 0; i--) {
      const c = this.combatants[i];
      if (!c || !c.alive) continue;
      const e = this.ex(c);
      if (e.stun > 0) e.stun -= dt;
      else e.stunResist = Math.min(1, e.stunResist + dt / (c.isBoss ? 30 : 14));
      if (e.open > 0) e.open -= dt;
      if (e.stuck > 0) e.stuck -= dt;
      if (e.freezeImmune > 0) e.freezeImmune -= dt;
      if (e.frozen > 0 && (e.frozen -= dt) <= 0) {
        const s = getStatus(c, 'cold');
        if (s) s.time = 0;
      }
      if (!c.statuses.length) {
        if (e.tinted) { e.tinted = false; c.view?.tint?.(null); }
        continue;
      }
      e.tick += dt;
      const tick = e.tick >= 0.5;
      if (tick) e.tick = 0;
      for (let k = c.statuses.length - 1; k >= 0 && c.alive; k--) {
        const s = c.statuses[k];
        if (!s) continue;
        s.time -= dt;
        const src = this.sources.get(s) ?? null;
        if (s.time <= 0) {
          c.statuses.splice(k, 1);
          if (s.type === 'blast') {
            const p = new THREE.Vector3(c.pos.x, c.pos.y + c.height * 0.5, c.pos.z);
            const damage: DamageMap = { blast: s.dps };
            ctx.vfx.explosion(p, 1.2 + s.stacks * 0.18, TYPE_INFO.blast.color);
            ctx.audio.sfx('explosion', { pos: p, volume: 0.5, pitch: 1.3 });
            for (const o of [...this.combatants]) if (o.alive && side(o.faction) === side(c.faction) && o.pos.distanceTo(c.pos) < 3.2) this.dot(o, 'blast', damage.blast! * (o === c ? 1 : 0.5), src, c.echo);
          }
          continue;
        }
        if (!tick) continue;
        if (s.type === 'slash' || s.type === 'heat' || s.type === 'toxin' || s.type === 'shock') this.dot(c, s.type, s.dps * 0.5, src, true);
        else if (s.type === 'gas') {
          for (const o of [...this.combatants]) if (o.alive && side(o.faction) === side(c.faction) && o.pos.distanceTo(c.pos) < GAS_RANGE) this.dot(o, 'gas', s.dps * 0.5, src, true);
        }
        this.ambience(c, s.type, s.stacks);
      }
      const t = c.alive ? tintOf(c) : null;
      if (t) { e.tinted = true; c.view?.tint?.(t[0], e.frozen > 0 ? 0.85 : t[1]); }
      else if (e.tinted) { e.tinted = false; c.view?.tint?.(null); }
    }
  }
  /** Small particles so you can read statuses from across the yard. */
  private ambience(c: Combatant, t: DamageType, n: number) {
    const p = this.v1.set(c.pos.x + (Math.random() - 0.5) * c.radius * 1.6, c.pos.y + c.height * (0.3 + Math.random() * 0.6), c.pos.z + (Math.random() - 0.5) * c.radius * 1.6);
    const v = this.ctx.vfx;
    const k = Math.min(4, 1 + (n >> 1));
    if (t === 'heat') v.burst(p, { count: k + 1, color: 0xff8a30, speed: 0.6, size: 0.2, life: 0.6, gravity: -3, up: 1 });
    else if (t === 'slash') v.burst(p, { count: k, color: 0xb5602c, speed: 1.2, size: 0.07, life: 0.6, gravity: 9 });
    else if (t === 'toxin') v.burst(p, { count: k, color: 0x8ec23c, speed: 0.5, size: 0.12, life: 0.9, gravity: -1.2 });
    else if (t === 'gas') v.burst(p, { count: 3, color: 0x8fa860, speed: 1.1, size: 0.9, life: 1.2, gravity: -0.3 });
    else if (t === 'cold') v.burst(p, { count: k, color: 0xdff4ff, speed: 0.4, size: 0.08, life: 0.9, gravity: 1 });
    else if (t === 'shock') v.bolt(p, this.v2.copy(p).add(rand3(0.7)), TYPE_INFO.shock.color);
    else if (t === 'corrosive') v.burst(p, { count: k, color: 0xcfe04a, speed: 0.6, size: 0.08, life: 0.7, gravity: 5 });
    else if (t === 'radiation') v.burst(p, { count: 2, color: 0xffe27a, speed: 0.8, size: 0.14, life: 0.5, gravity: -1 });
    else if (t === 'magnetic' || t === 'viral') v.burst(p, { count: 2, color: TYPE_INFO[t].color, speed: 0.7, size: 0.1, life: 0.6, gravity: -0.8 });
  }
}
const side = (f: Faction) => (f === 'pig' ? 0 : 1);
const tmp3 = new THREE.Vector3();
const rand3 = (r: number) => tmp3.set((Math.random() - 0.5) * 2 * r, (Math.random() - 0.5) * 2 * r, (Math.random() - 0.5) * 2 * r);

/** Is any part of a body inside a cone or sphere? */
export function inArc(c: Combatant, center: THREE.Vector3, radius: number, dir?: THREE.Vector3, arc = Math.PI * 2): boolean {
  const dx = c.pos.x - center.x, dz = c.pos.z - center.z;
  const d = Math.hypot(dx, dz);
  const reach = radius + c.radius;
  if (d > reach) return false;
  if (c.pos.y > center.y + radius || c.pos.y + c.height < center.y - radius) return false;
  if (!dir || arc >= Math.PI * 2 - 0.01 || d < c.radius + 0.15) return true;
  const l = Math.hypot(dir.x, dir.z) || 1;
  const cos = (dx * dir.x + dz * dir.z) / (d * l);
  const ang = Math.acos(THREE.MathUtils.clamp(cos, -1, 1));
  return ang <= arc / 2 + Math.atan2(c.radius, d);
}
export function createCombat(): CombatApi { return new Combat(); }
