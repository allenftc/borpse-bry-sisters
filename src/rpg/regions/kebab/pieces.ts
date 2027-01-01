import { addLight } from '../kit/anim';
import { mix, rng, shade, type City, type Col, type Rng, type Surf } from './b';
import { PRINT } from './print';

/* ───────── palette ───────── */
export const C = {
  stone: 0xe6c793, stoneDark: 0xc29a66, stonePale: 0xf2dcb2, trim: 0xf6e4c0, clay: 0xcf9560, wood: 0x8a5c38, woodDark: 0x5c3b24, woodBlue: 0x3f7f8c,
  gold: 0xffcf6b, iron: 0x4a4640, void: 0x1c130d, orange: 0xe0701c, cream: 0xf4e6c6, red: 0xb3261e, teal: 0x1f7f80, blue: 0x285c86, purple: 0x6e2f5e, green: 0x55752f,
  meat: 0x8a4722, onion: 0xe8d6c6, pepper: 0x4f8a35, tomato: 0xc8371f,
};

/** Pointed arch outline, bottom-left → over the top → bottom-right. `rise` is the height of the curved part. */
export function archPts(w: number, h: number, rise: number, n = 6): [number, number][] {
  const o: [number, number][] = [[-w / 2, 0]];
  const hs = h - rise;
  for (let i = 0; i <= n; i++) { const t = (i / n) * 1.25; const k = Math.sin(t) / Math.sin(1.25); o.push([-w / 2 + (w / 2) * ((1 - Math.cos(t)) / (1 - Math.cos(1.25))), hs + rise * k]); }
  for (let i = n - 1; i >= 0; i--) { const p = o[1 + i]; o.push([-p[0], p[1]]); }
  o.push([w / 2, 0]);
  return o;
}
/** Wall panel (bottom centre at x,y,z, front face +z side) with an arched way through, and its colliders. */
export function archWall(c: City, surf: Surf, x: number, y: number, z: number, yaw: number, W: number, H: number, T: number, w: number, h: number, rise: number, col: Col, o: { trim?: Col; solid?: boolean } = {}) {
  const a = archPts(w, h, rise);
  c.extrude(surf, [[-W / 2, 0], ...a, [W / 2, 0], [W / 2, H], [-W / 2, H]], null, x - Math.sin(yaw) * T / 2, y, z - Math.cos(yaw) * T / 2, T, col, yaw);
  if (o.trim !== undefined) for (const s of [0, 1]) c.at(x, y, z, yaw + s * Math.PI, () => archRing(c, 'sandstone', 0, 0, T / 2, w, h, rise, 0.34, 0.14, o.trim!));
  if (o.solid !== false) c.at(x, y, z, yaw, () => {
    const j = (W - w) / 2;
    if (j > 0.05) { c.solid(-(w + j) / 2, 0, j, T, 0, H); c.solid((w + j) / 2, 0, j, T, 0, H); }
    c.solid(0, 0, w, T, h - rise * 0.35, H);
  });
}
/** Raised band that follows an arch. Front faces +z. */
export function archRing(c: City, surf: Surf, x: number, y: number, z: number, w: number, h: number, rise: number, band: number, d: number, col: Col) {
  const a = archPts(w, h, rise, 5), b = archPts(w + band * 2, h + band, rise + band * 0.6, 5).reverse();
  c.extrude(surf, [...a, ...b], null, x, y, z, d, col);
}
/** Flat arched pane. */
function pane(c: City, surf: Surf, x: number, y: number, z: number, w: number, h: number, rise: number, col: Col, yTint = 1) {
  const a = archPts(w, h, rise, 4), cx = (i: number) => a[i];
  const n = a.length;
  for (let i = 0; i < n / 2 - 1; i++) { const p = cx(i), q = cx(i + 1), r = cx(n - 2 - i), s = cx(n - 1 - i); c.quad(surf, [x + p[0], y + p[1], z], [x + s[0], y + s[1], z], [x + r[0], y + r[1], z], [x + q[0], y + q[1], z], [0, 0, 1, 1], col, yTint, yTint); }
}
/** Arched window on a wall facing +z. */
export function windowArch(c: City, x: number, y: number, z: number, w: number, h: number, trim: Col, r: Rng, style: 'lattice' | 'glow' | 'shutter') {
  archRing(c, 'sandstone', x, y, z, w, h, w * 0.55, 0.13, 0.11, trim);
  c.box('sandstone', x, y - 0.12, z + 0.09, w + 0.42, 0.12, 0.24, trim);
  pane(c, style === 'glow' ? 'glow' : 'plain', x, y, z + 0.012, w, h, w * 0.55, style === 'glow' ? 0x6b4a2c : C.void);
  if (style === 'shutter') {
    const col = r.pick([C.woodBlue, C.wood, 0x7c3a24, 0x5d7d4a]);
    for (const s of [-1, 1]) c.box('wood', x + s * (w * 0.5 + w * 0.24), y, z + 0.06, w * 0.46, h * 0.72, 0.05, shade(col, r.range(0.85, 1.1)));
  } else {
    const col = shade(C.wood, r.range(0.7, 1));
    for (let i = 1; i < 4; i++) c.box('wood', x - w / 2 + (w * i) / 4, y, z + 0.035, 0.035, h * (i === 2 ? 0.97 : 0.84), 0.03, col, { skip: 'nt' });
    for (let i = 1; i < 5; i++) c.box('wood', x, y + (h * 0.72 * i) / 4, z + 0.035, w, 0.035, 0.03, col, { skip: 'n' });
  }
}
export function door(c: City, x: number, y: number, z: number, w: number, h: number, trim: Col, col: Col) {
  archRing(c, 'sandstone', x, y, z, w, h, w * 0.5, 0.24, 0.16, trim);
  pane(c, 'wood', x, y, z + 0.03, w, h, w * 0.5, col, 0.85);
  c.box('wood', x, y, z + 0.05, 0.05, h * 0.9, 0.04, shade(col, 0.6));
  for (const k of [0.22, 0.52]) { c.box('metal', x, y + h * k, z + 0.05, w * 0.94, 0.07, 0.03, 0x3a332c); }
  for (const s of [-1, 1]) c.ball('gold', x + s * 0.14, y + h * 0.42, z + 0.1, 0.05, 0xc8a04c, 1, 5);
  c.box('stone', x, y, z + 0.22, w + 0.5, 0.12, 0.44, 0xbfa57c);
}
/** Projecting latticed bay on brackets. */
export function bay(c: City, x: number, y: number, z: number, w: number, h: number, col: Col) {
  const d = 0.75;
  c.box('wood', x, y, z + d / 2, w, 0.14, d + 0.1, shade(col, 0.8), { bottom: true });
  c.box('plain', x, y + 0.14, z + d / 2 - 0.02, w - 0.14, h, d - 0.08, 0x20150e, { skip: 'n' });
  c.box('wood', x, y + 0.14 + h, z + d / 2, w + 0.14, 0.12, d + 0.14, col, { bottom: true });
  c.lathe('wood', x, y + 0.26 + h, z + d / 2, [[w * 0.5, 0], [w * 0.42, 0.22], [w * 0.2, 0.42], [0, 0.55]], 8, shade(col, 0.9));
  const nx = Math.max(4, Math.round(w / 0.28));
  for (let i = 0; i <= nx; i++) c.box('wood', x - w / 2 + (w * i) / nx, y + 0.14, z + d, 0.05, h, 0.05, col, { skip: 'nt' });
  for (const s of [-1, 1]) for (let i = 1; i < 3; i++) c.box('wood', x + s * w / 2, y + 0.14, z + (d * i) / 3, 0.05, h, 0.05, col, { skip: 't' });
  for (const k of [0, 0.3, 0.42, 0.72, 0.98]) c.box('wood', x, y + 0.14 + h * k, z + d / 2, w + 0.03, 0.055, d + 0.05, shade(col, 1.1), { skip: 'n' });
  for (const s of [-1, 1]) c.rod('wood', [x + s * w * 0.38, y - 0.75, z], [x + s * w * 0.38, y, z + d * 0.85], 0.06, shade(col, 0.75), 4);
}
/** Striped awning on poles, hung off a wall facing +z. */
export function awning(c: City, x: number, y: number, z: number, w: number, d: number, a: Col, b: Col, poles = true) {
  const n = Math.max(4, Math.round(w / 0.5));
  c.cloth([x - w / 2, y - 0.55, z + d], [x + w / 2, y - 0.55, z + d], [x + w / 2, y, z], [x - w / 2, y, z], 0.1, a, b, n, 3);
  for (let i = 0; i < n; i++) {
    const u0 = x - w / 2 + (w * i) / n, u1 = u0 + w / n;
    c.quad('fabric', [u0, y - 0.83, z + d], [u1, y - 0.83, z + d], [u1, y - 0.55, z + d], [u0, y - 0.55, z + d], [0, 0, 0.5, 0.3], i % 2 ? b : a, 0.9, 1, [0.12, 0.12, 0, 0]);
  }
  if (poles) for (const s of [-1, 1]) c.rod('wood', [x + s * (w / 2 - 0.05), 0, z + d - 0.05], [x + s * (w / 2 - 0.05), y - 0.5, z + d - 0.05], 0.045, C.wood, 5);
}
/** Anything from the print sheet, upright, facing +z, bottom centre at x,y,z. */
export function print(c: City, id: string, x: number, y: number, z: number, w: number, h = w / PRINT[id].aspect, yaw = 0) {
  c.at(x, y, z, yaw, () => c.quad('print', [-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], PRINT[id].uv, 0xffffff));
}
export function signBoard(c: City, id: string, x: number, y: number, z: number, w: number, yaw = 0, both = false) {
  const h = w / PRINT[id].aspect;
  c.at(x, y, z, yaw, () => {
    c.box('wood', 0, -0.06, 0, w + 0.16, h + 0.12, 0.08, C.woodDark, { bottom: true });
    print(c, id, 0, 0, 0.046, w, h);
    if (both) print(c, id, 0, 0, -0.046, w, h, Math.PI);
  });
}
/** Carpet lying flat or draped. */
export function rug(c: City, id: string, x: number, y: number, z: number, w: number, yaw = 0) {
  const l = w / PRINT[id].aspect, u = PRINT[id].uv;
  c.at(x, y, z, yaw, () => c.quad('carpet', [-w / 2, 0.02, l / 2], [w / 2, 0.02, l / 2], [w / 2, 0.02, -l / 2], [-w / 2, 0.02, -l / 2], u, 0xffffff));
}
/** Cloth banner hanging from a pole, free end sways. Both sides printed. */
export function banner(c: City, id: string, x: number, y: number, z: number, w: number, yaw = 0, sway = 0.25, len = w / PRINT[id].aspect) {
  const [u0, v0, u1, v1] = PRINT[id].uv, n = 5;
  c.at(x, y, z, yaw, () => {
    c.rod('gold', [-w / 2 - 0.2, 0, 0], [w / 2 + 0.2, 0, 0], 0.05, C.gold, 6);
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, last = i === n - 1, V = (t: number) => v1 + (v0 - v1) * t;
      const sa = a * a * sway, sb = b * b * sway;
      if (!last) c.quad('print', [-w / 2, -len * b, 0], [w / 2, -len * b, 0], [w / 2, -len * a, 0], [-w / 2, -len * a, 0], [u0, V(b), u1, V(a)], 0xffffff, 1, 1, [sb, sb, sa, sa]);
      else {
        const um = (u0 + u1) / 2, m = (a + b) / 2;
        c.quad('print', [-w / 2, -len * b, 0], [0, -len * m, 0], [0, -len * a, 0], [-w / 2, -len * a, 0], [u0, V(b), um, V(a)], 0xffffff, 1, 1, [sb, sb, sa, sa]);
        c.quad('print', [0, -len * m, 0], [w / 2, -len * b, 0], [w / 2, -len * a, 0], [0, -len * a, 0], [um, V(b), u1, V(a)], 0xffffff, 1, 1, [sb, sb, sa, sa]);
      }
    }
  });
}

/* ───────── kebab architecture ───────── */
/** Carved column shaped like a loaded skewer: meat, onion, pepper, meat. */
export function skewerColumn(c: City, x: number, y: number, z: number, h: number, r: number, o: { surf?: Surf; col?: Col; cap?: Col; solid?: boolean; seg?: number; painted?: boolean } = {}) {
  const surf = o.surf ?? 'sandstone', col = o.col ?? C.stonePale, seg = o.seg ?? 10;
  const n = Math.max(3, Math.round((h * 0.78) / (r * 2.1))), k = (h * 0.78) / n, y0 = h * 0.12;
  const prof: [number, number][] = [[r * 1.35, 0], [r * 1.35, h * 0.035], [r * 1.1, h * 0.05], [r * 1.1, h * 0.09], [r * 0.55, y0]];
  for (let i = 0; i < n; i++) { const b = y0 + k * i, R = r * (i % 2 ? 0.86 : 1); prof.push([r * 0.55, b + k * 0.02], [R * 0.92, b + k * 0.16], [R, b + k * 0.5], [R * 0.92, b + k * 0.84], [r * 0.55, b + k * 0.98]); }
  prof.push([r * 0.6, h * 0.915], [r * 1.05, h * 0.95], [r * 1.4, h * 0.985], [r * 1.4, h], [0, h]);
  const food = [C.meat, C.onion, C.meat, C.pepper, C.meat, C.tomato];
  c.lathe(surf, x, y, z, prof, seg, col, { ao: 0.8, colAt: o.painted ? (_a, t) => { const i = Math.floor(((t * 1) * n * 1.15) - 0.6); return i < 0 || i >= n ? C.gold : food[i % 6]; } : undefined });
  if (o.solid !== false) c.solidCyl(x, z, r * 1.15, y, y + h);
}
/** The thing on top of every tower: real-size stupidity in glazed tile on a gold spike. */
export function kebabSpike(c: City, x: number, y: number, z: number, s: number, r: Rng, pieces = 5) {
  c.cyl('gold', x, y, z, 0.22 * s, 0.12 * s, 0.9 * s, 7, C.gold);
  let h = 0.7 * s;
  const kinds = ['meat', 'onion', 'pepper', 'meat', 'tomato', 'meat', 'onion'] as const;
  const off = Math.floor(r() * 4);
  for (let i = 0; i < pieces; i++) {
    const k = kinds[(i + off) % 7], R = s * (1.25 - i * 0.07);
    if (k === 'meat') { const H = s * 0.95; c.lathe('meat', x, y + h, z, [[0, 0], [R * 0.7, 0.03 * s], [R * 0.98, H * 0.25], [R, H * 0.6], [R * 0.8, H * 0.95], [0, H]], 9, 0xffffff, { lobes: 4, lobe: 0.09 }); h += H * 0.97; }
    else if (k === 'onion') { const H = s * 0.5; c.lathe('glaze', x, y + h, z, [[0, 0], [R * 0.9, 0.05 * s], [R * 1.02, H * 0.5], [R * 0.85, H], [0, H]], 12, C.onion, { colAt: (_a, t) => (t > 0.35 && t < 0.62 ? 0xa04a7e : 0xf0e2da) }); h += H * 0.97; }
    else { const H = s * (k === 'pepper' ? 0.55 : 0.8); c.lathe('glaze', x, y + h, z, [[0, 0], [R * 0.7, 0.02], [R * 0.92, H * 0.4], [R * 0.8, H * 0.85], [0, H]], 12, k === 'pepper' ? C.pepper : C.tomato, { lobes: k === 'pepper' ? 4 : 0, lobe: 0.08 }); h += H * 0.97; }
  }
  c.lathe('gold', x, y + h, z, [[0.1 * s, 0], [0.07 * s, 0.9 * s], [0.2 * s, 1.0 * s], [0.2 * s, 1.15 * s], [0, 2.1 * s]], 7, C.gold);
  return h + 2.1 * s;
}
/** Onion dome, which here is an onion. */
export function onionDome(c: City, x: number, y: number, z: number, r: number, style: 'red' | 'gold' | 'teal' | 'white', seg = 24) {
  const prof: [number, number][] = [[1.02, 0], [1.02, 0.06], [0.94, 0.08], [1.06, 0.28], [1.12, 0.5], [1.06, 0.74], [0.88, 0.98], [0.62, 1.2], [0.36, 1.4], [0.17, 1.6], [0.07, 1.82], [0, 2.0]].map(([a, b]) => [a * r, b * r]);
  const ribs = (a: number, k: number) => Math.cos(a * Math.PI * 2 * k) > 0.25;
  const pal = { red: [0xb5527c, 0xf3e2e0], gold: [0xffcf6b, 0xe0a542], teal: [0x1f8a8c, 0xe9e0c0], white: [0xf5ecd8, 0xdcc9a2] }[style];
  c.lathe(style === 'gold' ? 'gold' : 'glaze', x, y, z, prof, seg, pal[0], { colAt: (a, t) => (t < 0.09 ? C.gold : ribs(a, seg / 4) ? pal[0] : pal[1]), lobes: seg / 4, lobe: 0.02 });
  c.lathe('gold', x, y + r * 1.9, z, [[0.07 * r, 0], [0.05 * r, 0.3 * r], [0.12 * r, 0.38 * r], [0.05 * r, 0.48 * r], [0.03 * r, 0.7 * r], [0, 0.95 * r]], 7, C.gold);
}
export function dome(c: City, x: number, y: number, z: number, r: number, h: number, surf: Surf, col: Col, seg = 20) {
  const p: [number, number][] = [[r * 1.05, 0], [r * 1.05, r * 0.1], [r, r * 0.12]];
  for (let i = 1; i <= 7; i++) { const t = (i / 7) * Math.PI / 2; p.push([r * Math.cos(t), r * 0.12 + h * Math.sin(t)]); }
  c.lathe(surf, x, y, z, p, seg, col);
}
/** Row of merlons from a to b (world-flat, y base). */
export function merlons(c: City, x0: number, z0: number, x1: number, z1: number, y: number, t: number, h: number, step: number, col: Col, surf: Surf = 'sandstone') {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), yaw = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, w = (L / n) * 0.58;
    c.at(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, yaw, () => {
      c.box(surf, 0, 0, 0, w, h * 0.66, t, col);
      c.box(surf, 0, h * 0.66, 0, w, h * 0.34, t, col, { taper: Math.min(w, t) * 0.42 });
    });
  }
}

/* ───────── props ───────── */
export function defineProps(c: City) {
  const r = rng(99);
  c.proto('pot', 'plain', () => c.lathe('plain', 0, 0, 0, [[0.16, 0], [0.3, 0.16], [0.34, 0.36], [0.26, 0.56], [0.15, 0.66], [0.2, 0.74], [0.15, 0.74], [0.1, 0.6]], 9, 0xffffff, { ao: 0.7 }));
  c.proto('amphora', 'plain', () => { c.lathe('plain', 0, 0, 0, [[0.1, 0], [0.22, 0.2], [0.3, 0.55], [0.24, 0.85], [0.1, 1.02], [0.09, 1.16], [0.15, 1.24], [0.08, 1.22]], 9, 0xffffff, { ao: 0.7 }); for (const s of [-1, 1]) { c.rod('plain', [s * 0.1, 1.12, 0], [s * 0.3, 1.02, 0], 0.025, 0xffffff, 4); c.rod('plain', [s * 0.3, 1.02, 0], [s * 0.26, 0.78, 0], 0.025, 0xffffff, 4); } });
  c.proto('barrel', 'plain', () => { c.lathe('plain', 0, 0, 0, [[0.33, 0], [0.41, 0.3], [0.43, 0.5], [0.41, 0.7], [0.33, 1], [0.3, 1], [0.3, 0.95], [0, 0.95]], 12, 0x8f6138, { colAt: (a, t) => ((t > 0.1 && t < 0.17) || (t > 0.5 && t < 0.56) ? 0x3b3630 : t > 0.72 ? 0xf2e9d4 : Math.floor(a * 24) % 2 ? 0x9a6a3e : 0x82562f) }); });
  c.proto('crate', 'wood', () => { c.box('wood', 0, 0, 0, 0.9, 0.62, 0.66, 0xb98a58, { ao: 0.75 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box('wood', sx * 0.43, 0, sz * 0.31, 0.08, 0.66, 0.08, 0x8a6138); });
  c.proto('sack', 'plain', () => { c.lathe('plain', 0, 0, 0, [[0.3, 0], [0.38, 0.14], [0.36, 0.4], [0.33, 0.52], [0.4, 0.58], [0.36, 0.6], [0.3, 0.54]], 10, 0xcdb58a, { ao: 0.65, lobes: 5, lobe: 0.04 }); });
  c.proto('spice', 'plain', () => c.lathe('plain', 0, 0, 0, [[0.34, 0], [0.24, 0.12], [0.1, 0.3], [0.03, 0.4], [0, 0.41]], 12, 0xffffff), false);
  c.proto('basket', 'plain', () => c.lathe('plain', 0, 0, 0, [[0.28, 0], [0.36, 0.14], [0.42, 0.34], [0.44, 0.34], [0.4, 0.3], [0.34, 0.2], [0, 0.2]], 11, 0xb98d52, { colAt: (a, t) => ((Math.floor(a * 22) + Math.floor(t * 9)) % 2 ? 0xc79b60 : 0x94693a) }));
  c.proto('bread', 'plain', () => c.ball('plain', 0, 0.05, 0, 0.17, 0xffffff, 0.35, 8), false);
  c.proto('ball', 'plain', () => c.ball('plain', 0, 0, 0, 0.1, 0xffffff, 0.9, 6), false);
  c.proto('kebab', 'plain', () => {
    c.rod('plain', [0, 0, 0], [0, 1.5, 0], 0.016, 0xd8c9a0, 4);
    ['m', 'o', 'm', 'p', 'm', 't', 'm'].forEach((k, i) => c.lathe('plain', 0, 0.34 + i * 0.145, 0, [[0, 0], [k === 'm' ? 0.085 : 0.075, 0.03], [k === 'm' ? 0.09 : 0.08, 0.1], [0, 0.14]], 6, { m: C.meat, o: C.onion, p: C.pepper, t: C.tomato }[k]!, { lobes: k === 'm' ? 3 : 0, lobe: 0.14 }));
  });
  c.proto('stool', 'wood', () => { c.cyl('wood', 0, 0.38, 0, 0.24, 0.24, 0.07, 9, C.wood); for (let i = 0; i < 3; i++) { const a = i * 2.094; c.rod('wood', [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], [Math.sin(a) * 0.13, 0.4, Math.cos(a) * 0.13], 0.03, C.woodDark, 4); } });
  c.proto('cushion', 'fabric', () => c.lathe('fabric', 0, 0, 0, [[0.2, 0], [0.38, 0.06], [0.4, 0.13], [0.3, 0.2], [0, 0.22]], 8, 0xffffff, { lobes: 4, lobe: 0.13 }));
  c.proto('lampFrame', 'metal', () => {
    c.lathe('metal', 0, -0.62, 0, [[0.02, 0], [0.1, 0.05], [0.16, 0.12]], 6, 0xb08a48, { sharp: true }); c.lathe('metal', 0, -0.14, 0, [[0.2, 0], [0.1, 0.1], [0.03, 0.18], [0.02, 0.24]], 6, 0xb08a48, { sharp: true });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; c.rod('metal', [Math.sin(a) * 0.16, -0.5, Math.cos(a) * 0.16], [Math.sin(a) * 0.18, -0.13, Math.cos(a) * 0.18], 0.012, 0x8a6a34, 3); }
    c.rod('metal', [0, 0.06, 0], [0, 0.34, 0], 0.01, 0x3a332c, 3);
  }, false);
  c.proto('lampGlow', 'glow', () => c.lathe('glow', 0, -0.5, 0, [[0.14, 0], [0.17, 0.2], [0.16, 0.36]], 6, 0xffd9a0, { sharp: true }), false);
  c.proto('herbs', 'plain', () => { for (let i = 0; i < 7; i++) { const a = i * 0.9; c.rod('plain', [0, 0, 0], [Math.sin(a) * 0.1, -0.42 - r() * 0.14, Math.cos(a) * 0.1], 0.02, i % 2 ? 0x6e8a3a : 0x55702c, 3, 0.05); } }, false);
  c.proto('garlic', 'plain', () => { for (let i = 0; i < 9; i++) c.ball('plain', (i % 2 ? 0.05 : -0.05), -0.1 - i * 0.085, (i % 3) * 0.03, 0.065, 0xf3ead8, 0.9, 5); }, false);
  c.proto('coal', 'plain', () => { const g: [number, number][] = [[0, 0], [0.16, 0.02], [0.19, 0.12], [0.1, 0.22], [0, 0.24]]; c.lathe('plain', 0, 0, 0, g, 5, 0x1d1b1a, { sharp: true }); }, false);
  c.proto('bush', 'plain', () => { for (let i = 0; i < 14; i++) { const a = i * 2.4, k = Math.sqrt(i / 14) * 0.5; c.lathe('plain', Math.sin(a) * k, 0.1 + (1 - k) * 0.55 * ((i % 3) * 0.3 + 0.4), Math.cos(a) * k, [[0, 0], [0.26, 0.12], [0.2, 0.34], [0, 0.44]], 6, i % 3 ? 0x54742f : 0x6b8a3b, { sharp: true, ao: 0.6 }); } });
  c.proto('flag', 'fabric', () => c.quad('fabric', [0, -0.42, 0], [0.01, -0.42, 0], [0.17, 0, 0], [-0.17, 0, 0], [0, 0, 0.3, 0.4], 0xffffff, 1, 1, [0.12, 0.12, 0, 0]), false);
  c.proto('merlon', 'plaster', () => { c.box('plaster', 0, 0, 0, 0.62, 0.3, 0.3, 0xffffff); c.box('plaster', 0, 0.3, 0, 0.4, 0.18, 0.3, 0xffffff); c.box('plaster', 0, 0.48, 0, 0.18, 0.16, 0.3, 0xffffff); });
  c.proto('viga', 'wood', () => c.box('wood', 0, 0, 0.22, 0.15, 0.15, 0.44, 0x8b6039, { bottom: true, skip: 'n' }));
  c.proto('tableLow', 'wood', () => { c.cyl('wood', 0, 0.36, 0, 0.55, 0.55, 0.06, 14, 0xa06a3c); c.cyl('wood', 0, 0, 0, 0.3, 0.12, 0.36, 8, C.woodDark); });
  c.proto('teapot', 'gold', () => { c.lathe('gold', 0, 0, 0, [[0.06, 0], [0.11, 0.05], [0.1, 0.13], [0.05, 0.18], [0.02, 0.24], [0, 0.26]], 8, 0xffd98a); c.rod('gold', [0.09, 0.07, 0], [0.2, 0.17, 0], 0.014, 0xffd98a, 4); }, false);
  c.proto('hay', 'plain', () => { for (let i = 0; i < 46; i++) { const a = i * 2.4, k = Math.sqrt(i / 46) * 0.95, h = 1.15 * (1 - k * k * 0.7); c.rod('plain', [Math.sin(a) * k, h * 0.35, Math.cos(a) * k], [Math.sin(a + 0.5) * (k + 0.3), h * 0.55 + r() * 0.4, Math.cos(a + 0.5) * (k + 0.3)], 0.05, [0xd9b355, 0xc79c3e, 0xe6c874][i % 3], 3, 0.01); } c.lathe('plain', 0, 0, 0, [[1.2, 0], [1.12, 0.4], [0.8, 0.85], [0.3, 1.1], [0, 1.15]], 12, 0xcfa548, { ao: 0.5, lobes: 7, lobe: 0.05 }); });
}
export const SPICES = [0xd8a11a, 0xb5301a, 0xd9651c, 0x7a3a18, 0x8c8a2a, 0xe8c64a, 0x9c1f1a, 0x5d6b2a, 0xefe3c4, 0x2e2420];
export const CLAY = [0xc1703f, 0xa9542c, 0xd08a55, 0x8c4a2c, 0xe3c9a0, 0x2f6f78];

/** Hanging lantern: glows after dark; every few also lights the street. */
export function lantern(c: City, x: number, y: number, z: number, s = 1, lit = false) {
  c.put('lampFrame', x, y, z, { s }); c.put('lampGlow', x, y, z, { s });
  if (lit) { const p = c.world(x, y - 0.4, z); addLight(c.ctx, 'kebab', { x: p[0], y: p[1], z: p[2], color: 0xffa552, intensity: 26, dist: 15, flicker: 0.25 }); }
}
/** Lantern on an iron wall bracket, wall facing +z. */
export function wallLamp(c: City, x: number, y: number, z: number, lit = false) {
  c.rod('metal', [x, y, z], [x, y + 0.1, z + 0.55], 0.025, C.iron, 4); c.rod('metal', [x, y - 0.35, z], [x, y + 0.05, z + 0.4], 0.018, C.iron, 4);
  lantern(c, x, y - 0.22, z + 0.52, 0.9, lit);
}
export function potCluster(c: City, x: number, z: number, r: Rng, n = 3, y = 0) {
  for (let i = 0; i < n; i++) c.put(r.chance(0.3) ? 'amphora' : 'pot', x + r.range(-0.55, 0.55), y, z + r.range(-0.4, 0.4), { s: r.range(0.7, 1.25), yaw: r() * 6, col: shade(r.pick(CLAY), r.range(0.85, 1.1)) });
}
export function sauceBarrels(c: City, x: number, z: number, yaw: number, n = 7) {
  // a horseshoe you can duck into
  c.at(x, 0, z, yaw, () => {
    for (let i = 0; i < n; i++) { const a = Math.PI * (0.32 + (1.36 * i) / (n - 1)), X = Math.sin(a) * 1.25, Z = Math.cos(a) * 1.25; c.put('barrel', X, 0, Z, { s: 1.18, yaw: i }); c.solidCyl(X, Z, 0.42, 0, 1.15, true); }
    c.put('barrel', -0.3, 1.18, -1.2, { s: 1, yaw: 1 }); c.put('barrel', 0.62, 1.18, -1.05, { s: 1, yaw: 2 });
    c.cloth([-1.5, 1.95, 0.7], [1.5, 1.95, 0.7], [1.4, 2.35, -1.5], [-1.4, 2.35, -1.5], 0.2, C.orange, C.cream, 6, 4);
    for (const s of [-1, 1]) { c.rod('wood', [s * 1.5, 0, 0.7], [s * 1.5, 1.97, 0.7], 0.04, C.wood); c.rod('wood', [s * 1.4, 0, -1.5], [s * 1.4, 2.37, -1.5], 0.04, C.wood); }
  });
}
export function hayCart(c: City, x: number, z: number, yaw: number) {
  c.at(x, 0, z, yaw, () => {
    c.put('hay', 0, 0.02, 0, { s: 1.3, sx: 1.1 }); c.put('hay', 0.3, 0.5, -0.5, { s: 0.9, yaw: 2 });
    c.box('wood', 0, 0.55, -1.75, 2.3, 0.1, 1.3, C.wood, { bottom: true });
    for (const s of [-1, 1]) {
      c.box('wood', s * 1.12, 0.65, -1.75, 0.06, 0.5, 1.3, C.woodDark);
      c.at(s * 1.25, 0.55, -1.75, Math.PI / 2, () => wheel(c, 0.55));
      c.rod('wood', [s * 0.8, 0.6, -2.3], [s * 0.8, 0.35, -4], 0.045, C.woodDark, 5);
    }
    c.put('hay', 0, 0.62, -1.75, { s: 0.85 });
    c.solid(0, -1.75, 2.3, 1.2, 0, 1.3, 0, true);
  });
}
/** Cart wheel in the local XY plane, centred on the frame. */
export function wheel(c: City, r: number, col: Col = C.woodDark) {
  const n = 12;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; c.rod('wood', [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0], r * 0.09, col, 4); if (i % 2) c.rod('wood', [0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], r * 0.05, col, 4); }
  c.rod('wood', [0, 0, -r * 0.14], [0, 0, r * 0.14], r * 0.15, col, 6);
}
export function curtain(c: City, x: number, y: number, z: number, w: number, h: number, a: Col, b: Col, yaw = 0) {
  c.at(x, y, z, yaw, () => {
    c.rod('wood', [-w / 2, h, 0], [w / 2, h, 0], 0.04, C.woodDark, 5);
    const n = Math.round(w / 0.22);
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + (w * i) / n, v = u + w / n, d0 = (i % 2) * 0.16 - 0.08, d1 = -d0, col = mix(a, b, i % 2 ? 0 : 0.35);
      c.quad('fabric', [u, 0.06, d0 * 1.6], [v, 0.06, d1 * 1.6], [v, h, d1], [u, h, d0], [u, 0, v, h], col, 0.75, 1.05, [0.1, 0.1, 0, 0]);
    }
  });
}
/** Two skewers crossed on a shield-sized flatbread. */
export function crest(c: City, x: number, y: number, z: number, s: number) {
  c.at(x, y, z, 0, () => {
    const pts: [number, number][] = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; pts.push([Math.cos(a) * s, Math.sin(a) * s]); }
    c.extrude('gold', pts, null, 0, 0, 0, 0.14, 0xd9a441);
    c.extrude('mosaic', pts.map(([a, b]) => [a * 0.84, b * 0.84] as [number, number]), null, 0, 0, 0.14, 0.05, 0xffffff);
    for (const k of [-1, 1]) {
      c.rod('gold', [-k * s * 1.25, -s * 1.15, 0.35], [k * s * 1.25, s * 1.15, 0.35], s * 0.045, C.gold, 5);
      for (let i = -2; i <= 2; i++) { const t = i * 0.28 * s; c.ball(i % 2 ? 'glaze' : 'meat', k * t, t * 0.92, 0.36, s * 0.2, i % 2 ? (k > 0 ? C.tomato : C.pepper) : 0xffffff, 1, 8); }
    }
  });
}
/** Hangs one banner for the King and another for after he is gone. */
export function dualBanner(c: City, x: number, y: number, z: number, w: number, yaw = 0, kind: 'b_king' | 'b_kebab' = 'b_king', sway = 0.25, len?: number) {
  c.layer('king', () => banner(c, kind, x, y, z, w, yaw, sway, len));
  c.layer('free', () => banner(c, 'b_free', x, y, z, w, yaw, sway, len));
}
export function brazier(c: City, x: number, y: number, z: number, s = 1, lit = true) {
  c.at(x, y, z, 0, () => {
    for (let i = 0; i < 3; i++) { const a = i * 2.094; c.rod('metal', [Math.sin(a) * 0.42 * s, 0, Math.cos(a) * 0.42 * s], [Math.sin(a) * 0.3 * s, 1.1 * s, Math.cos(a) * 0.3 * s], 0.04 * s, C.iron, 4); }
    c.lathe('metal', 0, 0.85 * s, 0, [[0.05, 0], [0.34 * s, 0.1 * s], [0.5 * s, 0.34 * s], [0.52 * s, 0.38 * s], [0.44 * s, 0.34 * s], [0, 0.26 * s]], 10, 0x5a5048);
    for (let i = 0; i < 7; i++) c.lathe('ember', Math.sin(i * 2.4) * 0.24 * s, 1.1 * s, Math.cos(i * 2.4) * 0.24 * s, [[0.12 * s, 0], [0.1 * s, 0.1 * s], [0, 0.15 * s]], 5, i % 3 ? 0xffb060 : 0x40200f, { sharp: true });
    c.solidCyl(0, 0, 0.42 * s, 0, 1.2 * s, true);
    if (lit) { const p = c.world(0, 1.9 * s, 0); addLight(c.ctx, 'kebab', { x: p[0], y: p[1], z: p[2], color: 0xff8a38, intensity: 40, dist: 20, flicker: 0.8 }); }
  });
}
