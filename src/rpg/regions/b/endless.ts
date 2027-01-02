import * as THREE from 'three';
import type { Ctx } from '../../core/types';
import type { Collider } from '../../core/physics';
import { rng } from './common';
import { CEIL, CELL, Edge, HALLS, Maze, N, OX, OZ } from './maze';

/**
 * The endless part of the Backrooms. The rooms that matter (entry, core, exit…) stay put; everything between and beyond is
 * made of 20 m blocks that are built around you and quietly rebuilt, differently, whenever nobody is looking at them.
 */
export const B = 4, SIZE = B * CELL;
/** Block coordinates run from LO to HI-1 both ways: 1.2 km across. */
export const LO = -25, HI = 35;
const R = 3, T = 0.11, DW = 1.15, DH = 2.35;
const key = (x: number, z: number) => (x + 500) * 1000 + z + 500;
const hash = (x: number, z: number, v: number) => { let h = (x * 374761393 + z * 668265263 + v * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
export interface Lamp { x: number; z: number; k: number; fl: boolean; ph: number }
interface Plan { ver: number; v: Uint8Array; h: Uint8Array; lamps: (Lamp | null)[]; kind: string; seed: number }
interface Block { x: number; z: number; fixed: boolean; mesh: THREE.Mesh | null; cols: Collider[]; props: THREE.Object3D[]; box: THREE.Box3; seen: boolean; hidden: number; plan: Plan }
/** Something to find in a cell. It is placed with its back to a wall, or in the middle. */
export interface Fitting { make(): THREE.Object3D; w: number; d: number; h: number; wall: boolean; rate: number; solid?: boolean }

/** Growable geometry with baked light: bake = (steady, flickering, phase). */
export class Geo {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; b: number[] = []; i: number[] = [];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, tint: number, bake: readonly [number, number, number]) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(tint, tint, tint); this.b.push(bake[0], bake[1], bake[2]);
    return this.p.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
}
/** Several surfaces in one mesh, one material each. */
export function buildGeos(list: Geo[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), cat = (k: 'p' | 'n' | 'u' | 'c' | 'b', n: number) => { let len = 0; for (const q of list) len += q[k].length; const a = new Float32Array(len); let o = 0; for (const q of list) { a.set(q[k], o); o += q[k].length; } return new THREE.BufferAttribute(a, n); };
  g.setAttribute('position', cat('p', 3)); g.setAttribute('normal', cat('n', 3)); g.setAttribute('uv', cat('u', 2)); g.setAttribute('color', cat('c', 3)); g.setAttribute('bake', cat('b', 3));
  const ix: number[] = [];
  let base = 0;
  list.forEach((q, m) => { if (q.i.length) g.addGroup(ix.length, q.i.length, m); for (const i of q.i) ix.push(i + base); base += q.p.length / 3; });
  g.setIndex(ix);
  g.computeBoundingSphere();
  return g;
}

export class Endless {
  private plans = new Map<number, Plan>();
  private blocks = new Map<number, Block>();
  private vers = new Map<number, number>();
  private anchored = new Set<number>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private shareAt = 0;
  private pending = new Map<number, number>();
  /** How many blocks have changed behind somebody's back, and where the last one was. */
  shifts = 0;
  lastShift = new THREE.Vector3();
  fittings: Fitting[] = [];

  constructor(private ctx: Ctx, private group: THREE.Group, private maze: Maze, private mats: THREE.Material[]) {
    for (const q of HALLS) for (let j = q.j0; j <= q.j1; j++) for (let i = q.i0; i <= q.i1; i++) this.anchored.add(key(Math.floor(i / B), Math.floor(j / B)));
  }
  isFixed(x: number, z: number) { return this.anchored.has(key(x, z)); }
  private hallOf(i: number, j: number) { return i < 0 || j < 0 || i >= N || j >= N ? '' : HALLS[this.maze.hall[i + j * N]]?.id ?? ''; }

  /* ───────── plans ───────── */
  private plan(x: number, z: number): Plan {
    const k = key(x, z), ver = this.vers.get(k) ?? 0, old = this.plans.get(k);
    if (old && old.ver === ver) return old;
    const p = this.design(x, z, ver);
    this.plans.set(k, p);
    return p;
  }
  /** Every cell of a block can reach every other, and every side has a way through, so nowhere is ever sealed off. */
  private design(x: number, z: number, ver: number): Plan {
    const seed = hash(x, z, ver), r = rng(seed % 100000), v = new Uint8Array(B * B), h = new Uint8Array(B * B), at = (i: number, j: number) => i + j * B;
    const fixed = this.isFixed(x, z), q = r(), kind = q < 0.5 ? 'maze' : q < 0.64 ? 'hall' : q < 0.84 ? 'split' : 'rooms';
    const way = () => (r() < 0.3 ? Edge.door : Edge.open);
    if (!fixed) {
      if (kind === 'hall') { /* all open: pillars hold it up */ } else if (kind === 'split') {
        // long corridors: two walls right across, each with a couple of ways through
        const vert = r() < 0.5;
        for (const line of r() < 0.5 ? [1, 2] : [2, 3]) { const gap = Math.floor(r() * B), g2 = Math.floor(r() * B); for (let c = 0; c < B; c++) { const e = c === gap || c === g2 ? way() : Edge.wall; if (vert) v[at(line, c)] = e; else h[at(c, line)] = e; } }
      } else {
        const up = Array.from({ length: B * B }, (_, i) => i), find = (a: number): number => (up[a] === a ? a : (up[a] = find(up[a])));
        const edges: [number, number, boolean][] = [];
        for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { if (i) edges.push([at(i, j), at(i - 1, j), true]); if (j) edges.push([at(i, j), at(i, j - 1), false]); }
        for (let i = edges.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [edges[i], edges[j]] = [edges[j], edges[i]]; }
        const loose = kind === 'rooms' ? 0.12 : 0.34;
        for (const [a, c, vert] of edges) {
          const join = find(a) !== find(c);
          if (join) up[find(a)] = find(c);
          (vert ? v : h)[a] = join || r() < loose ? (kind === 'rooms' ? Edge.door : way()) : Edge.wall;
        }
      }
    }
    // the sides this block owns (west and north)
    for (const vert of [true, false]) {
      const nx = vert ? x - 1 : x, nz = vert ? z : z - 1, must = Math.floor(r() * B), rim = nx < LO || nz < LO;
      for (let c = 0; c < B; c++) {
        const i = x * B + (vert ? 0 : c), j = z * B + (vert ? c : 0), inside = i >= 0 && j >= 0 && i < N && j < N && (vert ? i > 0 : j > 0);
        const q2 = r(), e = q2 < 0.34 ? Edge.open : q2 < 0.52 || c === must ? Edge.door : Edge.wall;
        const val = rim ? Edge.wall : inside && (fixed || this.isFixed(nx, nz)) ? (vert ? this.maze.v[i + j * (N + 1)] : this.maze.h[i + j * N]) : e;
        if (vert) v[at(0, c)] = val; else h[at(c, 0)] = val;
      }
    }
    if (fixed) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const I = x * B + i, J = z * B + j; if (i) v[at(i, j)] = this.maze.v[I + J * (N + 1)]; if (j) h[at(i, j)] = this.maze.h[I + J * N]; }
    // some neighbourhoods have given up on light
    const gloom = Math.max(0, Math.sin(x * 0.9 + z * 0.37 + 1.2) * Math.sin(z * 0.8 - x * 0.21 + 0.4) - 0.35) * 1.1, lamps: (Lamp | null)[] = [];
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const I = x * B + i, J = z * B + j, hl = this.hallOf(I, J);
      if (hl === 'core' || ((I + J) % 2 && hl !== 'entry' && hl !== 'office')) { lamps.push(null); r(); continue; }
      const q3 = r(), dead = hl === 'entry' || hl === 'exit' ? 0 : hl === 'flood' ? 0.45 : hl === 'party' ? 0.5 : 0.14 + gloom;
      lamps.push({ x: OX + (I + 0.5) * CELL, z: OZ + (J + 0.5) * CELL, k: q3 < dead ? 0 : 0.8 + r() * 0.4, fl: q3 > 0.9 && hl !== 'entry', ph: r() });
    }
    return { ver, v, h, lamps, kind: fixed ? 'fixed' : kind, seed };
  }
  private cell(i: number, j: number): [Plan, number] { const x = Math.floor(i / B), z = Math.floor(j / B); return [this.plan(x, z), i - x * B + (j - z * B) * B]; }
  /** Wall on the west (v) or north (h) side of a cell, anywhere. */
  v(i: number, j: number) { const [p, k] = this.cell(i, j); return p.v[k]; }
  h(i: number, j: number) { const [p, k] = this.cell(i, j); return p.h[k]; }
  lamp(i: number, j: number) { const [p, k] = this.cell(i, j); return p.lamps[k]; }
  /** Can light pass between two points? */
  clear(ax: number, az: number, cx: number, cz: number): boolean {
    const dx = cx - ax, dz = cz - az, door = 1.1, i0 = Math.min(ax, cx), i1 = Math.max(ax, cx), j0 = Math.min(az, cz), j1 = Math.max(az, cz);
    for (let g = Math.ceil((i0 - OX) / CELL); OX + g * CELL < i1; g++) { const z = az + dz * ((OX + g * CELL - ax) / dx), j = Math.floor((z - OZ) / CELL), e = this.v(g, j); if (e === Edge.wall || (e === Edge.door && Math.abs(z - OZ - (j + 0.5) * CELL) > door)) return false; }
    for (let g = Math.ceil((j0 - OZ) / CELL); OZ + g * CELL < j1; g++) { const x = ax + dx * ((OZ + g * CELL - az) / dz), i = Math.floor((x - OX) / CELL), e = this.h(i, g); if (e === Edge.wall || (e === Edge.door && Math.abs(x - OX - (i + 0.5) * CELL) > door)) return false; }
    return true;
  }

  /* ───────── building a block ───────── */
  private out: [number, number, number] = [0, 0, 0];
  private near: Lamp[] = [];
  private bake(x: number, y: number, z: number, nx: number, ny: number, nz: number): [number, number, number] {
    let s = 0.05, f = 0, p = 0;
    const px = x + nx * 0.06, pz = z + nz * 0.06;
    for (const l of this.near) {
      const dx = l.x - px, dz = l.z - pz, h2 = dx * dx + dz * dz;
      if (h2 > 112) continue;
      const dy = CEIL - 0.05 - y, d2 = h2 + dy * dy, d = Math.sqrt(d2), fc = Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * 0.78 + 0.22, down = Math.max(0.1, dy / d), e = (l.k * fc * (0.35 + 0.65 * down) * 5.2) / (d2 + 3.4);
      if (e < 0.012 || !this.clear(px, pz, l.x, l.z)) continue;
      if (l.fl) { f += e; p = l.ph; } else s += e;
    }
    this.out[0] = Math.min(1.25, s); this.out[1] = Math.min(1, f); this.out[2] = p;
    return this.out;
  }
  private build(bl: Block) {
    const { x: bx, z: bz } = bl, ph = this.ctx.physics, plan = (bl.plan = this.plan(bx, bz));
    this.clearBlock(bl);
    const wall = new Geo(), floor = new Geo(), ceil = new Geo(), panel = new Geo(), X0 = OX + bx * SIZE, Z0 = OZ + bz * SIZE, S = bl.fixed ? 4 : 3, cl = THREE.MathUtils.clamp;
    this.near = [];
    for (let j = -2; j < B + 2; j++) for (let i = -2; i < B + 2; i++) { const l = this.lamp(bx * B + i, bz * B + j); if (l?.k) this.near.push(l); }
    const stain = (x: number, z: number) => { const a = Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * Math.sin(z * 0.27 + Math.sin(x * 0.19) * 2); return 1 - 0.34 * THREE.MathUtils.smoothstep(a, 0.35, 0.9); };
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const I = bx * B + i, J = bz * B + j, x0 = X0 + i * CELL, z0 = Z0 + j * CELL;
      if (this.hallOf(I, J) === 'core') continue;
      const w = this.v(I, J), e2 = this.v(I + 1, J), n = this.h(I, J), s = this.h(I, J + 1);
      for (const top of [false, true]) {
        const g = top ? ceil : floor, ids: number[] = [];
        for (let b = 0; b <= S; b++) for (let a = 0; a <= S; a++) {
          const x = x0 + (a / S) * CELL, z = z0 + (b / S) * CELL, e = this.bake(cl(x, x0 + 0.14, x0 + CELL - 0.14), top ? CEIL : 0, cl(z, z0 + 0.14, z0 + CELL - 0.14), 0, top ? -1 : 1, 0);
          const ao = (a === 0 && w) || (a === S && e2) || (b === 0 && n) || (b === S && s) ? 0.62 : 1;
          e[0] = top ? e[0] * 0.25 * ao + 0.13 : e[0] * ao; e[1] *= ao;
          ids.push(g.vert(x, top ? CEIL : 0, z, 0, top ? -1 : 1, 0, x, z, top ? 0.7 + 0.3 * stain(x + 40, z) : stain(x, z), e));
        }
        const q = S + 1;
        for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const o = b * q + a; if (top) g.quad(ids[o], ids[o + 1], ids[o + q + 1], ids[o + q]); else g.quad(ids[o], ids[o + q], ids[o + q + 1], ids[o + 1]); }
      }
      const l = plan.lamps[i + j * B];
      if (!l) continue;
      const pw = 0.6, pd = 0.3, y = CEIL - 0.02, e: [number, number, number] = l.k ? (l.fl ? [0.1, 3.4, l.ph] : [3.4 * l.k, 0, 0]) : [0.05, 0, 0];
      const q = [[-pw, -pd], [pw, -pd], [pw, pd], [-pw, pd]].map(([a, b]) => panel.vert(l.x + a, y, l.z + b, 0, -1, 0, a + 0.6, b + 0.3, 1, e));
      panel.quad(q[0], q[1], q[2], q[3]);
      const f = [[-pw - 0.05, -pd - 0.05], [pw + 0.05, -pd - 0.05], [pw + 0.05, pd + 0.05], [-pw - 0.05, pd + 0.05]].map(([a, b]) => panel.vert(l.x + a, y + 0.01, l.z + b, 0, -1, 0, 0.02, 0.02, 0.55, [0.35, 0, 0]));
      panel.quad(f[0], f[1], f[2], f[3]);
    }
    const step = bl.fixed ? 1.25 : 1.7;
    const face = (ax: number, az: number, bx2: number, bz2: number, nx: number, nz: number, y0: number, y1: number) => {
      const L = Math.hypot(bx2 - ax, bz2 - az), nu = Math.max(1, Math.round(L / step)), ys = y0 > 0 ? [y0, y1] : L < 0.5 ? [0, y1] : [0, 0.5, 1.6, y1], ids: number[] = [];
      for (const y of ys) for (let k = 0; k <= nu; k++) {
        const t = k / nu, tc = cl(t, 0.03, 0.97), x = ax + (bx2 - ax) * t, z = az + (bz2 - az) * t, e = this.bake(ax + (bx2 - ax) * tc + nx * 0.02, y, az + (bz2 - az) * tc + nz * 0.02, nx, 0, nz), ao = y === 0 ? 0.72 : y >= CEIL ? 0.8 : 1;
        e[0] *= ao * 1.15; e[1] *= ao;
        ids.push(wall.vert(x, y, z, nx, 0, nz, x + z, y, y === 0 ? 0.8 : 1, e));
      }
      const w = nu + 1;
      for (let b = 0; b < ys.length - 1; b++) for (let k = 0; k < nu; k++) { const q = b * w + k; wall.quad(ids[q], ids[q + 1], ids[q + w + 1], ids[q + w]); }
      if (y0 === 0) { // skirting board
        const ox = nx * 0.014, oz = nz * 0.014, v: number[] = [], e = [...this.bake((ax + bx2) / 2 + nx * 0.02, 0, (az + bz2) / 2 + nz * 0.02, nx, 0, nz)] as [number, number, number];
        for (const y of [0, 0.11]) for (const t of [0, 1]) v.push(wall.vert(ax + (bx2 - ax) * t + ox, y, az + (bz2 - az) * t + oz, nx, 0, nz, 0.5, 0.5, 0.62, e));
        wall.quad(v[0], v[1], v[3], v[2]);
      }
    };
    /** Solid stretch of wall along a grid line, capped at both ends. */
    const slab = (vert: boolean, c: number, a: number, b: number, y0: number) => {
      const y1 = CEIL, m = (a + b) / 2, l = (b - a) / 2;
      if (vert) {
        face(c + T, b, c + T, a, 1, 0, y0, y1); face(c - T, a, c - T, b, -1, 0, y0, y1);
        if (!y0) { face(c - T, b, c + T, b, 0, 1, y0, y1); face(c + T, a, c - T, a, 0, -1, y0, y1); }
        bl.cols.push(ph.addBox(c, m, T, l, 0, y0 ? y0 : -0.5, 3.2));
      } else {
        face(a, c + T, b, c + T, 0, 1, y0, y1); face(b, c - T, a, c - T, 0, -1, y0, y1);
        if (!y0) { face(b, c + T, b, c - T, 1, 0, y0, y1); face(a, c - T, a, c + T, -1, 0, y0, y1); }
        bl.cols.push(ph.addBox(m, c, l, T, 0, y0 ? y0 : -0.5, 3.2));
      }
      if (y0) { const e: [number, number, number] = [0.3, 0, 0], p = vert ? [[c - T, a], [c - T, b], [c + T, b], [c + T, a]] : [[a, c - T], [a, c + T], [b, c + T], [b, c - T]], q = p.map(([x, z]) => wall.vert(x, y0, z, 0, -1, 0, x, z, 0.8, e)); wall.quad(q[0], q[3], q[2], q[1]); }
    };
    for (const vert of [true, false]) for (let n = 0; n < B; n++) {
      const line = (vert ? X0 : Z0) + n * CELL, o = vert ? Z0 : X0;
      let start = NaN;
      for (let k = 0; k <= B; k++) {
        const e = k < B ? (vert ? plan.v[n + k * B] : plan.h[k + n * B]) : Edge.open;
        if (e === Edge.wall) { if (isNaN(start)) start = o + k * CELL - T; continue; }
        if (e === Edge.door) { const m = o + (k + 0.5) * CELL; if (isNaN(start)) start = o + k * CELL - T; slab(vert, line, start, m - DW, 0); slab(vert, line, m - DW, m + DW, DH); start = m + DW; continue; }
        if (!isNaN(start)) { slab(vert, line, start, o + k * CELL + T, 0); start = NaN; }
      }
    }
    // the far rim of everything
    if (bx === HI - 1) slab(true, X0 + SIZE, Z0, Z0 + SIZE, 0);
    if (bz === HI - 1) slab(false, Z0 + SIZE, X0, X0 + SIZE, 0);
    const pillar = (x: number, z: number, q: number) => { face(x - q, z + q, x + q, z + q, 0, 1, 0, CEIL); face(x + q, z + q, x + q, z - q, 1, 0, 0, CEIL); face(x + q, z - q, x - q, z - q, 0, -1, 0, CEIL); face(x - q, z - q, x - q, z + q, -1, 0, 0, CEIL); bl.cols.push(ph.addBox(x, z, q, q, 0, -0.5, 3.2)); };
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const I = bx * B + i, J = bz * B + j;
      if (plan.kind === 'hall' ? i > 0 && j > 0 && (i + j + plan.seed) % 2 === 0 : this.hallOf(I, J) === 'pillars' && this.hallOf(I - 1, J) === 'pillars' && this.hallOf(I, J - 1) === 'pillars') pillar(X0 + i * CELL, Z0 + j * CELL, 0.42);
    }
    if (!bl.fixed) this.furnish(bl, plan);
    const m = new THREE.Mesh(buildGeos([wall, floor, ceil, panel]), this.mats);
    m.name = 'backrooms:block'; m.receiveShadow = true; m.matrixAutoUpdate = false;
    this.group.add(m);
    bl.mesh = m;
    // ceilings keep the camera in; the core has its own, higher up
    if (!this.coreBlock(bx, bz)) bl.cols.push(ph.addBox(X0 + SIZE / 2, Z0 + SIZE / 2, SIZE / 2, SIZE / 2, 0, CEIL, CEIL + 0.5));
  }
  private coreBlock(x: number, z: number) { const c = HALLS[0]; return x * B <= c.i1 && x * B + B - 1 >= c.i0 && z * B <= c.j1 && z * B + B - 1 >= c.j0; }
  private furnish(bl: Block, plan: Plan) {
    if (!this.fittings.length) return;
    const r = rng((plan.seed >>> 3) % 99991), ph = this.ctx.physics;
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      if (r() > 0.3) continue;
      let q = r() * this.fittings.reduce((s, f) => s + f.rate, 0), f = this.fittings[0];
      for (const x of this.fittings) { f = x; if ((q -= x.rate) < 0) break; }
      const I = bl.x * B + i, J = bl.z * B + j, cx = OX + (I + 0.5) * CELL, cz = OZ + (J + 0.5) * CELL;
      let yaw = Math.floor(r() * 628) / 100, x = cx, z = cz;
      if (f.wall) {
        const ways = [this.h(I, J), this.v(I, J), this.h(I, J + 1), this.v(I + 1, J)], ok = [0, 1, 2, 3].filter((k) => ways[k] === Edge.wall);
        if (!ok.length) continue;
        const k = ok[Math.floor(r() * ok.length)];
        yaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2][k];
        const off = CELL / 2 - T - 0.005 - (f.d > 0.15 ? f.d / 2 : 0), sl = (r() - 0.5) * 2;
        x = cx - Math.sin(yaw) * off + Math.cos(yaw) * sl; z = cz - Math.cos(yaw) * off - Math.sin(yaw) * sl;
      } else { const a = r() * 6.28; x += Math.sin(a) * 1.5; z += Math.cos(a) * 1.5; }
      const o = f.make();
      o.position.set(x, 0, z); o.rotation.y = yaw;
      this.group.add(o);
      bl.props.push(o);
      if (f.solid !== false) bl.cols.push(ph.addBox(x, z, f.w / 2, f.d / 2, yaw, 0, f.h));
    }
  }
  private clearBlock(bl: Block) {
    if (bl.mesh) { bl.mesh.removeFromParent(); bl.mesh.geometry.dispose(); bl.mesh = null; }
    for (const o of bl.props) o.removeFromParent();
    for (const c of bl.cols) this.ctx.physics.remove(c);
    bl.props.length = bl.cols.length = 0;
  }
  private make(x: number, z: number): Block {
    const X = OX + x * SIZE, Z = OZ + z * SIZE;
    const bl: Block = { x, z, fixed: this.isFixed(x, z), mesh: null, cols: [], props: [], box: new THREE.Box3(new THREE.Vector3(X - 0.3, 0, Z - 0.3), new THREE.Vector3(X + SIZE + 0.3, CEIL, Z + SIZE + 0.3)), seen: false, hidden: 0, plan: this.plan(x, z) };
    this.build(bl);
    this.blocks.set(key(x, z), bl);
    return bl;
  }
  /** The rooms with something in them are built once and stay. */
  buildFixed() { for (const k of this.anchored) { const x = Math.floor(k / 1000) - 500, z = (k % 1000) - 500; this.make(x, z); } }

  /* ───────── keeping it ahead of you ───────── */
  private gap(bl: Block, p: { x: number; z: number }) { const b = bl.box; return Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.z - p.z, 0, p.z - b.max.z)); }
  private busy(bl: Block): boolean {
    for (const e of this.ctx.enemies.list) if (e.alive && this.gap(bl, e.pos) < 1) return true;
    for (const c of this.ctx.combat.combatants) {
      if (c.isPlayer || c.faction !== 'pig') continue;
      const g = this.gap(bl, c.pos);
      if (g < 3) return true;
      const X = (bl.box.min.x + bl.box.max.x) / 2 - c.pos.x, Z = (bl.box.min.z + bl.box.max.z) / 2 - c.pos.z;
      if (g < 45 && X * Math.sin(c.yaw) + Z * Math.cos(c.yaw) > -8) return true;
    }
    return false;
  }
  update(dt: number) {
    const { ctx } = this, p = ctx.player.pos, cam = ctx.camera, cx = Math.floor((p.x - OX) / SIZE), cz = Math.floor((p.z - OZ) / SIZE);
    // missing blocks, nearest first; underfoot at once, the rest a few at a time
    let made = 0;
    for (let d = 0; d <= R && made < 2; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue;
      const x = cx + i, z = cz + j;
      if (x < LO || z < LO || x >= HI || z >= HI || this.blocks.has(key(x, z))) continue;
      if (d > 1 && made >= 1) continue;
      this.make(x, z); made++;
    }
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let best: Block | null = null, bd = 1e9;
    for (const [k, bl] of this.blocks) {
      if (Math.max(Math.abs(bl.x - cx), Math.abs(bl.z - cz)) > R + 1) { if (!bl.fixed) { this.clearBlock(bl); this.blocks.delete(k); } else if (bl.mesh) bl.mesh.visible = false; continue; }
      if (bl.fixed) { if (bl.mesh) bl.mesh.visible = true; continue; }
      const view = this.frustum.intersectsBox(bl.box);
      if (view) { bl.seen = true; bl.hidden = 0; continue; }
      bl.hidden += dt;
      const want = this.pending.get(k), g = this.gap(bl, p);
      if (bl.hidden < 0.25 || g < 2.4 || this.gap(bl, cam.position) < 0.8 || (!bl.seen && want === undefined) || made) continue;
      if (g < bd && !this.busy(bl)) { bd = g; best = bl; }
    }
    if (!best) return;
    const k = key(best.x, best.z), v = (this.vers.get(k) ?? 0) + 1;
    this.vers.set(k, Math.max(v, this.pending.get(k) ?? 0));
    this.pending.delete(k);
    best.seen = false;
    this.build(best);
    this.shifts++;
    best.box.getCenter(this.lastShift);
    // now and then you hear it: something heavy sliding, where you just were
    if (bd < 14 && this.shifts % 5 === 0) this.ctx.audio.sfx('gate', { pos: this.lastShift, pitch: 0.45, volume: 0.22 });
  }
  /** Everything around a point, now: for when somebody arrives. */
  settle(x: number, z: number) {
    const cx = Math.floor((x - OX) / SIZE), cz = Math.floor((z - OZ) / SIZE);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = cx + i, Z = cz + j; if (X >= LO && Z >= LO && X < HI && Z < HI && !this.blocks.has(key(X, Z))) this.make(X, Z); }
  }
  /* ───────── the same walls for friends ───────── */
  /** A few [x, z, version] of blocks near you, a different few each time. */
  share(): number[][] {
    const l = [...this.blocks.values()].filter((b) => this.vers.has(key(b.x, b.z))), out: number[][] = [];
    for (let i = 0; i < Math.min(6, l.length); i++) { const b = l[this.shareAt++ % l.length]; out.push([b.x, b.z, this.vers.get(key(b.x, b.z))!]); }
    return out;
  }
  hear(x: number, z: number, v: number) {
    const k = key(x, z), bl = this.blocks.get(k);
    if (x < LO || z < LO || x >= HI || z >= HI || v <= (this.vers.get(k) ?? 0)) return;
    if (!bl) { this.vers.set(k, v); return; }
    if (this.gap(bl, this.ctx.player.pos) < 1.2 || this.frustum.intersectsBox(bl.box)) { this.pending.set(k, v); return; }
    this.vers.set(k, v);
    this.build(bl);
  }
  get size() { return this.blocks.size; }
}
/** The one in this game, once built. */
export const rooms: { now: Endless | null } = { now: null };
