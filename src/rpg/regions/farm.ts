/** Borpse Bry Farm: home of exactly three sisters, one barn, one laboratory and several deceased pies. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { paintPath } from '../world/field';
import { ANCHORS } from '../core/layout';
import { Builder, buildShrine, glow, type V3 } from './kit/build';

const WHITE = 0xf4f0e6, RED = 0xb5402f, TRIM = 0xf1ece0, OLD = 0xb79d80;
const HALF_PI = Math.PI / 2;

export function buildFarm(ctx: Ctx): void {
  const b = new Builder(ctx, 'farm');
  b.seed(11);
  farmhouse(b);
  barn(b);
  silo(b);
  lab(b);
  stall(b);
  yard(b);
  garden(b);
  fields(b);
  pens(b);
  training(b);
  windmill(b);
  waterTower(b);
  tractor(b);
  graves(b);
  perimeter(b);
  greenery(ctx, b);
  homestead(b);
  buildShrine(b, ctx, 'shrine_farm');
  b.finish();
}

/* ───────── farmhouse ───────── */
function farmhouse(b: Builder) {
  const fl = 0.5, BLUE = 0x46627a;
  b.ctx.world.clear(18, -40, 9);
  b.at(18, -40, 0, () => {
    b.box('brickRed', 0, -0.5, 0, 12.15, 0.98, 9.15, { solid: true });
    b.box('woodfloor', 0, fl - 0.04, 0, 11.9, 0.04, 8.9, { tint: 0xc79a6a, bevel: 0 });
    const win = (at: number, y = 1) => ({ kind: 'window' as const, at, w: 1.05, h: 1.35, y, shutters: BLUE, box: y < 2 });
    b.room({
      y: fl, w: 12, d: 9, h: 5.5, t: 0.22, mat: 'paint', tint: WHITE, inner: 'plaster', innerTint: 0xeadfc6, gable: 3, ridge: 'x',
      front: [win(-4.3), { kind: 'door', at: -2, w: 1.15, h: 2.2, tint: 0xa8402f, ajar: 1.75 }, win(0.6), win(3.9), win(-4.3, 3.7), win(-1.45, 3.7), win(1.45, 3.7), win(4.3, 3.7)],
      back: [{ ...win(-3.4), box: false }, win(4.1, 3.7), win(0, 3.7), win(-4.1, 3.7)],
      right: [{ ...win(-1.6), box: false }, win(-2, 3.7), win(2, 3.7), { kind: 'window', at: 0, w: 0.9, h: 0.9, y: 6.3, arch: true }],
      left: [win(-2, 3.7), win(2, 3.7), { kind: 'window', at: 0, w: 0.9, h: 0.9, y: 6.3, arch: true }],
    });
    b.box('planks', 0, fl + 2.9, 0, 11.75, 0.12, 8.75, { tint: 0xd6c2a0, bevel: 0, solid: true });
    for (let i = -2; i <= 2; i++) b.box('wood', i * 2.3, fl + 2.74, 0, 0.16, 0.18, 8.7, { tint: 0x8a6446 });
    b.gableRoof({ y: fl + 5.5, w: 12, d: 9, h: 3, tint: 0x8f8c92, over: 0.6 });
    b.box('paint', 0, fl + 2.95, 4.56, 12.3, 0.2, 0.16, { tint: TRIM });
    // brick chimney stack, outside on the west gable
    b.box('brickRed', -6.45, -0.3, -1, 0.95, 10.6, 1.5, { solid: true });
    b.box('brickRed', -6.45, 10.2, -1, 1.12, 0.25, 1.68);
    for (const z of [-1.35, -0.65]) b.cyl('plasterClay', -6.45, 10.4, z, 0.17, 0.5, { tint: 0xb86a48 });
    b.smoke(-6.45, 10.9, -1, { size: 1.1, height: 8 });

    // porch
    b.box('woodfloor', 0, fl - 0.1, 5.9, 12.2, 0.1, 2.75, { tint: 0xb09878, bevel: 0, grain: 'z' });
    b.solidBox(0, -0.5, 5.9, 12.2, fl + 0.5, 2.75);
    b.box('paint', 0, -0.2, 7.22, 12.2, 0.62, 0.06, { tint: TRIM });
    b.shedRoof(0, fl + 3.35, 4.5, 12.9, 3.25, 0.75, { tint: 0x8f8c92 });
    for (const x of [-5.9, -3.1, -0.9, 2.5, 5.9]) {
      b.box('paint', x, fl, 7.05, 0.15, 2.6, 0.15, { tint: TRIM }); b.solidBox(x, fl, 7.05, 0.18, 2.6, 0.18, 0, true);
      for (const s of [-1, 1]) b.beam('paint', [x, fl + 2.1, 7.05], [x + s * 0.42, fl + 2.52, 7.05], 0.07, 0.07, { tint: TRIM });
    }
    b.beam('paint', [-6, fl + 2.66, 7.05], [6, fl + 2.66, 7.05], 0.16, 0.18, { tint: TRIM });
    for (const [x0, x1] of [[-5.9, -3.1], [-0.9, 2.5], [2.5, 5.9]]) {
      for (const y of [0.12, 0.88]) b.beam('paint', [x0, fl + y, 7.05], [x1, fl + y, 7.05], 0.08, 0.07, { tint: TRIM });
      for (let x = x0 + 0.16; x < x1 - 0.1; x += 0.16) b.box('paint', x, fl + 0.12, 7.05, 0.035, 0.76, 0.035, { tint: TRIM, bevel: 0 });
      b.solidBox((x0 + x1) / 2, fl, 7.05, x1 - x0, 1, 0.1, 0, true);
    }
    b.stairs('planks', -2, 0, 8.05, 2, fl, 0.84, { n: 3, tint: 0xc0ab8c });
    b.prop('bench', 1.2, fl, 5, { tint: 0xd8e0dc }); b.prop('barrel', 5.3, fl, 5.1); b.prop('lantern', 5.3, fl + 0.88, 5.1);
    b.near(70, () => {
      b.prop('pumpkin', -3.6, fl, 6.7, { scale: 0.9, solid: false }); b.prop('pumpkin', -0.5, fl, 6.6, { scale: 0.65, yaw: 1, solid: false });
      b.prop('broom', -5.5, fl, 4.75, { rx: -0.12 }); b.prop('pot', 3.2, fl, 6.6); b.prop('flowers', 3.2, fl + 0.26, 6.6, { tint: 0xf08a8a }); b.prop('basket', 0.3, fl, 5.1, { solid: false });
      b.sign({ x: -2, y: fl + 2.42, z: 4.68, w: 1.5, h: 0.3, text: 'WIPE YOUR TROTTERS', bg: '#e8dcc0', board: 'wood' });
      b.sheet('carpet', 6, 4, (u, v) => [-2 + (u - 0.5) * 1.1, fl + 0.012, 5.1 + (0.5 - v) * 0.6], { tint: 0x8a6a48 });
      b.cyl('metal', -0.95, fl + 2.1, 4.72, 0.05, 0.2, { tint: 0x333333 });
      b.ball(glow(b.ctx, 0xffb864, 7, 0.3), -0.95, fl + 2.05, 4.78, 0.07);
    });
    b.light(-1.4, fl + 2.3, 5.8, { intensity: 20, dist: 11 });

    // inside: kitchen and parlour to the west, the bedroom to the east
    b.wall('plaster', 1.2, 4.38, 1.2, -4.38, 2.9, { y: fl, t: 0.14, tint: 0xe4d8be, foot: 0, openings: [{ kind: 'open', at: -1.2, w: 1.2, h: 2.15, frame: 'wood', frameTint: 0x8a6446 }] });
    for (const [x, z, w, d] of [[-2.4, -4.36, 7, 0.03], [3.6, -4.36, 4.6, 0.03]]) b.box('paint', x, fl, z, w, 0.85, d, { tint: 0x9fb0a0, grain: 'y' });
    b.near(38, () => {
      b.prop('stove', -4.4, fl, -3.95);
      b.box('planks', -2.55, fl, -4, 2.5, 0.84, 0.62, { tint: 0xd9cdb2, solid: true }); b.box('wood', -2.55, fl + 0.84, -3.97, 2.6, 0.05, 0.7, { tint: 0x9a744f });
      for (let i = 0; i < 3; i++) { b.box('paint', -3.35 + i * 0.8, fl + 0.08, -3.675, 0.7, 0.66, 0.03, { tint: 0x7f9a8c }); b.ball('copper', -3.1 + i * 0.8, fl + 0.5, -3.64, 0.02, { seg: 6 }); }
      b.box('metal', -2.2, fl + 0.86, -3.97, 0.6, 0.035, 0.45, { tint: 0xd5dade }); b.tube('metal', [[-2.2, fl + 0.88, -4.2], [-2.2, fl + 1.2, -4.2], [-2.2, fl + 1.2, -3.98], [-2.2, fl + 1.1, -3.98]], 0.015, { smooth: 10 });
      for (const y of [1.55, 1.95]) b.box('wood', -3.6, fl + y, -4.28, 1.1, 0.03, 0.24, { tint: 0x8a6446 });
      for (let i = 0; i < 6; i++) b.prop('jar', -4.02 + i * 0.17, fl + 1.58, -4.27, { tint: b.pick([0xc46a2c, 0x9c2f2a, 0xd8b04a, 0x6f8f4a]), scale: 0.95 });
      for (let i = 0; i < 4; i++) b.prop('plate', -3.95 + i * 0.25, fl + 2.1, -4.3, { rx: HALF_PI - 0.15, scale: 0.9 });
      b.prop('teapot', -1.55, fl + 0.89, -3.95, { tint: 0x55788f }); b.prop('pan', -4.15, fl + 0.87, -3.9); b.prop('mug', -2.85, fl + 0.89, -3.85, { tint: 0xc84f3a });
      for (let i = 0; i < 4; i++) b.prop('pan', -5.0 + i * 0.3, fl + 1.75, -4.33, { rx: HALF_PI, rz: -HALF_PI, scale: 0.75 + i * 0.07 });
      b.prop('table', -2.9, fl, -0.9); b.prop('chair', -3.5, fl, -1.65, { yaw: 0.1 }); b.prop('chair', -2.3, fl, -1.65, { yaw: -0.2 }); b.prop('chair', -2.8, fl, -0.1, { yaw: Math.PI + 0.25 });
      b.prop('plate', -3.45, fl + 0.77, -1.1); b.prop('plate', -2.3, fl + 0.77, -1.1); b.prop('plate', -2.85, fl + 0.77, -0.62); b.prop('mug', -2.65, fl + 0.77, -1.05, { tint: 0x5f8a72 }); b.prop('candle', -2.9, fl + 0.77, -0.9);
      b.box('ceramic', -3.2, fl + 0.77, -0.85, 0.24, 0.1, 0.16, { tint: 0xc98a4c, bevel: 0.03 });
      b.prop('rug', -3.1, fl, 2.3, { yaw: 0.06 });
      // hearth
      b.box('brickRed', -5.62, fl, -1, 0.5, 1.3, 1.9, { solid: true }); b.box('brickRed', -5.72, fl + 1.3, -1, 0.3, 1.6, 1.3); b.box('wood', -5.55, fl + 1.3, -1, 0.66, 0.09, 2.1, { tint: 0x6f4d33 });
      b.box('plain', -5.365, fl + 0.05, -1, 0.02, 0.8, 1.0, { tint: 0x120d0a }); b.ball(glow(b.ctx, 0xff5a18, 4, 2, 0x401004), -5.3, fl + 0.06, -1, 0.26, { sy: 0.35, lump: 0.3 });
      for (let i = 0; i < 3; i++) b.cyl('bark', -5.28, fl + 0.02 + i * 0.07, -1 + (i - 1) * 0.1, 0.055, 0.7, { rx: HALF_PI, yaw: (i - 1) * 0.3, tint: 0x6a5140 });
      b.prop('painting', -5.52, fl + 1.65, -1, { yaw: HALF_PI, scale: 1.2 }); b.prop('candle', -5.4, fl + 1.39, -1.8); b.prop('candle', -5.4, fl + 1.39, -0.25); b.prop('teapot', -5.45, fl + 1.39, -0.6, { tint: 0xa8402f });
      // armchair for whoever gets there first
      b.local(-4.6, fl, 2.9, 2.3, () => { b.box('fabric', 0, 0.12, 0, 0.8, 0.32, 0.75, { tint: 0x7c5a3c, bevel: 0.07 }); b.box('fabric', 0, 0.3, -0.34, 0.8, 0.75, 0.2, { tint: 0x7c5a3c, bevel: 0.07, rx: -0.12 }); for (const s of [-1, 1]) b.box('fabric', s * 0.42, 0.1, 0, 0.17, 0.55, 0.78, { tint: 0x6f5036, bevel: 0.06 }); b.solidBox(0, 0, 0, 0.95, 0.5, 0.85); });
      // trophy shelf on the partition
      b.local(1.0, fl, -2.5, -HALF_PI, () => {
        b.prop('shelf', 0, 0, 0);
        b.lathe('gold', -0.25, 0.94, 0, [[0.07, 0], [0.07, 0.02], [0.02, 0.05], [0.02, 0.1], [0.09, 0.2], [0.1, 0.28]], { seg: 12 }); b.lathe('gold', 0.2, 0.94, 0, [[0.05, 0], [0.05, 0.02], [0.015, 0.04], [0.06, 0.15], [0.07, 0.2]], { seg: 12 });
        b.prop('books', 0, 0.51, 0); b.prop('bottle', 0.3, 0.51, 0.02, { tint: 0x8fb8a8 }); b.prop('gear', -0.2, 1.4, 0, { rx: 1.3, scale: 0.6 }); b.prop('mushroomRed', 0.22, 1.37, 0, { scale: 0.7 });
        b.sign({ x: 0, y: 1.84, z: 0.02, w: 1, h: 0.24, text: 'THINGS WE WON', sub: '(mostly found)', bg: '#6f4d33', fg: '#f0e2b8', res: 220 });
      });
      // bedroom: three beds, exactly three
      const beds: [number, string, number][] = [[2.05, 'KENJI', 0xffffff], [3.6, 'KINGGER', 0xc8d8f0], [5.15, 'RICKLEY', 0xe8c8a0]];
      for (const [x, name, tint] of beds) { b.prop('bed', x, fl, -3.2, { tint, scale: [1, 1, name === 'KENJI' ? 0.85 : 1] }); b.sign({ x, y: fl + 1.5, z: -4.3, w: 0.72, h: 0.2, text: name, res: 260, board: 'wood' }); }
      b.prop('stool', 2.83, fl, -3.9); b.prop('candle', 2.83, fl + 0.465, -3.9); b.prop('stool', 4.38, fl, -3.9); b.prop('book', 4.38, fl + 0.465, -3.9, { tint: 0x3f6f88, yaw: 0.4 }); b.prop('book', 4.36, fl + 0.5, -3.9, { tint: 0xa8402f, yaw: 0.1 });
      b.prop('trunk', 5.2, fl, -0.9, { yaw: -HALF_PI }); b.prop('rug', 3.5, fl, 0.6, { scale: 0.9, yaw: HALF_PI }); b.prop('shelf', 5.72, fl, 3.3, { yaw: -HALF_PI }); b.local(5.72, fl, 3.3, -HALF_PI, () => { b.prop('books', 0, 0.94, 0); b.prop('books', 0, 1.37, 0); b.prop('scrolls', 0.1, 0.51, 0); });
      b.prop('pitchfork', 5.72, fl, 2.3, { rz: 0.06 }); b.prop('coilRope', 2, fl, 3.7); b.prop('gear', 2.5, fl, 3.9, { yaw: 1 });
      b.sign({ x: 1.28, y: fl + 1.2, z: -1.2, yaw: HALF_PI, w: 0.95, h: 0.62, text: 'BORPSE BRY SISTERS', sub: 'Members: 3\nApplications: closed', res: 240 });
    });
    b.light(-3, fl + 2.3, -0.6, { intensity: 12, dist: 8, flicker: 0.5, always: true });
    b.light(3.6, fl + 2.2, -1, { intensity: 7, dist: 6, always: true });

    // back of the house: root cellar hatch, rain barrel, laundry
    b.local(3.5, 0, -5.1, 0, () => { b.box('brickRed', 0, -0.2, -0.5, 1.9, 0.55, 1.3, { solid: true }); for (const s of [-1, 1]) b.box('planks', s * 0.42, 0.4, -0.5, 0.82, 0.05, 1.25, { rx: -0.22, tint: 0x7c5f45 }); b.torus('rust', -0.1, 0.52, -0.9, 0.06, 0.01); });
    b.prop('barrelOpen', -5.4, 0, -5.1); b.prop('woodpile', -2.2, 0, -5.2); b.prop('axe', -0.9, 0.3, -5.4, { rz: 0.5 });
  });
  // laundry line: three onesies of different ambition
  b.at(6.5, -46, 0.2, () => {
    for (const x of [-2.6, 2.6]) { b.cyl('wood', x, -0.4, 0, 0.06, 2.6, { tint: OLD }); b.beam('wood', [x, 2.05, -0.4], [x, 2.05, 0.4], 0.07, 0.07, { tint: OLD }); b.solidCyl(x, 0, 0, 0.1, 2, true); }
    b.rope([-2.6, 2.1, 0], [2.6, 2.1, 0], 0.12, 0.008);
    for (const [x, w, h, t] of [[-1.7, 0.7, 0.9, 0xf2e6c8], [-0.6, 0.85, 1.1, 0xd8c6a0], [0.7, 1.0, 0.8, 0xb84a38], [1.8, 0.5, 0.6, 0xf4f4f0]]) b.sheet('cloth', 4, 5, (u, v) => [x + (u - 0.5) * w * (v < 0.35 && Math.abs(u - 0.5) < 0.12 ? 1.1 : 1), 2.0 - v * h, 0.02], { tint: t, back: true, swayAt: (_u, v) => v * 1.1 });
  });
}

/* ───────── barn ───────── */
function barn(b: Builder) {
  const W = 6.5, D = 9.5, EAVE = 4.7, KX = 4.5, KY = 7.9, TOP = 9.9;
  b.ctx.world.clear(-40.7, -45, 12.5);
  paintPath('dirt', [[-36.6, -35.4], [-44.5, -54]], 11.5, 1);
  b.at(-40.7, -45.05, 0.4, () => {
    const outline = (door: boolean) => {
      const s = new THREE.Shape();
      s.moveTo(-W, -0.5);
      if (door) { s.lineTo(-2.2, -0.5); s.lineTo(-2.2, 4); s.lineTo(2.2, 4); s.lineTo(2.2, -0.5); }
      s.lineTo(W, -0.5); s.lineTo(W, EAVE); s.lineTo(KX, KY); s.lineTo(0, TOP); s.lineTo(-KX, KY); s.lineTo(-W, EAVE); s.closePath();
      const h = new THREE.Path(), y = door ? 5.4 : 5.6, r = 0.9;
      h.moveTo(-r, y); h.lineTo(r, y); h.lineTo(r, y + 1.9); h.lineTo(-r, y + 1.9); h.closePath();
      s.holes.push(h);
      return s;
    };
    b.extrude('paint', outline(true), 0.16, 0, 0, D, { tint: RED, vary: 0 });
    b.extrude('paint', outline(false), 0.16, 0, 0, -D, { tint: RED, vary: 0 });
    for (const s of [-1, 1]) b.solidBox(s * (W + 2.2) / 2, -0.5, D, W - 2.2, EAVE + 0.5, 0.2);
    b.solidBox(0, 4, D, W * 2, 1.4, 0.2);
    b.solidBox(0, -0.5, -D, W * 2, 6, 0.2);
    const win = (at: number) => ({ kind: 'window' as const, at, w: 0.9, h: 0.9, y: 1.7, panes: [2, 2] as [number, number] });
    b.wall('paint', W, D, W, -D, EAVE, { t: 0.16, tint: RED, openings: [win(-6), win(-2), { kind: 'open', at: 5.6, w: 1.3, h: 2.3 }] });
    b.wall('paint', -W, -D, -W, D, EAVE, { t: 0.16, tint: RED, openings: [win(-6), win(-2), win(2), win(6)] });
    // gambrel roof
    const e = 0.5, zz = D + 0.55, k = (EAVE - KY) / (W - KX), ex = W + e, ey = EAVE + k * e;
    const roof = { tint: 0x77787e, trimTint: TRIM };
    b.roofPlane('shingle', [ex, ey, zz], [ex, ey, -zz], [KX, KY, -zz], [KX, KY, zz], roof);
    b.roofPlane('shingle', [-ex, ey, -zz], [-ex, ey, zz], [-KX, KY, zz], [-KX, KY, -zz], roof);
    b.roofPlane('shingle', [KX + 0.12, KY - 0.03, zz], [KX + 0.12, KY - 0.03, -zz], [0, TOP, -zz], [0, TOP, zz], roof);
    b.roofPlane('shingle', [-KX - 0.12, KY - 0.03, -zz], [-KX - 0.12, KY - 0.03, zz], [0, TOP, zz], [0, TOP, -zz], roof);
    b.box('shingle', 0, TOP + 0.05, 0, 0.35, 0.09, zz * 2, { tint: 0x77787e });
    // white trim, big doors with crossed braces, loft door
    const T = { tint: TRIM }, zf = D + 0.11;
    for (const s of [-1, 1]) {
      b.box('paint', s * (W - 0.06), -0.2, D, 0.24, EAVE + 0.2, 0.28, T); b.box('paint', s * (W - 0.06), -0.2, -D, 0.24, EAVE + 0.2, 0.28, T);
      b.box('paint', s * 2.3, 0, zf, 0.2, 4.1, 0.08, T);
      b.local(s * 2.25, 0, D + 0.16, s > 0 ? -0.35 : 0.35, () => {
        const x = s * 1.12;
        b.box('paint', x, 0.06, 0, 2.14, 3.9, 0.07, { tint: RED, grain: 'y' });
        for (const y of [0.08, 1.95, 3.78]) b.box('paint', x, y, 0.05, 2.14, 0.17, 0.04, T);
        for (const q of [-0.99, 0.99]) b.box('paint', x + q, 0.08, 0.05, 0.16, 3.86, 0.04, T);
        for (const y of [0.25, 2.1]) { b.beam('paint', [x - 0.92, y, 0.05], [x + 0.92, y + 1.66, 0.05], 0.035, 0.15, T); b.beam('paint', [x + 0.92, y, 0.055], [x - 0.92, y + 1.66, 0.055], 0.035, 0.15, T); }
        b.solidBox(x, 0, 0, 2.14, 3.9, 0.14);
      });
      b.local(s * 0.95, 5.4, D + 0.12, s > 0 ? -2.4 : 2.4, () => { b.box('paint', -s * 0.45, 0, 0, 0.88, 1.9, 0.05, { tint: RED }); b.beam('paint', [-s * 0.85, 0.05, 0.04], [-s * 0.05, 1.85, 0.04], 0.03, 0.12, T); });
    }
    b.box('paint', 0, 4, zf, 4.8, 0.22, 0.08, T); b.box('paint', 0, 5.2, zf, 2.1, 0.16, 0.08, T); b.box('paint', 0, 7.3, zf, 2.1, 0.16, 0.08, T);
    b.beam('wood', [0, 8.7, D - 0.3], [0, 8.7, D + 1.7], 0.16, 0.2, { tint: 0x6f4d33 }); b.rope([0, 8.6, D + 1.5], [0, 6.1, D + 1.5], 0, 0.02); b.torus('rust', 0, 8.45, D + 1.5, 0.14, 0.035, { rx: HALF_PI });
    b.prop('hay', 0, 5.4, D - 0.2, { solid: false, yaw: 0.1 });
    b.sign({ x: 0, y: 4.35, z: D + 0.18, w: 3.4, h: 0.7, text: 'BORPSE BRY', sub: 'NO ALLENS', bg: '#f1e8d2', fg: '#8c2d20' });
    b.local(0, TOP + 0.1, 3, 0, () => { b.box('paint', 0, 0, 0, 1.3, 1.2, 1.3, { tint: WHITE }); b.hipRoof({ y: 1.2, w: 1.3, d: 1.3, h: 0.8, over: 0.25, ridge: 0, mat: 'shingle', tint: 0x77787e, solid: false }); b.cyl('metal', 0, 2, 0, 0.02, 1, { tint: 0x333333 }); const vane = b.moving(0, 2.75, 0, 0, () => { b.box('metal', 0, 0, 0, 1, 0.03, 0.03, { tint: 0x2c2c30 }); b.ball('metal', 0.1, 0.18, 0, 0.17, { sx: 1.5, sz: 0.25, tint: 0x2c2c30 }); b.ball('metal', 0.38, 0.24, 0, 0.1, { sz: 0.25, tint: 0x2c2c30 }); b.ball('metal', -0.5, 0.02, 0, 0.09, { sz: 0.2, sy: 1.4, tint: 0x2c2c30 }); }); b.tick((_d, t) => { vane.rotation.y = Math.sin(t * 0.3) * 0.7 + Math.sin(t * 0.83) * 0.3; }, 120); });

    // frame, loft and stairs
    for (const z of [-5.5, -1.5, 3, 7]) { for (const s of [-1, 1]) { b.box('wood', s * 3.5, -0.3, z, 0.26, KY + 0.1, 0.26, { tint: 0x8b6a4c, bevel: 0.03 }); b.solidBox(s * 3.5, 0, z, 0.28, KY, 0.28); b.beam('wood', [s * 3.5, 6.2, z], [s * 2, 7.6, z], 0.16, 0.16, { tint: 0x8b6a4c }); } b.beam('wood', [-5, 7.75, z], [5, 7.75, z], 0.2, 0.26, { tint: 0x8b6a4c }); }
    for (const s of [-1, 1]) b.beam('wood', [s * 3.5, KY + 0.05, -D], [s * 3.5, KY + 0.05, D], 0.2, 0.24, { tint: 0x8b6a4c });
    b.box('planks', 0, 3.58, -5.5, 12.8, 0.12, 7.9, { tint: 0xa88a68, grain: 'x', bevel: 0, solid: true });
    for (let z = -9; z < -1; z += 1.25) b.box('wood', 0, 3.36, z, 12.7, 0.22, 0.14, { tint: 0x8b6a4c });
    b.stairs('planks', 5.45, 0, 4, 1.35, 3.7, 5.5, { n: 17, open: true, tint: 0xa88a68 });
    b.beam('wood', [4.75, 1, 4], [4.75, 4.7, -1.5], 0.06, 0.07, { tint: 0x8b6a4c }); b.beam('wood', [-6.3, 4.65, -1.6], [4.7, 4.65, -1.6], 0.07, 0.08, { tint: 0x8b6a4c }); b.beam('wood', [-6.3, 4.2, -1.6], [4.7, 4.2, -1.6], 0.05, 0.07, { tint: 0x8b6a4c });
    for (let x = -6.2; x < 4.8; x += 1.35) b.box('wood', x, 3.7, -1.6, 0.08, 1, 0.08, { tint: 0x8b6a4c });
    b.solidBox(-0.8, 3.7, -1.6, 11, 1, 0.1, 0, true);
    b.near(60, () => {
      // stalls under the loft, west side
      for (const z of [-9, -6.3, -3.6]) { for (let i = 0; i < 6; i++) b.box('planks', -5, 0.1 + i * 0.22, z, 2.9, 0.19, 0.05, { tint: 0x9a7a58, vary: 0.14 }); b.solidBox(-5, 0, z, 2.9, 1.4, 0.1); }
      for (const z of [-7.65, -4.95]) { b.prop('hayLoose', -5.3, 0, z, { yaw: z }); b.prop('trough', -6, 0, z, { yaw: HALF_PI, scale: 0.8 }); }
      b.sign({ x: -3.5, y: 1.9, z: -6.1, yaw: HALF_PI, w: 1.1, h: 0.34, text: 'RESERVED: HOG', res: 200 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) for (let q = 0; q < 2; q++) b.prop('hay', 4.9 - q * 0.55, j * 0.46, -8.7 + i * 1.08 + j * 0.5, { yaw: HALF_PI + b.rnd(-0.05, 0.05) });
      b.prop('wheelbarrow', -5, 0, 1.2, { yaw: 2.4 }); b.prop('sack', -5.9, 0, 3.4); b.prop('sack', -5.5, 0, 3.9, { yaw: 2 }); b.prop('sackOpen', -5.95, 0, 4.3); b.prop('barrel', -5.9, 0, 5.6); b.prop('milkcan', -5.3, 0, 5.9); b.prop('milkcan', -5.8, 0, 6.3);
      b.prop('anvil', 4.2, 0, 6.4, { yaw: 0.6 }); b.prop('sawhorse', 5.2, 0, 7.6, { yaw: 1.2 });
      for (const [n, z] of [['shovel', -2.4], ['rake', -2], ['hoe', -1.6], ['pitchfork', -1.2]] as const) b.prop(n, -6.32, 0, z + 1.5, { yaw: HALF_PI, rx: -0.08 });
      for (const [x, z, s] of [[-1, 6, 1], [1.4, 1, 0.8], [-1.6, -4, 1.1], [0.8, -7.5, 1]]) b.prop('hayLoose', x, -0.28, z, { scale: [1.3 * s, 0.9, 1.5 * s], yaw: x * 2 });
      b.prop('wheel', -6.3, 1.5, 7.6, { solid: false }); b.prop('coilRope', 3.45, 1.9, 2.84, { rx: HALF_PI, solid: false }); b.prop('lantern', 3.5, 2.3, 3.2); b.prop('lantern', -3.5, 2.3, -1.3);
      b.prop('ladder', -2.9, 0, -1.25, { rx: -0.18, scale: [1, 1.3, 1] });
      // loft: bales, and somebody's hideout behind them
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) b.prop('hay', -2.3 + i * 1.08 + j * 0.5, 3.7 + j * 0.46, -6.4, { yaw: b.rnd(-0.05, 0.05) });
      for (const [x, z] of [[-5.6, -3], [-5.5, -4.1], [3.9, -8.8], [5, -8.6]]) b.prop('hay', x, 3.7, z, { yaw: z });
      b.prop('bedroll', -1.2, 3.7, -8.2, { yaw: HALF_PI }); b.prop('trunk', 1.3, 3.7, -8.9); b.prop('candle', 1.1, 4.28, -8.8); b.prop('book', 0.1, 3.7, -7.6, { tint: 0x6f4d8a }); b.prop('bottle', 0.4, 3.7, -7.5, { tint: 0x8fb8a8 }); b.prop('hayLoose', 2.6, 3.62, -4.3); b.prop('appleBasket', 2.3, 3.7, -8.7, { solid: false });
      b.sign({ x: 0, y: 4.9, z: -D + 0.12, w: 1.5, h: 0.5, text: 'KENJI WAS HERE', sub: 'and is probably still here', res: 200 });
    });
    b.light(0, 4.6, 2.5, { intensity: 24, dist: 15, always: true, flicker: 0.15 });
    b.light(0, 2.6, -5, { intensity: 10, dist: 9, always: true, flicker: 0.3 });
    // outside clutter
    b.prop('barrel', 7.3, 0, 7.6); b.prop('barrel', 7.4, 0, 6.9); b.prop('crate', 7.5, 0, 5.8, { yaw: 0.2 }); b.prop('crate', 7.4, 0.69, 5.8, { yaw: -0.1, scale: 0.8 });
    b.prop('handcart', 5.6, 0, 13.4, { yaw: 2.3 }); for (let i = 0; i < 2; i++) b.prop('hay', 5.55, 0.87, 13.6 - i * 0.62, { yaw: 2.3, solid: false });
    b.prop('wheel', -7, 0, 6.5, { rz: -0.15, solid: false }); b.prop('trough', -7.5, 0, 2, { yaw: HALF_PI });
    b.prop('ladder', 7.1, 0, 2, { yaw: HALF_PI, rx: -0.2, scale: [1, 1.4, 1] });
    for (const [x, z] of [[9.5, -4], [10.9, -3], [9.9, -2.2]]) b.prop('hayRound', x, -0.05, z, { yaw: x });
  });
}

function silo(b: Builder) {
  b.at(-54.5, -40, 0.4, () => {
    b.cyl('concrete', 0, -0.5, 0, 3.1, 0.9, { seg: 28 }); b.cyl('corrugated', 0, 0.4, 0, 2.9, 12.5, { seg: 32, tint: 0xccd2d4, open: true });
    for (let i = 0; i < 9; i++) b.torus('metal', 0, 1 + i * 1.4, 0, 2.92, 0.04, { tint: 0x8f979a, seg: 32 });
    b.lathe('metal', 0, 12.9, 0, [[2.98, 0], [2.6, 0.9], [1.8, 1.6], [0.7, 2.05], [0, 2.1]], { tint: 0xb8bec0, seg: 28 }); b.solidCyl(0, 0, 0, 3, 14);
    b.sign({ x: 0, y: 8.2, z: 2.96, w: 2.6, h: 1.3, text: 'BB', sub: 'contents: corn, regrets', board: false, bg: '#a33a2a', fg: '#f4ead0' });
    for (let y = 0.6; y < 12.5; y += 0.4) b.box('metal', -2.1, y, 2.2, 0.42, 0.03, 0.03, { yaw: -0.76, tint: 0x6f7678, bevel: 0 });
    for (const s of [-1, 1]) b.box('metal', -2.1 + s * 0.15, 0.3, 2.2 + s * 0.14, 0.03, 12.4, 0.05, { yaw: -0.76, tint: 0x6f7678 });
    b.tube('corrugated', [[2.4, 13.6, 0.6], [3.6, 13, 0.6], [3.9, 10, 0.6], [4, 2.4, 0.6]], 0.2, { smooth: 18, tint: 0xb8bec0 });
    b.prop('sack', 3.9, 0, 1.3); b.prop('sack', 4.3, 0, 0.9, { yaw: 1 }); b.prop('bucket', 4, 0, 0.5); b.near(50, () => b.prop('trunk', -1.2, 0, -3.7, { yaw: 0.3, scale: 0.8 }));
  });
}

/* ───────── Kingger's lab ───────── */
function lab(b: Builder) {
  b.ctx.world.clear(42.5, 14, 8);
  b.at(42.5, 14, -HALF_PI, () => {
    const STEEL = 0xaab4b6;
    b.box('concrete', 0, -0.4, 0, 11.4, 0.55, 9.4, { solid: true });
    const w = (at: number) => ({ kind: 'window' as const, at, w: 1.5, h: 0.9, y: 1.8, frame: 'metal' as const, frameTint: 0x55605f, panes: [4, 2] as [number, number] });
    b.room({ y: 0.15, w: 11, d: 9, h: 3.5, t: 0.12, mat: 'corrugated', tint: STEEL, gable: 1.5, ridge: 'x', posts: 'metal', postTint: 0x5f6866,
      front: [{ kind: 'open', at: 0, w: 2.8, h: 2.9, frame: 'metal', frameTint: 0xc98a2a }, w(-3.7), w(3.7)], back: [{ ...w(3), y: 2.15 }], left: [w(-1.5)], right: [{ kind: 'door', at: 2.4, w: 1.1, h: 2.1, tint: 0x55605f }] });
    b.gableRoof({ y: 3.65, w: 11, d: 9, h: 1.5, mat: 'corrugated', tint: 0x9a7f6c, trim: 'metal', trimTint: 0x5f6866 });
    b.box('corrugated', 2.95, 0.2, 4.62, 2.9, 2.95, 0.06, { tint: 0xc98a2a }); b.beam('metal', [-1.6, 3.2, 4.66], [4.5, 3.2, 4.66], 0.06, 0.08, { tint: 0x3a3f40 });
    for (let i = 0; i < 6; i++) b.box('plain', 1.72 + i * 0.49, 0.3, 4.655, 0.22, 0.3, 0.012, { tint: i % 2 ? 0x1c1c1c : 0xe8b92c, bevel: 0 });
    for (const q of [-5, -1.4]) b.box('metal', q, 3.5, 4.75, 0.06, 1, 0.06, { tint: 0x3a3f40 });
    b.sign({ x: -3.2, y: 3.75, z: 5, w: 3.9, h: 0.9, text: "KINGGER'S LAB", sub: '0 accidents since lunch', bg: '#20303a', fg: '#ffd980', font: 'Verdana, sans-serif', lit: true });
    b.patch(0, 6.2, 6, 4, { tint: 0xb8aa98 });
    // lit gauge cluster and tangle of pipes on the facade
    for (const y of [0.9, 1.2, 1.5]) b.tube('copper', [[-5.3, y, 4.6], [-4.9, y, 4.72], [-3, y + 0.05, 4.72], [-2.6, y + 1.2, 4.72], [-2.6, 3.9, 4.72]], 0.035, { smooth: 20 });
    b.cyl('metal', 4.9, 3.9, 1, 0.16, 2.6, { tint: 0x6f5f55 }); b.cyl('metal', 4.9, 6.5, 1, 0.26, 0.16, { r2: 0.05, tint: 0x6f5f55 }); b.smoke(4.9, 6.6, 1, { size: 0.7, height: 5, tint: 0xa8d8b8, alpha: 0.22 });
    b.near(55, () => {
      const y = 0.15;
      // long bench along the back
      b.box('wood', -1, y + 0.82, -3.9, 7.6, 0.07, 0.95, { tint: 0x9a744f }); b.solidBox(-1, y, -3.9, 7.6, 0.9, 0.95);
      for (const x of [-4.6, -2.2, 0.2, 2.6]) b.box('metal', x, y, -3.9, 0.08, 0.82, 0.8, { tint: 0x4b5250 });
      b.box('planks', -1, y + 0.3, -3.9, 7.4, 0.04, 0.7, { tint: 0x8a6446 });
      b.box('plaster', -1, y + 1.1, -4.4, 6, 0.9, 0.03, { tint: 0xc9b28a }); // pegboard
      for (let i = 0; i < 9; i++) b.prop(b.pick(['hammer', 'gear', 'hammer', 'pan']), -3.6 + i * 0.62, y + 1.35 + (i % 2) * 0.25, -4.36, { rx: HALF_PI, scale: 0.75, rz: i % 2 ? 0 : 0.2 });
      const green = glow(b.ctx, 0x38ff8a, 5, 2.2, 0xa8ffcf), cyan = glow(b.ctx, 0x49c8ff, 5, 2.2, 0xbfeaff), pink = glow(b.ctx, 0xff5ac0, 5, 2.2, 0xffc0e8);
      for (let i = 0; i < 6; i++) { const x = -3.8 + i * 0.28; b.cyl('metal', x, y + 0.89, -4.1, 0.05, 0.05, { tint: 0x3a3f40 }); b.cyl([green, cyan, pink][i % 3], x, y + 0.94, -4.1, 0.033, 0.3 + (i % 2) * 0.1, { seg: 10 }); }
      b.lathe('ceramic', -1.7, y + 0.89, -3.9, [[0, 0], [0.13, 0], [0.14, 0.03], [0.04, 0.2], [0.04, 0.3]], { tint: 0xbfe0d0, seg: 14 }); b.cyl(green, -1.7, y + 0.9, -3.9, 0.12, 0.09, { r2: 0.085 });
      b.tube('ceramic', [[-1.7, y + 1.2, -3.9], [-1.55, y + 1.36, -3.9], [-1.3, y + 1.2, -3.9], [-1.15, y + 1.36, -3.9], [-0.95, y + 1.05, -3.9]], 0.012, { smooth: 24, tint: 0xcfe8e4 });
      b.lathe('ceramic', -0.95, y + 0.89, -3.9, [[0, 0], [0.09, 0], [0.1, 0.1], [0.03, 0.16], [0.03, 0.2]], { tint: 0xd8c0e8, seg: 12 });
      // anvil press, half a grillbot, notes
      b.local(1, y + 0.89, -3.85, 0.3, () => { b.cyl('metal', 0, 0, 0, 0.26, 0.34, { tint: 0x8d9295 }); b.lathe('metal', 0, 0.34, 0, [[0.27, 0], [0.24, 0.1], [0.1, 0.17], [0, 0.18]], { tint: 0x343438 }); b.ball(glow(b.ctx, 0xff3020, 2, 1.4, 0x200404), 0.1, 0.2, 0.25, 0.04); b.ball('plain', -0.1, 0.2, 0.25, 0.04, { tint: 0x151515 }); b.tube('plain', [[0.25, 0.2, 0], [0.4, 0.3, 0.05], [0.5, 0.02, 0.1]], 0.012, { smooth: 10, tint: 0xb02a20 }); b.tube('plain', [[0.25, 0.14, 0], [0.38, 0.1, 0.1], [0.55, 0.02, 0.2]], 0.012, { smooth: 10, tint: 0x2a5ab0 }); });
      b.prop('books', 2.3, y + 0.89, -4.1); b.prop('mug', 1.75, y + 0.89, -3.6, { tint: 0xf0e8d0 }); b.prop('mug', 1.9, y + 0.89, -3.75, { tint: 0x4c8fb8 }); b.prop('lantern', 2.7, y + 0.89, -3.7);
      // glowing specimen tubes against the left wall
      for (let i = 0; i < 3; i++) {
        const z = -2.3 + i * 1.3, g = [green, cyan, pink][i];
        b.cyl('metal', -5, y, z, 0.42, 0.3, { tint: 0x4b5250, seg: 18 }); b.cyl('metal', -5, y + 2.1, z, 0.42, 0.2, { tint: 0x4b5250, seg: 18 }); b.noShadow(() => b.cyl(g, -5, y + 0.3, z, 0.3, 1.8, { seg: 18 }));
        for (let j = 0; j < 4; j++) b.cyl('metal', -5 + Math.sin(j * 1.57) * 0.38, y + 0.3, z + Math.cos(j * 1.57) * 0.38, 0.018, 1.8, { tint: 0x8d9295, seg: 6 });
        b.ball('bark', -5, y + 1.15 + i * 0.1, z, 0.15, { lump: 0.16, tint: 0x5f4028 }); b.tube('copper', [[-5, y + 2.3, z], [-5, y + 2.8, z], [-5, y + 3.2, z - 0.4], [-5, y + 3.3, -4]], 0.045, { smooth: 14 }); b.solidCyl(-5, 0, z, 0.43, 2.3);
      }
      // blackboard of confident statistics
      b.sign({ x: 3.9, y: y + 0.9, z: -4.33, w: 2.4, h: 1.5, text: '', board: 'wood', res: 260, paint: (c, pw, ph) => {
        c.fillStyle = '#22332c'; c.fillRect(0, 0, pw, ph); c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 30; i++) c.fillRect((i * 173) % pw, (i * 71) % ph, 120, 14);
        c.fillStyle = '#e8efe6'; c.strokeStyle = '#e8efe6'; c.lineWidth = 3; c.font = `bold ${ph * 0.1}px "Comic Sans MS", cursive`;
        c.fillText('P(Allen hungry) = 1', pw * 0.05, ph * 0.15); c.fillText('P(we win) = 99.7%*', pw * 0.05, ph * 0.3); c.font = `${ph * 0.06}px "Comic Sans MS", cursive`; c.fillText('* ignoring the other 99.7%', pw * 0.08, ph * 0.39); c.fillText('shock + heat = BLAST (tested indoors. sorry)', pw * 0.05, ph * 0.93);
        c.beginPath(); c.moveTo(pw * 0.1, ph * 0.48); c.lineTo(pw * 0.1, ph * 0.84); c.lineTo(pw * 0.55, ph * 0.84); c.stroke(); c.strokeStyle = '#ffd24a'; c.beginPath(); c.moveTo(pw * 0.1, ph * 0.82); c.bezierCurveTo(pw * 0.35, ph * 0.8, pw * 0.45, ph * 0.7, pw * 0.52, ph * 0.47); c.stroke(); c.fillStyle = '#ffd24a'; c.fillText('tusk sharpness', pw * 0.57, ph * 0.52);
        c.strokeStyle = '#ff9c8a'; c.beginPath(); c.arc(pw * 0.78, ph * 0.72, ph * 0.1, 0, 7); c.stroke(); c.fillStyle = '#ff9c8a'; c.fillText('NO FEATHERS', pw * 0.68, ph * 0.88);
      } });
      b.prop('stool', 3.4, y, -3.1); b.prop('crate', 4.8, y, -2.6, { yaw: 0.2 }); b.prop('crateOpen', 4.7, y, 2.6); b.prop('gear', 4.7, y + 0.5, 2.6, { rx: 0.5 }); b.prop('gear', 4.3, y, 3.4, { yaw: 1 }); b.prop('tyre', 4.9, y, 3.7); b.prop('coilRope', -4.8, y, 3.5); b.prop('barrel', -4.9, y, 2.6, { tint: 0x9fd0b8 });
      // drafting table
      b.local(-2.6, y, 1.6, 2.2, () => { b.box('planks', 0, 0.85, 0, 1.4, 0.04, 0.95, { rx: 0.35, tint: 0xb79468 }); for (const s of [-1, 1]) { b.beam('wood', [s * 0.6, 0, 0.35], [s * 0.6, 1, -0.25], 0.06, 0.06, { tint: 0x7d5838 }); b.beam('wood', [s * 0.6, 0, -0.35], [s * 0.6, 0.78, 0.25], 0.06, 0.06, { tint: 0x7d5838 }); } b.box('plain', 0, 0.895, 0.01, 1.05, 0.006, 0.7, { rx: 0.35, tint: 0x2f5f8f, bevel: 0 }); b.solidBox(0, 0, 0, 1.4, 1, 0.8); });
      for (const x of [-2.6, 2.2]) { b.cyl('plain', x, 3.4, 0, 0.012, 0.6, { tint: 0x222222 }); b.cyl('metal', x, 3.15, 0, 0.3, 0.2, { r2: 0.06, tint: 0x3f6a5a }); b.ball(glow(b.ctx, 0xffe0a0, 6, 2), x, 3.14, 0, 0.09); }
    });
    b.light(-3.5, 2, -1, { color: 0x58ffc0, intensity: 12, dist: 8, always: true }); b.light(1.5, 2.9, 0, { color: 0xffdca0, intensity: 16, dist: 10, always: true });

    tesla(b, -8.3, 1.5);
    cornCannon(b, 8.6, 1.5);
    b.prop('crate', 6.5, 0, -3.5); b.prop('tyre', 6.6, 0, -2.4); b.prop('tyre', 6.6, 0.22, -2.4); b.prop('barrel', -6.5, 0, -2.5, { tint: 0xe0b060 });
  });
}

function tesla(b: Builder, x: number, z: number) {
  b.local(x, 0, z, 0, () => {
    b.cyl('concrete', 0, -0.3, 0, 1.5, 0.65, { seg: 8 }); b.solidCyl(0, 0, 0, 1.45, 0.35);
    for (let i = 0; i < 4; i++) { const a = i * HALF_PI + 0.785; b.cyl('ceramic', Math.sin(a) * 0.75, 0.35, Math.cos(a) * 0.75, 0.1, 0.5, { tint: 0x6b4a3a }); for (let j = 0; j < 3; j++) b.torus('ceramic', Math.sin(a) * 0.75, 0.45 + j * 0.14, Math.cos(a) * 0.75, 0.1, 0.035, { tint: 0x7d5744 }); }
    b.cyl('wood', 0, 0.85, 0, 1, 0.1, { tint: 0x6f4d33, seg: 24 });
    for (let i = 0; i < 9; i++) b.torus('copper', 0, 1.02 + i * 0.07, 0, 0.82 - i * 0.035, 0.024, { seg: 26 });
    b.cyl('ceramic', 0, 0.95, 0, 0.26, 3.6, { tint: 0xd8d0c0 }); for (let i = 0; i < 34; i++) b.torus('copper', 0, 1.7 + i * 0.08, 0, 0.27, 0.03, { seg: 14 });
    b.torus('metal', 0, 4.85, 0, 0.72, 0.24, { tint: 0xe6ebee, seg: 30 }); b.cyl('metal', 0, 4.5, 0, 0.5, 0.5, { tint: 0xc8ced0 }); b.cyl('metal', 0, 5, 0, 0.03, 0.8, { tint: 0xc8ced0 }); b.ball('metal', 0, 5.85, 0, 0.12, { tint: 0xe6ebee });
    b.solidCyl(0, 0, 0, 0.95, 5);
    b.near(60, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.box('metal', Math.sin(a) * 2, -0.3, Math.cos(a) * 2, 0.06, 1.1, 0.06, { tint: 0xe8b92c }); } b.torus('rope', 0, 0.7, 0, 2, 0.015, { tint: 0xe8b92c }); b.sign({ x: 0, y: 0.45, z: 2.02, w: 0.7, h: 0.45, text: 'DANGER', sub: 'it tickles', bg: '#e8b92c', fg: '#1a1a1a', res: 240, font: 'Impact, sans-serif' }); });
    // jagged discharges, shown a few frames at a time
    const arc = glow(b.ctx, 0x8fc8ff, 14, 8, 0xffffff), arcs: THREE.Group[] = [];
    for (let k = 0; k < 5; k++) arcs.push(b.moving(0, 4.85, 0, 0, () => b.noShadow(() => {
      const jag = (from: V3, d: V3, n: number, r: number): V3[] => { const p: V3[] = [from]; for (let i = 1; i <= n; i++) p.push([from[0] + (d[0] * i) / n + b.rnd(-0.22, 0.22), from[1] + (d[1] * i) / n + b.rnd(-0.22, 0.22), from[2] + (d[2] * i) / n + b.rnd(-0.22, 0.22)]); b.tube(arc, p, (t) => r * (1 - t * 0.7), { seg: 4 }); return p; };
      const p = jag([0.95, 0, 0], k < 2 ? [1.6, -3.9, 0.6] : [b.rnd(1.2, 2.2), b.rnd(-0.6, 1.6), b.rnd(-1, 1)], 9, 0.03);
      jag(p[4], [b.rnd(0.3, 0.9), b.rnd(-0.6, 0.6), b.rnd(-0.8, 0.8)], 5, 0.018); jag(p[6], [b.rnd(-0.2, 0.7), b.rnd(-0.5, 0.7), b.rnd(-0.6, 0.6)], 4, 0.014);
    })));
    let next = 0, burst = 0;
    b.tick((dt, t) => {
      burst -= dt;
      if (t > next) { burst = 0.35 + Math.random() * 0.7; next = t + burst + 0.6 + Math.random() * 2.6; }
      for (const a of arcs) { a.visible = burst > 0 && Math.random() < 0.38; if (a.visible) a.rotation.y = Math.random() * 6.283; }
    }, 120);
    b.light(0, 5.2, 0, { color: 0x86bcff, intensity: 14, dist: 12, flicker: 1 });
  });
}

/** Corn cannon: a turret that is always looking for Allen. */
function cornCannon(b: Builder, x: number, z: number) {
  b.local(x, 0, z, 0, () => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const a = ((i + j * 0.5) / 9) * 6.283; if (Math.cos(a) < -0.8) continue; b.local(Math.sin(a) * 1.6, j * 0.24, Math.cos(a) * 1.6, a, () => b.ball('fabric', 0, 0.12, 0, 0.42, { sx: 1.25, sy: 0.34, sz: 0.62, tint: 0xa8966c, lump: 0.05 })); }
    b.solidCyl(0, 0, 0, 1.75, 0.5); b.cyl('metal', 0, 0, 0, 0.55, 0.55, { tint: 0x4b5250 }); b.cyl('metal', 0, 0.55, 0, 0.38, 0.3, { tint: 0x6a7270 });
    const g = b.moving(0, 1.15, 0, 0, () => {
      b.box('metal', 0, -0.32, 0, 0.9, 0.3, 0.75, { tint: 0x5f7a4a }); for (const s of [-1, 1]) b.box('metal', s * 0.38, -0.1, 0, 0.1, 0.62, 0.5, { tint: 0x5f7a4a });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cyl('metal', Math.sin(a) * 0.14, 0.25 + Math.cos(a) * 0.14 - 0.85, 0.75, 0.055, 1.7, { rx: HALF_PI, tint: 0x3f4446, seg: 10 }); }
      for (const q of [0.1, 0.75, 1.45]) b.torus('copper', 0, 0.25, q, 0.215, 0.03, { rx: HALF_PI });
      b.box('metal', 0, 0.02, -0.35, 0.5, 0.5, 0.6, { tint: 0x5f7a4a }); b.cyl('planks', 0, 0.52, -0.3, 0.16, 0.5, { r2: 0.34, tint: 0xb79468, seg: 12 });
      for (let i = 0; i < 7; i++) b.cyl('ceramic', Math.sin(i * 2.4) * 0.17, 0.85 + (i % 3) * 0.05, -0.3 + Math.cos(i * 2.4) * 0.17, 0.035, 0.24, { r2: 0.015, rx: b.rnd(-0.6, 0.6), rz: b.rnd(-0.6, 0.6), tint: 0xe8c33c, seg: 7 });
      b.ball(glow(b.ctx, 0xff3020, 6, 3, 0x300404), 0.3, 0.42, 0.25, 0.05);
    });
    b.tick((_d, t) => { g.rotation.y = Math.sin(t * 0.35) * 0.9; g.rotation.x = -0.12 + Math.sin(t * 0.6) * 0.06; }, 110);
    b.sign({ x: 1.9, y: 0.7, z: 1.1, yaw: 0.5, w: 0.9, h: 0.5, text: 'CORN CANNON', sub: 'points at Allen (theoretically)', posts: true, res: 220 });
  });
}

/* ───────── yard ───────── */
function stall(b: Builder) {
  // Rickley stands at the anchor; the stall is behind and beside him
  b.at(-14, -10, 0.5, () => {
    b.ctx.world.clear(-14, -10, 4);
    const P = { tint: 0x9f8364 };
    for (const [x, z, h] of [[-2.2, -3.6, 2.7], [2.2, -3.6, 2.7], [-2.2, -1.4, 3.1], [2.2, -1.4, 3.1]]) { b.box('wood', x, -0.4, z, 0.13, h + 0.4, 0.13, P); b.solidBox(x, 0, z, 0.16, h, 0.16, 0, true); }
    for (let i = 0; i < 9; i++) b.box('planks', -2.05 + i * 0.51, 0.05, -3.62, 0.48, 2.3, 0.04, { tint: 0xa88a68, vary: 0.15 });
    b.solidBox(0, 0, -3.62, 4.5, 2.4, 0.12);
    b.awning(0, 3.15, -3.9, 5, 3.3, -0.0, { a: 0xb5402f, b: 0xf2ead8, valance: 0.28 });
    b.box('planks', 0, 0.75, -2.75, 3.9, 0.07, 0.8, { tint: 0xb79468 }); b.box('planks', 0, 0.05, -2.4, 3.9, 0.7, 0.05, { tint: 0xa88a68, grain: 'y' }); b.solidBox(0, 0, -2.75, 3.9, 0.85, 0.8);
    b.near(60, () => {
      b.prop('pumpkin', -1.5, 0.82, -2.75, { scale: 0.75, solid: false }); b.prop('pumpkin', -1.05, 0.82, -2.85, { scale: 0.55, solid: false }); b.prop('appleBasket', -0.45, 0.82, -2.75, { solid: false, scale: 0.9 }); b.prop('cabbage', 0.15, 0.8, -2.75, { scale: 0.9 }); b.prop('cabbage', 0.5, 0.8, -2.85, { scale: 0.75 }); b.prop('basket', 1.05, 0.82, -2.75, { solid: false }); for (let i = 0; i < 6; i++) b.ball('bark', 1.05 + b.rnd(-0.1, 0.1), 1.08, -2.75 + b.rnd(-0.1, 0.1), 0.07, { lump: 0.15, tint: 0x6b4a30 }); b.prop('mug', 1.6, 0.82, -2.6, { tint: 0xd8b04a });
      b.prop('crate', 2.95, 0, -2.4, { yaw: 0.2 }); b.prop('crate', 3, 0.69, -2.4, { yaw: -0.15, scale: 0.85 }); b.prop('sack', -2.95, 0, -2.2); b.prop('sack', -3.2, 0, -2.8, { yaw: 1 }); b.prop('sackOpen', -2.85, 0, -3.2); b.prop('lantern', -1.9, 2.1, -1.45); b.prop('shovel', 2.6, 0, -3.4, { rx: -0.12 });
      b.sign({ x: 0, y: 2.0, z: -3.56, w: 2.3, h: 0.55, text: "RICKLEY'S", sub: 'Produce · Bounties · Opinions', bg: '#e8d8b0', fg: '#6a2f1c' });
      b.sign({ x: 0.9, y: 0.25, z: -2.35, w: 1.3, h: 0.34, text: 'Free advice: 5 truffles', bg: '#3b4a3a', fg: '#f0ead0', res: 220 });
      b.ctx.world.clear(-14, -10, 3);
    });
    b.light(-1.9, 2.4, -1.2, { intensity: 16, dist: 9, flicker: 0.25 });
  });
}

function yard(b: Builder) {
  // bounty board
  b.at(-6, -10.7, 0, () => {
    for (const s of [-1, 1]) { b.box('wood', s * 1.15, -0.4, 0, 0.15, 2.75, 0.15, { tint: 0x80644a }); b.solidBox(s * 1.15, 0, 0, 0.2, 2.2, 0.2, 0, true); }
    for (let i = 0; i < 5; i++) b.box('planks', 0, 0.8 + i * 0.24, 0, 2.2, 0.225, 0.05, { tint: 0xa88a68, vary: 0.15 });
    b.solidBox(0, 0.5, 0, 2.3, 1.6, 0.16, 0, true);
    b.shedRoof(0, 2.55, -0.45, 2.8, 0.9, 0.18, { solid: false, tint: 0x9a9088 });
    const notes: [number, number, string, string][] = [[-0.72, 1.32, 'WANTED', 'GRILLBOTS\n(several)'], [-0.1, 1.42, 'WANTED', 'ALLEN B. HWANG\nfor hunger'], [0.62, 1.34, 'LOST', 'one pie\nvery sad'], [-0.6, 0.86, 'REWARD', 'truffles,\nprobably'], [0.05, 0.9, 'WANTED', 'the KEBAB KING\n(no relation)'], [0.7, 0.85, 'NOTICE', 'no tickling\n— K.']];
    notes.forEach(([x, y, t, s], i) => b.sign({ x, y, z: 0.05, rz: (i % 2 ? 1 : -1) * 0.05, w: 0.46, h: 0.5, text: t, sub: s, bg: i % 3 ? '#e9dcb9' : '#f2ead2', fg: '#4a2a18', board: false, res: 320 }));
    b.sign({ x: 0, y: 2.08, z: 0.05, w: 1.5, h: 0.3, text: 'BOUNTIES', bg: '#6a2f1c', fg: '#f4e2b0' });
    b.prop('lantern', 1.15, 2.35, 0.1);
  });
  // dinner bell
  b.at(4, -8, 0, () => {
    b.box('wood', 0, -0.4, 0, 0.16, 3, 0.16, { tint: 0x80644a }); b.beam('wood', [0, 2.5, 0], [0.9, 2.5, 0], 0.11, 0.12, { tint: 0x80644a }); b.beam('wood', [0, 2, 0], [0.48, 2.44, 0], 0.08, 0.08, { tint: 0x80644a }); b.solidBox(0, 0, 0, 0.2, 2.6, 0.2, 0, true);
    const bell = b.moving(0.68, 2.4, 0, 0, () => { b.lathe('gold', 0, 0, 0, [[0.25, -0.42], [0.235, -0.38], [0.19, -0.26], [0.15, -0.1], [0.08, -0.03], [0, -0.02]], { seg: 20, tint: 0xd8b060 }); b.lathe('gold', 0, 0, 0, [[0.05, -0.05], [0.13, -0.12], [0.17, -0.27], [0.24, -0.42]].reverse() as [number, number][], { seg: 20, tint: 0x6a5020 }); b.ball('metal', 0, -0.42, 0, 0.05, { tint: 0x444444 }); b.rope([0, -0.42, 0], [0.02, -1.1, 0.02], 0, 0.01); });
    b.tick((_d, t) => { bell.rotation.z = Math.sin(t * 1.7) * 0.06; }, 60);
    b.cyl('stone', 0, -0.2, 0, 0.45, 0.28, { seg: 9 });
  });
  // string lights around the edge of the yard
  const poles: [number, number][] = [[-25, -17], [-4, -20], [9, -27], [30, -9], [31, 23], [18, 42], [-12, 38], [-29, 25]];
  b.at(0, 0, 0, () => {
    for (const [x, z] of poles) { b.cyl('wood', x, -0.4, z, 0.08, 4.9, { r2: 0.06, tint: 0x80644a }); b.solidCyl(x, 0, z, 0.12, 4, true); }
    for (let i = 0; i < poles.length; i++) { const [x, z] = poles[i], [u, v] = poles[(i + 1) % poles.length]; if (i === 1) continue; b.stringLights([x, 4.4, z], [u, 4.4, v], 0.9, 1.1); }
    b.bunting([-4, 4.3, -20], [9, 4.3, -27], 0.5);
    for (const [x, z] of [[-24, -13], [30, -7], [18, 40]]) { b.prop('lanternPost', x, 0, z, { yaw: b.rnd(0, 6) }); b.light(x, 1.9, z, { intensity: 18, dist: 11, flicker: 0.2 }); }
    b.prop('bench', -24.5, 0, 3, { yaw: HALF_PI }); b.prop('bench', 26.6, 0, 1, { yaw: -HALF_PI - 0.2 }); b.prop('hay', -23, 0, -20, { yaw: 0.6 }); b.prop('hay', -22.6, 0.46, -20.1, { yaw: 0.4 }); b.prop('hay', -22, 0, -20.6, { yaw: 0.9 });
    b.prop('wheelbarrow', -27, 0, 8, { yaw: 1.2 });
    // well
    b.local(-1, 0, 45.5 - 3, 0, () => {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const a = ((i + (j % 2) * 0.5) / 12) * 6.283; b.local(-6 + Math.sin(a) * 1.05, j * 0.23 - 0.05, Math.cos(a) * 1.05, a, () => b.box('concrete', 0, 0, 0, 0.54, 0.22, 0.32, { vary: 0.16, bevel: 0.03 })); }
      b.cyl('plain', -6, 0.2, 0, 0.9, 0.02, { tint: 0x0c1416 }); b.solidCyl(-6, 0, 0, 1.2, 0.95);
      for (const s of [-1, 1]) b.box('wood', -6 + s * 1.05, 0, 0, 0.14, 2.5, 0.14, { tint: 0x80644a }); b.cyl('wood', -6, 1.4, 0, 0.1, 2, { rz: HALF_PI, tint: 0x9a744f });
      b.gableRoof({ x: -6, y: 2.4, w: 2.4, d: 1.7, h: 0.8, over: 0.3, solid: false, tint: 0x9a9088 }); b.rope([-6, 2.4, 0], [-6, 1.3, 0], 0, 0.014); b.prop('bucket', -6, 1, 0, { solid: false });
    });
  });
}

/* ───────── growing things ───────── */
function garden(b: Builder) {
  // raised beds left open for the truffle plots; the middle aisle stays clear
  b.at(-42, 10, 0, () => {
    b.ctx.world.clear(-42, 10, 7.5);
    for (const x of [-4.4, 4.4]) for (const z of [-4.2, 0, 4.2]) {
      b.patch(x, z, 3.4, 3.2, { tint: 0x77604a, rect: true, edge: 0.18, lift: 0.05 });
      for (const s of [-1, 1]) { b.box('planks', x, -0.15, z + s * 1.6, 3.5, 0.34, 0.07, { tint: 0x9a7a58 }); b.box('planks', x + s * 1.72, -0.15, z, 0.07, 0.34, 3.2, { tint: 0x9a7a58, grain: 'z' }); }
    }
    b.fence([[-7.5, -7.2], [-1.6, -7.2]], { style: 'picket', h: 0.85 }); b.fence([[1.6, -7.2], [7.5, -7.2]], { style: 'picket', h: 0.85 });
    b.fence([[-7.5, 7.2], [-7.5, -7.2]], { style: 'picket', h: 0.85 }); b.fence([[7.5, 7.2], [1.6, 7.2]], { style: 'picket', h: 0.85 }); b.fence([[-1.6, 7.2], [-7.5, 7.2]], { style: 'picket', h: 0.85 });
    b.fence([[7.5, -7.2], [7.5, -1.5]], { style: 'picket', h: 0.85 }); b.fence([[7.5, 1.5], [7.5, 7.2]], { style: 'picket', h: 0.85 });
    b.prop('bucket', 1.9, 0, 6.3); b.prop('hoe', -7.3, 0, 6.3, { rz: -0.1 }); b.prop('scarecrowPost', -7, 0, -6.4, { yaw: 0.6 }); b.prop('wheelbarrow', -1, 0, -6, { yaw: 1.9 });
    b.sign({ x: 8.6, y: 0.75, z: -2.3, yaw: HALF_PI, w: 1.3, h: 0.65, text: 'TRUFFLE GARDEN', sub: 'shh. they are shy', posts: true, res: 200 });
    b.near(60, () => { for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; b.prop(b.pick(['flowers', 'mushroom', 'tuft']), s * b.rnd(6.5, 7.2), 0, b.rnd(-6.8, 6.8), { yaw: i, tint: b.pick([0xffffff, 0xf3c9d8, 0xd8c8f8]) }); } });
  });
}

function fields(b: Builder) {
  const ctx = b.ctx;
  // corn to the west: wander in, something is usually in there
  paintPath('dirt', [[-64, 12]], 24, 0.9);
  b.near(190, () => b.at(-64.5, 11, 0, () => {
    for (let r = 0; r < 14; r++) for (let i = 0; i < 34; i++) {
      const x = -8.5 + r * 1.3, z = -13 + i * 0.78;
      if (Math.hypot(x + 1, z - 2) < 2.6 || (Math.abs(z - 2) < 0.8 && x > 0) || b.rnd() < 0.05) continue;
      b.drop('cornstalk', x + b.rnd(-0.1, 0.1), z + b.rnd(-0.15, 0.15), { yaw: b.rnd(0, 6.3), scale: b.rnd(0.85, 1.2), tint: b.pick([0xffffff, 0xf4ffe0, 0xfff0c8]) });
    }
    b.drop('scarecrowPost', -1.6, 2.6, { yaw: HALF_PI, scale: 1.1 }); b.drop('crate', -2.3, 1.2, { yaw: 0.5 });
  }));
  for (let x = -73; x < -55; x += 5) for (let z = 0; z < 26; z += 5) ctx.world.clear(x, z, 3.4);
  // pumpkins, cabbages and carrots to the east
  b.at(62, -22, 0, () => {
    for (let x = -10; x <= 10; x += 5) for (let z = -13; z <= 13; z += 5) ctx.world.clear(62 + x, -22 + z, 3.5);
    for (let r = 0; r < 10; r++) {
      const z = -12.5 + r * 2.7;
      paintPath('dirt', [[51.5, -22 + z], [72.5, -22 + z]], 2.4, 0.9);
      b.sheet('dirt', 2, 26, (u, v) => { const q = (u - 0.5) * 2, px = -10.5 + v * 21, pz = z + q * 0.8; return [px, b.gy(px, pz) + 0.02 + 0.2 * (1 - q * q), pz]; }, { tint: 0x8c6a4e });
      for (let i = 0; i < 20; i++) {
        const x = -10 + i * 1.05 + b.rnd(-0.1, 0.1), y = b.gy(x, z) + 0.17, yaw = b.rnd(0, 6.3);
        if (r < 4) { if (i % 2 === 0) b.prop('pumpkin', x, y, z, { yaw, scale: b.rnd(0.8, 1.7), tint: b.pick([0xffffff, 0xffe0b0, 0xffd0c0]) }); }
        else if (r < 7) b.prop('cabbage', x, y, z, { yaw, scale: b.rnd(1.1, 1.5) });
        else if (r < 8) b.prop('lettuce', x, y, z, { yaw, scale: b.rnd(1.1, 1.5) });
        else if (i % 2 === 0) b.prop('carrotRow', x + 0.5, y, z, { scale: [1.5, 1.5, 1.5] });
      }
    }
    b.drop('scarecrowPost', 0.5, -6.4, { yaw: -1 }); b.drop('crateOpen', -11.6, 3, { yaw: 0.2 }); b.drop('bucket', -11.4, 4.2); b.drop('hoe', -11.8, 2, { rz: 0.9 });
    for (const [z, t] of [[-8.5, 'PUMPKINS'], [1, 'CABBAGES'], [9, 'CARROTS*']] as const) b.sign({ x: -11.6, y: b.gy(-11.6, z) + 0.5, z, yaw: -HALF_PI, w: 0.95, h: 0.34, text: t, posts: true, res: 200, sub: t === 'CARROTS*' ? '*Allen does not like these' : undefined });
  });
  // wheat behind the training yard
  b.near(150, () => b.at(63, 45, 0.2, () => { for (let r = 0; r < 16; r++) for (let i = 0; i < 18; i++) { const x = -7.5 + r, z = -9 + i; if (Math.hypot(x * 0.9, z) > 10.5) continue; b.drop('wheat', x * 0.95 + b.rnd(-0.2, 0.2), z + b.rnd(-0.2, 0.2), { yaw: b.rnd(0, 6), scale: [1.3, b.rnd(0.9, 1.2), 1.3] }); } }));
  for (const [x, z] of [[58, 40], [66, 40], [60, 48], [67, 48], [63, 44]]) ctx.world.clear(x, z, 5);
  b.at(57, 30, 0, () => { b.drop('hayRound', 0, 0, { yaw: 0.5 }); b.drop('hayRound', 2.2, 1.2, { yaw: 1.1 }); });
}

function pens(b: Builder) {
  // hog pen
  b.at(-34, 43.5, 0, () => {
    b.ctx.world.clear(-34, 43.5, 6.5);
    b.patch(0, 0, 11, 10, { tint: 0x8a6a50 }); b.patch(2.4, 1.6, 4, 3, { mat: 'mud', tint: 0x5f4634, lift: 0.05 });
    b.fence([[1.3, -5], [5.6, -5], [5.6, 5], [-5.6, 5], [-5.6, -5], [-1.3, -5]], { h: 1.05 });
    b.beam('planks', [1.3, 1, -5], [2.2, 1, -7.3], 0.05, 0.12, { tint: OLD }); b.beam('planks', [1.3, 0.5, -5], [2.2, 0.5, -7.3], 0.05, 0.12, { tint: OLD });
    b.local(-3.2, 0, 2.9, 2.6, () => { b.room({ w: 2.6, d: 2.2, h: 1.35, t: 0.08, mat: 'planks', tint: 0xa8937a, gable: 0.8, ridge: 'z', posts: false, front: [{ kind: 'hole', w: 1.3, h: 1.3, arch: true }] }); b.gableRoof({ y: 1.35, w: 2.6, d: 2.2, h: 0.8, ridge: 'z', over: 0.3, mat: 'corrugated', tint: 0xa08878 }); b.prop('hayLoose', 0, -0.1, 0, { scale: 0.8 }); b.sign({ x: 0, y: 1.5, z: 1.2, w: 0.9, h: 0.3, text: 'HOGTEL', res: 220 }); });
    b.prop('trough', 3.6, 0, -3.3, { yaw: 0.1 }); b.prop('bucket', 4.9, 0, -4.2); b.prop('hayLoose', -3.8, -0.1, -3.2);
    for (const [x, t] of [[-0.9, 0xb3261e], [0.1, 0x9fb13c]]) b.ball('ceramic', 3.6 + x * 0.5, 0.36, -3.3, 0.06, { tint: t });
  });
  // mud pit
  // the long table: nineteen places, whoever turns up
  b.at(ANCHORS.supper.x, ANCHORS.supper.z, 0, () => {
    b.box('planks', 0, 0.7, 0, 5.4, 0.07, 1.15, { tint: 0x9a744f }); b.solidBox(0, 0, 0, 5.4, 0.77, 1.15);
    for (const x of [-2.3, 0, 2.3]) for (const z of [-0.42, 0.42]) b.box('wood', x, -0.2, z, 0.12, 0.9, 0.12, { tint: 0x6f4d33 });
    for (const z of [-1.1, 1.1]) { b.box('planks', 0, 0.4, z, 5.2, 0.06, 0.34, { tint: 0x8a6446 }); for (const x of [-2.2, 2.2]) b.box('wood', x, -0.2, z, 0.1, 0.6, 0.28, { tint: 0x6f4d33 }); }
    b.near(45, () => {
      b.box('fabric', 0, 0.772, 0, 4.9, 0.008, 0.44, { tint: 0xa8322a });
      for (const x of [-1.9, -0.65, 0.65, 1.9]) for (const s of [-1, 1]) b.prop('plate', x, 0.775, s * 0.38, { solid: false });
      for (const [n, x, z] of [['pie', -1.3, 0], ['pie', 1.3, 0.04], ['lantern', 0, 0], ['mug', -2.3, 0.2], ['mug', 0.3, 0.32], ['mug', 2.3, -0.2]] as const) b.prop(n, x, 0.78, z, { solid: false });
    });
    for (const x of [-3.3, 3.3]) { b.cyl('wood', x, -0.4, -1.8, 0.07, 3.3, { tint: 0x6f4d33, solid: true }); b.cyl('wood', x, -0.4, 1.8, 0.07, 3.3, { tint: 0x6f4d33, solid: true }); }
    for (const z of [-1.8, 1.8]) for (let i = 0; i <= 14; i++) { const u = i / 14, x = -3.3 + u * 6.6; b.ball(glow(b.ctx, 0xffd890, 5, 2.4), x, 2.85 - Math.sin(u * Math.PI) * 0.4, z, 0.045, { seg: 8 }); }
    b.light(0, 2.4, 0, { color: 0xffcf8a, intensity: 16, dist: 9 });
  });
  b.at(18, 34, 0, () => {
    b.ctx.world.clear(18, 34, 5.5);
    b.patch(0, 0, 12, 10, { tint: 0x7a5c44, edge: 0.4 }); b.patch(0, 0, 8.4, 6.8, { mat: 'mud', tint: 0x4c3626, lift: 0.07, edge: 0.25 });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283 + b.rnd(-0.1, 0.1), r = b.rnd(3.5, 4.3); b.ball('dirt', Math.sin(a) * r * 1.1, 0.02, Math.cos(a) * r * 0.9, b.rnd(0.3, 0.55), { sy: 0.4, lump: 0.25, tint: 0x6b4c36 }); }
    b.near(50, () => { for (let i = 0; i < 9; i++) { b.ball('ceramic', b.rnd(-3, 3), 0.06, b.rnd(-2.4, 2.4), b.rnd(0.05, 0.11), { sy: 0.5, tint: 0x54402f }); } b.prop('tyre', 3.3, 0.02, -2.2, { rx: 0.1, solid: false }); });
    b.sign({ x: -4.8, y: 0.8, z: -3.2, yaw: -0.5, w: 1.3, h: 0.66, text: 'MUD PIT', sub: 'the good mud', posts: true, res: 200 });
    b.prop('reeds', 4.9, 0, 2.2, { scale: 0.8 }); b.prop('reeds', -4.4, 0, 2.7, { scale: 0.7 });
  });
}

function training(b: Builder) {
  b.at(36, 46, Math.PI, () => {
    const c = b.ctx.world;
    c.clear(36, 46, 10);
    paintPath('dirt', [[36, 46]], 17, 0.9);
    b.fence([[3, 8.6], [9.6, 8.6], [9.6, -8.6], [-9.6, -8.6], [-9.6, 8.6], [-3, 8.6]], { style: 'rope', h: 1, step: 3.2 });
    for (const s of [-1, 1]) { b.box('wood', s * 3, -0.4, 8.6, 0.2, 4, 0.2, { tint: 0x80644a }); b.solidBox(s * 3, 0, 8.6, 0.24, 3.4, 0.24, 0, true); }
    b.beam('wood', [-3.4, 3.5, 8.6], [3.4, 3.5, 8.6], 0.2, 0.22, { tint: 0x80644a }); b.sign({ x: 0, y: 2.7, z: 8.62, w: 3.4, h: 0.66, text: 'TRAINING YARD', sub: 'they started it', double: true });
    for (const [x, z] of [[-7, -5.6], [-4.2, -6.6], [-1.2, -7]]) b.prop('dummy', x, 0, z, { yaw: -x * 0.05 });
    for (const [x, z] of [[2.6, -7.2], [5.2, -6.8], [7.7, -5.8]]) b.prop('target', x, 0, z, { yaw: -x * 0.07 });
    b.near(80, () => {
      // weapon rack, chalk ring, scoreboard
      b.local(8.7, 0, 1, -HALF_PI, () => { for (const s of [-1, 1]) b.box('wood', s * 1.1, 0, 0, 0.09, 1.35, 0.3, { tint: 0x7d5838 }); b.box('wood', 0, 1.1, 0, 2.2, 0.08, 0.08, { tint: 0x7d5838 }); b.box('wood', 0, 0.25, 0, 2.2, 0.08, 0.2, { tint: 0x7d5838 }); ['pitchfork', 'shovel', 'axe', 'hoe', 'rake'].forEach((n, i) => b.prop(n, -0.85 + i * 0.42, 0.28, 0.1, { rx: -0.1 })); b.solidBox(0, 0, 0, 2.3, 1.2, 0.35, 0, true); });
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; b.box('plain', Math.sin(a) * 4, 0.045, Math.cos(a) * 4, 0.5, 0.012, 0.09, { yaw: a, tint: 0xeee6d4, bevel: 0 }); }
      b.sign({ x: -8.9, y: 0.8, z: 0.5, yaw: HALF_PI, w: 1.9, h: 1.2, text: 'KENJI 214', sub: 'DUMMY 0\nALLEN owes us a fence', bg: '#22332c', fg: '#e8efe6', posts: true });
      b.prop('hay', -8.6, 0, 5, { yaw: 1.5 }); b.prop('hay', -8.5, 0, 6.2, { yaw: 1.7 }); b.prop('bench', 7.6, 0, 6.4, { yaw: -0.9 }); b.prop('barrelOpen', 8.6, 0, 3.4); b.prop('bucket', 8.3, 0, 4.3);
    });
  });
}

/* ───────── landmarks ───────── */
function windmill(b: Builder) {
  b.at(50, -56, -0.55, () => {
    b.ctx.world.clear(50, -56, 7);
    b.lathe('stone', 0, -0.6, 0, [[3.5, 0], [3.3, 2.6], [3.45, 2.65], [3.45, 2.9]], { seg: 24, tint: 0xd8cfc0 }); b.lathe('paint', 0, 2.3, 0, [[3.1, 0], [2.1, 8.4]], { seg: 8, tint: 0xf0ebdf }); b.solidCyl(0, 0, 0, 3.35, 2.4); b.solidCyl(0, 2.3, 0, 2.7, 8.5);
    b.lathe('wood', 0, 2.32, 0, [[0, 0], [4.1, 0], [4.1, 0.1], [0, 0.1]], { seg: 16, tint: 0xa88a68 }); b.solidCyl(0, 2.2, 0, 4.1, 0.22);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; b.cyl('paint', Math.sin(a) * 4, 2.4, Math.cos(a) * 4, 0.035, 0.9, { tint: TRIM, seg: 6 }); b.beam('wood', [Math.sin(a) * 4, 2.3, Math.cos(a) * 4], [Math.sin(a) * 3.35, 1.5, Math.cos(a) * 3.35], 0.09, 0.09, { tint: 0x8b6a4c }); } b.torus('paint', 0, 3.3, 0, 4, 0.04, { tint: TRIM, seg: 32 });
    b.local(0, 0, 3.25, 0, () => { b.box('paint', 0, 0, 0, 1.3, 2.1, 0.25, { tint: 0x4f7a5c, grain: 'y' }); b.box('wood', 0, 2.08, 0, 1.6, 0.16, 0.35, { tint: 0x80644a }); });
    for (const [y, a] of [[5, 0.4], [5, -2.2], [7.8, 0.9], [7.8, 3.5]]) { const r = 2.95 - (y - 2.3) * 0.12; b.local(Math.sin(a) * r, y, Math.cos(a) * r, a, () => { b.box('window', 0, 0, 0, 0.6, 0.85, 0.08, { bevel: 0, rx: -0.118 }); for (const s of [-1, 1]) b.box('paint', s * 0.33, -0.05, 0, 0.07, 0.95, 0.14, { rx: -0.118, tint: 0x4f7a5c }); b.box('paint', 0, -0.08, 0.02, 0.8, 0.08, 0.2, { tint: 0x4f7a5c }); }); }
    b.lathe('shingle', 0, 10.6, 0, [[2.45, 0], [2.35, 0.5], [1.7, 1.5], [0.7, 2.2], [0, 2.4]], { seg: 16, tint: 0x8a7468 }); b.cyl('wood', 0, 11.15, 2.3, 0.2, 2, { rx: HALF_PI, tint: 0x6f4d33 });
    const sails = b.moving(0, 11.3, 3.35, 0, () => {
      b.cyl('wood', 0, -0.25, 0, 0.35, 0.5, { rx: HALF_PI, tint: 0x6f4d33 });
      for (let i = 0; i < 4; i++) {
        const a = i * HALF_PI, c = Math.cos(a), s = Math.sin(a), R = (x: number, y: number, z = 0): V3 => [x * c - y * s, x * s + y * c, z];
        b.beam('wood', R(0, 0), R(0, 7.4), 0.14, 0.14, { tint: 0x8b6a4c });
        for (let j = 0; j < 12; j++) b.beam('wood', R(-0.1, 1.3 + j * 0.54), R(1.35, 1.3 + j * 0.54, 0.16), 0.045, 0.045, { tint: 0x9a7a58 });
        for (const x of [0.65, 1.32]) b.beam('wood', R(x, 1.25, x * 0.12), R(x, 7.3, x * 0.12), 0.045, 0.045, { tint: 0x9a7a58 });
        b.poly('fabric', [R(0.1, 1.3, -0.02), R(1.3, 1.3, 0.13), R(1.3, 7.2, 0.13), R(0.1, 7.2, -0.02)], { tint: 0xe9dfc6, back: true });
      }
    });
    b.tick((dt) => { sails.rotation.z -= dt * 0.42; });
    b.prop('sack', 4.2, 0, 2, { yaw: 1 }); b.prop('sack', 4.6, 0, 1.5); b.prop('sack', 4.35, 0.5, 1.75, { yaw: 2, solid: false }); b.prop('wheel', -3.7, 0, 1.6, { yaw: 1.1, rz: 0.2, solid: false }); b.prop('barrel', -4.2, 0, 0.6);
    b.light(0, 2.9, 4.4, { intensity: 14, dist: 10 }); b.near(70, () => b.prop('lantern', 0.95, 1.7, 3.4));
  });
}

function waterTower(b: Builder) {
  b.at(-14, -62, 0.3, () => {
    const T = { tint: 0x8b6a4c }, H = 8.4, q = 2.3, tq = 1.75;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.beam('wood', [sx * q, -0.4, sz * q], [sx * tq, H, sz * tq], 0.26, 0.26, T); b.solidBox(sx * 2.15, 0, sz * 2.15, 0.35, 5, 0.35); b.cyl('concrete', sx * q, -0.3, sz * q, 0.35, 0.55, { seg: 8 }); }
    for (let k = 0; k < 2; k++) { const y0 = 0.6 + k * 3.8, y1 = y0 + 3.6, r0 = q - (y0 / H) * (q - tq), r1 = q - (y1 / H) * (q - tq); for (const s of [-1, 1]) { b.beam('wood', [-r0, y0, s * r0], [r1, y1, s * r1], 0.1, 0.12, T); b.beam('wood', [r0, y0, s * r0], [-r1, y1, s * r1], 0.1, 0.12, T); b.beam('wood', [s * r0, y0, -r0], [s * r1, y1, r1], 0.1, 0.12, T); b.beam('wood', [s * r0, y0, r0], [s * r1, y1, -r1], 0.1, 0.12, T); b.beam('wood', [-r1, y1, s * r1], [r1, y1, s * r1], 0.14, 0.18, T); b.beam('wood', [s * r1, y1, -r1], [s * r1, y1, r1], 0.14, 0.18, T); } }
    b.cyl('planks', 0, H, 0, 2.9, 0.16, { tint: 0xa88a68 }); b.cyl('planks', 0, H + 0.16, 0, 2.35, 3.5, { seg: 30, tint: 0xb0855c, r2: 2.25 }); for (let i = 0; i < 5; i++) b.torus('rust', 0, H + 0.4 + i * 0.72, 0, 2.35 - i * 0.015, 0.035, { tint: 0x6a5c54, seg: 32 });
    b.lathe('shingle', 0, H + 3.6, 0, [[2.65, 0], [1.3, 0.95], [0, 1.75]], { seg: 20, tint: 0x7d787a }); b.solidCyl(0, H, 0, 2.6, 4);
    b.sign({ x: 0, y: H + 1.2, z: 2.36, w: 3, h: 1.3, text: 'BORPSE BRY', sub: 'population: 3', board: false, bg: '#f0e6cc', fg: '#7c2c1e' });
    b.tube('metal', [[0, H, 0], [0, 3, 0], [0, 0.4, 0]], 0.09, { tint: 0x6f7678 }); b.tube('metal', [[0, 0.9, 0], [0.5, 0.9, 0.4], [0.9, 0.7, 0.7]], 0.05, { tint: 0x6f7678 });
    b.prop('ladder', 2.4, 0, 0, { yaw: HALF_PI, rx: -0.08, scale: [1, 2.8, 1] }); b.prop('bucket', 1, 0, 0.9); b.near(50, () => { b.prop('crate', -1.2, 0, -1.2, { yaw: 0.5 }); b.prop('book', -1.2, 0.7, -1.2, { tint: 0xa8402f }); b.prop('mushroom', -0.5, 0, -1.7); b.prop('mushroom', 1.7, 0, -0.6, { scale: 1.3 }); });
  });
}

function tractor(b: Builder) {
  b.at(44, -15, 2.2, () => {
    b.ctx.world.clear(44, -15, 3);
    const G = { tint: 0xb5352a }, K = { tint: 0x2c2c2e };
    for (const s of [-1, 1]) {
      b.torus('leather', s * 0.85, 0.82, -0.75, 0.6, 0.23, { rz: HALF_PI, tint: 0x2c2b2b, seg: 28 }); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; b.box('leather', s * 0.85, 0.78 + Math.cos(a) * 0.81, -0.75 + Math.sin(a) * 0.81, 0.4, 0.09, 0.06, { rx: a, rz: 0, yaw: s * 0.3, tint: 0x242323 }); }
      b.cyl('metal', s * 0.85, 0.67, -0.75, 0.42, 0.3, { rz: HALF_PI, tint: 0xe2b73c, seg: 20 }); b.cyl('metal', s * 0.99, 0.7, -0.75, 0.14, 0.24, { rz: HALF_PI, tint: 0xb5352a, seg: 10 });
      b.torus('leather', s * 0.68, 0.42, 1.55, 0.29, 0.13, { rz: HALF_PI, tint: 0x2c2b2b, seg: 22 }); b.cyl('metal', s * 0.68, 0.32, 1.55, 0.2, 0.2, { rz: HALF_PI, tint: 0xe2b73c });
      b.sheet('metal', 2, 8, (u, v) => { const a = -1.3 + v * 2.5; return [s * 0.85 + (u - 0.5) * 0.5, 0.82 + Math.cos(a) * 0.95, -0.75 + Math.sin(a) * 0.95]; }, { ...G, back: true });
      b.tube('metal', [[s * 0.3, 1.5, -0.25], [s * 0.35, 1.5, -0.25]], 0.02, K);
    }
    b.box('metal', 0, 0.72, 1, 0.56, 0.72, 1.7, { ...G, bevel: 0.07 }); b.box('metal', 0, 0.62, -0.5, 0.62, 0.5, 1.5, { tint: 0x55595a }); for (let i = 0; i < 7; i++) b.box('metal', 0, 0.84 + i * 0.075, 1.86, 0.46, 0.03, 0.03, K); for (const s of [-1, 1]) { b.ball('metal', s * 0.2, 1.36, 1.84, 0.09, { tint: 0xd8dadc, sz: 0.7 }); b.ball(glow(b.ctx, 0xfff0c0, 3, 0.4), s * 0.2, 1.36, 1.88, 0.07, { sz: 0.5 }); }
    b.cyl('metal', 0.14, 1.42, 1.2, 0.035, 0.75, K); b.cyl('metal', 0.14, 1.55, 1.2, 0.065, 0.35, K); b.beam('metal', [0, 1.3, 0.15], [0, 1.62, -0.2], 0.04, 0.04, K); b.torus('plain', 0, 1.64, -0.22, 0.2, 0.02, { rx: 0.7, tint: 0x1c1c1c });
    b.lathe('metal', 0, 1.25, -0.85, [[0.02, 0], [0.24, 0.03], [0.28, 0.12]], { tint: 0xe2b73c, seg: 14 }); b.beam('metal', [0, 0.9, -0.7], [0, 1.27, -0.85], 0.08, 0.04, K); b.cyl('metal', 0, 0.34, 1.55, 0.05, 1.2, { rz: HALF_PI, ...K });
    b.solidBox(0, 0, 0.3, 1.9, 1.35, 3.6);
    b.sign({ x: 0.29, y: 1.02, z: 1, yaw: HALF_PI, w: 0.9, h: 0.17, text: 'BORPSE-MASTER 3', board: false, bg: '#b5352a', fg: '#f4e2b0', res: 260 }); b.prop('bucket', 1.5, 0, 1.4);
  });
}

/** Pies lost in the line of duty. */
function graves(b: Builder) {
  b.at(35, -41, -0.5, () => {
    b.ctx.world.clear(35, -41, 4);
    const pies: [string, string][] = [['CHERRY', 'Allen got her'], ['PUMPKIN', 'also Allen'], ['APPLE', 'he was so warm'], ['MYSTERY', 'we never knew'], ['ALLEN', '(wishful)']];
    pies.forEach(([n, s], i) => { const x = -2.6 + i * 1.3, z = i % 2 ? -0.4 : 0; b.prop('grave', x, 0, z, { yaw: b.rnd(-0.08, 0.08), rz: b.rnd(-0.05, 0.05) }); b.sign({ x, y: 0.24, z: z + 0.062, w: 0.42, h: 0.34, text: n, sub: s, bg: '#a8a49a', fg: '#2e2b28', board: false, res: 420 }); if (i < 4) { b.lathe('ceramic', x, 0.72, z, [[0, 0], [0.09, 0], [0.13, 0.045], [0.12, 0.05], [0, 0.07]], { tint: 0xcf9142, seg: 14 }); b.prop('flowers', x + 0.05, 0.08, z + 0.75, { scale: 0.6, tint: b.pick([0xf3c9d8, 0xffffff, 0xf0d070]) }); } });
    b.fence([[-3.8, 2], [-3.8, -1.6], [3.4, -1.6], [3.4, 2], [0.8, 2]], { style: 'picket', h: 0.7 }); b.fence([[-3.8, 2], [-0.8, 2]], { style: 'picket', h: 0.7 });
    b.sign({ x: 0, y: 1.1, z: -1.75, w: 2.3, h: 0.5, text: 'FALLEN PIES', sub: 'gone, and quickly', posts: true }); b.prop('stoneLantern', -3.2, 0, 1.2, { scale: 0.7 });
  });
}

function perimeter(b: Builder) {
  b.at(0, 0, 0, () => {
    const lines: [number, number][][] = [
      [[34, 80], [5, 80]], [[-5, 80], [-34, 80], [-55, 59]], [[-61, 53], [-80, 34], [-80, -12.5]], [[-80, -23.5], [-80, -34], [-34, -80], [-5, -80]], [[5, -80], [34, -80], [80, -34], [80, 3]], [[80, 13], [80, 34], [34, 80]],
    ];
    for (const l of lines) b.fence(l, { h: 1.2, step: 2.6 });
    // stone-footed gateposts with a name board
    const gate = (x: number, z: number, yaw: number, w: number, t: string, s: string, big = false) => b.local(x, b.gy(x, z), z, yaw, () => {
      const h = big ? 5 : 3.6;
      for (const q of [-1, 1]) {
        b.box('stone', (q * w) / 2, -0.6, 0, 0.85, 1.75, 0.85, { tint: 0xd8cfc0, bevel: 0.04 }); b.box('stone', (q * w) / 2, 1.15, 0, 1, 0.14, 1, { bevel: 0.03 }); b.box('wood', (q * w) / 2, 1.2, 0, 0.3, h - 1.1, 0.3, { tint: 0x80644a, bevel: 0.03 }); b.solidBox((q * w) / 2, 0, 0, 0.9, h, 0.9);
        b.beam('wood', [(q * w) / 2, h - 1.1, 0], [(q * w) / 2 - q * 0.9, h - 0.15, 0], 0.16, 0.18, { tint: 0x80644a }); b.prop('lantern', (q * w) / 2, 1.29, 0.36, { scale: 1.2 });
        // field gate leaf, standing open
        b.local((q * w) / 2 - q * 0.45, 0, -0.1, q > 0 ? 1.35 : -1.35, () => { const L = -q * (w / 2 - 0.7); for (let i = 0; i < 5; i++) b.beam('planks', [0, 0.3 + i * 0.22, 0], [L, 0.3 + i * 0.22, 0], 0.04, 0.11, { tint: 0xd8cdb8 }); b.beam('planks', [0, 0.25, 0.03], [L, 1.2, 0.03], 0.04, 0.1, { tint: 0xd8cdb8 }); for (const e of [0.02, 0.98]) b.box('planks', L * e, 0.15, 0, 0.09, 1.15, 0.07, { tint: 0xd8cdb8 }); b.solidBox(L / 2, 0, 0, Math.abs(L), 1.2, 0.12, 0, true); });
      }
      b.beam('wood', [-w / 2 - 0.6, h, 0], [w / 2 + 0.6, h, 0], 0.28, 0.32, { tint: 0x80644a });
      b.sign({ x: 0, y: h - 1.05, z: 0, w: big ? 5 : 3, h: big ? 0.9 : 0.62, text: t, sub: s, double: true, bg: '#e8d8b0', fg: '#6a2f1c' });
      for (const q of [-1, 1]) b.rope([q * (big ? 2.1 : 1.3), h - 0.14, 0], [q * (big ? 2.1 : 1.3), h - 0.4, 0], 0, 0.02);
      b.light(0, h - 0.4, 1, { intensity: 16, dist: 11 });
    });
    gate(0, 80, 0, 9.4, 'BORPSE BRY FARM', 'three sisters · one trough', true);
    gate(80, 8, HALF_PI, 9.4, 'PUYALLUP →', 'he lives there. we do not wave');
    gate(0, -80, Math.PI, 9.4, 'KEBAB KINGDOM ↑', 'definitely not Allen');
    gate(-80, -18, -HALF_PI, 10, 'FOLK VALLEY ←', 'mind the path');
    gate(-58, 56, -0.78, 7.6, 'TROUT LAKE ↙', 'the fish is the teacher');
    b.drop('mailbox', 6.6, 83.5, { yaw: 0 }); b.sign({ x: 7.6, y: b.gy(7.6, 83) + 0.6, z: 83, w: 1.3, h: 0.55, text: 'NO SOLICITING', sub: 'no Hwangs', posts: true });
  });
}

function greenery(ctx: Ctx, b: Builder) {
  const t = (k: string, x: number, z: number, s = 1) => ctx.world.placeTree('farm', k, x, z, s * b.rnd(0.9, 1.1), b.rnd(0, 6.3));
  t('oak', 30.5, -28, 1.15); t('maple', 4, -52); t('oak', -22, -32, 0.9); t('maple', -30, -66); t('oak', 27, -62); t('birch', 22, -66); t('birch', 24.5, -68, 0.9); t('oak', 70, 8 + 12, 0.9); t('maple', 26, 66); t('oak', -16, 62, 1.1); t('birch', -20, 66); t('oak', -66, 38, 0.9); t('maple', -68, -38); t('conifer', -60, -58); t('conifer', -56, -62, 1.2); t('conifer', 66, -50); t('conifer', 62, -56, 1.2); t('oak', 52, 62, 0.9);
  for (const [x, z] of [[-22, -52], [-17, -46], [-24, -45], [-11, -50], [-18, -56]]) t('apple', x, z, 0.95);
  for (const [x, z] of [[11.5, -33.5], [24.6, -33.6], [25, -38], [25, -42], [11, -43], [36.5, 20.5], [-30, -30], [-51, -34], [32, 36], [-9, 72], [10, 70], [-44, 30], [-26, 46]]) t('bush', x, z, 0.9);
  // wildflower drifts along the lanes
  b.near(75, () => b.at(0, 0, 0, () => { for (let i = 0; i < 90; i++) { const [x0, z0, x1, z1] = b.pick([[4, 32, 5, 76], [-4, 34, -5, 76], [32, 3, 76, 14], [4, -34, 4, -76], [-34, -16, -76, -24], [10, -33, 26, -33]]), k = b.rnd(), s = b.rnd(-1.4, 1.4); b.drop(b.pick(['flowers', 'flowers', 'tuft', 'fern']), x0 + (x1 - x0) * k + s, z0 + (z1 - z0) * k + s, { yaw: i, scale: b.rnd(0.8, 1.3), tint: b.pick([0xffffff, 0xf3c9d8, 0xf6e08a, 0xc8b8f8]) }); } for (const [x, z] of [[12.5, 72], [-30, 70], [72, -40], [-72, 30], [-60, -44], [40, 68]]) { b.drop('boulder', x, z, { yaw: x, scale: b.rnd(0.5, 0.9) }); b.drop('rock', x + 1.4, z + 0.6, { yaw: z }); } }));
}

/* ───────── the front yard: what you see first ───────── */
function homestead(b: Builder) {
  const BLOOM = [0xffffff, 0xf3a9c8, 0xf6d85a, 0xc0a8f8, 0xf58a6a];
  // flower beds edged with river stones, either side of the way south and by the porch
  const bed = (x: number, z: number, w: number, d: number, yaw: number) => b.at(x, z, yaw, () => {
    b.ctx.world.clear(x, z, Math.max(w, d) * 0.4);
    b.patch(0, 0, w, d, { tint: 0x6a5038, edge: 0.15, lift: 0.04 });
    const n = Math.round((w + d) * 3);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.ball('concrete', Math.cos(a) * w * 0.52, 0.04, Math.sin(a) * d * 0.52, 0.12, { sy: 0.65, lump: 0.25, seg: 7, vary: 0.18 }); }
    b.near(70, () => {
      const tint = b.pick(BLOOM);
      for (let i = 0; i < w * d * 2.6; i++) { const a = b.rnd(0, 6.3), r = Math.sqrt(b.rnd()) * 0.43; b.prop(i % 5 === 4 ? 'tuft' : 'flowers', Math.cos(a) * r * w, 0.01, Math.sin(a) * r * d, { yaw: a * 3, scale: b.rnd(0.75, 1.15), tint: i % 3 ? tint : b.pick(BLOOM) }); }
    });
  });
  bed(-4.6, 23, 2, 4.2, 0.08); bed(3.6, 25.5, 1.8, 3.4, -0.1); bed(-4, 33, 1.8, 3.6, 0); bed(4.6, 35, 2, 3.2, 0.15);
  bed(12.6, -29.5, 3.2, 1.4, 0); bed(23.4, -29.5, 3.2, 1.4, 0); bed(-9.5, -6.5, 2.4, 1.3, 0.5);
  // washing line: the week's onesies
  b.at(-13, 25, 0.75, () => {
    for (const x of [-3, 3]) { b.cyl('wood', x, -0.3, 0, 0.065, 2.5, { tint: OLD }); b.beam('wood', [x, 2.1, -0.35], [x, 2.1, 0.35], 0.07, 0.07, { tint: OLD }); b.solidCyl(x, 0, 0, 0.1, 2.1, true); }
    b.rope([-3, 2.12, 0], [3, 2.12, 0], 0.1, 0.009);
    for (const [x, w, h, t] of [[-2.1, 0.75, 1.0, 0xf2e6c8], [-0.95, 1.1, 0.75, 0xb84a38], [0.35, 0.8, 1.15, 0xf4ecd6], [1.4, 0.5, 0.6, 0x7fa8c8], [2.3, 0.65, 0.85, 0xf2e6c8]]) b.sheet('cloth', 5, 5, (u, v) => [x + (u - 0.5) * w, 2.03 - v * h, 0.02 + Math.sin(u * 7) * 0.03 * v], { tint: t, back: true, swayAt: (_u, v) => v * 1.1 });
    b.drop('basket', 2.4, 0.9); b.drop('bucket', -2.4, 0.7);
  });
  // chicken run: coop on stilts, feeder, water, and the residents
  b.at(12.5, 27.5, -0.5, () => {
    b.ctx.world.clear(12.5, 27.5, 1.8);
    for (const x of [-0.85, 0.85]) for (const z of [-0.6, 0.6]) b.box('wood', x, -0.2, z + 1.6, 0.1, 0.7, 0.1, { tint: OLD });
    for (let i = 0; i < 9; i++) b.box('planks', -0.84 + i * 0.21, 0.45, 1.6, 0.2, 0.95, 1.3, { tint: 0xa8452f, vary: 0.12 });
    b.gableRoof({ x: 0, y: 1.4, z: 1.6, w: 1.9, d: 1.35, h: 0.55, over: 0.2, solid: false, tint: 0x9a9088 });
    b.box('plain', -0.3, 0.55, 0.93, 0.42, 0.5, 0.03, { tint: 0x241a12 });
    b.beam('planks', [-0.3, 0.55, 0.92], [-0.3, 0.02, 0.15], 0.34, 0.04, { tint: OLD });
    b.solidBox(0, 0, 1.6, 2, 1.8, 1.4, 0, true);
    b.drop('trough', 1.9, -0.3, { yaw: 1.4, scale: 0.6, solid: false });
    b.lathe('metal', -1.5, 0, -0.2, [[0, 0], [0.3, 0], [0.33, 0.07], [0.12, 0.09], [0.12, 0.42], [0.2, 0.44], [0, 0.56]], { tint: 0xb9bec0 });
    b.drop('sackOpen', 1.7, 1.5); b.drop('hayLoose', -1.6, 1.5, { scale: 0.65, solid: false });
    b.near(50, () => { for (let i = 0; i < 130; i++) { const a = b.rnd(0, 6.3), r = Math.sqrt(b.rnd()) * 1.9; b.box('hay', -1 + Math.cos(a) * r, b.gy(0, 0) + 0.008, -0.6 + Math.sin(a) * r * 0.7, 0.035, 0.012, 0.022, { tint: 0xffd878, yaw: a, bevel: 0 }); } });
    const hens: [number, number, number][] = [[-1.9, -1, 0xf4efe2], [-0.6, -1.3, 0xb5703a], [0.5, -0.7, 0xf4efe2], [1.4, -1.6, 0x5a4638], [-2.4, 0.5, 0xd9a25a]];
    for (const [i, [x, z, tint]] of hens.entries()) {
      const yaw = i * 2.3;
      const hen = b.moving(x, 0, z, yaw, () => {
        b.ball('plain', 0, 0.23, -0.02, 0.15, { sz: 1.25, sy: 0.95, tint, seg: 12 });
        b.ball('plain', 0, 0.29, -0.19, 0.09, { sy: 1.25, sx: 0.6, tint, seg: 8 });
        b.ball('plain', 0, 0.4, 0.15, 0.075, { tint, seg: 10 });
        b.ball('plain', 0, 0.48, 0.15, 0.028, { sx: 0.5, sz: 1.5, tint: 0xd23a2a, seg: 6 });
        b.cyl('plain', 0, 0.385, 0.24, 0.022, 0.06, { r2: 0, rx: Math.PI / 2, tint: 0xe8a62a, seg: 5 });
        for (const s of [-1, 1]) { b.ball('plain', s * 0.048, 0.42, 0.2, 0.012, { tint: 0x101010, seg: 5 }); b.cyl('plain', s * 0.06, 0, 0, 0.012, 0.13, { tint: 0xe8a62a, seg: 5 }); }
      });
      b.tick((_d, t) => { const k = Math.sin(t * 0.9 + i * 1.7); hen.rotation.x = k > 0.35 ? 0.45 * Math.abs(Math.sin(t * 7 + i)) : 0; hen.rotation.y = Math.sin(t * 0.31 + i * 4) * 0.7; }, 45);
    }
  });
  // hay, tools and the things nobody put away
  b.at(-19, 31, 0.5, () => {
    b.ctx.world.clear(-19, 31, 2.6);
    b.drop('hayRound', 0, 0); b.drop('hayRound', 1.6, -0.9, { yaw: 0.9 }); b.drop('hay', -1.7, 0.2, { yaw: 1.5 }); b.prop('hay', -1.7, 0.46, 0.2, { yaw: 1.7 }); b.drop('hay', -1.8, 1.1, { yaw: 0.2 });
    b.drop('pitchfork', -0.9, 1, { rz: 0.25 }); b.drop('hayLoose', 0.6, 1.7, { solid: false });
  });
  b.at(8.5, 20.5, -0.9, () => { b.drop('bench', 0, 0); b.drop('mug', 0.45, 0, { solid: false }); b.drop('milkcan', 1.25, 0.1); b.drop('lantern', -1.15, 0); });
  b.at(-8.5, 19.5, 0.6, () => { b.drop('wheelbarrow', 0, 0, { yaw: 0.8 }); b.drop('pumpkin', 0.9, 0.5, { scale: 1.1 }); b.drop('pumpkin', 1.25, 0.1, { scale: 0.7 }); b.drop('crate', -1.3, -0.2, { yaw: 0.3 }); b.drop('shovel', -1.6, 0.4, { rz: 0.5 }); });
  b.at(7, 39, 0.2, () => { b.drop('woodpile', 1.5, 0); b.drop('axe', 0, 0.3, { rz: 0.5 }); b.drop('barrel', 3.4, 0.2); b.drop('barrelOpen', 4.1, -0.3); });
  b.at(-9, 40, -0.3, () => { b.drop('hoe', 0, 0, { rz: 0.4 }); b.drop('milkcan', 0.6, 0.2); b.drop('milkcan', 1.05, -0.1); b.drop('sack', -0.8, 0.3); b.drop('sack', -1.25, -0.1, { yaw: 1 }); });
  // stepping stones where the paths leave the yard, and clover-patch planting in the grass
  b.near(75, () => b.at(0, 0, 0, () => {
    for (let i = 0; i < 200; i++) {
      const x = b.rnd(-28, 28), z = b.rnd(-18, 40);
      if (Math.hypot(x, z - 15) < 4 || Math.hypot(x - 8, z - 6) < 3 || Math.hypot(x + 6, z + 9) < 3.5 || Math.abs(x) < 2.5) continue;
      b.drop(b.pick(['tuft', 'tuft', 'flowers', 'fern']), x, z, { yaw: i, scale: b.rnd(0.45, 0.85), tint: b.pick([0xffffff, 0xffffff, 0xf6e08a, 0xf3c9d8]) });
    }
  }));
}
