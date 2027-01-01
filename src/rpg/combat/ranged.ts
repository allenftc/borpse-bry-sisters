import * as THREE from 'three';
import type { Combatant, HitInfo } from '../core/types';
import { mainType, scale, TYPE_INFO } from './damage';
import { GEAR } from './gear';
import type { Kenji } from './player';
import { sweep } from './projectiles';

/** Aiming, firing, charging, beams, ammo and reloads. */
export class Ranged {
  private cool = 0;
  /** 0..1 draw of a charge weapon. */
  charge = 0;
  private reloadT = 0;
  private bloom = 0;
  private beamOn = 0;
  private beamTick = 0;
  private pressed = false;
  private first = true;
  private o = new THREE.Vector3();
  private hitP = new THREE.Vector3();
  private d = new THREE.Vector3();
  private m = new THREE.Vector3();
  private q = new THREE.Vector3();
  /** Seconds since the last shot, so the upper body keeps pointing for a moment. */
  since = 9;
  constructor(private p: Kenji) {}
  get def() { return GEAR[this.p.ars.equipped.ranged]; }
  get base() { return this.def.base; }
  private ammo() {
    const a = this.p.saved.ammo, id = this.def.id;
    return (a[id] ??= { mag: this.p.ars.stat('ranged', 'magazine'), res: this.base.reserve });
  }
  sync() {
    const a = this.ammo(), p = this.p;
    const m = p.ars.stat('ranged', 'magazine');
    if (a.mag > m) { a.res += a.mag - m; a.mag = m; }
    p.mag = m;
    p.ammo = a.mag;
    p.reserve = a.res;
  }
  get maxReserve() { return Math.round(this.base.reserve * (1 + (this.p.ars.stats('ranged')?.b.magazine ?? 0) * 0.5)); }
  /** Returns how much fitted. */
  addAmmo(frac: number): number {
    const a = this.ammo(), was = a.res;
    a.res = Math.min(this.maxReserve, Math.ceil(a.res + this.maxReserve * frac));
    this.sync();
    return a.res - was;
  }
  refill() {
    for (const g of this.p.ars.ownedGear) if (GEAR[g.id].slot === 'ranged') delete this.p.saved.ammo[g.id];
    this.p.reloading = false;
    this.sync();
  }
  cancelReload() { this.p.reloading = false; this.reloadT = 0; }
  reload() {
    const p = this.p, a = this.ammo();
    if (p.reloading || a.mag >= p.mag || a.res <= 0) return;
    const empty = a.mag === 0;
    p.reloading = true;
    this.reloadT = p.ars.stat('ranged', 'reload') / (1 + p.buffs.sum('fireRate') * 0.5);
    this.charge = 0;
    p.anim.play('reload', this.reloadT, 'upper');
    p.ctx.audio.sfx('reload', { volume: 0.6 });
    const hp = empty ? p.ars.special('hotPotato') : 0;
    if (hp) {
      const d = p.rig.dir;
      p.combat.projectile({ from: p.chest(new THREE.Vector3()), vel: new THREE.Vector3(d.x * 13, Math.max(2, d.y * 13 + 4), d.z * 13), gravity: 18, bounces: 1, life: 1.4, blast: 4, source: p, mesh: p.gear.shot('potato'), hit: { damage: scale(p.ars.weaponDamage('ranged'), hp * 1.1 * Math.max(1, Math.min(14, p.mag * 0.35)), {}), critChance: 0.2, critMult: 2, statusChance: 0.4, stagger: 40, knockback: 7, kind: 'ranged', tags: ['hotPotato'] } });
    }
  }
  update(dt: number) {
    const p = this.p, i = p.ctx.input;
    this.cool -= dt;
    this.since += dt;
    this.bloom = Math.max(0, this.bloom - dt * 2.4);
    const active = (p.aiming || p.weaponMode === 'ranged') && p.canShoot;
    if (p.reloading && (this.reloadT -= dt) <= 0) {
      const a = this.ammo(), n = Math.min(p.mag - a.mag, a.res);
      a.mag += n;
      a.res -= n;
      p.reloading = false;
      this.first = true;
      this.sync();
      p.ctx.audio.sfx('reloadDone', { volume: 0.5 });
    }
    if (!active) { this.charge = 0; this.beam(false, dt); return; }
    if (i.pressed('reload')) this.reload();
    const fire = i.down('light'), a = this.ammo();
    if (a.mag <= 0) {
      this.beam(false, dt);
      if (a.res > 0) this.reload();
      else if (i.pressed('light')) { p.ctx.audio.sfx('dryFire', { volume: 0.5 }); p.ctx.vfx.text(p.chest(this.q), 'NO AMMO', '#ffb0a0'); }
      this.pressed = fire;
      return;
    }
    if (p.reloading) { this.beam(false, dt); return; }
    const rate = p.ars.stat('ranged', 'fireRate') * (1 + p.buffs.sum('fireRate'));
    if (this.base.beam) { this.beam(fire, dt, rate); return; }
    if (this.base.charge) {
      if (fire && this.cool <= 0) {
        const was = this.charge;
        if (was === 0) { p.ctx.audio.sfx('draw', { volume: 0.5 }); p.anim.play(this.def.kind === 'chopstickbow' ? 'bowDraw' : 'aim1H', this.base.charge / (rate / this.base.fireRate), 'upper', true); }
        this.charge = Math.min(1.6, was + (dt / this.base.charge) * (rate / this.base.fireRate));
        if (was < 1 && this.charge >= 1) { p.ctx.audio.sfx('charged', { volume: 0.4 }); p.ctx.vfx.burst(p.gear.point('muzzle', this.m), { count: 5, color: 0xffe6a8, speed: 1, size: 0.05, life: 0.3, gravity: 0 }); }
      } else if (this.charge > 0) {
        const perfect = this.charge >= 1 && this.charge < 1.18;
        this.shoot(Math.min(1, 0.35 + this.charge * 0.65), perfect);
        this.charge = 0;
        this.cool = 0.5 / rate;
      }
      p.zoom = this.charge > 0.5;
      return;
    }
    p.zoom = false;
    if (fire && this.cool <= 0) {
      this.shoot(1, false);
      this.cool = (this.cool < -0.05 ? 0 : this.cool) + 1 / rate;
    }
    this.pressed = fire;
  }

  /** World point under the crosshair. */
  aimPoint(range = 90): THREE.Vector3 {
    const p = this.p, cam = p.ctx.camera.position;
    const d = this.d.copy(p.rig.dir);
    // assist for thumbs
    const dev = p.ctx.input.device;
    if (dev !== 'keyboard') {
      const t = p.rig.target ?? p.rig.best(p.ctx, dev === 'touch' ? 0.2 : 0.07, 40);
      if (t) return this.hitP.set(t.pos.x, t.pos.y + t.height * 0.62, t.pos.z);
    } else if (p.rig.target && !p.aiming) { const t = p.rig.target; return this.hitP.set(t.pos.x, t.pos.y + t.height * 0.6, t.pos.z); }
    // skip whatever stands between the lens and Kenji
    const skip = Math.max(0, this.q.copy(p.pos).setY(p.pos.y + 1.2).sub(cam).dot(d)) + 0.3;
    this.o.copy(cam).addScaledVector(d, skip);
    let t = p.ctx.physics.raycast(this.o, d, range);
    for (const c of p.combat.combatants) {
      if (!c.alive || c === p || !p.combat.isHostile(p, c)) continue;
      const h = sweep(this.o, d, t, c, 0.02);
      if (h >= 0 && h < t) t = h;
    }
    return this.hitP.copy(this.o).addScaledVector(d, t);
  }
  private shoot(power: number, perfect: boolean) {
    const p = this.p, ctx = p.ctx, b = this.base, a = this.ammo(), kind = this.def.kind;
    a.mag--;
    this.since = 0;
    p.noteNoise();
    const target = this.aimPoint().clone();
    const muzzle = p.gear.point('muzzle', this.m);
    // standing nose-to-wall: fire from the chest
    p.chest(this.q);
    if (!ctx.physics.los(this.q, muzzle)) muzzle.copy(this.q);
    const ms = p.ars.stat('ranged', 'multishot');
    const n = Math.floor(ms) + (Math.random() < ms % 1 ? 1 : 0);
    const tags = ['shot'];
    if (this.first && a.mag === p.mag - 1 && p.ars.special('firstBite')) tags.push('firstBite');
    this.first = false;
    const hang = !p.grounded && p.ars.special('hangTime');
    if (hang) tags.push('hangTime');
    const spread = hang ? 0 : ((b.spread ?? 0) * (p.aiming ? 1 : 2.4) + this.bloom * 0.012) * (p.sneaking ? 0.6 : 1) / (b.charge ? power * power : 1);
    const hit: Omit<HitInfo, 'dir' | 'point' | 'source'> = {
      damage: scale(p.ars.weaponDamage('ranged'), (b.charge ? 0.35 + 0.65 * ((power - 0.35) / 0.65) * (1 + (power >= 1 ? 1 : 0)) : 1), {}),
      critChance: p.ars.stat('ranged', 'critChance') + (perfect ? 0.5 : 0), critMult: p.ars.stat('ranged', 'critMult'), statusChance: p.ars.stat('ranged', 'statusChance'),
      stagger: b.stagger * (power >= 1 && b.charge ? 2.2 : 1), knockback: b.blastR ? 5 : power >= 1 && b.charge ? 4 : 0.8, kind: 'ranged', tags,
    };
    for (let k = 0; k < n; k++) {
      const d = new THREE.Vector3().copy(target).sub(muzzle);
      const far = d.length();
      d.divideScalar(far || 1);
      const sp = spread + (k ? 0.018 : 0);
      if (sp) d.add(this.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(sp * 2)).normalize();
      if (b.speed) {
        const g = b.gravity ?? (b.charge ? 7 : 0), v = b.speed * (b.charge ? 0.55 + power * 0.45 : 1);
        // aim slightly up so the arc lands on the crosshair
        const vel = d.clone().multiplyScalar(v);
        if (g) vel.y += Math.min(v * 0.5, (g * Math.min(far, 60)) / (2 * v));
        p.combat.projectile({ from: muzzle.clone(), vel, gravity: g, radius: b.blastR ? 0.25 : 0.14, life: b.blastR ? 2.6 : 4, source: p, hit, pierce: Math.floor(p.ars.stat('ranged', 'punch')), bounces: b.bounces ?? 0, blast: b.blastR, mesh: p.gear.shot(kind), trail: kind === 'creamcannon' ? undefined : 0.05, onLand: kind === 'creamcannon' ? (at) => p.vfx.emit(at, { tile: 6, count: 16, color: 0xfff6e6, size: [0.06, 0.16], speed: [2, 6], life: [0.4, 0.8], gravity: 13, stretch: true }) : undefined });
      } else this.hitscan(muzzle, d, hit, 60);
    }
    // feel
    this.bloom = Math.min(1.4, this.bloom + 0.16);
    const rc = (b.recoil ?? 0.4) * (p.aiming ? 0.8 : 1);
    p.rig.recoil(rc * 0.016, (Math.random() - 0.5) * rc * 0.014);
    ctx.vfx.shake(Math.min(0.3, rc * 0.08), 0.15);
    ctx.audio.sfx('shot_' + kind, { pos: muzzle, pitch: 0.95 + Math.random() * 0.1 });
    if (!b.charge) {
      p.vfx.emit(muzzle, { tile: 7, color: 0xffe2a8, size: [0.16, 0.26], life: [0.04, 0.06], add: true, gain: 3 });
      p.vfx.emit(muzzle, { tile: 1, count: 1, color: 0xd8cfc0, size: [0.08, 0.14], grow: 3, speed: [0.3, 1], life: [0.25, 0.5], alpha: 0.25, drag: 2 });
      if (b.recoil > 0.6) p.vfx.light(muzzle, 0xffc880, 8, 0.08, 7);
    }
    p.anim.play(kind === 'chopstickbow' ? 'bowRelease' : kind === 'slingshot' ? 'shoot1H' : 'shoot2H', b.charge ? 0.3 : Math.min(0.3, 1 / p.ars.stat('ranged', 'fireRate')), 'upper');
    this.sync();
    ctx.bus.emit('player:attack', { kind: 'ranged' });
  }
  private hitscan(from: THREE.Vector3, d: THREE.Vector3, hit: Omit<HitInfo, 'dir' | 'point' | 'source'>, range: number) {
    const p = this.p, ctx = p.ctx;
    const wall = ctx.physics.raycast(from, d, range);
    const list: { c: Combatant; t: number }[] = [];
    for (const c of p.combat.combatants) {
      if (!c.alive || !p.combat.isHostile(p, c)) continue;
      const t = sweep(from, d, wall, c, 0.07);
      if (t >= 0) list.push({ c, t });
    }
    list.sort((x, y) => x.t - y.t);
    let left = 1 + Math.floor(p.ars.stat('ranged', 'punch')), end = wall;
    for (const { c, t } of list) {
      const point = new THREE.Vector3().copy(from).addScaledVector(d, t);
      const head = point.y > c.pos.y + c.height * 0.68;
      const fall = 1 - THREE.MathUtils.smoothstep(t, 28, range) * 0.5;
      p.combat.deal(c, { ...hit, damage: scale(hit.damage, fall, {}), tags: head ? [...(hit.tags ?? []), 'headshot'] : hit.tags, dir: d.clone(), point, source: p });
      if (--left <= 0) { end = t; break; }
    }
    const e = this.q.copy(from).addScaledVector(d, end);
    p.vfx.tracer(from, e, 0.022, 0xffe08a, 0.06);
    if (end === wall && wall < range) ctx.vfx.burst(e, { count: 3, color: 0xe8d070, speed: 2.5, size: 0.05, life: 0.35, gravity: 9 });
  }
  /** Continuous arc that hops between targets. */
  private beam(on: boolean, dt: number, rate = 9) {
    const p = this.p, ctx = p.ctx;
    if (!on) { if (this.beamOn > 0) { this.beamOn = 0; p.anim.stop(); } return; }
    if (this.beamOn === 0) { p.anim.loop('aim1H', 'upper'); this.beamTick = 0; }
    this.beamOn += dt;
    this.since = 0;
    const range = this.base.range ?? 16;
    const from = p.gear.point('muzzle', this.m);
    const tgt = this.aimPoint(range + 4);
    const d = this.d.copy(tgt).sub(from);
    const len = Math.min(range, d.length());
    d.normalize();
    let first: Combatant | null = null, t = ctx.physics.raycast(from, d, len);
    for (const c of p.combat.combatants) {
      if (!c.alive || !p.combat.isHostile(p, c)) continue;
      const h = sweep(from, d, t, c, 0.5);
      if (h >= 0 && h < t) { t = h; first = c; }
    }
    const damage = p.ars.weaponDamage('ranged'), col = TYPE_INFO[mainType(damage)].color;
    const end = new THREE.Vector3().copy(from).addScaledVector(d, t);
    if (first) end.set(first.pos.x, first.pos.y + first.height * 0.6, first.pos.z);
    p.vfx.streak(from, end, 0.05, col, 0.5);
    this.beamTick -= dt;
    if (this.beamTick > 0) return;
    this.beamTick = 1 / rate;
    ctx.vfx.bolt(from, end, col);
    ctx.audio.sfx('zap', { pos: from, volume: 0.25, pitch: 0.9 + Math.random() * 0.3 });
    const a = this.ammo();
    a.mag--;
    p.noteNoise();
    this.sync();
    p.rig.recoil(0.001, (Math.random() - 0.5) * 0.002);
    const ramp = Math.min(1, 0.5 + this.beamOn * 0.4);
    let c = first, prev = end;
    const seen = new Set<number>(), hops = 3 + Math.floor(p.ars.stat('ranged', 'punch'));
    const k = p.ars.stat('ranged', 'multishot');
    for (let h = 0; c && h < hops; h++) {
      seen.add(c.id);
      p.combat.deal(c, { damage: scale(damage, ramp * k * (h ? 0.6 : 1), {}), critChance: p.ars.stat('ranged', 'critChance'), critMult: p.ars.stat('ranged', 'critMult'), statusChance: p.ars.stat('ranged', 'statusChance') * 0.5, stagger: this.base.stagger, knockback: 0, dir: d.clone(), point: prev.clone(), source: p, kind: 'ranged', tags: ['beam'] });
      let next: Combatant | null = null, bd = 6;
      for (const o of p.combat.combatants) {
        if (!o.alive || seen.has(o.id) || !p.combat.isHostile(p, o)) continue;
        const dd = o.pos.distanceTo(c.pos);
        if (dd < bd) { bd = dd; next = o; }
      }
      if (!next) break;
      const np = new THREE.Vector3(next.pos.x, next.pos.y + next.height * 0.6, next.pos.z);
      ctx.vfx.bolt(prev, np, col);
      prev = np;
      c = next;
    }
    if (this.pressed !== on) { this.pressed = on; ctx.bus.emit('player:attack', { kind: 'ranged' }); }
  }
}
