import { addLight } from '../kit/anim';
import { mix, rng, shade, type City, type Col } from './b';
import { HOUSES } from './houses';
import { C, dualBanner, hayCart, lantern, potCluster, rug, sauceBarrels, signBoard } from './pieces';
import { PRINT } from './print';

/** Streets that get cut stone instead of packed earth: [x0,z0,x1,z1]. */
const PAVED: [number, number, number, number][] = [
  [33, -460, 47, -408], [34, -540, 46, -480], [-62, -479, 20, -471], [60, -479, 106, -471], [14, -524, 66, -497], [-60, -509, -40, -479], [87.5, -452, 96.5, -415], [87.5, -471, 96.5, -450], [60, -450, 120, -441.5],
];
/** Big footprints: they darken the ground around them and need no paving inside. */
const rects: [number, number, number, number][] = HOUSES.map((h) => [h.x0, h.z0, h.x1, h.z1]);

function ground(c: City) {
  const S = 2.5, r = rng(3), n0 = -87.5, m0 = -627.5;
  const noise = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) + 0.25 * Math.sin(z * 0.27 + Math.sin(x * 0.13) * 2.3);
  const cache = new Map<string, number>();
  const light = (x: number, z: number) => {
    const key = x + ',' + z;
    let v = cache.get(key);
    if (v !== undefined) return v;
    let d = Math.min(x + 87.5, 167.5 - x, z + 627.5, -412.5 - z);
    for (const q of rects) {
      if (x < q[0] - 3 || x > q[2] + 3 || z < q[1] - 3 || z > q[3] + 3) continue;
      d = Math.min(d, Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - z, 0, z - q[3])));
    }
    v = (0.66 + 0.34 * Math.min(1, Math.max(0, d) / 2.6)) * (0.9 + 0.16 * noise(x, z));
    cache.set(key, v);
    return v;
  };
  for (let i = 0; i < 102; i++) for (let j = 0; j < 86; j++) {
    const x = n0 + i * S, z = m0 + j * S, mx = x + S / 2, mz = z + S / 2;
    if (rects.some((q) => x >= q[0] && x + S <= q[2] && z >= q[1] && z + S <= q[3])) continue;
    const paved = PAVED.some((q) => mx > q[0] && mx < q[2] && mz > q[1] && mz < q[3]);
    const col = paved ? shade(0xe2cba2, r.range(0.96, 1.03)) : mix(0xcfa873, 0xb98d5c, noise(mx * 0.6, mz * 0.6));
    c.flat(paved ? 'slab' : 'ground', x, z, x + S, z + S, 0.02, col, [light(x, z + S), light(x + S, z + S), light(x + S, z), light(x, z)]);
  }
  // gate passage and apron outside
  for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { const x = 30 + i * 5, z = -412.5 + j * 4; if (j > 1 || (i === 1 || i === 2)) c.flat('slab', x, z, x + 5, z + 4, 0.025, shade(0xd9bf92, r.range(0.94, 1.03)), [1, 1, 1, 1].map(() => (j < 2 ? 0.7 : 0.95))); }
}

/** Ring of stone at a radius, level. */
export function ring(c: City, x: number, y: number, z: number, r0: number, r1: number, col: Col, surf: 'slab' | 'inlay' | 'ground' | 'sandstone' = 'slab', seg = 48) {
  c.lathe(surf, x, y, z, [[r1, 0], [r0, 0]], seg, col, { uv: 1 });
}
/** Round picture from the print sheet, lying on the ground. */
export function medallion(c: City, x: number, y: number, z: number, r: number) {
  const [u0, v0, u1, v1] = PRINT.m_medal.uv, n = 32, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, ku = (u1 - u0) / 2, kv = (v1 - v0) / 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319;
    const P = (t: number) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r];
    c.tri('carpet', P(a), P(b), [x, y, z], [um + Math.sin(a) * ku, vm - Math.cos(a) * kv, um + Math.sin(b) * ku, vm - Math.cos(b) * kv, um, vm], 0xffffff);
  }
}

/** His Majesty in bronze. The sculptor was told to make him taller and did not dare. */
export function statue(c: City, x: number, z: number, yaw: number, s: number, plinth = 1.9) {
  c.at(x, 0, z, yaw, () => {
    c.box('sandstone', 0, 0, 0, 2.5 * s, 0.35, 2.5 * s, C.trim, { ao: 0.75 });
    c.box('sandstone', 0, 0.35, 0, 1.9 * s, plinth - 0.6, 1.9 * s, C.stone, { taper: 0.1 });
    c.box('sandstone', 0, plinth - 0.25, 0, 2.1 * s, 0.25, 2.1 * s, C.trim, { bottom: true });
    c.solid(0, 0, 2.3 * s, 2.3 * s, 0, plinth);
    c.solidCyl(0, 0, 0.7 * s, plinth, plinth + 2.4 * s);
    const B = 0xd8a35a, D = 0xa8763c, y = plinth;
    for (const k of [-1, 1]) {
      c.lathe('gold', k * 0.25 * s, y, 0.02, [[0.17 * s, 0], [0.19 * s, 0.1 * s], [0.17 * s, 0.25 * s], [0.25 * s, 0.75 * s]], 9, D);
      c.ball('gold', k * 0.25 * s, y + 0.09 * s, 0.14 * s, 0.2 * s, D, 0.5, 8);
      c.ball('gold', k * 0.47 * s, y + 1.5 * s, 0, 0.17 * s, B, 1.1, 8);
      c.ball('gold', k * 0.5 * s, y + 2.06 * s, 0, 0.09 * s, B, 1.2, 6);
      c.ball('plain', k * 0.15 * s, y + 2.06 * s, 0.405 * s, 0.035 * s, 0x3a2a18, 1.2, 5);
      c.box('gold', k * 0.16 * s, y + 2.15 * s, 0.4 * s, 0.17 * s, 0.035 * s, 0.05 * s, D, { bottom: true });
    }
    c.rod('gold', [-0.5 * s, y + 1.5 * s, 0], [-0.72 * s, y + 1.05 * s, 0.28 * s], 0.11 * s, B, 7);
    c.rod('gold', [0.5 * s, y + 1.5 * s, 0], [0.78 * s, y + 1.72 * s, 0.2 * s], 0.11 * s, B, 7);
    c.lathe('gold', 0, y + 0.55 * s, 0, [[0.4 * s, 0], [0.56 * s, 0.12 * s], [0.6 * s, 0.45 * s], [0.52 * s, 0.85 * s], [0.34 * s, 1.1 * s], [0.18 * s, 1.18 * s], [0.18 * s, 1.24 * s]], 16, B);
    c.ball('gold', 0, y + 2.05 * s, 0, 0.47 * s, B, 0.95, 16);
    c.lathe('gold', 0, y + 2.18 * s, -0.03 * s, [[0.49 * s, 0], [0.47 * s, 0.14 * s], [0.34 * s, 0.34 * s], [0, 0.42 * s]], 14, D, { lobes: 7, lobe: 0.04 });
    for (const k of [-1, 1]) c.box('gold', k * 0.11 * s, y + 1.68 * s, 0.33 * s, 0.17 * s, 0.14 * s, 0.07 * s, D, { bottom: true, yaw: k * 0.3 });
    c.rod('gold', [-0.1 * s, y + 1.9 * s, 0.44 * s], [0.14 * s, y + 1.93 * s, 0.43 * s], 0.02 * s, D, 4);
    // crown
    c.lathe('gold', 0, y + 2.46 * s, 0, [[0.34 * s, 0], [0.37 * s, 0.14 * s], [0.34 * s, 0.14 * s]], 14, C.gold);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; c.rod('gold', [Math.sin(a) * 0.35 * s, y + 2.56 * s, Math.cos(a) * 0.35 * s], [Math.sin(a) * 0.42 * s, y + 2.86 * s, Math.cos(a) * 0.42 * s], 0.06 * s, C.gold, 5, 0.01); c.ball('glaze', Math.sin(a) * 0.42 * s, y + 2.88 * s, Math.cos(a) * 0.42 * s, 0.05 * s, i % 2 ? C.red : C.green, 1, 5); }
    // the fork
    const fx = 0.84 * s, fz = 0.2 * s;
    c.rod('gold', [fx, y, fz], [fx, y + 2.4 * s, fz], 0.045 * s, C.gold, 6);
    c.rod('gold', [fx - 0.2 * s, y + 2.42 * s, fz], [fx + 0.2 * s, y + 2.42 * s, fz], 0.05 * s, C.gold, 5);
    for (const t of [-0.2, -0.067, 0.067, 0.2]) c.rod('gold', [fx + t * s, y + 2.4 * s, fz], [fx + t * s, y + 3.05 * s, fz], 0.035 * s, C.gold, 5, 0.012);
    signBoard(c, 's_palace', 0, 0.75, 0.96 * s, 1.1 * s);
  });
  // afterwards: a dust sheet, tied with rope, with a snout drawn on it
  c.layer('free', () => c.at(x, plinth, z, yaw, () => {
    c.lathe('fabric', 0, 0, 0, [[1.15 * s, 0], [0.98 * s, 0.5 * s], [0.82 * s, 1.3 * s], [0.66 * s, 1.9 * s], [0.58 * s, 2.5 * s], [0.44 * s, 2.95 * s], [0.14 * s, 3.1 * s], [0, 3.1 * s]], 26, 0xe9dfc8, { lobes: 9, lobe: 0.06, ao: 0.7 });
    c.lathe('plain', 0, 1.15 * s, 0, [[0.86 * s, 0], [0.93 * s, 0.05], [0.86 * s, 0.1]], 20, C.red);
    c.ball('plain', 0, 2.05 * s, 0.6 * s, 0.2 * s, 0xe79a92, 0.75, 10);
    for (const k of [-1, 1]) { c.ball('plain', k * 0.07 * s, 2.05 * s, 0.79 * s, 0.035 * s, 0x54231f, 1.6, 5); c.ball('plain', k * 0.2 * s, 2.35 * s, 0.56 * s, 0.045 * s, 0x2a1c18, 1, 5); }
  }));
}

/** String of pennants from a to b. Orange for the King, red and cream afterwards, with festival lanterns. */
export function bunting(c: City, a: [number, number, number], b: [number, number, number], sag = 0.9) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), n = Math.round(L / 0.55);
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < 8; i++) c.rod('plain', at(i / 8), at((i + 1) / 8), 0.014, 0x6b5638, 3);
  const pals: [string, Col[]][] = [['king', [C.orange, C.gold, 0x8f1f12, C.cream]], ['free', [0xb3201f, 0xf5ead2, 0xb3201f, 0xeda29a]]];
  for (const [l, pal] of pals) c.layer(l, () => { for (let i = 1; i < n; i++) { const p = at(i / n); c.put('flag', p[0], p[1], p[2], { yaw, col: pal[i % pal.length], s: 1.1 }); } });
  c.layer('free', () => { for (let i = 1, m = Math.round(L / 2.6); i < m; i++) { const p = at(i / m); c.ball('glow', p[0], p[1] - 0.28, p[2], 0.2, [0xffb26b, 0xff7a55, 0xffe0a0][i % 3], 1.2, 8); } });
}

function fountain(c: City) {
  c.at(40, 0, -480, 0, () => {
    const S = 'sandstone';
    c.lathe(S, 0, 0, 0, [[6.3, 0], [6.3, 0.2], [5.7, 0.2], [5.55, 0.62], [5.8, 0.74], [5.8, 0.86], [5.1, 0.86], [5.05, 0.2]], 8 * 4, C.stonePale, { ao: 0.75 });
    c.lathe('mosaic', 0, 0.22, 0, [[5.68, 0], [5.56, 0.4]], 32, 0xffffff);
    const sauce = (y: number, r: number) => c.lathe('glaze', 0, y, 0, [[r, 0], [r * 0.6, 0.03], [r * 0.25, 0.09], [0, 0.1]], 32, 0xf7f1e1, { colAt: (a, t) => (Math.sin(a * 62 + t * 23) + Math.sin(a * 37 - t * 40) > 1.5 ? 0xb9c28a : 0xf7f1e1) });
    sauce(0.66, 5.1);
    c.lathe(S, 0, 0, 0, [[1.5, 0], [1.2, 0.7], [0.75, 1.1], [0.65, 1.9], [1.3, 2.25], [2.7, 2.65], [2.8, 2.85], [2.5, 2.85], [2.3, 2.7]], 28, C.stonePale);
    sauce(2.7, 2.45);
    c.lathe(S, 0, 2.6, 0, [[0.7, 0], [0.42, 0.5], [0.4, 1.1], [0.8, 1.35], [1.4, 1.6], [1.45, 1.75], [1.2, 1.75]], 24, C.stonePale);
    sauce(4.28, 1.25);
    // a garlic bulb the size of a calf
    c.lathe('glaze', 0, 4.3, 0, [[0.3, 0], [0.75, 0.22], [0.86, 0.62], [0.66, 1.08], [0.3, 1.4], [0.14, 1.8], [0.2, 2.2], [0, 2.25]], 24, 0xf8f0e2, { lobes: 7, lobe: 0.07, colAt: (a) => (Math.cos(a * 6.283 * 7) < -0.7 ? 0xd9b9c9 : 0xfbf4e8) });
    // pouring sauce: lobed curtains between the bowls
    for (const [y0, y1, r0, r1] of [[2.84, 0.7, 2.8, 3.25], [4.35, 2.8, 1.45, 1.75]]) for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; const p: [number, number, number][] = []; for (let k = 0; k <= 4; k++) { const t = k / 4, R = r0 + (r1 - r0) * Math.sqrt(t); p.push([Math.sin(a) * R, y0 + (y1 - y0) * t * t, Math.cos(a) * R]); } for (let k = 0; k < 4; k++) c.rod('glaze', p[k], p[k + 1], 0.16 - k * 0.018, 0xfbf6e8, 7, 0.145 - k * 0.018); c.ball('glaze', p[4][0], p[4][1], p[4][2], 0.34, 0xfbf6e8, 0.35, 8); }
    c.solidCyl(0, 0, 5.8, 0, 0.86); c.solidCyl(0, 0, 1.5, 0, 4.6);
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 6.283; c.at(Math.sin(a) * 5.45, 0.86, Math.cos(a) * 5.45, a, () => { c.box(S, 0, 0, 0, 0.5, 0.35, 0.5, C.trim); c.ball(S, 0, 0.5, 0, 0.24, C.trim, 1, 10); }); }
    signBoard(c, 's_garlic', 0, 0.9, 6.35, 2.2); c.rod('wood', [-0.9, 0, 6.3], [-0.9, 0.9, 6.3], 0.05, C.wood, 5); c.rod('wood', [0.9, 0, 6.3], [0.9, 0.9, 6.3], 0.05, C.wood, 5);
  });
}
function bench(c: City, x: number, z: number, yaw: number) {
  c.at(x, 0, z, yaw, () => { c.box('sandstone', 0, 0.33, 0, 2, 0.12, 0.55, C.trim, { bottom: true, solid: false }); for (const s of [-0.75, 0.75]) c.box('sandstone', s, 0, 0, 0.3, 0.33, 0.45, C.stone, { ao: 0.7 }); c.solid(0, 0, 2, 0.5, 0, 0.45); });
}
/** Tall lamp post with a cluster of lanterns. */
export function lampPost(c: City, x: number, z: number, lit: boolean) {
  c.at(x, 0, z, 0, () => {
    c.lathe('metal', 0, 0, 0, [[0.28, 0], [0.24, 0.3], [0.09, 0.5], [0.07, 3.9], [0.12, 4], [0, 4.25]], 8, 0x5a5046);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; c.rod('metal', [0, 3.7, 0], [Math.sin(a) * 0.62, 3.95, Math.cos(a) * 0.62], 0.03, 0x5a5046, 4); lantern(c, Math.sin(a) * 0.62, 3.62, Math.cos(a) * 0.62, 0.95); }
    c.solidCyl(0, 0, 0.22, 0, 4);
    if (lit) { const p = c.world(0, 3.5, 0); addLight(c.ctx, 'kebab', { x: p[0], y: p[1], z: p[2], color: 0xffa552, intensity: 42, dist: 20 }); }
  });
}
function planter(c: City, x: number, z: number, tree: 'palm' | 'cypress') {
  c.cyl('sandstone', x, 0, z, 1.25, 1.35, 0.55, 12, C.stonePale, { ao: 0.75, solid: true }); c.cyl('plain', x, 0.5, z, 1.1, 1.1, 0.07, 12, 0x6b4c2e);
  for (let i = 0; i < 4; i++) c.put('bush', x + Math.sin(i * 1.57 + 0.5) * 0.7, 0.5, z + Math.cos(i * 1.57 + 0.5) * 0.7, { s: 0.55, yaw: i });
  c.ctx.world.placeTree('kebab', tree, x, z, tree === 'palm' ? 0.95 : 0.9, x * 3);
}

function plaza(c: City) {
  c.at(40, 0, -470, 0, () => {
    ring(c, 0, 0.045, 0, 0, 25.5, 0xe9d4aa); ring(c, 0, 0.055, 0, 24, 25.2, 0xffffff, 'inlay', 64); ring(c, 0, 0.055, 0, 17, 17.7, 0xb5623a); ring(c, 0, 0.055, 0, 8, 8.7, 0xffffff, 'inlay');
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; c.at(Math.sin(a) * 12.9, 0.056, Math.cos(a) * 12.9, a, () => c.quad('slab', [-0.35, 0, 4], [0.35, 0, 4], [0.2, 0, -4], [-0.2, 0, -4], [0, 0, 0.7, 8], 0xb5623a)); }
    medallion(c, 0, 0.065, 0, 4.6);
  });
  fountain(c);
  for (const [x, z] of [[22, -487], [58, -487], [22, -455.5], [62, -460]] as const) planter(c, x, z, 'palm');
  for (const [x, z, l] of [[26, -493, 1], [54, -493, 1], [18, -468, 1], [62.5, -470, 1], [30, -450.5, 0], [50, -450.5, 1]] as const) lampPost(c, x, z, !!l);
  bench(c, 48.2, -480, -Math.PI / 2); bench(c, 40, -488.1, 0); bench(c, 31.6, -480, Math.PI / 2);
  statue(c, 57, -497, -0.5, 1.5); statue(c, 23, -497, 0.5, 1.5);
  const P: [number, number, number][] = [[12, 8, -479], [33, 8.2, -447], [48, 8, -440], [66, 8, -466], [66, 8, -490], [47, 9, -500], [33, 9, -500], [12, 8, -492]];
  for (let i = 0; i < 4; i++) bunting(c, P[i], P[i + 4], 2.2);
  sauceBarrels(c, 57.5, -454.5, 2.4); sauceBarrels(c, 17, -500.5, 0.9);
  hayCart(c, 29, -455, -2.5);
}

function avenue(c: City) {
  const r = rng(8);
  for (const z of [-423, -436]) { bunting(c, [33, 7, z], [48, 7.4, z - 2], 1.3); for (const s of [0, 1]) { const x = s ? 47.6 : 33.4; dualBanner(c, x + (s ? -0.55 : 0.55), 6.9, z - 6, 1.05, Math.PI / 2, z === -423 ? 'b_king' : 'b_kebab', 0.35, 3.2); c.rod('metal', [x, 6.9, z - 6], [x + (s ? -1.1 : 1.1), 6.9, z - 6], 0.03, C.iron, 4); } }
  for (const z of [-419, -430, -442]) { lampPost(c, 34.1, z, z === -430); lampPost(c, 46.7, z + 1, z !== -430); }
  for (const [x, z] of [[35.3, -426], [35.5, -439], [45.3, -433.5], [45.2, -445.5]] as const) potCluster(c, x, z, r, 4);
  c.at(44.6, 0, -417.4, -0.5, () => { for (const s of [-0.9, 0.9]) c.rod('wood', [s, 0, 0], [s, 1.5, 0], 0.06, C.wood, 5); signBoard(c, 's_toll', 0, 1.5, 0, 2.2, 0, true); });
  rug(c, 'c_long', 40, 0.03, -424, 2.6); rug(c, 'c_long', 40, 0.03, -436, 2.6);
}

export function buildStreets(c: City) {
  ground(c); plaza(c); avenue(c);
}
