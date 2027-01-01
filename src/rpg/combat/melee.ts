import * as THREE from 'three';
import { ANIM_IMPACT } from '../chars/animInfo';
import type { Combatant, DamageMap, HitInfo } from '../core/types';
import { wrap } from './camera';
import { scale, total } from './damage';
import { GEAR } from './gear';
import type { Kenji } from './player';
import { comboMult, MOVES, STANCES, type MoveSet, type Swing } from './stances';

type Kind = 'light' | 'heavy' | 'slam' | 'slide' | 'finisher';
const LINGER = 0.3;

/** Light strings, heavies, slams, blocking, parries and finishers. */
export class Melee {
  /** Swing in progress. */
  cur: Swing | null = null;
  kind: Kind = 'light';
  private t = 0;
  private dur = 0;
  private impact = 0;
  private done = 0;
  private step = 0;
  private chainT = 0;
  private forward = false;
  private buf: 'light' | 'heavy' | null = null;
  private bufT = 0;
  private held = 0;
  private lunge = 0;
  private lungeT = 0;
  private dir = new THREE.Vector3(0, 0, 1);
  private stopTrail: (() => void) | null = null;
  private v = new THREE.Vector3();
  private victims = new Set<number>();
  private comboFade = 0;
  private bonus = 1;
  /** Blocking. */
  blocking = false;
  blockT = 0;
  private guardBreak = 0;
  constructor(private p: Kenji) {}

  get moves(): MoveSet { return MOVES[GEAR[this.p.ars.equipped.melee]?.kind] ?? MOVES.tusks; }
  get busy() { return this.cur !== null; }
  /** Far enough in that something else may interrupt. */
  get cancellable() { return !this.cur || (this.kind !== 'finisher' && this.t > this.impact + 0.05); }
  /** Forward speed the swing wants right now, or null to leave movement alone. */
  get drive(): number | null { return this.cur ? (this.lungeT > 0 ? this.lunge : 0) : null; }
  get facing() { return this.dir; }

  cancel() {
    if (!this.cur) return;
    this.cur = null;
    this.stopTrail?.();
    this.stopTrail = null;
    this.p.invSwing = false;
  }
  addCombo(n: number) {
    const p = this.p;
    const was = p.comboMult;
    p.combo += n;
    p.comboMult = comboMult(p.combo);
    p.comboTime = p.ars.stat('melee', 'comboDuration') || 5;
    this.comboFade = 0;
    if (p.comboMult > was) p.ctx.audio.sfx('combo', { pitch: 0.8 + p.comboMult * 0.06, volume: 0.5 });
  }
  update(dt: number) {
    const p = this.p, i = p.ctx.input;
    if (p.comboTime > 0) p.comboTime -= dt;
    else if (p.combo > 0 && (this.comboFade += dt) > 0.6) {
      // drains in chunks rather than vanishing
      this.comboFade = 0;
      p.combo = p.combo < 8 ? 0 : Math.floor(p.combo * 0.6);
      p.comboMult = comboMult(p.combo);
    }
    this.chainT -= dt;
    if (this.chainT <= 0 && !this.cur) this.step = 0;
    if (this.guardBreak > 0) this.guardBreak -= dt;
    this.block(dt);
    // buffer
    const gun = p.weaponMode === 'ranged' || p.aiming;
    if (p.canAct || this.cur) {
      if (!gun && i.pressed('light')) { this.buf = 'light'; this.bufT = LINGER; }
      if (i.pressed('heavy')) { this.buf = 'heavy'; this.bufT = LINGER; }
      this.held = !gun && i.down('light') ? this.held + dt : 0;
      if (this.held > 0.28 && !this.buf) { this.buf = 'light'; this.bufT = 0.1; }
    }
    if (this.buf && (this.bufT -= dt) <= 0) this.buf = null;
    if (this.cur) this.swing(dt);
    if (this.buf && (!this.cur || this.t > this.impact + (this.dur - this.impact) * 0.38) && this.kind !== 'finisher' && p.canMelee) this.begin(this.buf);
    else if (this.buf && !this.cur && p.canMelee) this.begin(this.buf);
  }
  private block(dt: number) {
    const p = this.p, i = p.ctx.input;
    const want = i.down('block') && p.canAct && p.grounded && this.cancellable && this.guardBreak <= 0 && !p.aiming && p.mode === 'move';
    if (want && !this.blocking) {
      this.cancel();
      this.blocking = true;
      this.blockT = 0;
      p.anim.loop('block', 'upper');
    } else if (!want && this.blocking) {
      this.blocking = false;
      p.anim.stop();
    }
    if (this.blocking) this.blockT += dt;
  }
  private begin(k: 'light' | 'heavy') {
    const p = this.p, ctx = p.ctx;
    this.buf = null;
    const set = this.moves;
    if (p.weaponMode === 'ranged') p.setMode('melee');
    // someone staggered wide open nearby? dinner time
    const open = this.openTarget();
    if (open) { this.finisher(open); return; }
    if (!p.grounded && p.mode !== 'slide' && k === 'heavy') { p.startSlam(); return; }
    const spd = (p.ars.stat('melee', 'attackSpeed') || 1) * (1 + p.buffs.sum('attackSpeed'));
    const m = ctx.input.move();
    const fwd = m.y > 0.5;
    let s: Swing;
    this.kind = k;
    if (p.mode === 'slide' && k === 'light') { s = set.slide; this.kind = 'slide'; }
    else if (!p.grounded) s = set.air;
    else if (k === 'heavy') s = fwd ? set.heavyForward : set.heavy;
    else if (p.sinceDodge < 0.45) { s = set.dodge; this.step = 0; }
    else {
      const st = p.ars.stance(), alt = st ? STANCES[st]?.(set.twoHand) : null;
      if (fwd !== this.forward) this.step = 0;
      const list = fwd ? (alt ?? set).forward : (alt ?? set).neutral;
      s = list[this.step % list.length];
      this.step = (this.step + 1) % list.length;
    }
    this.forward = fwd;
    this.bonus = 1;
    this.start(s, spd, this.kind === 'heavy' ? 0.85 + 0.15 / spd : 1);
    ctx.bus.emit('player:attack', { kind: this.kind === 'finisher' ? 'heavy' : this.kind });
    if (k === 'heavy') ctx.audio.sfx('heavyCharge', { volume: 0.5 });
  }
  private start(s: Swing, spd: number, slow = 1) {
    const p = this.p;
    this.stopTrail?.();
    this.cur = s;
    this.t = 0;
    this.done = 0;
    this.victims.clear();
    this.dur = (s.t / Math.max(0.3, spd)) * slow;
    this.impact = this.dur * (ANIM_IMPACT[s.a] ?? 0.45);
    this.chainT = this.dur + 0.55;
    p.anim.play(s.a, this.dur);
    // turn towards intent, then let magnetism do the rest
    const reach = this.reach(s);
    const m = p.ctx.input.move();
    if (m.x || m.y) this.dir.copy(p.wish);
    else if (p.rig.target) this.dir.set(p.rig.target.pos.x - p.pos.x, 0, p.rig.target.pos.z - p.pos.z);
    else this.dir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    this.dir.y = 0;
    if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 0, 1);
    this.dir.normalize();
    const t = this.seek(reach + (s.l ?? 0) + 2.6);
    let l = s.l ?? 0;
    if (t) {
      this.dir.set(t.pos.x - p.pos.x, 0, t.pos.z - p.pos.z).normalize();
      const gap = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z) - t.radius - p.radius;
      l = THREE.MathUtils.clamp(gap - reach * 0.45, 0, Math.max(l, 1.2) + 2.4);
    }
    const lt = Math.max(0.06, this.impact * 0.85);
    this.lunge = l / lt;
    this.lungeT = lt;
    p.turnTo(Math.atan2(this.dir.x, this.dir.z), true);
    if (!p.grounded && p.mode !== 'slide') { p.vel.y = Math.max(p.vel.y, 2.2); p.hang = 0.35; }
    const col = this.trailColor();
    this.stopTrail = p.ctx.vfx.trail((o) => p.gear.point('base', o), (o) => p.gear.point('tip', o), col);
  }
  private trailColor(): number {
    const d = this.p.ars.weaponDamage('melee');
    if (d.heat || d.blast || this.p.buffs.sum('heat')) return 0xffa860;
    if (d.cold) return 0xbfe6ff;
    if (d.shock || d.magnetic) return 0xb8c8ff;
    if (d.toxin || d.corrosive || d.gas) return 0xcfe08a;
    return this.moves.trail;
  }
  private reach(s: Swing) { return (this.p.ars.stat('melee', 'reach') || 2) * (s.r ?? 1); }
  /** Best target near the direction we mean to go. */
  private seek(range: number): Combatant | null {
    const p = this.p;
    const lock = p.rig.target;
    if (lock && lock.alive && lock.pos.distanceTo(p.pos) < range + 2) return lock;
    let best: Combatant | null = null, bs = 1e9;
    for (const c of p.combat.combatants) {
      if (!c.alive || !p.combat.isHostile(p, c) || Math.abs(c.pos.y - p.pos.y) > 2.8) continue;
      const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > range + c.radius) continue;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - Math.atan2(this.dir.x, this.dir.z)));
      if (a > 1.35 && d > 1.6) continue;
      const s = d + a * 2.2;
      if (s < bs) { bs = s; best = c; }
    }
    return best;
  }
  private swing(dt: number) {
    const p = this.p, s = this.cur!;
    this.t += dt;
    if (this.lungeT > 0) this.lungeT -= dt;
    const n = s.hits ?? 1;
    while (this.done < n && this.t >= this.impact + (this.done * (this.dur - this.impact) * 0.7) / n) {
      this.done++;
      this.victims.clear();
      this.strike(s, this.done === 1);
      if (!this.cur) return;
    }
    if (s.hop && this.t > this.impact + 0.06 && this.lungeT <= 0 && this.t < this.impact + 0.2) { this.lunge = -s.hop / 0.16; this.lungeT = 0.16; }
    if (this.t >= this.dur) {
      this.cur = null;
      this.stopTrail?.();
      this.stopTrail = null;
      p.anim.stop();
    }
  }
  private hitMap: DamageMap = {};
  private strike(s: Swing, first: boolean) {
    const p = this.p, ctx = p.ctx;
    const reach = this.reach(s);
    const centre = this.v.set(p.pos.x, p.pos.y + 0.7, p.pos.z);
    const list = p.combat.query(p, centre, reach, this.dir, THREE.MathUtils.degToRad(Math.max(s.arc, 40)));
    const wd = p.ars.weaponDamage('melee');
    const heavy = this.kind === 'heavy';
    const cm = p.comboMult;
    const mult = s.m * this.bonus * (heavy ? (p.ars.stat('melee', 'heavyDamage') || 1) * (1 + (cm - 1) * 0.55) : 1);
    const set = this.moves;
    if (first) ctx.audio.sfx(set.sfx === 'big' ? 'whooshBig' : 'whoosh', { pos: p.pos, volume: 0.5, pitch: 0.9 + Math.random() * 0.2 });
    let hits = 0, kills = 0, crit = 0;
    for (const c of list) {
      if (this.victims.has(c.id)) continue;
      this.victims.add(c.id);
      const point = new THREE.Vector3(c.pos.x, 0, c.pos.z).lerp(new THREE.Vector3(p.pos.x, 0, p.pos.z), Math.min(0.6, c.radius / Math.max(0.5, c.pos.distanceTo(p.pos))));
      point.y = THREE.MathUtils.clamp(p.pos.y + 0.9, c.pos.y + c.height * 0.2, c.pos.y + c.height * 0.9);
      const dir = new THREE.Vector3(c.pos.x - p.pos.x, 0, c.pos.z - p.pos.z).normalize();
      const hit: HitInfo = {
        damage: scale(wd, mult, {}), critChance: p.ars.stat('melee', 'critChance') * (1 + (cm - 1) * 0.06) + (this.kind === 'slide' ? 0.15 + p.ars.stat('melee', 'slideCrit') : 0), critMult: p.ars.stat('melee', 'critMult'),
        statusChance: p.ars.stat('melee', 'statusChance') * (1 + (cm - 1) * 0.06), stagger: (GEAR[p.ars.equipped.melee]?.base.stagger ?? 10) * (s.s ?? 1), knockback: s.k ?? 1.5, dir, point, source: p, kind: 'melee', tags: [this.kind],
      };
      const res = p.combat.deal(c, hit);
      if (res.total <= 0) continue;
      hits++;
      if (res.killed) kills++;
      crit = Math.max(crit, res.crit);
      if (s.proc && !res.killed) p.combat.applyStatus(c, s.proc, total(wd) * mult * 0.18, p);
      const ls = p.ars.stat('melee', 'lifesteal') + p.buffs.sum('lifesteal');
      if (ls > 0) p.combat.heal(p, Math.min(p.maxHp * 0.08, res.total * ls));
      const mt = p.ars.special('marinadeThief');
      if (mt) p.shield = Math.min(p.maxShield, p.shield + p.maxShield * 0.006 * mt);
    }
    if (s.quake && first) this.quake(s.quake, mult * 0.45, wd, heavy);
    if (s.wave && first) this.wave(mult * 0.6, wd);
    if (heavy && first) {
      const gw = p.ars.special('gravyWave');
      if (gw) this.wave(mult * 0.3 * gw, wd);
    }
    if (hits) {
      if (heavy) { if (first) { p.combo = Math.floor(p.combo * 0.15); p.comboMult = comboMult(p.combo); } }
      else this.addCombo(hits);
      const big = heavy || set.sfx === 'big';
      ctx.audio.sfx(big ? 'hitHeavy' : set.sfx === 'blunt' ? 'hitBlunt' : 'hit', { pos: p.pos, volume: 0.8, pitch: 0.92 + Math.random() * 0.16 });
      ctx.hitStop(kills ? 0.1 : heavy ? 0.12 : big ? 0.07 : crit ? 0.06 : 0.038, 0.06);
      ctx.vfx.shake(heavy ? 0.4 : big ? 0.28 : crit ? 0.2 : 0.12, 0.3);
      p.rig.recoil(heavy ? -0.02 : -0.006, 0);
      if (this.lungeT > 0) this.lungeT = 0;
      if (!p.grounded) p.vel.y = Math.max(p.vel.y, 1.5);
      p.noteCombat();
    }
  }
  /** Ground-shaking part of hammer blows. */
  private quake(r: number, mult: number, wd: DamageMap, heavy: boolean) {
    const p = this.p, c = new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z).addScaledVector(this.dir, 1.5);
    p.ctx.vfx.ring(c, r, 0xe8d8b8, 0.35);
    p.ctx.vfx.dust(c, heavy ? 14 : 7);
    p.ctx.audio.sfx('slam', { pos: c, volume: heavy ? 0.8 : 0.45 });
    for (const t of p.combat.query(p, c, r)) {
      if (this.victims.has(t.id)) continue;
      this.victims.add(t.id);
      p.combat.deal(t, { damage: scale(wd, mult, {}), critChance: 0.1, critMult: 2, statusChance: 0.15, stagger: 18, knockback: 3, dir: new THREE.Vector3(t.pos.x - c.x, 0, t.pos.z - c.z).normalize(), point: new THREE.Vector3(t.pos.x, t.pos.y + 0.4, t.pos.z), source: p, kind: 'melee', tags: ['quake'] });
    }
  }
  /** A wave of force sliding along the ground. */
  private wave(mult: number, wd: DamageMap) {
    const p = this.p, v = p.vfx, d = this.dir.clone(), pos = p.pos.clone().addScaledVector(d, 1), seen = new Set<number>();
    const damage = scale(wd, mult, {}), side = new THREE.Vector3(d.z, 0, -d.x), a = new THREE.Vector3(), b = new THREE.Vector3(), col = this.trailColor();
    p.ctx.audio.sfx('wave', { pos, volume: 0.6 });
    p.tasks.run((dt, t) => {
      pos.addScaledVector(d, 19 * dt);
      pos.y = p.ctx.physics.floorAt(pos.x, pos.z, pos.y + 0.5).y;
      const w = 1.1 + t * 1.6;
      a.copy(pos).addScaledVector(side, w).setY(pos.y + 0.25);
      b.copy(pos).addScaledVector(d, 0.8).setY(pos.y + 0.55);
      v.streak(a, b, 0.22, col, 0.8 * (1 - t / 0.75));
      a.copy(pos).addScaledVector(side, -w).setY(pos.y + 0.25);
      v.streak(a, b, 0.22, col, 0.8 * (1 - t / 0.75));
      v.dust(pos, 2);
      for (const c of p.combat.query(p, pos, w)) {
        if (seen.has(c.id)) continue;
        seen.add(c.id);
        p.combat.deal(c, { damage, critChance: p.ars.stat('melee', 'critChance'), critMult: p.ars.stat('melee', 'critMult'), statusChance: p.ars.stat('melee', 'statusChance'), stagger: 20, knockback: 4, dir: d.clone(), point: new THREE.Vector3(c.pos.x, c.pos.y + 0.6, c.pos.z), source: p, kind: 'melee', tags: ['wave'] });
      }
      return t < 0.75;
    });
  }
  /** Landing from a ground slam. */
  slamLand(fall: number) {
    const p = this.p, c = p.pos.clone(), wd = p.ars.weaponDamage('melee');
    const r = 3.4 + Math.min(2.6, fall * 0.22), mult = 1.8 + Math.min(1.8, fall * 0.14);
    const hit = (k: number, rad: number) => p.combat.explode(p, c, rad, { damage: scale(wd, mult * k, {}), critChance: p.ars.stat('melee', 'critChance'), critMult: p.ars.stat('melee', 'critMult'), statusChance: p.ars.stat('melee', 'statusChance'), stagger: 45, knockback: 7, kind: 'melee', tags: ['slam', 'quiet'] }, 0.4);
    hit(1, r);
    this.addCombo(2);
    p.ctx.vfx.ring(c, r * 1.1, 0xf0e0c0, 0.45);
    p.ctx.vfx.dust(c, 22);
    p.ctx.vfx.shake(0.6, 0.45);
    p.ctx.hitStop(0.07, 0.1);
    p.ctx.audio.sfx('slam', { pos: c });
    p.ctx.bus.emit('player:attack', { kind: 'slam' });
    const as = p.ars.special('aftershock');
    if (as) p.tasks.after(0.45, () => { hit(0.25 * as, r * 1.5); p.ctx.vfx.ring(c, r * 1.6, 0xffc890, 0.5); p.ctx.vfx.dust(c, 14); p.ctx.audio.sfx('slam', { pos: c, pitch: 0.8 }); });
  }

  /* ── parries and finishers ── */
  /** Hit arriving while blocking: what gets through, or null. */
  guard(hit: HitInfo): HitInfo | null {
    const p = this.p, ctx = p.ctx;
    if (!this.blocking || hit.tags?.includes('unblockable') || hit.kind === 'status' || hit.kind === 'hazard') return hit;
    const facing = -(hit.dir.x * Math.sin(p.yaw) + hit.dir.z * Math.cos(p.yaw));
    const lock = hit.source && p.rig.target === hit.source;
    if (facing < 0.25 && !lock) return hit;
    const window = 0.2 * p.ars.stat('suit', 'dodge');
    const at = this.v.set(p.pos.x + Math.sin(p.yaw) * 0.6, p.pos.y + 1, p.pos.z + Math.cos(p.yaw) * 0.6);
    if (this.blockT <= window || p.autoParry > 0) {
      const src = hit.source;
      ctx.vfx.hit(at, 'pierce', 2);
      ctx.vfx.ring(p.pos, 2.4, 0xffe9b8, 0.3);
      p.vfx.light(at, 0xffe0a0, 26, 0.2);
      ctx.vfx.text(at, 'PARRY', '#ffe08a');
      ctx.audio.sfx('parry', { pos: at });
      ctx.vfx.shake(0.3, 0.25);
      p.anim.play('blockHit', 0.3);
      this.addCombo(4);
      p.gainEnergy(5);
      if (src) {
        if (hit.kind === 'ranged') (hit.tags ??= []).push('reflected');
        if (src.pos.distanceTo(p.pos) < 6) {
          p.combat.stun(src, 2.4);
          p.combat.open(src, src.isBoss ? 1.6 : 3);
          ctx.hitStop(0.16, 0.08);
        }
        ctx.bus.emit('combat:parry', { target: src });
        ctx.bus.emit('player:parry', { enemy: src });
      }
      p.perfect();
      return null;
    }
    const raw = total(hit.damage);
    p.stamina -= 8 + Math.min(40, (raw / p.maxHp) * 90);
    ctx.vfx.hit(at, 'blunt', 0);
    ctx.audio.sfx('block', { pos: at });
    p.anim.play('blockHit', 0.28);
    if (p.stamina <= 0) {
      p.stamina = 0;
      this.guardBreak = 1.6;
      this.blocking = false;
      ctx.vfx.text(at, 'GUARD BROKEN', '#ff8a6a');
      return { ...hit, stagger: 60 };
    }
    return { ...hit, damage: scale(hit.damage, 0.2, {}), statusChance: 0, stagger: 0, knockback: hit.knockback * 0.4, tags: [...(hit.tags ?? []), 'blocked'] };
  }
  openTarget(): Combatant | null {
    const p = this.p;
    if (!p.grounded) return null;
    let best: Combatant | null = null, bd = 3.6;
    for (const c of p.combat.combatants) {
      if (!p.combat.isOpen(c)) continue;
      const d = c.pos.distanceTo(p.pos) - c.radius;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  private finisher(t: Combatant) {
    const p = this.p, two = this.moves.twoHand;
    this.kind = 'finisher';
    this.bonus = 1;
    const s: Swing = { a: two ? 'atk2H_stab' : 'atk1H_jumpChop', t: 0.8, m: 0, arc: 40, l: 1.5 };
    this.start(s, 1);
    this.done = 99;
    p.invSwing = true;
    this.dir.set(t.pos.x - p.pos.x, 0, t.pos.z - p.pos.z).normalize();
    p.turnTo(Math.atan2(this.dir.x, this.dir.z), true);
    p.combat.stun(t, 1);
    p.ctx.audio.sfx('finisher', { pos: p.pos });
    p.tasks.after(this.impact, () => {
      if (!p.alive) return;
      const wd = p.ars.weaponDamage('melee'), m = (t.isBoss ? 7 : 12) * (p.ars.stat('melee', 'heavyDamage') || 1);
      const damage: DamageMap = { true: total(wd) * m * 0.4, ...scale(wd, m * 0.6, {}) };
      const point = new THREE.Vector3(t.pos.x, t.pos.y + t.height * 0.6, t.pos.z);
      p.combat.deal(t, { damage, critChance: 1, critMult: p.ars.stat('melee', 'critMult'), statusChance: 1, stagger: 200, knockback: 9, dir: this.dir.clone(), point, source: p, kind: 'melee', tags: ['finisher'] });
      p.ctx.hitStop(0.28, 0.12);
      p.ctx.vfx.shake(0.55, 0.4);
      p.ctx.vfx.ring(t.pos, 3.5, 0xffe0a0, 0.4);
      p.ctx.audio.sfx('hitHeavy', { pos: point });
      p.gainEnergy(15);
      this.addCombo(8);
    });
    p.tasks.after(this.dur, () => { p.invSwing = false; });
    p.ctx.bus.emit('player:attack', { kind: 'heavy' });
  }
}
