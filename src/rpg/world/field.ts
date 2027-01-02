import { ANCHORS, ARENAS, CAMPS, LAKE, PADS, RIVER, ROADS, realmAt, ridgeDist } from '../core/layout';
import { clamp01, fbm, lerp, perlin, ridged, smooth, tileNoise } from './noise';

/** Terrain data: 2049² samples, one per metre, covering ±1024 m (the playable ±800 plus the mountain ring). */
export const HALF = 1024;
export const N = HALF * 2 + 1;
/** Biome map: one sample per 2 m. */
export const BN = HALF + 1;

export const heights = new Float32Array(N * N);
/** Signed distance to the nearest road's centre line, metres, clamped to ±20. */
export const roadDist = new Float32Array(N * N).fill(20);
/** R dirt track, G asphalt, B sand road, A grass density. */
export const surf = new Uint8Array(N * N * 4);
/** R desert, G forest, B wet shore, A golden apple country. */
export const biome = new Uint8Array(BN * BN * 4);
/** Water surface height per 1 m sample, or -999. */
export const water = new Float32Array(N * N).fill(-999);

const INTERIOR_X = 2000;

/** Exact height of the rendered mesh (same triangulation). Interiors east of x=2000 have a flat floor at 0. */
export function heightAt(x: number, z: number): number {
  if (x > INTERIOR_X) return 0;
  let u = x + HALF, v = z + HALF;
  if (!(u > 0)) u = 0; else if (u > N - 1.001) u = N - 1.001;
  if (!(v > 0)) v = 0; else if (v > N - 1.001) v = N - 1.001;
  const i = u | 0, j = v | 0;
  const fx = u - i, fz = v - j;
  const k = j * N + i;
  const a = heights[k], d = heights[k + N + 1];
  if (fx > fz) { const b = heights[k + 1]; return a + (b - a) * fx + (d - b) * fz; }
  const c = heights[k + N];
  return a + (c - a) * fz + (d - c) * fx;
}

/** Bilinear read of an interleaved byte map at world x,z → 0..1. */
function sample(map: Uint8Array, n: number, step: number, ch: number, x: number, z: number): number {
  const u = Math.min(n - 1.001, Math.max(0, (x + HALF) / step)), v = Math.min(n - 1.001, Math.max(0, (z + HALF) / step));
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j;
  const k = (j * n + i) * 4 + ch, r = n * 4;
  return lerp(lerp(map[k], map[k + 4], fx), lerp(map[k + r], map[k + r + 4], fx), fz) / 255;
}
export const biomeAt = (ch: 0 | 1 | 2 | 3, x: number, z: number) => sample(biome, BN, 2, ch, x, z);
export const surfAt = (ch: 0 | 1 | 2 | 3, x: number, z: number) => sample(surf, N, 1, ch, x, z);
export function roadDistAt(x: number, z: number): number {
  const i = Math.round(x + HALF), j = Math.round(z + HALF);
  return i < 0 || j < 0 || i >= N || j >= N ? 20 : Math.abs(roadDist[j * N + i]);
}
export function waterLevelAt(x: number, z: number): number | null {
  if (x > INTERIOR_X) return null;
  const i = Math.round(x + HALF), j = Math.round(z + HALF);
  if (i < 0 || j < 0 || i >= N || j >= N) return null;
  const w = water[j * N + i];
  return w > -900 && w > heightAt(x, z) ? w : null;
}

/** River centre line, smoothed and extended into the northern mountains. [x, z, level]. */
export const RIVER_PATH: [number, number, number][] = (() => {
  const src: [number, number, number][] = [[-300, -1060, 41], [-268, -930, 35], ...RIVER.pts, [-322, 352, 7.5]];
  const out: [number, number, number][] = [];
  for (let i = 0; i < src.length - 1; i++) {
    const p0 = src[Math.max(0, i - 1)], p1 = src[i], p2 = src[i + 1], p3 = src[Math.min(src.length - 1, i + 2)];
    const n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 6);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      const x = cr(p0[0], p1[0], p2[0], p3[0]), z = cr(p0[1], p1[1], p2[1], p3[1]);
      // the layout is straight between points; meander a little away from the bridge
      const calm = smooth(25, 90, Math.abs(z + 44)) * smooth(330, 280, z);
      out.push([x + Math.sin(z * 0.045) * 5 * calm + Math.sin(z * 0.021 + 1) * 6 * calm, z, lerp(p1[2], p2[2], t)]);
    }
  }
  out.push([-322, 352, 7.5]);
  return out;
})();

/** Distance from a pad's centre, treating the walled kingdom as the rectangle it is. */
function padDist(i: number, x: number, z: number): number {
  const p = PADS[i];
  const d = Math.hypot(x - p.x, z - p.z);
  if (p.r < 150) return d;
  const q = Math.hypot(Math.max(0, Math.abs(x - p.x) - 138), Math.max(0, Math.abs(z - p.z) - 118));
  return Math.min(d, p.r + q);
}

/** Walks the grid samples inside a box, clipped to the map. */
function each(x0: number, z0: number, x1: number, z1: number, fn: (k: number, x: number, z: number) => void) {
  const i0 = Math.max(0, Math.floor(x0 + HALF)), i1 = Math.min(N - 1, Math.ceil(x1 + HALF));
  const j0 = Math.max(0, Math.floor(z0 + HALF)), j1 = Math.min(N - 1, Math.ceil(z1 + HALF));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * N + i, i - HALF, j - HALF);
}

export const biomeWeights = (x: number, z: number) => {
  const w = perlin(x * 0.012, z * 0.012) * 55 + perlin(x * 0.045 + 7, z * 0.045) * 16;
  const desert0 = Math.max(smooth(315, 215, Math.hypot((x - 40) * 0.85, z + 530) + w), smooth(40, 8, Math.hypot(Math.max(0, Math.abs(x - 20) - 30), Math.max(0, z + 250)) + w * 0.5) * 0);
  const rd = ridgeDist(x, z), real = realmAt(x, z), lap = smooth(34, 0, rd);
  const desert = desert0 * (real === 'kebab' ? 1 : lap);
  const fx = x + 430, fz = z + 50;
  const east = smooth(-205, -245, x + w * 0.25);
  const forest = Math.max(smooth(330, 215, Math.hypot(fx * 0.95, fz) + w) * east, smooth(0.22, 0.42, perlin(x * 0.0058 + 3.3, z * 0.0058 + 8.1)) * 0.85) * (1 - desert);
  const gold0 = smooth(330, 225, Math.hypot(x - 520, (z - 120) * 1.05) + w);
  const gold = gold0 * (real === 'puyallup' ? 1 : lap);
  return { desert, forest: forest * (1 - gold * 0.75), gold };
};

let built = false;
export function buildField(): void {
  if (built) return;
  built = true;
  baseHeights();
  levelPads();
  const grades = gradeRoads();
  carveWater();
  paintBiomes();
  paintRoads(grades);
}

function baseHeights() {
  // control points keep the land in between consistent with the pads, river and lake
  const cp: [number, number, number, number][] = [];
  for (const p of PADS) cp.push([p.x, p.z, p.h + 1, p.r * 0.6]);
  for (const r of RIVER.pts) cp.push([r[0], r[1], r[2] + 4, 20]);
  cp.push([LAKE.x, LAKE.z, 9, 40], [-650, 250, 30, 60], [-650, -400, 42, 60], [-420, -520, 40, 60], [350, -650, 40, 60], [680, -500, 44, 60], [680, -150, 34, 60], [660, 430, 34, 60], [400, 560, 20, 60], [-80, 600, 20, 60], [-550, 560, 26, 60], [230, -120, 20, 40], [-60, 240, 13, 40], [260, 250, 15, 40], [-130, -250, 24, 40]);
  const C = 4, M = (HALF * 2) / C + 4; // one extra sample on each side for the spline
  const coarse = new Float32Array(M * M);
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const x = (i - 1) * C - HALF, z = (j - 1) * C - HALF;
      let s = 0, sw = 0;
      for (const c of cp) {
        const dx = x - c[0], dz = z - c[1];
        const q = dx * dx + dz * dz + c[3] * c[3];
        const w = 1 / (q * Math.sqrt(q));
        s += w * c[2];
        sw += w;
      }
      let h = s / sw;
      const wx = x + perlin(x * 0.006 + 40, z * 0.006) * 60, wz = z + perlin(x * 0.006, z * 0.006 + 40) * 60;
      const hills = fbm(wx * 0.0052, wz * 0.0052, 4, 0.45);
      const knolls = Math.max(0, fbm(x * 0.013 + 50, z * 0.013, 3)) * 7;
      const dx = Math.hypot((x - 40) * 0.85, z + 530);
      const des = smooth(330, 220, dx);
      const dune = Math.pow(1 - Math.abs(perlin(x * 0.011 + perlin(x * 0.02, z * 0.02) * 0.5, z * 0.024)) * 1.9, 2) * 5;
      h += lerp(hills * 17 + knolls, hills * 7 + dune, des);
      const e = Math.max(Math.abs(x), Math.abs(z)) + perlin(x * 0.008 + 9, z * 0.008) * 46;
      const m = smooth(715, 1000, e);
      if (m > 0) h += m * (52 + 150 * ridged(x * 0.0036 + 5, z * 0.0036, 5)) + m * m * 26;
      // the ridges that close off Puyallup and the kingdom
      if (Math.abs(x) < 950 && Math.abs(z) < 950) {
        const rd = ridgeDist(x, z) + perlin(x * 0.02 + 3, z * 0.02) * 7;
        if (rd < 52) { const t = smooth(50, 6, rd); h += t * (46 + 34 * ridged(x * 0.011 + 2, z * 0.011, 4)); }
      }
      coarse[j * M + i] = h;
    }
  // separable cubic B-spline up to 1 m
  const w = [0, 1, 2, 3].map((k) => {
    const t = k / 4, a = 1 - t;
    return [(a * a * a) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, (t * t * t) / 6];
  });
  const row = new Float32Array(M * N);
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const c = j * M + (i >> 2), q = w[i & 3];
      row[j * N + i] = coarse[c] * q[0] + coarse[c + 1] * q[1] + coarse[c + 2] * q[2] + coarse[c + 3] * q[3];
    }
  const d1 = tileNoise(256, 16, 3, 77), d2 = tileNoise(256, 5, 4, 78);
  for (let j = 0; j < N; j++) {
    const c = (j >> 2) * N, q = w[j & 3];
    for (let i = 0; i < N; i++) {
      const k = c + i;
      const h = row[k] * q[0] + row[k + N] * q[1] + row[k + 2 * N] * q[2] + row[k + 3 * N] * q[3];
      const t = ((j & 255) << 8) | (i & 255), t2 = (((j + (i >> 1)) & 255) << 8) | ((i + 91) & 255);
      const big = h > 50 ? 1 + Math.min(3, (h - 50) * 0.06) : 1;
      heights[j * N + i] = h + ((d1[t] - 0.5) * 0.7 + (d2[t2] - 0.5) * 1.1) * big;
    }
  }
}

function levelPads() {
  for (let pi = 0; pi < PADS.length; pi++) {
    const p = PADS[pi], R = p.r + p.f + 20;
    each(p.x - R, p.z - R, p.x + R, p.z + R, (k, x, z) => {
      const t = 1 - smooth(p.r, p.r + p.f, padDist(pi, x, z));
      if (t <= 0) return;
      // pads whose skirts overlap share the blend, the one we stand on always wins
      let sw = 0, s = 0, best = 0;
      for (let o = 0; o < PADS.length; o++) {
        const u = 1 - smooth(PADS[o].r, PADS[o].r + PADS[o].f, padDist(o, x, z));
        if (u <= 0) continue;
        if (o < pi) return; // already done by the earlier pad
        const w = u / (1.0001 - u);
        s += w * PADS[o].h; sw += w; best = Math.max(best, u);
      }
      heights[k] = lerp(heights[k], s / sw, best);
    });
  }
}

const padLock = (x: number, z: number) => {
  let t = 0;
  for (let i = 0; i < PADS.length; i++) t = Math.max(t, 1 - smooth(PADS[i].r - 4, PADS[i].r + 6, padDist(i, x, z)));
  return t;
};
const riverNear = (x: number, z: number) => {
  let d = 1e9, lv = 0;
  for (const p of RIVER_PATH) { const q = Math.hypot(x - p[0], z - p[1]); if (q < d) { d = q; lv = p[2]; } }
  return { d, lv };
};

interface Grade { w: number; kind: 'dirt' | 'asphalt' | 'sand'; pts: { x: number; z: number; y: number }[] }

/** Smooth long profiles along every road, then flatten the ground to them. */
function gradeRoads(): Grade[] {
  const grades: Grade[] = [];
  for (const r of ROADS) {
    const pts: { x: number; z: number; y: number; lock: number }[] = [];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 4));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n);
        let y = heightAt(x, z), lock = padLock(x, z);
        const rv = riverNear(x, z);
        if (rv.d < 26) { y = rv.lv + 3.4; lock = 1; } // bridge abutments
        else if (rv.d < 60) y = Math.max(y, rv.lv + 2);
        pts.push({ x, z, y, lock });
      }
    }
    for (let it = 0; it < 70; it++)
      for (let i = 1; i < pts.length - 1; i++) {
        const q = pts[i];
        q.y = lerp((pts[i - 1].y + q.y * 2 + pts[i + 1].y) / 4, q.y, q.lock);
      }
    grades.push({ w: r.w, kind: r.kind, pts });
  }
  // nearest-road blend so junctions stay smooth
  const sumW = new Float32Array(N * N), sumH = new Float32Array(N * N), best = new Float32Array(N * N);
  for (const g of grades) {
    const half = g.w / 2 + 0.8, soft = 11;
    for (let i = 0; i < g.pts.length - 1; i++) {
      const a = g.pts[i], b = g.pts[i + 1];
      const R = half + soft;
      const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
      each(Math.min(a.x, b.x) - R, Math.min(a.z, b.z) - R, Math.max(a.x, b.x) + R, Math.max(a.z, b.z) + R, (k, x, z) => {
        const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / L2);
        const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
        const u = 1 - smooth(half, R, d);
        if (u <= 0) return;
        const w = Math.pow(u, 6) + 1e-5;
        sumW[k] += w; sumH[k] += w * lerp(a.y, b.y, t);
        if (u > best[k]) best[k] = u;
      });
    }
  }
  for (let k = 0; k < best.length; k++)
    if (best[k] > 0) {
      const keep = padLock((k % N) - HALF, Math.floor(k / N) - HALF);
      heights[k] = lerp(heights[k], sumH[k] / sumW[k], best[k] * (1 - keep));
    }
  return grades;
}

function carveWater() {
  const dist = new Float32Array(N * N).fill(1e9), lev = new Float32Array(N * N);
  const R = 46;
  for (let i = 0; i < RIVER_PATH.length - 1; i++) {
    const a = RIVER_PATH[i], b = RIVER_PATH[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
    each(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (k, x, z) => {
      const t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / L2);
      const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      if (d < dist[k]) { dist[k] = d; lev[k] = lerp(a[2], b[2], t); }
    });
  }
  for (let k = 0; k < dist.length; k++) {
    const d0 = dist[k];
    if (d0 > R) continue;
    const x = (k % N) - HALF, z = Math.floor(k / N) - HALF, l = lev[k];
    const bridge = smooth(34, 14, Math.hypot(x + 210, z + 44));
    const d = d0 + (perlin(x * 0.09, z * 0.09) * 3.2 + perlin(x * 0.3, z * 0.3) * 0.8) * (1 - bridge);
    const half = RIVER.w / 2, bank = lerp(17, 4.2, bridge);
    const bed = l - 0.35 - 1.5 * smooth(half, half * 0.25, d) + perlin(x * 0.2, z * 0.2) * 0.3;
    let h = heights[k];
    // never let the land beside the channel dip under the water
    h = lerp(Math.max(h, l + 0.9 + 0.05 * d0), h, smooth(28, R, d0) * (1 - smooth(l + 1, l - 1, h)));
    const t = smooth(half - 0.6, half + bank, d);
    heights[k] = d < half - 0.6 ? bed : lerp(bed, h, t);
    if (d < half + 4) water[k] = l;
  }
  // lake: a bowl with shallows, and the shrine isle
  const isle = ANCHORS.lakeShrineIsle;
  each(LAKE.x - 130, LAKE.z - 130, LAKE.x + 130, LAKE.z + 130, (k, x, z) => {
    const a = Math.atan2(z - LAKE.z, x - LAKE.x);
    const d = Math.hypot(x - LAKE.x, z - LAKE.z) + Math.sin(a * 3 + 1) * 3 + Math.sin(a * 5) * 2 + perlin(x * 0.06, z * 0.06) * 5;
    if (d > LAKE.r + 46) return;
    let h = heights[k];
    const land = padDist(4, x, z) < 26 ? 1 : 0; // the dojo terrace stays level
    if (d < LAKE.r + 2) {
      const deep = smooth(LAKE.r + 2, LAKE.r - 34, d);
      h = LAKE.level + 0.3 - deep * 4.8 - smooth(LAKE.r + 2, LAKE.r - 7, d) * 1.1;
      water[k] = LAKE.level;
    } else {
      const t = smooth(LAKE.r + 2, LAKE.r + 30, d);
      h = lerp(LAKE.level + 0.3, Math.max(h, LAKE.level + 0.9), t);
      if (d < LAKE.r + 9) water[k] = LAKE.level;
    }
    if (!land) heights[k] = h;
    const q = Math.hypot(x - isle.x, (z - isle.z) * 1.15) + perlin(x * 0.15, z * 0.15) * 2;
    if (q < 20) heights[k] = Math.max(heights[k], lerp(LAKE.level + 1.5, LAKE.level - 4.5, smooth(5.5, 20, q)));
  });
  for (let k = 0; k < water.length; k++) if (water[k] > -900 && heights[k] > water[k] + 0.6) water[k] = -999;
}

function paintBiomes() {
  for (let j = 0; j < BN; j++)
    for (let i = 0; i < BN; i++) {
      const x = i * 2 - HALF, z = j * 2 - HALF, k = (j * BN + i) * 4;
      const b = biomeWeights(x, z);
      biome[k] = b.desert * 255;
      biome[k + 1] = b.forest * 255;
      biome[k + 3] = b.gold * 255;
    }
  // damp ground: height above the nearest water
  for (const p of [...RIVER_PATH, [LAKE.x, LAKE.z, LAKE.level, 95] as number[]]) {
    const R = p[3] ?? 24;
    const i0 = Math.max(0, Math.floor((p[0] - R + HALF) / 2)), i1 = Math.min(BN - 1, Math.ceil((p[0] + R + HALF) / 2));
    const j0 = Math.max(0, Math.floor((p[1] - R + HALF) / 2)), j1 = Math.min(BN - 1, Math.ceil((p[1] + R + HALF) / 2));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = i * 2 - HALF, z = j * 2 - HALF;
        const fade = smooth(R, R * 0.8, Math.hypot(x - p[0], z - p[1]));
        const w = smooth(1.7, 0.1, heightAt(x, z) - p[2]) * fade;
        const k = (j * BN + i) * 4 + 2;
        if (w * 255 > biome[k]) biome[k] = w * 255;
      }
  }
}

/** Ground painting for paths; also usable by region builders while the world is being built. */
export function paintPath(kind: 'dirt' | 'asphalt' | 'sand', pts: [number, number][], width: number, strength = 1): void {
  const ch = kind === 'dirt' ? 0 : kind === 'asphalt' ? 1 : 2;
  const half = width / 2;
  for (let i = 0; i < Math.max(1, pts.length - 1); i++) {
    const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
    const R = half + 3;
    each(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (k, x, z) => {
      const t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / L2);
      const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      const edge = kind === 'asphalt' ? 0 : perlin(x * 0.35, z * 0.35) * 1.3;
      const w = (1 - smooth(half - 0.9, half + (kind === 'asphalt' ? 0.5 : 1.3), d + edge)) * strength;
      if (w * 255 > surf[k * 4 + ch]) surf[k * 4 + ch] = w * 255;
      if (strength === 1 && d < Math.abs(roadDist[k]) && d < 19) roadDist[k] = d * (((x - a[0]) * dz - (z - a[1]) * dx) / L >= 0 ? 1 : -1);
    });
  }
}
function paintRoads(grades: Grade[]) {
  for (const g of grades) paintPath(g.kind, g.pts.map((p) => [p.x, p.z] as [number, number]), g.w);
  // the farm: grass yard with worn footpaths; bare earth only where feet really gather
  const lane = (pts: [number, number][], w = 3) => paintPath('dirt', pts, w, 0.85);
  paintPath('dirt', [[0, 15]], 4.2, 0.6);
  paintPath('dirt', [[-6, -9]], 4.5, 0.7);
  lane([[0, 15], [-1.2, 27], [1, 45], [0, 86]], 3.2); // south gate
  lane([[0, 15], [12, 8], [30, 6], [55, 6], [86, 10]], 3.2); // east gate
  lane([[0, 15], [1, 2], [-3, -20], [-1, -50], [0, -86]], 3); // north gate
  lane([[-4, -8], [-26, -15], [-55, -15], [-86, -20]], 3.4); // west gate
  lane([[-1, 14], [-16, 26], [-33, 35], [-60, 62]], 2.2);
  lane([[-2, 13], [-6, -8]], 2); // bounty board
  lane([[-6, -9], [-13, -9]], 2); // Rickley
  lane([[1, 2], [8, -13], [16, -22], [17, -31]], 2.2); // farmhouse
  lane([[-4, -8], [-22, -19], [-35, -33]], 2.4); // barn
  lane([[-2, 13], [-18, 10], [-34, 10], [-42, 10]], 2); // garden
  lane([[1, 16], [12, 17], [27, 14], [34, 14]], 2.2); // lab
  lane([[12, 17], [21, 31], [34, 44]], 2.2); // training yard
  for (const c of CAMPS) if (c.region !== 'arcade' && c.region !== 'gened') paintPath('dirt', [[c.x, c.z]], c.r * 0.9, 0.8);
  paintPath('dirt', [[ARENAS.guppyEnd.x, ARENAS.guppyEnd.z]], ARENAS.guppyEnd.r * 1.5, 0.55);
}

/* ───────────── things that keep plants away ───────────── */
interface Clear { x: number; z: number; r: number }
const clears: Clear[] = [];
const cellOf = (v: number) => Math.floor((v + HALF) / 16);
const clearGrid = new Map<number, Clear[]>();
export function addClear(x: number, z: number, r: number): void {
  const c = { x, z, r };
  clears.push(c);
  for (let i = cellOf(x - r); i <= cellOf(x + r); i++)
    for (let j = cellOf(z - r); j <= cellOf(z + r); j++) {
      const k = i * 1000 + j, l = clearGrid.get(k);
      if (l) l.push(c); else clearGrid.set(k, [c]);
    }
}
export function isClear(x: number, z: number, pad = 0): boolean {
  for (const c of clearGrid.get(cellOf(x) * 1000 + cellOf(z)) ?? []) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
  return false;
}
/** Inside a levelled pad, where only region builders put trees. */
export function onPad(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < PADS.length; i++) if (padDist(i, x, z) < PADS[i].r + margin) return true;
  return false;
}

/** After the regions are built: grass density from biome, slope, roads, water and clear zones. `blocked` = something solid stands there. */
export function bakeGrass(blocked: (x: number, z: number) => boolean): void {
  for (let j = 1; j < N - 1; j++)
    for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      const bk = ((j >> 1) * BN + (i >> 1)) * 4;
      const s = Math.hypot(heights[k + 1] - heights[k - 1], heights[k + N] - heights[k - N]) * 0.5;
      let g = 1 - smooth(0.45, 0.85, s);
      if (g > 0) {
        const road = Math.max(surf[k * 4], surf[k * 4 + 1], surf[k * 4 + 2]) / 255;
        g *= 1 - smooth(0.12, 0.7, road);
        g *= 1 - 0.93 * (biome[bk] / 255);
        g *= 1 - 0.45 * (biome[bk + 1] / 255);
        if (water[k] > -900) g *= smooth(water[k] - 0.05, water[k] + 0.35, heights[k]);
        g *= smooth(150, 85, heights[k]);
      }
      surf[k * 4 + 3] = g * 255;
    }
  for (const c of clears) {
    each(c.x - c.r - 1, c.z - c.r - 1, c.x + c.r + 1, c.z + c.r + 1, (k, x, z) => {
      surf[k * 4 + 3] *= smooth(c.r - 0.5, c.r + 0.9, Math.hypot(x - c.x, z - c.z));
    });
  }
  for (let pi = 0; pi < PADS.length; pi++) {
    const p = PADS[pi];
    each(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, (k, x, z) => {
      if (surf[k * 4 + 3] > 0 && blocked(x, z)) surf[k * 4 + 3] = 0;
    });
  }
}
