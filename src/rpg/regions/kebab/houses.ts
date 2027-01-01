import { mix, rng, shade, type City, type Col, type Rng } from './b';
import { awning, bay, C, door, dome, lantern, potCluster, print, rug, wallLamp, windowArch } from './pieces';

/** Opening in a roof parapet: side of the house and the range along it (world x for n/s, world z for e/w). */
type Gap = ['n' | 's' | 'e' | 'w', number, number];
export interface House {
  /** World rectangle and roof height above the plateau. */
  x0: number; z0: number; x1: number; z1: number; h: number;
  gaps?: Gap[];
  /** Sides with shops on the ground floor. */
  shop?: string;
  /** Extra on the roof. */
  top?: 'dome' | 'wind' | 'pergola' | 'laundry' | 'none' | 'hangout';
  col?: Col;
  /** No openings on these sides. */
  blind?: string;
}
export const HOUSES: House[] = [
  // ── south row along the avenue and Tailors' Alley ──
  { x0: 7, z0: -444, x1: 33, z1: -432, h: 8.4, shop: 'e', top: 'pergola' },
  { x0: 7, z0: -432, x1: 33, z1: -420.5, h: 7, shop: 'e', top: 'none', gaps: [['w', -430, -427]] },
  { x0: -21, z0: -444, x1: -9, z1: -433, h: 5, top: 'none', gaps: [['s', -11.4, -8.9], ['w', -440, -438], ['e', -440, -437]] },
  { x0: -9, z0: -444, x1: 4, z1: -431.5, h: 7.4, top: 'laundry', gaps: [['w', -440, -437], ['s', 0, 3]] },
  { x0: -21, z0: -430, x1: -10, z1: -420.5, h: 6.2, top: 'dome' },
  { x0: -7, z0: -431.5, x1: 4, z1: -420.5, h: 7, top: 'hangout', gaps: [['n', 0, 3], ['e', -430, -427]] },
  { x0: -37, z0: -444, x1: -24, z1: -420.5, h: 5.6, top: 'laundry', gaps: [['e', -440, -438], ['w', -436, -433]] },
  { x0: -51, z0: -444, x1: -37, z1: -431, h: 6.6, top: 'none', gaps: [['e', -436, -433], ['n', -46.2, -43.8], ['w', -441, -436]] },
  { x0: -51, z0: -431, x1: -37, z1: -420.5, h: 8.8, top: 'wind' },
  { x0: -66, z0: -444, x1: -54, z1: -420.5, h: 6.2, top: 'hangout', gaps: [['e', -441, -436]] },
  { x0: -79.5, z0: -444, x1: -66, z1: -420.5, h: 8.2, top: 'dome' },
  // ── between Tailors' Alley and Spice Street ──
  { x0: -79.5, z0: -471, x1: -67, z1: -447, h: 7.2, shop: 'n', top: 'pergola' },
  { x0: -67, z0: -471, x1: -54, z1: -447, h: 8.9, shop: 'n', top: 'wind' },
  { x0: -51, z0: -471, x1: -38, z1: -447, h: 7, shop: 'n', top: 'laundry', gaps: [['s', -46.2, -43.8], ['e', -462, -459]] },
  { x0: -38, z0: -471, x1: -24, z1: -447, h: 6.2, shop: 'n', top: 'none', gaps: [['w', -462, -459], ['n', -34.2, -31.8]] },
  { x0: -21, z0: -471, x1: -8, z1: -447, h: 8.3, shop: 'n', top: 'dome' },
  { x0: -8, z0: -471, x1: 3.5, z1: -447, h: 7.1, shop: 'ne', top: 'hangout' },
  // ── north of Spice Street ──
  { x0: -79.5, z0: -494, x1: -62, z1: -478.5, h: 8.5, shop: 's', top: 'dome' },
  { x0: -79.5, z0: -509, x1: -62, z1: -494, h: 7, shop: 'e', top: 'laundry' },
  { x0: -79.5, z0: -524.5, x1: -62, z1: -509, h: 9.2, top: 'wind' },
  { x0: -60, z0: -524.5, x1: -40.5, z1: -512, h: 8.4, shop: 's', top: 'pergola', blind: 'n' },
  { x0: -39.5, z0: -494, x1: -28, z1: -478.5, h: 6.6, shop: 'sw', top: 'none', gaps: [['s', -34.2, -31.8], ['n', -36, -33]] },
  { x0: -39.5, z0: -509, x1: -28, z1: -494, h: 7.6, top: 'hangout', gaps: [['s', -36, -33], ['n', -33.2, -30.8]] },
  { x0: -28, z0: -509, x1: -16, z1: -478.5, h: 9.4, shop: 's', top: 'wind' },
  { x0: -13, z0: -493, x1: 12, z1: -478.5, h: 8.2, shop: 'se', top: 'pergola' },
  { x0: -13, z0: -509, x1: 0, z1: -493, h: 7, top: 'laundry' },
  { x0: 0, z0: -509, x1: 12, z1: -493, h: 9.1, shop: 'e', top: 'dome' },
  { x0: -37, z0: -524.5, x1: -25, z1: -512, h: 7.4, top: 'none', gaps: [['s', -33.2, -30.8], ['n', -33.2, -30.8]] },
  { x0: -25, z0: -524.5, x1: -11, z1: -512, h: 8.6, top: 'dome' },
  { x0: -11, z0: -524.5, x1: 12, z1: -512, h: 7.2, shop: 'e', top: 'laundry' },
  // ── north-west, towards the hideout ──
  { x0: -38, z0: -553, x1: -25, z1: -530.5, h: 6.8, top: 'hangout', gaps: [['s', -33.2, -30.8], ['w', -547, -544]] },
  { x0: -53, z0: -553, x1: -38, z1: -530.5, h: 6, top: 'laundry', gaps: [['e', -547, -544], ['w', -542.2, -539.8]] },
  { x0: -68, z0: -552, x1: -56, z1: -530.5, h: 5.6, top: 'none', gaps: [['e', -542.2, -539.8], ['n', -63, -60], ['w', -542, -539]] },
  { x0: -79.5, z0: -552, x1: -68, z1: -530.5, h: 7, top: 'wind', gaps: [['e', -542, -539]] },
  { x0: -68, z0: -576, x1: -56, z1: -552, h: 5, top: 'laundry', gaps: [['s', -63, -60], ['n', -63.2, -60.8]] },
  { x0: -79.5, z0: -576, x1: -68, z1: -552, h: 7.8, top: 'dome' },
  { x0: -79.5, z0: -626.5, x1: -69, z1: -607, h: 6.4, top: 'dome' },
  { x0: -69, z0: -626.5, x1: -57, z1: -607, h: 7.8, top: 'wind' },
  // ── east: bazaar blocks ──
  { x0: 48, z0: -441, x1: 70, z1: -431, h: 7.6, shop: 'ws', top: 'pergola', blind: 'n' },
  { x0: 48, z0: -431, x1: 70, z1: -420.5, h: 9, shop: 'w', top: 'dome' },
  { x0: 74, z0: -441, x1: 84, z1: -420.5, h: 8, top: 'laundry', blind: 'n' },
  { x0: 100, z0: -441, x1: 118, z1: -431, h: 8.4, top: 'wind', blind: 'n' },
  { x0: 96, z0: -431, x1: 118, z1: -420.5, h: 7, shop: 'w', top: 'laundry' },
  { x0: 66, z0: -471, x1: 84, z1: -451, h: 8.3, shop: 'nw', top: 'dome', blind: 's' },
  { x0: 100, z0: -471, x1: 118, z1: -451, h: 7.4, shop: 'n', top: 'pergola', blind: 's' },
  // ── between the plaza and the foundry ──
  { x0: 66, z0: -501, x1: 82, z1: -479, h: 8.6, shop: 'sw', top: 'hangout' },
  { x0: 85, z0: -501, x1: 100, z1: -479, h: 7.4, shop: 's', top: 'wind' },
  { x0: 68, z0: -524.5, x1: 82, z1: -504, h: 7.2, shop: 'w', top: 'laundry' },
  { x0: 85, z0: -524.5, x1: 100, z1: -504, h: 9, top: 'dome' },
  // ── east end: inn, foundry workers, soldiers, baths ──
  { x0: 121, z0: -471, x1: 140, z1: -459, h: 7.6, shop: 'n', top: 'laundry' },
  { x0: 143, z0: -471, x1: 158, z1: -459, h: 8.6, top: 'wind' },
  { x0: 128, z0: -455, x1: 151, z1: -448.5, h: 7.4, top: 'none', blind: 'n' },
  { x0: 101, z0: -604, x1: 148, z1: -595, h: 7.2, top: 'none', blind: 'n', col: 0xdcb888 },
  { x0: -52.5, z0: -602, x1: -25, z1: -558, h: 6.4, top: 'none', col: 0xf1dfc0 },
];
/** Planks between roofs: from (x0,z0,h0) to (x1,z1,h1). */
export const BRIDGES: { a: [number, number, number]; b: [number, number, number]; w?: number; stone?: boolean }[] = [
  { a: [-20.9, -439, 5], b: [-24.1, -439, 5.6] },
  { a: [-45, -443.9, 6.6], b: [-45, -447.1, 7] },
  { a: [-33, -470.8, 6.2], b: [-33, -478.7, 6.6], w: 2.2, stone: true },
  { a: [-32, -508.8, 7.6], b: [-32, -512.2, 7.4] },
  { a: [-32, -524.3, 7.4], b: [-32, -530.7, 6.8], w: 2.2, stone: true },
  { a: [-52.9, -541, 6], b: [-56.1, -541, 5.6] },
  { a: [-62, -575.9, 5], b: [-62, -579.2, 4.6] },
  { a: [3.8, -428.5, 7], b: [7.2, -428.5, 7] },
];
/** Little flights between neighbouring roofs: bottom end, top end. Their upper end meets the higher roof. */
const STEPS: { a: [number, number, number]; b: [number, number, number] }[] = [
  { a: [-14.5, -438.5, 5], b: [-9, -438.5, 7.4] },
  { a: [-35, -434.5, 5.6], b: [-37, -434.5, 6.6] },
  { a: [-36.2, -460.5, 6.2], b: [-38, -460.5, 7] },
  { a: [-34.5, -491.8, 6.6], b: [-34.5, -494, 7.6] },
  { a: [-40, -545.5, 6], b: [-38, -545.5, 6.8] },
  { a: [-65, -540.5, 5.6], b: [-68, -540.5, 7] },
  { a: [-61.5, -553.4, 5], b: [-61.5, -552, 5.6] },
];

const TINTS: Col[] = [0xe9c697, 0xdfb27e, 0xf1d9b0, 0xd89f6c, 0xeed2b8, 0xe3bd8a, 0xf4e5c8, 0xd3926a, 0xe6cfa0];
const TRIMS: Col[] = [0xf6e8cb, 0xe9d3a8, 0xfaf1dc, 0xc9905a];
const CLOTHS: [Col, Col][] = [[0xe0701c, 0xf4e6c6], [0xb3261e, 0xf4e6c6], [0x1f7f80, 0xf4e6c6], [0xd9a02c, 0x8c2f1c], [0x6e2f5e, 0xefd9a8], [0x285c86, 0xf0e2c0]];
const POSTERS = ['p_king', 'p_hungry', 'p_seen', 'p_tofu', 'p_face', 'p_lift', 'p_king', 'p_lost'];

const inside = (x: number, z: number) => HOUSES.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);

/** One face, in a frame where the wall is the local XY plane facing +z and x runs 0..L centred. */
function facade(c: City, L: number, h: number, r: Rng, trim: Col, shop: boolean, free: (x: number) => boolean) {
  const n = Math.max(1, Math.round(L / 2.9)), w = L / n;
  const low = 3.3, upper = h - low;
  const doorAt = Math.floor(r() * n);
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + w * (i + 0.5);
    if (!free(x)) continue;
    if (shop && i !== doorAt) {
      // open shopfront: a dark arch with goods in front and an awning over it
      if (r.chance(0.72)) {
        const pal = r.pick(CLOTHS);
        windowShop(c, x, w * 0.74, r, trim);
        awning(c, x, 3.15, 0.05, w * 0.94, r.range(1.3, 1.8), pal[0], pal[1], r.chance(0.5));
      } else { windowArch(c, x, 1, 0, 0.95, 1.5, trim, r, 'shutter'); if (r.chance(0.5)) potCluster(c, x, 0.5, r, 2); }
    } else if (i === doorAt) {
      door(c, x, 0, 0, 1.25, 2.5, trim, r.pick([0x8a5c38, 0x3c7077, 0x9a4a2a, 0x6d7a3e, 0x2f5573]));
      if (r.chance(0.6)) wallLamp(c, x + 1.15, 2.7, 0, r.chance(0.55));
      if (r.chance(0.55)) potCluster(c, x - 1.25, 0.45, r, 2);
    } else if (r.chance(0.55)) windowArch(c, x, 1.15, 0, 0.7, 1.25, trim, r, r.pick(['lattice', 'glow', 'shutter'] as const));
    else if (r.chance(0.5)) { const id = r.pick(POSTERS); c.layer('king', () => print(c, id, x + r.range(-0.3, 0.3), 1.05, 0.03, 0.85)); if (r.chance(0.4)) c.layer('king', () => print(c, id, x + 0.95, 1.1, 0.032, 0.8)); }
    else if (r.chance(0.6)) { c.put('crate', x, 0, 0.42, { yaw: r.range(-0.2, 0.2), s: r.range(0.8, 1.1) }); c.put('sack', x + 0.85, 0, 0.45, { s: r.range(0.8, 1.05) }); }
    // upper floor
    if (upper > 2.1) {
      const y = low + 0.45, k = r();
      if (k < 0.2 && upper > 2.9) bay(c, x, y, 0, Math.min(1.7, w * 0.62), 1.7, shade(r.pick([C.wood, 0x7a4a2c, 0x4b7f84]), r.range(0.85, 1.05)));
      else if (k < 0.86) windowArch(c, x, y + 0.15, 0, 0.9, Math.min(1.75, upper - 0.95), trim, r, r.chance(0.55) ? 'glow' : r.chance(0.5) ? 'lattice' : 'shutter');
      if (upper > 4.6) windowArch(c, x, y + 2.9, 0, 0.55, 0.9, trim, r, 'glow');
    }
  }
}
function windowShop(c: City, x: number, w: number, r: Rng, trim: Col) {
  c.box('plain', x, 0, 0.02, w, 2.65, 0.04, 0x2a1a10, { skip: 'n' });
  c.box('sandstone', x, 2.65, 0.1, w + 0.3, 0.22, 0.24, trim, { bottom: true });
  for (const s of [-1, 1]) c.box('sandstone', x + s * (w / 2 + 0.08), 0, 0.1, 0.18, 2.65, 0.24, trim);
  for (let i = 0; i < 2; i++) c.box('wood', x, 1.35 + i * 0.6, 0.12, w - 0.1, 0.05, 0.16, C.wood, { bottom: true });
  for (let i = 0; i < 9; i++) c.put('pot', x + r.range(-0.45, 0.45) * w, 1.4 + (i % 2) * 0.6, 0.14, { s: 0.36, yaw: i, col: r.pick([0xc1703f, 0x2f6f78, 0xe3c9a0, 0xb5301a, 0xd8a11a]) });
  const k = r();
  c.box('wood', x, 0, 0.62, w * 0.96, 0.72, 0.7, shade(C.wood, r.range(0.8, 1.1)), { ao: 0.65, solid: true });
  for (let i = 0; i < 4; i++) {
    const X = x - w * 0.36 + (i * w * 0.72) / 3;
    if (k < 0.35) { c.put('basket', X, 0.72, 0.62, { s: 0.68 }); c.put('spice', X, 0.84, 0.62, { s: 0.85, col: r.pick([0xd8a11a, 0xb5301a, 0xd9651c, 0x8c8a2a, 0xefe3c4]) }); }
    else if (k < 0.6) for (let j = 0; j < 4; j++) c.put('bread', X + r.range(-0.1, 0.1), 0.74 + j * 0.075, 0.62 + r.range(-0.15, 0.15), { yaw: j, col: r.pick([0xd9a05a, 0xc98a45, 0xe2b272]) });
    else if (k < 0.8) { c.put('basket', X, 0.72, 0.62, { s: 0.68 }); const col = r.pick([0xc8371f, 0x4f8a35, 0xe08a1c, 0x6a2c58, 0xd9c23a]); for (let j = 0; j < 7; j++) c.put('ball', X + Math.sin(j * 2.4) * 0.14, 0.95 + (j % 3) * 0.05, 0.62 + Math.cos(j * 2.4) * 0.14, { col }); }
    else c.put('pot', X, 0.72, 0.62, { s: 0.75, col: r.pick([0xc1703f, 0x2f6f78, 0xe3c9a0, 0x285c86]) });
  }
  if (r.chance(0.5)) for (let i = 0; i < 3; i++) c.put(i % 2 ? 'garlic' : 'herbs', x - w * 0.3 + i * w * 0.3, 2.62, 0.3, { yaw: i });
}

export function house(c: City, q: House, seed: number) {
  const r = rng(seed * 97 + 13), { x0, z0, x1, z1, h } = q;
  const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const col = shade(q.col ?? r.pick(TINTS), r.range(0.95, 1.05)), trim = r.pick(TRIMS), stone = r.chance(0.3);
  const surf = stone ? 'sandstone' : 'plaster';
  c.solid(cx, cz, W, D, -1, h);
  const sides = [
    { k: 's', L: W, x: cx, z: z1, yaw: 0, horiz: true }, { k: 'n', L: W, x: cx, z: z0, yaw: Math.PI, horiz: true },
    { k: 'e', L: D, x: x1, z: cz, yaw: Math.PI / 2, horiz: false }, { k: 'w', L: D, x: x0, z: cz, yaw: -Math.PI / 2, horiz: false },
  ];
  for (const s of sides) {
    const nx = Math.round(Math.sin(s.yaw)), nz = Math.round(Math.cos(s.yaw));
    c.at(s.x, 0, s.z, s.yaw, () => {
      // wall in bands: damp foot, sunny middle, sooty top
      const foot = shade(mix(col, 0x9a6a42, 0.35), 0.86);
      c.quad(surf, [-s.L / 2, -0.5, 0], [s.L / 2, -0.5, 0], [s.L / 2, 1.1, 0], [-s.L / 2, 1.1, 0], [0, -0.5, s.L, 1.1], foot, 0.72, 1);
      c.quad(surf, [-s.L / 2, 1.1, 0], [s.L / 2, 1.1, 0], [s.L / 2, h, 0], [-s.L / 2, h, 0], [0, 1.1, s.L, h], col, 0.94, 1);
      c.box('sandstone', 0, 0, 0.05, s.L + 0.1, 0.42, 0.1, shade(trim, 0.8), { ao: 0.7, skip: 'n' });
    });
    const free = (lx: number) => { const wx = s.x + lx * Math.cos(s.yaw) + nx * 1.2, wz = s.z - lx * Math.sin(s.yaw) + nz * 1.2; return !inside(wx, wz); };
    const open = [-0.4, 0, 0.4].filter((k) => free(k * s.L)).length;
    if (open) c.at(s.x, 0, s.z, s.yaw, () => {
      c.box(surf, 0, 3.3, 0.06, s.L, 0.16, 0.12, trim, { bottom: true, skip: 'n' });
      if (!q.blind?.includes(s.k)) facade(c, s.L, h, r, trim, !!q.shop?.includes(s.k), free);
      for (let i = 0, n = Math.round(s.L / 0.95); i < n; i++) { const x = -s.L / 2 + (s.L * (i + 0.5)) / n; if (free(x)) c.put('viga', x, h - 0.42, 0); }
    });
    // parapet with openings, coping, stepped teeth
    const hp = 0.82, along: [number, number][] = [];
    const lo = s.horiz ? x0 : z0, hi = s.horiz ? x1 : z1;
    let a = lo;
    for (const g of (q.gaps ?? []).filter((k) => k[0] === s.k).sort((u, v) => u[1] - v[1])) { along.push([a, g[1]]); a = g[2]; }
    along.push([a, hi]);
    const teeth = !stone && seed % 3 !== 0;
    for (const [u, v] of along) {
      const l = v - u, m = (u + v) / 2;
      if (l < 0.1) continue;
      const px = s.horiz ? m : s.x - nx * 0.15, pz = s.horiz ? s.z - nz * 0.15 : m, sx = s.horiz ? l : 0.3, sz = s.horiz ? 0.3 : l;
      c.box(surf, px, h, pz, sx, hp, sz, shade(col, 1.02), { solid: true });
      c.box('sandstone', px, h + hp, pz, sx + 0.1, 0.1, sz + 0.1, trim, { bottom: true });
      if (teeth && open) for (let i = 0, n = Math.floor(l / 1.5); i < n; i++) { const t = u + (l * (i + 0.5)) / n; c.put('merlon', s.horiz ? t : px, h + hp + 0.1, s.horiz ? pz : t, { yaw: s.yaw, col: shade(col, 1.04) }); }
    }
  }
  // roof deck, darker at the edges where the dust collects
  const nx = Math.ceil(W / 3), nz = Math.ceil(D / 3);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1;
    const X0 = x0 + (W * i) / nx, X1 = x0 + (W * (i + 1)) / nx, Z0 = z0 + (D * j) / nz, Z1 = z0 + (D * (j + 1)) / nz;
    c.quad('plaster', [X0, h, Z1], [X1, h, Z1], [X1, h, Z0], [X0, h, Z0], [X0, Z0, X1, Z1], shade(0xd2ae80, (edge ? 0.84 : 0.97) * r.range(0.95, 1.04)));
  }
  roofTop(c, q, r, col, trim);
}

function roofTop(c: City, q: House, r: Rng, col: Col, trim: Col) {
  const { x0, x1, z0, z1, h } = q, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const far = (x: number, z: number) => ![...BRIDGES.flatMap((b) => [b.a, b.b]), ...STEPS.flatMap((b) => [b.a, b.b])].some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6);
  if (q.top === 'dome') {
    const R = Math.min(W, D) * 0.3;
    c.cyl('plaster', cx, h, cz, R * 1.12, R * 1.12, 1.1, 18, shade(col, 1.03), { ao: 0.8 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; c.at(cx + Math.sin(a) * R * 1.11, h + 0.25, cz + Math.cos(a) * R * 1.11, a, () => c.box('glow', 0, 0, 0, 0.34, 0.6, 0.06, 0x54351c)); }
    dome(c, cx, h + 1.1, cz, R, R * 0.85, r.chance(0.45) ? 'glaze' : 'plaster', r.pick([0x2b8a8a, 0xf1e4c8, 0xd98a3c, 0xf0dfba]), 20);
    c.lathe('gold', cx, h + 1.1 + R * 0.95, cz, [[0.1, 0], [0.16, 0.25], [0.05, 0.4], [0.1, 0.6], [0, 1.1]], 6, C.gold);
    c.solidCyl(cx, cz, R * 1.1, h, h + 1.1 + R * 0.6);
  } else if (q.top === 'wind') {
    // wind tower: slots all round, poles through the top
    const wx = x0 + W * 0.28, wz = z0 + D * 0.3, s = 2.6, H = 5.2;
    c.box('plaster', wx, h, wz, s, H, s, shade(col, 1.02), { ao: 0.82, solid: true, taper: 0.1 });
    for (let k = 0; k < 4; k++) c.at(wx, h, wz, (k * Math.PI) / 2, () => { for (let i = -1; i <= 1; i++) c.box('plain', i * 0.68, H - 2.2, s / 2 - 0.1, 0.42, 1.7, 0.1, 0x2b1c12); c.box('sandstone', 0, H - 2.45, s / 2, s, 0.16, 0.18, trim, { bottom: true }); });
    c.box('sandstone', wx, h + H, wz, s + 0.35, 0.22, s + 0.35, trim, { bottom: true });
    for (const t of [-0.6, 0.6]) { c.rod('wood', [wx - 2, h + H - 0.5, wz + t], [wx + 2, h + H - 0.5, wz + t], 0.06, C.woodDark, 5); c.rod('wood', [wx + t, h + H - 2.9, wz - 2], [wx + t, h + H - 2.9, wz + 2], 0.06, C.woodDark, 5); }
  } else if (q.top === 'pergola') {
    const pw = Math.min(6, W * 0.5), pd = Math.min(4.5, D * 0.42), px = cx + W * 0.12, pz = cz - D * 0.1, pal = r.pick(CLOTHS);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { c.rod('wood', [px + (sx * pw) / 2, h, pz + (sz * pd) / 2], [px + (sx * pw) / 2, h + 2.5, pz + (sz * pd) / 2], 0.07, C.wood); c.solidCyl(px + (sx * pw) / 2, pz + (sz * pd) / 2, 0.12, h, h + 2.5, true); }
    c.cloth([px - pw / 2, h + 2.5, pz + pd / 2], [px + pw / 2, h + 2.5, pz + pd / 2], [px + pw / 2, h + 2.5, pz - pd / 2], [px - pw / 2, h + 2.5, pz - pd / 2], 0.35, pal[0], pal[1], 8, 6);
    hangout(c, px, h, pz, r);
  } else if (q.top === 'laundry') {
    const z = cz + D * 0.12, a = x0 + 1.4, b = x1 - 1.4;
    if (far(a, z) && far(b, z)) laundry(c, a, h, z, b, z, r);
    potCluster(c, x1 - 1.4, z0 + 1.4, r, 3, h);
  } else if (q.top === 'hangout') hangout(c, cx + W * 0.1, h, cz + (far(cx, cz) ? 0 : D * 0.2), r);
  for (let i = 0; i < 3; i++) { const x = r.range(x0 + 1, x1 - 1), z = r.chance(0.5) ? z0 + 0.9 : z1 - 0.9; if (far(x, z) && q.top !== 'dome') r.chance(0.5) ? potCluster(c, x, z, r, 2, h) : c.put('crate', x, h, z, { yaw: r() * 0.5, s: 0.9 }); }
}
function hangout(c: City, x: number, y: number, z: number, r: Rng) {
  rug(c, r.pick(['c_red', 'c_blue', 'c_ochre']), x, y, z, 1.9, r.range(-0.1, 0.1));
  c.put('tableLow', x, y, z, { s: 0.8 }); c.put('teapot', x, y + 0.34, z);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; c.put('cushion', x + Math.sin(a) * 1.15, y, z + Math.cos(a) * 1.15, { yaw: a, col: r.pick([0xb3261e, 0x1f7f80, 0xd9a02c, 0x6e2f5e, 0xe0701c]) }); }
}
/** Washing between two points at height y + 2. */
export function laundry(c: City, xa: number, y: number, za: number, xb: number, zb: number, r: Rng, poles = true) {
  const L = Math.hypot(xb - xa, zb - za), yaw = Math.atan2(-(zb - za), xb - xa), n = Math.floor(L / 0.95);
  if (poles) for (const [px, pz] of [[xa, za], [xb, zb]]) { c.rod('wood', [px, y, pz], [px, y + 2.1, pz], 0.05, C.wood); }
  c.at(xa, y + 2.05, za, yaw, () => {
    const sag = (t: number) => -0.35 * 4 * t * (1 - t);
    for (let i = 0; i < 6; i++) c.rod('plain', [(L * i) / 6, sag(i / 6), 0], [(L * (i + 1)) / 6, sag((i + 1) / 6), 0], 0.012, 0xd8c8a0, 3);
    for (let i = 0; i < n; i++) {
      if (r.chance(0.22)) continue;
      const t0 = (i + 0.12) / n, t1 = (i + r.range(0.7, 0.92)) / n, len = r.range(0.6, 1.25), col = r.pick([0xf1e8d4, 0xe7d4b0, 0xc8603a, 0x3c7f8c, 0xd9a02c, 0x8c3a4c, 0xe9e4da, 0x5a7a9a]);
      c.quad('fabric', [L * t0, sag(t0) - len, 0], [L * t1, sag(t1) - len, 0], [L * t1, sag(t1), 0], [L * t0, sag(t0), 0], [0, 0, L * (t1 - t0), len], col, 0.92, 1, [0.28, 0.28, 0, 0]);
    }
  });
}

export function buildHouses(c: City) {
  HOUSES.forEach((h, i) => house(c, h, i + 1));
  const r = rng(404);
  for (const b of BRIDGES) {
    const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1], L = Math.hypot(dx, dz), up = b.b[2] >= b.a[2];
    const lo = up ? b.a : b.b, hi = up ? b.b : b.a;
    const yaw = Math.atan2(hi[0] - lo[0], hi[1] - lo[1]), w = b.w ?? 1.5, mx = (b.a[0] + b.b[0]) / 2, mz = (b.a[1] + b.b[1]) / 2;
    const LL = L + 0.5;
    if (hi[2] - lo[2] > 0.02) c.solidRamp(mx, mz, w, LL, lo[2], hi[2], yaw); else c.solid(mx, mz, w, LL, lo[2] - 0.15, lo[2], yaw);
    c.at(mx, 0, mz, yaw, () => {
      const y = (z: number) => lo[2] + ((hi[2] - lo[2]) * (z + LL / 2)) / LL;
      const n = Math.round(LL / 0.3);
      for (let i = 0; i < n; i++) { const z = -LL / 2 + (LL * (i + 0.5)) / n; c.box('wood', r.range(-0.05, 0.05), y(z) - 0.07, z, w + r.range(-0.1, 0.12), 0.08, LL / n - 0.03, shade(C.wood, r.range(0.8, 1.2)), { bottom: true }); }
      for (const s of [-1, 1]) {
        c.rod('wood', [s * w * 0.42, y(-LL / 2) - 0.15, -LL / 2], [s * w * 0.42, y(LL / 2) - 0.15, LL / 2], 0.08, C.woodDark, 5);
        if (b.stone) {
          c.solid(s * (w / 2 - 0.06), 0, 0.12, LL - 1, lo[2], hi[2] + 0.9);
          for (let i = 0; i <= 5; i++) { const z = -LL / 2 + 0.5 + ((LL - 1) * i) / 5; c.rod('wood', [s * (w / 2 - 0.05), y(z), z], [s * (w / 2 - 0.05), y(z) + 0.95, z], 0.05, C.wood, 5); }
          c.rod('wood', [s * (w / 2 - 0.05), y(-LL / 2 + 0.4) + 0.95, -LL / 2 + 0.4], [s * (w / 2 - 0.05), y(LL / 2 - 0.4) + 0.95, LL / 2 - 0.4], 0.05, C.wood, 5);
          for (let i = 0; i < 4; i++) lantern(c, s * (w / 2), y(0) - 0.35, -LL / 2 + 1.4 + (i * (LL - 2.8)) / 3, 0.7, s > 0 && i === 1);
        }
      }
    });
  }
  for (const s of STEPS) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L = Math.hypot(dx, dz);
    c.stairs('plaster', (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, 1.8, L, s.a[2], s.b[2], Math.atan2(dx, dz), 0xd9b88a);
  }
  // stairs from Tailors' Alley yard up to the first roof
  c.stairs('sandstone', -15.75, -431.6, 2.2, 8.7, 0, 5, Math.PI / 2, C.stone);
  c.box('sandstone', -10.2, 0, -431.6, 2.4, 5, 2.2, C.stone, { ao: 0.75, solid: true });
  c.box('sandstone', -9.1, 5, -431.6, 0.25, 0.85, 2.2, C.trim, { solid: true });
  c.box('sandstone', -10.2, 5, -430.6, 2.4, 0.85, 0.25, C.trim, { solid: true });
}
