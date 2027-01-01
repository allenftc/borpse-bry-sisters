import * as THREE from 'three';
import { addLight, onTick } from '../kit/anim';
import { rng, shade, type City, type Surf } from './b';
import { archRing, archWall, brazier, C, crest, door, dualBanner, kebabSpike, lantern, merlons, onionDome, signBoard, skewerColumn, windowArch } from './pieces';
import { bunting, lampPost, medallion, ring, statue } from './streets';

const PI = Math.PI;
/** Terrace floor above the plateau. */
const TY = 5;
/** Where the Kebab King sits, world coordinates. */
export const THRONE_SEAT = { x: 40, y: 32.05, z: -598.1, yaw: 0 };

/* ───────── arena ───────── */
const AX = 40, AZ = -566;
function arena(c: City) {
  c.at(AX, 0, AZ, 0, () => {
    ring(c, 0, 0.05, 0, 0, 28.2, 0xdcb57e, 'ground', 64);
    ring(c, 0, 0.06, 0, 25.4, 26.8, 0xffffff, 'inlay', 72);
    ring(c, 0, 0.06, 0, 26.8, 28.4, 0xe9d4aa, 'slab', 72);
    for (const r of [9, 17]) ring(c, 0, 0.06, 0, r, r + 0.5, 0xa9512c, 'slab', 64);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; c.at(Math.sin(a) * 13.2, 0.062, Math.cos(a) * 13.2, a, () => c.quad('slab', [-0.22, 0, 3.7], [0.22, 0, 3.7], [0.22, 0, -3.7], [-0.22, 0, -3.7], [0, 0, 0.4, 7], 0xa9512c)); }
    medallion(c, 0, 0.07, 0, 6);
  });
  // spectators' galleries: four arcs with ways in from the west, east, south and the palace
  const D = PI / 180;
  const arcs: [number, number][] = [[50, 83], [97, 144], [216, 263], [277, 310]];
  const pos = (a: number, r: number): [number, number] => [AX + Math.sin(a) * r, AZ - Math.cos(a) * r];
  arcs.forEach(([a0, a1], k) => {
    const n = Math.round((a1 - a0) / 8), st = ((a1 - a0) / n) * D;
    for (let i = 0; i < n; i++) {
      const a = a0 * D + st * (i + 0.5);
      const [x, z] = pos(a, 0), yaw = PI - a;
      // frame: local +z points away from the centre of the arena
      c.at(x, 0, z, yaw, () => {
        const wid = (r: number) => 2 * r * Math.tan(st / 2) + 0.06;
        c.box('sandstone', 0, 0, 28.25, wid(28.5), 1.5, 0.5, C.stonePale, { ao: 0.75 });
        c.at(0, 0, 28, PI, () => c.quad('mosaic', [-wid(28) / 2 + 0.25, 0.35, 0.02], [wid(28) / 2 - 0.25, 0.35, 0.02], [wid(28) / 2 - 0.25, 1.2, 0.02], [-wid(28) / 2 + 0.25, 1.2, 0.02], [0, 0.35, wid(28), 1.2], 0xffffff));
        c.box('sandstone', 0, 1.5, 28.25, wid(28.6), 0.14, 0.7, C.trim, { bottom: true });
        c.solid(0, 28.25, wid(28.5), 0.5, 0, 2.6);
        for (let t = 0; t < 4; t++) {
          const r = 29.3 + t * 1.45, h = 0.6 + t * 0.62;
          c.box('sandstone', 0, 0, r, wid(r + 0.7), h, 1.5, shade(C.stone, 0.95 + t * 0.02), { ao: 0.9 });
          c.box('wood', 0, h, r + 0.35, wid(r) - 0.1, 0.09, 0.6, C.wood, { bottom: true });
          c.solid(0, r, wid(r + 0.7), 1.5, 0, h);
          if ((i + t) % 2) for (let j = 0; j < 2; j++) c.put('cushion', (j - 0.5) * 1.5, h + 0.09, r + 0.35, { s: 0.8, yaw: j + i, col: [C.orange, C.red, 0x1f7f80, 0xd9a02c][(i + j + t) % 4] });
        }
        // back arcade and shade
        const R = 35.4;
        c.box('sandstone', 0, 0, R, wid(36), 3.2, 1, C.stone, { ao: 0.72 });
        c.solid(0, R, wid(36), 1, 0, 7.4);
        archWall(c, 'sandstone', 0, 3.2, R, PI, wid(36), 4.2, 0.9, wid(36) - 1.3, 3.5, 1.7, C.stonePale, { solid: false });
        c.at(0, 0, 35.9, 0, () => { if (i % 2) windowArch(c, 0, 0.9, 0, 0.9, 1.6, C.trim, rng(i + 2), 'lattice'); });
        c.box('sandstone', 0, 7.4, R, wid(36.2), 0.35, 1.3, C.trim, { bottom: true });
        merlons(c, -wid(36) / 2, R + 0.3, wid(36) / 2, R + 0.3, 7.75, 0.4, 0.8, 1.5, C.stone);
        const w = wid(36), w1 = wid(29.5);
        c.cloth([-w / 2, 7.4, 34.9], [w / 2, 7.4, 34.9], [w1 / 2, 5.9, 29.4], [-w1 / 2, 5.9, 29.4], 0.3, C.orange, C.cream, 4, 5);
        for (let j = 0; j < 4; j++) { const u = -w1 / 2 + (w1 * j) / 4; c.quad('fabric', [u + w1 / 4, 5.45, 29.4], [u, 5.45, 29.4], [u, 5.9, 29.4], [u + w1 / 4, 5.9, 29.4], [0, 0, 0.6, 0.5], j % 2 ? C.orange : C.cream, 1, 1, [0.1, 0.1, 0, 0]); }
      });
      // poles at the joints
      const e = a0 * D + st * i, [px, pz] = pos(e, 29.45);
      c.rod('gold', [px, 1.5, pz], [px, 6.2, pz], 0.07, C.gold, 6); c.ball('gold', px, 6.3, pz, 0.16, C.gold, 1, 6);
      if (i === 0) for (const q of [a0, a1]) endPylon(c, pos(q * D, 32), PI - q * D, k);
    }
  });
  for (const q of [90, 270]) { const [x, z] = pos(q * D, 32); c.at(x, 0, z, PI - q * D, () => { for (const s of [-1, 1]) { c.at(0, 0, 0, 0, () => brazier(c, s * 2.6, 0, 5.4, 1, s > 0)); } archWall(c, 'sandstone', 0, 0, 3.4, 0, 7.4, 8.2, 1.2, 5, 6, 2.6, C.stonePale, { trim: C.trim }); merlons(c, -3.6, 3.4, 3.6, 3.4, 8.2, 0.5, 1, 1.4, C.stone); c.at(0, 7.0, 4.05, 0, () => crest(c, 0, 0, 0, 0.62)); }); }
}
function endPylon(c: City, p: [number, number], yaw: number, k: number) {
  c.at(p[0], 0, p[1], yaw, () => {
    c.box('sandstone', 0, 0, 0, 0.7, 4.6, 8.2, C.stone, { ao: 0.72, solid: true });
    c.box('sandstone', 0, 4.6, 0, 1, 0.3, 8.5, C.trim, { bottom: true });
    c.box('sandstone', 0, 0, -3.7, 1.5, 6.8, 1.5, C.stonePale, { ao: 0.72, solid: true });
    c.box('sandstone', 0, 6.8, -3.7, 1.9, 0.4, 1.9, C.trim, { bottom: true });
    kebabSpike(c, 0, 7.2, -3.7, 0.62, rng(k + 3), 4);
  });
}

/* ───────── ceremonial steps between forecourt and arena ───────── */
function propylon(c: City) {
  const h = 2.4;
  c.box('sandstone', 40, 0, -530, 32, h, 12, C.stone, { ao: 0.78, solid: true });
  c.quad('slab', [24, h + 0.01, -524], [56, h + 0.01, -524], [56, h + 0.01, -536], [24, h + 0.01, -536], [0, 0, 32, 12], 0xe9d4aa);
  c.stairs('sandstone', 40, -519.5, 27, 9, 0, h, PI, C.stonePale);
  c.stairs('sandstone', 40, -538.4, 22, 4.8, 0, h, 0, C.stonePale);
  for (const s of [-1, 1]) {
    c.box('sandstone', 40 + s * 14.25, 0, -520, 1.5, 1.5, 8, C.stonePale, { ao: 0.75, solid: true }); c.box('sandstone', 40 + s * 14.25, 1.5, -520, 1.8, 0.2, 8.2, C.trim, { bottom: true });
    c.box('sandstone', 40 + s * 15.75, h, -530, 0.5, 0.95, 12, C.stone, { solid: true });
    brazier(c, 40 + s * 14.25, 1.7, -517, 1.3);
    statue(c, 40 + s * 21.5, -519, s * -0.25, 1.9, 2.6);
  }
  // three ways through
  const z = -530, T = 3;
  archWall(c, 'sandstone', 40, h, z, 0, 12.5, 12.6, T, 7.6, 8.6, 3.8, C.stone, { trim: C.trim });
  for (const s of [-1, 1]) archWall(c, 'sandstone', 40 + s * 10.9, h, z, 0, 9.3, 9.4, T - 0.5, 4.4, 6, 2.5, C.stone, { trim: C.trim });
  for (const f of [0, PI]) c.at(40, h, z, f, () => {
    for (const s of [-1, 1]) { skewerColumn(c, s * 5.25, 0, 2.15, 11, 0.52, { surf: 'glaze', painted: true, seg: 14 }); skewerColumn(c, s * 15, 0, 1.7, 8.4, 0.4, { surf: 'glaze', painted: true, seg: 12 }); }
    c.extrude('mosaic', [[-4.7, 5.6], [-4.3, 5.6], [-3.9, 6.8], [-2.6, 8.3], [0, 9.3], [2.6, 8.3], [3.9, 6.8], [4.3, 5.6], [4.7, 5.6], [4.7, 10.8], [-4.7, 10.8]], null, 0, 0, T / 2, 0.08, 0xffffff);
    c.box('sandstone', 0, 11, T / 2 + 0.2, 13, 0.5, 1.5, C.trim, { bottom: true });
    for (const s of [-1, 1]) { c.box('sandstone', s * 10.9, 8.5, T / 2, 9.6, 0.4, 1.1, C.trim, { bottom: true }); dualBanner(c, s * 10.9, 8.2, T / 2 + 0.45, 1, 0, 'b_kebab', 0.25, 1.6); }
    crest(c, 0, 10.05, T / 2 + 0.15, 0.95);
    dualBanner(c, -5.25, 10.5, 3, 1.5, 0, 'b_king', 0.35, 5); dualBanner(c, 5.25, 10.5, 3, 1.5, 0, 'b_king', 0.35, 5);
  });
  merlons(c, 34, z, 46, z, h + 12.6, 0.8, 1.3, 1.9, C.stone);
  for (const s of [-1, 1]) { merlons(c, 40 + s * 15.4, z, 40 + s * 6.5, z, h + 9.4, 0.7, 1.1, 1.7, C.stone); kebabSpike(c, 40 + s * 5.6, h + 12.6, z, 0.85, rng(40 + s), 5); }
}

/* ───────── palace ───────── */
function throne(c: City) {
  // dais
  c.box('sandstone', 40, 0, -598.1, 17, 1.35, 5.8, C.stonePale, { ao: 0.75, solid: true });
  c.quad('inlay', [32, 1.37, -595.4], [48, 1.37, -595.4], [48, 1.37, -601], [32, 1.37, -601], [0, 0, 16, 5.6], 0xffffff);
  c.stairs('sandstone', 40, -594.0, 9, 2.4, 0, 1.35, PI, C.stonePale);
  c.quad('carpet', [38.6, 1.385, -595.2], [41.4, 1.385, -595.2], [41.4, 1.385, -597.6], [38.6, 1.385, -597.6], [0.01, 0.01, 0.02, 0.02], 0xb3261e);
  c.at(40, 1.35, -598.9, 0, () => {
    c.box('gold', 0, 0, 0.1, 3.2, 0.35, 2.4, 0xd9a441);
    c.box('gold', 0, 0.35, 0.25, 2.4, 0.45, 1.7, C.gold); c.box('fabric', 0, 0.8, 0.3, 2, 0.16, 1.5, 0x9c1f1a);
    for (const s of [-1, 1]) { c.box('gold', s * 1.3, 0.35, 0.25, 0.42, 1.15, 1.9, C.gold); c.lathe('meat', s * 1.3, 1.5, 1.05, [[0, 0], [0.26, 0.05], [0.32, 0.25], [0.24, 0.46], [0, 0.5]], 10, 0xffffff, { lobes: 4, lobe: 0.08 }); c.ball('gold', s * 1.3, 2.05, 1.05, 0.1, C.gold); }
    c.box('gold', 0, 0.35, -0.7, 2.9, 3.4, 0.3, 0xd9a441); c.box('fabric', 0, 0.9, -0.52, 2.2, 2.5, 0.12, 0x9c1f1a);
    for (let i = 0; i < 12; i++) c.ball('gold', -0.75 + (i % 4) * 0.5, 1.35 + Math.floor(i / 4) * 0.75, -0.45, 0.06, C.gold, 1, 5);
    crest(c, 0, 4.15, -0.75, 0.75);
    // a fan of giant skewers and gilded forks
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.24, L = 7.2 - Math.abs(i) * 0.35, X = Math.sin(a), Y = Math.cos(a), P = (t: number): [number, number, number] => [X * t, 0.8 + Y * t, -1.05 - Math.abs(i) * 0.02];
      if (i % 2) {
        c.rod('gold', P(0.5), P(L - 1.4), 0.085, C.gold, 6);
        for (const t of [-0.3, 0, 0.3]) { const q = P(L - 1.45), e = P(L); c.rod('gold', [q[0] + Y * t, q[1] - X * t, q[2]], [e[0] + Y * t, e[1] - X * t, e[2]], 0.055, C.gold, 5, 0.015); }
        const q = P(L - 1.45); c.rod('gold', [q[0] - Y * 0.34, q[1] + X * 0.34, q[2]], [q[0] + Y * 0.34, q[1] - X * 0.34, q[2]], 0.07, C.gold, 5);
      } else {
        c.rod('gold', P(0.5), P(L), 0.055, C.gold, 5, 0.01);
        for (let j = 0; j < 6; j++) { const p = P(2.9 + j * 0.58), k = j % 3; c.ball(k ? 'glaze' : 'meat', p[0], p[1], p[2], k ? 0.27 : 0.33, k === 1 ? C.onion : k === 2 ? (i % 4 ? C.pepper : C.tomato) : 0xffffff, 0.9, 9); }
      }
    }
    c.solid(0, -0.3, 3.2, 1.6, 0, 4.2);
  });
  for (const s of [-1, 1]) { brazier(c, 40 + s * 6.6, 1.35, -596.6, 1.15); c.box('sandstone', 40 + s * 7.9, 1.35, -598.1, 0.6, 1, 5.6, C.stonePale, { solid: true }); }
}

function palaceBody(c: City) {
  const z0 = -626.6, zf = -609, D = zf - z0, cz = (z0 + zf) / 2;
  const block = (x0: number, x1: number, h: number, surf: Surf, col: number) => {
    const W = x1 - x0, cx = (x0 + x1) / 2;
    c.box(surf, cx, TY, cz, W, h, D, col, { ao: 0.82 });
    c.solid(cx, cz, W, D, 0, TY + h);
    c.box('sandstone', cx, TY, cz, W + 0.4, 0.7, D + 0.4, C.stone, { ao: 0.8 });
    c.box('mosaic', cx, TY + h - 1.7, cz, W + 0.1, 1.1, D + 0.1, 0xffffff, { skip: 'tb' });
    c.box('sandstone', cx, TY + h - 0.5, cz, W + 0.8, 0.5, D + 0.8, C.trim, { bottom: true });
    merlons(c, x0, zf, x1, zf, TY + h, 0.4, 0.95, 1.35, C.stonePale); merlons(c, x1, z0, x0, z0, TY + h, 0.4, 0.95, 1.35, C.stonePale);
    merlons(c, x0, z0, x0, zf, TY + h, 0.4, 0.95, 1.35, C.stonePale); merlons(c, x1, zf, x1, z0, TY + h, 0.4, 0.95, 1.35, C.stonePale);
  };
  const r = rng(21);
  block(23, 57, 17.5, 'sandstone', C.stonePale);
  for (const s of [-1, 1]) {
    block(...(s < 0 ? [9, 23] : [57, 71]) as [number, number], 11.5, 'plaster', 0xf3dfb8);
    block(...(s < 0 ? [-4, 9] : [71, 84]) as [number, number], 14.5, 'sandstone', C.stonePale);
    const px = 40 + s * 37.5;
    c.cyl('sandstone', px, TY + 14.5, cz, 5.6, 5.4, 2.8, 24, C.stonePale);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; c.at(px + Math.sin(a) * 5.5, TY + 15, cz + Math.cos(a) * 5.5, a, () => windowArch(c, 0, 0, 0, 0.9, 1.7, C.trim, r, 'glow')); }
    onionDome(c, px, TY + 17.3, cz, 5.3, 'red', 32);
    for (const [dx, dz] of [[-5, 7.3], [5, 7.3], [-5, -7.3], [5, -7.3]]) { c.cyl('sandstone', px + dx, TY + 14.5, cz + dz, 0.8, 0.75, 2.6, 10, C.stonePale); onionDome(c, px + dx, TY + 17.1, cz + dz, 0.95, 'gold', 12); }
    // front windows of wing and pavilion
    c.at(0, TY, zf, 0, () => {
      for (const x of [-2, 2, 6]) { const X = s < 0 ? x + 0.5 : 80 - x - 0.5; windowArch(c, X, 7.8, 0, 1.5, 3, C.trim, r, 'glow'); windowArch(c, X, 1.4, 0, 1.3, 2.6, C.trim, r, 'lattice'); }
      for (let i = 0; i < 4; i++) { const X = 40 - s * 0 + s * (18.9 + i * 3.45); windowArch(c, X, 6.8, 0, 1.1, 2.1, C.trim, r, 'glow'); }
      // loggia in front of the wing
      for (let i = 0; i < 4; i++) { const X = 40 + s * (18.75 + i * 3.5); archWall(c, 'sandstone', X, 2.9, 2.6, 0, 3.5, 2.6, 0.45, 2.85, 1.9, 1.5, C.stonePale, { solid: false }); door(c, X, 0, 0, 1.3, 2.6, C.trim, 0x3c7077); lantern(c, X, 4.3, 1.4, 1, i === 1); }
      for (let i = 0; i < 5; i++) skewerColumn(c, 40 + s * (17 + i * 3.5), 0, 2.6, 2.95, 0.24, { col: C.stonePale, seg: 9 });
      c.box('glaze', 40 + s * 24, 5.5, 1.45, 14.2, 0.3, 3.1, 0x2b8a8a, { bottom: true, solid: true });
      dualBanner(c, 40 + s * 37.5, 14, 0.5, 2, 0, 'b_king', 0.25, 5.4);
    });
  }
  // great portal
  c.at(40, TY, zf, 0, () => {
    const W = 15, H = 21.5, P = 2.2;
    for (const s of [-1, 1]) { c.box('sandstone', s * (W / 2 - 1.35), 0, P / 2, 2.7, H, P, C.stonePale, { ao: 0.82, solid: true }); skewerColumn(c, s * (W / 2 - 1.35), 0, P + 0.75, 15.5, 0.62, { surf: 'glaze', painted: true, seg: 14 }); }
    archWall(c, 'sandstone', 0, 0, P / 2, 0, 9.7, H, P - 0.1, 8.4, 14, 5.6, C.stonePale, { solid: false, trim: C.trim });
    c.extrude('mosaic', [[-4.85, 9], [-4.55, 9], [-4.1, 11], [-2.6, 13.3], [0, 14.7], [2.6, 13.3], [4.1, 11], [4.55, 9], [4.85, 9], [4.85, 19], [-4.85, 19]], null, 0, 0, P + 0.02, 0.06, 0xffffff);
    archRing(c, 'gold', 0, 0, P, 8.8, 14.3, 5.8, 0.22, 0.16, C.gold);
    c.quad('mosaic', [-4.2, 0, 0.05], [4.2, 0, 0.05], [4.2, 14, 0.05], [-4.2, 14, 0.05], [0, 0, 8.4, 14], 0xe8dcc4, 0.75, 0.55);
    door(c, 0, 0, 0.1, 4.4, 7.4, C.trim, 0xa86a2c);
    for (const s of [-1, 1]) { c.rod('gold', [s * 0.35, 1.4, 0.35], [s * 0.35, 4.4, 0.35], 0.06, C.gold, 6); for (let i = 0; i < 4; i++) c.ball(i % 2 ? 'glaze' : 'meat', s * 0.35, 1.9 + i * 0.5, 0.35, 0.19, i % 2 ? C.tomato : 0xffffff, 1, 8); }
    signBoard(c, 's_palace', 0, 8.6, 0.25, 5);
    c.box('sandstone', 0, H, P / 2, W + 1, 0.7, P + 1.2, C.trim, { bottom: true });
    merlons(c, -W / 2, P / 2, W / 2, P / 2, H + 0.7, 0.6, 1.4, 1.9, C.stonePale);
    crest(c, 0, 17, P + 0.1, 1.7);
    for (const s of [-1, 1]) { dualBanner(c, s * 11.8, 15, 0.6, 3, 0, 'b_king', 0.3, 9); for (const y of [2, 7.6]) windowArch(c, s * 15.6, y, 0, 1.2, 2.5, C.trim, r, 'glow'); }
    lantern(c, 0, 12.8, 1.2, 2.4, true);
  });
  // corner spires
  for (const sx of [-1, 1]) for (const sz of [0, 1]) {
    const x = 40 + sx * 17.3, z = sz ? zf + 0.3 : z0 + 0.5;
    c.lathe('sandstone', x, TY, z, [[1.9, 0], [1.75, 12], [1.55, 24], [1.55, 26]], 14, C.stonePale, { ao: 0.85 });
    for (const y of [17.5, 24]) { c.lathe('sandstone', x, TY + y, z, [[1.6, 0], [2.5, 0.9], [2.5, 1.5], [2.2, 1.5], [2.2, 1], [1.6, 1]], 14, C.trim, { sharp: true }); c.lathe('mosaic', x, TY + y - 1.2, z, [[1.68, 0], [1.64, 1.1]], 14, 0xffffff); }
    onionDome(c, x, TY + 26, z, 1.75, 'teal', 16); c.solidCyl(x, z, 1.9, 0, TY + 26);
    kebabSpike(c, x, TY + 29.2, z, 0.75, rng(sx + sz * 3 + 9), 5);
  }
  // drum under the great spit
  const by = TY + 17.5;
  c.lathe('sandstone', 40, by, cz, [[9.6, 0], [9.6, 0.8], [8.8, 0.8], [8.7, 4.6], [9.4, 5], [9.4, 5.6], [0, 5.6]], 40, C.stonePale, { sharp: true });
  c.lathe('mosaic', 40, by + 3.5, cz, [[8.78, 0], [8.78, 1.05]], 40, 0xffffff);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; c.at(40 + Math.sin(a) * 8.72, by + 1.1, cz + Math.cos(a) * 8.72, a, () => windowArch(c, 0, 0, 0, 1.1, 2.1, C.trim, r, 'glow')); }
  // three burner pylons that roast it
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * PI + PI / 3;
    c.at(40 + Math.sin(a) * 8.6, by + 5.6, cz + Math.cos(a) * 8.6, a, () => {
      c.box('gold', 0, 0, 0, 1.9, 21, 0.7, 0xc98f3a, { taper: 0.15 });
      for (let k = 0; k < 9; k++) { c.box('ember', 0, 1.3 + k * 2.1, -0.36, 1.3, 1.5, 0.12, 0xff9a4a); c.box('metal', 0, 2.95 + k * 2.1, -0.4, 1.5, 0.16, 0.2, C.iron, { bottom: true }); }
      onionDome(c, 0, 21, 0, 0.7, 'gold', 12);
    });
  }
}

/** The landmark: a döner the size of a lighthouse, forever turning on a gilded spit. */
function spit(c: City, group: THREE.Object3D, mats: Record<Surf, THREE.Material>) {
  const H = 23, r = rng(77);
  const prof: [number, number][] = [[0, 0], [3.6, 0.1], [4.6, 0.7]];
  for (let i = 0; i <= 22; i++) { const t = i / 22; prof.push([4.7 + 2.5 * Math.pow(t, 0.8) + Math.sin(i * 2.1) * 0.16 + (i % 2) * 0.2, 1.1 + t * (H - 2.6)]); }
  prof.push([6.7, H - 0.9], [5, H - 0.2], [0, H]);
  const meat = c.detached('meat', () => c.lathe('meat', 0, 0, 0, prof, 40, 0xffffff, { lobes: 5, lobe: 0.035, colAt: (a, t) => shade(0xffe6cf, 0.8 + 0.2 * Math.sin(a * 31 + t * 50) * Math.sin(a * 12) + (t > 0.9 ? -0.15 : 0)) }));
  const gold = c.detached('gold', () => {
    c.cyl('gold', 0, -1, 0, 3.4, 4.4, 1.2, 24, C.gold);
    c.cyl('gold', 0, H + 2.2, 0, 0.55, 0.45, 2.6, 12, C.gold);
    // crown, then the point
    c.lathe('gold', 0, H + 4.6, 0, [[1.9, 0], [2.2, 1], [2, 1], [1.8, 0.2]], 24, C.gold);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; c.rod('gold', [Math.sin(a) * 2.1, H + 5.5, Math.cos(a) * 2.1], [Math.sin(a) * 2.7, H + 7.6, Math.cos(a) * 2.7], 0.36, C.gold, 5, 0.03); c.ball('gold', Math.sin(a) * 2.72, H + 7.7, Math.cos(a) * 2.72, 0.24, 0xffe2a0, 1, 6); }
    c.lathe('gold', 0, H + 4.6, 0, [[0.5, 0], [0.42, 5], [0.7, 5.2], [0.3, 5.9], [0, 11]], 10, C.gold);
  });
  const veg = c.detached('glaze', () => {
    c.lathe('glaze', 0, H, 0, [[0, 0], [5, 0.1], [5.5, 0.6], [4.6, 1.15], [0, 1.2]], 28, C.onion, { colAt: (_a, t) => (t > 0.42 && t < 0.6 ? 0xa04a7e : 0xf2e5dc) });
    c.lathe('glaze', 0, H + 1.15, 0, [[0, 0], [3.1, 0.1], [3.6, 0.7], [2.6, 1.35], [0, 1.5]], 24, C.tomato, { lobes: 6, lobe: 0.03 });
    for (let i = 0; i < 9; i++) { const a = r() * 6.283; c.ball('glaze', Math.sin(a) * 4.5, H + 0.9, Math.cos(a) * 4.5, 0.4, C.pepper, 0.6, 6); }
  });
  const g = new THREE.Group();
  g.name = 'kebab:spit';
  g.position.set(40, 30 + TY + 17.5 + 6.4, -617.8);
  for (const [geo, m] of [[meat, mats.meat], [gold, mats.gold], [veg, mats.glaze]] as const) { const q = new THREE.Mesh(geo, m); q.castShadow = true; q.receiveShadow = true; g.add(q); }
  group.add(g);
  onTick(c.ctx, 'kebab', (dt) => { g.rotation.y += dt * 0.12; });
  addLight(c.ctx, 'kebab', { x: 40, y: 64, z: -604, color: 0xff7a30, intensity: 160, dist: 60 });
}

function terrace(c: City) {
  const x0 = -12, x1 = 92, zf = -601, z0 = -627.4;
  c.box('sandstone', 40, 0, (zf + z0) / 2, x1 - x0, TY, zf - z0, C.stone, { ao: 0.72, solid: true });
  c.quad('slab', [x0, TY + 0.01, zf], [x1, TY + 0.01, zf], [x1, TY + 0.01, zf - 8], [x0, TY + 0.01, zf - 8], [0, 0, x1 - x0, 8], 0xead6ae);
  for (const s of [-1, 1]) {
    const x = 40 + s * 19;
    c.stairs('sandstone', x, -596.5, 12, 9, 0, TY, PI, C.stonePale);
    for (const k of [-1, 1]) {
      c.box('sandstone', x + k * 6.4, 0, -596.7, 0.8, TY + 0.9, 8.6, C.stonePale, { ao: 0.75 }); c.solid(x + k * 6.4, -596.7, 0.8, 8.6, 0, TY + 0.9);
      c.box('sandstone', x + k * 6.4, TY + 0.9, -596.7, 1, 0.16, 8.8, C.trim, { bottom: true });
      c.box('sandstone', x + k * 6.4, TY + 1, -592.9, 1, 0.5, 1, C.trim); onionDome(c, x + k * 6.4, TY + 1.5, -592.9, 0.5, 'gold', 12);
    }
    // blind arches with tilework under the terrace edge
    for (let i = 0; i < 5; i++) { const X = 40 + s * (30.5 + i * 4.3); c.at(X, 0, zf, 0, () => { archRing(c, 'sandstone', 0, 0.4, 0, 2.7, 3.7, 1.6, 0.25, 0.2, C.trim); c.quad('mosaic', [-1.3, 0.4, 0.02], [1.3, 0.4, 0.02], [1.3, 3.1, 0.02], [-1.3, 3.1, 0.02], [0, 0, 2.6, 2.7], 0xffffff); }); }
    // balustrade
    const rail = (a: number, b: number) => { const L = b - a, m = (a + b) / 2; c.solid(m, zf - 0.2, L, 0.4, TY, TY + 0.95); c.box('sandstone', m, TY + 0.8, zf - 0.2, L, 0.16, 0.45, C.trim, { bottom: true }); for (let i = 0, n = Math.round(L / 0.55); i < n; i++) c.cyl('sandstone', a + (L * (i + 0.5)) / n, TY, zf - 0.2, 0.13, 0.1, 0.8, 6, C.stonePale, { cap: false }); };
    if (s < 0) { rail(x0, 14.6); rail(27.4, 40); } else { rail(40, 52.6); rail(65.4, x1); }
    const sx = s < 0 ? x0 + 0.2 : x1 - 0.2; c.box('sandstone', sx, TY, (zf + z0) / 2, 0.4, 0.95, zf - z0, C.stonePale, { solid: true });
    lampPost2(c, 40 + s * 11.5, TY, -602.2); lampPost2(c, 40 + s * 41, TY, -602.2);
  }
}
function lampPost2(c: City, x: number, y: number, z: number) { c.at(0, y, 0, 0, () => lampPost(c, x, z, true)); }

export function buildPalace(c: City, group: THREE.Object3D, mats: Record<Surf, THREE.Material>) {
  arena(c); propylon(c); terrace(c); throne(c); palaceBody(c); spit(c, group, mats);
  for (const x of [17, 63]) { lampPost(c, x, -508, true); }
  bunting(c, [24, 10, -530], [14, 8, -509], 1); bunting(c, [56, 10, -530], [67, 8, -509], 1);
}
