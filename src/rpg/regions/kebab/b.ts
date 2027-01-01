import * as THREE from 'three';
import type { Collider } from '../../core/physics';
import type { Ctx } from '../../core/types';
import { onTick } from '../kit/anim';

/** Height of the kingdom plateau. Everything in the city is built relative to it. */
export const Y = 30;

/** Growing vertex store. Compact attributes: the whole city is a few hundred thousand triangles. */
class Buf {
  n = 0;
  pos = new Float32Array(3 * 1024);
  nor = new Int8Array(4 * 1024);
  uv = new Float32Array(2 * 1024);
  col = new Uint8Array(4 * 1024);
  idx: number[] = [];
  private grow() {
    const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T): T => {
      const b = new (a.constructor as new (n: number) => T)(a.length * 2);
      b.set(a as never);
      return b;
    };
    this.pos = g(this.pos); this.nor = g(this.nor); this.uv = g(this.uv); this.col = g(this.col);
  }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, r: number, g: number, b: number, sway = 0) {
    const i = this.n++;
    if (i * 3 + 3 > this.pos.length) this.grow();
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.nor[i * 4] = nx * 127; this.nor[i * 4 + 1] = ny * 127; this.nor[i * 4 + 2] = nz * 127;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = w;
    this.col[i * 4] = Math.min(255, r * 255); this.col[i * 4 + 1] = Math.min(255, g * 255); this.col[i * 4 + 2] = Math.min(255, b * 255); this.col[i * 4 + 3] = 255 - sway * 255;
    return i;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Surface names used by the builder; see `surf.ts` for what they look like. */
export type Surf = 'sandstone' | 'plaster' | 'stone' | 'wood' | 'fabric' | 'gold' | 'metal' | 'mosaic' | 'plain' | 'glow' | 'ground' | 'slab' | 'carpet' | 'glaze' | 'meat' | 'ember' | 'print' | 'inlay';
export type Col = number;
export interface BoxO {
  /** Local yaw. */
  yaw?: number;
  /** Brightness at the bottom edge (fake contact shadow). */
  ao?: number;
  /** Brightness at the top edge. */
  top?: number;
  /** Skip faces: any of 'b' bottom, 't' top, 'n' -z, 's' +z, 'w' -x, 'e' +x. The bottom is skipped unless `bottom` is set. */
  skip?: string;
  bottom?: boolean;
  /** Add a solid collider. */
  solid?: boolean;
  soft?: boolean;
  /** Shrinks the top (battered walls): metres taken off every side. */
  taper?: number;
}

const NOSWAY = [0, 0, 0, 0] as const;
/** Chunk sizes by size class: fine detail, middling pieces, structure. Small chunks for what gets distance culled. */
const CELL = [44, 66, 87] as const;
/** Largest dimension (m) under which a piece is detail / middling. */
const DETAIL = 0.7, MIDDLING = 2.5;
/** Surfaces that are ground: never distance culled. */
const FLAT: ReadonlySet<string> = new Set(['ground', 'slab', 'inlay', 'carpet', 'mosaic']);
const cols = new Map<number, [number, number, number]>();
const tmpC = new THREE.Color();
export function lin(c: Col): [number, number, number] {
  let r = cols.get(c);
  if (!r) { tmpC.setHex(c); cols.set(c, (r = [tmpC.r, tmpC.g, tmpC.b])); }
  return r;
}
/** Blend two hex colours (sRGB space, good enough for tints). */
export function mix(a: Col, b: Col, t: number): Col {
  const f = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return f(16) | f(8) | f(0);
}
export function shade(a: Col, k: number): Col {
  const f = (s: number) => Math.max(0, Math.min(255, Math.round(((a >> s) & 255) * k))) << s;
  return f(16) | f(8) | f(0);
}
/** Small deterministic generator, so the city is the same every time. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Object.assign(f, {
    range: (a: number, b: number) => a + (b - a) * f(),
    pick: <T>(l: readonly T[]): T => l[Math.floor(f() * l.length)],
    chance: (p: number) => f() < p,
  });
}
export type Rng = ReturnType<typeof rng>;

interface Proto { surf: Surf; geo: THREE.BufferGeometry; far: THREE.BufferGeometry; shadow: boolean }
interface InstSet { proto: Proto; m: number[]; c: number[]; any: boolean }

/**
 * Accumulates static geometry into one buffer per surface and per map chunk, instanced props, and colliders.
 * All coordinates go through the current frame (translation + yaw); y is relative to the plateau.
 */
export class City {
  private bufs = new Map<string, Buf>();
  private protos = new Map<string, Proto>();
  private sets = new Map<string, InstSet>();
  private fx = 0; private fy = Y; private fz = 0; private fs = 0; private fc = 1; private fyaw = 0;
  /** When set, everything goes to this buffer key instead of the chunk grid (prototypes, dynamic pieces). */
  private only: string | null = null;
  /** Size class forced by an enclosing shape (a box's faces stay together), and coarse mode for far LODs. */
  private cls = -1;
  private coarse = false;
  private sized(size: number, fn: () => void) { if (this.cls >= 0) return fn(); this.cls = size < DETAIL ? 0 : size < MIDDLING ? 1 : 2; fn(); this.cls = -1; }
  /** Geometry drawn inside `layer` goes to its own group, so it can be swapped at run time. */
  private lay = '';
  layer(name: string, fn: () => void) { const k = this.lay; this.lay = name; fn(); this.lay = k; }
  constructor(public ctx: Ctx) {}

  /* ───────── frames ───────── */
  at(x: number, y: number, z: number, yaw: number, fn: () => void) {
    const s = [this.fx, this.fy, this.fz, this.fs, this.fc, this.fyaw];
    const wx = this.fx + x * this.fc + z * this.fs, wz = this.fz - x * this.fs + z * this.fc;
    this.fx = wx; this.fz = wz; this.fy += y; this.fyaw += yaw;
    this.fs = Math.sin(this.fyaw); this.fc = Math.cos(this.fyaw);
    fn();
    [this.fx, this.fy, this.fz, this.fs, this.fc, this.fyaw] = s;
  }
  /** Frame-local point to world. */
  world(x: number, y: number, z: number): [number, number, number] {
    return [this.fx + x * this.fc + z * this.fs, this.fy + y, this.fz - x * this.fs + z * this.fc];
  }
  yawNow() { return this.fyaw; }

  /* ───────── colliders ───────── */
  solid(x: number, z: number, sx: number, sz: number, y0: number, y1: number, yaw = 0, soft = false): Collider {
    const [wx, , wz] = this.world(x, 0, z);
    return this.ctx.physics.addBox(wx, wz, sx / 2, sz / 2, this.fyaw + yaw, this.fy + y0, this.fy + y1, { soft, tag: 'kebab' });
  }
  solidCyl(x: number, z: number, r: number, y0: number, y1: number, soft = false): Collider {
    const [wx, , wz] = this.world(x, 0, z);
    return this.ctx.physics.addCylinder(wx, wz, r, this.fy + y0, this.fy + y1, { soft, tag: 'kebab' });
  }
  /** Rises from y0 at local -Z to y1 at local +Z (before `yaw`). */
  solidRamp(x: number, z: number, sx: number, sz: number, y0: number, y1: number, yaw = 0): Collider {
    const [wx, , wz] = this.world(x, 0, z);
    return this.ctx.physics.addRamp(wx, wz, sx / 2, sz / 2, this.fyaw + yaw, this.fy + y0, this.fy + y1, { tag: 'kebab' });
  }

  /* ───────── raw emit ───────── */
  private buf(surf: Surf, wx: number, wz: number, size = 99): Buf {
    let k = this.only;
    if (!k) {
      if (this.lay) k = `${surf}|${this.lay}`;
      else {
        const c = FLAT.has(surf) ? 2 : this.cls >= 0 ? this.cls : size < DETAIL ? 0 : size < MIDDLING ? 1 : 2;
        k = `${surf}||${c}|${Math.floor((wx + 90) / CELL[c])}|${wz > -404 ? 99 : Math.floor((wz + 632) / CELL[c])}`;
      }
    }
    let b = this.bufs.get(k);
    if (!b) this.bufs.set(k, (b = new Buf()));
    return b;
  }
  /** a,b = bottom edge left→right seen from outside; c,d = top right, top left. */
  quad(surf: Surf, a: number[], b: number[], c: number[], d: number[], uv: [number, number, number, number], col: Col, ao = 1, top = 1, sw: readonly number[] = NOSWAY) {
    const A = this.world(a[0], a[1], a[2]), B = this.world(b[0], b[1], b[2]), C = this.world(c[0], c[1], c[2]), D = this.world(d[0], d[1], d[2]);
    const ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const q = this.buf(surf, (A[0] + C[0]) / 2, (A[2] + C[2]) / 2, Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)));
    const [r, g, bl] = lin(col);
    const i = q.v(A[0], A[1], A[2], nx, ny, nz, uv[0], uv[1], r * ao, g * ao, bl * ao, sw[0]);
    q.v(B[0], B[1], B[2], nx, ny, nz, uv[2], uv[1], r * ao, g * ao, bl * ao, sw[1]);
    q.v(C[0], C[1], C[2], nx, ny, nz, uv[2], uv[3], r * top, g * top, bl * top, sw[2]);
    q.v(D[0], D[1], D[2], nx, ny, nz, uv[0], uv[3], r * top, g * top, bl * top, sw[3]);
    q.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Level quad with its own brightness at every corner (order: -x+z, +x+z, +x-z, -x-z). World UVs. */
  flat(surf: Surf, x0: number, z0: number, x1: number, z1: number, y: number, col: Col, k: readonly number[]) {
    const P = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map((p) => this.world(p[0], y, p[1]));
    const q = this.buf(surf, (P[0][0] + P[2][0]) / 2, (P[0][2] + P[2][2]) / 2), [r, g, b] = lin(col), i = q.n;
    P.forEach((p, n) => q.v(p[0], p[1], p[2], 0, 1, 0, p[0], p[2], r * k[n], g * k[n], b * k[n]));
    q.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(surf: Surf, a: number[], b: number[], d: number[], uv: [number, number, number, number, number, number], col: Col) {
    const A = this.world(a[0], a[1], a[2]), B = this.world(b[0], b[1], b[2]), D = this.world(d[0], d[1], d[2]);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    const q = this.buf(surf, A[0], A[2], Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz))), [r, g, bl] = lin(col), i = q.n;
    [A, B, D].forEach((p, k) => q.v(p[0], p[1], p[2], nx / l, ny / l, nz / l, uv[k * 2], uv[k * 2 + 1], r, g, bl));
    q.idx.push(i, i + 1, i + 2);
  }
  /** Any three.js geometry, in the current frame. */
  geo(surf: Surf, g: THREE.BufferGeometry, x: number, y: number, z: number, col: Col, o: { yaw?: number; m?: THREE.Matrix4; ao?: number; uvScale?: number; colFn?: (x: number, y: number, z: number, i: number) => Col } = {}) {
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    const [wx, , wz] = this.world(x, 0, z);
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox!;
    const q = this.buf(surf, wx, wz, Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z));
    const yaw = o.yaw ?? 0, s = Math.sin(yaw), c = Math.cos(yaw);
    const v = new THREE.Vector3(), w = new THREE.Vector3();
    const nm = o.m ? new THREE.Matrix3().getNormalMatrix(o.m) : null;
    const base = q.n;
    let c0 = lin(col);
    const us = o.uvScale ?? 1;
    let y0 = Infinity, y1 = -Infinity;
    if (o.ao !== undefined) for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i);
      let k = 1;
      if (o.ao !== undefined) k = o.ao + (1 - o.ao) * Math.min(1, (v.y - y0) / Math.max(0.001, (y1 - y0) * 0.6));
      if (o.colFn) c0 = lin(o.colFn(v.x, v.y, v.z, i));
      if (o.m) { v.applyMatrix4(o.m); w.applyMatrix3(nm!).normalize(); }
      const lx = v.x * c + v.z * s + x, lz = -v.x * s + v.z * c + z;
      const P = this.world(lx, v.y + y, lz);
      const nx = w.x * c + w.z * s, nz = -w.x * s + w.z * c;
      q.v(P[0], P[1], P[2], nx * this.fc + nz * this.fs, w.y, -nx * this.fs + nz * this.fc, (t ? t.getX(i) : 0) * us, (t ? t.getY(i) : 0) * us, c0[0] * k, c0[1] * k, c0[2] * k);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) q.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) q.idx.push(base + i);
  }

  /* ───────── shapes ───────── */
  /** Box standing on (x,y,z), sizes in metres, UVs in metres. */
  box(surf: Surf, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: Col, o: BoxO = {}) {
    if (o.solid) this.solid(x, z, sx, sz, y, y + sy, o.yaw ?? 0, o.soft);
    const draw = () => {
      const a = sx / 2, c = sz / 2, k = o.taper ?? 0, p = a - k, q = c - k, h = sy, ao = o.ao ?? 1, tp = o.top ?? 1, sk = o.skip ?? '';
      const v0 = y, v1 = y + h;
      const ou = this.fx + this.fz;
      if (!sk.includes('s')) this.quad(surf, [-a, 0, c], [a, 0, c], [p, h, q], [-p, h, q], [ou, v0, ou + sx, v1], col, ao, tp);
      if (!sk.includes('n')) this.quad(surf, [a, 0, -c], [-a, 0, -c], [-p, h, -q], [p, h, -q], [ou, v0, ou + sx, v1], col, ao, tp);
      if (!sk.includes('e')) this.quad(surf, [a, 0, c], [a, 0, -c], [p, h, -q], [p, h, q], [ou, v0, ou + sz, v1], col, ao, tp);
      if (!sk.includes('w')) this.quad(surf, [-a, 0, -c], [-a, 0, c], [-p, h, q], [-p, h, -q], [ou, v0, ou + sz, v1], col, ao, tp);
      if (!sk.includes('t')) this.quad(surf, [-p, h, q], [p, h, q], [p, h, -q], [-p, h, -q], [ou, 0, ou + sx, sz], col, tp, tp);
      if (o.bottom) this.quad(surf, [-a, 0, -c], [a, 0, -c], [a, 0, c], [-a, 0, c], [0, 0, sx, sz], col, ao * 0.7, ao * 0.7);
    };
    this.sized(Math.max(sx, sy, sz), () => this.at(x, y, z, o.yaw ?? 0, draw));
  }
  /** Lathe profile [radius, height][], smooth shaded. `colAt` tints by (angle 0..1, height 0..1). */
  lathe(surf: Surf, x: number, y: number, z: number, prof: [number, number][], seg: number, col: Col, o: { colAt?: (a: number, h: number) => Col; lobes?: number; lobe?: number; ao?: number; uv?: number; sharp?: boolean; arc?: [number, number] } = {}) {
    const [wx, , wz] = this.world(x, 0, z);
    if (this.coarse) {
      seg = Math.max(4, Math.round(seg * 0.45));
      if (prof.length > 4) prof = prof.filter((_, i) => i % 2 === 0 || i === prof.length - 1);
    }
    let lo = Infinity, hi = -Infinity, wide = 0;
    for (const p of prof) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); wide = Math.max(wide, p[0] * 2); }
    const q = this.buf(surf, wx, wz, Math.max(wide, hi - lo));
    const n = prof.length;
    const len: number[] = [0];
    for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const total = len[n - 1] || 1;
    const rm = Math.max(...prof.map((p) => p[0]));
    const a0 = o.arc?.[0] ?? 0, a1 = o.arc?.[1] ?? Math.PI * 2;
    const put = (j: number, ang: number, f: number, nr: number, ny: number) => {
      const s = Math.sin(ang), c = Math.cos(ang);
      const lobe = o.lobes ? 1 + (o.lobe ?? 0.05) * Math.cos(ang * o.lobes) : 1;
      const r = prof[j][0] * lobe;
      const [px, py, pz] = this.world(x + s * r, y + prof[j][1], z + c * r);
      const C = lin(o.colAt ? o.colAt(f, len[j] / total) : col);
      const k = o.ao !== undefined ? o.ao + (1 - o.ao) * Math.min(1, len[j] / total * 2) : 1;
      const nx = s * nr, nz = c * nr;
      const us = o.uv ?? 1;
      return q.v(px, py, pz, nx * this.fc + nz * this.fs, ny, -nx * this.fs + nz * this.fc, f * (a1 - a0) * rm * us, (y + len[j]) * us, C[0] * k, C[1] * k, C[2] * k);
    };
    const norm = (i: number): [number, number] => { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1]; const l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; };
    for (let i = 0; i < n - 1; i++) {
      let A = norm(i), B = A;
      if (!o.sharp) {
        const blend = (m: [number, number], k: number): [number, number] => {
          if (k < 0 || k >= n - 1) return m;
          const t = norm(k);
          if (t[0] * m[0] + t[1] * m[1] < 0.5) return m;
          const l = Math.hypot(m[0] + t[0], m[1] + t[1]) || 1;
          return [(m[0] + t[0]) / l, (m[1] + t[1]) / l];
        };
        const m = A;
        A = blend(m, i - 1); B = blend(m, i + 1);
      }
      const base = q.n;
      for (let s = 0; s <= seg; s++) {
        const f = s / seg, ang = a0 + f * (a1 - a0);
        put(i, ang, f, A[0], A[1]);
        put(i + 1, ang, f, B[0], B[1]);
      }
      for (let s = 0; s < seg; s++) {
        const k = base + s * 2;
        if (prof[i][0] > 1e-4) q.idx.push(k, k + 2, k + 1);
        if (prof[i + 1][0] > 1e-4) q.idx.push(k + 1, k + 2, k + 3);
      }
    }
  }
  /** Upright cylinder or cone with a top cap. */
  cyl(surf: Surf, x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, col: Col, o: { solid?: boolean; ao?: number; cap?: boolean; soft?: boolean } = {}) {
    const prof: [number, number][] = [[r0, 0], [r1, h]];
    if (o.cap !== false && r1 > 0.001) prof.push([0, h]);
    this.lathe(surf, x, y, z, prof, seg, col, { ao: o.ao });
    if (o.solid) this.solidCyl(x, z, Math.max(r0, r1), y, y + h, o.soft);
  }
  /** Round or square rod between two points. */
  rod(surf: Surf, a: [number, number, number], b: [number, number, number], r: number, col: Col, seg = 5, r1 = r) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = d.length();
    if (this.coarse) { if (r < 0.015) return; seg = 3; }
    const g = new THREE.CylinderGeometry(r1, r, l, seg, 1, false);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    this.geo(surf, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, col, { m, uvScale: Math.max(0.5, l) });
    g.dispose();
  }
  ball(surf: Surf, x: number, y: number, z: number, r: number, col: Col, sy = 1, seg = 10) {
    const pr: [number, number][] = [];
    const k = Math.max(4, Math.round(seg * 0.6));
    for (let i = 0; i <= k; i++) { const t = -Math.PI / 2 + (i / k) * Math.PI; pr.push([Math.max(0, Math.cos(t) * r), Math.sin(t) * r * sy]); }
    this.lathe(surf, x, y, z, pr, seg, col);
  }
  /** Flat polygon (XY plane, metres) pushed out by `d` along +z. */
  extrude(surf: Surf, pts: [number, number][], hole: [number, number][] | null, x: number, y: number, z: number, d: number, col: Col, yaw = 0, ao?: number) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    if (hole) s.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    this.geo(surf, g, x, y, z, col, { yaw, ao });
    g.dispose();
  }
  /** Stair flight: real steps to look at, one ramp to walk on. Climbs along local +Z from y0 to y1. */
  stairs(surf: Surf, x: number, z: number, w: number, len: number, y0: number, y1: number, yaw: number, col: Col, o: { rail?: boolean; fill?: boolean; collide?: boolean } = {}) {
    if (o.collide !== false) this.solidRamp(x, z, w, len, y0, y1, yaw);
    this.sized(99, () => this.at(x, y0, z, yaw, () => {
      const n = Math.max(2, Math.round((y1 - y0) / 0.24)), st = len / n, ri = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const zz = -len / 2 + st * i, h = ri * (i + 0.62);
        this.quad(surf, [w / 2, i ? h - ri : 0, zz], [-w / 2, i ? h - ri : 0, zz], [-w / 2, h, zz], [w / 2, h, zz], [0, 0, w, ri], col, 0.72, 0.9);
        this.quad(surf, [-w / 2, h, zz + st], [w / 2, h, zz + st], [w / 2, h, zz], [-w / 2, h, zz], [0, zz, w, zz + st], col, 0.85, 1.06);
      }
      if (o.fill !== false) {
        const top = y1 - y0;
        for (const s of [-1, 1]) {
          const a = [s * w / 2, 0, -len / 2], b = [s * w / 2, 0, len / 2], c = [s * w / 2, top, len / 2], d = [s * w / 2, 0.15, -len / 2];
          if (s > 0) this.quad(surf, b, a, d, c, [0, 0, len, top], col, 0.8, 1); else this.quad(surf, a, b, c, d, [0, 0, len, top], col, 0.8, 1);
        }
        this.quad(surf, [-w / 2, 0, len / 2], [w / 2, 0, len / 2], [w / 2, top, len / 2], [-w / 2, top, len / 2], [0, 0, w, top], col, 0.8, 1);
      }
      if (o.rail) for (const s of [-1, 1]) {
        const e = s * (w / 2 - 0.12);
        this.rod(surf, [e, 0.55, -len / 2], [e, y1 - y0 + 0.55, len / 2], 0.13, shade(col, 1.05), 4);
      }
    }));
  }
  /** Sagging cloth between four corners (any heights), double sided. */
  cloth(a: number[], b: number[], c: number[], d: number[], sag: number, colA: Col, colB: Col, stripes: number, seg = 6, surf: Surf = 'fabric') {
    const P = (u: number, v: number) => {
      const o: number[] = [];
      for (let i = 0; i < 3; i++) o.push((a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v);
      o[1] -= sag * 16 * u * (1 - u) * v * (1 - v);
      return o;
    };
    const S = (u: number, v: number) => 6 * sag * u * (1 - u) * v * (1 - v);
    const n = Math.max(stripes, 2), W = Math.hypot(b[0] - a[0], b[2] - a[2]), L = Math.hypot(d[0] - a[0], d[2] - a[2]);
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
      const u0 = i / n, u1 = (i + 1) / n, v0 = j / seg, v1 = (j + 1) / seg;
      this.quad(surf, P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), [u0 * W, v0 * L, u1 * W, v1 * L], i % 2 ? colB : colA, 1, 1, [S(u0, v0), S(u1, v0), S(u1, v1), S(u0, v1)]);
    }
  }

  /* ───────── instanced props ───────── */
  /** Define a prop once: `fn` draws it at the origin in one surface. */
  proto(id: string, surf: Surf, fn: () => void, shadow = true, lod = true) {
    if (this.protos.has(id)) return;
    const keep = [this.fx, this.fy, this.fz, this.fs, this.fc, this.fyaw], ko = this.only;
    [this.fx, this.fy, this.fz, this.fs, this.fc, this.fyaw] = [0, 0, 0, 0, 1, 0];
    this.only = '#proto';
    const draw = (coarse: boolean) => {
      this.coarse = coarse;
      fn();
      this.coarse = false;
      const b = this.bufs.get('#proto'), g = b ? b.geometry() : null;
      this.bufs.delete('#proto');
      return g;
    };
    const geo = draw(false)!;
    const far = (lod && geo.index!.count > 72 && draw(true)) || geo;
    this.only = ko;
    [this.fx, this.fy, this.fz, this.fs, this.fc, this.fyaw] = keep;
    this.protos.set(id, { surf, geo, far, shadow });
  }
  /** Draw `fn` into its own geometry with the origin at the current frame (for moving parts). */
  detached(surf: Surf, fn: () => void): THREE.BufferGeometry {
    const id = '#d' + this.protos.size;
    this.proto(id, surf, fn, true, false);
    const g = this.protos.get(id)!.geo;
    this.protos.delete(id);
    return g;
  }
  private e = new THREE.Euler(); private q4 = new THREE.Quaternion(); private m4 = new THREE.Matrix4(); private p3 = new THREE.Vector3(); private s3 = new THREE.Vector3();
  put(id: string, x: number, y: number, z: number, o: { yaw?: number; s?: number; sy?: number; sx?: number; rx?: number; rz?: number; col?: Col } = {}) {
    const key = this.lay ? id + '|' + this.lay : id;
    let s = this.sets.get(key);
    const proto = this.protos.get(id);
    if (!proto) throw new Error('no prop ' + id);
    if (!s) this.sets.set(key, (s = { proto, m: [], c: [], any: false }));
    const P = this.world(x, y, z), k = o.s ?? 1;
    this.e.set(o.rx ?? 0, this.fyaw + (o.yaw ?? 0), o.rz ?? 0, 'YXZ');
    this.m4.compose(this.p3.set(P[0], P[1], P[2]), this.q4.setFromEuler(this.e), this.s3.set(k * (o.sx ?? 1), k * (o.sy ?? 1), k));
    s.m.push(...this.m4.elements);
    const c = lin(o.col ?? 0xffffff);
    if (o.col !== undefined) s.any = true;
    s.c.push(c[0], c[1], c[2]);
  }

  /* ───────── output ───────── */
  finish(group: THREE.Object3D, mats: Record<Surf, THREE.Material>, layers: Record<string, THREE.Object3D> = {}) {
    const into = (k: string) => layers[k.split('|')[1]] ?? group;
    const stats = { meshes: 0, tris: 0, inst: 0 };
    const culled: { mesh: THREE.Mesh; box: THREE.Box3; cls: number }[] = [];
    for (const [k, b] of this.bufs) {
      if (!b.idx.length) continue;
      const part = k.split('|'), surf = part[0] as Surf, cls = part[2] === undefined ? 2 : Number(part[2]);
      const m = new THREE.Mesh(b.geometry(), mats[surf]);
      m.name = 'kebab:' + k;
      const flat = surf === 'ground' || surf === 'slab' || surf === 'inlay';
      // fine detail never casts: its shadows are a few texels and cost a second pass
      m.castShadow = cls > 0 && !flat && surf !== 'glow' && surf !== 'ember' && surf !== 'carpet';
      m.receiveShadow = surf !== 'glow' && surf !== 'ember';
      m.matrixAutoUpdate = false;
      if (flat) m.renderOrder = -1;
      into(k).add(m);
      if (cls < 2) { m.geometry.computeBoundingBox(); culled.push({ mesh: m, box: m.geometry.boundingBox!, cls }); }
      stats.meshes++; stats.tris += b.idx.length / 3;
    }

    // props: one near and one far batch per kind, refilled with what is close and in front of the camera
    const props: { near: THREE.InstancedMesh; far: THREE.InstancedMesh; m: Float32Array; c: Float32Array | null; reach: number; radius: number }[] = [];
    for (const [k, s] of this.sets) {
      const n = s.m.length / 16, id = k.split('|')[0], p = s.proto;
      p.geo.computeBoundingSphere();
      const radius = p.geo.boundingSphere!.radius;
      const make = (geo: THREE.BufferGeometry, cast: boolean, tag: string) => {
        const im = new THREE.InstancedMesh(geo, mats[p.surf], n);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (s.any) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
        im.name = `kebab:prop:${k}${tag}`;
        im.castShadow = cast; im.receiveShadow = true;
        im.userData.ownShadow = true;
        im.matrixAutoUpdate = false;
        im.frustumCulled = false;
        im.count = 0; im.visible = false;
        into(k).add(im);
        return im;
      };
      // silhouettes (crenels, roof beams) and lit lanterns carry further than their size suggests
      const reach = id === 'merlon' || id === 'viga' || id.startsWith('lamp') ? 130 : THREE.MathUtils.clamp(radius * 170, 40, 130);
      props.push({ near: make(p.geo, p.shadow, ''), far: make(p.far, false, ':far'), m: new Float32Array(s.m), c: s.any ? new Float32Array(s.c) : null, reach, radius });
      stats.inst++; stats.tris += (p.geo.index!.count / 3) * n;
    }
    this.bufs.clear(); this.sets.clear();

    const ctx = this.ctx;
    const frustum = new THREE.Frustum(), wide = new THREE.PerspectiveCamera(), view = new THREE.Matrix4(), ball = new THREE.Sphere(), near = new THREE.Vector3();
    const lastPos = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();
    let lastQ = '';
    onTick(ctx, 'kebab', () => {
      const cam = ctx.camera as THREE.PerspectiveCamera, q = ctx.quality;
      cam.getWorldDirection(dir);
      if (q === lastQ && cam.position.distanceToSquared(lastPos) < 4 && dir.dot(lastDir) > 0.995) return;
      lastQ = q; lastPos.copy(cam.position); lastDir.copy(dir);
      const low = q === 'low', k = low ? 0.55 : q === 'medium' ? 0.75 : q === 'ultra' ? 1.6 : 1;
      const limit = [low ? 30 : 55 * k, low ? 75 : 140 * k];
      for (const e of culled) e.mesh.visible = e.box.distanceToPoint(cam.position) < limit[e.cls];
      wide.fov = Math.min(130, cam.fov + 24); wide.aspect = cam.aspect * 1.15; wide.near = cam.near; wide.far = 500;
      wide.updateProjectionMatrix();
      cam.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(wide.projectionMatrix, cam.matrixWorldInverse));
      const full = low ? 11 : 24 * k;
      for (const p of props) {
        let a = 0, b = 0;
        const reach = p.reach * k, n = p.m.length / 16;
        for (let i = 0; i < n; i++) {
          const o = i * 16, size = Math.hypot(p.m[o], p.m[o + 1], p.m[o + 2]);
          near.set(p.m[o + 12], p.m[o + 13], p.m[o + 14]);
          const d = near.distanceTo(cam.position);
          if (d > reach * Math.max(1, size)) continue;
          ball.set(near, p.radius * size + 0.5);
          if (d > 12 && !frustum.intersectsSphere(ball)) continue;
          const close = d < full, im = close ? p.near : p.far, at = close ? a++ : b++;
          const dst = im.instanceMatrix.array as Float32Array;
          for (let j = 0; j < 16; j++) dst[at * 16 + j] = p.m[o + j];
          if (p.c) { const col = im.instanceColor!.array as Float32Array; col[at * 3] = p.c[i * 3]; col[at * 3 + 1] = p.c[i * 3 + 1]; col[at * 3 + 2] = p.c[i * 3 + 2]; }
        }
        for (const [im, count] of [[p.near, a], [p.far, b]] as const) {
          im.count = count;
          im.visible = count > 0;
          if (!count) continue;
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
        }
        if (low) p.near.castShadow = false;
      }
    });
    return stats;
  }
}
