import * as THREE from 'three';
import type { ActorView, AnimName, AttachSlot, CharId } from '../core/types';
import { anims, FPS, loadChar, ready, type CharData } from './data';
import { material, type Extra } from './materials';
import { chopsticks, dinnerFork, disposeProp, jamana } from './props';
import { copyPose, mix, NB, newPose, sample, upperMask, type Pose } from './pose';

type Stance = 'normal' | 'combat' | 'combat2H' | 'aim' | 'sneak';
interface Action { name: AnimName; t: number; speed: number; loop: boolean; hold: boolean; dur: number; fade: number }

/** Clips that end lying down stay down until something else plays. */
const STAYS = new Set<AnimName>(['deathA', 'deathB', 'knockdown', 'lie']);
/** Empty hands make fists here. */
const FISTS = new Set<AnimName>(['punch', 'kick', 'headbutt', 'combatIdle', 'combatIdle2H', 'taunt', 'block', 'blockHit', 'dance', 'cheer', 'atkDual_chop', 'atkDual_slice', 'atkDual_stab']);
/** Acrobatics made by turning the whole body while a clip plays: [clip, tuck 0..1, turns forwards, turns sideways, turns about the spine]. */
const TRICKS: Partial<Record<AnimName, [clip: AnimName, tuck: number, x: number, z: number, y: number]>> = {
  dodgeF: ['dodgeF', 1, 1, 0, 0], dodgeB: ['dodgeB', 1, -1, 0, 0], dodgeL: ['dodgeL', 1, 0, -1, 0], dodgeR: ['dodgeR', 1, 0, 1, 0],
  corkscrew: ['castRaise', 0, 0, 0, 2], cyclone: ['atk2H_spinLoop', 0.12, 0, 0, 3], tailwhip: ['kick', 0.25, 0, 0, 1], flop: ['jumpLoop', -1, 0.24, 0, 0],
};
const SLOTS: AttachSlot[] = ['handR', 'handL', 'back', 'hip', 'head'];
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, smooth = THREE.MathUtils.smoothstep;
const L = newPose(), A = newPose(), B = newPose(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), M = new THREE.Matrix4(), ID = new THREE.Matrix4();
const HQ = new THREE.Quaternion(), TURN = new THREE.Quaternion(), HP = new THREE.Vector3(), U = new THREE.Vector3(), OUT = new THREE.Vector3(), DIR = new THREE.Vector3();
const QP = new THREE.Quaternion(), MP = new THREE.Matrix4();
let MASK: Float32Array | null = null;
/** Shared by all actors, set once per frame by chars.ts. */
export const view = { cam: null as THREE.Camera | null, lodScale: 1 };
const camPos = new THREE.Vector3();

/** Soft red bloom in front of cursed eyes. */
let haloMat: THREE.SpriteMaterial | null = null;
function halo(): THREE.Sprite {
  if (!haloMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,235,230,1)'); r.addColorStop(0.16, 'rgba(255,120,110,.9)'); r.addColorStop(0.4, 'rgba(255,20,24,.4)'); r.addColorStop(1, 'rgba(255,0,10,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    haloMat = new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  }
  return new THREE.Sprite(haloMat);
}

interface Solid { bone: number; c: THREE.Vector3; r: number; at: THREE.Vector3 }
const SOLIDS = new Map<CharData, { bone: number; c: THREE.Vector3; r: number }[]>();
/** Head, chest and belly as balls, measured from the model. */
function solids(d: CharData): Solid[] {
  let l = SOLIDS.get(d);
  if (!l) {
    l = [{ bone: d.index.head, c: new THREE.Vector3(d.head[0], d.head[1], d.head[2]), r: d.headh * 0.47 }];
    const y = (n: string) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(d.inv[d.index[n]]).invert()).y;
    const lo = y('hips'), hi = y('chest');
    l.push({ bone: d.index.neck, c: new THREE.Vector3(0, y('neck'), d.head[2] * 0.4), r: d.headh * 0.3 });
    for (const [bone, at] of [['hips', lo + (hi - lo) * 0.25], ['chest', hi]] as const) {
      let z0 = 1e9, z1 = -1e9;
      for (const p of d.parts) {
        if (p.name !== 'cloth' && p.name !== 'skin') continue;
        const a = p.lods[0].attributes.position;
        for (let i = 0; i < a.count; i++) if (Math.abs(a.getY(i) - at) < 0.05 * d.height && Math.abs(a.getX(i)) < 0.05 * d.height) { const z = a.getZ(i); if (z < z0) z0 = z; if (z > z1) z1 = z; }
      }
      if (z1 > z0) l.push({ bone: d.index[bone], c: new THREE.Vector3(0, at, (z0 + z1) / 2), r: Math.min((z1 - z0) / 2, 0.2 * d.height) });
    }
    SOLIDS.set(d, l);
  }
  return l.map((s) => ({ ...s, at: new THREE.Vector3() }));
}
interface Rod { a: number; b: number; r: number }
const RODS = new WeakMap<THREE.Object3D, Rod | null>();
/** The long thin part of something held, along the grip's +Y; null for guns, shields and empty hands. */
function rodOf(o: THREE.Object3D): Rod | null {
  // gear swaps what is inside a fixed holder
  const k = o.children.length === 1 && !(o as THREE.Mesh).isMesh ? o.children[0] : o;
  let r = RODS.get(k);
  if (r === undefined) {
    const box = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4();
    k.traverse((q) => {
      const g = (q as THREE.Mesh).geometry;
      if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      m.identity();
      for (let p: THREE.Object3D | null = q; p; p = p === o ? null : p.parent) { p.updateMatrix(); m.premultiply(p.matrix); }
      box.union(b.copy(g.boundingBox!).applyMatrix4(m));
    });
    const s = box.getSize(new THREE.Vector3()), side = Math.max(s.x, s.z);
    r = !box.isEmpty() && s.y > 0.25 && s.y > side * 1.8 ? { a: Math.min(0, box.min.y), b: Math.max(0, box.max.y), r: Math.min(0.06, side * 0.3) } : null;
    RODS.set(k, r);
  }
  return r;
}

/** Nearest body when somebody's own file cannot be had. */
const standIn = (id: string) => (id === 'kebabking' ? 'allen' : id.startsWith('guard') || id === 'shawarma' ? 'guard' : 'kingger');

/** Animated person. Usable straight away; the mesh appears when its file has loaded. */
export class HumanActor implements ActorView {
  readonly root = new THREE.Group();
  height: number; radius: number;
  /** 1 = Charig's curse in full swing, 0 = cured. */
  curse = 1;
  private data: CharData | null = null;
  private body = new THREE.Group();
  private bones: THREE.Bone[] = [];
  private map: number[] = [];
  private mats: THREE.MeshStandardMaterial[] = [];
  private extra: Extra[] = [];
  private meshes: THREE.SkinnedMesh[] = [];
  private skel: THREE.Skeleton | null = null;
  private slots = {} as Record<AttachSlot, THREE.Group>;
  private held = {} as Partial<Record<AttachSlot, THREE.Object3D>>;
  /** Props the character brings along until something else is put in that hand. */
  private own: THREE.Object3D[] = [];
  private full: Action | null = null;
  private upper: Action | null = null;
  private pose: Pose = newPose();
  private snap: Pose = newPose();
  private snapT = 0; private snapD = 1;
  private posed = false;
  private loco = { vx: 0, vz: 0, grounded: true, stance: 'normal' as Stance, vy: 0 };
  private vx = 0; private vz = 0; private ph = Math.random(); private idleT = Math.random() * 3; private air = 0;
  private w = { combat: 0, combat2H: 0, aim: 0, sneak: 0 };
  private curlR = 0.2; private curlL = 0.2;
  private flashT = 0; private flashD = 1; private flashC = new THREE.Color(); private tintC = new THREE.Color(0); private tintK = 0;
  private opacity = 1; private talking = false; private mouth = 0; private blinkT = Math.random() * 4; private talkT = 0;
  private look: THREE.Vector3 | null = null; private yaw = 0; private pitch = 0;
  private halos: THREE.Sprite[] = [];
  private spring = { x: 0, z: 0, vx: 0, vz: 0, lx: 0, ly: 0, lz: 0, init: false };
  private minLod: number; private lod = -1; private skip = 0; private acc = 0; private gone = false;

  constructor(readonly id: CharId, file: string, o: { scale?: number; lod?: boolean; seed?: number; height: number }) {
    const s = o.scale ?? 1;
    this.height = o.height * s; this.radius = (0.13 * o.height + 0.12) * s;
    this.minLod = o.lod ? 1 : 0;
    this.root.name = id; this.body.scale.setScalar(s); this.root.add(this.body);
    const y = { handR: 0.45, handL: 0.45, back: 0.68, hip: 0.5, head: 1 };
    for (const k of SLOTS) { const g = (this.slots[k] = new THREE.Group()); g.position.set(k === 'handR' ? -0.3 : k === 'handL' ? 0.3 : 0, y[k] * o.height, k === 'back' ? -0.15 : 0); this.body.add(g); g.visible = false; }
    if (id === 'allen') { this.own = [dinnerFork(), chopsticks()]; this.attach('handR', this.own[0]); this.attach('handL', this.own[1]); }
    const d = ready.get(file);
    if (d) this.setup(d); else loadChar(file).catch(() => loadChar(standIn(file)).then((c) => { this.body.scale.multiplyScalar(o.height / c.height); return c; }))
      .then((c) => { if (!this.gone) this.setup(c); }).catch((e) => console.error(`[chars] ${file}`, e));
  }

  private setup(d: CharData) {
    this.data = d;
    const s = this.body.scale.x;
    this.height = d.height * s; this.radius = d.radius * s;
    this.bones = d.bones.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(d.offset, i * 3); return b; });
    d.parent.forEach((p, i) => (p < 0 ? this.body : this.bones[p]).add(this.bones[i]));
    this.skel = new THREE.Skeleton(this.bones, d.inv);
    this.map = anims.bones.map((n) => d.index[n]);
    MASK ??= upperMask();
    for (const p of d.parts) {
      const { m, x } = material(p.name, d), me = new THREE.SkinnedMesh(p.lods[0], m);
      me.castShadow = p.name === 'cloth'; me.receiveShadow = true;
      if (me.castShadow) {
        me.onBeforeShadow = (_r, _o, _c, _s, g) => { const r = d.caster[p.lods.indexOf(g)]; if (r) g.setDrawRange(r.start, r.count); };
        me.onAfterShadow = (_r, _o, _c, _s, g) => { const r = d.caster[p.lods.indexOf(g)]; if (r) g.setDrawRange(0, r.start); };
      }
      me.boundingSphere = p.lods[0].boundingSphere!; me.boundingBox = p.lods[0].boundingBox!;
      me.bind(this.skel, ID); me.updateMorphTargets(); me.userData.part = p;
      this.meshes.push(me); this.mats.push(m); this.extra.push(x); this.body.add(me);
    }
    if (d.glow) for (const e of ['eyeL', 'eyeR']) { const h = halo(); h.position.z = d.headh * 0.08; this.bones[d.index[e]].add(h); this.halos.push(h); }
    this.placeSlots(d);
    if (this.id === 'kian') jamana(this.bones, d);
    this.solid = solids(d);
    this.setOpacity(this.opacity);
    this.acc = 0.001; this.step(0);
  }

  /** Hands: +Y out of the thumb side (blades), +Z over the knuckles (barrels, edges). Back: +Y up, +Z away. Hip (left): +Y down and back. Head: crown. */
  private placeSlots(d: CharData) {
    const at = (k: AttachSlot, bone: string, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, p: THREE.Vector3) => { const g = this.slots[k]; this.bones[d.index[bone]].add(g); g.position.copy(p); g.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)); g.visible = true; };
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), H = d.height;
    for (const s of ['R', 'L'] as const) {
      const sg = s === 'L' ? 1 : -1, f = d.index['fingA' + s] * 3, palm = v(d.offset[f] * 0.94, d.offset[f + 1] * 0.5 - 0.017 * H ** 0.5, 0.004);
      at(s === 'R' ? 'handR' : 'handL', 'hand' + s, v(0, sg, 0), v(0, 0, 1), v(sg, 0, 0), palm);
    }
    at('back', 'chest', v(-1, 0, 0), v(0, 1, 0), v(0, 0, -1), v(0, 0.02 * H, -0.085 * H));
    at('hip', 'hips', v(1, 0, 0), v(0, -0.94, -0.342), v(0, 0.342, -0.94), v(0.12 * H, 0.03 * H, 0));
    const hb = d.index.head, top = v(0, d.head[1] + d.headh * 0.42, d.head[2]), hp = V.set(0, 0, 0);
    for (let i = hb; i >= 0; i = d.parent[i]) hp.add(W.fromArray(d.offset, i * 3));
    at('head', 'head', v(1, 0, 0), v(0, 1, 0), v(0, 0, 1), top.sub(hp));
  }

  play(name: AnimName, o: { loop?: boolean; speed?: number; fade?: number; layer?: 'full' | 'upper'; hold?: boolean } = {}): number {
    const c = anims.clips[TRICKS[name]?.[0] ?? name];
    if (!c) return 0.6;
    const speed = o.speed ?? 1, loop = o.loop ?? (name in TRICKS ? false : c.loop), fade = o.fade ?? 0.12, dur = (c.n - 1) / FPS;
    const a: Action = { name, t: 0, speed, loop, hold: o.hold ?? STAYS.has(name), dur, fade };
    this.blendFrom(fade);
    if (o.layer === 'upper') this.upper = a; else { this.full = a; this.upper = null; }
    return loop ? Infinity : dur / Math.max(0.01, speed);
  }
  stop(fade = 0.18) { if (this.full || this.upper) this.blendFrom(fade); this.full = this.upper = null; }
  private blendFrom(t: number) { if (!this.posed || t <= 0) return; copyPose(this.snap, this.pose); this.snapT = this.snapD = t; }

  locomotion(s: { vx: number; vz: number; grounded: boolean; stance?: Stance; vy?: number }) {
    const l = this.loco; l.vx = s.vx; l.vz = s.vz; l.grounded = s.grounded; l.stance = s.stance ?? 'normal'; l.vy = s.vy ?? 0;
  }

  attach(slot: AttachSlot, obj: THREE.Object3D | null) {
    const old = this.held[slot];
    if (old) this.slots[slot].remove(old);
    if (obj) { this.held[slot] = obj; this.slots[slot].add(obj); } else delete this.held[slot];
  }
  slotPos(slot: AttachSlot, out: THREE.Vector3) { return this.slots[slot].getWorldPosition(out); }

  flash(color: number, seconds: number) { this.flashC.set(color); this.flashT = this.flashD = Math.max(0.01, seconds); this.applyTint(); }
  tint(color: number | null, strength = 0.35) { this.tintK = color === null ? 0 : strength; if (color !== null) this.tintC.set(color); this.applyTint(); }
  private applyTint() {
    const f = this.flashT > 0 ? (this.flashT / this.flashD) * 0.75 : 0;
    for (const m of this.mats) { m.emissive.copy(this.tintC).multiplyScalar(this.tintK * (1 - f)); m.emissive.r += this.flashC.r * f; m.emissive.g += this.flashC.g * f; m.emissive.b += this.flashC.b * f; }
  }
  setOpacity(a: number) {
    this.opacity = a;
    for (const m of this.mats) { const t = a < 0.999; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = a; }
    for (const m of this.meshes) { m.visible = a > 0.01; m.castShadow = a > 0.5 && m.userData.part.name === 'cloth'; }
  }
  setTalking(on: boolean) { this.talking = on; }
  lookAt(p: THREE.Vector3 | null) { this.look = p; }

  update(dt: number) {
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt); this.applyTint(); }
    if (!this.data) return;
    this.acc += dt;
    let rate = 1;
    if (view.cam) {
      const d = camPos.setFromMatrixPosition(view.cam.matrixWorld).distanceTo(this.root.position) / Math.max(0.6, this.body.scale.x) / view.lodScale;
      const l = Math.max(this.minLod, d < 9 ? 0 : d < 26 ? 1 : 2);
      // heroes seen close keep full detail even when created as crowd
      const want = this.minLod && d < 5 ? 0 : l;
      if (want !== this.lod) { this.lod = want; for (const m of this.meshes) m.geometry = m.userData.part.lods[want]; }
      rate = d > 90 ? 6 : d > 45 ? 3 : d > 26 ? 2 : 1;
    } else if (this.lod < 0) this.lod = 0;
    if (++this.skip < rate) return;
    this.skip = 0;
    const t = this.acc; this.acc = 0;
    this.step(t);
  }

  private step(dt: number) {
    const C = anims.clips, d = this.data!, l = this.loco, leg = d.leg * this.body.scale.x, k = 1 - Math.exp(-dt * 11);
    this.vx += (l.vx - this.vx) * k; this.vz += (l.vz - this.vz) * k;
    for (const s of ['combat', 'combat2H', 'aim', 'sneak'] as const) this.w[s] = damp(this.w[s], l.stance === s ? 1 : 0, 10, dt);
    const sp = Math.hypot(this.vx, this.vz), move = smooth(sp, 0.08, 0.55), w = this.w;
    this.idleT += dt;
    // idle
    sample(C.idle, this.idleT, L);
    if (w.combat > 0.01) { sample(C.combatIdle, this.idleT, A); mix(L, A, w.combat); }
    if (w.combat2H > 0.01) { sample(C.combatIdle2H, this.idleT, A); mix(L, A, w.combat2H); }
    if (w.aim > 0.01) { sample(C.combatIdle, this.idleT, A); mix(L, A, w.aim * 0.6); }
    if (w.sneak > 0.01) { sample(C.crouch, this.idleT * 0.7, A); mix(L, A, w.sneak); }
    // gait, in step with the ground
    if (move > 0.01) {
      const natW = (C.walk.stride * leg * FPS) / (C.walk.n - 1), natR = (C.run.stride * leg * FPS) / (C.run.n - 1), natS = (C.sprint.stride * leg * FPS) / (C.sprint.n - 1);
      const run = smooth(sp, natW * 1.25, natW * 0.5 + natR * 0.55), spr = smooth(sp, natR * 1.15, natS * 1.1), f = this.vz / (sp + 1e-4), side = Math.abs(this.vx) / (sp + 1e-4);
      const stride = THREE.MathUtils.lerp(THREE.MathUtils.lerp(C.walk.stride, C.run.stride, run), C.sprint.stride, spr) * leg;
      this.ph = (this.ph + clamp(sp / stride, 0.5, 2.7) * dt) % 1;
      const P = (c: typeof C.walk) => this.ph * ((c.n - 1) / FPS);
      sample(C.walk, P(C.walk), A);
      if (run > 0.01) { sample(C.run, P(C.run), B); mix(A, B, run); }
      if (spr > 0.01) { sample(C.sprint, P(C.sprint), B); mix(A, B, spr); }
      if (f < 0.3) { sample(C.walkBack, P(C.walkBack), B); mix(A, B, smooth(-f, -0.3, 0.3)); }
      if (side > 0.35) { const c = this.vx > 0 ? C.strafeR : C.strafeL; sample(c, P(c), B); mix(A, B, smooth(side, 0.35, 0.95) * (0.35 + 0.65 * run)); }
      if (w.sneak > 0.01) { sample(C.sneak, P(C.sneak), B); mix(A, B, w.sneak); }
      // weapons stay ready on the move
      if (w.combat2H > 0.01) mix(A, L, w.combat2H * 0.8 * (1 - spr * 0.6), MASK!);
      if (w.combat > 0.01) mix(A, L, w.combat * 0.35 * (1 - run), MASK!);
      mix(L, A, move);
    }
    if (w.aim > 0.01 && !this.upper) { sample(C.aim2H, this.idleT, A); mix(L, A, w.aim, MASK!); }
    this.air = damp(this.air, l.grounded ? 0 : 1, l.grounded ? 16 : 12, dt);
    if (this.air > 0.01) { sample(C.jumpLoop, this.idleT, A); mix(L, A, this.air); }
    const P = this.pose;
    copyPose(P, L);
    const full = (this.full = this.run(this.full, dt));
    if (full) sample(C[TRICKS[full.name]?.[0] ?? full.name], full.t, P);
    const up = (this.upper = this.run(this.upper, dt));
    if (up) { sample(C[up.name], up.t, A); mix(P, A, 1, MASK!); }
    if (this.snapT > 0) { this.snapT -= dt; if (this.snapT > 0) mix(P, this.snap, smooth(this.snapT / this.snapD, 0, 1)); }
    this.posed = true;
    const b = this.bones, q = P.q, mp = this.map;
    for (let i = 0; i < NB; i++) b[mp[i]].quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]);
    b[0].position.set(d.offset[0] + P.h[0] * d.leg, d.offset[1] + P.h[1] * d.leg, d.offset[2] + P.h[2] * d.leg);
    this.details(dt, d, full, up);
    this.trick(full, d);
    if (this.lod < 2) this.clearance(dt, d);
  }

  private tricking = false;
  /** Rolls, corkscrews and belly flops. */
  private trick(a: Action | null, d: CharData) {
    const t = a ? TRICKS[a.name] : undefined, body = this.body;
    if (!a || !t) { if (this.tricking) { this.tricking = false; body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); } return; }
    this.tricking = true;
    const f = clamp(a.t / a.dur, 0, 1), flop = t[1] < 0;
    // over quickly at first, then out of it in time to run on
    const turn = flop ? smooth(f, 0, 0.35) : f < 0.9 ? 1 - Math.pow(1 - f / 0.9, 1.35) : 1;
    const tuck = flop ? 0 : t[1] * smooth(f, 0, 0.16) * (1 - smooth(f, 0.68, 0.96));
    const b = this.bones, I = d.index, X = (n: string, x: number, w: number) => { const q = b[I[n]]?.quaternion; if (q) q.slerp(Q.setFromEuler(E.set(x, 0, 0)), w); };
    const pre = (n: string, x: number, z = 0) => { const q = b[I[n]]?.quaternion; if (q) q.premultiply(Q.setFromEuler(E.set(x, 0, z))); };
    if (tuck > 0.01) {
      X('spine', 0.55, tuck); X('spine2', 0.5, tuck); X('chest', 0.4, tuck); X('neck', 0.5, tuck); X('head', 0.45, tuck);
      for (const s of ['L', 'R']) { X('thigh' + s, -2.05, tuck); X('shin' + s, 2.25, tuck); pre('arm' + s, -0.9 * tuck); }
    } else if (flop) {
      X('spine', -0.12, turn); X('spine2', -0.12, turn); X('head', -0.5, turn);
      for (const [s, g] of [['L', 1], ['R', -1]] as const) { X('thigh' + s, 0.25, turn); X('shin' + s, 0.35, turn); pre('arm' + s, 0, g * 0.9 * turn); }
    }
    // the middle of whatever shape he is in: half way up when stretched out, between head and hips when balled up
    const sc = body.scale.x, P2 = Math.PI * 2, up = d.height * 0.5, mid = sc * (up - (up - d.height * 0.33) * Math.max(0, tuck));
    HP.set(0, up, 0);
    if (tuck > 0.01) { this.local(I.head, V, d); this.local(I.hips, W, d); V.y += d.headh * 0.1; HP.lerp(V.add(W).multiplyScalar(0.5), tuck); }
    body.rotation.set(t[2] * P2 * turn, t[4] * P2 * turn, t[3] * P2 * turn);
    // turn about the middle, which drops towards the ground while tucked
    body.position.copy(HP).multiplyScalar(-sc).applyQuaternion(body.quaternion);
    body.position.y += mid;
  }
  /** Where a bone is, in the body's own frame. */
  private local(i: number, out: THREE.Vector3, d: CharData) {
    out.set(0, 0, 0);
    for (; i >= 0; i = d.parent[i]) out.applyQuaternion(this.bones[i].quaternion).add(this.bones[i].position);
    return out;
  }

  /** Round shapes standing in for head and trunk: bone, centre in bind space, radius. */
  private solid: Solid[] = [];
  private fix = { handR: new THREE.Quaternion(), handL: new THREE.Quaternion() };
  /**
   * The clips were acted by somebody slimmer with a smaller head. Turns whatever is held in the grip just far enough that
   * blades and shafts pass beside the face and belly.
   */
  private clearance(dt: number, d: CharData) {
    let ready = false;
    for (const k of ['handR', 'handL'] as const) {
      const o = this.held[k], slot = this.slots[k], base = (slot.userData.base ??= slot.quaternion.clone()) as THREE.Quaternion;
      const rod = o ? rodOf(o) : null;
      if (!rod) { if (this.fix[k].w < 0.99999) { this.fix[k].identity(); slot.quaternion.copy(base); } continue; }
      if (!ready) { ready = true; for (const s of this.solid) { const b = this.bones[s.bone]; b.updateWorldMatrix(true, false); s.at.copy(s.c).applyMatrix4(MP.multiplyMatrices(b.matrixWorld, d.inv[s.bone])); } }
      const hand = slot.parent!;
      hand.updateWorldMatrix(true, false);
      const sc = hand.getWorldScale(V).y; hand.getWorldQuaternion(HQ);
      HP.copy(slot.position).applyMatrix4(hand.matrixWorld);
      U.set(0, 1, 0).applyQuaternion(Q.multiplyQuaternions(HQ, base)); TURN.identity();
      if (rod.a > -0.3) {
        // one hand: fan it out from the clip's own angle towards straight away from the chest, and stop at the first clear one
        const ch = this.solid[this.solid.length - 1].at;
        OUT.set(HP.x - ch.x, 0, HP.z - ch.z); if (OUT.lengthSq() < 1e-6) OUT.set(0, 0, 1);
        OUT.normalize(); OUT.y = clamp(U.y, -0.5, 0.6); OUT.normalize();
        QP.setFromUnitVectors(U, OUT);
        let best = 1e9;
        for (let n = 0; n <= 10 && best > 0.004 * sc; n++) {
          Q.identity().slerp(QP, n / 10);
          DIR.copy(U).applyQuaternion(Q);
          let pen = 0;
          for (const s of this.solid) {
            const t = clamp(W.copy(s.at).sub(HP).dot(DIR), rod.a * sc, rod.b * sc);
            // what is already inside at the grip itself does not count
            const own = Math.max(0, (s.r + rod.r) * sc - HP.distanceTo(s.at));
            pen = Math.max(pen, (s.r + rod.r) * sc - W.copy(HP).addScaledVector(DIR, t).distanceTo(s.at) - own);
          }
          if (pen < best - 1e-4) { best = pen; TURN.copy(Q); }
        }
      } else for (let n = 0; n < 6; n++) {
        let worst = 0.002 * sc, ws: Solid | null = null, wt = 0;
        for (const s of this.solid) {
          // a grip inside the shape cannot be helped by turning: judge only from a little way out
          const t = clamp(W.copy(s.at).sub(HP).dot(U), rod.a * sc, rod.b * sc);
          if (Math.abs(t) < 0.05 * sc) continue;
          const pen = (s.r + rod.r) * sc - W.copy(HP).addScaledVector(U, t).distanceTo(s.at);
          if (pen > worst) { worst = pen; ws = s; wt = t; }
        }
        if (!ws) break;
        // away from the centre of the shape, seen from the nearest point of the rod
        W.copy(HP).addScaledVector(U, wt).sub(ws.at); W.addScaledVector(U, -W.dot(U));
        if (W.lengthSq() < 1e-8) W.set(0, 0, 1).applyQuaternion(HQ);
        V.copy(U).cross(W.normalize());
        Q.setFromAxisAngle(V, Math.sign(wt) * Math.min(0.7, Math.atan2(worst, Math.abs(wt)) * 1.15));
        U.applyQuaternion(Q); TURN.premultiply(Q);
      }
      // world turn -> the hand's own frame, eased so it never snaps
      Q.copy(HQ).invert().multiply(TURN).multiply(HQ);
      this.fix[k].slerp(Q, 1 - Math.exp(-dt * 26));
      slot.quaternion.multiplyQuaternions(this.fix[k], base);
    }
  }

  private run(a: Action | null, dt: number): Action | null {
    if (!a) return null;
    a.t += dt * a.speed;
    if (a.loop || a.t < a.dur) return a;
    a.t = a.dur;
    if (a.hold) return a;
    this.blendFrom(Math.max(0.14, a.fade));
    return null;
  }

  /** Everything the clips don't cover: gaze, fingers, face, ears and tail. */
  private details(dt: number, d: CharData, full: Action | null, up: Action | null) {
    const b = this.bones, I = d.index, down = full && (STAYS.has(full.name) || full.name === 'getUp');
    let ty = 0, tp = 0;
    if (this.look && !down) {
      W.copy(this.look); this.root.worldToLocal(W); W.y -= d.head[1] * this.body.scale.x;
      const y = Math.atan2(W.x, W.z), p = Math.atan2(W.y, Math.hypot(W.x, W.z));
      if (Math.abs(y) < 2.1) { ty = clamp(y, -1.1, 1.1); tp = clamp(-p, -0.55, 0.45); }
    }
    this.yaw = damp(this.yaw, ty, 7, dt); this.pitch = damp(this.pitch, tp, 7, dt);
    if (Math.abs(this.yaw) + Math.abs(this.pitch) > 0.002) {
      b[I.neck].quaternion.multiply(Q.setFromEuler(E.set(this.pitch * 0.35, this.yaw * 0.35, 0, 'YXZ')));
      b[I.head].quaternion.multiply(Q.setFromEuler(E.set(this.pitch * 0.45, this.yaw * 0.45, 0, 'YXZ')));
    }
    E.set(this.pitch * 0.25, this.yaw * 0.25, 0, 'YXZ'); b[I.eyeL].quaternion.setFromEuler(E); b[I.eyeR].quaternion.setFromEuler(E);
    const act = up ?? full, fist = act ? FISTS.has(act.name) : this.w.combat + this.w.combat2H > 0.5;
    this.curlR = damp(this.curlR, this.held.handR ? 1 : fist ? 1.08 : 0.16, 14, dt); this.curlL = damp(this.curlL, this.held.handL ? 1 : fist ? 1.08 : 0.16, 14, dt);
    for (let s = 0; s < 2; s++) {
      const S = s ? 'L' : 'R', c = s ? this.curlL : this.curlR, g = s ? -1 : 1;
      const r = (n: string, x: number, y: number, z: number) => b[I[n + S]].quaternion.setFromEuler(E.set(x, y * g, z * g, 'XYZ'));
      r('indexA', 0, 0, c * 1.05); r('indexB', 0, 0, c * 1.35); r('fingA', 0, 0, c * 1.15); r('fingB', 0, 0, c * 1.45); r('thumbA', c * 0.5, -c * 0.35, c * 0.3); r('thumbB', c * 0.25, -c * 0.7, c * 0.2);
    }
    // face
    this.blinkT -= dt;
    if (this.blinkT < -0.14) this.blinkT = 1.6 + Math.random() * 4;
    const sleep = down && full!.t > full!.dur * 0.5 ? 1 : 0, blink = Math.max(sleep, this.blinkT < 0 ? 1 - Math.abs(this.blinkT / 0.07 + 1) : 0);
    this.talkT += dt;
    const t = this.talkT, flap = this.talking ? Math.max(0, 0.45 + 0.4 * Math.sin(t * 17) + 0.35 * Math.sin(t * 11.3 + 1)) : act?.name === 'eat' ? Math.max(0, Math.sin(t * 9)) * 0.7 : 0;
    this.mouth = damp(this.mouth, flap, 26, dt);
    const curse = d.glow ? this.curse : 0;
    for (let i = 0; i < this.meshes.length; i++) {
      const inf = this.meshes[i].morphTargetInfluences, names = (this.meshes[i].userData.part.morphs as string[]);
      if (inf) for (let j = 0; j < names.length; j++) inf[j] = names[j] === 'blink' ? blink * (1 - curse) : names[j] === 'open' ? this.mouth * (1 - curse * 0.8) : names[j] === 'curse' ? curse : 0;
      this.extra[i].uGlow.value = curse * (1 + 0.12 * Math.sin(t * 5));
    }
    for (const h of this.halos) { h.visible = curse > 0.05 && this.opacity > 0.3; h.scale.setScalar(d.headh * (0.24 + 0.03 * Math.sin(t * 5)) * curse); }
    if (I.tongue) b[I.tongue].quaternion.setFromEuler(E.set(-this.spring.x * 0.5 + 0.03 * Math.sin(t * 1.7) + this.mouth * 0.06, 0, this.spring.z * 0.6 + 0.04 * Math.sin(t * 1.3)));
    if (I.tail !== undefined || I.tongue !== undefined) this.wobble(dt, I, t);
  }

  /** Springy ears, tail and tongue driven by how the body moves. */
  private wobble(dt: number, I: Record<string, number>, t: number) {
    const s = this.spring, r = this.root.position;
    if (!s.init) { s.init = true; s.lx = r.x; s.ly = r.y; s.lz = r.z; }
    const h = Math.min(0.05, Math.max(1e-3, dt)), ya = this.root.rotation.y, c = Math.cos(ya), n = Math.sin(ya), dx = clamp((r.x - s.lx) / h, -12, 12), dy = clamp((r.y - s.ly) / h, -12, 12), dz = clamp((r.z - s.lz) / h, -12, 12);
    s.lx = r.x; s.ly = r.y; s.lz = r.z;
    const f = dx * n + dz * c, l = dx * c - dz * n, bounce = Math.sin(this.ph * Math.PI * 4) * Math.min(1, Math.hypot(this.vx, this.vz) / 3) * 0.25;
    s.vx += ((f * 0.05 + dy * 0.05 + bounce - s.x) * 190 - s.vx * 11) * h; s.vz += ((l * 0.05 - s.z) * 190 - s.vz * 11) * h; s.x = clamp(s.x + s.vx * h, -0.9, 0.9); s.z = clamp(s.z + s.vz * h, -0.7, 0.7);
    if (I.tail === undefined) return;
    const twitch = Math.max(0, Math.sin(t * 0.9 + 2)) ** 24;
    this.bones[I.earL].quaternion.setFromEuler(E.set(-s.x * 0.7, 0, -s.z * 0.5 - twitch * 0.25 * Math.sin(t * 40)));
    this.bones[I.earR].quaternion.setFromEuler(E.set(-s.x * 0.7, 0, -s.z * 0.5));
    this.bones[I.tail].quaternion.setFromEuler(E.set(s.x * 0.6, s.z * 1.2 + 0.14 * Math.sin(t * 3.1), 0.25 * Math.sin(t * 2.3)));
  }

  /** The exact modelled pose, arms relaxed. */
  bind() {
    const d = this.data!; this.stand(); M.identity();
    d.bones.forEach((_, i) => { const p = d.parent[i]; W.setFromMatrixPosition(M.copy(d.inv[i]).invert()); Q.setFromRotationMatrix(M.copy(d.inv[i]).invert()); if (p >= 0) Q.premultiply(QP.setFromRotationMatrix(MP.copy(d.inv[p]))); this.bones[i].quaternion.copy(Q); if (p < 0) this.bones[i].position.copy(W); });
  }
  /** Force a rest pose with the arms hanging (portraits, reference sheets). */
  stand() { this.pose.q.fill(0); this.stop(0); this.snapT = 0; this.idleT = 0; this.step(0); }

  dispose() {
    this.gone = true;
    for (const k of SLOTS) this.attach(k, null);
    for (const o of this.own) disposeProp(o);
    for (const m of this.mats) m.dispose();
    this.skel?.dispose(); this.root.removeFromParent(); this.meshes.length = 0; this.mats.length = 0; this.data = null;
  }
}
