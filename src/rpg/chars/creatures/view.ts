import * as THREE from 'three';
import type { ActorView, AnimName, AttachSlot } from '../../core/types';
import { clamp01, PI, sm, type Blueprint, type V3 } from './kit';
import { lamps } from '../../world/lamps';
import { peltMaterial, type PeltMaterial } from './pelt';
import { surfaceMaterial, tickSurfaces, type SurfMaterial } from './surface';

/** What a creature is: its model, its procedural animation and how it goes down. */
export interface Species {
  build(variant: number): Blueprint;
  /** Variant picked from a seed; each variant's geometry is built once. */
  variants?: number;
  anim(v: CreatureView, dt: number): void;
  /** Nominal seconds per action (default 1). Attacks land at 45 % of the clip, like everyone else's. */
  dur?: Partial<Record<AnimName, number>>;
  death: 'fall' | 'apart' | 'burst' | 'melt';
  /** Joint smoothing rate; low = rubbery, high = robotic. */
  stiff?: number;
  slots?: Partial<Record<AttachSlot, [string, V3]>>;
  scale?: number;
  /** Per-instance material setup. */
  setup?(v: CreatureView, seed: number): void;
}
const LOOPS = new Set<AnimName>(['idle', 'idleB', 'combatIdle', 'combatIdle2H', 'walk', 'run', 'sprint', 'walkBack', 'strafeL', 'strafeR', 'sneak', 'crouch', 'jumpLoop', 'glide', 'atk2H_spinLoop', 'block', 'aim1H', 'aim2H', 'bowAim', 'castLong', 'lie', 'sit', 'work', 'hammer', 'dig', 'fish', 'talk', 'dance', 'eat']);
const DUR: Partial<Record<AnimName, number>> = { hitA: 0.4, hitB: 0.5, blockHit: 0.3, deathA: 1.3, deathB: 1.3, knockdown: 0.8, getUp: 0.7, taunt: 1.3, cheer: 1.4, wave: 1.4, jumpStart: 0.3, jumpLand: 0.3, dodgeF: 0.5, dodgeB: 0.5, dodgeL: 0.5, dodgeR: 0.5, summon: 1.4 };
const BONE_MAT = new THREE.Matrix4();
const _v = new THREE.Vector3(), _e = new THREE.Euler();

/** Skinned creature instance driven by code. Implements the same interface as the humans. */
export class CreatureView implements ActorView {
  root = new THREE.Group();
  height: number;
  radius: number;
  mesh: THREE.Mesh;
  mat: SurfMaterial;
  peltMat: PeltMaterial | null = null;
  private pelt: THREE.Mesh | null = null;
  bones: THREE.Object3D[] = [];
  private idx: Record<string, number>;
  private rest: THREE.Vector3[];
  private tgt: Float32Array;
  private cur: Float32Array;
  private extras: THREE.Object3D[] = [];
  private held = new Map<AttachSlot, THREE.Object3D>();
  /** Seconds alive, gait phase, smoothed speed and local velocity. */
  t: number; phase = 0; speed = 0; vx = 0; vz = 0; vy = 0; grounded = true; stance = 'normal';
  /** Current action, its progress 0..1 and seconds in. */
  act: AnimName | null = null; u = 0; at = 0;
  /** Free accumulator for whirling attacks. */
  loopSpin = 0;
  talking = false; seed: number;
  lookYaw = 0; lookPitch = 0;
  private look: THREE.Vector3 | null = null;
  private lookP = new THREE.Vector3();
  private dur = 1; private loop = false; private hold = false; private rate = 1;
  private flashT = 0; private flashD = 1;
  private vis = 1; private rnds: number[] = [];

  constructor(private sp: Species, private bp: Blueprint, o: { scale?: number; seed?: number } = {}) {
    this.seed = o.seed ?? 0;
    this.t = (this.seed * 1.37) % 10;
    const sc = (o.scale ?? 1) * (sp.scale ?? 1);
    this.root.scale.setScalar(sc);
    this.height = bp.height * sc;
    this.radius = bp.radius * sc;
    this.idx = bp.idx;
    this.rest = bp.joints.map((j) => j.l);
    this.mat = surfaceMaterial();
    const geo = bp.geometry();
    const bones = bp.joints.map((j) => { const b = new THREE.Bone(); b.position.copy(j.l); b.name = j.name; return b; });
    bp.joints.forEach((j, i) => { if (j.parent >= 0) bones[j.parent].add(bones[i]); });
    this.bones = bones;
    const inv = bp.joints.map((j) => new THREE.Matrix4().makeTranslation(-j.w.x, -j.w.y, -j.w.z));
    const sk = new THREE.SkinnedMesh(geo, this.mat);
    sk.add(bones[0]);
    sk.bind(new THREE.Skeleton(bones, inv), BONE_MAT);
    sk.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, bp.height / 2, 0), Math.max(bp.height, geo.boundingSphere!.radius) * 1.25);
    sk.castShadow = true;
    sk.receiveShadow = true;
    this.mesh = sk;
    this.root.add(sk);
    if (bp.pelt) {
      const pm = (this.peltMat = peltMaterial()), pk = new THREE.SkinnedMesh(bp.pelt.geometry(), pm);
      pk.bind(sk.skeleton, BONE_MAT);
      pk.boundingSphere = sk.boundingSphere;
      pk.castShadow = pk.receiveShadow = true;
      this.root.add(pk);
      this.pelt = pk;
    }
    for (const e of bp.extras) { const m = e.make(); m.position.set(...e.p); bones[e.j].add(m); this.extras.push(m); }
    this.tgt = new Float32Array(bones.length * 7);
    this.cur = new Float32Array(bones.length * 7).fill(0);
    for (let i = 0; i < bones.length; i++) { this.cur[i * 7 + 6] = 1; this.rnds.push(Math.sin(i * 91.7 + this.seed) * 0.5 + 0.5); }
    sp.setup?.(this, this.seed);
    this.update(0.001);
  }
  /* ── helpers for animators ── */
  /** Add rotation to a joint. */
  r(j: string, x: number, y = 0, z = 0) { const i = this.idx[j] * 7; if (i >= 0) { this.tgt[i] += x; this.tgt[i + 1] += y; this.tgt[i + 2] += z; } }
  /** Add an offset. */
  p(j: string, x: number, y: number, z = 0) { const i = this.idx[j] * 7; if (i >= 0) { this.tgt[i + 3] += x; this.tgt[i + 4] += y; this.tgt[i + 5] += z; } }
  /** Multiply scale. */
  s(j: string, k: number) { const i = this.idx[j] * 7; if (i >= 0) this.tgt[i + 6] *= k; }
  /** Wind-up (0..1, held) and strike/recover (0..1..0) envelopes of the current action. */
  wind() { return sm(0, 0.3, this.u) * (1 - sm(0.38, 0.47, this.u)); }
  hit() { return sm(0.38, 0.46, this.u) * (1 - sm(0.6, 1, this.u)); }
  /** Smooth bump over the whole action. */
  bump() { return Math.sin(clamp01(this.u) * PI); }
  is(...n: AnimName[]) { return this.act !== null && n.includes(this.act); }
  get attacking() { const a = this.act; return a !== null && (a.startsWith('atk') || a === 'punch' || a === 'kick' || a === 'headbutt' || a === 'throw' || a.startsWith('shoot') || a === 'bowRelease'); }
  /** Opposite-phase leg pair: thigh swing and knee bend. */
  leg(hip: string, knee: string | null, off: number, amp: number, knAmp: number, dir = 1) {
    const a = this.phase + off, sw = Math.sin(a) * amp;
    this.r(hip, -sw * dir);
    if (knee) this.r(knee, Math.max(0, Math.cos(a)) * knAmp);
  }
  rnd(i: number) { return this.rnds[i % this.rnds.length]; }

  /* ── ActorView ── */
  play(name: AnimName, o: { loop?: boolean; speed?: number; fade?: number; layer?: 'full' | 'upper'; hold?: boolean } = {}): number {
    if (this.act === name && this.loop && (o.loop ?? LOOPS.has(name))) { this.rate = o.speed ?? 1; return Infinity; }
    this.act = name; this.at = 0; this.u = 0;
    this.loop = o.loop ?? LOOPS.has(name);
    this.hold = o.hold ?? (name === 'deathA' || name === 'deathB' || name === 'knockdown');
    this.rate = o.speed ?? 1;
    this.dur = this.sp.dur?.[name] ?? DUR[name] ?? 1;
    return this.loop ? Infinity : this.dur / this.rate;
  }
  stop() { this.act = null; this.u = 0; }
  locomotion(s: { vx: number; vz: number; grounded: boolean; stance?: string; vy?: number }) { this.vx = s.vx; this.vz = s.vz; this.grounded = s.grounded; this.vy = s.vy ?? 0; this.stance = s.stance ?? 'normal'; }
  private slot(s: AttachSlot): [THREE.Object3D, V3] {
    const d = this.sp.slots?.[s];
    const j = d?.[0] ?? (s in this.idx ? s : s === 'head' ? 'head' : 'body');
    return [this.bones[this.idx[j] ?? 0], d?.[1] ?? [0, 0, 0]];
  }
  attach(slot: AttachSlot, obj: THREE.Object3D | null) {
    const old = this.held.get(slot);
    if (old) { old.removeFromParent(); this.held.delete(slot); }
    if (!obj) return;
    const [b, p] = this.slot(slot);
    obj.position.set(...p);
    b.add(obj);
    this.held.set(slot, obj);
  }
  slotPos(slot: AttachSlot, out: THREE.Vector3): THREE.Vector3 {
    const [b, p] = this.slot(slot);
    b.updateWorldMatrix(true, false);
    return out.set(...p).applyMatrix4(b.matrixWorld);
  }
  /** World position of any joint (muzzles, eyes). */
  jointPos(j: string, out: THREE.Vector3, x = 0, y = 0, z = 0): THREE.Vector3 { const b = this.bones[this.idx[j] ?? 0]; b.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(b.matrixWorld); }
  flash(color: number, seconds: number) { _c.setHex(color); this.mat.u.uFlash.value.set(_c.r, _c.g, _c.b, 1); this.flashT = this.flashD = Math.max(0.02, seconds); }
  tint(color: number | null, strength = 0.6) {
    const v = this.mat.u.uTint.value;
    if (color === null) { v.w = 0; return; }
    _c.setHex(color); v.set(_c.r, _c.g, _c.b, strength);
  }
  /** Ice over (0..1): used for frozen enemies. */
  frost(a: number) { this.mat.u.uCold.value = a; }
  /** Glow multiplier for coals, cracks and lamps. */
  heat(a: number) { this.mat.u.uHeat.value = a; }
  glitch(a: number) { this.mat.u.uGlitch.value = a; }
  setOpacity(a: number) {
    if (a === this.vis) return;
    this.vis = a;
    const tr = a < 0.995;
    if (this.mat.transparent !== tr) { this.mat.transparent = tr; this.mat.needsUpdate = true; }
    this.mat.opacity = a;
    if (this.peltMat && this.pelt) { const pm = this.peltMat; if (pm.transparent !== tr) { pm.transparent = tr; pm.alphaTest = tr ? 0.2 : 0.42; pm.needsUpdate = true; } pm.opacity = a; this.pelt.visible = a > 0.01; this.pelt.castShadow = a > 0.5; }
    this.mesh.castShadow = a > 0.5;
    this.mesh.visible = a > 0.01;
    for (const e of this.extras) e.visible = a > 0.4;
  }
  setTalking(on: boolean) { this.talking = on; }
  lookAt(p: THREE.Vector3 | null) { this.look = p ? this.lookP.copy(p) : null; }

  update(dt: number) {
    this.t += dt;
    tickSurfaces(performance.now() / 1000);
    const sp = Math.hypot(this.vx, this.vz) / this.root.scale.x;
    this.speed += (sp - this.speed) * Math.min(1, dt * 9);
    this.phase += dt * this.speed * (this.vz < -0.1 ? -1 : 1);
    if (this.act) {
      this.at += dt * this.rate;
      if (this.loop) this.u = (this.at / this.dur) % 1;
      else if (this.at >= this.dur) { if (this.hold) this.u = 1; else { this.act = null; this.u = 0; } } else this.u = this.at / this.dur;
    }
    if (this.look) {
      this.root.worldToLocal(_v.copy(this.look));
      const y = Math.atan2(_v.x, _v.z), d = Math.hypot(_v.x, _v.z);
      const on = Math.abs(y) < 1.9 ? 1 : 0;
      this.lookYaw = THREE.MathUtils.clamp(y, -0.9, 0.9) * on;
      this.lookPitch = THREE.MathUtils.clamp(-Math.atan2(_v.y - this.bp.height * 0.8, Math.max(0.5, d)), -0.5, 0.5) * on;
    } else this.lookYaw = this.lookPitch = 0;
    const T = this.tgt;
    T.fill(0);
    for (let i = 6; i < T.length; i += 7) T[i] = 1;
    this.sp.anim(this, dt);
    this.overlay();
    const dead = this.is('deathA', 'deathB');
    const k = this.flying(dead) ? 1 : 1 - Math.exp(-(this.sp.stiff ?? 18) * (this.attacking ? 1.7 : 1) * dt);
    for (let i = 0; i < this.bones.length; i++) {
      const b = this.bones[i], o = i * 7, C = this.cur, r = this.rest[i];
      for (let q = 0; q < 7; q++) C[o + q] += (T[o + q] - C[o + q]) * k;
      b.rotation.copy(_e.set(C[o], C[o + 1], C[o + 2]));
      b.position.set(r.x + C[o + 3], r.y + C[o + 4], r.z + C[o + 5]);
      b.scale.setScalar(C[o + 6]);
    }
    if (this.flashT > 0) { this.flashT -= dt; this.mat.u.uFlash.value.w = Math.max(0, this.flashT / this.flashD); this.peltMat?.uFlash.value.copy(this.mat.u.uFlash.value); }
  }
  private flying(dead: boolean) { return dead && this.sp.death === 'apart'; }
  /** Reactions every creature shares. */
  private overlay() {
    const u = this.u;
    switch (this.act) {
      case 'hitA': { const k = Math.exp(-u * 4) * Math.sin(u * 9 + 0.6); this.r('root', -0.28 * k, 0.12 * k); this.p('root', 0, 0, -0.08 * k); break; }
      case 'hitB': { const k = Math.exp(-u * 3) * Math.sin(u * 8 + 0.6); this.r('root', -0.4 * k, -0.3 * k, 0.15 * k); this.p('root', 0, 0, -0.16 * k); break; }
      case 'blockHit': this.p('root', 0, 0, -0.1 * (1 - u)); break;
      case 'knockdown': case 'lie': { const k = this.act === 'lie' ? 1 : sm(0, 0.45, u); this.r('root', -1.35 * k); this.p('root', 0, this.bp.radius * 0.5 * k + 0.35 * Math.sin(Math.min(1, u * 1.6) * PI) * (this.act === 'lie' ? 0 : 1), -0.15 * k); break; }
      case 'getUp': { const k = 1 - sm(0.1, 0.9, u); this.r('root', -1.35 * k); this.p('root', 0, this.bp.radius * 0.5 * k); break; }
      case 'jumpLand': this.p('root', 0, -0.08 * this.bump()); break;
      case 'dodgeL': case 'dodgeR': this.r('root', 0, 0, (this.act === 'dodgeL' ? -1 : 1) * 0.45 * this.bump()); break;
      case 'dodgeF': case 'dodgeB': this.r('root', (this.act === 'dodgeF' ? 1 : -1) * 0.4 * this.bump()); this.p('root', 0, 0.18 * this.bump()); break;
      case 'deathA': case 'deathB': this.die(u); break;
      default:
    }
  }
  private die(u: number) {
    const st = this.sp.death, h = this.bp.height;
    if (st === 'fall') {
      const k = u < 0.55 ? sm(0, 0.55, u) ** 2 : 1, side = this.act === 'deathA' ? 1 : -1;
      this.r('root', -0.15 * Math.sin(u * 6), 0, side * 1.5 * k); this.p('root', 0, this.bp.radius * 0.55 * k + (u > 0.55 ? Math.abs(Math.sin((u - 0.55) * 14)) * 0.06 * (1 - u) : 0));
    } else if (st === 'apart') {
      const t = u * 1.3;
      this.r('root', -0.7 * sm(0, 0.5, u)); this.heat(Math.max(0, 1 - u * 1.4));
      for (let i = 1; i < this.bones.length; i++) {
        const o = i * 7, T = this.tgt, r1 = this.rnd(i) - 0.5, r2 = this.rnd(i + 3) - 0.5, j = this.bp.joints[i];
        const vy = 2.2 + this.rnd(i + 5) * 2.6, y = vy * t - 7 * t * t, floor = -j.w.y + 0.12;
        T[o + 3] += r1 * 2.6 * Math.min(t, 0.9); T[o + 4] += Math.max(floor, y); T[o + 5] += r2 * 2.6 * Math.min(t, 0.9);
        const sp = y > floor ? t : Math.min(t, 0.8); T[o] += r2 * 7 * sp; T[o + 2] += r1 * 7 * sp;
      }
    } else if (st === 'burst') {
      const k = 1 + Math.sin(Math.min(1, u * 5) * PI * 0.5) * 0.28; this.s('root', u < 0.16 ? k : Math.max(0.001, 1 - sm(0.16, 0.3, u)));
    } else {
      const k = sm(0, 0.9, u); this.s('root', 1 - 0.75 * k); this.p('root', 0, -h * 0.12 * k); this.r('root', 0, k * 2.5, 0.2 * Math.sin(u * 20) * (1 - u)); if (u > 0.5) this.setOpacity(1 - sm(0.5, 1, u));
    }
  }
  /** Back to factory state, for pooling. */
  reset() {
    this.act = null; this.u = 0; this.loop = false; this.speed = 0; this.vx = this.vz = 0; this.cur.fill(0); for (let i = 6; i < this.cur.length; i += 7) this.cur[i] = 1;
    this.mat.u.uFlash.value.w = 0; this.mat.u.uTint.value.w = 0; this.frost(0); this.heat(1); this.glitch(0); this.setOpacity(1); this.look = null; this.talking = false;
    this.sp.setup?.(this, this.seed);
  }
  dispose() {
    this.root.removeFromParent();
    this.mat.dispose();
    this.peltMat?.dispose();
    (this.mesh as THREE.SkinnedMesh).skeleton.dispose();
    for (const e of this.extras) e.traverse((m) => { lamps.delete(m); if ((m as THREE.Mesh).geometry) (m as THREE.Mesh).geometry.dispose(); });
  }
}
const _c = new THREE.Color();
