import * as THREE from 'three';
import type { Combatant, Ctx, HitInfo, ProjectileSpec } from '../core/types';
import { mainType, TYPE_INFO } from './damage';

interface Shot {
  live: boolean;
  spec: ProjectileSpec;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  pierce: number;
  bounces: number;
  mesh: THREE.Object3D;
  spin: boolean;
  color: number;
  hit: Set<number>;
}

/**
 * Everything that flies. Meshes given in the spec are added to the scene and taken out on landing; those made with
 * `mesh(key, factory)` go back to a pool. Projectiles point along +Z of their mesh.
 */
export class Projectiles {
  private shots: Shot[] = [];
  private ctx!: Ctx;
  /** True while a shot is going off. */
  landing = false;
  private makers = new Map<string, () => THREE.Object3D>();
  private pools = new Map<string, THREE.Object3D[]>();
  private d = new THREE.Vector3();
  private p0 = new THREE.Vector3();
  private look = new THREE.Vector3();
  init(ctx: Ctx) { this.ctx = ctx; }
  get count() { return this.shots.reduce((n, s) => n + (s.live ? 1 : 0), 0); }

  /** Take a reusable mesh. */
  mesh(key: string, make: () => THREE.Object3D): THREE.Object3D {
    if (!this.makers.has(key)) this.makers.set(key, make);
    const o = this.pools.get(key)?.pop() ?? make();
    o.userData.pool = key;
    o.visible = true;
    return o;
  }
  /** Same, for a mesh that was asked for by name before. */
  known(key: string): THREE.Object3D | null { const m = this.makers.get(key); return m ? this.mesh(key, m) : null; }
  private giveBack(o: THREE.Object3D) {
    o.removeFromParent();
    const k = o.userData.pool as string | undefined;
    if (!k) return;
    const l = this.pools.get(k);
    if (l) l.push(o);
    else this.pools.set(k, [o]);
  }
  fire(spec: ProjectileSpec) {
    const color = TYPE_INFO[mainType(spec.hit.damage)].color;
    const mesh = spec.mesh ?? this.mesh('orb' + color, () => orb(color));
    let s = this.shots.find((x) => !x.live);
    if (!s) this.shots.push((s = { live: false, spec, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, pierce: 0, bounces: 0, mesh, spin: false, color, hit: new Set() }));
    s.live = true;
    s.spec = spec;
    s.pos.copy(spec.from);
    s.vel.copy(spec.vel);
    s.life = spec.life ?? 5;
    s.pierce = spec.pierce ?? 0;
    s.bounces = spec.bounces ?? 0;
    s.mesh = mesh;
    s.spin = !!mesh.userData.spin;
    s.color = color;
    s.hit.clear();
    mesh.position.copy(s.pos);
    mesh.lookAt(this.look.copy(s.pos).add(s.vel));
    this.ctx.scene.add(mesh);
  }
  /** Knocks hostile shots out of the air round somebody, or sends them back. Returns how many. */
  swat(by: Combatant, r: number, back: boolean): number {
    let n = 0;
    for (const s of this.shots) {
      if (!s.live || s.spec.ghost || s.spec.source.faction === by.faction || s.pos.distanceTo(by.pos) > r) continue;
      n++;
      this.ctx.vfx.hit(s.pos, 'pierce', 1);
      const src = s.spec.source;
      if (!back || !src.alive) { s.live = false; this.giveBack(s.mesh); continue; }
      const sp = Math.max(18, s.vel.length() * 1.3);
      s.spec = { ...s.spec, gravity: 0, source: by, hit: { ...s.spec.hit, damage: Object.fromEntries(Object.entries(s.spec.hit.damage).map(([k, v]) => [k, (v ?? 0) * 4])) } };
      s.vel.set(src.pos.x - s.pos.x, src.pos.y + src.height * 0.6 - s.pos.y, src.pos.z - s.pos.z).normalize().multiplyScalar(sp);
      s.life = 3;
      s.hit.clear();
    }
    return n;
  }
  update(dt: number) {
    for (const s of this.shots) if (s.live) this.step(s, dt);
  }
  private step(s: Shot, dt: number) {
    const sp = s.spec, ctx = this.ctx;
    s.life -= dt;
    if (s.life <= 0) { this.land(s, null); return; }
    if (sp.homing) this.home(s, sp.homing, dt);
    s.vel.y -= (sp.gravity ?? 0) * dt;
    const speed = s.vel.length();
    const dist = speed * dt;
    if (dist < 1e-5) return;
    const d = this.d.copy(s.vel).divideScalar(speed);
    const r = sp.radius ?? 0.18;
    const wall = ctx.physics.raycast(s.pos, d, dist + r);
    const hitWall = wall < dist + r - 1e-4;
    const go = hitWall ? Math.max(0, wall - r) : dist;
    // bodies first
    let best: Combatant | null = null, bt = go;
    for (const c of ctx.combat.combatants) {
      if (!c.alive || s.hit.has(c.id) || c === sp.source || !ctx.combat.isHostile(sp.source, c)) continue;
      const t = sweep(s.pos, d, go, c, r);
      if (t >= 0 && t <= bt) { bt = t; best = c; }
    }
    if (best) {
      s.pos.addScaledVector(d, bt);
      s.hit.add(best.id);
      if (sp.ghost) { this.land(s, best); return; }
      const tags = sp.source.isPlayer && s.pos.y > best.pos.y + best.height * 0.68 ? [...(sp.hit.tags ?? []), 'headshot'] : sp.hit.tags;
      const hit: HitInfo = { ...sp.hit, tags, dir: d.clone(), point: s.pos.clone(), source: sp.source };
      // explosives do all their damage in the blast
      if (sp.blast) { this.land(s, best); return; }
      const res = ctx.combat.deal(best, hit);
      if (res.blocked && best.isPlayer && hit.tags?.includes('reflected')) {
        // timed parry: send it home
        s.vel.multiplyScalar(-1.25);
        s.spec = { ...sp, source: best, homing: 3, hit: { ...sp.hit, tags: [...(sp.hit.tags ?? []), 'return'] } };
        s.hit.clear();
        s.life = 3;
        return;
      }
      if (s.pierce-- <= 0) { this.land(s, best); return; }
    } else {
      s.pos.addScaledVector(d, go);
      if (hitWall) {
        if (s.bounces-- > 0 && speed > 2.5) {
          const n = this.normal(s.pos, d);
          s.vel.reflect(n).multiplyScalar(0.62);
          s.pos.addScaledVector(n, 0.06);
          ctx.audio.sfx('bounce', { pos: s.pos, volume: 0.35 });
        } else { this.land(s, null); return; }
      }
    }
    s.mesh.position.copy(s.pos);
    if (s.spin) { s.mesh.rotation.x += dt * 9; s.mesh.rotation.z += dt * 5; }
    else s.mesh.lookAt(this.look.copy(s.pos).add(s.vel));
    if (sp.trail) {
      const len = Math.min(speed * 0.07, 3.5);
      this.p0.copy(s.pos).addScaledVector(d, -len);
      (ctx.vfx as unknown as { streak?(a: THREE.Vector3, b: THREE.Vector3, w: number, c: number, al: number): void }).streak?.(this.p0, s.pos, sp.trail, s.color, 0.55);
    }
  }
  /** Turn towards the best target ahead, `rate` radians a second. */
  private home(s: Shot, rate: number, dt: number) {
    let best: Combatant | null = null, bs = 0.2;
    const sp = s.vel.length() || 1;
    for (const c of this.ctx.combat.combatants) {
      if (!c.alive || s.hit.has(c.id) || !this.ctx.combat.isHostile(s.spec.source, c)) continue;
      this.look.set(c.pos.x - s.pos.x, c.pos.y + c.height * 0.55 - s.pos.y, c.pos.z - s.pos.z);
      const d = this.look.length();
      if (d > 30) continue;
      const score = (this.look.dot(s.vel) / (d * sp) + 1.1) / (1 + d * 0.08);
      if (score > bs) { bs = score; best = c; }
    }
    if (!best) return;
    this.look.set(best.pos.x - s.pos.x, best.pos.y + best.height * 0.55 - s.pos.y, best.pos.z - s.pos.z).normalize();
    const v = this.p0.copy(s.vel).divideScalar(sp);
    const a = Math.acos(THREE.MathUtils.clamp(v.dot(this.look), -1, 1));
    if (a < 1e-3) return;
    v.lerp(this.look, Math.min(1, (rate * dt) / a)).normalize();
    s.vel.copy(v).multiplyScalar(sp);
  }
  /** Surface normal guess: probe the ground, else bounce straight back off the wall. */
  private normal(p: THREE.Vector3, d: THREE.Vector3): THREE.Vector3 {
    const ph = this.ctx.physics;
    const f = ph.floorAt(p.x, p.z, p.y);
    if (p.y - f.y < 0.5 && d.y < 0) {
      const e = 0.4;
      return new THREE.Vector3(ph.heightAt(p.x - e, p.z) - ph.heightAt(p.x + e, p.z), 2 * e, ph.heightAt(p.x, p.z - e) - ph.heightAt(p.x, p.z + e)).normalize();
    }
    const probe = this.look.set(d.x, 0, 0);
    if (Math.abs(d.x) > 0.01 && ph.raycast(p, probe.normalize(), 0.6) < 0.59) return new THREE.Vector3(-Math.sign(d.x), 0, 0);
    if (Math.abs(d.z) > 0.01) return new THREE.Vector3(0, 0, -Math.sign(d.z));
    return new THREE.Vector3(0, 1, 0);
  }
  private land(s: Shot, c: Combatant | null) {
    s.live = false;
    this.giveBack(s.mesh);
    const sp = s.spec;
    const p = s.pos.clone();
    if (sp.ghost) { if (sp.blast) this.ctx.vfx.explosion(p, sp.blast, s.color); }
    else if (sp.blast) { this.landing = true; try { this.ctx.combat.explode(sp.source, p, sp.blast, sp.hit); } finally { this.landing = false; } }
    else if (!c && s.life > 0) this.ctx.vfx.burst(p, { count: 5, color: 0xb8a890, speed: 2, size: 0.1, life: 0.35, gravity: 6 });
    sp.onLand?.(p, c);
  }
  clear() { for (const s of this.shots) if (s.live) { s.live = false; this.giveBack(s.mesh); } }
}

/** Where a moving sphere first touches a standing cylinder, or -1. */
export function sweep(o: THREE.Vector3, d: THREE.Vector3, max: number, c: Combatant, r: number): number {
  const ox = o.x - c.pos.x, oz = o.z - c.pos.z;
  const R = c.radius + r;
  const a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, q = ox * ox + oz * oz - R * R;
  let t = 0;
  if (q > 0) {
    if (a < 1e-9) return -1;
    const disc = b * b - a * q;
    if (disc < 0) return -1;
    t = (-b - Math.sqrt(disc)) / a;
    if (t < 0 || t > max) return -1;
  }
  const y = o.y + d.y * t;
  const lo = c.pos.y - r, hi = c.pos.y + c.height + r;
  if (y >= lo && y <= hi) return t;
  // steep shots can enter through the top
  if (Math.abs(d.y) < 1e-6) return -1;
  const ty = ((d.y < 0 ? hi : lo) - o.y) / d.y;
  if (ty < t || ty > max) return -1;
  const x = ox + d.x * ty, z = oz + d.z * ty;
  return x * x + z * z <= R * R ? ty : -1;
}

const orbGeo = new THREE.SphereGeometry(0.12, 12, 8);
function orb(color: number): THREE.Mesh {
  return new THREE.Mesh(orbGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.5 }));
}
