import * as THREE from 'three';

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const P = new Uint8Array(512);
const GX = new Float32Array(256);
const GY = new Float32Array(256);
{
  const r = rng(90210);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
}
/** Gradient noise, about -0.7..0.7. */
export function perlin(x: number, y: number): number {
  const xf = Math.floor(x), yf = Math.floor(y);
  const u = x - xf, v = y - yf;
  const i = xf & 255, j = yf & 255;
  const a = P[P[i] + j], b = P[P[i + 1] + j], c = P[P[i] + j + 1], d = P[P[i + 1] + j + 1];
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const n0 = GX[a] * u + GY[a] * v, n1 = GX[b] * (u - 1) + GY[b] * v;
  const n2 = GX[c] * u + GY[c] * (v - 1), n3 = GX[d] * (u - 1) + GY[d] * (v - 1);
  const e = n0 + (n1 - n0) * su, f = n2 + (n3 - n2) * su;
  return e + (f - e) * sv;
}
export function fbm(x: number, y: number, oct: number, gain = 0.5): number {
  let s = 0, a = 1;
  for (let i = 0; i < oct; i++) { s += a * perlin(x, y); a *= gain; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; }
  return s;
}
/** Sharp-crested mountain noise, 0..~1. */
export function ridged(x: number, y: number, oct: number): number {
  let s = 0, a = 0.55, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(perlin(x, y)) * 1.7;
    n *= n * w;
    w = clamp01(n * 1.6);
    s += n * a;
    a *= 0.48;
    x = x * 2.07 + 31.3; y = y * 2.07 + 11.9;
  }
  return s;
}

/** Tileable n×n field: `cells` lattice cells across, fbm octaves. Result 0..1. */
export function tileNoise(n: number, cells: number, oct: number, seed: number, gain = 0.5): Float32Array {
  const out = new Float32Array(n * n);
  let amp = 1;
  const r = rng(seed);
  for (let o = 0; o < oct && cells <= n; o++, cells *= 2, amp *= gain) {
    const g = new Float32Array(cells * cells * 2);
    for (let i = 0; i < cells * cells; i++) { const a = r() * Math.PI * 2; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
    for (let y = 0; y < n; y++) {
      const fy = (y * cells) / n, iy = Math.floor(fy), v = fy - iy, jy = (iy + 1) % cells;
      const sv = v * v * v * (v * (v * 6 - 15) + 10);
      for (let x = 0; x < n; x++) {
        const fx = (x * cells) / n, ix = Math.floor(fx), u = fx - ix, jx = (ix + 1) % cells;
        const su = u * u * u * (u * (u * 6 - 15) + 10);
        const a = (iy * cells + ix) * 2, b = (iy * cells + jx) * 2, c = (jy * cells + ix) * 2, d = (jy * cells + jx) * 2;
        const e = lerp(g[a] * u + g[a + 1] * v, g[b] * (u - 1) + g[b + 1] * v, su);
        const f = lerp(g[c] * u + g[c + 1] * (v - 1), g[d] * (u - 1) + g[d + 1] * (v - 1), su);
        out[y * n + x] += amp * lerp(e, f, sv);
      }
    }
  }
  let lo = 1e9, hi = -1e9;
  for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}

let shared: THREE.DataTexture | null = null;
/** 256² tileable noise used all over: R soft fbm, G billowy fbm, B high-frequency fbm, A independent fbm. */
export function noiseTexture(): THREE.DataTexture {
  if (shared) return shared;
  const n = 256;
  const a = tileNoise(n, 4, 6, 1), b = tileNoise(n, 5, 6, 2, 0.55), c = tileNoise(n, 24, 4, 3, 0.6), d = tileNoise(n, 6, 5, 4);
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    px[i * 4] = a[i] * 255;
    px[i * 4 + 1] = (1 - Math.abs(b[i] * 2 - 1)) * 255;
    px[i * 4 + 2] = c[i] * 255;
    px[i * 4 + 3] = d[i] * 255;
  }
  shared = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.magFilter = THREE.LinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = 4;
  shared.needsUpdate = true;
  return shared;
}
