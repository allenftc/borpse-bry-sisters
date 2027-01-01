/**
 * Region building kit.
 *
 *   const b = new Builder(ctx, 'farm');
 *   b.at(16, -30, 0, () => {                       // a frame at world x,z, on the ground, turned by yaw
 *     b.box('stone', 0, 0, 0, 10, 0.4, 8, { solid: true });          // x, y(BOTTOM), z, width, height, depth
 *     b.room({ w: 10, d: 8, h: 2.8, mat: 'paint', inner: 'plaster', front: [{ kind: 'open', w: 1.1, h: 2.1 }] });
 *     b.gableRoof({ y: 2.8, w: 10, d: 8, h: 2.4, mat: 'shingle' });
 *     b.local(2, 0, 5, 0.3, () => b.prop('barrel', 0, 0, 0));      // nested frame
 *   });
 *   b.finish();                                    // merges everything into regionGroup(region). Call once, last.
 *
 * Conventions
 * - Metres, +X right, +Y up, +Z front, all in the current frame. `y` is always the BOTTOM of the piece. Yaw 0 faces +Z.
 * - Materials (`Mat`): a gfx MaterialId, a kit extra ('paint' white boards to tint, 'corrugated', 'shoji', 'window' lit at night,
 *   'cloth' sways, 'rope', 'crop' leaves, 'ceramic', 'plain'), a spec {id, repeat (tiles per metre), roughness…}, or your own THREE.Material.
 *   glow(ctx, hex, night, day) gives self-lit materials. Colour comes from `tint` (sRGB hex, multiplied onto the texture), stored per
 *   vertex, so tinting is free; a new material is a new draw call.
 * - `solid: true` adds a collider (or 'soft': blocks bodies but not camera/projectiles). Nothing else collides except walls, room, stairs,
 *   fences, roofs and props, which do so by default (`solid: false` turns it off). Box tops are walkable; the player steps up 0.5 m.
 * - Long thin pieces in wood get their grain along the length. UVs are metres.
 * - b.near(40, () => …) marks small stuff that is only drawn within 40 m of the camera.
 * - b.prop(name, x, y, z, {yaw, scale, tint}): see kit/props.ts for names; b.define(name, fn, collider) for your own. Instanced when used often.
 * - b.sign({text…}) puts painted boards in a shared atlas. b.light(x,y,z) registers a pooled night light (kit/anim.ts), b.tick(fn) animates.
 * - b.moving(x,y,z,yaw, fn) returns a THREE.Group holding what fn builds, for animated parts (windmill blades, wheels).
 * - buildShrine(b, ctx, 'shrine_kebab') in kit/shrine.ts.
 * - b.patch / b.lane lay worn earth over the terrain; b.smoke(x,y,z) puffs; b.roofPlane / shedRoof / hipRoof (curved eaves) / gableRoof.
 * - b.gy(x, z) = terrain height at a frame-local point, relative to the frame. heightAt may be called only after terrain exists (it does).
 */
import * as THREE from 'three';
import type { Ctx, RegionId } from '../../core/types';
import { addLight, onGlobalTick, onTick, windTime, type LightSpec, type TickFn } from './anim';
import { Buf } from './buf';
import { GRAINED, WEIGHTED, glow, matId, matKey, resolveMat, type Mat } from './mats';
import { registerProps } from './props';

export { addLight, onTick } from './anim';
export { glow, type Mat, type MatSpec } from './mats';
export { buildShrine } from './shrine';

export type V3 = [number, number, number];
export type Solid = boolean | 'soft';
export interface PieceOpts {
  /** sRGB hex multiplied onto the texture. */
  tint?: number;
  yaw?: number;
  /** Tilts around the piece's centre, applied before yaw. */
  rx?: number; rz?: number;
  solid?: Solid;
  /** Random brightness variation, default 0.06. */
  vary?: number;
  /** 0..1 how much the cloth moves at this piece (cloth only). */
  sway?: number;
}
export interface BoxOpts extends PieceOpts { /** edge rounding in metres, default 0.012 for small pieces; 0 = sharp */ bevel?: number; grain?: 'x' | 'y' | 'z' }
export interface CylOpts extends PieceOpts { /** top radius */ r2?: number; seg?: number; /** no caps */ open?: boolean }
export interface Opening {
  /** Centre along the wall from its middle; positive = right when seen from outside. */
  at?: number; w: number; h: number; /** sill height */ y?: number;
  /** open = walk through (frame only); door = leaf, closed unless `ajar`; window = glazed; hole = no frame */
  kind: 'open' | 'door' | 'window' | 'hole' | 'shoji';
  arch?: boolean; frame?: Mat; frameTint?: number; tint?: number; /** door leaf angle in radians */ ajar?: number; /** shutter colour */ shutters?: number; /** window panes across, down */ panes?: [number, number]; /** flower box */ box?: boolean;
}
export interface WallOpts { y?: number; t?: number; openings?: Opening[]; /** extra height of a centred peak */ gable?: number; solid?: Solid; tint?: number; inner?: Mat; innerTint?: number; /** how far below y the wall continues, default 0.5 */ foot?: number }
export interface RoomOpts { x?: number; y?: number; z?: number; w: number; d: number; h: number; t?: number; mat: Mat; tint?: number; inner?: Mat; innerTint?: number; front?: Opening[] | null; back?: Opening[] | null; left?: Opening[] | null; right?: Opening[] | null; /** peak on front/back ('z' ridge) or left/right ('x' ridge) walls */ gable?: number; ridge?: 'x' | 'z'; /** corner posts */ posts?: Mat | false; postTint?: number; solid?: Solid }
export interface RoofOpts { x?: number; y: number; z?: number; w: number; d: number; /** rise */ h: number; over?: number; t?: number; mat?: Mat; tint?: number; ridge?: 'x' | 'z'; /** overlapping rows, 0 = flat sheets */ course?: number; trim?: Mat; trimTint?: number; solid?: Solid }
export interface SignOpts { x: number; y: number; z: number; yaw?: number; rz?: number; w: number; h: number; text: string; sub?: string; bg?: string; fg?: string; font?: string; /** canvas px per metre, default 160 */ res?: number; border?: string; /** draw it yourself (px) */ paint?: (c: CanvasRenderingContext2D, w: number, h: number) => void; /** lit at night */ lit?: boolean; double?: boolean; board?: Mat | false; /** legs down to the ground */ posts?: boolean }
export interface PropOpts { yaw?: number; scale?: number | V3; tint?: number; rx?: number; rz?: number; solid?: Solid }
type PropCol = { r: number; h: number } | { w: number; h: number; d: number } | null;
interface PropDef { parts: Map<string, Bucket>; col: PropCol; soft: boolean; near: number }
interface Bucket { buf: Buf; mat: THREE.Material; cloth: boolean; near: number; shadow: boolean; cx: number; cz: number }
interface Placement { m: THREE.Matrix4; tint: THREE.Color }
interface Frame { m: THREE.Matrix4; yaw: number }

const TMP = new THREE.Vector3(), TMN = new THREE.Vector3(), C = new THREE.Color();
const E = new THREE.Euler(), Q = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
const CELL = 110;
/** Triangles joining the six inset faces of a bevelled box (edges and corners), wound outwards. */
const EDGE_TRIS: [number, number, number][] = (() => {
  const P: number[][] = [], K: number[][] = [];
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
    const a = i === 1 || i === 2 ? 1 : -1, b = i > 1 ? 1 : -1;
    const k = ax === 0 ? [s, b, -s * a] : ax === 1 ? [a, s, -s * b] : [s * a, b, s];
    K.push(k);
    P.push(k.map((v, j) => (j === ax ? v : v * 0.8)));
  }
  const find = (ax: number, k: number[]) => K.findIndex((q, i) => Math.floor(i / 8) === ax && q.every((v, j) => v === k[j]));
  const out: [number, number, number][] = [];
  const tri = (a: number, b: number, c: number) => {
    const u = P[b].map((v, j) => v - P[a][j]), w = P[c].map((v, j) => v - P[a][j]);
    const d = (u[1] * w[2] - u[2] * w[1]) * P[a][0] + (u[2] * w[0] - u[0] * w[2]) * P[a][1] + (u[0] * w[1] - u[1] * w[0]) * P[a][2];
    out.push(d > 0 ? [a, b, c] : [a, c, b]);
  };
  for (let ax = 0; ax < 3; ax++) {
    const p = (ax + 1) % 3, q = (ax + 2) % 3;
    for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
      const k = (v: number) => { const r = [0, 0, 0]; r[ax] = v; r[p] = s1; r[q] = s2; return r; };
      const a = find(p, k(1)), b = find(p, k(-1)), c = find(q, k(-1)), d = find(q, k(1));
      tri(a, b, c); tri(a, c, d);
      if (ax === 0) for (const s0 of [1, -1]) tri(find(0, k(s0)), find(1, k(s0)), find(2, k(s0)));
    }
  }
  return out;
})();
const DARK = 0.66;

export class Builder {
  private buckets = new Map<string, Bucket>();
  private frame: Frame = { m: new THREE.Matrix4(), yaw: 0 };
  private stack: Frame[] = [];
  private defs = new Map<string, PropDef>();
  private placed = new Map<string, Placement[]>();
  private nearDist = 0;
  private shadow = true;
  private recording = false;
  private ground = -1e9;
  private groundAt = '';
  private movers: { group: THREE.Group; buckets: Map<string, Bucket> }[] = [];
  private atlases: Atlas[] = [];
  private s = 1234567;
  readonly group: THREE.Group;

  constructor(readonly ctx: Ctx, readonly region: RegionId) {
    this.group = ctx.world.regionGroup(region);
    registerProps(this);
  }

  /* ───────── frames ───────── */
  /** Frame at a world position, on the ground unless `y` (absolute) is given. */
  at(x: number, z: number, yaw: number, fn: () => void, y = this.ctx.world.heightAt(x, z)) {
    this.stack.push(this.frame);
    this.frame = { m: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), yaw };
    fn();
    this.frame = this.stack.pop()!;
  }
  /** Nested frame. */
  local(x: number, y: number, z: number, yaw: number, fn: () => void) {
    this.stack.push(this.frame);
    this.frame = { m: this.frame.m.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)), yaw: this.frame.yaw + yaw };
    fn();
    this.frame = this.stack.pop()!;
  }
  world(x: number, y: number, z: number, out = new THREE.Vector3()) { return out.set(x, y, z).applyMatrix4(this.frame.m); }
  /** World yaw of a frame-local yaw. */
  wyaw(yaw = 0) { return this.frame.yaw + yaw; }
  /** Terrain height at a local point, in frame coordinates. */
  gy(x: number, z: number): number {
    const p = this.world(x, 0, z, TMP);
    return this.ctx.world.heightAt(p.x, p.z) - p.y;
  }
  /** Seeded random, so a region always looks the same. */
  rnd(a = 0, b = 1) { this.s = (this.s * 48271) % 2147483647; return a + (this.s / 2147483647) * (b - a); }
  seed(n: number) { this.s = (Math.abs(n | 0) % 2147483600) + 1; }
  pick<T>(l: readonly T[]): T { return l[Math.min(l.length - 1, Math.floor(this.rnd() * l.length))]; }
  /** Small things: drawn only within `dist` of the camera. */
  near(dist: number, fn: () => void) { const o = this.nearDist; this.nearDist = dist; fn(); this.nearDist = o; }
  noShadow(fn: () => void) { const o = this.shadow; this.shadow = false; fn(); this.shadow = o; }

  /* ───────── colliders ───────── */
  solidBox(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, soft = false) {
    if (this.recording) return;
    const p = this.world(x, y, z, TMP);
    this.ctx.physics.addBox(p.x, p.z, w / 2, d / 2, this.frame.yaw + yaw, p.y, p.y + h, { soft });
  }
  solidCyl(x: number, y: number, z: number, r: number, h: number, soft = false) {
    if (this.recording) return;
    const p = this.world(x, y, z, TMP);
    this.ctx.physics.addCylinder(p.x, p.z, r, p.y, p.y + h, { soft });
  }
  /** Walkable slope rising from y at local -Z to y+h at +Z (turned by yaw). */
  ramp(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    if (this.recording) return;
    const p = this.world(x, y, z, TMP);
    this.ctx.physics.addRamp(p.x, p.z, w / 2, d / 2, this.frame.yaw + yaw, p.y, p.y + h);
  }

  /* ───────── vertex plumbing ───────── */
  private bucket(mat: Mat, x: number, z: number): Bucket {
    const cx = this.recording ? 0 : Math.floor(x / CELL), cz = this.recording ? 0 : Math.floor(z / CELL);
    const key = `${matKey(mat)}~${this.nearDist}~${this.shadow ? 1 : 0}~${cx}~${cz}`;
    let k = this.buckets.get(key);
    if (!k) {
      const m = resolveMat(this.ctx, mat);
      const shadow = this.shadow && !(m as THREE.MeshStandardMaterial).transparent;
      this.buckets.set(key, (k = { buf: new Buf(), mat: m, cloth: WEIGHTED.has(matId(mat)), near: this.nearDist, shadow, cx, cz }));
    }
    return k;
  }
  private piece: { buf: Buf; m: THREE.Matrix4; n: THREE.Matrix3; r: number; g: number; b: number; sway: number } = { buf: new Buf(), m: new THREE.Matrix4(), n: new THREE.Matrix3(), r: 1, g: 1, b: 1, sway: 0 };
  /** Begin a piece whose own origin is x,y,z in the frame. */
  private begin(mat: Mat, x: number, y: number, z: number, o: PieceOpts) {
    const p = this.piece;
    E.set(o.rx ?? 0, o.yaw ?? 0, o.rz ?? 0, 'YXZ');
    p.m.compose(TMP.set(x, y, z), Q.setFromEuler(E), ONE).premultiply(this.frame.m);
    p.n.setFromMatrix4(p.m);
    const wx = p.m.elements[12], wz = p.m.elements[14];
    p.buf = this.bucket(mat, wx, wz).buf;
    C.setHex(o.tint ?? 0xffffff);
    const v = 1 + this.rnd(-1, 1) * (o.vary ?? 0.06);
    p.r = C.r * v; p.g = C.g * v; p.b = C.b * v;
    p.sway = o.sway ?? 0;
    if (this.recording) this.ground = 0;
    else {
      const at = `${wx.toFixed(1)},${wz.toFixed(1)}`;
      if (at !== this.groundAt) { this.groundAt = at; this.ground = this.ctx.world.heightAt(wx, wz); }
    }
  }
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, sway = this.piece.sway, shade = 1): number {
    const p = this.piece;
    TMP.set(x, y, z).applyMatrix4(p.m);
    TMN.set(nx, ny, nz).applyMatrix3(p.n).normalize();
    if (!(TMN.lengthSq() > 0.5)) TMN.set(0, 1, 0); // collapsed corner: a zero normal would shade as NaN
    // grime: surfaces darken towards the ground
    const k = TMN.y > 0.7 ? shade : shade * (DARK + (1 - DARK) * THREE.MathUtils.clamp((TMP.y - this.ground) / 0.9, 0, 1));
    return p.buf.vert(TMP.x, TMP.y, TMP.z, TMN.x, TMN.y, TMN.z, u, w, p.r * k, p.g * k, p.b * k, sway);
  }

  /* ───────── primitives ───────── */
  box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, o: BoxOpts = {}) {
    this.begin(mat, x, y + h / 2, z, o);
    const hx = w / 2, hy = h / 2, hz = d / 2;
    const min = Math.min(w, h, d);
    const e = Math.min(o.bevel ?? (min < 0.9 ? 0.012 : 0), min * 0.3);
    const grained = GRAINED.has(matId(mat));
    const g = o.grain ?? (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z');
    const ou = grained ? this.rnd(0, 8) : x, ov = grained ? this.rnd(0, 8) : 0;
    const oy = grained ? 0 : y + hy, oz = grained ? 0 : z;
    // plank photo: six boards per tile; narrow pieces start on a board's edge so no seam shows
    const siding = matId(mat) === 'planks', width = g === 'x' ? Math.max(h, d) : g === 'y' ? Math.max(w, d) : Math.max(w, h);
    const across = siding ? (Math.floor(this.rnd(0, 6)) / 6 - 0.02) * 2 + width / 2 : 0;
    const ids: number[] = [];
    // face order: +x -x +y -y +z -z, 4 corners each
    const face = (ax: 0 | 1 | 2, s: 1 | -1) => {
      for (let i = 0; i < 4; i++) {
        const a = i === 1 || i === 2 ? 1 : -1, b = i > 1 ? 1 : -1;
        let px = 0, py = 0, pz = 0, u = 0, t = 0;
        if (ax === 0) { px = s * hx; py = b * (hy - e); pz = -s * a * (hz - e); if (g === 'z') { u = py; t = pz; } else { u = pz; t = py; } }
        else if (ax === 1) { py = s * hy; px = a * (hx - e); pz = -s * b * (hz - e); if (g === 'x') { u = pz; t = px; } else { u = px; t = pz; } }
        else { pz = s * hz; px = s * a * (hx - e); py = b * (hy - e); if (g === 'x') { u = py; t = px; } else { u = px; t = py; } }
        if (!grained) { if (ax === 0) { u = pz + oz; t = py + oy; } else if (ax === 1) { u = px + ou; t = pz + oz; } else { u = px + ou; t = py + oy; } }
        else if (siding) { const q = u; u = t + ov; t = q + across; } // the plank photo runs sideways
        else { u += ou + ax * 0.37; t += ov; }
        ids.push(this.v(px, py, pz, ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0, u, t));
      }
    };
    face(0, 1); face(0, -1); face(1, 1); face(1, -1); face(2, 1); face(2, -1);
    const B = this.piece.buf;
    for (let f = 0; f < 6; f++) B.quad(ids[f * 4], ids[f * 4 + 1], ids[f * 4 + 2], ids[f * 4 + 3]);
    if (e > 0) {
      for (const t of EDGE_TRIS) B.tri(ids[t[0]], ids[t[1]], ids[t[2]]);
    }
    if (o.solid) this.solidBox(x, y, z, w, h, d, o.yaw ?? 0, o.solid === 'soft');
  }

  /** Squared timber between two points. `w` across, `h` vertical-ish thickness. */
  beam(mat: Mat, a: V3, c: V3, w: number, h = w, o: BoxOpts = {}) {
    const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
    const l = Math.hypot(dx, dy, dz), f = Math.hypot(dx, dz);
    this.box(mat, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - h / 2, (a[2] + c[2]) / 2, w, h, l, { ...o, yaw: f > 1e-4 ? Math.atan2(dx, dz) : o.yaw ?? 0, rx: -Math.atan2(dy, f), grain: 'z', solid: false });
  }

  /** Surface of revolution. Profile is [radius, y] from bottom to top (outside). */
  lathe(mat: Mat, x: number, y: number, z: number, profile: [number, number][], o: CylOpts = {}) {
    this.begin(mat, x, y, z, o);
    const rMax = profile.reduce((m, p) => Math.max(m, p[0]), 0);
    const seg = o.seg ?? Math.max(8, Math.min(28, Math.round(10 + rMax * 12)));
    const around = Math.max(1, Math.round(rMax * Math.PI * 2));
    const ou = this.rnd(0, 5);
    const nr = profile.length;
    let len = 0;
    const rows: number[][] = [];
    for (let j = 0; j < nr; j++) {
      const [r, py] = profile[j];
      if (j) len += Math.hypot(r - profile[j - 1][0], py - profile[j - 1][1]);
      // hard edges where the profile turns sharply
      const seg1 = j ? [profile[j][1] - profile[j - 1][1], -(profile[j][0] - profile[j - 1][0])] : null;
      const seg2 = j < nr - 1 ? [profile[j + 1][1] - profile[j][1], -(profile[j + 1][0] - profile[j][0])] : null;
      const nrm = (s: number[]) => { const l = Math.hypot(s[0], s[1]) || 1; return [s[0] / l, s[1] / l]; };
      const n1 = seg1 && nrm(seg1), n2 = seg2 && nrm(seg2);
      const ring = (n: number[]) => {
        const row: number[] = [];
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
          row.push(this.v(s * r, py, c * r, s * n[0], n[1], c * n[0], (i / seg) * around + ou, len));
        }
        return row;
      };
      if (n1 && n2 && n1[0] * n2[0] + n1[1] * n2[1] > 0.6) { const r1 = ring(nrm([n1[0] + n2[0], n1[1] + n2[1]])); rows.push(r1, r1); }
      else { if (n1) rows.push(ring(n1)); if (n2) rows.push(ring(n2)); }
    }
    for (let j = 0; j < rows.length; j += 2)
      for (let i = 0; i < seg; i++) {
        const a = rows[j], c = rows[j + 1];
        this.piece.buf.quad(a[i], a[i + 1], c[i + 1], c[i]);
      }
    if (o.solid) this.solidCyl(x, y + Math.min(...profile.map((p) => p[1])), z, rMax, Math.max(...profile.map((p) => p[1])) - Math.min(...profile.map((p) => p[1])), o.solid === 'soft');
  }
  /** Cylinder / cone; `y` is the bottom. Tilts pivot on its centre. */
  cyl(mat: Mat, x: number, y: number, z: number, r: number, h: number, o: CylOpts = {}) {
    const r2 = o.r2 ?? r, e = Math.min(0.015, r * 0.15, h * 0.2);
    const pr: [number, number][] = o.open ? [[r, -h / 2], [r2, h / 2]] : [[0, -h / 2], [r - e, -h / 2], [r, -h / 2 + e], [r2, h / 2 - e], [Math.max(0, r2 - e), h / 2], [0, h / 2]];
    if (r2 < 0.005 && !o.open) pr.splice(3, 3, [0, h / 2]);
    this.lathe(mat, x, y + h / 2, z, pr, { ...o, seg: o.seg ?? Math.max(8, Math.min(28, Math.round(8 + r * 14))), solid: false });
    if (o.solid) this.solidCyl(x, y, z, Math.max(r, r2), h, o.solid === 'soft');
  }
  /** Ellipsoid centred at x,y,z (y is the CENTRE here). */
  ball(mat: Mat, x: number, y: number, z: number, r: number, o: PieceOpts & { sx?: number; sy?: number; sz?: number; seg?: number; /** lumpy rock/dough */ lump?: number } = {}) {
    this.begin(mat, x, y, z, o);
    const su = o.seg ?? Math.max(8, Math.min(24, Math.round(8 + r * 12))), sv = Math.max(5, Math.round(su * 0.6));
    const sx = r * (o.sx ?? 1), sy = r * (o.sy ?? 1), sz = r * (o.sz ?? 1);
    const ph = this.rnd(0, 20), ids: number[] = [];
    const rad = (a: number, c: number) => 1 + (o.lump ?? 0) * (Math.sin(a * 2 + ph) * 0.45 + Math.sin(a * 3 + c * 4 + ph * 2) * 0.35 + Math.sin(c * 5 + ph * 3) * 0.3);
    for (let j = 0; j <= sv; j++)
      for (let i = 0; i <= su; i++) {
        const a = (i / su) * Math.PI * 2, c = (j / sv) * Math.PI, s = Math.sin(c);
        const nx = Math.sin(a) * s, ny = -Math.cos(c), nz = Math.cos(a) * s;
        const k = rad(a, c) * (j === 0 || j === sv ? 1 / rad(a, c) : 1);
        ids.push(this.v(nx * sx * k, ny * sy * k, nz * sz * k, nx / sx, ny / sy, nz / sz, (i / su) * Math.max(1, Math.round(r * 6)), (j / sv) * Math.PI * r));
      }
    const w = su + 1;
    for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) this.piece.buf.quad(ids[j * w + i], ids[j * w + i + 1], ids[(j + 1) * w + i + 1], ids[(j + 1) * w + i]);
  }
  /** Ring lying flat (rx: PI/2 to stand it up). `arc` in radians. */
  torus(mat: Mat, x: number, y: number, z: number, R: number, r: number, o: PieceOpts & { seg?: number; arc?: number } = {}) {
    this.begin(mat, x, y, z, o);
    const arc = o.arc ?? Math.PI * 2, n = o.seg ?? Math.max(10, Math.round(R * 20)), m = 7, ids: number[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const a = (i / n) * arc, c = (j / m) * Math.PI * 2, k = R + r * Math.cos(c);
      ids.push(this.v(Math.sin(a) * k, r * Math.sin(c), Math.cos(a) * k, Math.sin(a) * Math.cos(c), Math.sin(c), Math.cos(a) * Math.cos(c), (j / m) * r * 6, a * R));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; this.piece.buf.quad(a + ids[0], a + m + 1 + ids[0], a + m + 2 + ids[0], a + 1 + ids[0]); }
  }
  /** Round bar through points. `r` may be a function of 0..1 along it. `smooth` runs a spline through them. */
  tube(mat: Mat, pts: V3[], r: number | ((t: number) => number), o: PieceOpts & { seg?: number; smooth?: number } = {}) {
    let P = pts.map((p) => new THREE.Vector3(...p));
    if (o.smooth && P.length > 2) P = new THREE.CatmullRomCurve3(P).getPoints(o.smooth);
    this.begin(mat, 0, 0, 0, o);
    const R = typeof r === 'number' ? () => r : r;
    const m = o.seg ?? Math.max(5, Math.min(14, Math.round(5 + R(0.3) * 24)));
    const tan = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
    let len = 0;
    const around = Math.max(0.1, R(0.5) * Math.PI * 2);
    const ids: number[] = [];
    for (let i = 0; i < P.length; i++) {
      tan.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
      if (i === 0) { up.set(0, 1, 0); if (Math.abs(tan.y) > 0.95) up.set(1, 0, 0); }
      side.crossVectors(tan, up).normalize();
      up.crossVectors(side, tan).normalize();
      if (i) len += P[i].distanceTo(P[i - 1]);
      const rr = R(i / (P.length - 1));
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * Math.PI * 2;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        ids.push(this.v(P[i].x + n.x * rr, P[i].y + n.y * rr, P[i].z + n.z * rr, n.x, n.y, n.z, (j / m) * around, len));
      }
    }
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < m; j++) { const a = ids[0] + i * (m + 1) + j; this.piece.buf.quad(a, a + 1, a + m + 2, a + m + 1); }
    for (const [i, s] of [[0, -1], [P.length - 1, 1]] as const) {
      const rr = R(i ? 1 : 0);
      if (rr < 0.012) continue;
      tan.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize().multiplyScalar(s);
      const c = this.v(P[i].x, P[i].y, P[i].z, tan.x, tan.y, tan.z, 0, 0);
      const ring: number[] = [];
      for (let j = 0; j <= m; j++) { const k = (ids[0] + i * (m + 1) + j) * 3, B = this.piece.buf; TMP.fromArray(B.pos, k); ring.push(B.vert(TMP.x, TMP.y, TMP.z, B.nor[c * 3], B.nor[c * 3 + 1], B.nor[c * 3 + 2], Math.cos((j / m) * 6.283) * rr, Math.sin((j / m) * 6.283) * rr, B.col[c * 3], B.col[c * 3 + 1], B.col[c * 3 + 2])); }
      for (let j = 0; j < m; j++) { if (s > 0) this.piece.buf.tri(c, ring[j], ring[j + 1]); else this.piece.buf.tri(c, ring[j + 1], ring[j]); }
    }
  }
  /** Hanging rope or cable with a sag. */
  rope(a: V3, c: V3, sag = 0.3, r = 0.012, o: PieceOpts & { mat?: Mat } = {}) {
    this.tube(o.mat ?? 'rope', ropePts(a, c, sag, 12), r, { ...o, seg: 5 });
  }
  /** Flat polygon (fan from the first point), wound counter-clockwise as seen from its front. UV along its own plane. */
  poly(mat: Mat, pts: V3[], o: PieceOpts & { back?: boolean; sways?: number[] } = {}) {
    this.begin(mat, 0, 0, 0, o);
    const a = new THREE.Vector3(...pts[0]), n = new THREE.Vector3();
    const P = pts.map((p) => new THREE.Vector3(...p));
    for (let i = 1; i < P.length - 1; i++) n.add(P[i].clone().sub(a).cross(P[i + 1].clone().sub(a)));
    n.normalize();
    const u = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const w = new THREE.Vector3().crossVectors(n, u);
    for (const s of o.back ? [1, -1] : [1]) {
      const ids = P.map((p, i) => this.v(p.x, p.y, p.z, n.x * s, n.y * s, n.z * s, p.dot(u), p.dot(w), o.sways?.[i] ?? o.sway ?? 0));
      for (let i = 1; i < ids.length - 1; i++) { if (s > 0) this.piece.buf.tri(ids[0], ids[i], ids[i + 1]); else this.piece.buf.tri(ids[0], ids[i + 1], ids[i]); }
    }
  }
  /** Parametric sheet: fn(u,v) → point, u,v in 0..1. Front is where du × dv points. UVs are measured in metres. */
  sheet(mat: Mat, nu: number, nv: number, fn: (u: number, v: number) => V3, o: PieceOpts & { back?: boolean; swayAt?: (u: number, v: number) => number; tintAt?: (u: number, v: number) => number } = {}) {
    this.begin(mat, 0, 0, 0, o);
    const P: THREE.Vector3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(new THREE.Vector3(...fn(i / nu, j / nv)));
    const w = nu + 1, du = new THREE.Vector3(), dv = new THREE.Vector3(), n = new THREE.Vector3();
    const U = new Float32Array(P.length), V = new Float32Array(P.length);
    const mid = Math.floor(nv / 2) * w, midU = Math.floor(nu / 2);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * w + i;
      U[k] = i ? U[k - 1] + P[mid + i].distanceTo(P[mid + i - 1]) : 0;
      V[k] = j ? V[k - w] + P[j * w + midU].distanceTo(P[(j - 1) * w + midU]) : 0;
    }
    const base = [this.piece.r, this.piece.g, this.piece.b];
    for (const s of o.back ? [1, -1] : [1]) {
      const ids: number[] = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = j * w + i;
        du.copy(P[j * w + Math.min(nu, i + 1)]).sub(P[j * w + Math.max(0, i - 1)]);
        dv.copy(P[Math.min(nv, j + 1) * w + i]).sub(P[Math.max(0, j - 1) * w + i]);
        n.crossVectors(du, dv).normalize().multiplyScalar(s);
        if (o.tintAt) { C.setHex(o.tintAt(i / nu, j / nv)); this.piece.r = base[0] * C.r; this.piece.g = base[1] * C.g; this.piece.b = base[2] * C.b; }
        ids.push(this.v(P[k].x, P[k].y, P[k].z, n.x, n.y, n.z, U[k], V[k], o.swayAt ? o.swayAt(i / nu, j / nv) : o.sway ?? 0));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = ids[j * w + i], b = ids[j * w + i + 1], c = ids[(j + 1) * w + i + 1], d = ids[(j + 1) * w + i];
        if (s > 0) this.piece.buf.quad(a, b, c, d); else this.piece.buf.quad(a, d, c, b);
      }
    }
  }
  /** Extrude a 2D outline [x,y] (with optional holes) by `depth`, centred on z. */
  extrude(mat: Mat, outline: [number, number][] | THREE.Shape, depth: number, x = 0, y = 0, z = 0, o: PieceOpts & { bevel?: number } = {}) {
    const sh = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1])));
    const bv = o.bevel ?? 0;
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth - bv * 2, curveSegments: 10, bevelEnabled: bv > 0, bevelSize: bv, bevelThickness: bv, bevelOffset: -bv, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2 + bv);
    this.geo(mat, g, x, y, z, o);
  }
  /** Any BufferGeometry at a position. Uses its own normals and UVs. The geometry is consumed. */
  geo(mat: Mat, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, o: PieceOpts & { uvScale?: number } = {}) {
    this.begin(mat, x, y, z, o);
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = o.uvScale ?? 1;
    const b0 = this.piece.buf.n;
    for (let i = 0; i < p.count; i++) this.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u ? u.getX(i) * k : 0, u ? u.getY(i) * k : 0);
    const ix = g.index;
    for (let i = 0; i < (ix ? ix.count : p.count); i += 3) this.piece.buf.tri(b0 + (ix ? ix.getX(i) : i), b0 + (ix ? ix.getX(i + 1) : i + 1), b0 + (ix ? ix.getX(i + 2) : i + 2));
    g.dispose();
  }

  /* ───────── architecture ───────── */
  /** Wall from (x0,z0) to (x1,z1). Its outside is on your right as you walk from the first point to the second. */
  wall(mat: Mat, x0: number, z0: number, x1: number, z1: number, h: number, o: WallOpts = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), t = o.t ?? 0.2, y = o.y ?? 0, foot = o.foot ?? 0.5;
    const ops = [...(o.openings ?? [])].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
    this.local((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => {
      const shape = () => {
        const s = new THREE.Shape();
        s.moveTo(-L / 2, -foot);
        for (const p of ops) {
          const sill = p.y ?? 0, c = p.at ?? 0, r = p.w / 2;
          if (sill > 0.05) {
            const hole = new THREE.Path();
            hole.moveTo(c - r, sill); hole.lineTo(c + r, sill);
            if (p.arch) { hole.lineTo(c + r, sill + p.h - r); hole.absarc(c, sill + p.h - r, r, 0, Math.PI, false); } else { hole.lineTo(c + r, sill + p.h); hole.lineTo(c - r, sill + p.h); }
            hole.closePath();
            s.holes.push(hole);
          } else {
            s.lineTo(c - r, -foot);
            if (p.arch) { s.lineTo(c - r, p.h - r); s.absarc(c, p.h - r, r, Math.PI, 0, true); } else { s.lineTo(c - r, p.h); s.lineTo(c + r, p.h); }
            s.lineTo(c + r, -foot);
          }
        }
        s.lineTo(L / 2, -foot); s.lineTo(L / 2, h);
        if (o.gable) s.lineTo(0, h + o.gable);
        s.lineTo(-L / 2, h);
        s.closePath();
        return s;
      };
      if (o.inner) {
        this.extrude(mat, shape(), t / 2, 0, 0, t / 4, { tint: o.tint, vary: 0.02 });
        this.extrude(o.inner, shape(), t / 2, 0, 0, -t / 4, { tint: o.innerTint, vary: 0.02 });
      } else this.extrude(mat, shape(), t, 0, 0, 0, { tint: o.tint, vary: 0.02 });
      for (const p of ops) this.opening(p, t);
      if (o.solid !== false) {
        const soft = o.solid === 'soft';
        let x = -L / 2;
        for (const p of ops) {
          const walk = (p.y ?? 0) < 0.5 && (p.kind === 'open' || p.kind === 'hole' || p.kind === 'shoji' || (p.kind === 'door' && p.ajar));
          if (!walk) continue;
          const a = (p.at ?? 0) - p.w / 2, c = a + p.w;
          if (a - x > 0.02) this.solidBox((a + x) / 2, -foot, 0, a - x, h + foot, t, 0, soft);
          if (h - p.h > 0.05) this.solidBox(p.at ?? 0, p.h, 0, p.w, h - p.h, t, 0, soft);
          x = c;
        }
        if (L / 2 - x > 0.02) this.solidBox((L / 2 + x) / 2, -foot, 0, L / 2 - x, h + foot, t, 0, soft);
        if (o.gable) { const n = Math.max(2, Math.ceil(o.gable / 0.8)); for (let i = 0; i < n; i++) this.solidBox(0, h + (o.gable * i) / n, 0, L * (1 - (i + 0.5) / n), o.gable / n, t, 0, soft); }
      }
    });
  }
  /** Trim, glass and leaves of an opening, in the wall's frame. */
  private opening(p: Opening, t: number) {
    if (p.kind === 'hole') return;
    const c = p.at ?? 0, y = p.y ?? 0, f = p.frame ?? 'paint', ft = p.frameTint ?? 0xf1ece0, r = p.w / 2;
    const k = Math.min(0.11, 0.05 + p.w * 0.035), d = t + 0.06;
    if (p.arch) {
      const s = new THREE.Shape();
      s.moveTo(-r - k, 0); s.lineTo(-r + 0.01, 0); s.lineTo(-r + 0.01, p.h - r); s.absarc(0, p.h - r, r - 0.01, Math.PI, 0, true); s.lineTo(r - 0.01, 0); s.lineTo(r + k, 0); s.lineTo(r + k, p.h - r);
      s.absarc(0, p.h - r, r + k, 0, Math.PI, false); s.closePath();
      this.extrude(f, s, d, c, y, 0, { tint: ft });
    } else {
      for (const s of [-1, 1]) this.box(f, c + s * (r + k / 2 - 0.01), y, 0, k, p.h, d, { tint: ft });
      this.box(f, c, y + p.h - 0.01, 0, p.w + k * 2 + 0.06, k * 1.25, d + 0.05, { tint: ft });
    }
    if (p.kind === 'window') {
      this.box(f, c, y - k, 0.03, p.w + k * 2 + 0.1, k, d + 0.14, { tint: ft });
      const gh = p.arch ? p.h - r : p.h;
      this.box('window', c, y, 0, p.w, gh, 0.02, { bevel: 0, vary: 0.1 });
      if (p.arch) this.geo('window', new THREE.CircleGeometry(r, 14, 0, Math.PI), c, y + gh, 0.011), this.geo('window', new THREE.CircleGeometry(r, 14, 0, Math.PI), c, y + gh, -0.011, { yaw: Math.PI });
      const [nx, ny] = p.panes ?? [p.w > 0.9 ? 3 : 2, p.h > 0.9 ? 3 : 2];
      for (let i = 1; i < nx; i++) this.box(f, c - r + (p.w * i) / nx, y, 0, 0.032, p.h - (p.arch ? 0.06 : 0), 0.06, { tint: ft, bevel: 0 });
      for (let i = 1; i < ny; i++) this.box(f, c, y + (gh * i) / ny - 0.016, 0, p.w, 0.032, 0.05, { tint: ft, bevel: 0 });
      if (p.shutters !== undefined) for (const s of [-1, 1]) {
        const sw = Math.min(0.5, p.w * 0.48), sx = c + s * (r + k + sw / 2 + 0.02);
        this.box('paint', sx, y, t / 2 + 0.035, sw, p.h, 0.045, { tint: p.shutters });
        for (const fy of [0.1, 0.84]) this.box('paint', sx, y + p.h * fy, t / 2 + 0.065, sw - 0.06, 0.07, 0.025, { tint: p.shutters });
      }
      if (p.box) this.near(70, () => {
        this.box('planks', c, y - 0.3, t / 2 + 0.16, p.w, 0.2, 0.22, { tint: 0xb08a60 });
        for (let i = 0; i < p.w * 7; i++) {
          const fx = c + this.rnd(-r + 0.08, r - 0.08), fz = t / 2 + this.rnd(0.08, 0.24), fy = y - 0.08 + this.rnd(0, 0.14);
          this.ball('crop', fx, y - 0.1, fz, 0.07, { tint: 0x55803a, seg: 6, lump: 0.3 });
          this.ball('plain', fx, fy + 0.04, fz, 0.035, { tint: this.pick([0xe0453a, 0xf4c542, 0xf3f0ea, 0xd96aa8]), seg: 6 });
        }
      });
    } else if (p.kind === 'door') {
      const lw = p.w - 0.02, lh = p.h - 0.03;
      this.local(c - r, y, 0, -(p.ajar ?? 0), () => {
        this.box('paint', lw / 2, 0.015, 0, lw, lh, 0.055, { tint: p.tint ?? 0x7a5636, grain: 'y' });
        for (const fy of [0.06, 0.45, 0.88]) this.box('paint', lw / 2, lh * fy, 0, lw - 0.05, 0.14, 0.085, { tint: p.tint ?? 0x7a5636 });
        for (const s of [1, -1]) this.ball('metal', lw - 0.1, 1, s * 0.07, 0.035, { tint: 0xc9a24a, seg: 8 });
      });
      if (p.ajar) { const a = -p.ajar; this.solidBox(c - r + (Math.cos(a) * lw) / 2, y, (-Math.sin(a) * lw) / 2, lw, lh, 0.08, a); }
    } else if (p.kind === 'shoji') {
      // one leaf slid aside over the other: half the opening is free
      const lw = p.w / 2;
      for (const [sx, sz] of [[-1, 0.03], [-0.86, -0.05]]) this.local(c + sx * (r - lw / 2), y, sz, 0, () => this.shojiPanel(lw, p.h));
      this.solidBox(c - r + lw / 2 + 0.06, y, 0, lw + 0.1, p.h, 0.12);
    }
  }
  /** Paper screen in a lattice, standing at the frame origin, facing +Z. */
  shojiPanel(w: number, h: number, kick = 0.35) {
    const f = { tint: 0x4a3324 };
    this.box('shoji', 0, kick, 0, w - 0.06, h - kick - 0.04, 0.012, { bevel: 0, vary: 0.02 });
    for (const s of [-1, 1]) this.box('wood', s * (w / 2 - 0.03), 0, 0, 0.06, h, 0.045, f);
    for (const y of [0, kick - 0.04, h - 0.07]) this.box('wood', 0, y, 0, w - 0.1, 0.07, 0.045, f);
    if (kick > 0.1) this.box('wood', 0, 0.06, 0, w - 0.1, kick - 0.08, 0.02, { tint: 0x8a6446, grain: 'x' });
    const nx = Math.max(2, Math.round(w / 0.26)), ny = Math.max(3, Math.round((h - kick) / 0.3));
    for (let i = 1; i < nx; i++) this.box('wood', -w / 2 + (w * i) / nx, kick, 0, 0.018, h - kick - 0.05, 0.03, { ...f, bevel: 0 });
    for (let i = 1; i < ny; i++) this.box('wood', 0, kick + ((h - kick) * i) / ny, 0, w - 0.1, 0.018, 0.028, { ...f, bevel: 0 });
  }
  /** Four walls around the frame origin. Pass null for a side to leave it out. */
  room(o: RoomOpts) {
    const x = o.x ?? 0, z = o.z ?? 0, y = o.y ?? 0, a = o.w / 2, c = o.d / 2, t = o.t ?? 0.2;
    const ridge = o.ridge ?? 'x';
    const w = (side: Opening[] | null | undefined, x0: number, z0: number, x1: number, z1: number, gable: boolean) => {
      if (side === null) return;
      this.wall(o.mat, x + x0, z + z0, x + x1, z + z1, o.h, { y, t, openings: side, tint: o.tint, inner: o.inner, innerTint: o.innerTint, gable: gable ? o.gable : 0, solid: o.solid });
    };
    w(o.front, -a, c, a, c, ridge === 'z'); w(o.right, a, c, a, -c, ridge === 'x');
    w(o.back, a, -c, -a, -c, ridge === 'z'); w(o.left, -a, -c, -a, c, ridge === 'x');
    if (o.posts !== false) for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(o.posts ?? 'paint', x + sx * a, y - 0.5, z + sz * c, t + 0.07, o.h + 0.5, t + 0.07, { tint: o.postTint ?? 0xf1ece0 });
  }
  /** Pitched roof; y is the eaves (top of the walls), w × d the walls' footprint. */
  gableRoof(o: RoofOpts) {
    const rx = (o.ridge ?? 'x') === 'x', W = rx ? o.w : o.d, D = rx ? o.d : o.w, ov = o.over ?? 0.45, t = o.t ?? 0.09;
    const mat = o.mat ?? 'shingle', course = o.course ?? (matId(mat) === 'corrugated' || matId(mat) === 'rust' || matId(mat) === 'metal' ? 0 : 0.34);
    this.local(o.x ?? 0, o.y, o.z ?? 0, rx ? 0 : Math.PI / 2, () => {
      const half = D / 2, k = o.h / half, run = half + ov, L = Math.hypot(run, run * k), hw = W / 2 + ov * 0.8, top = o.h + t;
      const cs = run / L, sn = (run * k) / L;
      for (const s of [1, -1]) {
        // point on the slope: q metres down from the ridge, lifted by e
        const P = (x: number, q: number, e: number): V3 => [x * s, top - q * sn + e * cs, s * (q * cs + e * sn)];
        if (course > 0) {
          const n = Math.max(2, Math.round(L / course));
          for (let i = 0; i < n; i++) {
            const q0 = (L * i) / n, q1 = (L * (i + 1)) / n + 0.02, lift = 0.035;
            const shade = { tint: o.tint, vary: 0.1 };
            this.roofRow(mat, P(-hw, q1, lift), P(hw, q1, lift), P(hw, q0, 0), P(-hw, q0, 0), shade, q0);
            this.poly(mat, [P(-hw, q1, 0), P(hw, q1, 0), P(hw, q1, lift), P(-hw, q1, lift)], shade);
          }
        } else this.roofRow(mat, P(-hw, L, 0.01), P(hw, L, 0.01), P(hw, 0, 0.01), P(-hw, 0, 0.01), { tint: o.tint, vary: 0.02 }, 0);
        // underside boards, barge boards and fascia
        this.poly('planks', [P(-hw, 0, -t), P(hw, 0, -t), P(hw, L, -t), P(-hw, L, -t)], { tint: 0xb39a7c });
        const tr = o.trim ?? 'paint', tt = { tint: o.trimTint ?? 0xf1ece0 };
        for (const e of [-1, 1]) this.beam(tr, P(e * (hw + 0.015), -0.02, -t * 0.6), P(e * (hw + 0.015), L + 0.01, -t * 0.6), 0.04, t + 0.16, tt);
        this.beam(tr, P(-hw, L + 0.005, -t * 0.45), P(hw, L + 0.005, -t * 0.45), 0.03, t + 0.05, tt);
      }
      this.cyl(mat, 0, top - 0.03 - hw, 0, 0.09, hw * 2, { rz: Math.PI / 2, tint: o.tint, seg: 8 });
      if (o.solid !== false) {
        const n = Math.ceil(o.h / 0.45), R = o.h + ov * k;
        for (let i = 0; i < n; i++) {
          const yTop = top - (R * i) / n, zo = (run * (i + 1)) / n, zi = (run * i) / n;
          for (const s of [1, -1]) this.solidBox(0, yTop - R / n - 0.05, (s * (zo + zi)) / 2, hw * 2, R / n + 0.05, zo - zi);
        }
      }
    });
  }
  /** Roof plane through four points: eave left, eave right, ridge right, ridge left (seen from outside). Rows of shingles, boards underneath, step colliders. */
  roofPlane(mat: Mat, el: V3, er: V3, rr: V3, rl: V3, o: { tint?: number; course?: number; t?: number; solid?: Solid; under?: number; trim?: Mat; trimTint?: number } = {}) {
    const A = new THREE.Vector3(...el), B = new THREE.Vector3(...er), Cc = new THREE.Vector3(...rr), D = new THREE.Vector3(...rl);
    const n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), L = D.distanceTo(A), t = o.t ?? 0.09;
    const course = o.course ?? (['corrugated', 'rust', 'metal'].includes(matId(mat)) ? 0 : 0.34), k = course > 0 ? Math.max(1, Math.round(L / course)) : 1;
    const P = (u: number, v: number, e: number): V3 => { const l = A.clone().lerp(D, v), r = B.clone().lerp(Cc, v); return l.lerp(r, u).addScaledVector(n, e).toArray() as V3; };
    for (let i = 0; i < k; i++) {
      const v0 = Math.max(0, i / k - 0.02 / L), v1 = (i + 1) / k, lift = course > 0 ? 0.035 : 0;
      const so = { tint: o.tint, vary: course > 0 ? 0.1 : 0.02 };
      this.roofRow(mat, P(0, v0, t + lift), P(1, v0, t + lift), P(1, v1, t), P(0, v1, t), so, L * (1 - v1));
      if (lift) this.poly(mat, [P(0, v0, t), P(1, v0, t), P(1, v0, t + lift), P(0, v0, t + lift)], so);
    }
    this.poly('planks', [P(0, 1, 0), P(1, 1, 0), P(1, 0, 0), P(0, 0, 0)], { tint: o.under ?? 0xb39a7c });
    const tr = o.trim ?? 'paint', tt = { tint: o.trimTint ?? 0xf1ece0 };
    for (const u of [0, 1]) this.beam(tr, P(u, -0.01, t * 0.5), P(u, 1, t * 0.5), 0.045, t + 0.14, tt);
    this.beam(tr, P(0, -0.005, t * 0.5), P(1, -0.005, t * 0.5), 0.035, t + 0.05, tt);
    if (o.solid !== false) {
      const rise = D.y - A.y, c = Math.max(1, Math.ceil(rise / 0.45)), yaw = Math.atan2(-(B.z - A.z), B.x - A.x);
      for (let i = 0; i < c; i++) {
        const a = A.clone().lerp(D, i / c), b = B.clone().lerp(Cc, i / c), a1 = A.clone().lerp(D, (i + 1) / c);
        const run = Math.hypot(a1.x - a.x, a1.z - a.z), m = a.clone().add(b).multiplyScalar(0.5);
        m.x += (a1.x - a.x) / 2; m.z += (a1.z - a.z) / 2;
        this.solidBox(m.x, a.y - 0.05, m.z, a.distanceTo(b), rise / c + 0.05 + t, run + 0.02, yaw);
      }
    }
  }
  /** Lean-to roof: high edge (y) at z, dropping by `drop` towards +Z over d metres. */
  shedRoof(x: number, y: number, z: number, w: number, d: number, drop: number, o: { mat?: Mat; tint?: number; solid?: Solid; trimTint?: number } = {}) {
    this.roofPlane(o.mat ?? 'shingle', [x - w / 2, y - drop, z + d], [x + w / 2, y - drop, z + d], [x + w / 2, y, z], [x - w / 2, y, z], { tint: o.tint, solid: o.solid, trimTint: o.trimTint });
  }

  /* ───────── ground decals ───────── */
  /** Worn ground with ragged faded edges, laid over the terrain. mat: 'path' dirt, 'mud' wet, 'gravelpath', 'sandpath'. */
  patch(x: number, z: number, w: number, d: number, o: { mat?: Mat; tint?: number; yaw?: number; edge?: number; lift?: number; rect?: boolean } = {}) {
    const nu = Math.max(6, Math.min(40, Math.round(w / 1.2))), nv = Math.max(6, Math.min(40, Math.round(d / 1.2))), e = o.edge ?? 0.35;
    const c = Math.cos(o.yaw ?? 0), s = Math.sin(o.yaw ?? 0);
    this.noShadow(() => this.sheet(o.mat ?? 'path', nu, nv, (u, v) => { const lx = (u - 0.5) * w, lz = (0.5 - v) * d, px = x + lx * c + lz * s, pz = z - lx * s + lz * c; return [px, this.gy(px, pz) + (o.lift ?? 0.03), pz]; }, {
      tint: o.tint, vary: 0,
      swayAt: (u, v) => { const a = Math.abs(u - 0.5) * 2, b = Math.abs(v - 0.5) * 2; return Math.max(0, Math.min(1, (1 - (o.rect ? Math.max(a, b) : Math.hypot(a, b))) / e)); },
    }));
    const p = this.world(x, 0, z, TMP);
    if (Math.max(w, d) < 14) this.ctx.world.clear(p.x, p.z, Math.min(w, d) * 0.42);
  }
  /** Trodden path along points. */
  lane(pts: [number, number][], w: number, o: { mat?: Mat; tint?: number; lift?: number } = {}) {
    const C3 = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0, p[1]))), L = C3.getLength(), n = Math.max(4, Math.round(L / 1.5));
    const P = C3.getSpacedPoints(n);
    this.noShadow(() => this.sheet(o.mat ?? 'path', 6, n, (u, v) => {
      const i = Math.round(v * n), t = P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), q = (u - 0.5) * w * (1 + 0.15 * Math.sin(i * 0.9));
      const px = P[i].x - t.z * q, pz = P[i].z + t.x * q;
      return [px, this.gy(px, pz) + (o.lift ?? 0.025), pz];
    }, { tint: o.tint, vary: 0, swayAt: (u, v) => Math.min(1, (1 - Math.abs(u - 0.5) * 2) / 0.5) * Math.min(1, Math.min(v, 1 - v) * L * 0.6) }));
    for (let i = 0; i <= n; i += 2) { const p = this.world(P[i].x, 0, P[i].z, TMP); this.ctx.world.clear(p.x, p.z, w * 0.36); }
  }
  /** Column of soft puffs (chimneys, campfires, steam). */
  smoke(x: number, y: number, z: number, o: { size?: number; height?: number; tint?: number; alpha?: number; n?: number; wind?: number } = {}) {
    const n = o.n ?? 14, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => (i + this.rnd(0, 0.7)) / n), 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { t: windTime, size: { value: o.size ?? 1 }, rise: { value: o.height ?? 6 }, wind: { value: o.wind ?? 2.2 }, tint: { value: new THREE.Color(o.tint ?? 0xd8d4cc) }, alpha: { value: o.alpha ?? 0.3 }, lum: { value: 1 } },
      vertexShader: `attribute float seed; uniform float t, size, rise, wind; varying float vA; varying float vS;
        void main(){ float a = fract(seed + t * .09); vA = a; vS = seed; vec3 p = vec3(wind * a * a + sin(t*.7+seed*20.)*.25*a, rise * a, sin(seed*31.+t*.5)*.4*a + wind*.4*a*a);
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = size * (.5 + a * 2.2) * projectionMatrix[1][1] * 420. / -mv.z; }`,
      fragmentShader: `uniform vec3 tint; uniform float alpha, lum; varying float vA; varying float vS;
        void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; float n = .5 + .5 * sin(q.x*9.+vS*40.) * sin(q.y*8.+vS*23.);
          float a = smoothstep(1., .1, d) * (.55 + .45 * n) * alpha * smoothstep(0., .12, vA) * (1. - vA); if (a < .004) discard; gl_FragColor = vec4(tint * lum, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const pts = new THREE.Points(geo, m);
    pts.position.copy(this.world(x, y, z));
    pts.frustumCulled = false;
    pts.userData.noOutline = true;
    this.group.add(pts);
    const q = pts.position;
    onTick(this.ctx, this.region, (_d, _t, night) => { m.uniforms.lum.value = 1 - night * 0.88; const e = this.ctx.camera.position.distanceToSquared(q); pts.visible = e < 32000; });
  }
  private roofRow(mat: Mat, a: V3, b: V3, c: V3, d: V3, o: PieceOpts, v0: number) {
    this.begin(mat, 0, 0, 0, o);
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = new THREE.Vector3(...d);
    const n = B.clone().sub(A).cross(D.clone().sub(A)).normalize();
    const w = B.distanceTo(A), h = D.distanceTo(A), u = this.rnd(0, 1) * (v0 > 0 ? 1 : 0);
    const shadeLow = 1, shadeHigh = 0.8;
    const i = [this.v(...a, n.x, n.y, n.z, u, -v0 - h, 0, shadeLow), this.v(...b, n.x, n.y, n.z, u + w, -v0 - h, 0, shadeLow), this.v(...c, n.x, n.y, n.z, u + w, -v0, 0, shadeHigh), this.v(...d, n.x, n.y, n.z, u, -v0, 0, shadeHigh)];
    this.piece.buf.quad(i[0], i[1], i[2], i[3]);
  }
  /** Four-sided roof. `curve` > 1 gives a sagging oriental sweep, `lift` turns the corners up; ridge 0 = pyramid. */
  hipRoof(o: { x?: number; y: number; z?: number; w: number; d: number; h: number; over?: number; ridge?: number; mat?: Mat; tint?: number; curve?: number; lift?: number; t?: number; under?: Mat; trimTint?: number; solid?: Solid }) {
    const ov = o.over ?? 0.5, a = o.w / 2 + ov, c = o.d / 2 + ov, R = (o.ridge ?? Math.max(0, o.w - o.d)) / 2, cu = o.curve ?? 1, lf = o.lift ?? 0, t = o.t ?? 0.12;
    const nu = lf > 0 ? 16 : 1, nv = cu > 1 || lf > 0 ? 8 : 1;
    this.local(o.x ?? 0, o.y, o.z ?? 0, 0, () => {
      const pt = (side: number, u: number, v: number, e: number): V3 => {
        const s = u * 2 - 1, y = o.h * Math.pow(v, cu) + lf * Math.pow(Math.abs(s), 3) * (1 - v) * (1 - v) + e;
        // outline shrinks from the eaves to the ridge line; corners kick out a little
        const k = 1 + (lf > 0 ? 0.05 * Math.pow(Math.abs(s), 4) * (1 - v) : 0);
        const ex = (a * k) * (1 - v) + R * v, ez = c * k * (1 - v);
        return side === 0 ? [s * ex, y, ez] : side === 1 ? [ex, y, -s * ez] : side === 2 ? [-s * ex, y, -ez] : [-ex, y, s * ez];
      };
      for (let i = 0; i < 4; i++) {
        this.sheet(o.mat ?? 'roofTile', nu, nv, (u, v) => pt(i, u, v, t), { tint: o.tint, vary: 0.02 });
        this.sheet(o.under ?? 'planks', nu, nv, (u, v) => pt(i, 1 - u, v, 0), { tint: 0x8d7355, vary: 0.02 });
        this.sheet('wood', nu, 1, (u, v) => pt(i, u, 0, v * t), { tint: o.trimTint ?? 0x5c3b28 });
        if (lf > 0) { const pts: V3[] = []; for (let j = 0; j <= 10; j++) pts.push(pt(i, 1, j / 10, t + 0.05)); this.tube(o.mat ?? 'roofTile', pts, 0.1, { tint: o.tint, seg: 7 }); }
      }
      if (R > 0) this.cyl(o.mat ?? 'roofTile', 0, o.h + t - R, 0, 0.13, R * 2 + 0.3, { rz: Math.PI / 2, tint: o.tint });
      if (o.solid !== false) {
        const n = Math.max(1, Math.ceil(o.h / 0.45));
        for (let i = 0; i < n; i++) { const v0 = i / n, v1 = (i + 1) / n; this.solidBox(0, o.h * Math.pow(v0, cu), 0, 2 * (a * (1 - v0) + R * v0), o.h * (Math.pow(v1, cu) - Math.pow(v0, cu)) + 0.02, 2 * c * (1 - v0)); }
      }
    });
  }
  /** Steps climbing towards -Z: (x,y,z) is the middle of the FRONT foot, top tread ends at z - run. */
  stairs(mat: Mat, x: number, y: number, z: number, w: number, rise: number, run: number, o: { yaw?: number; n?: number; tint?: number; rails?: Mat; railTint?: number; open?: boolean } = {}) {
    const n = o.n ?? Math.max(1, Math.round(rise / 0.18));
    this.local(x, y, z, o.yaw ?? 0, () => {
      for (let i = 0; i < n; i++) {
        const top = (rise * (i + 1)) / n, d = run / n;
        if (o.open) this.box(mat, 0, top - 0.05, -d * (i + 0.5), w, 0.05, d + 0.03, { tint: o.tint, grain: 'x' });
        else this.box(mat, 0, -0.3, -d * (i + 0.5) - 0.01, w, top + 0.3, d + 0.02, { tint: o.tint, grain: 'x' });
      }
      if (o.open) for (const s of [-1, 1]) this.beam(mat, [s * (w / 2 + 0.03), -0.05, 0], [s * (w / 2 + 0.03), rise - 0.12, -run], 0.06, 0.24, { tint: o.tint });
      if (o.rails) for (const s of [-1, 1]) {
        const rx = s * (w / 2 - 0.04), rt = { tint: o.railTint ?? o.tint };
        for (const [q, yy] of [[-0.05, 0], [-run + 0.05, rise]]) this.box(o.rails, rx, yy - 0.1, q, 0.09, 1.1, 0.09, rt);
        this.beam(o.rails, [rx, 0.95, 0], [rx, rise + 0.95, -run], 0.07, 0.06, rt);
        for (let i = 1; i < n; i++) this.box(o.rails, rx, (rise * i) / n, (-run * i) / n, 0.035, 0.92, 0.035, { ...rt, bevel: 0 });
      }
      this.ramp(0, -0.02, -run / 2, w, rise + 0.02, run, Math.PI);
    });
  }
  /** Arch standing at x,y,z spanning w, clear height h, made of wedge stones. */
  arch(mat: Mat, x: number, y: number, z: number, w: number, h: number, t: number, depth: number, o: PieceOpts = {}) {
    const r = w / 2, n = Math.max(7, Math.round((Math.PI * (r + t / 2)) / 0.45) | 1);
    this.local(x, y, z, o.yaw ?? 0, () => {
      for (const s of [-1, 1]) for (let yy = 0, i = 0; yy < h - r - 0.01; i++) { const q = Math.min(0.42, h - r - yy); this.box(mat, s * (r + t / 2), yy, 0, t * (i % 2 ? 1 : 1.06), q - 0.008, depth, { tint: o.tint, vary: 0.12, bevel: 0.02 }); yy += q; }
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI * (1 - i / n), a1 = Math.PI * (1 - (i + 1) / n), g = 0.006, key = i === (n - 1) / 2 ? 0.12 : 0;
        const P = (a: number, q: number): [number, number] => [Math.cos(a) * q, h - r + Math.sin(a) * q];
        this.extrude(mat, [P(a0 - g, r), P(a0 - g, r + t + key), P(a1 + g, r + t + key), P(a1 + g, r)].reverse() as [number, number][], depth + key, 0, 0, 0, { tint: o.tint, vary: 0.12 });
      }
      if (o.solid !== false) { const soft = o.solid === 'soft'; for (const s of [-1, 1]) this.solidBox(s * (r + t / 2), 0, 0, t, h - r, depth, 0, soft); this.solidBox(0, h, 0, w + t * 2, t, depth, 0, soft); }
    });
  }
  /** Fence along frame-local points, following the terrain. Gaps: split into several calls. */
  fence(pts: [number, number][], o: { style?: 'rail' | 'picket' | 'board' | 'wire' | 'rope'; h?: number; mat?: Mat; tint?: number; step?: number; closed?: boolean; solid?: Solid } = {}) {
    const st = o.style ?? 'rail', h = o.h ?? 1.15, mat = o.mat ?? (st === 'picket' ? 'paint' : 'planks'), tint = o.tint ?? (st === 'picket' ? 0xf3efe6 : 0xa8937a);
    const P = o.closed ? [...pts, pts[0]] : pts;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [cx, cz] = P[i + 1], L = Math.hypot(cx - ax, cz - az), n = Math.max(1, Math.round(L / (o.step ?? 2.2)));
      const yaw = Math.atan2(cx - ax, cz - az);
      for (let j = 0; j < n; j++) {
        const q = (k: number): V3 => { const x = ax + ((cx - ax) * k) / n, z = az + ((cz - az) * k) / n; return [x, this.gy(x, z), z]; };
        const a = q(j), c = q(j + 1);
        const post = (p: V3) => this.box(mat, p[0], p[1] - 0.4, p[2], 0.13, h + 0.45 + this.rnd(-0.04, 0.05), 0.13, { yaw: yaw + this.rnd(-0.06, 0.06), rx: this.rnd(-0.03, 0.03), rz: this.rnd(-0.03, 0.03), tint, vary: 0.12, bevel: 0.02 });
        post(a);
        if (j === n - 1 && (i === P.length - 2 ? !o.closed : false)) post(c);
        const lift = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]];
        const w = () => this.rnd(-0.03, 0.03);
        if (st === 'rail') for (const f of [0.3, 0.6, 0.9]) this.beam(mat, lift(a, h * f + w()), lift(c, h * f + w()), 0.05, 0.13, { tint, vary: 0.14 });
        else if (st === 'wire') for (const f of [0.25, 0.5, 0.75, 0.97]) this.tube('metal', [lift(a, h * f), lift(c, h * f)], 0.006, { tint: 0x9a9a98, seg: 4 });
        else if (st === 'rope') { this.rope(lift(a, h * 0.92), lift(c, h * 0.92), 0.14, 0.022); this.rope(lift(a, h * 0.5), lift(c, h * 0.5), 0.14, 0.022); }
        else {
          for (const f of [0.25, 0.75]) this.beam(mat, lift(a, h * f), lift(c, h * f), 0.04, 0.08, { tint });
          const seg = L / n, m = Math.round(seg / (st === 'picket' ? 0.17 : 0.2));
          for (let k = 0; k < m; k++) {
            const f = (k + 0.5) / m, x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f, z = a[2] + (c[2] - a[2]) * f, ww = (seg / m) * (st === 'picket' ? 0.55 : 0.95);
            const nx = Math.cos(yaw), nz = -Math.sin(yaw), hh = h * (st === 'picket' ? 0.92 : 1 + this.rnd(-0.05, 0.05));
            this.box(mat, x + nx * 0.035, y + 0.06, z + nz * 0.035, 0.022, hh, ww, { yaw, tint, vary: 0.1, bevel: 0.004, grain: 'y', rx: this.rnd(-0.015, 0.015) });
            if (st === 'picket') this.box(mat, x + nx * 0.035, y + 0.06 + hh - ww * 0.36, z + nz * 0.035, 0.021, ww * 0.72, ww * 0.72, { yaw, rx: Math.PI / 4, tint, bevel: 0, grain: 'y' });
          }
        }
        if (o.solid !== false) {
          const lo = Math.min(a[1], c[1]), hi = Math.max(a[1], c[1]);
          this.solidBox((a[0] + c[0]) / 2, lo - 0.5, (a[2] + c[2]) / 2, 0.14, hi - lo + h + 0.5, L / n, yaw, o.solid !== true);
        }
      }
    }
  }

  /* ───────── cloth, signs, lights ───────── */
  /** Striped awning fixed at the back edge (height y) and sloping down towards +Z. */
  awning(x: number, y: number, z: number, w: number, d: number, drop: number, o: { a?: number; b?: number; stripe?: number; poles?: boolean; yaw?: number; valance?: number } = {}) {
    const A = o.a ?? 0xc8402f, B = o.b ?? 0xf2ead8, n = Math.max(3, Math.round(w / (o.stripe ?? 0.35)) | 1), val = o.valance ?? 0.22;
    this.local(x, y, z, o.yaw ?? 0, () => {
      for (let i = 0; i < n; i++) {
        const x0 = -w / 2 + (w * i) / n, x1 = x0 + w / n, tint = i % 2 ? B : A;
        this.sheet('cloth', 1, 5, (u, v) => [x0 + (x1 - x0) * u, -drop * (1 - v) - Math.sin(v * Math.PI) * 0.07, d * (1 - v)], { tint, vary: 0.02, swayAt: (_u, v) => Math.sin(v * Math.PI) * 0.25 });
        this.sheet('cloth', 4, 1, (u, v) => [x0 + (x1 - x0) * u, -drop - (1 - v) * val * (0.55 + 0.45 * Math.sin(u * Math.PI)), d + 0.01], { tint, vary: 0.02, swayAt: (_u, v) => (1 - v) * 0.5 });
      }
      this.cyl('metal', 0, -drop - w / 2, d, 0.02, w, { rz: Math.PI / 2, tint: 0x55504a });
      if (o.poles) for (const s of [-1, 1]) { const g = this.gy(s * (w / 2 - 0.05), d); this.cyl('wood', s * (w / 2 - 0.05), g - 0.2, d, 0.035, -drop - g + 0.2, { tint: 0xa08060 }); this.solidCyl(s * (w / 2 - 0.05), g, d, 0.06, 2, true); }
    });
  }
  /** Flag hanging from a horizontal arm or flying from a pole. Local +X is away from the pole. */
  flag(x: number, y: number, z: number, w: number, h: number, tint: number, o: { yaw?: number; stripe?: number; tail?: boolean } = {}) {
    this.local(x, y, z, o.yaw ?? 0, () => this.sheet('cloth', 8, 4, (u, v) => [u * w, -h * v + (o.tail ? (v - 0.5) * u * h * 0.9 : 0), Math.sin(u * 5) * 0.05 * u], { tint: o.stripe !== undefined ? 0xffffff : tint, swayAt: (u) => u * 1.3, tintAt: o.stripe !== undefined ? (_u, v) => (v > 0.3 && v < 0.7 ? o.stripe! : tint) : undefined }));
  }
  /** Row of little triangular flags. */
  bunting(a: V3, c: V3, sag = 0.5, tints = [0xd8463a, 0xf1c84b, 0x4c8fb8, 0xf2ead8]) {
    const n = Math.max(3, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 0.45)), P = ropePts(a, c, sag, n * 2);
    this.tube('rope', P, 0.008, { seg: 4 });
    for (let i = 0; i < n; i++) {
      const p = P[i * 2], q = P[i * 2 + 1], m: V3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.3, (p[2] + q[2]) / 2];
      this.poly('cloth', [p, m, q], { tint: tints[i % tints.length], sways: [0, 0.6, 0] });
    }
  }
  /** Warm bulbs on a wire. */
  stringLights(a: V3, c: V3, sag = 0.6, step = 0.7, color = 0xffc46b) {
    const n = Math.max(2, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / step)), P = ropePts(a, c, sag, n);
    this.tube('plain', P, 0.008, { tint: 0x1c1a18, seg: 4 });
    const g = glow(this.ctx, color, 7, 0.35);
    for (let i = 1; i < n; i++) { const p = P[i]; this.cyl('plain', p[0], p[1] - 0.07, p[2], 0.016, 0.06, { tint: 0x1c1a18, seg: 6 }); this.ball(g, p[0], p[1] - 0.1, p[2], 0.04, { seg: 7 }); }
  }
  /** Painted board facing +Z. */
  sign(o: SignOpts) {
    const res = o.res ?? 160, pw = Math.max(16, Math.min(1024, Math.round(o.w * res))), ph = Math.max(16, Math.min(1024, Math.round(o.h * res)));
    let at = this.atlases.find((a) => a.lit === !!o.lit && a.fits(pw, ph));
    if (!at) this.atlases.push((at = new Atlas(this.ctx, !!o.lit)));
    const r = at.put(pw, ph, (c) => paintSign(c, pw, ph, o));
    this.local(o.x, o.y, o.z, o.yaw ?? 0, () => {
      const rz = o.rz ?? 0, d = 0.045;
      if (o.board !== false) this.box(o.board ?? 'planks', 0, 0, 0, o.w + 0.04, o.h + 0.04, d, { rz, tint: 0x9a7c58, grain: 'x' });
      for (const s of o.double ? [1, -1] : [1]) {
        this.begin(at.mat, 0, o.h / 2 + 0.02, 0, { rz, vary: 0 });
        const z = s * (d / 2 + 0.006), hw = o.w / 2, hh = o.h / 2;
        const i = [this.v(-s * hw, -hh, z, 0, 0, s, r.u0, r.v0), this.v(s * hw, -hh, z, 0, 0, s, r.u1, r.v0), this.v(s * hw, hh, z, 0, 0, s, r.u1, r.v1), this.v(-s * hw, hh, z, 0, 0, s, r.u0, r.v1)];
        this.piece.buf.quad(i[0], i[1], i[2], i[3]);
      }
      if (o.posts) for (const s of o.w > 1.1 ? [-1, 1] : [0]) { const px = s * (o.w / 2 - 0.12), g = this.gy(px, -0.06); this.box('planks', px, g - 0.4, -0.065, 0.1, o.h + 0.5 - g, 0.08, { tint: 0x8b6f50 }); this.solidCyl(px, g, -0.06, 0.1, o.h - g, true); }
    });
  }
  /** Pooled point light in frame coordinates; lit at night unless `always`. */
  light(x: number, y: number, z: number, o: Omit<LightSpec, 'x' | 'y' | 'z'> = {}) {
    const p = this.world(x, y, z);
    addLight(this.ctx, this.region, { ...o, x: p.x, y: p.y, z: p.z });
  }
  /** Animate while the region is visible; `r` limits it to when the camera is that close to the frame origin. */
  tick(fn: TickFn, r?: number) {
    const p = this.world(0, 0, 0);
    onTick(this.ctx, this.region, fn, r ? { x: p.x, z: p.z, r } : undefined);
  }
  /** Everything built inside `fn` goes into its own group, positioned at the frame point. Meshes appear at finish(). */
  moving(x: number, y: number, z: number, yaw: number, fn: () => void): THREE.Group {
    const g = new THREE.Group(), p = this.world(x, y, z);
    const outer = new THREE.Group();
    outer.position.copy(p);
    outer.rotation.y = this.frame.yaw + yaw;
    outer.add(g);
    this.group.add(outer);
    const keep = this.buckets, fr = this.frame, rec = this.recording;
    this.buckets = new Map();
    this.frame = { m: new THREE.Matrix4(), yaw: 0 };
    this.recording = true;
    fn();
    this.movers.push({ group: g, buckets: this.buckets });
    this.buckets = keep; this.frame = fr; this.recording = rec;
    return g;
  }

  /* ───────── props ───────── */
  /** Define a reusable object. `fn` builds it at the origin; the collider is an upright cylinder or box standing on y=0. */
  define(name: string, fn: () => void, col: PropCol = null, o: { soft?: boolean; near?: number } = {}) {
    const keep = this.buckets, fr = this.frame, rec = this.recording, nd = this.nearDist;
    this.buckets = new Map();
    this.frame = { m: new THREE.Matrix4(), yaw: 0 };
    this.recording = true; this.nearDist = 0;
    fn();
    this.defs.set(name, { parts: this.buckets, col, soft: !!o.soft, near: o.near ?? 0 });
    this.buckets = keep; this.frame = fr; this.recording = rec; this.nearDist = nd;
  }
  hasProp(name: string) { return this.defs.has(name) || this.lazy.has(name); }
  private lazy = new Map<string, { fn: () => void; col: PropCol; soft?: boolean; near?: number }>();
  /** Like define(), but built on first use. */
  defineLazy(name: string, fn: () => void, col: PropCol = null, o: { soft?: boolean; near?: number } = {}) { this.lazy.set(name, { fn, col, ...o }); }
  prop(name: string, x: number, y: number, z: number, o: PropOpts = {}) {
    let d = this.defs.get(name);
    if (!d) {
      const l = this.lazy.get(name);
      if (!l) { console.warn(`[kit] unknown prop ${name}`); return; }
      const s = this.s;
      this.define(name, l.fn, l.col, l);
      this.s = s;
      d = this.defs.get(name)!;
    }
    const sc = o.scale ?? 1, sv: V3 = typeof sc === 'number' ? [sc, sc, sc] : sc;
    E.set(o.rx ?? 0, o.yaw ?? 0, o.rz ?? 0, 'YXZ');
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(E), new THREE.Vector3(...sv)).premultiply(this.frame.m);
    const tint = new THREE.Color(o.tint ?? 0xffffff).multiplyScalar(1 + this.rnd(-0.07, 0.07));
    if (this.recording) {
      for (const [k, part] of d.parts) { let t = this.buckets.get(k); if (!t) this.buckets.set(k, (t = { ...part, buf: new Buf() })); t.buf.append(part.buf, m, tint); }
      return;
    }
    const key = `${name}~${d.near || this.nearDist}`;
    let l = this.placed.get(key);
    if (!l) this.placed.set(key, (l = []));
    l.push({ m, tint });
    const c = d.col;
    if (c && o.solid !== false && Math.abs(o.rx ?? 0) + Math.abs(o.rz ?? 0) < 0.5) {
      const soft = o.solid === 'soft' || (o.solid === undefined && d.soft);
      if ('r' in c) this.solidCyl(x, y, z, c.r * Math.max(sv[0], sv[2]), c.h * sv[1], soft);
      else this.solidBox(x, y, z, c.w * sv[0], c.h * sv[1], c.d * sv[2], o.yaw ?? 0, soft);
    }
  }
  /** Prop standing on the terrain. */
  drop(name: string, x: number, z: number, o: PropOpts = {}) { this.prop(name, x, this.gy(x, z), z, o); }

  /* ───────── output ───────── */
  finish() {
    const { ctx, group } = this;
    const low = ctx.quality === 'low';
    const far: { o: THREE.Object3D; c: THREE.Vector3; r: number }[] = [];
    const add = (m: THREE.Mesh, near: number, shadow: boolean, c: THREE.Vector3, r: number, parent: THREE.Object3D = group) => {
      m.castShadow = shadow && !(low && near > 0);
      m.receiveShadow = true;
      parent.add(m);
      if (near > 0) far.push({ o: m, c, r: r + near * (low ? 0.6 : 1) });
    };
    for (const [key, l] of this.placed) {
      const name = key.split('~')[0], near = Number(key.split('~')[1]), d = this.defs.get(name)!;
      if (l.length < 4) {
        for (const p of l) for (const [k, part] of d.parts) {
          const x = Math.floor(p.m.elements[12] / CELL), z = Math.floor(p.m.elements[14] / CELL);
          const bk = `${k.split('~')[0]}~${near}~${part.shadow ? 1 : 0}~${x}~${z}`;
          let t = this.buckets.get(bk);
          if (!t) this.buckets.set(bk, (t = { ...part, near, buf: new Buf(), cx: x, cz: z }));
          t.buf.append(part.buf, p.m, p.tint);
        }
        continue;
      }
      for (const part of d.parts.values()) {
        const im = new THREE.InstancedMesh(part.buf.geometry(part.cloth), part.mat, l.length);
        l.forEach((p, i) => { im.setMatrixAt(i, p.m); im.setColorAt(i, p.tint); });
        im.computeBoundingSphere();
        im.name = `${this.region}:${name}`;
        add(im, near, part.shadow, im.boundingSphere!.center.clone(), im.boundingSphere!.radius);
      }
    }
    for (const b of this.buckets.values()) {
      if (!b.buf.ni) continue;
      const g = b.buf.geometry(b.cloth), m = new THREE.Mesh(g, b.mat);
      m.name = `${this.region}:static`;
      m.matrixAutoUpdate = false;
      add(m, b.near, b.shadow, g.boundingSphere!.center.clone(), g.boundingSphere!.radius);
    }
    for (const v of this.movers) for (const b of v.buckets.values()) if (b.buf.ni) add(new THREE.Mesh(b.buf.geometry(b.cloth), b.mat), 0, b.shadow, new THREE.Vector3(), 0, v.group);
    for (const a of this.atlases) a.done();
    if (far.length) {
      let wait = 0;
      onTick(ctx, this.region, (dt) => {
        if ((wait -= dt) > 0) return;
        wait = 0.25;
        const p = ctx.camera.position;
        for (const f of far) f.o.visible = p.distanceToSquared(f.c) < f.r * f.r;
      });
    }
    this.buckets.clear(); this.placed.clear(); this.defs.clear(); this.movers.length = 0;
  }
}

/** Points along a sagging line. */
export function ropePts(a: V3, c: V3, sag: number, n: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t]); }
  return out;
}

/** Shelf-packed canvas shared by all signs of a region. */
class Atlas {
  private c: CanvasRenderingContext2D;
  private x = 0; private y = 0; private row = 0;
  private t: THREE.CanvasTexture;
  readonly mat: THREE.MeshStandardMaterial;
  constructor(ctx: Ctx, readonly lit: boolean) {
    const el = document.createElement('canvas');
    el.width = el.height = 2048;
    this.c = el.getContext('2d')!;
    this.t = new THREE.CanvasTexture(el);
    this.t.colorSpace = THREE.SRGBColorSpace;
    this.t.anisotropy = Math.min(8, ctx.gfx.renderer.capabilities.getMaxAnisotropy());
    this.mat = new THREE.MeshStandardMaterial({ map: this.t, roughness: 0.75, vertexColors: true });
    if (lit) { this.mat.emissive.set(0xffffff); this.mat.emissiveMap = this.t; this.mat.emissiveIntensity = 0.3; const m = this.mat; onGlobalTick(ctx, (_d, _t, n) => { m.emissiveIntensity = 0.25 + n * 0.9; }); }
  }
  fits(w: number, h: number) { return (this.x + w + 4 <= 2048 && this.y + h + 4 <= 2048) || this.y + this.row + h + 4 <= 2048; }
  put(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    if (this.x + w + 4 > 2048) { this.x = 0; this.y += this.row + 4; this.row = 0; }
    const x = this.x + 2, y = this.y + 2;
    this.c.save(); this.c.translate(x, y); this.c.beginPath(); this.c.rect(0, 0, w, h); this.c.clip(); draw(this.c); this.c.restore();
    this.x += w + 4; this.row = Math.max(this.row, h);
    return { u0: x / 2048, u1: (x + w) / 2048, v0: 1 - (y + h) / 2048, v1: 1 - y / 2048 };
  }
  done() { this.t.needsUpdate = true; }
}

function paintSign(c: CanvasRenderingContext2D, w: number, h: number, o: SignOpts) {
  if (o.paint) { o.paint(c, w, h); return; }
  c.fillStyle = o.bg ?? '#d9c39a';
  c.fillRect(0, 0, w, h);
  // boards and wear
  const n = Math.max(1, Math.round(h / 34));
  for (let i = 0; i < n; i++) { c.fillStyle = `rgba(0,0,0,${0.02 + ((i * 7) % 5) * 0.014})`; c.fillRect(0, (i * h) / n, w, h / n); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, (i * h) / n, w, 1.5); }
  for (let i = 0; i < w * 0.5; i++) { const a = (i * 97.13) % w, b = (i * 53.7) % h; c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)'; c.fillRect(a, b, 6 + ((i * 31) % 50), 1.2); }
  if (o.border) { c.strokeStyle = o.border; c.lineWidth = Math.max(2, h * 0.03); c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); }
  c.fillStyle = o.fg ?? '#3a2413';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const lines = o.text.split('\n'), subs = o.sub ? o.sub.split('\n') : [], font = o.font ?? 'Georgia, serif';
  const total = lines.length + subs.length * 0.5, pad = 0.84;
  let fs = (h * pad) / (total * 1.12);
  c.font = `bold ${fs}px ${font}`;
  const widest = Math.max(...lines.map((l) => c.measureText(l).width));
  if (widest > w * 0.88) fs *= (w * 0.88) / widest;
  let y = h / 2 - (total * fs * 1.12) / 2;
  c.font = `bold ${fs}px ${font}`;
  for (const l of lines) { y += fs * 0.56; c.fillText(l, w / 2, y); y += fs * 0.56; }
  for (const l of subs) {
    let f = fs * 0.5;
    c.font = `${f}px ${font}`;
    const m = c.measureText(l).width;
    if (m > w * 0.9) { f *= (w * 0.9) / m; c.font = `${f}px ${font}`; }
    y += fs * 0.28; c.fillText(l, w / 2, y); y += fs * 0.28;
  }
}
