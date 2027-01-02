import type { Ctx } from '../../core/types';
import { Builder, glow, type Opening } from '../kit/build';
import { CHROME, DARKGLASS, PI, screen } from './common';

/** Crossroads Public Market: a food court with a stage on one side and a chess set the size of a room on the other. Front is +Z (north). */
const F = 0.07, W = 46, D = 38, H = 6.6;
const STALLS: { n: string; s: string; a: number; c: number; food: number }[] = [
  { n: 'BANH MI OH MY', s: 'Vietnam · the good bread', a: 0xd8463a, c: 0xf2ead8, food: 0xd8a860 },
  { n: 'CURRY FAVOUR', s: 'India · mild is a rumour', a: 0xe08a2a, c: 0xfff0c8, food: 0xc8641e },
  { n: 'SEOUL FOOD', s: 'Korea · the cabbage is alive', a: 0x2a5a9a, c: 0xf2ead8, food: 0xc8321e },
  { n: 'TO LET', s: 'previous tenant: eaten', a: 0x6a665c, c: 0x8a867a, food: 0 },
  { n: 'HOLY GUACAMOLE', s: 'Mexico · chips are free, guilt is not', a: 0x3a8a4a, c: 0xf1c84b, food: 0x7a9a3a },
  { n: 'PIEROGI TO GO', s: 'Poland · you will have seconds', a: 0xb8283a, c: 0xf2ead8, food: 0xe8d8a8 },
  { n: 'WOK THIS WAY', s: 'Sichuan · you cannot feel your face', a: 0xa8201a, c: 0xf1c84b, food: 0x8a3a1a },
];

export function marketHall(b: Builder, ctx: Ctx): void {
  ctx.world.clear(122, 518, 36);
  b.at(122, 518, PI, () => {
    b.box('concrete', 0, -0.5, 0, W + 1, 0.57, D + 1, { solid: true, tint: 0xa8a49a });
    b.box('tile', 0, F - 0.005, 0, W - 0.5, 0.016, D - 0.5, { tint: 0xc8b89a });
    b.near(70, () => { for (let i = 0; i < 9; i++) for (let k = 0; k < 7; k++) if ((i + k) % 2) b.box('tile', -18 + i * 4.5, F + 0.012, -14 + k * 4.6, 4.4, 0.004, 4.5, { tint: 0xa86a4a }); });
    const win = (at: number): Opening => ({ kind: 'window', at, w: 6.4, h: 3, y: 0.7, panes: [5, 2], frameTint: 0x2a5a44 });
    b.wall('brickRed', -W / 2, D / 2, W / 2, D / 2, H, { tint: 0xc89a7e, inner: 'plaster', innerTint: 0xe8dcc4, openings: [{ kind: 'open', at: 0, w: 7, h: 4, frame: 'metal', frameTint: 0x2a5a44 }, win(-9.5), win(-17.5), win(9.5), win(17.5)] });
    b.wall('brickRed', W / 2, -D / 2, -W / 2, -D / 2, H, { tint: 0xc89a7e, inner: 'plaster', innerTint: 0xe8dcc4 });
    b.wall('brickRed', -W / 2, -D / 2, -W / 2, D / 2, H, { tint: 0xc89a7e, inner: 'plaster', innerTint: 0xe8dcc4, openings: [win(8)] });
    b.wall('brickRed', W / 2, D / 2, W / 2, -D / 2, H, { tint: 0xc89a7e, inner: 'plaster', innerTint: 0xe8dcc4, openings: [win(-8)] });
    // roof with a long skylight down the middle, so the sun gets to the tables
    const SK = 7;
    for (const s of [-1, 1]) b.box('concrete', s * (W / 4 + SK / 2), H + F, 0, W / 2 - SK, 0.3, D + 0.6, { tint: 0x6a665e, solid: true });
    for (const s of [-1, 1]) b.box('concrete', 0, H + F, s * (D / 2 - 2), SK * 2, 0.3, 4.6, { tint: 0x6a665e, solid: true });
    for (let z = -D / 2 + 5; z <= D / 2 - 5; z += 3.5) { for (const s of [-1, 1]) b.beam('metal', [s * SK, H + 0.2, z], [0, H + 2.6, z], 0.12, 0.2, { tint: 0x2a5a44 }); b.beam('metal', [-SK, H + 0.2, z], [SK, H + 0.2, z], 0.08, 0.12, { tint: 0x2a5a44 }); }
    b.beam('metal', [0, H + 2.6, -D / 2 + 4], [0, H + 2.6, D / 2 - 4], 0.2, 0.2, { tint: 0x2a5a44 });
    for (const s of [-1, 1]) for (const k of [0.33, 0.66]) b.beam('metal', [s * SK * k, H + 2.6 - 2.4 * k, -D / 2 + 4], [s * SK * k, H + 2.6 - 2.4 * k, D / 2 - 4], 0.06, 0.06, { tint: 0x2a5a44 });
    for (const x of [-SK, SK]) for (const z of [-9, 2, 12]) { b.cyl('metal', x, F, z, 0.16, H, { tint: 0x2a5a44, solid: true }); b.box('tile', x, F, z, 0.6, 0.9, 0.6, { tint: 0x2a6a5a }); }
    // the front everybody photographs
    b.local(0, 0, D / 2 + 0.2, 0, () => {
      b.box('paint', 0, H - 0.4, 0.2, W + 0.6, 1.5, 0.5, { tint: 0x2a5a44 });
      b.extrude('plaster', [[-8, 0], [8, 0], [8, 3.4], [0, 6], [-8, 3.4]], 0.7, 0, H - 0.8, 0, { tint: 0xe8d8b0 });
      b.sign({ x: 0, y: H + 0.3, z: 0.4, w: 12, h: 2.3, res: 80, text: 'CROSSROADS', sub: 'PUBLIC MARKET', bg: '#e8d8b0', fg: '#b3401c', board: false, lit: true });
      b.sign({ x: -16, y: H - 0.15, z: 0.47, w: 9, h: 1, res: 80, text: 'CINEMAS 8', sub: 'seven are the same film', bg: '#2a5a44', fg: '#f4e8c8', board: false, lit: true });
      b.sign({ x: 16, y: H - 0.15, z: 0.47, w: 9, h: 1, res: 80, text: 'HALF-DECENT BOOKS', sub: 'the other half: also fine', bg: '#2a5a44', fg: '#f4e8c8', board: false, lit: true });
      b.awning(0, 4.3, 0.2, 9, 2.6, 0.7, { a: 0xb3401c, b: 0xf4e8c8 });
      for (const x of [-5.2, 5.2, -13.5, 13.5]) { b.lathe('plasterClay', x, -0.05, 2, [[0.5, 0], [0.75, 0.5], [0.8, 0.9], [0.7, 0.92], [0.6, 0.8], [0, 0.8]], { tint: 0xb86a44, solid: true }); b.prop('fern', x, 0.75, 2, { scale: 1.3, solid: false }); }
      for (const x of [-9, 9]) b.prop('parkBench', x, 0, 1.4);
      b.sign({ x: -20, y: 2.4, z: 5, w: 2.6, h: 0.5, res: 140, text: '156th AVE NE', bg: '#0b5a34', fg: '#fff', posts: true }); b.sign({ x: -18.6, y: 3, z: 5, yaw: PI / 2, w: 2.2, h: 0.5, res: 140, text: 'NE 8th ST', bg: '#0b5a34', fg: '#fff' });
      // B Line stop
      b.at(122 - 15, 498 - 7.4, 0, () => { for (const x of [-1.6, 1.6]) b.cyl('metal', x, 0, -0.5, 0.05, 2.5, { tint: 0x3a3e42 }); b.box('metal', 0, 2.5, 0, 3.8, 0.1, 1.6, { tint: 0xb3241c }); b.prop('parkBench', 0, 0, -0.2, {}); b.sign({ x: 2.3, y: 1.7, z: 0, w: 0.7, h: 0.8, res: 220, text: 'B LINE', sub: 'every 10 min.\nallegedly', bg: '#b3241c', fg: '#fff', double: true }); b.cyl('metal', 2.3, 0, -0.05, 0.035, 2.6, { tint: 0x8a8e92 }); });
    });
    stalls(b, ctx); tables(b, ctx); stage(b, ctx); chess(b, ctx); uncles(b);
    // the newspaper man, the vending corner, bins
    b.local(8.6, 0, D / 2 - 3.2, PI, () => { b.box('paint', 0, F, 0, 4.4, 1, 0.9, { tint: 0x2a4a6a, solid: true }); for (let i = 0; i < 12; i++) b.box('paint', -2 + i * 0.36, F + 1, 0.1, 0.3, 0.02, 0.42, { tint: b.pick([0xf4f0e4, 0xe8e0c8, 0xf2d8c0]) }); b.sign({ x: 0, y: 2.5, z: 0.3, w: 4, h: 0.6, text: 'NEWS & GUM', sub: 'the headline is always him', bg: '#2a4a6a', fg: '#f4e8c8' }); for (const x of [-2.1, 2.1]) b.cyl('metal', x, F + 1, 0.3, 0.03, 1.9, { tint: 0x8a8e92 }); });
    for (const [x, z] of [[-6, 15], [14, 3], [-14, -7]]) b.prop('trash', x, F, z);
    for (const [x, z] of [[-9, 8], [9, -4], [0, -7], [0, 7]]) b.light(x, 5.2, z, { color: 0xffdca8, intensity: 30, dist: 17, always: true });
  });
}

/** Seven counters along the back wall, all with somebody's grandmother's recipe. */
function stalls(b: Builder, ctx: Ctx) {
  const w = 6, z0 = -D / 2 + 2.2;
  STALLS.forEach((q, i) => b.local((i - 3) * (w + 0.35), F, z0, 0, () => {
    const shut = !q.food;
    b.box('tile', 0, 0, 1.5, w - 0.3, 1.05, 0.7, { tint: q.a, solid: true }); b.box(shut ? 'planks' : CHROME, 0, 1.05, 1.5, w - 0.2, 0.06, 0.85, { tint: shut ? 0x8a7a64 : 0xd0d4d6 });
    for (const s of [-1, 1]) b.box('plaster', s * (w / 2), 0, 0.1, 0.2, 3.9, 3.6, { tint: 0xd8ccb4, solid: true });
    b.awning(0, 3.3, 1.9, w - 0.1, 1.3, 0.45, { a: q.a, b: q.c });
    b.sign({ x: 0, y: 3.65, z: 1.95, w: w - 0.4, h: 1.1, res: 110, text: q.n, sub: q.s, bg: '#' + q.a.toString(16).padStart(6, '0'), fg: '#fff3dc', board: 'wood', lit: !shut });
    if (shut) { for (let k = 0; k < 3; k++) b.box('planks', 0, 1.35 + k * 0.6, 1.5, w - 0.4, 0.22, 0.05, { tint: 0x8a7a64, rz: (k - 1) * 0.09 }); return; }
    // steam trays under glass, woks behind, menu boards
    b.box('metal', 0, 0, -1.1, w - 0.8, 0.95, 0.8, { tint: 0x8a8e90, solid: true });
    for (let k = 0; k < 5; k++) { b.box('metal', -2.1 + k * 1.05, 1.08, 1.42, 0.9, 0.08, 0.5, { tint: 0xb8bcc0 }); b.near(35, () => { for (let n = 0; n < 9; n++) b.ball('ceramic', -2.1 + k * 1.05 + b.rnd(-0.34, 0.34), 1.19, 1.42 + b.rnd(-0.18, 0.18), b.rnd(0.06, 0.1), { tint: [q.food, 0xe8dcc0, 0x6a8a3a, q.food, 0xb84a2a][k], sy: 0.7, seg: 8, lump: 0.1 }); }); }
    b.box({ id: 'glass' } as never, 0, 1.15, 1.86, w - 0.8, 0.5, 0.03, { rx: 0.25 });
    for (const x of [-1.5, 1.3]) { b.lathe('metal', x, 0.95, -1.1, [[0, 0], [0.26, 0.05], [0.42, 0.22], [0.44, 0.24]], { tint: 0x2a2c2e }); b.ball('ceramic', x, 1.05, -1.1, 0.26, { tint: q.food, sy: 0.4, lump: 0.15 }); }
    if (i % 2) b.smoke(1.3, 1.5, -1.1, { size: 0.3, height: 1.3, alpha: 0.28, n: 6 });
    for (const x of [-1.7, 0, 1.7]) b.sign({ x, y: 2.15, z: -1.72, w: 1.5, h: 0.9, res: 150, text: ['COMBO 1', 'COMBO 2', 'COMBO 3'][Math.round(x / 1.7) + 1], sub: ['8.95 and worth it', '9.95 and a soup', 'you cannot finish it'][Math.round(x / 1.7) + 1], bg: '#1c1a16', fg: '#ffe0a0', board: false, lit: true });
    b.prop('bottle', w / 2 - 0.9, 1.1, 1.45, { tint: 0xc8321e, solid: false }); b.prop('bottle', w / 2 - 0.7, 1.1, 1.5, { tint: 0x3a8a3a, solid: false });
  }));
  void ctx;
}
/** Round tables, mismatched trays, somebody's forgotten umbrella. */
function tables(b: Builder, ctx: Ctx) {
  const at: [number, number][] = [[-4.5, 6.5], [0.5, 8], [5, 6], [-5.5, 1.5], [-0.5, 2.5], [4.6, 0.8], [-3, -3.4], [2.4, -4.2], [-7.8, -9], [7.6, -9], [9.6, 9.4]];
  at.forEach(([x, z], i) => b.local(x, F, z, i * 0.7, () => {
    b.cyl('metal', 0, 0, 0, 0.32, 0.04, { tint: 0x33373a }); b.cyl('metal', 0, 0, 0, 0.05, 0.72, { tint: 0x33373a }); b.cyl('paint', 0, 0.72, 0, 0.62, 0.045, { tint: [0xe8dcc0, 0xc8b08a][i % 2], solid: true }); b.torus(CHROME, 0, 0.742, 0, 0.62, 0.02, {});
    for (let k = 0; k < 4; k++) { const a = (k / 4) * PI * 2 + 0.3, r = 0.98; b.local(Math.sin(a) * r, 0, Math.cos(a) * r, a + PI, () => { b.cyl('paint', 0, 0.43, 0, 0.2, 0.04, { tint: [0x2a5a44, 0xb3401c, 0xd8a83a][(i + k) % 3] }); for (const s of [-1, 1]) for (const t of [-1, 1]) b.cyl('metal', s * 0.15, 0, t * 0.14, 0.014, 0.43, { tint: 0x8a8e92 }); b.box('paint', 0, 0.62, -0.19, 0.34, 0.24, 0.025, { tint: [0x2a5a44, 0xb3401c, 0xd8a83a][(i + k) % 3], rx: -0.12 }); for (const s of [-1, 1]) b.cyl('metal', s * 0.15, 0.43, -0.17, 0.012, 0.36, { tint: 0x8a8e92 }); }); }
    b.near(35, () => { if (i % 3 !== 2) { b.box('plain', 0.18, 0.77, 0.1, 0.4, 0.02, 0.3, { tint: 0xb3401c, yaw: 0.3 }); b.lathe('ceramic', 0.14, 0.785, 0.1, [[0, 0], [0.05, 0], [0.11, 0.07], [0.115, 0.08]], { tint: 0xf4f0e4, seg: 14 }); b.ball('ceramic', 0.14, 0.84, 0.1, 0.085, { tint: [0xd89a50, 0xb84a2a, 0xe8dcc0][i % 3], sy: 0.5, lump: 0.1, seg: 10 }); b.cyl('paint', -0.2, 0.765, -0.16, 0.035, 0.14, { tint: 0xf4f0e4, r2: 0.045 }); } });
  }));
  for (let x = -8; x <= 8; x += 8) b.bunting([x - 3, 5.9, -12], [x + 3, 5.9, 12], 0.7);
  // one flag for every kitchen
  [0xd8463a, 0xe08a2a, 0x2a5a9a, 0x3a8a4a, 0xb8283a, 0xf1c84b, 0xe8e4d8, 0x7a3a8a].forEach((c, i) => b.flag(-SKX + i * ((SKX * 2) / 7), 5.1, 15.2, 1.2, 0.8, c, { stripe: [0xf2ead8, 0xfff0c8, 0xd8463a][i % 3] }));
  void ctx;
}
const SKX = 12;
/** The Market Stage: free music, any standard. */
function stage(b: Builder, ctx: Ctx) {
  // local x = -17 is world x = 139
  b.local(-W / 2 + 4.6, F, -4, PI / 2, () => {
    b.box('planks', 0, 0, -1, 10, 0.5, 6.4, { tint: 0x9a6a44, solid: true }); b.box('paint', 0, 0, 2.22, 10, 0.5, 0.06, { tint: 0x2a1c18 }); b.stairs('planks', 4.2, 0, 2.3, 1.2, 0.5, 0.7, { n: 3, yaw: PI });
    for (let i = 0; i < 20; i++) b.sheet('cloth', 3, 6, (u, v) => [-5 + i * 0.5 + u * 0.5, 0.5 + v * 3.9, -4 + Math.sin(u * PI * 2) * 0.09], { tint: i % 2 ? 0x8a1f2a : 0x7a1822, back: true, swayAt: (_u, v) => (1 - v) * 0.15 });
    b.sign({ x: 0, y: 3.7, z: -3.7, w: 7, h: 1.2, res: 90, text: 'MARKET STAGE', sub: 'free music · some of it good', bg: '#2a1c18', fg: '#ffcf6a', board: 'wood', lit: true });
    for (const x of [-4.7, 4.7]) { b.box('plain', x, 0.5, -0.2, 0.7, 1.5, 0.6, { tint: 0x17181a, solid: true }); for (const y of [0.95, 1.55]) b.cyl('plain', x, y, 0.12, 0.24, 0.03, { rx: PI / 2, tint: 0x2c2e32 }); b.cyl('metal', x, 0, 2, 0.07, 4.6, { tint: 0x222426 }); }
    b.beam('metal', [-4.7, 4.6, 2], [4.7, 4.6, 2], 0.1, 0.1, { tint: 0x222426 });
    for (let i = 0; i < 6; i++) { const x = -3.9 + i * 1.56; b.cyl('metal', x, 4.25, 2, 0.12, 0.3, { tint: 0x17181a, rx: 0.5 }); b.ball(glow(ctx, [0xff8a3a, 0x50b0ff, 0xff4a8a][i % 3], 5, 3), x, 4.2, 1.88, 0.09); }
    for (let i = 0; i < 24; i++) b.ball(glow(ctx, 0xffd890, 4, 2.4), -4.9 + i * 0.426, 4.5 - Math.abs(Math.sin(i * 0.52)) * 0.35, 2.1, 0.035, { seg: 6 });
    // microphone, a stool, an upright piano, a small drum kit
    b.cyl('metal', 0, 0.5, 0.9, 0.16, 0.03, { tint: 0x222426 }); b.cyl('metal', 0, 0.5, 0.9, 0.015, 1.35, { tint: 0x8a8e92 }); b.ball(CHROME, 0, 1.9, 0.95, 0.05, { seg: 10 });
    b.local(-3, 0.5, -1.6, 0.5, () => { b.box('wood', 0, 0, 0, 1.5, 1.25, 0.6, { tint: 0x4a2c1c, solid: true }); b.box('ceramic', 0, 0.72, 0.38, 1.35, 0.06, 0.22, { tint: 0xf4f0e4 }); for (let i = 0; i < 18; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box('plain', -0.62 + i * 0.073, 0.78, 0.33, 0.03, 0.03, 0.12, { tint: 0x111111 }); b.prop('stool', 0, 0, 0.9, { solid: false }); });
    b.local(2.9, 0.5, -1.9, -0.3, () => { b.cyl('paint', 0, 0.28, 0.1, 0.3, 0.42, { rx: PI / 2, tint: 0xb3241c }); b.cyl('ceramic', 0, 0.28, 0.32, 0.29, 0.02, { rx: PI / 2, tint: 0xf4f0e4 }); for (const [x, y, z] of [[-0.45, 0.62, -0.1], [0.35, 0.75, 0], [-0.1, 0.78, 0.1]]) { b.cyl('paint', x, y - 0.1, z, 0.17, 0.18, { tint: 0xb3241c }); b.cyl('ceramic', x, y + 0.08, z, 0.165, 0.01, { tint: 0xf4f0e4 }); } for (const s of [-1, 1]) { b.cyl('metal', s * 0.75, 0, 0.1, 0.014, 1.15, { tint: 0x8a8e92 }); b.cyl('gold', s * 0.75, 1.15, 0.1, 0.27, 0.01, { rx: 0.15 }); } b.prop('stool', 0, 0, -0.6, { solid: false }); });
    b.light(0, 3.4, 0.6, { color: 0xffc080, intensity: 30, dist: 11, always: true });
  });
}
/** Chess with pieces up to a pig's shoulder, played by people who have been at it since noon. */
function chess(b: Builder, ctx: Ctx) {
  const S = 0.95;
  b.local(W / 2 - 8, F, 6, 0, () => {
    b.box('wood', 0, 0.002, 0, S * 8 + 0.5, 0.02, S * 8 + 0.5, { tint: 0x5a3a24 });
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) b.box('tile', (i - 3.5) * S, 0.02, (j - 3.5) * S, S, 0.012, S, { tint: (i + j) % 2 ? 0xf0e4c8 : 0x33302c, bevel: 0, vary: 0.04 });
    const base: [number, number][] = [[0, 0], [0.26, 0], [0.27, 0.05], [0.2, 0.1], [0.15, 0.16]];
    const P: Record<string, [[number, number][], (t: number) => void]> = {
      p: [[...base, [0.09, 0.4], [0.15, 0.43], [0.06, 0.47], [0.13, 0.55], [0.14, 0.61], [0.09, 0.69], [0, 0.71]], () => undefined],
      r: [[...base, [0.13, 0.5], [0.2, 0.56], [0.2, 0.74], [0.13, 0.74], [0.13, 0.68], [0, 0.68]], () => undefined],
      b: [[...base, [0.1, 0.6], [0.17, 0.64], [0.08, 0.68], [0.14, 0.78], [0.1, 0.92], [0, 1]], (t) => b.ball('ceramic', 0, 1.03, 0, 0.035, { tint: t, seg: 8 })],
      n: [[...base, [0.14, 0.24], [0, 0.26]], (t) => { b.tube('ceramic', [[0, 0.2, -0.05], [0, 0.48, -0.09], [0, 0.72, 0.02], [0, 0.72, 0.2]], (q) => 0.14 - q * 0.045, { tint: t, smooth: 10, seg: 12 }); for (const s of [-1, 1]) b.cyl('ceramic', s * 0.05, 0.78, -0.02, 0.03, 0.12, { r2: 0.005, tint: t }); }],
      q: [[...base, [0.1, 0.7], [0.18, 0.76], [0.09, 0.8], [0.2, 1.02], [0.12, 1], [0, 1.04]], (t) => b.ball('ceramic', 0, 1.1, 0, 0.055, { tint: t, seg: 10 })],
      k: [[...base, [0.11, 0.76], [0.19, 0.82], [0.1, 0.86], [0.17, 1.06], [0.1, 1.12], [0, 1.13]], (t) => { b.box('ceramic', 0, 1.12, 0, 0.05, 0.2, 0.05, { tint: t }); b.box('ceramic', 0, 1.2, 0, 0.15, 0.05, 0.05, { tint: t }); }],
    };
    // a real position: one move from mate, and nobody has noticed
    ['r....rk.', 'pp..qppp', '..n.b...', '...p....', '...P..N.', '..PB.Q..', 'PP...PPP', 'R....RK.'].forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      const white = c < 'a', t = white ? 0xf2ead6 : 0x2a2622, [pr, ex] = P[c.toLowerCase()];
      b.local((i - 3.5) * S, 0.03, (3.5 - j) * S * -1, white ? PI : 0, () => { b.lathe('ceramic', 0, 0, 0, pr, { tint: t, seg: 18, solid: false }); ex(t); b.solidCyl(0, 0, 0, 0.24, 0.9, true); });
    }));
    // small boards for the people waiting
    for (const [x, z] of [[-5.6, -2.4], [-5.6, 1.4]]) b.local(x, 0, z, 0, () => { b.prop('table', 0, 0, 0, { scale: [0.7, 1, 0.9] }); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) b.box('plain', -0.17 + i * 0.05, 0.785, -0.17 + j * 0.05, 0.05, 0.004, 0.05, { tint: 0x33302c, bevel: 0 }); for (const s of [-1, 1]) b.prop('stool', 0, 0, s * 0.85, { solid: false }); });
    b.sign({ x: 0, y: 3, z: -7, w: 5, h: 0.9, text: 'GIANT CHESS', sub: 'loser carries the pieces back', bg: '#2a5a44', fg: '#f4e8c8' });
  });
  void ctx; void DARKGLASS; void screen;
}
/** Uncle's Games, in the front corner by the food court, with the Game Lane tables spilling out of the door. Charig more or less lives here. */
function uncles(b: Builder) {
  const X0 = -W / 2 + 0.3, X1 = -10.4, Z0 = 6.4, Z1 = D / 2 - 0.3, w = X1 - X0, d = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, h = 3.5;
  const BOX = [0xc8402f, 0x2a6a9a, 0xe0b040, 0x3a8a5a, 0x6a3a8a, 0xe07a3a, 0x2c2e38, 0xe8e0d0, 0x3aa0a0];
  const glass = (at: number, k: number): Opening => ({ kind: 'hole', at, w: k, h: 2, y: 0.7 });
  // real glass: you can see who is in there
  const pane = (x: number, z: number, yaw: number, k: number) => b.local(x, F + 0.7, z, yaw, () => {
    b.box({ id: 'glass' } as never, 0, 0, 0, k, 2, 0.02);
    for (const y of [0, 1.94]) b.box('wood', 0, y, 0, k, 0.06, 0.14, { tint: 0x3a2a5a });
    for (let i = 0; i <= 3; i++) b.box('wood', -k / 2 + (i / 3) * k, 0, 0, 0.06, 2, 0.12, { tint: 0x3a2a5a });
    b.solidBox(0, 0, 0, k, 2, 0.1);
  });
  // shopfront on two sides; the other two are the hall's own walls
  b.wall('paint', X1, Z1, X1, Z0, h, { tint: 0x5a3f86, inner: 'paint', innerTint: 0xe8dcc4, openings: [{ kind: 'open', at: 0, w: 2.6, h: 2.6, frame: 'wood', frameTint: 0x3a2a5a }, glass(-3.7, 3.2), glass(3.7, 3.2)] });
  b.wall('paint', X1, Z0, X0, Z0, h, { tint: 0x5a3f86, inner: 'paint', innerTint: 0xe8dcc4, openings: [glass(-2.6, 4.2), glass(2.9, 4.2)] });
  for (const s of [-1, 1]) pane(X1, cz + s * 3.7, PI / 2, 3.2);
  for (const s of [-2.6, 2.9]) pane(cx - s, Z0, 0, 4.2);
  b.box('paint', cx, F + h, cz, w + 0.4, 0.14, d + 0.2, { tint: 0xe8e0d4, solid: true });
  b.box('carpet', cx, F, cz, w - 0.2, 0.02, d - 0.2, { tint: 0x3c5a52 });
  b.local(X1 + 0.16, 0, cz, PI / 2, () => b.sign({ x: 0, y: h + 0.5, z: 0, w: 7.6, h: 1.25, res: 100, text: "UNCLE'S GAMES", sub: 'board games · puzzles · nobody knows whose uncle', bg: '#4a2f78', fg: '#ffd95a', board: 'wood', lit: true, double: true }));
  b.local(cx, 0, Z0 - 0.16, PI, () => b.sign({ x: 0, y: h + 0.35, z: 0, w: 5.4, h: 0.9, res: 100, text: 'PLAY BEFORE YOU PAY', sub: 'eating the pieces counts as paying', bg: '#4a2f78', fg: '#ffd95a', board: 'wood', lit: true, double: true }));
  // shelves of boxes: two along the walls, two islands
  const shelf = (x: number, z: number, yaw: number, len: number, rows: number, both: boolean) => b.local(x, F, z, yaw, () => {
    const t = both ? 0.9 : 0.45, H2 = rows * 0.48 + 0.1;
    b.box('planks', 0, 0, 0, len, 0.1, t, { tint: 0x8a6444 }); b.box('planks', 0, 0.1, 0, len, H2, 0.06, { tint: 0x7a5638 }); b.solidBox(0, 0, 0, len, H2, t);
    for (const s of [-1, 1]) b.box('planks', s * (len / 2 - 0.03), 0, 0, 0.06, H2 + 0.1, t, { tint: 0x8a6444 });
    for (let r = 1; r <= rows; r++) b.box('planks', 0, r * 0.48 + 0.06, 0, len, 0.04, t, { tint: 0x8a6444 });
    b.near(34, () => {
      for (let r = 0; r < rows; r++) for (const s of both ? [-1, 1] : [1]) for (let k = -len / 2 + 0.1; k < len / 2 - 0.3;) {
        const bw = b.rnd(0.22, 0.42), flat = b.rnd() < 0.3, z2 = s * (both ? 0.24 : 0.06);
        if (flat) for (let n = 0; n < 4; n++) b.box('paint', k + bw / 2 + b.rnd(-0.01, 0.01), 0.11 + r * 0.48 + n * 0.085, z2, bw, 0.08, 0.3, { tint: b.pick(BOX) });
        else b.box('paint', k + bw / 2, 0.11 + r * 0.48, z2, bw - 0.02, b.rnd(0.28, 0.38), 0.3, { tint: b.pick(BOX) });
        k += bw;
      }
    });
  });
  shelf(X0 + 0.35, cz, PI / 2, d - 1.2, 5, false);
  shelf(cx - 1.4, Z1 - 0.35, PI, 7.2, 2, false);
  shelf(cx - 2.6, cz + 1.4, 0, 4.4, 3, true);
  shelf(cx - 2.6, cz - 2, 0, 4.4, 3, true);
  // the counter: dice by the scoop, a till, a dragon somebody spent a year painting
  b.local(X1 - 2.2, F, Z1 - 1.9, PI, () => {
    b.box('planks', 0, 0, 0, 3, 0.95, 0.7, { tint: 0x6a4a8a, solid: true }); b.box('wood', 0, 0.95, 0, 3.1, 0.06, 0.8, { tint: 0x9a6a44 });
    b.box('plain', 1, 1.01, 0, 0.4, 0.28, 0.35, { tint: 0x2a2c30 });
    b.near(25, () => {
      for (let n = 0; n < 5; n++) { const x = -1.2 + n * 0.3; b.lathe('ceramic', x, 1.01, 0.1, [[0, 0], [0.08, 0], [0.12, 0.1], [0.125, 0.11]], { tint: 0xf0ece0, seg: 14 }); for (let k = 0; k < 9; k++) b.box('ceramic', x + b.rnd(-0.06, 0.06), 1.05 + b.rnd(0, 0.06), 0.1 + b.rnd(-0.06, 0.06), 0.035, 0.035, 0.035, { tint: BOX[n], yaw: b.rnd(0, 3), rx: b.rnd(0, 1), bevel: 0.006 }); }
      b.tube('paint', [[0.35, 1.02, 0], [0.45, 1.16, 0.06], [0.4, 1.28, 0], [0.5, 1.36, 0.08]], (q) => 0.045 - q * 0.02, { tint: 0xb3241c, smooth: 12, seg: 8 });
      for (const s of [-1, 1]) b.poly('paint', [[0.42, 1.2, s * 0.02], [0.3, 1.42, s * 0.24], [0.44, 1.26, s * 0.2]], { tint: 0xd8503a, back: true });
    });
    b.sign({ x: 0, y: 2.55, z: 0.9, w: 2.8, h: 0.7, res: 130, text: 'GAME NIGHT', sub: 'tonight. and tomorrow. and now', bg: '#2a1c3a', fg: '#ffd95a' });
  });
  // tables: one in the shop, three down the Game Lane
  const play = (x: number, z: number, yaw: number, kind: number) => b.local(x, F, z, yaw, () => {
    b.box('wood', 0, 0.7, 0, 1.7, 0.06, 1, { tint: 0x9a6a44 }); b.solidBox(0, 0, 0, 1.7, 0.76, 1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('metal', sx * 0.75, 0, sz * 0.4, 0.03, 0.7, { tint: 0x2c2e32 });
    for (const sx of [-0.45, 0.45]) for (const sz of [-1, 1]) { b.cyl('metal', sx, 0, sz * 0.95, 0.025, 0.44, { tint: 0x2c2e32 }); b.cyl('paint', sx, 0.44, sz * 0.95, 0.2, 0.05, { tint: 0x5a3f86 }); }
    b.near(28, () => {
      if (kind === 0) { // a campaign that has gone on for years
        b.box('plain', 0, 0.765, 0, 1.1, 0.012, 0.7, { tint: 0xd8c8a0 });
        for (let i = 0; i < 9; i++) { const x1 = b.rnd(-0.45, 0.45), z1 = b.rnd(-0.28, 0.28), t = b.pick(BOX); b.cyl('plain', x1, 0.777, z1, 0.035, 0.012, { tint: 0x202224 }); b.cyl('paint', x1, 0.79, z1, 0.022, 0.07, { tint: t, r2: 0.01 }); b.ball('paint', x1, 0.875, z1, 0.018, { tint: 0xe8c8a8, seg: 8 }); }
        for (const q of [-0.16, 0, 0.16]) b.box('plain', q, 0.76, -0.44, 0.17, 0.24, 0.01, { tint: 0x6a2430, rx: 0.1 });
      } else if (kind === 1) { // little islands, hexes, arguments about sheep
        for (let q = -2; q <= 2; q++) for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) b.cyl('paint', (q + r / 2) * 0.155, 0.762, r * 0.134, 0.086, 0.014, { seg: 6, tint: b.pick([0x3a8a4a, 0xe0b040, 0xa8643a, 0x8a9098, 0x7ab84a]) });
        for (let i = 0; i < 7; i++) b.box('paint', b.rnd(-0.28, 0.28), 0.778, b.rnd(-0.26, 0.26), 0.02, 0.03, 0.03, { tint: b.pick([0xc8402f, 0x2a6a9a, 0xe8e0d0]) });
      } else for (let i = 0; i < 30; i++) b.box('wood', ((i % 3) - 1) * 0.06, 0.762 + Math.floor(i / 3) * 0.034, 0, 0.055, 0.032, 0.18, { tint: 0xd8b078, yaw: Math.floor(i / 3) % 2 ? PI / 2 : 0, bevel: 0.004 });
      for (const q of [-0.68, 0.66]) b.cyl('ceramic', q, 0.76, 0.3, 0.04, 0.1, { tint: 0xf2ead8 });
    });
  });
  play(X1 - 3, cz - 3.3, 0, 0); play(X1 + 1.9, cz + 4.2, PI / 2, 1); play(X1 + 1.9, cz - 3.9, PI / 2, 2);
  b.sign({ x: X1 + 1.3, y: 2.6, z: cz - 1.9, yaw: PI / 2, w: 1.6, h: 0.5, res: 140, text: 'GAME LANE', sub: 'sit anywhere. lose anywhere', bg: '#4a2f78', fg: '#ffd95a', posts: true });
  for (const z of [cz - 3, cz + 3]) b.light(cx, 3.2, z, { color: 0xffe6c0, intensity: 16, dist: 9, always: true });
}
