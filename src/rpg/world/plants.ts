import * as THREE from 'three';
import { fbm, lerp, perlin, rng, smooth } from './noise';

/** Layers of the plant texture array, in strip order (see tools/rpg-world/build_textures.py). */
export const L = { oakBark: 0, pineBark: 1, birchBark: 2, palmBark: 3, oak: 4, ash: 5, gold: 6, pine: 7, palm: 8, cypress: 9, fern: 10, flowers: 11, reeds: 12, white: 13, autumn: 14, birch: 15 } as const;
export const LAYER_COUNT = 16;

type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Accumulates plant geometry: position, normal, uv, colour and aPlant (layer, ao, sway 0..1, flutter 0..1). */
export class Buf {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; a: number[] = []; i: number[] = [];
  get count() { return this.p.length / 3; }
  vert(p: V, n: V, s: number, t: number, layer: number, ao: number, sway: number, flutter: number, c: readonly [number, number, number] = [1, 1, 1]) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(s, t); this.a.push(layer, ao, sway, flutter); this.c.push(c[0], c[1], c[2]);
    return this.count - 1;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aPlant', new THREE.Float32BufferAttribute(this.a, 4));
    g.setIndex(this.i);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
interface TubePt { p: V; r: number }
/** Bark tube along points. */
function tube(b: Buf, pts: TubePt[], sides: number, layer: number, H: number, uScale: number, col?: [number, number, number], ao = 1, cap = false) {
  const t = v(), x = v(), y = v(), q = v(), n = v();
  let len = 0;
  const start = b.count;
  x.set(1, 0, 0);
  for (let i = 0; i < pts.length; i++) {
    t.copy(pts[Math.min(i + 1, pts.length - 1)].p).sub(pts[Math.max(i - 1, 0)].p).normalize();
    y.copy(t).cross(x).normalize();
    if (y.lengthSq() < 0.5) y.set(0, 0, 1);
    x.copy(y).cross(t).normalize();
    if (i) len += pts[i].p.distanceTo(pts[i - 1].p);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      n.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
      q.copy(pts[i].p).addScaledVector(n, pts[i].r);
      const k = Math.max(0, q.y / H);
      b.vert(q, n, (s / sides) * uScale, len * 0.5, layer, ao * lerp(0.75, 1, Math.min(1, q.y * 1.5)), k * k, 0, col);
    }
  }
  const w = sides + 1;
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sides; s++) { const a = start + i * w + s; b.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  if (cap) {
    for (const e of [0, pts.length - 1]) {
      t.copy(pts[pts.length - 1].p).sub(pts[0].p).normalize().multiplyScalar(e ? 1 : -1);
      const c = b.vert(pts[e].p, t, 0.5, 0.5, L.white, 0.95, 0, 0, [0.50, 0.36, 0.20]);
      const o = b.count;
      for (let s = 0; s <= sides; s++) { const k = start + e * w + s; b.vert(q.set(b.p[k * 3], b.p[k * 3 + 1], b.p[k * 3 + 2]), t, 0, 0, L.white, 0.8, 0, 0, [0.34, 0.23, 0.13]); }
      for (let s = 0; s < sides; s++) if (e) b.i.push(c, o + s, o + s + 1); else b.i.push(c, o + s + 1, o + s);
    }
  }
}
/** Leaf card from `o` along `d`, rolled by `roll`. Normals bulge away from the crown centre. */
function card(b: Buf, o: V, d: V, size: number, roll: number, layer: number, crown: { c: V; r: V }, H: number, col: [number, number, number], width = 1, droop = 0) {
  const side = v(0, 1, 0).cross(d);
  if (side.lengthSq() < 1e-3) side.set(1, 0, 0);
  side.normalize().applyAxisAngle(d, roll);
  const tip = d.clone().addScaledVector(v(0, -1, 0), droop).normalize();
  const face = side.clone().cross(tip);
  const base = b.count;
  for (let k = 0; k < 4; k++) {
    const s = k & 1, t = k >> 1;
    const p = o.clone().addScaledVector(side, (s - 0.5) * size * width).addScaledVector(t ? tip : d, t * size - size * 0.04);
    const r = p.clone().sub(crown.c).divide(crown.r);
    const out = Math.min(1.1, r.length());
    const n = r.clone().divide(crown.r).normalize().multiplyScalar(1.6).addScaledVector(face, face.dot(r) < 0 ? -0.45 : 0.45).add(v(0, 0.35, 0)).normalize();
    const ao = lerp(0.30, 1, smooth(0.25, 1.0, out)) * lerp(0.68, 1, smooth(-0.9, 0.5, r.y));
    const k2 = Math.max(0, p.y / H);
    b.vert(p, n, s, t, layer, ao, k2 * k2, 0.25 + 0.75 * t, col);
  }
  b.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
}
const dirOf = (yaw: number, pitch: number) => v(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));

interface Broad { h: number; trunk: number; r: number; crownY: number; crownR: number; crownH: number; limbs: number; subs: number; cards: number; size: number; bark: number; barkU: number; leaf: number; wander: number; up: number; col: [number, number, number]; barkCol?: [number, number, number]; apples?: boolean }
/** Broadleaf tree: trunk, limbs reaching into an ellipsoid crown, branchlets, leaf cards. */
function broad(s: Broad, seed: number, lod: number): Buf {
  const r = rng(seed * 7919 + 13), b = new Buf();
  const H = s.h, cen = v(0, s.crownY, 0), rad = v(s.crownR, s.crownH, s.crownR);
  const lobes = Array.from({ length: 5 }, () => dirOf(r() * 6.283, (r() - 0.3) * 1.4));
  const bump = (d: V) => { let m = 0; for (const l of lobes) m = Math.max(m, d.dot(l)); return 0.78 + 0.3 * m * m; };
  const trunk: TubePt[] = [];
  const n = lod ? 4 : 9, lean = v((r() - 0.5) * s.wander, 0, (r() - 0.5) * s.wander), ph = r() * 9;
  const top = s.crownY + s.crownH * 0.45;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = t * top;
    const flare = 1 + 0.75 * Math.pow(1 - Math.min(1, y / (H * 0.09)), 2);
    trunk.push({ p: v(lean.x * t * t * 2 + Math.sin(t * 5 + ph) * s.wander * 0.12 * t, y - (i ? 0 : 0.35), lean.z * t * t * 2 + Math.cos(t * 4 + ph) * s.wander * 0.12 * t), r: s.r * flare * Math.pow(1 - t * 0.9, 0.8) + 0.015 });
  }
  tube(b, trunk, lod ? 5 : 10, s.bark, H, s.barkU, s.barkCol);
  const at = (t: number) => { const f = t * n, i = Math.min(n - 1, Math.floor(f)), k = f - i; return { p: trunk[i].p.clone().lerp(trunk[i + 1].p, k), r: lerp(trunk[i].r, trunk[i + 1].r, k) }; };
  const clusters: { p: V; d: V }[] = [];
  const t0 = s.trunk / top;
  for (let i = 0; i < s.limbs; i++) {
    const u = (i + r() * 0.6) / s.limbs;
    const o = at(lerp(t0, 0.97, Math.pow(u, 0.85)));
    const yaw = i * 2.39996 + r() * 0.7, pitch = lerp(-0.1, 1.15, u) + (r() - 0.5) * 0.35 + s.up;
    const d = dirOf(yaw, Math.min(1.35, pitch));
    const tip = cen.clone().addScaledVector(v(d.x, d.y * 0.9, d.z).multiply(rad), bump(d) * (0.78 + r() * 0.18));
    const mid = o.p.clone().lerp(tip, 0.5).add(v((r() - 0.5) * 0.5, s.crownH * 0.10, (r() - 0.5) * 0.5));
    const pts: TubePt[] = [];
    const m = lod ? 2 : 5, lr = Math.min(o.r * 0.62, s.r * 0.42);
    for (let k = 0; k <= m; k++) { const t = k / m, p = o.p.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(tip, t * t); if (!lod && k && k < m) p.add(v((r() - 0.5) * 0.18, (r() - 0.5) * 0.18, (r() - 0.5) * 0.18)); pts.push({ p, r: lr * Math.pow(1 - t, 0.75) + 0.012 }); }
    tube(b, pts, lod ? 3 : 5, s.bark, H, s.barkU * 0.5, s.barkCol, 0.75);
    for (let j = 0; j < s.subs; j++) {
      const t = lerp(0.25, 1, (j + r()) / s.subs), f = t * m, q = Math.min(m - 1, Math.floor(f));
      const sp = pts[q].p.clone().lerp(pts[q + 1].p, f - q);
      const sd = d.clone().add(dirOf(r() * 6.283, (r() - 0.35) * 1.5).multiplyScalar(0.95)).normalize();
      const sl = s.crownR * lerp(0.42, 0.24, t) * (0.7 + r() * 0.6);
      const e = sp.clone().addScaledVector(sd, sl);
      if (!lod) tube(b, [{ p: sp, r: lr * 0.28 }, { p: e, r: 0.006 }], 3, s.bark, H, 0.4, s.barkCol, 0.6);
      for (let k = 0; k < 3; k++) clusters.push({ p: sp.clone().lerp(e, 0.35 + 0.33 * k), d: sd });
    }
  }
  const total = lod ? Math.round(s.cards / 4.2) : s.cards, size = s.size * (lod ? 1.9 : 1);
  for (let i = 0; i < total; i++) {
    const c = clusters[Math.floor(((i + r() * 0.5) / total) * clusters.length)];
    const o = c.p.clone().add(v(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(s.crownR * 0.16));
    const out = o.clone().sub(cen).divide(rad).normalize();
    const d = c.d.clone().multiplyScalar(0.5).add(out).add(dirOf(r() * 6.283, (r() - 0.5) * 2.4).multiplyScalar(0.85)).normalize();
    const k = 0.84 + r() * 0.32;
    o.addScaledVector(d, -size * 0.35);
    card(b, o, d, size * (0.75 + r() * 0.5), r() * 6.283, s.leaf, { c: cen, r: rad }, H, [s.col[0] * k * (0.94 + r() * 0.12), s.col[1] * k, s.col[2] * k], 1, 0.15);
  }
  if (s.apples) {
    const cnt = lod ? 26 : 46;
    for (let i = 0; i < cnt; i++) {
      const c = clusters[Math.floor(r() * clusters.length)].p;
      const out = c.clone().sub(cen).divide(rad).normalize().multiply(rad).multiplyScalar(0.86 + r() * 0.2).add(cen);
      if (out.y < 1.1) out.y = 1.1 + r() * 0.5;
      ball(b, out, (lod ? 0.085 : 0.06) * (0.85 + r() * 0.4), lod ? 4 : 7, lod ? 2 : 5, r() < 0.8 ? [0.56, 0.028, 0.022] : [0.50, 0.22, 0.03], H);
    }
  }
  return b;
}
function ball(b: Buf, o: V, rad: number, seg: number, rows: number, col: [number, number, number], H = 10, sy = 1, sway = true) {
  const s = b.count, n = v(), p = v();
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * 6.2832, e = (j / rows) * Math.PI;
      n.set(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e));
      p.copy(n).multiply(v(rad, rad * sy, rad)).add(o);
      const k = p.y / H;
      b.vert(p, n, i / seg, j / rows, L.white, j === 0 ? 0.5 : 1, sway ? k * k : 0, 0, col);
    }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = s + j * (seg + 1) + i; b.i.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); }
}
/** Fir/pine: whorls of drooping boughs made of needle sprays. */
function conifer(h: number, baseR: number, seed: number, lod: number, o: { clear: number; whorls: number; droop: number; size: number; col: [number, number, number]; ragged: number }): Buf {
  const r = rng(seed * 104729 + 5), b = new Buf();
  const tr = h * 0.021;
  const bend = v((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5);
  const at = (y: number) => v(bend.x * (y / h) * (y / h), y, bend.z * (y / h) * (y / h));
  const pts: TubePt[] = [];
  const n = lod ? 3 : 8;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ p: at(t * h - (i ? 0 : 0.3)), r: tr * (1 - t) * (1 + 0.6 * Math.pow(1 - Math.min(1, t * 12), 2)) + 0.012 }); }
  tube(b, pts, lod ? 5 : 9, L.pineBark, h, 2);
  const cen = v(0, h * 0.36, 0), rad = v(baseR * 1.02, h * 0.62, baseR * 1.02);
  const W = lod ? Math.round(o.whorls * 0.62) : o.whorls;
  for (let w = 0; w < W; w++) {
    const t = (w + r() * 0.5) / W, y = lerp(h * o.clear, h * 0.985, Math.pow(t, 0.92));
    const k = (y / h - o.clear) / (1 - o.clear);
    const len = baseR * (Math.pow(1 - k, 0.82) * (1 - o.ragged * r()) + 0.05);
    const cnt = Math.max(3, Math.round((lod ? 4 : 6) * (1 - k * 0.35)));
    const yaw0 = r() * 6.283;
    for (let i = 0; i < cnt; i++) {
      const yaw = yaw0 + (i / cnt) * 6.283 + (r() - 0.5) * 0.5, L1 = len * (0.8 + r() * 0.35);
      const pitch = lerp(-o.droop, 0.7, k * k) + (r() - 0.5) * 0.2;
      const d = dirOf(yaw, pitch), org = at(y);
      if (!lod && L1 > 0.8) tube(b, [{ p: org, r: 0.035 * (1 - k) + 0.012 }, { p: org.clone().addScaledVector(d, L1 * 0.85), r: 0.006 }], 3, L.pineBark, h, 0.3, undefined, 0.55);
      const sz = o.size * (lod ? 1.5 : 1) * (0.75 + 0.35 * (1 - k));
      const steps = Math.max(1, Math.round(L1 / (sz * (lod ? 0.75 : 0.46))));
      for (let q = 0; q < steps; q++) {
        const f = (q + 0.45) / steps;
        const g = 0.72 + 0.34 * f + r() * 0.2;
        const col: [number, number, number] = [o.col[0] * g, o.col[1] * g, o.col[2] * g];
        const dd = dirOf(yaw + (q % 2 ? 0.55 : -0.55) * (1 - f * 0.6) * (lod ? 0.6 : 1), pitch - 0.10);
        card(b, org.clone().addScaledVector(d, Math.max(0, L1 * f - sz * 0.35)), dd, sz * (1.05 - 0.15 * f), (r() - 0.5) * 0.9, L.pine, { c: cen, r: rad }, h, col, 0.95, 0.22);
      }
    }
  }
  card(b, at(h * 0.95), v(0, 1, 0), o.size * 0.9, 0, L.pine, { c: cen, r: rad }, h, o.col, 0.5);
  card(b, at(h * 0.95), v(0, 1, 0), o.size * 0.9, 1.57, L.pine, { c: cen, r: rad }, h, o.col, 0.5);
  return b;
}
/** Frond: a folded strip that arches over. */
function frond(b: Buf, o: V, yaw: number, pitch: number, len: number, wid: number, segs: number, layer: number, curl: number, col: [number, number, number], H: number, ao0: number, v1 = 1) {
  const side = v(-Math.sin(yaw), 0, Math.cos(yaw)), p = o.clone();
  const s = b.count, t = v(), n = v(), q = v();
  for (let i = 0; i <= segs; i++) {
    const f = i / segs, e = pitch - curl * f * f;
    t.set(Math.cos(yaw) * Math.cos(e), Math.sin(e), Math.sin(yaw) * Math.cos(e));
    if (i) p.addScaledVector(t, len / segs);
    n.copy(side).cross(t).normalize();
    if (n.y < 0) n.negate();
    for (let k = -1; k <= 1; k++) {
      q.copy(p).addScaledVector(side, k * wid * 0.5).addScaledVector(n, k ? -Math.abs(wid) * 0.13 : 0);
      const nn = n.clone().addScaledVector(side, k * 0.45).normalize();
      b.vert(q, nn, 0.5 + k * 0.5, f * v1, layer, lerp(ao0, 1, f), Math.min(1, (q.y / H) ** 2 + 0.04 * f), f, col);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < 2; k++) { const a = s + i * 3 + k; b.i.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
}
function palm(h: number, seed: number, lod: number): Buf {
  const r = rng(seed * 31 + 7), b = new Buf();
  const lean = (r() - 0.5) * 2.4, n = lod ? 5 : 14, pts: TubePt[] = [];
  const at = (t: number) => v(lean * t * t, t * h - (t ? 0 : 0.3), Math.sin(t * 2) * lean * 0.18);
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ p: at(t), r: lerp(0.24, 0.15, t) * (1 + 0.5 * Math.pow(1 - Math.min(1, t * 7), 2)) * (i % 2 && !lod ? 1.06 : 1) }); }
  tube(b, pts, lod ? 5 : 9, L.palmBark, h, 1.5);
  const top = at(1), F = lod ? 15 : 30;
  for (let i = 0; i < F; i++) {
    const t = i / F, k = 0.85 + r() * 0.3;
    const dead = t < 0.14;
    frond(b, top.clone().add(v(0, 0.05, 0)), i * 2.39996, lerp(-0.45, 1.25, t) + (r() - 0.5) * 0.2, h * 0.40 * (0.85 + r() * 0.3) * (dead ? 0.7 : 1), h * 0.13, lod ? 3 : 7, L.palm, dead ? 0.9 : 1.35 + r() * 0.3, dead ? [1.5, 1.05, 0.7] : [k, k, k], h * 1.3, 0.55);
  }
  if (!lod) for (let i = 0; i < 26; i++) ball(b, top.clone().add(v((r() - 0.5) * 0.6, -0.35 - r() * 0.5, (r() - 0.5) * 0.6)), 0.05, 5, 4, [0.33, 0.13, 0.035], h);
  return b;
}
function cypress(h: number, seed: number, lod: number): Buf {
  const r = rng(seed * 53 + 3), b = new Buf();
  tube(b, [{ p: v(0, -0.3, 0), r: 0.16 }, { p: v(0, h * 0.5, 0), r: 0.07 }], lod ? 4 : 7, L.oakBark, h, 1);
  const W = h * 0.115, cen = v(0, h * 0.45, 0), rad = v(W * 1.1, h * 0.55, W * 1.1), N = lod ? 54 : 230;
  for (let i = 0; i < N; i++) {
    const t = (i + r()) / N, y = h * (0.05 + 0.86 * t);
    const w = W * Math.pow(Math.sin(Math.min(1, t * 0.92 + 0.13) * Math.PI), 0.55) * (0.75 + r() * 0.25);
    const a = i * 2.39996 + r(), k = 0.75 + r() * 0.45, sz = (lod ? 2.1 : 1.15) * (1 - t * 0.35);
    card(b, v(Math.cos(a) * w * 0.55, y - sz * 0.3, Math.sin(a) * w * 0.55), dirOf(a, 1.18 + r() * 0.25), sz, r() * 3.14, L.cypress, { c: cen, r: rad }, h, [k, k, k * 0.95], 0.62);
  }
  return b;
}
function dead(h: number, seed: number, lod: number): Buf {
  const r = rng(seed * 97 + 1), b = new Buf();
  const col: [number, number, number] = [0.92, 0.86, 0.80];
  const grow = (o: V, d: V, len: number, rad: number, lev: number) => {
    const pts: TubePt[] = [{ p: o.clone(), r: rad }], n = lod ? 2 : 5, p = o.clone(), dd = d.clone();
    for (let i = 1; i <= n; i++) {
      dd.add(v((r() - 0.5) * 0.75, (r() - 0.35) * 0.45, (r() - 0.5) * 0.75)).normalize();
      p.addScaledVector(dd, len / n);
      pts.push({ p: p.clone(), r: rad * (1 - (i / n) * (lev > 1 ? 0.9 : 0.62)) + 0.005 });
      if (lev < (lod ? 2 : 3) && i > (lev ? 0 : 1)) for (let k = 0; k < (lev ? 1 : 2); k++) grow(p, dd.clone().add(dirOf(r() * 6.283, (r() - 0.2) * 1.2).multiplyScalar(1.1)).normalize(), len * (0.5 + r() * 0.2), rad * (1 - i / n * 0.6) * 0.6, lev + 1);
    }
    if (!lev) pts[0].r *= 1.6;
    tube(b, pts, lod ? 3 : lev ? 4 : 9, L.oakBark, h * 1.3, lev ? 0.6 : 2, col, 0.95);
  };
  grow(v(0, -0.3, 0), v((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(), h * 0.72, h * 0.042, 0);
  return b;
}
function bush(seed: number, leaf: number, col: [number, number, number], berries: boolean): Buf {
  const r = rng(seed * 211 + 9), b = new Buf();
  const cen = v(0, 0.45, 0), rad = v(0.85, 0.75, 0.85);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996 + r(), e = r() * 1.35, d = dirOf(a, e), k = 0.75 + r() * 0.45;
    card(b, v(Math.cos(a) * 0.3 * r(), 0.04 + r() * 0.35, Math.sin(a) * 0.3 * r()).addScaledVector(d, r() * 0.28), d, 0.62 + r() * 0.25, r() * 6.28, leaf, { c: cen, r: rad }, 3, [col[0] * k, col[1] * k, col[2] * k], 1, 0.2);
  }
  if (berries) for (let i = 0; i < 30; i++) { const d = dirOf(r() * 6.283, r() * 1.4); ball(b, cen.clone().add(d.multiply(rad).multiplyScalar(0.92)), 0.025, 5, 3, [0.45, 0.02, 0.05], 3); }
  return b;
}
function fern(seed: number): Buf {
  const r = rng(seed * 17 + 2), b = new Buf();
  for (let i = 0; i < 9; i++) { const k = 0.8 + r() * 0.4; frond(b, v(0, 0.02, 0), i * 2.39996 + r() * 0.5, 0.75 + r() * 0.45, 0.72 + r() * 0.3, 0.42, 4, L.fern, 1.5, [k, k, k * 0.95], 2.2, 0.4); }
  return b;
}
/** Crossed cards taken from a cell of an atlas layer. */
function tuft(layer: number, cell: [number, number, number, number], w: number, h: number, n: number, seed: number, col: [number, number, number] = [1, 1, 1]): Buf {
  const r = rng(seed * 5 + 71), b = new Buf();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI + r() * 0.5, c = Math.cos(a) * w * 0.5, s = Math.sin(a) * w * 0.5, ox = (r() - 0.5) * w * 0.4, oz = (r() - 0.5) * w * 0.4, lx = (r() - 0.5) * h * 0.3, lz = (r() - 0.5) * h * 0.3;
    const o = b.count, hh = h * (0.8 + r() * 0.35), up = v(0, 1, 0);
    for (let k = 0; k < 4; k++) { const q = (k & 1) * 2 - 1, t = k >> 1; b.vert(v(ox + c * q + lx * t, hh * t - 0.03, oz + s * q + lz * t), up, lerp(cell[0], cell[2], k & 1), lerp(cell[1], cell[3], t), layer, t ? 1 : 0.5, t * 0.10, t, col); }
    b.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  return b;
}
function mushroom(seed: number, red: boolean): Buf {
  const r = rng(seed * 13 + 4), b = new Buf();
  for (let m = 0; m < 5; m++) {
    const o = m ? v((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7) : v(), h = (m ? 0.10 : 0.2) + r() * 0.10, cap = h * (0.55 + r() * 0.2);
    tube(b, [{ p: o.clone().add(v(0, -0.03, 0)), r: cap * 0.28 }, { p: o.clone().add(v(0, h * 0.5, 0)), r: cap * 0.19 }, { p: o.clone().add(v(0, h, 0)), r: cap * 0.2 }], 7, L.white, 90, 1, [0.72, 0.64, 0.50]);
    const s = b.count, R = 5, S = 12, k = 0.85 + r() * 0.3, top: [number, number, number] = red ? [0.55 * k, 0.05 * k, 0.03] : [0.40 * k, 0.24 * k, 0.12 * k];
    for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) {
      const a = (i / S) * 6.2832, t = j / R, rr = cap * Math.sin(Math.min(1, t * 1.18) * Math.PI * 0.5) * (j === R ? 0.25 : 1), y = h + cap * (j === R ? 0.05 : 0.62 * Math.cos(t * 1.45));
      const n = j === R ? v(0, -1, 0) : v(Math.cos(a) * t, 1.05 - t, Math.sin(a) * t).normalize();
      b.vert(o.clone().add(v(Math.cos(a) * rr, y, Math.sin(a) * rr)), n, 0, 0, L.white, j === R ? 0.5 : 1, 0, 0, j === R ? [0.75, 0.66, 0.52] : top);
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = s + j * (S + 1) + i; b.i.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1); }
    if (red) for (let i = 0; i < 9; i++) { const a = r() * 6.283, t = 0.15 + r() * 0.6; ball(b, o.clone().add(v(Math.cos(a) * cap * Math.sin(t * 1.85), h + cap * 0.62 * Math.cos(t * 1.45), Math.sin(a) * cap * Math.sin(t * 1.85))), cap * 0.09, 5, 3, [0.85, 0.82, 0.74], 90, 0.5, false); }
  }
  return b;
}
function log(seed: number, stump: boolean): Buf {
  const r = rng(seed * 19 + 6), b = new Buf();
  if (stump) {
    tube(b, [{ p: v(0, -0.25, 0), r: 0.62 }, { p: v(0, 0.12, 0), r: 0.44 }, { p: v(0.02, 0.55, 0), r: 0.38 }], 14, L.oakBark, 90, 3, undefined, 1, true);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4, d = dirOf(a, 0); tube(b, [{ p: d.clone().multiplyScalar(0.25).add(v(0, 0.22, 0)), r: 0.14 }, { p: d.clone().multiplyScalar(0.62).add(v(0, 0.05, 0)), r: 0.10 }, { p: d.clone().multiplyScalar(1.05).add(v(0, -0.12, 0)), r: 0.04 }], 6, L.oakBark, 90, 1); }
    return b;
  }
  const pts: TubePt[] = [];
  for (let i = 0; i <= 7; i++) { const t = i / 7; pts.push({ p: v((t - 0.5) * 4.6, 0.26 + Math.sin(t * 3) * 0.05, Math.sin(t * 2.2) * 0.25), r: lerp(0.34, 0.24, t) * (0.95 + r() * 0.1) }); }
  tube(b, pts, 12, L.oakBark, 90, 3, undefined, 1, true);
  for (let i = 0; i < 4; i++) { const p = pts[1 + i].p; const d = dirOf(r() * 6.28, 0.5 + r()); tube(b, [{ p, r: 0.09 }, { p: p.clone().addScaledVector(d, 0.5 + r() * 0.4), r: 0.03 }], 5, L.oakBark, 90, 0.6); }
  return b;
}

/* ───────────── rocks ───────────── */
/** Displaced, plane-chopped boulder. aPlant.y carries cavity AO. */
export function rockGeometry(seed: number, detail: number, flat: number): THREE.BufferGeometry {
  const r = rng(seed * 401 + 11);
  const g = new THREE.IcosahedronGeometry(1, detail);
  // weld so normals are smooth
  const pos = g.attributes.position, map = new Map<string, number>(), P: number[] = [], idx: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let j = map.get(k);
    if (j === undefined) { j = P.length / 3; map.set(k, j); P.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    idx.push(j);
  }
  g.dispose();
  const cuts = Array.from({ length: 9 }, () => ({ n: dirOf(r() * 6.283, (r() - 0.35) * 2.2), d: 0.62 + r() * 0.24 }));
  const sx = 1 + r() * 0.5, sz = 0.8 + r() * 0.35, off = r() * 50, ao: number[] = [];
  for (let i = 0; i < P.length; i += 3) {
    const d = v(P[i], P[i + 1], P[i + 2]);
    const big = fbm(d.x * 1.1 + off, d.y * 1.1 + d.z * 0.9 + off, 2) * 0.35;
    let m = 1 + big;
    for (const c of cuts) { const q = d.dot(c.n); if (q > 0.05) m = Math.min(m, lerp(m, c.d / q, 0.92)); }
    const fine = (perlin(d.x * 4 + d.y * 3 + off, d.z * 4 - d.y * 2.5) * 0.06 + perlin(d.x * 9 - d.y * 7, d.z * 9 + d.y * 8 + off) * 0.03) * (detail > 2 ? 1 : 0.4);
    d.multiplyScalar(m + fine);
    d.set(d.x * sx, d.y * flat, d.z * sz);
    P[i] = d.x; P[i + 1] = d.y + flat * 0.42; P[i + 2] = d.z;
    ao.push(0, 1 + Math.min(0, fine * 6), 0, 0);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('aPlant', new THREE.Float32BufferAttribute(ao, 4));
  o.setIndex(idx);
  o.computeVertexNormals();
  o.computeBoundingBox();
  o.computeBoundingSphere();
  return o;
}

/* ───────────── catalogue ───────────── */
export type Make = (variant: number, lod: 0 | 1) => THREE.BufferGeometry;
const G3 = (r: number, g: number, b: number): [number, number, number] => [r, g, b];
const OAK: Broad = { h: 10.5, trunk: 2.6, r: 0.36, crownY: 6.6, crownR: 4.5, crownH: 3.9, limbs: 13, subs: 6, cards: 1250, size: 1.15, bark: L.oakBark, barkU: 2, leaf: L.oak, wander: 0.9, up: 0, col: G3(0.92, 0.95, 0.85) };
export const MAKE: Record<string, { variants: number; make: Make }> = {
  oak: { variants: 3, make: (i, l) => broad({ ...OAK, h: 10.5 + i, crownR: 4.3 + i * 0.5, crownY: 6.4 + i * 0.5 }, 11 + i, l).geometry() },
  maple: { variants: 2, make: (i, l) => broad({ ...OAK, h: 12, trunk: 3.1, r: 0.3, crownY: 7.6, crownR: 3.7, crownH: 4.6, leaf: L.oak, col: G3(1.02, 1.0, 0.80), up: 0.15 }, 31 + i, l).geometry() },
  autumnMaple: { variants: 2, make: (i, l) => broad({ ...OAK, h: 11, trunk: 2.9, r: 0.29, crownY: 7.0, crownR: 3.8, crownH: 4.1, leaf: L.autumn, col: i ? G3(1.0, 1.25, 1.0) : G3(1.0, 0.85, 0.9), up: 0.1 }, 41 + i, l).geometry() },
  birch: { variants: 2, make: (i, l) => broad({ ...OAK, h: 11.5, trunk: 3.6, r: 0.155, crownY: 7.4, crownR: 2.5, crownH: 4.4, limbs: 14, subs: 4, cards: 620, size: 0.95, bark: L.birchBark, barkU: 1, leaf: L.birch, wander: 1.4, up: 0.3, col: G3(1.0, 1.0, 0.95) }, 51 + i, l).geometry() },
  goldenBirch: { variants: 2, make: (i, l) => broad({ ...OAK, h: 11, trunk: 3.3, r: 0.15, crownY: 7.1, crownR: 2.5, crownH: 4.2, limbs: 14, subs: 4, cards: 620, size: 0.95, bark: L.birchBark, barkU: 1, leaf: L.gold, wander: 1.3, up: 0.3, col: G3(1, 0.98, 0.9) }, 61 + i, l).geometry() },
  apple: { variants: 3, make: (i, l) => broad({ ...OAK, h: 4.8, trunk: 1.15, r: 0.17, crownY: 2.95, crownR: 2.25, crownH: 1.65, limbs: 9, subs: 5, cards: 620, size: 0.72, leaf: L.ash, wander: 0.5, up: 0.05, col: G3(0.92, 0.9, 0.8), apples: true }, 71 + i, l).geometry() },
  pine: { variants: 3, make: (i, l) => conifer(14 + i * 2.5, 3.0 + i * 0.25, 81 + i, l, { clear: 0.14, whorls: 25, droop: 0.32, size: 1.35, col: G3(0.88, 0.95, 0.9), ragged: 0.28 }).geometry() },
  fir: { variants: 2, make: (i, l) => conifer(18 + i * 3, 3.1, 91 + i, l, { clear: 0.05, whorls: 32, droop: 0.45, size: 1.3, col: G3(0.70, 0.84, 0.86), ragged: 0.18 }).geometry() },
  dead: { variants: 3, make: (i, l) => dead(6.5 + i, 101 + i, l).geometry() },
  palm: { variants: 2, make: (i, l) => palm(7.5 + i * 1.8, 111 + i, l).geometry() },
  cypress: { variants: 2, make: (i, l) => cypress(8.5 + i * 2, 121 + i, l).geometry() },
  bush: { variants: 2, make: (i) => bush(131 + i, i ? L.ash : L.oak, G3(0.8, 0.85, 0.72), false).geometry() },
  berryBush: { variants: 1, make: () => bush(141, L.ash, G3(0.8, 0.85, 0.7), true).geometry() },
  fern: { variants: 2, make: (i) => fern(151 + i).geometry() },
  daisy: { variants: 1, make: () => tuft(L.flowers, [0, 0.5, 0.5, 1], 0.55, 0.48, 3, 1).geometry() },
  buttercup: { variants: 1, make: () => tuft(L.flowers, [0.5, 0.5, 1, 1], 0.5, 0.44, 3, 2).geometry() },
  lupin: { variants: 1, make: () => tuft(L.flowers, [0, 0, 0.5, 0.5], 0.6, 0.72, 3, 3).geometry() },
  poppy: { variants: 1, make: () => tuft(L.flowers, [0.5, 0, 1, 0.5], 0.5, 0.5, 3, 4).geometry() },
  reeds: { variants: 1, make: () => tuft(L.reeds, [0, 0, 0.5, 1], 0.95, 1.85, 3, 5).geometry() },
  dryGrass: { variants: 1, make: () => tuft(L.reeds, [0.5, 0, 1, 1], 0.75, 0.95, 3, 6).geometry() },
  mushroom: { variants: 1, make: () => mushroom(1, false).geometry() },
  redcap: { variants: 1, make: () => mushroom(2, true).geometry() },
  log: { variants: 1, make: () => log(1, false).geometry() },
  stump: { variants: 1, make: () => log(2, true).geometry() },
};
