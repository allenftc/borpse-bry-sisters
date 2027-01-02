import * as THREE from 'three';
import { ANCHORS } from '../core/layout';
import type { Ctx, MenuId } from '../core/types';

/**
 * Camera work owned by the UI: the title fly-around, the over-the-shoulder framing for conversations and the
 * arsenal's look at Kenji. Runs after every other camera update, and always eases back to the gameplay camera.
 */
class StageCamera {
  private mode: 'none' | 'title' | 'talk' | 'loadout' = 'none';
  private w = 0;
  private t = 0;
  private hour: number | null = null;
  private from = new THREE.Vector3();
  private look = new THREE.Vector3();
  private other = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private m = new THREE.Matrix4();
  private p = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  /** Arsenal: orbit by dragging. */
  spin = 0;
  /** -1..1: shift Kenji sideways on screen to leave room for panels. */
  shift = 0;
  beginTitle(c: Ctx) { this.mode = 'title'; this.w = 1; this.t = 0; this.hour = c.gfx.hour; }
  endTitle(c: Ctx) {
    if (this.hour !== null && typeof c.gfx.hour === 'number') c.gfx.setHour(this.hour);
    this.hour = null;
    this.mode = 'none';
    this.w = 0;
  }
  /** The NPC is whatever we were prompted to use when the chat began. */
  beginTalk(c: Ctx) {
    const near = c.interact.current;
    this.mode = 'none';
    if (!near || near.pos.distanceTo(c.player.pos) > 5.5) return;
    this.other.copy(near.pos);
    this.mode = 'talk';
  }
  update(dt: number, c: Ctx, menu: MenuId) {
    if (menu === 'title' && this.mode === 'title') { this.title(dt, c); return; }
    if (menu === 'arsenal') {
      if (this.mode !== 'loadout') { this.mode = 'loadout'; this.spin = 0; }
    } else if (this.mode === 'loadout') this.mode = 'none';
    if (this.mode === 'talk' && menu !== 'dialogue' && menu !== 'shop') this.mode = 'none';
    const want = this.mode === 'talk' || this.mode === 'loadout' ? 1 : 0;
    this.w += (want - this.w) * Math.min(1, dt * 7);
    if (this.w < 0.004) { this.w = 0; return; }
    const p = c.player.pos;
    if (this.mode === 'talk') {
      // from behind Kenji's shoulder towards the speaker
      const dx = this.other.x - p.x, dz = this.other.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const fx = dx / d, fz = dz / d;
      const gy = Math.max(p.y, this.other.y);
      this.from.set(p.x - fx * 1.35 - fz * 1.05, p.y + 1.75, p.z - fz * 1.35 + fx * 1.05);
      this.look.set(this.other.x + fz * 0.35, gy + 1.32, this.other.z - fx * 0.35);
    } else if (this.mode === 'loadout') {
      const a = c.player.yaw + 0.35 + this.spin;
      const k = 3.1;
      this.from.set(p.x + Math.sin(a) * k, p.y + 1.15, p.z + Math.cos(a) * k);
      // stepping the look point sideways slides Kenji out from under the panels
      this.look.set(p.x + Math.cos(a) * this.shift, p.y + 0.78, p.z - Math.sin(a) * this.shift);
      if (c.paused && !c.coop?.active) { try { c.player.view?.update(dt); } catch { /* view not ready */ } }
    }
    // don't put the lens inside a wall or hill
    const pivot = this.p.set(p.x, p.y + 1.2, p.z);
    const dir = this.m2.copy(this.from).sub(pivot);
    const len = dir.length();
    dir.multiplyScalar(1 / (len || 1));
    const hit = c.physics.raycast(pivot, dir, len);
    if (typeof hit === 'number' && hit < len) this.from.copy(pivot).addScaledVector(dir, Math.max(0.6, hit - 0.15));
    const gy = c.world.heightAt(this.from.x, this.from.z);
    if (Number.isFinite(gy)) this.from.y = Math.max(this.from.y, gy + 0.35);
    this.m.lookAt(this.from, this.look, this.up);
    this.q.setFromRotationMatrix(this.m);
    const e = this.w * this.w * (3 - 2 * this.w);
    c.camera.position.lerp(this.from, e);
    c.camera.quaternion.slerp(this.q, e);
    c.camera.updateMatrixWorld();
  }
  private m2 = new THREE.Vector3();
  private title(dt: number, c: Ctx) {
    this.t += dt;
    const shots = TITLE_SHOTS;
    const S = 17;
    const i = Math.floor(this.t / S) % shots.length;
    const k = (this.t % S) / S;
    const s = shots[i];
    const a = s.a0 + (s.a1 - s.a0) * k;
    const r = s.r0 + (s.r1 - s.r0) * k;
    const x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r;
    const base = c.world.heightAt(s.x, s.z) || 0;
    this.from.set(x, Math.max((c.world.heightAt(x, z) || 0) + 1.6, base + s.y0 + (s.y1 - s.y0) * k), z);
    c.camera.position.copy(this.from);
    c.camera.lookAt(this.look.set(s.x, base + s.ly, s.z));
    // keep the subject right of the menu
    c.camera.rotateY(innerWidth > innerHeight ? 0.2 : 0);
    c.camera.updateMatrixWorld();
  }
  /** 0..1 dip to black around the cuts, for the title overlay. */
  cut() {
    if (this.mode !== 'title') return 0;
    const k = this.t % 17;
    return Math.max(0, 1 - k / 0.9, 1 - (17 - k) / 0.9) * (this.t < 0.9 ? 0 : 1);
  }
}
const A = ANCHORS;
const TITLE_SHOTS = [
  { x: A.farmhouse.x - 8, z: A.farmhouse.z + 12, a0: -0.55, a1: 0.35, r0: 44, r1: 38, y0: 11, y1: 7, ly: 3.5 },
  { x: A.start.x, z: A.start.z, a0: Math.PI - 0.5, a1: Math.PI + 0.35, r0: 8.5, r1: 6, y0: 2.2, y1: 1.5, ly: 1.2 },
  { x: A.barn.x + 6, z: A.barn.z + 8, a0: 1.5, a1: 0.7, r0: 30, r1: 36, y0: 5, y1: 12, ly: 4 },
];
export const stageCamera = new StageCamera();
