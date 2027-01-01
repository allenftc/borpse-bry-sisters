import * as THREE from 'three';
import { addLight } from '../kit/anim';
import { mix, rng, shade, type City, type Col, type Rng } from './b';
import { laundry } from './houses';
import { archPts, archRing, archWall, awning, brazier, C, curtain, dome, door, dualBanner, hayCart, lantern, merlons, onionDome, potCluster, print, rug, sauceBarrels, signBoard, skewerColumn, SPICES, wallLamp, wheel, windowArch } from './pieces';
import { PRINT } from './print';
import { bunting, lampPost, medallion, ring, statue } from './streets';

const PI = Math.PI;
const PAIRS: [Col, Col][] = [[C.orange, C.cream], [C.red, C.cream], [C.teal, C.cream], [0xd9a02c, 0x8c2f1c], [C.purple, 0xefd9a8], [C.blue, C.cream]];

/* ───────── stalls ───────── */
type Goods = 'spice' | 'bread' | 'pots' | 'carpets' | 'lamps' | 'fruit' | 'olives' | 'meat' | 'sauce';
/** Market stall, customers at +z. Counter is solid; awning is not. */
export function stall(c: City, x: number, z: number, yaw: number, w: number, goods: Goods, r: Rng, sign?: string, roof = true) {
  const pal = r.pick(PAIRS);
  c.at(x, 0, z, yaw, () => {
    c.box('wood', 0, 0, 0, w, 0.82, 0.9, shade(C.wood, r.range(0.8, 1.1)), { ao: 0.6, solid: true });
    c.box('fabric', 0, 0.12, 0.47, w - 0.1, 0.6, 0.02, pal[0]);
    c.box('wood', 0, 0.82, 0.04, w + 0.16, 0.07, 1.06, shade(C.wood, 1.2), { bottom: true });
    const n = Math.max(3, Math.round(w / 0.75)), T = 0.89;
    for (let i = 0; i < n; i++) {
      const X = -w / 2 + (w * (i + 0.5)) / n;
      if (goods === 'spice') { c.put('basket', X, T, 0.05, { s: 0.82 }); c.put('spice', X, T + 0.15, 0.05, { s: 1.05, col: SPICES[(i * 3 + 1) % SPICES.length] }); }
      else if (goods === 'bread') for (let j = 0; j < 6; j++) c.put('bread', X + r.range(-0.16, 0.16), T + Math.floor(j / 2) * 0.09, r.range(-0.25, 0.3), { yaw: j, s: 1.15, col: r.pick([0xd9a05a, 0xc98a45, 0xe2b272]) });
      else if (goods === 'pots') c.put(i % 3 === 2 ? 'amphora' : 'pot', X, T, r.range(-0.15, 0.2), { s: r.range(0.55, 0.85), yaw: i, col: r.pick([0xc1703f, 0x2f6f78, 0xe3c9a0, 0x285c86]) });
      else if (goods === 'lamps') { c.put('teapot', X, T, 0.2, { s: 1.5, yaw: i }); lantern(c, X, 2.35 - (i % 2) * 0.25, 0.2, 0.9, false); }
      else if (goods === 'meat') { c.put('kebab', X - 0.1, T + 0.04, -0.2, { rx: 1.35, yaw: 0.2 }); c.put('kebab', X + 0.14, T + 0.05, -0.3, { rx: 1.35, yaw: -0.1 }); }
      else if (goods === 'sauce') { c.put('pot', X, T, 0, { s: 0.7, col: r.pick([0xf4ecd8, 0xc8371f, 0x6e8a2c, 0xe8b53a]) }); c.put('pot', X + 0.2, T, 0.3, { s: 0.4, col: r.pick([0xf4ecd8, 0xc8371f]) }); }
      else if (goods === 'carpets') { for (let j = 0; j < 4; j++) c.rod('fabric', [X - 0.3, T + 0.12 + j * 0.2, -0.3 + (j % 2) * 0.1], [X - 0.3 + 0.62, T + 0.12 + j * 0.2, -0.3 + (j % 2) * 0.1], 0.11, r.pick([0x7a1a1a, 0x1f3a5c, 0xb8772a, 0x5d2a4c]), 8); }
      else { c.put('basket', X, T, 0.05, { s: 0.85 }); const col = goods === 'olives' ? r.pick([0x4a5a1e, 0x2e2436, 0x7c8a34]) : r.pick([0xc8371f, 0xe08a1c, 0xd9c23a, 0x5c7a2c, 0x6a2c58]); for (let j = 0; j < 9; j++) c.put('ball', X + Math.sin(j * 2.4) * 0.18, T + 0.23 + (j % 3) * 0.06, 0.05 + Math.cos(j * 2.4) * 0.18, { s: goods === 'olives' ? 0.7 : 1.1, col }); }
    }
    if (roof) {
      for (const s of [-1, 1]) c.rod('wood', [s * (w / 2), 0, -0.7], [s * (w / 2), 3, -0.7], 0.06, C.woodDark, 5);
      awning(c, 0, 3, -0.7, w + 0.3, 2.3, pal[0], pal[1], true);
      for (let i = 0; i < 3; i++) c.put(goods === 'spice' || goods === 'meat' || goods === 'sauce' ? (i % 2 ? 'garlic' : 'herbs') : i % 2 ? 'herbs' : 'garlic', -w * 0.32 + i * w * 0.32, 2.72, -0.4, { yaw: i });
    }
    if (sign) signBoard(c, sign, 0, roof ? 2.95 : 2.4, roof ? -0.55 : 0.1, Math.min(w, 2.8));
    for (const s of [-1, 1]) if (r.chance(0.7)) { c.put(r.pick(['sack', 'crate', 'basket'] as const), s * (w / 2 + 0.55), 0, -0.1, { yaw: r() }); }
  });
}
/** Hanging carpet on a wall facing +z. */
function hungRug(c: City, id: string, x: number, y: number, z: number, w: number) {
  const l = w / PRINT[id].aspect; c.rod('wood', [x - w / 2 - 0.1, y, z + 0.04], [x + w / 2 + 0.1, y, z + 0.04], 0.04, C.woodDark, 5);
  const [u0, v0, u1, v1] = PRINT[id].uv; c.quad('print', [x - w / 2, y - l, z + 0.08], [x + w / 2, y - l, z + 0.08], [x + w / 2, y, z + 0.05], [x - w / 2, y, z + 0.05], [u0, v0, u1, v1], 0xffffff, 1, 1, [0.05, 0.05, 0, 0]);
}
/** Cone of spice as tall as a person, on a round tray. */
function spiceHill(c: City, x: number, z: number, r: number, h: number, col: Col) {
  c.cyl('wood', x, 0, z, r * 1.12, r * 1.2, 0.3, 16, C.wood, { ao: 0.7 });
  c.lathe('plain', x, 0.28, z, [[r, 0], [r * 0.62, h * 0.38], [r * 0.25, h * 0.78], [r * 0.06, h], [0, h * 1.01]], 20, col, { colAt: (a, t) => shade(col, 0.88 + 0.2 * t + 0.07 * Math.sin(a * 44 + t * 9)) });
  c.solidCyl(x, z, r * 1.1, 0, h * 0.7);
}

/* ───────── Grand Bazaar ───────── */
function vault(c: City, x0: number, x1: number) {
  const r = rng(x0), n = Math.round((x1 - x0) / 4.5), L = (x1 - x0) / n, z = -446, W = 9.9, H = 7.7, rise = 3.7;
  const pts = archPts(W - 0.9, H, rise, 7);
  for (let i = 0; i <= n; i++) c.at(x0 + L * i, 0, z, PI / 2, () => { archRing(c, 'sandstone', 0, 0, -0.3, W - 1, H, rise, 0.5, 0.6, C.stonePale); });
  for (let i = 0; i < n; i++) {
    const a = x0 + L * i, pal = PAIRS[(i + Math.round(x0)) % PAIRS.length];
    for (let k = 1; k < pts.length - 2; k++) {
      if (k === 7 || k === 8) continue; // slot of daylight along the crown
      const p = pts[k], q = pts[k + 1], y = (v: [number, number]) => v[1] + 0.1;
      c.quad('fabric', [a, y(p), z + p[0]], [a + L, y(p), z + p[0]], [a + L, y(q), z + q[0]], [a, y(q), z + q[0]], [0, p[1], L, q[1]], k % 2 ? pal[0] : mix(pal[1], pal[0], 0.12), 0.95, 1, [0.02, 0.02, 0.03, 0.03]);
    }
    const m = a + L / 2;
    lantern(c, m, 5.6, z - 1.2, 1.3, i % 2 === 0); lantern(c, m + 1, 5.1, z + 1.3, 1, false); lantern(c, m - 1.2, 6, z + 0.3, 0.8);
    for (const s of [-1, 1]) if (r.chance(0.55)) c.at(m, 0, z + s * 4.93, s > 0 ? PI : 0, () => hungRug(c, r.pick(['c_red', 'c_blue', 'c_ochre']), 0, 5.2, 0, 1.25));
  }
  rug(c, 'c_long', (x0 + x1) / 2, 0.03, z, 2.2, PI / 2);
}
function bazaar(c: City) {
  const r = rng(61);
  vault(c, 67.5, 84); vault(c, 100, 118);
  // portals
  for (const [x, yaw] of [[67, -PI / 2], [118.6, PI / 2]] as const) {
    archWall(c, 'sandstone', x, 0, -446, yaw, 10, 9.6, 1, 7, 7, 3.2, C.stone, { trim: C.trim });
    c.at(x, 0, -446, yaw, () => { merlons(c, -5, 0, 5, 0, 9.6, 0.5, 1, 1.5, C.stone); signBoard(c, 's_bazaar', 0, 7.75, 0.6, 5.6); for (const s of [-1, 1]) skewerColumn(c, s * 4.3, 0, 0.75, 7.4, 0.33, { surf: 'glaze', painted: true, seg: 12 }); });
  }
  const g: [number, number, Goods, string?][] = [[71.5, 1, 'bread', 's_bread'], [76, 1, 'spice'], [80.6, 1, 'olives', 's_olive'], [71.6, -1, 'lamps', 's_lamps'], [76.6, -1, 'fruit'], [81.4, -1, 'pots', 's_pots'], [103.4, 1, 'carpets', 's_carpet'], [108.4, 1, 'pots'], [113.6, 1, 'spice'], [103.2, -1, 'meat', 's_meat'], [108.6, -1, 'sauce'], [113.8, -1, 'bread']];
  for (const [x, s, k, sign] of g) stall(c, x + (x === 71.5 ? 4.4 - 4.4 : 0), -446 + s * 4.35, s > 0 ? PI : 0, 3.2, k, r, sign, false);
  rotunda(c, r);
  // carpet arcade: a dead end with something behind the cloth
  for (let i = 0; i < 4; i++) { const z = -438.6 + i * 4.6; for (const s of [-1, 1]) c.at(72 + s * 1.97, 0, z + (s > 0 ? 0.9 : 0), -s * PI / 2, () => hungRug(c, ['c_red', 'c_ochre', 'c_blue'][(i + (s > 0 ? 1 : 0)) % 3], 0, 4.1, 0, 1.7)); c.cloth([70.1, 5.2, z + 2], [73.9, 5.8, z + 2], [73.9, 5.8, z - 1.6], [70.1, 5.2, z - 1.6], 0.35, PAIRS[i][0], PAIRS[i][1], 6, 4); }
  c.box('plaster', 72, 0, -420.9, 4, 5.5, 0.8, 0xe3bd8a, { ao: 0.75, solid: true }); merlons(c, 70, -420.9, 74, -420.9, 5.5, 0.5, 0.7, 1.2, C.stone);
  curtain(c, 71.2, 0, -435.9, 2.3, 2.7, 0x7a1a2a, 0xb34a2a); curtain(c, 72.8, 0, -432.1, 2.3, 2.7, 0x1f4a5c, 0x2f7f80);
  lantern(c, 72, 3.9, -430, 1, true); lantern(c, 72, 3.9, -438, 1);
  // Skewer Lane market, north and south of the crossing
  stall(c, 85.2, -464, PI / 2, 3.4, 'fruit', r); stall(c, 85.2, -458, PI / 2, 3.4, 'spice', r); stall(c, 98.8, -465, -PI / 2, 3.4, 'meat', r, 's_meat'); stall(c, 98.8, -458.5, -PI / 2, 3.4, 'pots', r);
  stall(c, 85.2, -434, PI / 2, 3.2, 'bread', r); stall(c, 85.2, -427, PI / 2, 3.2, 'olives', r); stall(c, 98.7, -435, -PI / 2, 3.2, 'sauce', r);
  bunting(c, [84, 7.4, -455], [100, 6.8, -460], 1.2); bunting(c, [84, 7.2, -430], [96, 6.4, -426], 1);
  lampPost(c, 89, -417.9, true); lampPost(c, 95.4, -469.5, true);
}
function rotunda(c: City, r: Rng) {
  c.at(92, 0, -446, 0, () => {
    const W = 15.6, H = 10;
    for (let k = 0; k < 4; k++) c.at(0, 0, 0, (k * PI) / 2, () => {
      archWall(c, 'sandstone', 0, 0, 7.3, 0, W, H, 1, 13.2, 8.7, 4.6, C.stonePale, { trim: C.trim });
      c.at(0, 0, 7.82, 0, () => { for (const s of [-1, 1]) c.extrude('mosaic', [[s * 6.9, 5.2], [s * 6.9, 9.5], [s * 2.2, 9.5], [s * 4.6, 7.9], [s * 6, 6.2]], null, 0, 0, 0, 0.06, 0xffffff); });
      c.box('sandstone', 0, H, 7.3, W + 0.6, 0.45, 1.6, C.trim, { bottom: true });
      merlons(c, -W / 2, 7.5, W / 2, 7.5, H + 0.45, 0.4, 0.8, 1.3, C.stone);
    });
    const sq = new THREE.Shape([[-7.4, -7.4], [7.4, -7.4], [7.4, 7.4], [-7.4, 7.4]].map((p) => new THREE.Vector2(p[0], p[1])));
    sq.holes.push(new THREE.Path().absarc(0, 0, 6.9, 0, 2 * PI, true));
    const g = new THREE.ShapeGeometry(sq, 24);
    c.geo('plaster', g, 0, H - 0.02, 0, C.cream, { m: new THREE.Matrix4().makeRotationX(PI / 2) }); c.geo('plaster', g, 0, H + 0.1, 0, C.cream, { m: new THREE.Matrix4().makeRotationX(-PI / 2) });
    g.dispose();
    c.lathe('sandstone', 0, H, 0, [[7.3, 0], [7.3, 1.9], [7.6, 2], [7.6, 2.3]], 32, C.stonePale);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; c.at(Math.sin(a) * 7.28, H + 0.25, Math.cos(a) * 7.28, a, () => windowArch(c, 0, 0, 0, 0.8, 1.4, C.trim, r, 'glow')); }
    dome(c, 0, H + 2.2, 0, 7.2, 5.2, 'glaze', 0x2b8a8a, 36);
    c.lathe('gold', 0, H + 8, 0, [[0.5, 0], [0.7, 0.6], [0.2, 0.9], [0.4, 1.4], [0, 3.4]], 8, C.gold);
    // painted inside of the dome
    const pr: [number, number][] = []; for (let i = 0; i <= 8; i++) { const t = (1 - i / 8) * PI / 2; pr.push([6.95 * Math.cos(t), 2.2 + 5 * Math.sin(t)]); } pr.push([6.95, 0]);
    c.lathe('mosaic', 0, H, 0, pr, 32, 0xffffff, { uv: 1 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; lantern(c, Math.sin(a) * 2.6, 8.2, Math.cos(a) * 2.6, 1.2); c.rod('plain', [Math.sin(a) * 2.6, 8.5, Math.cos(a) * 2.6], [0, 13, 0], 0.015, 0x4a4038, 3); }
    lantern(c, 0, 7.4, 0, 2.6, true);
    ring(c, 0, 0.05, 0, 0, 7, 0xe6d2a8); ring(c, 0, 0.06, 0, 5.9, 6.7, 0xffffff, 'inlay'); medallion(c, 0, 0.07, 0, 3.2);
    // Tzatziki's counter, behind her
    c.at(3.5, 0, 0, -PI / 2, () => {
      stall(c, 0, 0, 0, 4.4, 'sauce', r, undefined, false);
      c.box('wood', 0, 0, -1.25, 4.6, 2.7, 0.35, C.woodDark, { ao: 0.7, solid: true });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) c.put(i % 4 === 3 ? 'amphora' : 'pot', -2 + i * 0.5, 0.95 + j * 0.58, -0.98, { s: 0.42, col: r.pick([0xf4ecd8, 0x6e8a2c, 0xc8371f, 0x285c86, 0xe8b53a]) });
      for (let j = 0; j < 3; j++) c.box('wood', 0, 0.9 + j * 0.58, -1, 4.5, 0.05, 0.36, C.wood, { bottom: true });
      signBoard(c, 's_tzatziki', 0, 2.8, -1.05, 4.2);
      for (let i = 0; i < 5; i++) c.put('kebab', -1.9 + i * 0.95, 0.1, 0.62, { rx: -0.16, s: 0.75 });
    });
  });
}

/* ───────── Spice Quarter square ───────── */
function spiceSquare(c: City) {
  const r = rng(17);
  ring(c, -50, 0.045, -492, 0, 7, 0xe2c99c); ring(c, -50, 0.055, -492, 6.2, 6.9, 0xffffff, 'inlay');
  const hills: [number, number, number, number, Col][] = [[-59.3, -500.2, 1, 1.9, 0xd8a11a], [-59.6, -503.4, 1.15, 2.3, 0xb5301a], [-42.2, -498.6, 1.1, 2.2, 0xd9651c], [-42, -501.6, 0.9, 1.7, 0x7a3a18]];
  for (const h of hills) spiceHill(c, ...h);
  stall(c, -41.9, -490, -PI / 2, 3.6, 'spice', r, 's_spice'); stall(c, -60.4, -484.5, PI / 2, 3.2, 'olives', r);
  // Baba Ganoush's front: canopy and shelves behind him, nothing in his way
  c.at(-57.6, 0, -508.6, 0.28, () => {
    stall(c, 0, 0, 0, 4.2, 'spice', r, undefined, false);
    awning(c, 0, 3.5, -0.4, 5.2, 2, C.purple, 0xefd9a8, true); signBoard(c, 's_baba', 0, 3.35, -0.1, 3.8);
    for (let i = 0; i < 5; i++) c.put(i % 2 ? 'garlic' : 'herbs', -1.8 + i * 0.9, 3, 0, { yaw: i });
  });
  hayCart(c, -42.3, -505.5, -0.6);
  c.box('sandstone', -59.9, 0, -487, 0.9, 0.45, 2.2, C.stonePale, { solid: true });
  c.ctx.world.placeTree('kebab', 'palm', -53.5, -481.2, 0.85, 1); lampPost(c, -41.3, -481.5, true); lampPost(c, -60.6, -479.3, true);
  for (let i = 0; i < 3; i++) bunting(c, [-62, 7.6, -484 - i * 8], [-39.5, 6.8, -487 - i * 7], 1.5);
  curtain(c, -14.5, 0, -480.2, 2.9, 3, 0x8c2f1c, 0xd08a3a); curtain(c, -14.5, 0, -486, 2.9, 3, 0x2f5f6c, 0x6fa5a0); signBoard(c, 's_laundry', -14.5, 3.15, -478.7, 2.4);
  // shade and washing over the alleys
  const A: [number, number, number, number, number][] = [[-21, -460, -24, -466, 5.4], [-51, -458, -54, -464, 6], [-51, -430, -54, -437, 5], [-21, -424, -24, -429, 4.6], [4, -438, 7, -442, 6], [-37, -516, -40.5, -521, 6.4], [-13, -497, -16, -503, 5.8]];
  A.forEach(([x0, z0, x1, z1, y], i) => c.cloth([x0, y, z0], [x1, y + 0.4, z0], [x1, y + 0.3, z1], [x0, y - 0.2, z1], 0.5, PAIRS[i % 6][0], PAIRS[i % 6][1], 5, 6));
  for (const [x, z] of [[-10, -445.5], [-30, -445.5], [-46, -510.5], [-4, -510.5], [-60, -445.5]]) laundry(c, x, 2.6, z - 1.4, x + 0.8, z + 1.4, r, false);
  for (const [x, z] of [[-70, -473.5], [-30, -476.9], [-10, -473], [6, -511.4], [-66, -528.8], [-44, -529.4], [-12, -529]]) potCluster(c, x, z, r, 3);
  // Falafel Phil: fryer, counter and a wall of chickpeas, behind where he stands
  c.at(9.6, 0, -462, PI / 2, () => {
    stall(c, 0, 0, -0.2, 3.8, 'bread', r, undefined, false); awning(c, 0, 3.4, -0.7, 5, 2.1, 0x5c7a2c, C.cream, true); signBoard(c, 's_phil', 0, 3.3, -0.3, 3.6);
    for (let i = 0; i < 3; i++) { c.lathe('metal', -1.1 + i * 1.1, 0.9, 0, [[0.1, 0], [0.3, 0.12], [0.38, 0.3], [0.34, 0.3]], 12, 0x6a6058); for (let j = 0; j < 8; j++) c.put('ball', -1.1 + i * 1.1 + Math.sin(j * 2.4) * 0.17, 1.17, Math.cos(j * 2.4) * 0.17, { col: 0x9a6a2c }); }
    for (let i = 0; i < 6; i++) c.put('sack', -2 + i * 0.75, (i % 2) * 0.55, -1.15, { yaw: i });
  });
  for (const [x, z] of [[20, -450.5], [24.5, -452]]) { c.put('tableLow', x, 0, z); for (let i = 0; i < 3; i++) c.put('stool', x + Math.sin(i * 2.1) * 0.95, 0, z + Math.cos(i * 2.1) * 0.95); c.put('teapot', x, 0.42, z); }
}

/* ───────── the hideout ───────── */
function hideout(c: City) {
  const r = rng(5), w = 0xc99a68;
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number) => c.box('plaster', (x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, h, z1 - z0, shade(w, r.range(0.95, 1.05)), { ao: 0.68, solid: true });
  wall(-81, -583.4, -59, -579, 4.6); wall(-81, -604, -79.6, -583.4, 4.6); wall(-79.6, -604, -58, -602.8, 4.6);
  wall(-59, -588.7, -58, -579, 4.6); wall(-59, -602.8, -58, -591.3, 4.6); c.box('plaster', -58.5, 2.7, -590, 1, 1.9, 2.6, w, { bottom: true }); c.solid(-58.5, -590, 1, 2.6, 2.7, 4.6);
  for (const [x, z, L, hor] of [[-70, -579.2, 22, 1], [-58.2, -591.5, 25, 0]] as const) for (let i = 0; i < L / 1.5; i++) c.put('merlon', hor ? x - L / 2 + i * 1.5 + 0.7 : x, 4.6, hor ? z : z - L / 2 + i * 1.5 + 0.7, { yaw: hor ? 0 : PI / 2, col: w });
  curtain(c, -58.5, 0, -590, 2.5, 2.6, 0x8a6a42, 0xa8824e, PI / 2); curtain(c, -60.9, 0, -590, 2.8, 2.6, 0x6b3a2a, 0x8f4f34, PI / 2);
  c.at(-57.95, 0, -586.6, PI / 2, () => { signBoard(c, 's_laundry', 0, 2.1, 0, 2.2); c.layer('king', () => { print(c, 'p_king', -2.6, 1, 0.03, 0.85); print(c, 'p_tofu', 2.4, 1.1, 0.03, 0.85); }); c.layer('free', () => print(c, 'p_resist', 2.4, 1.1, 0.03, 0.95)); });
  // stair down from the roofs
  c.stairs('sandstone', -73.2, -584.4, 1.9, 8.8, 0, 4.6, -PI / 2, C.stone); c.box('sandstone', -78.6, 0, -584.4, 2, 4.6, 1.9, C.stone, { ao: 0.7, solid: true });
  // patched canopy over the yard, with holes where the light gets in
  const P: [number, number, number, number, number][] = [[-79.4, -602.6, -72.4, -595.6, 0], [-72.2, -602.6, -65.2, -595.6, 3], [-65, -602.6, -59.2, -596.4, 2], [-79.4, -595, -73.4, -587.6, 4], [-66.4, -595.4, -59.2, -588.6, 5]];
  for (const [x0, z0, x1, z1, k] of P) c.cloth([x0, 4.3, z1], [x1, 4.3, z1], [x1, 4.3, z0], [x0, 4.3, z0], 0.55, shade(PAIRS[k][0], 0.8), shade(PAIRS[k][1], 0.85), 5, 6);
  for (const [x, z] of [[-72.3, -595.4], [-65.1, -595.8]] as const) { c.rod('wood', [x, 0, z - 2], [x, 4.4, z - 2], 0.08, C.woodDark, 6); c.solidCyl(x, z - 2, 0.14, 0, 4.4); }
  rug(c, 'c_ochre', -69, 0.02, -590.4, 2.6, PI / 2); rug(c, 'c_red', -75.5, 0.03, -597, 2.2); rug(c, 'c_blue', -65, 0.03, -599, 2.2, 0.3);
  // planning table, the plan, and several opinions about the King
  c.at(-76.8, 0, -590.4, PI / 2, () => { c.box('wood', 0, 0.75, 0, 3, 0.1, 1.5, C.wood, { bottom: true }); for (const s of [-1.3, 1.3]) c.box('wood', s, 0, 0, 0.14, 0.75, 1.2, C.woodDark); c.solid(0, 0, 3, 1.5, 0, 0.85); rug(c, 'c_blue', 0, 0.86, 0, 0.7, PI / 2); for (let i = 0; i < 5; i++) c.put('ball', -1 + i * 0.5, 0.94, 0.3 * Math.sin(i * 3), { col: i % 2 ? 0x9a6a2c : C.red, s: 0.8 }); c.put('pot', 1.2, 0.85, -0.4, { s: 0.5, col: 0x2f6f78 }); });
  c.at(-79.56, 0, -592, PI / 2, () => { print(c, 'p_resist', 0, 1.2, 0.03, 1.3); print(c, 'p_face', 3, 1.5, 0.03, 1); for (let i = 0; i < 5; i++) c.rod('metal', [3 + Math.sin(i * 2) * 0.2, 2.2 + Math.cos(i * 2.6) * 0.3, 0.04], [3 + Math.sin(i * 2) * 0.24, 2.3 + Math.cos(i * 2.6) * 0.3, 0.4], 0.015, 0xd9d0c0, 4); print(c, 'p_resist', -2.6, 1.3, 0.03, 0.9); });
  // chickpea stores, press and bunks
  for (let i = 0; i < 9; i++) { c.put('sack', -61 - (i % 3) * 0.8, Math.floor(i / 6) * 0.55, -601.6 + Math.floor((i % 6) / 3) * 0.8, { yaw: i }); }
  c.solid(-61.8, -601.2, 2.6, 1.9, 0, 1);
  for (let i = 0; i < 5; i++) c.put('crate', -72 + i * 0.98, 0, -602, { yaw: (i % 2) * 0.1 }); for (let i = 0; i < 3; i++) c.put('crate', -71.5 + i * 1, 0.64, -602, { yaw: 0.1 }); c.solid(-70, -602, 5, 0.8, 0, 1.2);
  c.at(-78, 0, -600, PI / 2, () => { c.box('wood', 0, 0, 0, 2, 0.4, 1, C.wood, { solid: true }); c.box('fabric', 0, 0.4, 0, 1.95, 0.18, 0.95, 0x9a8a6a); c.put('cushion', -0.7, 0.55, 0, { s: 0.7, col: 0xe3d3b0 }); });
  c.at(-61.3, 0, -595.6, -PI / 2, () => { c.box('wood', 0, 0, 0, 1.2, 0.9, 0.9, C.woodDark, { solid: true }); c.lathe('metal', 0, 0.9, 0, [[0.4, 0], [0.45, 0.3], [0.3, 0.5], [0.08, 0.55], [0.06, 1.2], [0, 1.2]], 12, 0x8a8074); c.rod('wood', [-0.5, 2, 0], [0.5, 2, 0], 0.05, C.wood); for (let i = 0; i < 12; i++) c.put('ball', -0.4 + (i % 4) * 0.27, 0.95 + Math.floor(i / 8) * 0.1, 0.34, { col: 0x8f622a }); });
  for (const [x, z, l] of [[-69, -592.6, 1], [-76, -596, 1], [-63.5, -591.5, 0], [-64, -599.6, 1]] as const) lantern(c, x, 3.3, z, 1, !!l);
  for (let i = 0; i < 4; i++) c.put('cushion', -69 + Math.sin(i * 1.57) * 2.2 - 0, 0, -597.4 + Math.cos(i * 1.57) * 1.3, { yaw: i, col: [C.green, C.orange, C.purple, 0xd9a02c][i] });
  c.put('tableLow', -69, 0, -597.4); c.put('teapot', -69, 0.42, -597.4);
  // the lane outside: cluttered, boring, perfect
  for (const z of [-597, -575, -563, -548]) c.cloth([-57, 4.8, z + 2], [-53, 5.1, z + 2], [-53, 5, z - 2], [-57, 4.7, z - 2], 0.5, shade(PAIRS[Math.abs(z) % 6][0], 0.9), PAIRS[Math.abs(z) % 6][1], 5, 5);
  potCluster(c, -56.6, -594, r, 3); c.put('crate', -53.6, 0, -601, { yaw: 0.3 }); c.put('crate', -53.9, 0, -600, { yaw: 0.1 });
}

/* ───────── well, baths, gardens ───────── */
function wellSquare(c: City) {
  const r = rng(29);
  ring(c, -10, 0.045, -545, 0, 10.5, 0xe2cba0); ring(c, -10, 0.055, -545, 9.4, 10.2, 0xffffff, 'inlay'); ring(c, -10, 0.055, -545, 4.6, 5, 0xb5623a);
  c.at(-10, 0, -548.4, 0, () => {
    c.lathe('sandstone', 0, 0, 0, [[2.1, 0], [2.1, 0.22], [1.75, 0.22], [1.7, 0.95], [1.9, 1.02], [1.9, 1.18], [1.3, 1.18], [1.3, 0.7]], 20, C.stonePale, { ao: 0.72 });
    c.lathe('glaze', 0, 0.86, 0, [[1.3, 0], [0.6, 0.04], [0, 0.09]], 20, 0xf3ead6, { colAt: (a, t) => (Math.sin(a * 30 + t * 11) > 0.9 ? 0xc8371f : 0xf3ead6) });
    c.solidCyl(0, 0, 1.9, 0, 1.18);
    for (const s of [-1, 1]) { c.box('wood', s * 1.6, 1.1, 0, 0.24, 2.3, 0.24, C.woodDark); c.rod('wood', [s * 1.6, 2.6, 0], [s * 0.9, 3.35, 0], 0.07, C.wood); }
    c.rod('wood', [-1.9, 2.5, 0], [1.9, 2.5, 0], 0.12, C.wood, 8); c.lathe('wood', 0, 2.38, 0, [[0, 0]], 3, 0); c.rod('plain', [0.1, 2.4, 0.12], [0.1, 1.5, 0.12], 0.025, 0xc9b184, 4); c.put('pot', 0.1, 1.0, 0.12, { s: 0.75, col: C.clay });
    c.at(2, 2.5, 0, PI / 2, () => wheel(c, 0.42, C.wood));
    c.lathe('glaze', 0, 3.3, 0, [[2.5, 0], [2.5, 0.08], [1.4, 0.7], [0.5, 1.5], [0, 1.9]], 8, 0x2b8a8a, { sharp: true }); c.lathe('wood', 0, 3.28, 0, [[0, 0], [2.4, 0.02]], 8, C.wood, { sharp: true });
    onionDome(c, 0, 5.05, 0, 0.28, 'gold', 8);
  });
  sauceBarrels(c, -19.5, -551, 1.1);
  for (const a of [0.8, 2.3, 3.9, 5.5]) { const x = -10 + Math.sin(a) * 9, z = -545 + Math.cos(a) * 9; c.ctx.world.placeTree('kebab', 'palm', x, z, 0.9, a); c.lathe('sandstone', x, 0, z, [[1.1, 0], [1.1, 0.35], [0.8, 0.35], [0.8, 0.2], [0, 0.2]], 10, C.stonePale, { ao: 0.75 }); }
  for (const [x, z] of [[-1.5, -534], [-20.6, -534.5]]) lampPost(c, x, z, true);
  stall(c, 0.6, -548.5, -PI / 2, 3, 'sauce', r); for (let i = 0; i < 4; i++) c.put('barrel', -15 + i * 0.95, 0, -556.4, { yaw: i, s: 1.05 }); c.solid(-13.6, -556.4, 3.8, 0.9, 0, 1);
}
function baths(c: City) {
  const h = 6.4, r = rng(71);
  const D: [number, number, number][] = [[-39, -580, 6.6], [-46.4, -566, 3.4], [-31, -566, 3.4], [-46.4, -594.5, 3.4], [-31, -594.5, 3.4]];
  for (const [x, z, R] of D) {
    c.cyl('plaster', x, h, z, R * 1.08, R * 1.08, 1.5, 24, 0xf3e6cc, { ao: 0.85 }); c.lathe('mosaic', x, h + 0.9, z, [[R * 1.09, 0], [R * 1.09, 0.5]], 24, 0xffffff);
    dome(c, x, h + 1.5, z, R, R * 0.72, 'plaster', 0xf6ecd6, 24);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, k = Math.sqrt((i + 1) / 10) * 0.75; c.ball('glow', x + Math.sin(a) * k * R, h + 1.55 + R * 0.12 + R * 0.72 * Math.sqrt(1 - k * k), z + Math.cos(a) * k * R, R * 0.055, 0xbfe0dc, 0.8, 7); }
    c.solidCyl(x, z, R, h, h + 1.5 + R * 0.5);
  }
  // entrance on the arena side
  c.at(-25, 0, -580, PI / 2, () => {
    c.box('sandstone', 0, 0, 1, 11, 8.2, 2, C.stonePale, { ao: 0.75, solid: true });
    archRing(c, 'sandstone', 0, 0, 2, 4.2, 5.6, 2.6, 0.4, 0.3, C.trim);
    c.at(0, 0, 2.02, 0, () => { c.extrude('mosaic', archPts(4.2, 5.6, 2.6), null, 0, 0, 0, 0.05, 0xffffff); door(c, 0, 0, 0.06, 1.9, 3.4, C.trim, 0x2f6f78); });
    for (const s of [-1, 1]) { c.at(s * 3.9, 0, 2.02, 0, () => { c.extrude('mosaic', archPts(1.7, 4.2, 1.2), null, 0, 0.8, 0, 0.05, 0xffffff); archRing(c, 'sandstone', 0, 0.8, 0, 1.7, 4.2, 1.2, 0.2, 0.16, C.trim); }); skewerColumn(c, s * 2.95, 0, 2.5, 5.6, 0.28, { cap: C.gold }); wallLamp(c, s * 3, 3.4, 2.1, s > 0); }
    signBoard(c, 's_baths', 0, 6.35, 2.1, 5.2); merlons(c, -5.5, 1.6, 5.5, 1.6, 8.2, 0.5, 0.9, 1.4, C.stonePale);
  });
  // promenade between the baths and the arena
  ring(c, -9, 0.045, -580, 0, 8, 0xe2cba0); ring(c, -9, 0.055, -580, 7, 7.7, 0xffffff, 'inlay');
  pool(c, -9, -580, 5, 5);
  for (let i = 0; i < 5; i++) for (const x of [-20, 1.2]) { const z = -600 + i * 9.5; if (Math.abs(z + 571.5) < 1 && x > 0) continue; c.ctx.world.placeTree('kebab', 'cypress', x, z, 1, i); c.put('bush', x + 1.2, 0, z + 0.6, { s: 0.9 }); c.put('bush', x - 1.1, 0, z - 0.5, { s: 0.8, yaw: 2 }); }
  statue(c, -9, -596, 0, 1.3);
  void r;
}
/** Low mosaic basin with still blue water. */
function pool(c: City, x: number, z: number, sx: number, sz: number) {
  c.at(x, 0, z, 0, () => {
    for (const s of [-1, 1]) { c.box('sandstone', 0, 0, s * sz / 2, sx + 0.5, 0.45, 0.5, C.stonePale, { ao: 0.8, solid: true }); c.box('sandstone', s * sx / 2, 0, 0, 0.5, 0.45, sz - 0.5, C.stonePale, { ao: 0.8, solid: true }); }
    c.quad('inlay', [-sx / 2, 0.16, sz / 2], [sx / 2, 0.16, sz / 2], [sx / 2, 0.16, -sz / 2], [-sx / 2, 0.16, -sz / 2], [0, 0, sx, sz], 0x6fb5c0);
    c.quad('glaze', [-sx / 2, 0.3, sz / 2], [sx / 2, 0.3, sz / 2], [sx / 2, 0.3, -sz / 2], [-sx / 2, 0.3, -sz / 2], [0, 0, 1, 1], 0x2f7480);
    c.lathe('sandstone', 0, 0.2, 0, [[0.4, 0], [0.25, 0.6], [0.6, 0.95], [0.7, 1.05], [0.5, 1.05], [0, 0.95]], 14, C.stonePale);
  });
}
function gardens(c: City) {
  const r = rng(37);
  const side = (x0: number, x1: number, hx: number, kx: number) => {
    const cz = -617, L = x1 - x0, cx = (x0 + x1) / 2;
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) c.flat('slab', x0 + (L * i) / 12, cz + s * 1.2 - 1.2, x0 + (L * (i + 1)) / 12, cz + s * 1.2 + 1.2, 0.035, 0xe6d0a4, [1, 1, 1, 1]);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const X = x0 + 5 + (i * (L - 10)) / 3, Z = cz + s * 5.4;
      c.ctx.world.placeTree('kebab', i % 2 ? 'palm' : 'cypress', X, Z, 0.95, i);
      if (Math.abs(X - hx) > 5 && Math.abs(X - kx) > 5) { c.box('plain', X, 0, Z + s * 1.3 - s * 2.6, 5.4, 0.75, 0.7, 0x4f6e2e, { ao: 0.5 }); for (let j = 0; j < 7; j++) c.put('bush', X - 2.6 + j * 0.87, 0.28, Z - s * 1.3, { s: 0.72, yaw: j, sy: 0.9 }); c.solid(X, Z - s * 1.3, 5.6, 0.8, 0, 1, 0, true); }
      for (let j = 0; j < 3; j++) c.put('bush', X + r.range(-2, 2), 0, Z + s * r.range(0.5, 1.6), { s: r.range(0.6, 1), yaw: j });
    }
    pool(c, cx, cz, 3.6, 3.6);
    // shrubbery with a hollow in the middle
    c.at(hx, 0, hx < 0 ? -608 : -611, 0, () => { for (let i = 0; i < 13; i++) { const a = 0.55 + (i / 12) * 5.2; c.put('bush', Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5, { s: 1.7, yaw: i }); } });
  };
  side(-52, -14, -18, -48); side(94, 158, 99, 999);
  // pavilion with the quiet corner
  c.at(-48, 0, -622, 0, () => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) skewerColumn(c, sx * 2, 0, sz * 2, 3.2, 0.2, {}); c.box('sandstone', 0, 3.2, 0, 4.9, 0.35, 4.9, C.trim, { bottom: true }); onionDome(c, 0, 3.5, 0, 1.7, 'teal', 20); ring(c, 0, 0.06, 0, 0, 2.6, 0xffffff, 'inlay', 16); });
  // street of trees between arena and barracks
  for (let i = 0; i < 6; i++) { const z = -598 + i * 12.5; if (Math.abs(z + 566) > 6) c.ctx.world.placeTree('kebab', 'cypress', 79, z, 1, i); if (Math.abs(z + 560) > 7) c.ctx.world.placeTree('kebab', 'palm', 90.6, z + 3, 0.9, i); }
  lampPost(c, 79.5, -560, true); lampPost(c, 90.5, -566.5, true);
}

/* ───────── Tandoor Foundry ───────── */
export const OVENS: [number, number][] = [[152, -478], [152, -490], [152, -502]];
export const CHIMNEYS: [number, number, number][] = [[157.4, 21, -478], [157.4, 24, -490], [157.4, 21, -502]];
/** Rail of the skewer conveyor: closed loop, 4.7 m up. */
export const RAIL: [number, number][] = [[143.5, -511], [143.5, -470.5], [121, -470.5 - 3], [121, -511]];
function foundry(c: City) {
  const r = rng(83), clay = 0xb8784a;
  for (const [x, z] of OVENS) {
    c.lathe('plaster', x, 0, z, [[4.9, 0], [4.9, 0.7], [4.6, 0.8], [4.75, 2.4], [4.4, 4.4], [3.4, 6.2], [2.1, 7.2], [1.5, 7.5], [1.5, 8.2], [1.8, 8.3], [1.8, 8.7], [1.2, 8.7]], 28, clay, { ao: 0.6, colAt: (a, t) => shade(t > 0.72 ? 0x7a4a30 : clay, 0.93 + 0.09 * Math.sin(a * 40 + t * 17)) });
    for (const y of [2.5, 4.5]) c.lathe('metal', x, y, z, [[y < 3 ? 4.78 : 4.42, 0], [y < 3 ? 4.84 : 4.46, 0.05], [y < 3 ? 4.82 : 4.36, 0.3]], 28, 0x5a4a40);
    c.solidCyl(x, z, 4.85, 0, 7.5);
    c.at(x - 4.55, 0, z, -PI / 2, () => {
      archRing(c, 'sandstone', 0, 0.7, -0.35, 2.5, 2.6, 1.3, 0.5, 0.75, C.stoneDark);
      c.extrude('ember', archPts(2.5, 2.6, 1.3), null, 0, 0.7, -0.3, 0.2, 0xffb36a);
      c.box('sandstone', 0, 0, 0.1, 3.8, 0.72, 1, C.stoneDark, { ao: 0.7, solid: true });
      for (let i = 0; i < 5; i++) c.put('kebab', -0.9 + i * 0.45, 0.8, 0.5, { rx: -0.35, s: 1.15 });
      for (let i = 0; i < 9; i++) c.put('coal', r.range(-1.2, 1.2), 0.72, r.range(0, 0.4), { yaw: i, s: 0.7 });
    });
    addLight(c.ctx, 'kebab', { x: x - 6.3, y: 32, z, color: 0xff6a20, intensity: 60, dist: 18, flicker: 0.7, always: true });
  }
  for (const [x, h, z] of CHIMNEYS) { c.cyl('sandstone', x, 0, z, 1.75, 1.15, h, 14, 0xc98a62, { ao: 0.7, cap: false }); for (const k of [0.3, 0.6, 0.92]) c.lathe('sandstone', x, h * k, z, [[1.75 - 0.6 * k, 0], [1.98 - 0.6 * k, 0.12], [1.98 - 0.6 * k, 0.6], [1.75 - 0.6 * k, 0.75]], 14, C.trim, { sharp: true }); c.lathe('sandstone', x, h, z, [[1.15, 0], [1.45, 0.4], [1.45, 1], [0.95, 1], [0.95, 0]], 14, C.stoneDark, { sharp: true }); c.solidCyl(x, z, 1.8, 0, h); }
  // boundary: low wall on the lane, arch on the yard side
  for (const [a, b] of [[107, 128], [137, 160]]) { c.box('sandstone', (a + b) / 2, 0, -524, b - a, 3, 0.8, C.stone, { ao: 0.7, solid: true }); merlons(c, a, -524, b, -524, 3, 0.5, 0.7, 1.3, C.stone); }
  for (const [a, b] of [[-524, -498], [-484, -479.5]]) { c.box('sandstone', 107, 0, (a + b) / 2, 0.8, 3, b - a, C.stone, { ao: 0.7, solid: true }); merlons(c, 107, a, 107, b, 3, 0.5, 0.7, 1.3, C.stone); }
  archWall(c, 'sandstone', 107, 0, -491, -PI / 2, 14, 8.4, 1.2, 9, 6.6, 3, C.stone, { trim: C.trim });
  c.at(107, 0, -491, -PI / 2, () => { merlons(c, -7, 0, 7, 0, 8.4, 0.6, 1, 1.6, C.stone); signBoard(c, 's_foundry', 0, 7, 0.75, 5); for (const s of [-1, 1]) dualBanner(c, s * 5.8, 6.6, 0.9, 1.4, 0, 'b_kebab', 0.25); });
  // conveyor frame
  for (let i = 0; i < 4; i++) { const a = RAIL[i], b = RAIL[(i + 1) % 4], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9); c.rod('metal', [a[0], 4.75, a[1]], [b[0], 4.75, b[1]], 0.09, 0x6a5a4c, 5); for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; c.cyl('metal', x, 0, z, 0.16, 0.13, 5.1, 7, 0x5a4a40, { solid: true }); c.box('metal', x, 5.05, z, 0.8, 0.12, 0.8, 0x6a5a4c, { bottom: true }); } }
  c.at(121, 0, -513, 0, () => { c.box('wood', 0, 0, 0, 3, 5.6, 1.6, C.woodDark, { ao: 0.7, solid: true }); c.at(0, 2.6, 0.95, 0, () => wheel(c, 1.35, 0x6a5a4c)); c.at(1.1, 1.3, 1.02, 0, () => wheel(c, 0.7, 0x8a6a3c)); });
  // coal
  for (const [x, z, R, h] of [[117, -519, 3.4, 2.6], [124.5, -520.5, 2.6, 1.9]] as const) { c.lathe('plain', x, 0, z, [[R, 0], [R * 0.7, h * 0.4], [R * 0.3, h * 0.85], [0, h]], 15, 0x191716, { lobes: 7, lobe: 0.07 }); c.solidCyl(x, z, R * 0.75, 0, h * 0.7); for (let i = 0; i < 40; i++) { const a = r() * 6.28, k = Math.sqrt(r()) * R * 1.15; c.put('coal', x + Math.sin(a) * k, Math.max(0, h * (1 - k / R) * 0.8), z + Math.cos(a) * k, { yaw: a, s: r.range(0.8, 1.9) }); } }
  c.at(112, 0, -517, 0, () => { for (const s of [-1, 1]) { c.box('wood', s * 1.8, 0, -0.2, 0.15, 1.7, 3.4, C.woodDark, { solid: true }); } c.box('wood', 0, 0, -1.85, 3.7, 2.2, 0.15, C.woodDark, { solid: true }); for (let i = 0; i < 34; i++) { const a = PI * 0.5 + (i / 34) * PI, k = r.range(1, 1.65); c.put('coal', Math.cos(a + PI / 2) * k * -1, r() * 0.45, -Math.abs(Math.sin(a + PI / 2)) * k * 0.9, { yaw: i, s: 1.8 }); } c.cloth([-1.9, 2, 1.5], [1.9, 2, 1.5], [1.9, 2.4, -1.9], [-1.9, 2.4, -1.9], 0.25, 0x4a4038, 0x5c5046, 4, 4); for (const s of [-1, 1]) c.rod('wood', [s * 1.85, 0, 1.45], [s * 1.85, 2, 1.45], 0.05, C.woodDark); });
  // anvils, racks and finished goods
  for (const [x, z] of [[139, -484], [139, -496]]) { c.cyl('wood', x, 0, z, 0.42, 0.38, 0.55, 10, C.wood, { solid: true }); c.box('metal', x, 0.55, z, 0.3, 0.3, 0.3, 0x55504a); c.box('metal', x, 0.82, z, 0.9, 0.2, 0.34, 0x6a645c, { bottom: true }); }
  for (let i = 0; i < 3; i++) rack(c, 112.5, -485.2 - 12.6 * (i % 2) - (i === 2 ? 3 : 0), PI / 2, r);
  for (let i = 0; i < 6; i++) c.put('crate', 146 + (i % 3) * 1.05, Math.floor(i / 3) * 0.63, -515.5, { yaw: 0.05 * i }); c.solid(147, -515.5, 3.2, 0.9, 0, 1.2);
  for (let i = 0; i < 6; i++) c.put('barrel', 128 + i * 1, 0, -522.6, { yaw: i, s: 1.1 }); c.solid(125.8 + 4.5, -522.6, 5.8, 0.9, 0, 1.1);
  brazier(c, 109.5, 0, -498.6, 1.2); brazier(c, 109.5, 0, -483.4, 1.2);
}
/** Weapon rack full of guard-issue skewers, facing +z. */
function rack(c: City, x: number, z: number, yaw: number, r: Rng) {
  c.at(x, 0, z, yaw, () => {
    for (const s of [-1, 1]) c.box('wood', s * 1.2, 0, 0, 0.12, 1.5, 0.5, C.woodDark); for (const y of [0.25, 1.25]) c.box('wood', 0, y, 0.05, 2.5, 0.1, 0.16, C.wood, { bottom: true });
    for (let i = 0; i < 7; i++) c.put('kebab', -1.02 + i * 0.34, 0.06, 0.28, { rx: -0.14, s: r.range(1.35, 1.55), yaw: 0 });
    c.solid(0, 0, 2.6, 0.5, 0, 1.5);
  });
}

/* ───────── Barracks ───────── */
function barracks(c: City) {
  const r = rng(91), H = 4.6;
  const W = (x0: number, z0: number, x1: number, z1: number) => { const hz = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = hz ? x1 - x0 : z1 - z0; c.box('sandstone', (x0 + x1) / 2, 0, (z0 + z1) / 2, hz ? L : 1, H, hz ? 1 : L, C.stone, { ao: 0.7, solid: true }); merlons(c, x0, z0, x1, z1, H, 0.6, 0.85, 1.6, C.stone); };
  W(94, -533.5, 157.5, -533.5); W(94, -604, 94, -565); W(94, -555, 94, -534); W(157.5, -604, 157.5, -534); W(94, -604, 101, -604); W(148, -604, 157.5, -604);
  archWall(c, 'sandstone', 94, 0, -560, -PI / 2, 10, 7.6, 1.6, 6, 5.6, 2.5, C.stone, { trim: C.trim });
  c.at(94, 0, -560, -PI / 2, () => { merlons(c, -5, 0, 5, 0, 7.6, 0.6, 1, 1.6, C.stone); signBoard(c, 's_barracks', 0, 5.95, 0.95, 4.6); for (const s of [-1, 1]) { dualBanner(c, s * 4, 5.6, 1, 1.3, 0, 'b_king', 0.25); brazier(c, s * 5.6, 0, 2, 1); } });
  for (const [x, z] of [[94, -533.5], [157.5, -533.5], [157.5, -604], [94, -604]]) {
    c.box('sandstone', x, 0, z, 4.4, 9, 4.4, shade(C.stone, 0.97), { ao: 0.7, taper: 0.25, solid: true }); c.box('sandstone', x, 9, z, 4.8, 0.4, 4.8, C.trim, { bottom: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box('wood', x + sx * 1.9, 9.4, z + sz * 1.9, 0.26, 2.6, 0.26, C.woodDark); for (let k = 0; k < 4; k++) c.at(x, 9.4, z, (k * PI) / 2, () => c.box('wood', 0, 0.5, 1.95, 3.8, 0.5, 0.1, C.wood, { bottom: true }));
    c.lathe('glaze', x, 12, z, [[3.9, 0], [3.9, 0.15], [0, 2.3]], 4, C.orange, { sharp: true, colAt: (_a, t) => (t < 0.1 ? C.trim : 0xc9601c) }); lantern(c, x, 11.4, z, 1.4, true); c.put('kebab', x, 13.6, z, { s: 1.8 });
  }
  ring(c, 120, 0.05, -560, 0, 9, 0xd8b078, 'ground'); ring(c, 120, 0.06, -560, 8.6, 9.2, 0xe9d4aa); ring(c, 120, 0.055, -560, 4, 4.2, 0xa9512c);
  // practice dummies: each wears a red neckerchief, which is a little pointed
  for (const [x, z] of [[112, -549], [120, -547], [128, -549], [112, -571.5], [128, -571.5]]) c.at(x, 0, z, r() * 6, () => { c.rod('wood', [0, 0, 0], [0, 1.9, 0], 0.07, C.wood); c.rod('wood', [-0.65, 1.3, 0], [0.65, 1.3, 0], 0.05, C.wood); c.lathe('plain', 0, 0.7, 0, [[0.16, 0], [0.3, 0.2], [0.3, 0.6], [0.14, 0.78]], 9, 0xd9b770, { lobes: 5, lobe: 0.05 }); c.ball('plain', 0, 1.72, 0, 0.22, 0xe7b3a4, 1, 9); for (const s of [-1, 1]) c.rod('plain', [s * 0.1, 1.86, 0], [s * 0.2, 2.06, 0], 0.06, 0xe7b3a4, 4, 0.01); c.ball('plain', 0, 1.7, 0.2, 0.08, 0xd98a80, 0.8, 6); c.lathe('fabric', 0, 1.42, 0, [[0.26, 0], [0.19, 0.12]], 9, C.red); c.solidCyl(0, 0, 0.3, 0, 1.9); });
  for (let i = 0; i < 5; i++) { rack(c, 103 + i * 3.4, -535.2, 0, r); } for (let i = 0; i < 4; i++) rack(c, 95.2, -570 - i * 3.6, PI / 2, r);
  // archery butts: round flatbreads
  for (let i = 0; i < 4; i++) c.at(155, 0, -552 - i * 7, -PI / 2, () => { c.rod('wood', [-0.6, 0, -0.5], [0, 2, 0], 0.06, C.wood); c.rod('wood', [0.6, 0, -0.5], [0, 2, 0], 0.06, C.wood); const d = (R: number, z: number, col: Col) => { const p: [number, number][] = []; for (let k = 0; k < 20; k++) p.push([Math.cos((k / 20) * 6.283) * R, Math.sin((k / 20) * 6.283) * R]); c.extrude('plain', p, null, 0, 1.45, z, 0.06, col); }; d(0.85, 0.05, 0xe0b878); d(0.6, 0.09, C.orange); d(0.36, 0.13, 0xe0b878); d(0.15, 0.17, C.red); for (let k = 0; k < 3; k++) c.put('kebab', Math.sin(k * 2) * 0.3, 1.45 + Math.cos(k * 2) * 0.3, 1.5, { rx: -PI / 2 + 0.05, s: 0.9 }); c.solid(0, 0, 1.6, 0.6, 0, 2.2); });
  sauceBarrels(c, 98, -539.5, 0.9);
  // mess table and the tea tent
  for (let i = 0; i < 2; i++) c.at(146, 0, -575 - i * 6, 0, () => { c.box('wood', 0, 0.72, 0, 5, 0.1, 1, C.wood, { bottom: true }); for (const s of [-2, 2]) c.box('wood', s, 0, 0, 0.16, 0.72, 0.8, C.woodDark); for (const s of [-1, 1]) c.box('wood', 0, 0.4, s * 0.95, 5, 0.08, 0.34, C.wood, { bottom: true }); c.solid(0, 0, 5, 1, 0, 0.82); for (let k = 0; k < 7; k++) c.put(k % 2 ? 'bread' : 'pot', -2 + k * 0.65, 0.82, 0.1 * Math.sin(k * 3), { s: k % 2 ? 1 : 0.4, col: k % 2 ? 0xd9a05a : C.clay }); });
  tent(c, 148, -589, 3.2, C.orange, C.cream);
  lampPost(c, 104, -590.5, true); lampPost(c, 140, -540, true); statue(c, 142, -560, -PI / 2, 1.4);
  for (let i = 0; i < 4; i++) c.at(106 + i * 11.5, 0, -594.9, 0, () => dualBanner(c, 0, 6.2, 0.4, 1.2, 0, i % 2 ? 'b_king' : 'b_kebab', 0.25, 3.2));
}
/** Round striped tent with a skewer for a pole. */
export function tent(c: City, x: number, z: number, r: number, a: Col, b: Col, solid = true) {
  const st = (k: number) => (Math.floor(k * 16) % 2 ? a : b);
  c.lathe('fabric', x, 0, z, [[r, 0], [r * 0.97, 1.9], [r * 1.12, 1.95], [r * 1.12, 2.1], [r * 0.5, 3.3], [r * 0.12, 4.3], [0, 4.4]], 32, a, { colAt: (k) => st(Math.min(k, 0.999)), ao: 0.72 });
  for (let i = 0; i < 32; i++) { const t = ((i + 0.5) / 32) * 2 * PI; c.at(x + Math.sin(t) * r * 1.12, 1.62, z + Math.cos(t) * r * 1.12, t, () => c.quad('fabric', [-r * 0.1, 0, 0], [r * 0.1, 0, 0], [r * 0.11, 0.4, 0], [-r * 0.11, 0.4, 0], [0, 0, 0.3, 0.3], Math.floor(i / 2) % 2 ? b : a, 1, 1, [0.1, 0.1, 0, 0])); }
  c.box('plain', x, 0, z + r * 0.99, r * 0.55, 1.75, 0.05, 0x24170f); for (const s of [-1, 1]) c.quad('fabric', [x + s * r * 0.28 - 0.25, 0, z + r * 1.03], [x + s * r * 0.28 + 0.25, 0, z + r * 1.01], [x + s * r * 0.3 + 0.1, 1.85, z + r], [x + s * r * 0.3 - 0.1, 1.85, z + r], [0, 0, 0.5, 1.8], b);
  c.put('kebab', x, 4.1, z, { s: 1.1 }); for (let i = 0; i < 8; i++) { const t = (i / 8) * 2 * PI + 0.4; c.rod('plain', [x + Math.sin(t) * r * 1.1, 2, z + Math.cos(t) * r * 1.1], [x + Math.sin(t) * r * 1.55, 0, z + Math.cos(t) * r * 1.55], 0.018, 0xc9b184, 3); }
  if (solid) c.solidCyl(x, z, r, 0, 2.2);
}

/* ───────── the Kneeling Camel ───────── */
function inn(c: City) {
  const r = rng(47), col = 0xe0bc8a;
  const W = (x: number, z: number, sx: number, sz: number, h: number) => c.box('plaster', x, 0, z, sx, h, sz, col, { ao: 0.7, solid: true });
  W(121.5, -449, 1, 12, 5.4); W(121.5, -427.5, 1, 13, 5.4); W(158, -438, 1, 34, 5.4); W(140, -421.4, 37, 0.9, 5.4); W(124.5, -454.6, 7, 0.9, 5.4); W(154.5, -454.6, 7, 0.9, 5.4);
  archWall(c, 'sandstone', 121.5, 0, -438.5, -PI / 2, 9, 7.4, 1.4, 5.2, 5.4, 2.4, C.stone, { trim: C.trim });
  c.at(121.5, 0, -438.5, -PI / 2, () => { merlons(c, -4.5, 0, 4.5, 0, 7.4, 0.5, 0.9, 1.5, C.stone); signBoard(c, 's_inn', 0, 5.7, 0.85, 4.2); });
  // arcades on two sides
  for (let i = 0; i < 8; i++) { const x = 125.5 + i * 4.2; archWall(c, 'sandstone', x, 0, -425.4, 0, 4.2, 4.4, 0.5, 3.4, 3.7, 1.7, C.stonePale, { trim: undefined, solid: false }); c.solid(x - 2.1, -425.4, 0.7, 0.5, 0, 4.4); }
  for (let i = 0; i < 5; i++) { const z = -445.6 + i * 4.2; archWall(c, 'sandstone', 153.6, 0, z, -PI / 2, 4.2, 4.4, 0.5, 3.4, 3.7, 1.7, C.stonePale, { solid: false }); c.solid(153.6, z - 2.1, 0.5, 0.7, 0, 4.4); }
  c.box('plaster', 140, 4.4, -423.4, 36, 0.3, 4.4, col, { bottom: true, solid: true }); c.box('plaster', 155.7, 4.4, -438, 4.6, 0.3, 24, col, { bottom: true, solid: true });
  pool(c, 140, -438.5, 3, 3); c.ctx.world.placeTree('kebab', 'palm', 133.5, -444, 1, 1); c.ctx.world.placeTree('kebab', 'palm', 147, -444.5, 0.9, 2);
  hayCart(c, 150, -427 - 3.4, 0.1);
  signBoard(c, 's_camel', 136, 1.5, -446.6, 2.6); for (const s of [-1, 1]) c.rod('wood', [136 + s, 0, -446.6], [136 + s, 1.5, -446.6], 0.06, C.woodDark, 5); c.solid(136, -446.6, 2.2, 0.2, 0, 2.2);
  c.box('sandstone', 138, 0, -438, 0.01, 0.01, 0.01, C.stone); c.put('stool', 138, 0, -435.4); c.put('tableLow', 131, 0, -430.6); for (let i = 0; i < 3; i++) c.put('cushion', 131 + Math.sin(i * 2.1 + 2) * 1.2, 0, -430.6 + Math.cos(i * 2.1 + 2) * 1.2, { col: [C.red, C.teal, C.orange][i], yaw: i }); c.put('teapot', 131, 0.42, -430.6); rug(c, 'c_red', 131, 0.02, -430.6, 2.2);
  for (let i = 0; i < 4; i++) c.box('wood', 155.7, 0, -449 + i * 5.4, 4, 1.3, 0.14, C.woodDark, { solid: true });
  for (let i = 0; i < 5; i++) c.put('hay', 156.6, 0, -446.5 + i * 4.6, { s: 0.6, yaw: i });
  for (let i = 0; i < 6; i++) lantern(c, 127 + i * 5.2, 4.2, -423.6, 1, i % 3 === 1); potCluster(c, 124, -447, r, 4); potCluster(c, 124, -431, r, 3); wallLamp(c, 0, -50, 0);
}

/* ───────── odds and ends everywhere ───────── */
function wallLane(c: City) {
  const r = rng(13);
  sauceBarrels(c, -85.8, -498, PI / 2);
  for (let i = 0; i < 20; i++) { const x = r.range(-76, 155), z = -413.9; if ((x > -6 && x < 17) || (x > 22 && x < 85)) continue; r.chance(0.5) ? potCluster(c, x, z, r, 3) : c.put('crate', x, 0, z, { yaw: r() }); }
  for (let i = 0; i < 14; i++) { const z = r.range(-600, -425), x = r.chance(0.5) ? -86.6 : 166.6; if (z > -462 && z < -434 || Math.abs(z + 498) < 4) continue; c.put(r.pick(['crate', 'barrel', 'sack'] as const), x, 0, z, { yaw: r() * 3 }); }
  for (const z of [-425, -470, -515]) lampPost(c, 158.6 + 1.2, z, z === -470);
  for (const [x, z] of [[-60, -415], [-30, -415], [110, -415], [140, -415]]) lampPost(c, x, z, true);
  for (const [x, z] of [[-50, -528.9], [64, -527], [102, -526], [140, -528.5], [-80.6, -470], [-80.6, -520]]) lampPost(c, x, z, true);
}

/** Everything that only appears once the sisters have won, apart from the banners and sheets. */
function victory(c: City) {
  c.layer('free', () => {
    // the neckerchief, tied round the great spit
    c.lathe('fabric', 40, 47.5, -617.8, [[7.5, 0], [8.0, 0.8], [7.9, 1.9], [7.4, 2.6]], 36, C.red, { lobes: 12, lobe: 0.02 });
    c.ball('fabric', 40, 48.9, -609.9, 1.1, 0xc4302a, 0.9, 10);
    for (const s of [-1, 1]) { c.quad('fabric', [40 + s * 2.4 - 1.1, 42.6, -608.4], [40 + s * 2.4 + 1.1, 42.9, -608.5], [40 + s * 0.5 + 0.4, 48.8, -609.3], [40 + s * 0.5 - 0.4, 48.8, -609.3], [0, 0, 2, 6], C.red, 1, 1, [0.5, 0.5, 0, 0]); }
    signBoard(c, 's_free', 40, 9.6, -403.55, 6); signBoard(c, 's_free', 40, 2.5, -599.4 + 1.2, 2.6);
    for (const [x, z] of [[30, -474], [50, -474], [34, -462], [46, -462]]) { rug(c, x < 40 ? 'c_red' : 'c_blue', x, 0.05, z, 2.2, 0.2); c.put('tableLow', x, 0, z); c.put('teapot', x, 0.42, z); for (let i = 0; i < 4; i++) c.put('cushion', x + Math.sin(i * 1.57 + 0.6) * 1.25, 0, z + Math.cos(i * 1.57 + 0.6) * 1.25, { yaw: i, col: [C.red, C.cream, C.teal, 0xeda29a][i] }); }
  });
  for (let i = 0; i < 5; i++) { const a = -430 - i * 7; bunting(c, [33, 7.5, a], [48, 7.5, a + 3], 1.4); }
}

export function buildDistricts(c: City) {
  bazaar(c); spiceSquare(c); hideout(c); wellSquare(c); baths(c); gardens(c); foundry(c); barracks(c); inn(c); wallLane(c); victory(c);
}
