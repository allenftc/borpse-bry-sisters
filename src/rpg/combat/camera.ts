import * as THREE from 'three';
import type { Combatant, Ctx } from '../core/types';
import type { Kenji } from './player';
import { shakeState } from './vfx';

const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Third-person spring arm: orbit, shoulder aim, lock-on, recoil and shake. */
export class CameraRig {
  target: Combatant | null = null;
  /** Direction the camera looks (unit), updated every frame. */
  dir = new THREE.Vector3(0, 0, 1);
  private pivot = new THREE.Vector3();
  private dist = 4.6;
  private want = 4.6;
  private side = 0.25;
  private fov = 62;
  private kickP = 0;
  private kickY = 0;
  private flick = 0;
  private lost = 0;
  private t = 0;
  private ready = false;
  private back = new THREE.Vector3();
  private v = new THREE.Vector3();
  constructor(private p: Kenji) {}

  snap() { this.ready = false; this.target = null; }
  recoil(up: number, sideways: number) { this.kickP += up; this.kickY += sideways; }

  /** Mouse/stick look. Runs before movement so input never feels a frame late. */
  look(dt: number, ctx: Ctx) {
    const p = this.p, i = ctx.input;
    let s = 0.0023 * i.sensitivity * (p.aiming ? 0.62 : 1);
    if (p.aiming && i.device !== 'keyboard') s *= this.friction(ctx);
    const lx = i.lookX * s, ly = i.lookY * s * (i.invertY ? -1 : 1);
    if (!p.locked && !i.blocked) {
      if (this.target) {
        // a hard flick hops to the next target that way
        this.flick = damp(this.flick, 0, 6, dt) + i.lookX;
        if (Math.abs(this.flick) > 140) { this.switch(Math.sign(this.flick)); this.flick = 0; }
        p.camPitch = clamp(p.camPitch - ly * 0.4, -1.2, 1.15);
      } else {
        p.camYaw = wrap(p.camYaw - lx);
        p.camPitch = clamp(p.camPitch - ly, -1.35, 1.25);
      }
      if (i.wheel) this.want = clamp(this.want + i.wheel * 0.5, 2.8, 7.5);
      if (i.pressed('lock')) this.toggle();
    }
    if (this.target) this.track(dt, ctx);
    this.dir.set(Math.sin(p.camYaw) * Math.cos(p.camPitch), Math.sin(p.camPitch), Math.cos(p.camYaw) * Math.cos(p.camPitch));
  }
  /** Sticky aim for pads and touch: slow down over targets. */
  private friction(ctx: Ctx) {
    const c = this.best(ctx, 0.07, 45);
    return c ? 0.55 : 1;
  }
  private score(c: Combatant, out: { a: number; d: number; side: number }) {
    const cam = this.p.ctx.camera.position;
    const dx = c.pos.x - cam.x, dy = c.pos.y + c.height * 0.55 - cam.y, dz = c.pos.z - cam.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    out.a = Math.acos(clamp((dx * this.dir.x + dy * this.dir.y + dz * this.dir.z) / d, -1, 1));
    out.d = d;
    out.side = wrap(Math.atan2(dx, dz) - this.p.camYaw);
  }
  /** Hostile closest to the crosshair inside an angle. */
  best(ctx: Ctx, maxAngle: number, range: number, skip: Combatant | null = null, sideSign = 0): Combatant | null {
    let best: Combatant | null = null, bs = 1e9;
    const o = this.scratch;
    for (const c of ctx.combat.combatants) {
      if (c === this.p || c === skip || !c.alive || !ctx.combat.isHostile(this.p, c)) continue;
      if (c.pos.distanceToSquared(this.p.pos) > range * range) continue;
      this.score(c, o);
      if (o.a > maxAngle || (sideSign && Math.sign(-o.side) !== sideSign)) continue;
      const s = o.a * 12 + o.d * 0.18 - (c.isBoss ? 1 : 0);
      if (s >= bs) continue;
      this.v.set(c.pos.x, c.pos.y + c.height * 0.7, c.pos.z);
      if (!ctx.physics.los(ctx.camera.position, this.v)) continue;
      bs = s;
      best = c;
    }
    return best;
  }
  private scratch = { a: 0, d: 0, side: 0 };
  toggle() {
    const ctx = this.p.ctx;
    if (this.target) { this.target = null; return; }
    this.target = this.best(ctx, 1, 30);
    this.lost = 0;
    if (this.target) ctx.audio.sfx('lock', { volume: 0.4 });
    else { this.p.camYaw = this.p.yaw; }
  }
  private switch(sign: number) {
    const n = this.best(this.p.ctx, 1.3, 30, this.target, sign);
    if (n) { this.target = n; this.p.ctx.audio.sfx('lock', { volume: 0.4, pitch: 1.15 }); }
  }
  private track(dt: number, ctx: Ctx) {
    const p = this.p, t = this.target!;
    if (!t.alive || t.pos.distanceTo(p.pos) > 38) {
      this.target = t.alive ? null : this.best(ctx, 1.1, 22, t);
      return;
    }
    this.v.set(t.pos.x, t.pos.y + t.height * 0.6, t.pos.z);
    this.lost = ctx.physics.los(ctx.camera.position, this.v) ? 0 : this.lost + dt;
    if (this.lost > 3) { this.target = null; return; }
    const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, d = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz), pitch = clamp(Math.atan2(t.pos.y + t.height * 0.5 - p.pos.y - 1.9, Math.max(2, d)) - 0.06, -0.7, 0.5);
    const k = 1 - Math.exp(-dt * (p.aiming ? 14 : 8));
    if (d > 0.8) p.camYaw = wrap(p.camYaw + wrap(yaw - p.camYaw) * k);
    p.camPitch += (pitch - p.camPitch) * k * 0.7;
  }

  /** Place the camera after everyone has moved. */
  place(dt: number, ctx: Ctx) {
    const p = this.p, cam = ctx.camera;
    this.t += dt;
    const sneak = p.sneaking || p.mode === 'slide' ? 0.35 : 0;
    const h = 1.42 - sneak;
    this.v.set(p.pos.x, p.pos.y + h, p.pos.z);
    if (!this.ready || this.pivot.distanceToSquared(this.v) > 100) { this.pivot.copy(this.v); this.ready = true; this.dist = this.want; }
    else {
      const k = 1 - Math.exp(-dt * 24), ky = 1 - Math.exp(-dt * (p.grounded ? 13 : 20));
      this.pivot.x += (this.v.x - this.pivot.x) * k;
      this.pivot.z += (this.v.z - this.pivot.z) * k;
      this.pivot.y += (this.v.y - this.pivot.y) * ky;
    }
    const sp = Math.hypot(p.vel.x, p.vel.z);
    const aim = p.aiming;
    const wantD = aim ? 2.05 : this.want + (this.target ? 0.7 : 0) + clamp((sp - 8) * 0.06, 0, 0.9) + (p.mode === 'slam' ? 0.8 : 0);
    this.side = damp(this.side, aim ? 0.62 : this.target ? 0.5 : 0.22, 12, dt);
    this.fov = damp(this.fov, aim ? (p.zoom ? 40 : 48) : 62 + clamp((sp - 7.5) * 1.1, 0, 9), aim ? 16 : 7, dt);
    this.kickP = damp(this.kickP, 0, 9, dt);
    this.kickY = damp(this.kickY, 0, 9, dt);
    const yaw = p.camYaw + this.kickY, pitch = clamp(p.camPitch + this.kickP, -1.4, 1.35);
    this.dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    // shoulder first, then the arm, each stopped by walls
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);
    this.back.set(rx, 0, rz);
    const sd = Math.min(this.side, Math.max(0, ctx.physics.raycast(this.pivot, this.back, this.side + 0.25) - 0.25));
    const o = this.v.copy(this.pivot).addScaledVector(this.back, sd);
    this.back.copy(this.dir).negate();
    const hit = Math.max(0.45, ctx.physics.raycast(o, this.back, wantD + 0.25) - 0.25);
    const d = Math.min(wantD, hit);
    this.dist = d < this.dist ? damp(this.dist, d, 30, dt) : damp(this.dist, d, 5, dt);
    if (this.dist > hit) this.dist = hit;
    cam.position.copy(o).addScaledVector(this.back, this.dist);
    const g = ctx.physics.heightAt(cam.position.x, cam.position.z) + 0.25;
    if (cam.position.y < g) cam.position.y = g;
    cam.lookAt(this.back.copy(o).addScaledVector(this.dir, 30));
    // shake: squared trauma, smooth noise, mostly rotation
    const tr = shakeState.trauma;
    if (tr > 0) {
      const a = tr * tr * p.shakeScale, t = this.t * 31;
      cam.rotateZ(Math.sin(t * 1.3 + 2) * 0.045 * a);
      cam.rotateX(Math.sin(t * 1.7) * 0.035 * a);
      cam.rotateY(Math.sin(t * 1.1 + 5) * 0.035 * a);
      shakeState.trauma = Math.max(0, tr - dt * shakeState.decay);
    }
    if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    // don't film the inside of a pig
    p.view?.setOpacity?.(clamp((this.dist - 0.55) / 0.7, 0.12, 1) * (p.invisible ? 0.28 : 1));
  }
}
