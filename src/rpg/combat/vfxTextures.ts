import * as THREE from 'three';

/** Sprite tiles in the particle atlas (4×4). */
export const TILE = { glow: 0, smokeA: 1, smokeB: 2, smokeC: 3, streak: 4, dot: 5, splash: 6, flare: 7, shard: 8, wisp: 9, flake: 10, bubble: 11, clod: 12, leaf: 13, flame: 14, crumb: 15 } as const;
const N = 128;

function hash(x: number, y: number, s: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, s: number, o = 4) {
  let a = 0.5, r = 0, f = 1;
  for (let i = 0; i < o; i++) { r += a * noise(x * f, y * f, s + i); f *= 2.03; a *= 0.5; }
  return r;
}
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** r = coverage, g = shading. x,y in -1..1. */
type Tile = (x: number, y: number) => [number, number];
function smoke(seed: number): Tile {
  const dens = (x: number, y: number) => {
    const r = Math.hypot(x, y);
    const n = fbm(x * 2.2 + 7, y * 2.2 + 3, seed, 5);
    return ss(0.98, 0.15, r + (n - 0.5) * 0.9) * (0.45 + n * 0.75);
  };
  return (x, y) => {
    const d = dens(x, y);
    // lit from above left: billows catch light on their upper side
    const l = d - dens(x + 0.07, y - 0.1);
    return [Math.min(1, d * 1.15) * ss(1, 0.82, Math.hypot(x, y)), THREE.MathUtils.clamp(0.62 + l * 2.2, 0.15, 1)];
  };
}
const TILES: Tile[] = [
  (x, y) => { const r = Math.hypot(x, y); return [Math.pow(ss(1, 0, r), 2.2), 1]; },
  smoke(11), smoke(29), smoke(53),
  (x, y) => [Math.pow(Math.max(0, 1 - Math.abs(x) * 5), 1.5) * ss(1, 0.55, Math.abs(y)) * (0.55 + 0.45 * ss(-1, 0.6, y)), 1],
  (x, y) => [ss(0.62, 0.45, Math.hypot(x, y)), 1],
  (x, y) => {
    // teardrop with a highlight
    const w = 0.34 * (1 - y * 0.55);
    const r = Math.hypot(x / w, (y + 0.1) / 0.72);
    return [ss(1, 0.85, r), 0.5 + 0.5 * ss(0.35, 0, Math.hypot(x + 0.1, y + 0.25)) + 0.2 * (1 - r)];
  },
  (x, y) => {
    const r = Math.hypot(x, y), a = Math.atan2(y, x);
    const sp = Math.pow(Math.abs(Math.cos(a * 2)), 18) * 0.85 + Math.pow(Math.abs(Math.cos(a * 3 + 0.6)), 30) * 0.45;
    return [Math.min(1, Math.pow(ss(0.45, 0, r), 1.6) + sp * Math.pow(ss(1, 0.05, r), 1.7)), 1];
  },
  (x, y) => { const k = Math.max(Math.abs(x * 1.5 + y * 0.4), Math.abs(y * 0.9 - x * 0.5) + 0.15); return [ss(0.72, 0.66, k), 0.55 + 0.45 * ss(0.1, -0.1, x + y * 0.4)]; },
  (x, y) => { const n = fbm(x * 3 + 20, y * 3, 77, 4); const r = Math.hypot(x, y); return [Math.pow(1 - Math.min(1, Math.abs(n - 0.47) * 9), 2) * ss(1, 0.3, r), 1]; },
  (x, y) => {
    const r = Math.hypot(x, y), a = Math.abs(((Math.atan2(y, x) / (Math.PI / 3)) % 1 + 1) % 1 - 0.5) * (Math.PI / 3);
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    const spine = ss(0.07, 0.035, Math.abs(Math.sin(Math.PI / 6 - a) * r));
    const br = px > 0.3 ? ss(0.05, 0.02, Math.abs(((px * 4) % 1) - 0.5 - py * 1.5) * 0.25) * ss(0.28, 0.1, Math.abs(Math.sin(Math.PI / 6 - a) * r)) : 0;
    return [Math.max(spine, br) * ss(0.95, 0.85, r) + 0.25 * ss(0.5, 0, r), 1];
  },
  (x, y) => { const r = Math.hypot(x, y); return [ss(0.12, 0.02, Math.abs(r - 0.72)) * 0.8 + 0.12 * ss(0.75, 0.7, r) + ss(0.16, 0.06, Math.hypot(x + 0.3, y + 0.34)), 1]; },
  (x, y) => { const r = Math.hypot(x, y) + (fbm(x * 3, y * 3, 5) - 0.5) * 0.5; return [ss(0.66, 0.58, r), 0.5 + fbm(x * 5, y * 5, 8) * 0.5 - y * 0.18]; },
  (x, y) => { const w = 0.42 * Math.sqrt(Math.max(0, 1 - y * y)) * (1 - y * 0.25); return [ss(w, w * 0.88, Math.abs(x)) * (Math.abs(y) < 0.95 ? 1 : 0), 0.7 + 0.3 * ss(0, 0.05, Math.abs(x)) - Math.abs(Math.sin((y + Math.abs(x)) * 9)) * 0.12]; },
  (x, y) => {
    // a lick of fire: narrow top (-y), round bottom
    const n = fbm(x * 2.4 + 4, y * 1.8 + 9, 91, 4) - 0.5;
    const t = (y + 1) / 2, w = 0.62 * Math.sqrt(Math.max(0, t)) * ss(1.02, 0.75, t);
    const e = Math.abs(x + n * 0.5 * (1 - t)) / Math.max(0.02, w);
    return [ss(1, 0.35, e + n * 0.7) * ss(0, 0.15, t), 0.4 + 0.6 * ss(1, 0.1, e) * t];
  },
  (x, y) => { const k = Math.abs(x) * 0.8 + Math.abs(y) + (hash(Math.round(x * 4), Math.round(y * 4), 3) - 0.5) * 0.2; return [ss(0.62, 0.52, k), 0.65 + 0.35 * ss(0.2, -0.3, y + x * 0.4)]; },
];

export function particleAtlas(): THREE.DataTexture {
  const S = N * 4;
  const d = new Uint8Array(S * S * 2);
  TILES.forEach((f, t) => {
    const ox = (t % 4) * N, oy = Math.floor(t / 4) * N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      // 3px gutter so mips don't bleed
      const x = ((i + 0.5) / N * 2 - 1) * 1.05, y = ((j + 0.5) / N * 2 - 1) * 1.05;
      const edge = Math.max(Math.abs(x), Math.abs(y)) > 1 ? 0 : 1;
      const [a, b] = f(x, y);
      const k = ((oy + j) * S + ox + i) * 2;
      d[k] = THREE.MathUtils.clamp(a * edge, 0, 1) * 255;
      d[k + 1] = THREE.MathUtils.clamp(b, 0, 1) * 255;
    }
  });
  const tex = new THREE.DataTexture(d, S, S, THREE.RGFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Glyph atlas for damage numbers: r = fill, g = fill + outline. `adv` is the width of each glyph in ems. */
export function glyphAtlas(): { tex: THREE.CanvasTexture; adv: Float32Array } {
  const C = 64, cv = document.createElement('canvas');
  cv.width = C * 16;
  cv.height = C * 6;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);
  g.font = '900 42px "Arial Black", "Segoe UI Black", Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const adv = new Float32Array(96);
  for (let i = 0; i < 96; i++) {
    const ch = String.fromCharCode(32 + i);
    const x = (i % 16) * C + C / 2, y = Math.floor(i / 16) * C + C / 2 + 2;
    adv[i] = (g.measureText(ch).width + 2) / C;
    g.strokeStyle = '#0f0';
    g.lineWidth = 9;
    g.strokeText(ch, x, y);
    g.fillStyle = '#ff0';
    g.fillText(ch, x, y);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex, adv };
}
