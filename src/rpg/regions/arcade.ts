import type { Ctx } from '../core/types';
import { Builder, buildShrine, glow, type Opening } from './kit/build';
import { CHROME, DARKGLASS, PI, TAU, neon, neonText, neonTube, screen } from './b/common';
import { defineThings } from './b/things';
import { marketHall } from './b/market';

/** Floor of the shops, just over the levelled ground. */
const F = 0.07;

/** Crossroads: the public market with its stage and its giant chess set, and across the car park the row where Charig lives: an arcade, a noodle bar and the lab annex where it all started. */
export function buildArcade(ctx: Ctx): void {
  const b = new Builder(ctx, 'arcade');
  defineThings(b);
  buildShrine(b, ctx, 'shrine_arcade');
  carPark(b, ctx);
  arcadeHall(b, ctx);
  shops(b, ctx);
  noodleBar(b, ctx);
  labAnnex(b, ctx);
  marketHall(b, ctx);
  glitches(b, ctx);
  b.finish();
}

function shell(b: Builder, w: number, d: number, h: number, mat: 'brickWhite' | 'brickRed' | 'plaster' | 'paint', tint: number, front: Opening[], band: number) {
  b.box('concrete', 0, -0.4, 0, w, 0.47, d, { solid: true, tint: 0x8d8a84 });
  b.room({ y: F, w, d, h, mat, tint, inner: 'plaster', front });
  b.box('concrete', 0, h + F, 0, w - 0.2, 0.18, d - 0.2, { tint: 0x55524c, solid: true });
  b.box('paint', 0, h - 0.9, d / 2 + 0.12, w + 0.1, 1.5, 0.26, { tint: band });
  b.box('metal', 0, h + 0.6, d / 2 + 0.12, w + 0.3, 0.12, 0.4, { tint: 0x3a3e44 });
}

function cabinet(b: Builder, x: number, z: number, yaw: number, id: number, tint: number) {
  b.local(x, F, z, yaw, () => {
    b.box('paint', 0, 0, -0.1, 0.78, 1.05, 0.7, { tint, bevel: 0.03 });
    b.box('paint', 0, 1.05, -0.26, 0.78, 0.75, 0.4, { tint, bevel: 0.03 });
    b.box('plain', 0, 1.02, 0.3, 0.72, 0.07, 0.3, { tint: 0x18181c, rx: 0.22 });
    b.cyl('plain', -0.18, 1.08, 0.3, 0.012, 0.1, { tint: 0x222226 }); b.ball('ceramic', -0.18, 1.2, 0.3, 0.035, { tint: 0xd8262a, seg: 8 });
    for (let i = 0; i < 3; i++) b.cyl('ceramic', 0.04 + i * 0.09, 1.08, 0.3, 0.028, 0.03, { tint: [0xf1c84b, 0x2a8ad8, 0x3ac84a][i], seg: 8 });
    b.box('plain', 0, 1.14, -0.06, 0.66, 0.52, 0.04, { tint: 0x08080a, rx: -0.16 });
    screen(b, 0, 1.4, -0.02, 0.58, 0.44, id, { rx: -0.16 });
    b.box(glow(b.ctx, [0xff3ad0, 0x30e0ff, 0xffd030, 0x70ff60][id % 4], 5, 1.8), 0, 1.78, -0.05, 0.72, 0.18, 0.04);
    b.solidBox(0, 0, -0.05, 0.8, 1.9, 0.85);
  });
}

function arcadeHall(b: Builder, ctx: Ctx) {
  ctx.world.clear(140, 431, 16);
  b.at(140, 431, 0, () => {
    const W = 22, D = 16, H = 5;
    shell(b, W, D, H, 'brickWhite', 0x5a4a78, [{ kind: 'open', w: 3.2, h: 3 }, { kind: 'window', at: -7, w: 5, h: 2.2, y: 0.6, panes: [4, 1], frameTint: 0x222228 }, { kind: 'window', at: 7, w: 5, h: 2.2, y: 0.6, panes: [4, 1], frameTint: 0x222228 }], 0x241c38);
    b.box('carpet', 0, F, 0, W - 0.6, 0.015, D - 0.6, { tint: 0x2a2450 });
    b.near(40, () => { for (let i = 0; i < 90; i++) b.box(glow(ctx, b.pick([0xff3ad0, 0x30e0ff, 0xffd030]), 1.6, 0.7), b.rnd(-10, 10), F + 0.016, b.rnd(-7, 7), 0.14, 0.004, 0.035, { yaw: b.rnd(0, 3) }); });
    // back and side walls of cabinets, and an island
    const tints = [0x8c2f9a, 0x2a4a9a, 0x9a2f2a, 0x2a7a6a, 0x222228];
    let id = 0;
    for (let x = -9.4; x <= 9.5; x += 1.15) cabinet(b, x, -6.9, 0, id++, tints[id % 5]);
    for (let z = -4.8; z <= 4; z += 1.15) { cabinet(b, -10.25, z, PI / 2, id++, tints[id % 5]); cabinet(b, 10.25, z, -PI / 2, id++, tints[id % 5]); }
    for (const x of [-4.6, -3.45, 3.45, 4.6]) { cabinet(b, x, -2.2, PI, id++, tints[id % 5]); cabinet(b, x, -1.15, 0, id++, tints[id % 5]); }
    // prize counter
    b.box(DARKGLASS, 6.4, F, 4.4, 4, 1, 0.8, { tint: 0x556070, solid: true });
    b.box(CHROME, 6.4, F + 1, 4.4, 4.2, 0.06, 0.9);
    for (let i = 0; i < 9; i++) b.ball('fabric', 4.7 + i * 0.42, F + 2.35, 7.3, 0.17, { tint: b.pick([0xf08a8a, 0x8fc4e0, 0xf1c84b, 0x8fb86a]) });
    b.box('planks', 6.4, F + 2.1, 7.35, 4.2, 0.06, 0.4);
    b.sign({ x: 6.4, y: F + 3.2, z: 7.68, yaw: PI, w: 3.6, h: 0.7, text: 'PRIZES', sub: '40,000 tickets: one (1) eraser', bg: '#241c38', fg: '#ffd030' });
    // the big screen and the champion's couch
    b.box('plain', -6.2, F + 1.9, 7.55, 4.4, 2.5, 0.16, { tint: 0x0a0a0c });
    screen(b, -6.2, F + 3.15, 7.45, 4.1, 2.25, 1, { yaw: PI });
    b.box('fabric', -6.2, F, 4.4, 3, 0.45, 1, { tint: 0x7a2f3a, bevel: 0.1, solid: true }); b.box('fabric', -6.2, F + 0.45, 3.95, 3, 0.65, 0.25, { tint: 0x7a2f3a, bevel: 0.1 });
    neonText(b, 'SMASH BATTLES', 0, 4.25, -7.6, 0.9, '#30e0ff', {});
    neonText(b, 'HIGH SCORE: CHARIG', 0, 3.25, -7.6, 0.42, '#ff3ad0', { flicker: 0.3 });
    for (const [x, z, c] of [[-6, -4, 0xff3ad0], [6, -4, 0x30e0ff], [-5, 3, 0x30e0ff], [5, 2, 0xff3ad0], [0, -1, 0xb090ff]] as const) b.light(x, 3.6, z, { color: c, intensity: 22, dist: 11, always: true });
    const pink = neon(ctx, 'arcade', 0xff3ad0), cyan = neon(ctx, 'arcade', 0x30e0ff);
    for (const y of [4.94, 0.25]) neonTube(b, y > 1 ? pink : cyan, [[-W / 2 + 0.2, y, D / 2 + 0.28], [-1.8, y, D / 2 + 0.28]], 0.035);
    for (const y of [4.94, 0.25]) neonTube(b, y > 1 ? pink : cyan, [[1.8, y, D / 2 + 0.28], [W / 2 - 0.2, y, D / 2 + 0.28]], 0.035);
    neonTube(b, cyan, [[-1.8, F, D / 2 + 0.22], [-1.8, 3.25, D / 2 + 0.22], [1.8, 3.25, D / 2 + 0.22], [1.8, F, D / 2 + 0.22]], 0.04);
    neonText(b, 'SMASH BATTLES', 0, 4.1, D / 2 + 0.32, 1.05, '#ffd030', {});
    neonText(b, 'OPEN  (the door is gone)', 0, 5.95, D / 2 + 0.3, 0.38, '#ff3ad0', { flicker: 0.6 });
    b.light(0, 3.4, D / 2 + 1.6, { color: 0xff70d0, intensity: 20, dist: 12 });
    b.prop('acUnit', -6, H + 0.25, -3); b.prop('acUnit', 5, H + 0.25, 1, { yaw: 1.2 });
  });
}

/** Closed and half-open units either side of the arcade. */
function shops(b: Builder, ctx: Ctx) {
  ctx.world.clear(116, 431, 10); ctx.world.clear(162, 431, 10);
  // laundromat
  b.at(121.5, 431, 0, () => {
    const W = 13.4, D = 12, H = 4.4;
    shell(b, W, D, H, 'plaster', 0xb8c8c4, [{ kind: 'open', w: 1.8, h: 2.6, at: 3.8 }, { kind: 'window', at: -2, w: 6.4, h: 2, y: 0.6, panes: [5, 1] }], 0x2a5a5a);
    b.box('tile', 0, F, 0, W - 0.6, 0.015, D - 0.6, { tint: 0xd8e4e0 });
    for (let i = 0; i < 7; i++) {
      const x = -5.4 + i * 1.05;
      b.box(CHROME, x, F, -5.2, 0.95, 1.15, 0.8, { tint: 0xc8ccce, solid: true, bevel: 0.04 });
      b.torus(CHROME, x, F + 0.6, -4.78, 0.3, 0.05, { rx: PI / 2 });
      b.cyl(DARKGLASS, x, F + 0.57, -4.8, 0.28, 0.06, { rx: PI / 2, tint: i === 3 ? 0xf4a060 : 0x405060 });
    }
    b.prop('bench', -2, F, -1); b.prop('bench', 1.5, F, -1); b.prop('basket', 0, F, -3.9); b.prop('trash', 5.6, F, -1);
    b.sign({ x: -1, y: 2.9, z: -5.72, w: 4.5, h: 0.8, text: 'SOCKS ARE NOT OUR PROBLEM', sub: 'one pair has been in dryer 4 since the war' });
    neonText(b, 'SUDS 24/7', -2, 3.75, D / 2 + 0.3, 0.75, '#70ffe0', { flicker: 0.35 });
    b.light(0, 3.4, 0, { color: 0xdff4ff, intensity: 18, dist: 10, always: true });
  });
  // video shop
  b.at(158.5, 431, 0, () => {
    const W = 13.4, D = 12, H = 4.4;
    shell(b, W, D, H, 'brickRed', 0xc8a090, [{ kind: 'open', w: 1.8, h: 2.6, at: -3.8 }, { kind: 'window', at: 2, w: 6.4, h: 2, y: 0.6, panes: [5, 1] }], 0x6a2430);
    b.box('carpet', 0, F, 0, W - 0.6, 0.015, D - 0.6, { tint: 0x6a2430 });
    for (const z of [-5.3, -2.6, 0.2]) for (const x of [-1.2, 2.8]) {
      b.box('planks', x, F, z, 3.2, 1.7, 0.4, { tint: 0x6a5040, solid: true });
      for (const y of [0.4, 0.9, 1.4]) for (let i = 0; i < 20; i++) for (const s of [-1, 1]) b.near(30, () => b.box('paint', x - 1.45 + i * 0.152, F + y, z + s * 0.21, 0.12, 0.3, 0.03, { tint: b.pick([0xc8402f, 0x2a6a9a, 0xe0b040, 0x3a8a5a, 0x222228, 0xe8e0d0]) }));
    }
    b.box('planks', -4.6, F, -4.6, 2.4, 1.05, 0.8, { tint: 0x8a6444, solid: true });
    screen(b, -5, F + 1.4, -4.4, 0.6, 0.45, 5);
    b.sign({ x: 0, y: 3.3, z: -5.72, w: 5, h: 0.8, text: 'BE KIND. REWIND.', sub: 'late fee on "AL vs GEN ED: THE MOVIE" now $4,107' });
    neonText(b, 'VIDEO PLANET', 2, 3.75, D / 2 + 0.3, 0.75, '#ff6a50', { flicker: 0.5 });
    b.light(0, 3.4, 0, { color: 0xffd9a0, intensity: 16, dist: 10, always: true });
  });
}

function noodleBar(b: Builder, ctx: Ctx) {
  ctx.world.clear(91, 470, 10);
  // open front faces +X, the anchor stands 4 m out
  b.at(90.6, 470, PI / 2, () => {
    const W = 9, D = 5;
    b.box('planks', 0, -0.3, 0, W, 0.37, D, { solid: true, tint: 0x8a6444 });
    b.wall('planks', W / 2, -D / 2, -W / 2, -D / 2, 3.1, { tint: 0x8a4a3a });
    for (const s of [-1, 1]) b.wall('planks', s < 0 ? -W / 2 : W / 2, s < 0 ? -D / 2 : D / 2, s < 0 ? -W / 2 : W / 2, s < 0 ? D / 2 : -D / 2, 3.1, { tint: 0x8a4a3a });
    for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) b.box('wood', x, F, D / 2 - 0.1, 0.18, 3, 0.18, { tint: 0x4a342a, solid: true });
    b.hipRoof({ y: 3.1, w: W + 0.4, d: D + 0.6, h: 1.3, over: 0.5, mat: 'roofTile', tint: 0x7a3a30, curve: 1.4, lift: 0.3 });
    b.box('wood', 0, F, 1.4, W - 1.6, 1.05, 0.55, { tint: 0x9a5a3a, solid: true });
    b.box('planks', 0, F + 1.05, 1.45, W - 1.4, 0.08, 0.85, { tint: 0xc49a66 });
    for (let i = -2; i <= 2; i++) { b.prop('stool', i * 1.35, b.gy(i * 1.35, 2.5), 2.5); b.lathe('ceramic', i * 1.35, F + 1.13, 1.55, [[0, 0], [0.07, 0.005], [0.17, 0.11], [0.18, 0.13]], { tint: 0xe8e0d0, seg: 14 }); b.cyl('ceramic', i * 1.35, F + 1.22, 1.55, 0.14, 0.015, { tint: 0xd89a50, seg: 14 }); }
    for (const x of [-2, 0.2]) { b.lathe(CHROME, x, F + 0.95, -1.7, [[0, 0], [0.34, 0.02], [0.36, 0.55], [0.38, 0.57]], { tint: 0xb8bcc0 }); b.smoke(x, F + 1.7, -1.7, { size: 0.3, height: 1.4, alpha: 0.3, n: 7 }); }
    b.box('metal', -0.9, F, -1.7, 4, 0.95, 0.8, { tint: 0x55504a, solid: true });
    b.prop('shelf', 3, F, -2.1); b.prop('jar', 2.8, F + 0.96, -2.1, { tint: 0xc46a2c }); b.prop('bottle', 3.2, F + 0.96, -2.1, { tint: 0x2a1a10 });
    // noren curtain strips over the counter
    for (let i = 0; i < 9; i++) b.sheet('cloth', 2, 4, (u, v) => [-3.6 + i * 0.8 + u * 0.74, 2.3 + v * 0.6, D / 2 + 0.05], { tint: 0x8c2f22, back: true, swayAt: (_u, v) => (1 - v) * 0.5 });
    for (const x of [-W / 2 - 0.1, W / 2 + 0.1]) { b.ball(glow(ctx, 0xff5030, 5, 0.9, 0xffa070), x, 2.5, D / 2 + 0.45, 0.28, { sy: 1.25 }); b.cyl('wood', x, 2.82, D / 2 + 0.45, 0.14, 0.07, { tint: 0x2a1a14 }); }
    b.sign({ x: 0, y: 3.35, z: D / 2 + 0.55, w: 5, h: 0.75, text: 'NOODLES THAT FINISH YOU', sub: 'seconds free · HE is banned from thirds', bg: '#8c2f22', fg: '#f8e8c0', lit: true, board: 'wood' });
    b.light(0, 2.6, 0.6, { color: 0xffb060, intensity: 22, dist: 11 });
    b.prop('barrel', -W / 2 - 0.6, b.gy(-W / 2 - 0.6, -1), -1); b.prop('crate', W / 2 + 0.7, b.gy(W / 2 + 0.7, -1.5), -1.5);
  });
}

function labAnnex(b: Builder, ctx: Ctx) {
  ctx.world.clear(188, 430, 12);
  b.at(188, 430, -0.25, () => {
    const W = 15, D = 10, H = 4.2;
    b.box('concrete', 0, -0.4, 0, W, 0.47, D, { solid: true, tint: 0x9a968e });
    b.room({ y: F, w: W, d: D, h: H, mat: 'brickRed', tint: 0xb89080, inner: 'plaster', front: [{ kind: 'door', at: -5, w: 1.3, h: 2.4, tint: 0x3a5a48, ajar: 1.2 }, { kind: 'hole', at: 2.4, w: 4.4, h: 3.4 }], left: [{ kind: 'window', w: 2.4, h: 1.4, y: 1.2 }], right: [{ kind: 'window', w: 2.4, h: 1.4, y: 1.2 }] });
    // half the roof survived
    b.box('concrete', -3.9, H + F, 0, 7.4, 0.2, D - 0.2, { tint: 0x66625c, solid: true });
    b.box('concrete', 2.6, H - 0.6, -2.6, 5.6, 0.18, 4, { tint: 0x66625c, rz: 0.22, rx: 0.06 });
    // the hole is the shape of something that wanted lunch
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; b.box('brickRed', 2.4 + Math.cos(a) * 2.2, F + 1.65 + Math.sin(a) * 1.7, D / 2, b.rnd(0.25, 0.55), b.rnd(0.18, 0.34), 0.3, { rz: a + b.rnd(-0.4, 0.4), tint: 0xb89080 }); }
    for (let i = 0; i < 34; i++) { const x = 2.4 + b.rnd(-2.6, 2.6), z = D / 2 + b.rnd(0.4, 2.8); b.box('brickRed', x, b.gy(x, z), z, 0.38, 0.16, 0.18, { yaw: b.rnd(0, 3), rz: b.rnd(-0.4, 0.4), tint: 0xa87868 }); }
    for (const x of [-2.5, 2, 5]) { b.prop('table', x, F, -3.4); b.prop('jar', x - 0.3, F + 0.76, -3.4, { tint: 0x70ff60, scale: 1.4 }); b.prop('bottle', x + 0.2, F + 0.76, -3.3, { tint: 0xb070ff }); }
    b.prop('stool', 1, F, -1.5, { solid: false }); b.prop('stool', 3.6, F + 0.2, -0.6, { rz: PI / 2, solid: false });
    b.prop('plate', 0, F + 0.02, 0); b.prop('book', -3, F, -1, { yaw: 0.6 });
    screen(b, -5.5, F + 1.5, -4.6, 0.8, 0.6, 9);
    b.sign({ x: -1.4, y: 2.9, z: -D / 2 + 0.2, w: 4.6, h: 1.4, text: 'LAB RULE 1: NOBODY EATS THE EXPERIMENTS', sub: '(crossed out) (bitten)', bg: '#e8e4d8', fg: '#8c2f22' });
    b.sign({ x: -2.4, y: 3.5, z: D / 2 + 0.22, w: 4.4, h: 0.7, text: 'A L  HEIGHTS LAB ANNEX', sub: 'Allen · Charig · Kioff', board: 'wood' });
    b.light(1, 1.6, -3, { color: 0x70ff80, intensity: 16, dist: 9, always: true });
  });
}

function carPark(b: Builder, ctx: Ctx) {
  ctx.world.clear(150, 478, 60);
  ctx.world.clear(150, 435, 30);
  b.at(0, 0, 0, () => {
    const y = 10.05;
    b.box('asphalt', 152, y - 0.4, 466, 96, 0.42, 52, { tint: 0x9a9a9e, vary: 0.02 });
    b.box('asphalt', 180, y - 0.4, 508, 40, 0.42, 32, { tint: 0x9a9a9e });
    b.box('concrete', 150, y - 0.38, 440.6, 92, 0.44, 3, { tint: 0xb8b4aa });
    const line = (x: number, z: number, w: number, d: number) => b.box('plain', x, y + 0.021, z, w, 0.004, d, { tint: 0xd8d4c0, vary: 0.25 });
    for (const [x0, z] of [[106, 462], [152, 462]] as const) { for (let x = x0; x <= x0 + 30; x += 3) line(x, z, 0.12, 5); line(x0 + 15, z - 2.5, 30, 0.12); }
    b.near(60, () => { for (let i = 0; i < 70; i++) b.box('plain', b.rnd(106, 198), y + 0.022, b.rnd(444, 520), b.rnd(0.05, 0.12), 0.003, b.rnd(0.8, 3.5), { tint: 0x141416, yaw: b.rnd(0, PI) }); });
    b.near(45, () => { for (let i = 0; i < 50; i++) { const x = b.rnd(104, 200), z = b.rnd(442, 522); b.prop(b.pick(['tuft', 'tuft', 'rock']), x, y, z, { scale: b.rnd(0.25, 0.5), solid: false }); } });
    // derelict cars and stray trolleys
    b.prop('sedan', 109, y, 461.5, { tint: 0x8a6a5a, yaw: 0.04 }); b.prop('pickup', 121, y, 461.8, { tint: 0x5a7a9a, yaw: PI }); b.prop('sedan', 164, y, 461.4, { tint: 0xc8b060, yaw: 0.6 }); b.prop('pickup', 136, y, 482, { tint: 0x9a4a3a, yaw: 1.9 });
    for (const [x, z, r] of [[127, 452, 0.4], [153, 456, 2.2], [156, 470, 4], [112, 488, 1], [197, 462, 5]]) b.prop('trolley', x, y, z, { yaw: r });
    b.prop('trolley', 103, y + 0.3, 452, { rz: PI / 2, solid: false });
    for (const [x, z] of [[106, 442], [171, 441.6], [196, 444]]) b.prop('dumpster', x, y, z, { yaw: x * 0.1 - 10 });
    for (const [x, z] of [[133, 442], [147, 442], [175, 442]]) b.prop('trash', x, y + 0.06, z);
    for (const x of [133.5, 146.5, 118, 160]) b.prop('parkBench', x, y + 0.06, 441, { solid: false });
    for (const [x, z] of [[108, 456], [140, 466], [149, 494], [196, 466]]) { b.prop('streetLamp', x, y, z); b.light(x, y + 4, z, { color: 0xffb46a, intensity: 24, dist: 16 }); }
    for (const [x, z] of [[101, 490], [103, 486], [200, 452]]) b.prop('cone', x, y, z);
  }, 0);
  // the leaning pole sign by the road
  b.at(106, 448, 0.5, () => {
    for (const x of [-0.9, 0.9]) { b.cyl('metal', x, -0.3, 0, 0.18, 9.5, { tint: 0x44484e }); b.solidCyl(x, 0, 0, 0.2, 9); }
    b.box('plain', 0, 7.4, 0, 5.6, 3.6, 0.5, { tint: 0x241c38, rz: 0.05, bevel: 0.1 });
    for (const yaw of [0, PI]) b.local(0, 0, 0, yaw, () => {
      neonText(b, 'CROSSROADS', 0, 10.2, 0.3, 0.72, '#ffb02a', {});
      neonText(b, 'PUBLIC MARKET', 0, 9.25, 0.3, 0.52, '#70ffa0', { flicker: 0.2 });
      neonText(b, 'SMASH BATTLES ➜', 0, 8.3, 0.3, 0.5, '#ffd030', {});
    });
    b.light(0, 7, 1.5, { color: 0xff60c0, intensity: 24, dist: 14 });
  });
}

/** Cubes of the game leaking into the world, slowly tumbling. */
function glitches(b: Builder, ctx: Ctx) {
  const spots: [number, number, number, number, number][] = [[131, 5.5, 449, 0.5, 0xff3ad0], [152, 7, 444, 0.8, 0x30e0ff], [196, 6, 492, 0.7, 0xffd030], [149, 8, 512, 1.1, 0xff3ad0], [200, 4, 520, 0.5, 0x30e0ff], [116, 6.5, 428, 0.6, 0x70ff60], [188, 8, 430, 0.9, 0xb070ff], [92, 9, 452, 0.7, 0x30e0ff]];
  b.at(0, 0, 0, () => {
    spots.forEach(([x, h, z, s, c], i) => {
      const m = glow(ctx, c, 4, 1.4);
      const g = b.moving(x, 10 + h, z, 0, () => {
        b.box(DARKGLASS, 0, -s / 2, 0, s, s, s, { tint: 0x303048 });
        const k = s / 2 + 0.01, e = 0.035;
        for (const u of [-k, k]) for (const v of [-k, k]) { b.box(m, 0, u - e / 2, v, s, e, e); b.box(m, u, -s / 2, v, e, s, e); b.box(m, u, v - e / 2, 0, e, e, s); }
        for (let n = 0; n < 4; n++) b.box(m, b.rnd(-s, s), b.rnd(-s, s), b.rnd(-s, s), s * 0.16, s * 0.16, s * 0.16);
      });
      b.tick((_dt, t) => { g.rotation.set(t * 0.3 + i, t * 0.41 + i * 2, 0); g.position.y = Math.sin(t * 0.9 + i) * 0.35; });
    });
  }, 0);
}
