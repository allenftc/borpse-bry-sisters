import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Pelt, type Card } from './pelt';
import { surfaceMaterial, type Surf } from './surface';

export type V3 = [number, number, number];
export const PI = Math.PI, TAU = PI * 2;
/** Small seeded random. */
export function rng(seed: number) { let s = (seed * 9301 + 49297) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const sm = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ── geometry helpers (all centred, local Y is the grain/length axis) ── */
export const box = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const sph = (r: number, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
export const cyl = (rt: number, rb: number, h: number, seg = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const cone = (r: number, h: number, seg = 14) => new THREE.ConeGeometry(r, h, seg);
export const tor = (r: number, t: number, a = 8, b = 24, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);
export const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 12);
/** Lathe from [radius, y] pairs; pairs are smoothed unless `sharp`. */
export function lathe(pts: [number, number][], seg = 28, sharp = false): THREE.BufferGeometry {
  let v = pts.map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1]));
  if (!sharp) v = new THREE.SplineCurve(v).getPoints(pts.length * 4).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(v, seg);
}
export function tube(pts: V3[], r: number | ((t: number) => number), seg = 24, rad = 8): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(c, seg, 1, rad);
  const p = g.attributes.position, o = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, rr = typeof r === 'number' ? r : r(t);
    c.getPointAt(t, o);
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.setXYZ(k, o.x + (p.getX(k) - o.x) * rr, o.y + (p.getY(k) - o.y) * rr, o.z + (p.getZ(k) - o.z) * rr); }
  }
  g.computeVertexNormals();
  return g;
}
/** Flat fin from an outline in XY, `bend` curls it along Z. Root at y≈0, rays run up Y. */
export function fin(outline: [number, number][], th = 0.008, bend = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(...outline[0]);
  s.splineThru(outline.slice(1).map((p) => new THREE.Vector2(...p)));
  s.lineTo(...outline[0]);
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -th / 2);
  const p = g.attributes.position;
  g.computeBoundingBox();
  const h = g.boundingBox!.max.y || 1;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setZ(i, p.getZ(i) * (1.2 - t) + bend * t * t); }
  g.computeVertexNormals();
  return g;
}

interface PartOpt { p?: V3; r?: V3; s?: V3 | number; /** vertex colour tweak */ paint?: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void }
export interface JointDef { name: string; parent: number; /** rest position in model space */ w: THREE.Vector3; /** relative to the parent */ l: THREE.Vector3 }
interface Extra { j: number; make: () => THREE.Object3D; p: V3 }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _nm = new THREE.Matrix3();

/** Collects rigid parts and organic skins bound to joints and bakes them into one skinned geometry. */
export class Blueprint {
  joints: JointDef[] = [];
  idx: Record<string, number> = {};
  extras: Extra[] = [];
  height = 1.6;
  radius = 0.5;
  private P: number[] = []; private N: number[] = []; private Q: number[] = []; private QN: number[] = []; private C: number[] = []; private F: number[] = []; private SI: number[] = []; private SW: number[] = []; private I: number[] = [];
  private geo: THREE.BufferGeometry | null = null;

  constructor() { this.j('root', null, 0, 0, 0); }
  /** New joint at an offset from its parent; returns its name for chaining. */
  j(name: string, parent: string | null, x: number, y: number, z: number): string {
    const pi = parent === null ? -1 : this.idx[parent];
    const l = new THREE.Vector3(x, y, z), w = l.clone();
    if (pi >= 0) w.add(this.joints[pi].w);
    this.idx[name] = this.joints.length;
    this.joints.push({ name, parent: pi, l, w });
    return name;
  }
  /** Rigid part in joint space. */
  add(joint: string, g: THREE.BufferGeometry, s: Surf, o: PartOpt = {}): this {
    const ji = this.idx[joint], w = this.joints[ji].w;
    const sc = o.s === undefined ? 1 : o.s;
    _e.set(...(o.r ?? [0, 0, 0]));
    _q.setFromEuler(_e);
    if (typeof sc === 'number') _s.setScalar(sc); else _s.set(...sc);
    _m.compose(_v.set(...(o.p ?? [0, 0, 0])), _q, _s);
    _nm.getNormalMatrix(_m);
    const flip = _s.x * _s.y * _s.z < 0;
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, base = this.P.length / 3, c0 = new THREE.Color(s.c);
    for (let i = 0; i < p.count; i++) {
      const qx = p.getX(i) * _s.x, qy = p.getY(i) * _s.y, qz = p.getZ(i) * _s.z;
      _n.set(n.getX(i), n.getY(i), n.getZ(i));
      this.QN.push(_n.x, _n.y, _n.z);
      _n.applyMatrix3(_nm).normalize();
      _v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(_m);
      _c.copy(c0);
      o.paint?.(_v, _n, _c);
      this.P.push(_v.x + w.x, _v.y + w.y, _v.z + w.z);
      this.N.push(_n.x, _n.y, _n.z);
      this.Q.push(qx + ji * 0.37, qy + base * 0.00037, qz);
      this.C.push(_c.r, _c.g, _c.b);
      this.F.push(s.k, s.r, s.m, s.g);
      this.SI.push(ji, 0, 0, 0);
      this.SW.push(1, 0, 0, 0);
    }
    const ix = g.index;
    const cnt = ix ? ix.count : p.count;
    for (let i = 0; i < cnt; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      if (flip) this.I.push(base + a, base + c, base + b); else this.I.push(base + a, base + b, base + c);
    }
    g.dispose();
    return this;
  }
  /** Same part mirrored on both sides (x and -x). */
  pair(joints: [string, string], g: () => THREE.BufferGeometry, s: Surf, o: PartOpt = {}): this {
    const [x, y, z] = o.p ?? [0, 0, 0], [a, b, c] = o.r ?? [0, 0, 0];
    this.add(joints[0], g(), s, { ...o, p: [x, y, z], r: [a, b, c] });
    return this.add(joints[1], g(), s, { ...o, p: [-x, y, z], r: [a, -b, -c] });
  }
  pelt: Pelt | null = null;
  /** One placed feather, in joint space. */
  plume(joint: string, p: V3, n: V3, c: Card, seg = 6): this {
    const ji = this.idx[joint], w = this.joints[ji].w;
    (this.pelt ??= new Pelt()).card(new THREE.Vector3(p[0] + w.x, p[1] + w.y, p[2] + w.z), new THREE.Vector3(...n).normalize(), c, [ji, 0, 0, 0], [1, 0, 0, 0], seg);
    return this;
  }
  /** Separate object riding a joint (flames, lights). One extra draw call each. */
  extra(joint: string, p: V3, make: () => THREE.Object3D) { this.extras.push({ j: this.idx[joint], make, p }); return this; }

  /** Organic skin from blended primitives (see `Blob`). */
  skin(b: Blob, s: Surf, o: { cell: number; paint?: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => Surf | void; blend?: number; strands?: Strands; /** feathers or fur: one card per spot */ cards?: (p: THREE.Vector3, n: THREE.Vector3) => Card | null }): this {
    const m = b.mesh(o.cell), base = this.P.length / 3, c0 = new THREE.Color(s.c), nv = m.p.length / 3, k = o.blend ?? 0.05;
    const wi = new Float32Array(this.joints.length);
    const surfs: Surf[] = [];
    for (let i = 0; i < nv; i++) {
      _v.set(m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]);
      _n.set(m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]);
      _c.copy(c0);
      const s2 = o.paint?.(_v, _n, _c) ?? s;
      surfs.push(s2);
      this.P.push(_v.x, _v.y, _v.z); this.N.push(_n.x, _n.y, _n.z); this.Q.push(_v.x, _v.y, _v.z); this.QN.push(_n.x, _n.y, _n.z);
      this.C.push(_c.r, _c.g, _c.b); this.F.push(s2.k, s2.r, s2.m, s2.g);
      b.weights(_v.x, _v.y, _v.z, k, wi, this.idx);
      const b0 = [0, 0, 0, 0], w0 = [0, 0, 0, 0];
      for (let j = 0; j < wi.length; j++) {
        let w = wi[j], jj = j;
        for (let q = 0; q < 4; q++) if (w > w0[q]) { const tw = w0[q], tj = b0[q]; w0[q] = w; b0[q] = jj; w = tw; jj = tj; }
      }
      const t = w0[0] + w0[1] + w0[2] + w0[3] || 1;
      this.SI.push(...b0); this.SW.push(w0[0] / t, w0[1] / t, w0[2] / t, w0[3] / t);
    }
    for (let i = 0; i < m.i.length; i++) this.I.push(base + m.i[i]);
    if (o.strands) this.strands(base, nv, m.i, o.strands);
    if (o.cards) (this.pelt ??= new Pelt()).cover(this.P, this.N, m.i, this.SI, this.SW, base, o.cards, (x, y, z) => b.dist(x, y, z));
    return this;
  }
  /** Hair, bristles, straw: thin tapered blades rooted on a skin and weighted like it. */
  private strands(base: number, nv: number, tri: number[], o: Strands) {
    const r = rng(o.seed ?? 7), P = this.P, N = this.N, a = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), nn = new THREE.Vector3(), c = new THREE.Color();
    let made = 0;
    for (let tries = 0; tries < o.n * 6 && made < o.n; tries++) {
      const t = Math.floor(r() * (tri.length / 3)) * 3, i0 = base + tri[t], i1 = base + tri[t + 1], i2 = base + tri[t + 2];
      if (i0 >= base + nv) continue;
      let u = r(), v = r();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v;
      a.set(0, 0, 0); nn.set(0, 0, 0);
      for (const [ii, ww] of [[i0, w], [i1, u], [i2, v]]) { a.x += P[ii * 3] * ww; a.y += P[ii * 3 + 1] * ww; a.z += P[ii * 3 + 2] * ww; nn.x += N[ii * 3] * ww; nn.y += N[ii * 3 + 1] * ww; nn.z += N[ii * 3 + 2] * ww; }
      nn.normalize();
      const h = o.at(a, nn);
      if (!h || h.len <= 0 || r() > (h.p ?? 1)) continue;
      made++;
      const len = h.len * (0.65 + r() * 0.7), wid = (o.width ?? 0.006) * (0.7 + r() * 0.6);
      d.set(...h.dir).addScaledVector(nn, h.lift ?? 0.5).add(_v.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(o.mess ?? 0.35)).normalize();
      side.crossVectors(d, nn).normalize().multiplyScalar(wid);
      if (!isFinite(side.x)) continue;
      const k = P.length / 3;
      const droop = (h.droop ?? 0.25) * len;
      c.setHex(h.c).multiplyScalar(0.7 + r() * 0.6);
      const push = (x: number, y: number, z: number, t2: number) => {
        P.push(x, y, z); N.push(nn.x, nn.y, nn.z); this.Q.push(x, y, z); this.QN.push(nn.x, nn.y, nn.z);
        const sh = 0.55 + 0.6 * t2;
        this.C.push(c.r * sh, c.g * sh, c.b * sh); this.F.push(o.k ?? 17, 0.75, 0, 0);
        for (let q = 0; q < 4; q++) { this.SI.push(this.SI[i0 * 4 + q]); this.SW.push(this.SW[i0 * 4 + q]); }
      };
      push(a.x - side.x, a.y - side.y, a.z - side.z, 0); push(a.x + side.x, a.y + side.y, a.z + side.z, 0);
      const mx = a.x + d.x * len * 0.55, my = a.y + d.y * len * 0.55 - droop * 0.25, mz = a.z + d.z * len * 0.55;
      push(mx - side.x * 0.7, my - side.y * 0.7, mz - side.z * 0.7, 0.55); push(mx + side.x * 0.7, my + side.y * 0.7, mz + side.z * 0.7, 0.55);
      push(a.x + d.x * len, a.y + d.y * len - droop, a.z + d.z * len, 1);
      this.I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
    }
  }
  geometry(): THREE.BufferGeometry {
    if (this.geo) return this.geo;
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('color', f(this.C, 3));
    g.setAttribute('aQ', f(this.Q, 3)); g.setAttribute('aQN', f(this.QN, 3)); g.setAttribute('aSf', f(this.F, 4));
    if (this.joints.length > 1) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.SI), 4)); g.setAttribute('skinWeight', f(this.SW, 4)); }
    g.setIndex(this.I);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    this.P = this.N = this.Q = this.QN = this.C = this.F = this.SI = this.SW = this.I = [];
    return (this.geo = g);
  }
}
export interface Strands { n: number; width?: number; mess?: number; seed?: number; k?: number; at(p: THREE.Vector3, n: THREE.Vector3): { len: number; dir: V3; c: number; lift?: number; droop?: number; p?: number } | null }

/* ── signed-distance modelling ── */
interface Prim { t: 0 | 1 | 2; b: string; k: number; sub: boolean; a: number[]; /** inverse rotation */ r: THREE.Matrix3 | null; c: V3; bound: number }
/** Soft-blended ellipsoids, limbs and boxes turned into a smooth mesh by surface nets. Coordinates are model-space rest pose. */
export class Blob {
  prims: Prim[] = [];
  private rot(r?: V3) { return r ? new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))).transpose() : null; }
  /** Optional fine displacement in metres. */
  noise: ((x: number, y: number, z: number) => number) | null = null;
  ell(bone: string, c: V3, r: V3, k = 0.05, rot?: V3, sub = false): this { this.prims.push({ t: 0, b: bone, k, sub, a: r, r: this.rot(rot), c, bound: Math.max(...r) }); return this; }
  limb(bone: string, a: V3, b: V3, ra: number, rb: number, k = 0.04, sub = false): this { this.prims.push({ t: 1, b: bone, k, sub, a: [b[0] - a[0], b[1] - a[1], b[2] - a[2], ra, rb], r: null, c: a, bound: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + Math.max(ra, rb) }); return this; }
  box(bone: string, c: V3, h: V3, round: number, k = 0.03, rot?: V3, sub = false): this { this.prims.push({ t: 2, b: bone, k, sub, a: [h[0] - round, h[1] - round, h[2] - round, round], r: this.rot(rot), c, bound: Math.hypot(...h) }); return this; }
  private one(p: Prim, x: number, y: number, z: number): number {
    x -= p.c[0]; y -= p.c[1]; z -= p.c[2];
    if (p.r) { const e = p.r.elements, X = e[0] * x + e[3] * y + e[6] * z, Y = e[1] * x + e[4] * y + e[7] * z; z = e[2] * x + e[5] * y + e[8] * z; x = X; y = Y; }
    const a = p.a;
    if (p.t === 0) {
      const k0 = Math.sqrt((x / a[0]) ** 2 + (y / a[1]) ** 2 + (z / a[2]) ** 2), k1 = Math.sqrt((x / (a[0] * a[0])) ** 2 + (y / (a[1] * a[1])) ** 2 + (z / (a[2] * a[2])) ** 2);
      return k1 < 1e-9 ? -Math.min(a[0], a[1], a[2]) : (k0 * (k0 - 1)) / k1;
    }
    if (p.t === 1) { const l2 = a[0] * a[0] + a[1] * a[1] + a[2] * a[2], h = clamp01((x * a[0] + y * a[1] + z * a[2]) / l2); return Math.hypot(x - a[0] * h, y - a[1] * h, z - a[2] * h) - (a[3] + (a[4] - a[3]) * h); }
    const qx = Math.abs(x) - a[0], qy = Math.abs(y) - a[1], qz = Math.abs(z) - a[2];
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - a[3];
  }
  dist(x: number, y: number, z: number): number {
    let d = 1e3;
    for (const p of this.prims) {
      const q = this.one(p, x, y, z);
      if (p.sub) { const h = clamp01(0.5 - (0.5 * (d + q)) / p.k); d = d + (-q - d) * h + p.k * h * (1 - h); }
      else if (d > 900) d = q;
      else { const h = clamp01(0.5 + (0.5 * (q - d)) / p.k); d = q + (d - q) * h - p.k * h * (1 - h); }
    }
    return this.noise && Math.abs(d) < 0.15 ? d + this.noise(x, y, z) : d;
  }
  weights(x: number, y: number, z: number, k: number, out: Float32Array, idx: Record<string, number>) {
    out.fill(0);
    let lo = 1e9;
    for (const p of this.prims) if (!p.sub) { const d = this.one(p, x, y, z); if (d < lo) lo = d; }
    for (const p of this.prims) if (!p.sub) { const w = Math.exp(-(this.one(p, x, y, z) - lo) / k); if (w > 0.03) { const j = idx[p.b]; if (w > out[j]) out[j] = w; } }
  }
  mesh(h: number): { p: number[]; n: number[]; i: number[] } {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of this.prims) if (!p.sub) for (let a = 0; a < 3; a++) { const e = p.t === 1 ? p.a[a] : 0, r = p.t === 1 ? Math.max(p.a[3], p.a[4]) : p.bound; lo[a] = Math.min(lo[a], p.c[a] + Math.min(0, e) - r); hi[a] = Math.max(hi[a], p.c[a] + Math.max(0, e) + r); }
    const B = 4, n = [0, 1, 2].map((a) => { lo[a] -= h * 3; return Math.ceil((hi[a] + h * 3 - lo[a]) / h / B) * B + 1; });
    const [nx, ny, nz] = n, nxy = nx * ny, F = new Float32Array(nx * ny * nz).fill(1);
    const mark = new Uint8Array(F.length);
    const half = (B * h) / 2, diag = half * 1.75 * 1.7;
    for (let k = 0; k + B < nz; k += B) for (let j = 0; j + B < ny; j += B) for (let i = 0; i + B < nx; i += B) {
      const d = this.dist(lo[0] + i * h + half, lo[1] + j * h + half, lo[2] + k * h + half);
      if (Math.abs(d) > diag) { if (d < 0) for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const q = (k + c) * nxy + (j + b) * nx + i + a; if (!mark[q]) F[q] = -1; } continue; }
      for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
        const q = (k + c) * nxy + (j + b) * nx + i + a;
        if (!mark[q]) { mark[q] = 1; F[q] = this.dist(lo[0] + (i + a) * h, lo[1] + (j + b) * h, lo[2] + (k + c) * h); }
      }
    }
    const P: number[] = [], N: number[] = [], I: number[] = [], id = new Int32Array(F.length).fill(-1);
    const off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
    const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const e = h * 0.35;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = k * nxy + j * nx + i;
      let m = 0;
      for (let c = 0; c < 8; c++) if (F[q + off[c]] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, c = 0;
      for (const [a, b] of ED) {
        if (((m >> a) & 1) === ((m >> b) & 1)) continue;
        const fa = F[q + off[a]], fb = F[q + off[b]], t = fa / (fa - fb);
        x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++;
      }
      let wx = lo[0] + (i + x / c) * h, wy = lo[1] + (j + y / c) * h, wz = lo[2] + (k + z / c) * h, gx = 0, gy = 0, gz = 0;
      for (let it = 0; it < 2; it++) {
        const d = this.dist(wx, wy, wz);
        gx = this.dist(wx + e, wy, wz) - d; gy = this.dist(wx, wy + e, wz) - d; gz = this.dist(wx, wy, wz + e) - d;
        const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
        const s = Math.max(-h * 0.5, Math.min(h * 0.5, d)); if (it === 0) { wx -= gx * s; wy -= gy * s; wz -= gz * s; }
      }
      id[q] = P.length / 3; P.push(wx, wy, wz); N.push(gx, gy, gz);
    }
    const quad = (a: number, b: number, c: number, d: number, f: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = k * nxy + j * nx + i, s = F[q] < 0;
      if (s !== F[q + 1] < 0) quad(id[q], id[q - nx], id[q - nx - nxy], id[q - nxy], !s);
      if (s !== F[q + nx] < 0) quad(id[q], id[q - nxy], id[q - nxy - 1], id[q - 1], !s);
      if (s !== F[q + nxy] < 0) quad(id[q], id[q - 1], id[q - 1 - nx], id[q - nx], !s);
    }
    return { p: P, n: N, i: I };
  }
}

/** Bake a jointless blueprint to a plain mesh with the shared prop material. */
let propMat: THREE.Material | null = null;
export function propMaterial() { return (propMat ??= surfaceMaterial()); }
export function bakeProp(build: (b: Blueprint) => void): () => THREE.Mesh {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (!g) { const b = new Blueprint(); build(b); g = b.geometry(); }
    const m = new THREE.Mesh(g, propMaterial());
    m.castShadow = true;
    return m;
  };
}
