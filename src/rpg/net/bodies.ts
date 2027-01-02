import * as THREE from 'three';
import type { ActorView, AnimName, CharId, Combatant, Ctx, HealthClass, HitInfo, HitResult, StatusInstance } from '../core/types';
import { makeWeapon, type WeaponModel } from '../combat/weapons';
import { angDiff, Foe } from '../enemies/foe';
import { arr, has, num, str } from './wire';

/** Smooths a position that arrives a dozen times a second. */
export class Track {
  p = new THREE.Vector3(); v = new THREE.Vector3(); yaw = 0; age = 0;
  private at = -1;
  private goal = new THREE.Vector3();
  push(x: number, y: number, z: number, yaw: number, now: number): boolean {
    const dt = now - this.at, far = this.at < 0 || Math.hypot(x - this.p.x, y - this.p.y, z - this.p.z) > 9;
    if (!far && dt < 0.01) { this.p.set(x, y, z); this.yaw = yaw; return false; }
    if (far) this.v.set(0, 0, 0);
    else this.v.set(x - this.p.x, y - this.p.y, z - this.p.z).divideScalar(Math.max(0.04, Math.min(dt, 0.5)));
    this.p.set(x, y, z); this.yaw = yaw; this.at = now; this.age = 0;
    return far;
  }
  /** Moves `pos` towards where the other side is now; returns the new yaw. */
  step(pos: THREE.Vector3, yaw: number, dt: number): number {
    this.age += dt;
    const k = 1 - Math.exp(-13 * dt);
    pos.lerp(this.goal.copy(this.p).addScaledVector(this.v, Math.min(this.age, 0.18)), k);
    return yaw + angDiff(yaw, this.yaw) * k;
  }
}

/** Another player's pig. Lives in combat so enemies go for it; what hits it is passed on to its owner. */
export class Pal implements Combatant {
  private static next = 500;
  id = Pal.next++;
  name = 'Some Pig'; faction = 'pig' as const; healthClass: HealthClass = 'flesh';
  level = 1; pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = 0; radius = 0.4; height = 1.45;
  hp = 100; maxHp = 100; shield = 0; maxShield = 0; armor = 0;
  alive = true; invulnerable = false; statuses: StatusInstance[] = [];
  isPlayer = false; isBoss = false; sneaking = false;
  /** Tab in the background or a menu open: nobody picks on it. */
  away = false;
  char: CharId = 'kenji';
  view!: ActorView;
  track = new Track();
  relay!: (hit: HitInfo) => HitResult;
  seen = 0;
  private loco: Parameters<ActorView['locomotion']>[0] = { vx: 0, vz: 0, grounded: true };
  private held = '';
  private made = new Map<string, WeaponModel>();
  constructor(private ctx: Ctx, public peer: string) {}
  look(c: CharId) {
    if (this.view && this.char === c) return;
    this.view?.root.removeFromParent(); this.view?.dispose();
    this.char = c; this.held = '';
    this.view = this.ctx.chars.create(c);
    this.radius = Math.min(0.5, this.view.radius); this.height = this.view.height;
    this.view.root.position.copy(this.pos);
    this.ctx.scene.add(this.view.root);
  }
  read(p: unknown[], h: unknown[], w: unknown[], now: number) {
    if (this.track.push(num(p[0]), num(p[1]), num(p[2]), num(p[3], -1e3, 1e3), now)) { this.pos.copy(this.track.p); this.yaw = this.track.yaw; }
    this.loco = { vx: num(p[4], -40, 40), vz: num(p[5], -40, 40), vy: num(p[6], -60, 60), grounded: p[7] !== 0, stance: STANCES[num(p[8], 0, 4)] };
    this.sneaking = p[9] === 1;
    const alive = p[10] !== 0;
    if (alive !== this.alive) { this.alive = alive; if (alive) this.view.stop(0.2); else this.view.play('deathA', { hold: true }); }
    this.maxHp = num(h[1], 1, 1e7, 100); this.hp = num(h[0], 0, this.maxHp, 0); this.maxShield = num(h[3], 0, 1e7); this.shield = num(h[2], 0, 1e7); this.level = num(h[4], 1, 99, 1);
    this.hold(str(w[0]), str(w[1]), w[2] === 1);
  }
  private hold(melee: string, ranged: string, gun: boolean) {
    const id = gun ? ranged : melee;
    if (id === this.held) return;
    this.held = id;
    this.view.attach('handR', null); this.view.attach('handL', null);
    if (!has(this.ctx.arsenal.gear, id.replace('~', ''))) return;
    let m = this.made.get(id);
    if (!m) this.made.set(id, (m = makeWeapon(this.ctx.gfx, id)));
    this.view.attach('handR', m.r);
    if (m.l && !gun) this.view.attach('handL', m.l);
  }
  update(dt: number) {
    this.yaw = this.track.step(this.pos, this.yaw, dt);
    this.vel.copy(this.track.v);
    const r = this.view.root;
    r.position.copy(this.pos); r.rotation.y = this.yaw;
    if (this.alive) this.view.locomotion(this.loco);
    this.view.update(dt);
  }
  dispose() { this.view?.root.removeFromParent(); this.view?.dispose(); for (const m of this.made.values()) m.dispose(); }
}
export const STANCES = ['normal', 'combat', 'combat2H', 'aim', 'sneak'] as const;

/** Somebody else's enemy. It thinks over there; here it moves, takes hits (which are sent on) and falls over. */
export class Puppet extends Foe {
  echo = true as const;
  peer = ''; far = 0;
  track = new Track();
  seenAt = 0;
  /** Damage dealt here that the owner has not answered for yet. */
  private owed: { n: number; t: number }[] = [];
  private bye = false;
  onReact: (r: string, s: number) => void = () => undefined;
  read(row: unknown[], now: number) {
    this.seenAt = now;
    if (!this.alive) return;
    if (this.track.push(num(row[1]), num(row[2]), num(row[3]), num(row[4], -1e3, 1e3), now)) { this.pos.copy(this.track.p); this.yaw = this.track.yaw; }
    while (this.owed.length && now - this.owed[0].t > 0.45) this.owed.shift();
    let hp = num(row[5], 0, this.maxHp, this.maxHp);
    for (const o of this.owed) hp -= o.n;
    this.hp = Math.max(1, hp);
    this.shield = num(row[6], 0, this.maxShield);
    const f = num(row[7], 0, 255);
    this.alerted = (f & 1) > 0;
    if (this.invulnerable !== (f & 2) > 0) { this.invulnerable = !this.invulnerable; this.view.setOpacity(this.invulnerable && !this.isBoss ? 0.35 : 1); }
    this.armored = (f & 4) > 0; this.exposed = f & 8 ? 1.5 : 1;
    this.hover = 0;
  }
  note(n: number, now: number) { if (n > 0) this.owed.push({ n, t: now }); }
  override update(dt: number) {
    this.dt = dt;
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt * 2); this.view.setOpacity(this.fade); }
    if (!this.alive) { this.dying(dt); return; }
    if (this.bye) { this.deadT += dt; this.view.setOpacity(Math.max(0, 1 - this.deadT * 2)); if (this.deadT > 0.5) this.host.release(this); }
    this.yaw = this.track.step(this.pos, this.yaw, dt);
    this.vel.copy(this.track.v);
    this.sync(dt);
  }
  override onHit() { /* the owner's copy flinches */ }
  override alert() { /* decided over there */ }
  override reactTo(r: 'stagger' | 'down' | 'open', s: number) { this.onReact(r, s); }
  /** Other systems tidy up their own enemies, not this one. */
  override despawn() { /* see leave() */ }
  leave() { if (!this.bye) { this.bye = true; this.deadT = 0; } }
  fall(dx: number, dz: number, kb: number) {
    this.alive = false; this.hp = 0; this.statuses.length = 0; this.state = 'dead'; this.deadT = 0;
    this.view.tint(null);
    this.vel.set(dx * kb * 0.5, this.isBoss ? 0 : 2, dz * kb * 0.5);
    this.view.play(this.isBoss || Math.random() < 0.5 ? 'deathA' : 'deathB', { hold: true });
    this.view.setTalking(false); this.view.lookAt(null);
  }
}
/** [name, speed, loop, layer, hold] as sent in an animation event. */
export function playSent(v: ActorView, e: unknown[]) {
  const [name, speed, loop, upper, hold] = arr(e, 5);
  const n = str(name, 20);
  if (!n) { v.stop(0.15); return; }
  try { v.play(n as AnimName, { speed: num(speed, 0.05, 8, 1), loop: loop === 1, layer: upper === 1 ? 'upper' : 'full', hold: hold === 1, fade: 0.1 }); } catch { /* an animation this body does not have */ }
}
