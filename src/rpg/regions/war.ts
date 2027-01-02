import type { Ctx } from '../core/types';
import { Builder, glow, type Opening } from './kit/build';
import { CHROME, PI, TAU } from './b/common';

/** Sets for the years nobody talks about. Everything is indoors and reached only through the story. */
const F = 0.05;
export function buildWar(ctx: Ctx): void {
  const b = new Builder(ctx, 'war');
  cafeteria(b, ctx);
  corridor(b, ctx);
  yellow(b, ctx);
  lab(b, ctx);
  b.finish();
}
function ceiling(b: Builder, ctx: Ctx, w: number, d: number, h: number, tint = 0xe8e4d8, lamp = 0xfff2d8, step = 5) {
  b.box('plain', 0, h, 0, w, 0.2, d, { tint });
  for (let x = -w / 2 + step / 2; x < w / 2; x += step) for (let z = -d / 2 + 2.5; z < d / 2; z += 4.5) { b.box('metal', x, h - 0.05, z, 1.9, 0.06, 0.7, { tint: 0xd8d8d4 }); b.box(glow(ctx, lamp, 5, 2.6), x, h - 0.07, z, 1.75, 0.03, 0.56); }
}
/** A long table with benches; eight trays when somebody is eating there. */
function longTable(b: Builder, x: number, z: number, trays: boolean) {
  b.local(x, F, z, 0, () => {
    b.box('paint', 0, 0.72, 0, 4.2, 0.06, 0.9, { tint: 0xc8d4cc, solid: true }); b.box(CHROME, 0, 0.7, 0, 4.26, 0.04, 0.96);
    for (const s of [-1, 1]) { b.box('planks', 0, 0.42, s * 0.85, 4.2, 0.06, 0.34, { tint: 0xb88a5a }); b.box('metal', 0, 0.2, s * 0.85, 4, 0.04, 0.05, { tint: 0x6a6e70 }); for (const q of [-1.7, 1.7]) { b.box('metal', q, 0, s * 0.85, 0.06, 0.42, 0.3, { tint: 0x6a6e70 }); b.box('metal', q, 0, s * 0.3, 0.06, 0.7, 0.06, { tint: 0x6a6e70 }); } }
    if (trays) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) tray(b, -1.5 + i, 0.78, s * 0.24);
  });
}
function tray(b: Builder, x: number, y: number, z: number) {
  b.box('paint', x, y, z, 0.46, 0.025, 0.34, { tint: b.pick([0xb3503c, 0x4a7a9a, 0xc8a040]), yaw: b.rnd(-0.15, 0.15) });
  b.cyl('ceramic', x - 0.08, y + 0.025, z, 0.11, 0.02, { tint: 0xf4f0e4, seg: 16 }); b.ball('ceramic', x - 0.08, y + 0.05, z, 0.07, { tint: b.pick([0xd8a050, 0x8aa83a, 0xe8dcc0]), sy: 0.5, lump: 0.15, seg: 8 });
  b.cyl('paint', x + 0.14, y + 0.025, z - 0.06, 0.03, 0.1, { tint: 0xf0f4f8, seg: 10 });
}
function clock(b: Builder, x: number, y: number, z: number, yaw: number, r = 0.42) {
  b.local(x, y, z, yaw, () => {
    b.cyl('plain', 0, 0, 0, r + 0.05, 0.08, { rx: PI / 2, tint: 0x222426 }); b.cyl('ceramic', 0, 0, 0.05, r, 0.03, { rx: PI / 2, tint: 0xf8f4e8 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box('plain', Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84 - 0.03, 0.09, 0.03, 0.07, 0.01, { tint: 0x17181a }); }
    // twelve o'clock, like all of them
    b.box('plain', 0, 0, 0.1, 0.035, r * 0.55, 0.012, { tint: 0x17181a }); b.box('plain', 0.008, 0, 0.11, 0.022, r * 0.8, 0.012, { tint: 0xb3241c });
  });
}
function cafeteria(b: Builder, ctx: Ctx) {
  const W = 26, D = 18, H = 4.2;
  b.at(5000, 0, 0, () => {
    b.box('concrete', 0, -0.4, 0, W, 0.45, D, { tint: 0x9a968e });
    b.near(60, () => { for (let i = 0; i < 13; i++) for (let k = 0; k < 9; k++) b.box('tile', -12 + i * 2, F - 0.006, -8 + k * 2, 1.99, 0.012, 1.99, { tint: (i + k) % 2 ? 0xe8e4d4 : 0x9ab0a0, bevel: 0 }); });
    const win = (at: number): Opening => ({ kind: 'window', at, w: 3.4, h: 1.9, y: 1.2, panes: [3, 2], frameTint: 0xd8d4c8 });
    const o = { tint: 0xd8d0b4, inner: 'plain', innerTint: 0xe6dfc6 } as const;
    b.wall('brickWhite', W / 2, -D / 2, -W / 2, -D / 2, H, { ...o, openings: [win(-8), win(-3), win(3), win(8)] });
    b.wall('brickWhite', -W / 2, D / 2, W / 2, D / 2, H, { ...o });
    b.wall('brickWhite', -W / 2, -D / 2, -W / 2, D / 2, H, { ...o });
    b.wall('brickWhite', W / 2, D / 2, W / 2, -D / 2, H, { ...o, openings: [{ kind: 'open', w: 3.4, h: 2.9, frame: 'metal', frameTint: 0x4a6a5a }] });
    b.box(glow(ctx, 0xbfe0ff, 2, 1), 0, 0.4, -D / 2 - 1.2, W, 4, 0.05);
    for (const z of [-D / 2 + 0.14, D / 2 - 0.14]) b.box('paint', 0, 0.9, z, W - 0.4, 0.14, 0.05, { tint: 0x3f6f5a });
    ceiling(b, ctx, W, D, H);
    for (const x of [-9, -3.2, 3.2, 9]) for (const z of [-4.6, 1.2]) longTable(b, x, z, !(x === -3.2 && z === 1.2));
    // the serving line
    b.box(CHROME, -2, F, 7.2, 13, 1, 0.9, { tint: 0xc8ccce, solid: true });
    for (let i = 0; i < 8; i++) { b.box('metal', -7.6 + i * 1.6, 1.03, 7.1, 1.3, 0.08, 0.55, { tint: 0xb0b4b8 }); b.ball('ceramic', -7.6 + i * 1.6, 1.1, 7.1, 0.32, { tint: [0xd8a050, 0x8aa83a, 0xe8dcc0, 0xb84a2a][i % 4], sy: 0.35, lump: 0.2 }); }
    b.sign({ x: -2, y: 3.1, z: D / 2 - 0.2, yaw: PI, w: 8, h: 1, text: "TODAY: SLOPPY JOE", sub: 'tomorrow: also', bg: '#2f5a48', fg: '#f4ecd0' });
    b.sign({ x: -12.8, y: 2.6, z: 0, yaw: PI / 2, w: 6, h: 1.4, text: 'AL  |  GEN ED', sub: 'please sit on your own side', bg: '#f4ecd0', fg: '#8a2b22' });
    clock(b, 0, 3.25, -D / 2 + 0.22, 0, 0.5); b.prop('trash', 11.6, F, 6); b.prop('trash', -11.8, F, 7.6);
    for (const [x, z] of [[-7, -3], [7, -3], [0, 3.5]]) b.light(x, 3.4, z, { color: 0xfff0d0, intensity: 26, dist: 15, always: true });
  });
}
function corridor(b: Builder, ctx: Ctx) {
  const L = 50, D = 12, H = 4;
  b.at(5038, 0, 0, () => {
    b.box('concrete', 0, -0.4, 0, L, 0.45, D, { tint: 0x9a968e });
    b.near(60, () => { for (let i = 0; i < 25; i++) for (let k = 0; k < 6; k++) b.box('tile', -24 + i * 2, F - 0.006, -5 + k * 2, 1.99, 0.012, 1.99, { tint: (i + k) % 2 ? 0xd8d4c4 : 0x8a4a40, bevel: 0 }); });
    const o = { tint: 0xd8d0b4, inner: 'plain', innerTint: 0xdfe4d8 } as const;
    b.wall('brickWhite', L / 2, -D / 2, -L / 2, -D / 2, H, { ...o }); b.wall('brickWhite', -L / 2, D / 2, L / 2, D / 2, H, { ...o });
    b.wall('brickWhite', -L / 2, -D / 2, -L / 2, D / 2, H, { ...o, openings: [{ kind: 'open', w: 3.4, h: 2.9, frame: 'metal', frameTint: 0x4a6a5a }] }); b.wall('brickWhite', L / 2, D / 2, L / 2, -D / 2, H, { ...o });
    ceiling(b, ctx, L, D, H);
    // lockers, some open, some dented by heads
    for (const s of [-1, 1]) for (let i = 0; i < 52; i++) {
      const x = -23.4 + i * 0.62, k = Math.floor(i / 13); if (i % 13 === 12) continue;
      const z = s * (D / 2 - 0.42), t = s < 0 ? 0x4a6a9a : 0x9a4a3c;
      b.box('metal', x + k * 3.2, F, z, 0.6, 2, 0.5, { tint: t, vary: 0.08 });
      b.near(26, () => { for (let q = 0; q < 3; q++) b.box('plain', x + k * 3.2, 1.6 + q * 0.07, z - s * 0.255, 0.3, 0.02, 0.01, { tint: 0x17181a }); b.box(CHROME, x + k * 3.2 + 0.2, 1.05, z - s * 0.27, 0.03, 0.14, 0.03); });
    }
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) b.solidBox(-20 + k * 11.25, 0, s * (D / 2 - 0.42), 7.6, 2.1, 0.55);
    // overturned lunch tables: barricades
    for (const [x, z, y] of [[-9, -2.4, 0.2], [-1, 2.6, -0.3], [8, -2, 0.1], [14, 2.4, 0.3]]) b.local(x, F, z, PI / 2 + y, () => { b.box('paint', 0, 0, 0, 3.4, 0.95, 0.07, { tint: 0xc8d4cc, rx: 0.1, solid: true }); b.box('metal', -1.2, 0.3, 0.35, 0.05, 0.05, 0.7, { tint: 0x6a6e70 }); b.box('metal', 1.2, 0.3, 0.35, 0.05, 0.05, 0.7, { tint: 0x6a6e70 }); });
    b.near(40, () => { for (let i = 0; i < 90; i++) { const x = b.rnd(-23, 23), z = b.rnd(-4.6, 4.6); if (i % 3) b.ball('ceramic', x, F, z, b.rnd(0.05, 0.16), { tint: b.pick([0xd8a050, 0x8aa83a, 0xe8dcc0, 0xb84a2a, 0xd86a8a]), sy: 0.3, lump: 0.3, seg: 7 }); else b.box('paint', x, F + 0.01, z, 0.46, 0.025, 0.34, { tint: b.pick([0xb3503c, 0x4a7a9a]), yaw: b.rnd(0, 3) }); } });
    b.sign({ x: -12, y: 2.9, z: -D / 2 + 0.2, w: 6, h: 0.9, text: 'AL: THIS WAY', sub: 'obviously', bg: '#f4ecd0', fg: '#2f4a7a' }); b.sign({ x: 6, y: 2.9, z: D / 2 - 0.2, yaw: PI, w: 6, h: 0.9, text: 'GEN ED 4 LIFE', sub: '(4 credits)', bg: '#f4ecd0', fg: '#8a2b22' });
    clock(b, 12, 3, -D / 2 + 0.2, 0);
    // the bit of wall that is not quite wall
    const W = glow(ctx, 0xe8c84a, 2, 0.9);
    for (let i = 0; i < 60; i++) { const y = b.rnd(0.1, 2.7), z = b.rnd(-1.5, 1.5) * (1 - y * 0.12); b.box(i % 4 ? W : 'plaster', L / 2 - 0.16 - i * 0.0006, y, z, 0.01, b.rnd(0.1, 0.5), b.rnd(0.15, 0.7), { tint: 0xd8b848, bevel: 0 }); }
    b.light(L / 2 - 1.6, 1.8, 0, { color: 0xffd860, intensity: 16, dist: 8, always: true });
    for (const x of [-18, -6, 6, 17]) b.light(x, 3.3, 0, { color: 0xfff0d0, intensity: 24, dist: 14, always: true });
  });
}
/** One yellow room with a lunch table in it, and eleven years of tally marks. */
function yellow(b: Builder, ctx: Ctx) {
  const W = 16, H = 3.1;
  b.at(5000, -60, 0, () => {
    b.box('carpet', 0, -0.4, 0, W, 0.45, W, { tint: 0xa8934a });
    const o = { tint: 0xd8be62, inner: 'plaster', innerTint: 0xd8be62 } as const;
    b.wall('plaster', W / 2, -W / 2, -W / 2, -W / 2, H, { ...o }); b.wall('plaster', -W / 2, W / 2, W / 2, W / 2, H, { ...o }); b.wall('plaster', -W / 2, -W / 2, -W / 2, W / 2, H, { ...o }); b.wall('plaster', W / 2, W / 2, W / 2, -W / 2, H, { ...o });
    b.near(40, () => { for (let i = 0; i < 52; i++) for (const s of [0, 1, 2, 3]) b.local(0, 0, 0, s * PI / 2, () => b.box('plaster', -7.7 + i * 0.3, 0, -W / 2 + 0.19, 0.02, H, 0.006, { tint: 0xb89c44, bevel: 0 })); });
    ceiling(b, ctx, W, W, H, 0xe0d08a, 0xfff0b0, 4);
    b.box('plaster', -4.6, 0, -2.4, 0.4, H, 5, { tint: 0xd0b65a, solid: true }); b.box('plaster', 4.9, 0, 3, 5, H, 0.4, { tint: 0xd0b65a, solid: true });
    // the table came through with him
    b.box('paint', 0, F + 0.72, 0, 1.9, 0.06, 0.9, { tint: 0xc8d4cc, solid: true }); for (const x of [-0.8, 0.8]) b.box('metal', x, F, 0, 0.06, 0.72, 0.5, { tint: 0x6a6e70 });
    for (const s of [-1, 1]) { b.box('planks', 0, F + 0.42, s * 0.85, 1.9, 0.06, 0.34, { tint: 0xb88a5a }); for (const x of [-0.7, 0.7]) b.box('metal', x, F, s * 0.85, 0.06, 0.42, 0.3, { tint: 0x6a6e70 }); }
    tray(b, 0, F + 0.78, -0.2);
    b.cyl('ceramic', 0, F + 0.78, 0.25, 0.13, 0.02, { tint: 0xf4f0e4, seg: 16 }); // the other plate, empty
    b.near(30, () => { for (let k = 0; k < 340; k++) { const c = k % 68, r = Math.floor(k / 68); b.box('plain', -7.2 + c * 0.2 + (c % 5 === 4 ? -0.4 : 0), 0.7 + r * 0.4, -W / 2 + 0.2, 0.022, c % 5 === 4 ? 0.62 : 0.26, 0.006, { tint: 0x3a2f1a, rz: c % 5 === 4 ? 1.15 : b.rnd(-0.08, 0.08), bevel: 0 }); } });
    b.sign({ x: -7.84, y: 1.7, z: 2, yaw: PI / 2, w: 3.4, h: 1, text: 'LUNCH IS AT TWELVE', sub: 'they will come at twelve', bg: '#d8be62', fg: '#3a2f1a', board: false });
    clock(b, 0, 2.5, W / 2 - 0.2, PI, 0.36);
    for (const [x, z] of [[-3, 3], [3, -3]]) b.light(x, 2.6, z, { color: 0xffe28a, intensity: 20, dist: 12, always: true });
  });
}
function lab(b: Builder, ctx: Ctx) {
  const W = 16, D = 12, H = 4;
  b.at(5037, -46, 0, () => {
    b.box('concrete', 0, -0.4, 0, W, 0.45, D, { tint: 0x8d9a92 });
    const o = { tint: 0xc89a7e, inner: 'plain', innerTint: 0xdfe4d8 } as const;
    b.wall('brickRed', W / 2, -D / 2, -W / 2, -D / 2, H, { ...o, openings: [{ kind: 'window', at: -4, w: 2.4, h: 1.4, y: 1.3 }, { kind: 'window', at: 4, w: 2.4, h: 1.4, y: 1.3 }] }); b.wall('brickRed', -W / 2, D / 2, W / 2, D / 2, H, { ...o, openings: [{ kind: 'hole', at: 2.4, w: 4.4, h: 3.2 }] });
    b.wall('brickRed', -W / 2, -D / 2, -W / 2, D / 2, H, { ...o }); b.wall('brickRed', W / 2, D / 2, W / 2, -D / 2, H, { ...o });
    b.box(glow(ctx, 0xbfe0ff, 2, 1), 0, 0.4, -D / 2 - 1.2, W, 4, 0.05);
    b.solidBox(2.4, 0, D / 2 + 0.3, 5, 4, 0.4); b.box(glow(ctx, 0xcfe4f4, 2, 1.1), 2.4, -1, D / 2 + 1.6, 10, 7, 0.05);
    ceiling(b, ctx, W, D, H);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.box('brickRed', 2.4 + Math.cos(a) * 2.2, 1.6 + Math.sin(a) * 1.6, D / 2, b.rnd(0.25, 0.5), b.rnd(0.18, 0.34), 0.36, { rz: a + b.rnd(-0.4, 0.4), tint: 0xb89080 }); }
    for (let i = 0; i < 26; i++) b.box('brickRed', 2.4 + b.rnd(-3, 3), F, D / 2 - b.rnd(0.5, 2.6), 0.38, 0.16, 0.18, { yaw: b.rnd(0, 3), tint: 0xa87868 });
    for (const x of [-5.6, -1.8]) { b.box('planks', x, F, -3, 2.8, 0.9, 1, { tint: 0x3a3e42, solid: true }); b.prop('jar', x - 0.6, F + 0.9, -3, { tint: 0x70ff60, scale: 1.3, solid: false }); b.prop('bottle', x + 0.4, F + 0.9, -2.9, { tint: 0xb070ff, solid: false }); b.prop('stool', x, F, -1.8, { solid: false }); }
    // what is left of the third bench has a bite in it
    b.box('planks', 4.6, F, -3, 1.1, 0.9, 1, { tint: 0x3a3e42, solid: true }); for (let i = 0; i < 5; i++) b.cyl('plain', 3.95, 0.25 + i * 0.16, -3.4 + i * 0.2, 0.16, 0.12, { tint: 0x26292c, rx: 0.4 * i });
    b.sign({ x: 0, y: 3, z: -D / 2 + 0.2, w: 4.6, h: 0.9, text: 'LAB RULE 1: NOBODY EATS THE EXPERIMENTS', bg: '#e8e4d8', fg: '#8c2f22' });
    clock(b, -7.8, 2.9, 0, PI / 2);
    for (const x of [-4, 4]) b.light(x, 3.2, 0, { color: 0xeaf4ff, intensity: 24, dist: 13, always: true });
  });
}
