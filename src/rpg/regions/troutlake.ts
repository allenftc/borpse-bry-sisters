import type { Ctx } from '../core/types';
import { Builder, buildShrine, glow } from './kit/build';
import { PI, TAU } from './b/common';

const RED = { tint: 0xa8402f }, DARK = { tint: 0x4a342a };
/** Deck height over the lake (water at 7.5, shore at 9). */
const DECK = 9.06;

/** Trout Lake: the Upstream Dojo, the pier to Sensei Trout and the boardwalk out to the shrine isle. */
export function buildTroutLake(ctx: Ctx): void {
  const b = new Builder(ctx, 'troutlake');
  buildShrine(b, ctx, 'shrine_troutlake');
  dojo(b, ctx);
  yard(b, ctx);
  piers(b, ctx);
  isle(b, ctx);
  b.finish();
}

function torii(b: Builder, w = 3.2, h = 3.4) {
  for (const s of [-1, 1]) {
    b.cyl('paint', s * w / 2, -1.6, 0, 0.17, h + 1.6, { r2: 0.14, seg: 14, ...RED });
    b.cyl('stone', s * w / 2, -0.1, 0, 0.26, 0.32, { tint: 0x8a867c });
    b.solidCyl(s * w / 2, 0, 0, 0.18, h);
  }
  b.box('paint', 0, h - 0.65, 0, w + 0.5, 0.18, 0.16, RED);
  b.box('paint', 0, h - 0.05, 0, w + 1, 0.2, 0.24, RED);
  b.sheet('paint', 12, 1, (u, v) => { const x = (u - 0.5) * (w + 1.5); return [x, h + 0.15 + v * 0.16 + Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.22, 0.17 - v * 0.34]; }, { tint: 0x2c2a2c, back: true });
  b.box('wood', 0, h - 0.47, 0, 0.5, 0.42, 0.12, DARK);
}

/* ───────── the hall ───────── */
function dojo(b: Builder, ctx: Ctx) {
  ctx.world.clear(-253, 328, 13);
  b.at(-253, 328, 0.62, () => {
    const W = 13, D = 9, F = 0.55;
    // raised timber floor with a veranda
    b.box('woodfloor', 0, -0.4, 0.6, W + 3, F + 0.4, D + 3.8, { solid: true, tint: 0xc49a66 });
    b.stairs('planks', 0, 0, D / 2 + 3.4, 4, F, 0.9, { tint: 0x9a7650 });
    b.room({ y: F, w: W, d: D, h: 3.2, mat: 'wood', tint: 0x8a6446, inner: 'plaster', posts: 'wood', postTint: 0x3a2a20,
      front: [{ kind: 'open', w: 3.4, h: 2.6 }, { kind: 'shoji', at: -4, w: 2.4, h: 2.3 }, { kind: 'shoji', at: 4, w: 2.4, h: 2.3 }],
      left: [{ kind: 'shoji', w: 3, h: 2.2, y: 0.2 }], right: [{ kind: 'shoji', w: 3, h: 2.2, y: 0.2 }], back: [{ kind: 'window', w: 2, h: 1, y: 1.6 }] });
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 - 1.2 + i * ((W + 2.4) / 5);
      if (Math.abs(x) < 2) continue;
      b.box('wood', x, F, D / 2 + 2.2, 0.22, 3.1, 0.22, DARK); b.solidBox(x, F, D / 2 + 2.2, 0.24, 3, 0.24);
    }
    for (const s of [-1, 1]) { b.box('wood', s * 2.2, F, D / 2 + 2.2, 0.26, 3.1, 0.26, DARK); b.solidBox(s * 2.2, F, D / 2 + 2.2, 0.28, 3, 0.28); }
    b.box('wood', 0, F + 3.05, D / 2 + 2.2, W + 2.8, 0.24, 0.24, DARK);
    // two-tiered curved tile roof
    b.hipRoof({ y: F + 3.2, w: W + 2.6, d: D + 3.4, z: 0.5, h: 1.7, over: 0.9, mat: 'roofTile', tint: 0x55666a, curve: 1.8, lift: 0.7, ridge: 7 });
    b.box('wood', 0, F + 4.5, 0, 7.4, 1.5, 3.4, { tint: 0x8a6446 });
    b.hipRoof({ y: F + 5.9, w: 7.8, d: 3.8, h: 1.9, over: 0.9, mat: 'roofTile', tint: 0x55666a, curve: 1.6, lift: 0.6, ridge: 4 });
    for (const s of [-1, 1]) b.torus('gold', s * 2.2, F + 8.1, 0, 0.35, 0.07, { rx: PI / 2, yaw: PI / 2, arc: PI * 1.3 });
    b.sign({ x: 0, y: F + 3.55, z: D / 2 + 3.1, w: 4.6, h: 0.9, text: 'UPSTREAM DOJO', sub: 'swim against it. all of it.', bg: '#2a2018', fg: '#e8c878', lit: true, board: 'wood' });
    // inside: mats, weapon rack, scroll wall
    b.box('hay', 0, F, -0.2, W - 2.4, 0.035, D - 2.2, { tint: 0xd8d0a0 });
    for (const x of [-2.6, 0, 2.6]) b.box('fabric', x, F + 0.036, -0.2, 0.08, 0.005, D - 2.2, { tint: 0x2a3a30 });
    b.sign({ x: 0, y: F + 2.3, z: -D / 2 + 0.2, w: 2.2, h: 1.1, text: 'BE THE CURRENT', sub: '(trout proverb. do not ask him to explain)', bg: '#efe6d0', fg: '#1c1814' });
    b.box('wood', -5.2, F + 1.2, -3.9, 2, 0.1, 0.2, DARK);
    for (let i = 0; i < 6; i++) b.beam('wood', [-6 + i * 0.32, F, -3.7], [-6 + i * 0.32, F + 2, -4.1], 0.05, 0.05, { tint: 0xc49a66 });
    b.prop('stove', 5.1, F, -3.5); b.prop('teapot', 5.1, F + 0.9, -3.5);
    for (const [x, z] of [[-3, -2], [0, -2.6], [3, -2]]) b.prop('cushion', x, F + 0.04, z, { tint: 0x8c2f22 });
    b.prop('bucket', 5.6, F, 2.8); b.prop('rug', 0, F + 0.04, 3.2, { tint: 0x8c2f22 });
    for (const x of [-3.5, 3.5]) { b.prop('lantern', x, F + 2.3, 0, { scale: 1.5, solid: false }); b.light(x, F + 2.6, 0, { color: 0xffc070, intensity: 16, dist: 10, always: true }); }
    for (const s of [-1, 1]) { b.prop('stoneLantern', s * 3.2, b.gy(s * 3.2, D / 2 + 4.4), D / 2 + 4.4); b.light(s * 3.2, 1.2, D / 2 + 4.4, { color: 0xffb45a, intensity: 10, dist: 8 }); }
  });
}

/* ───────── sand garden, training posts, gong ───────── */
function yard(b: Builder, ctx: Ctx) {
  ctx.world.clear(-238, 345, 22);
  // raked garden
  b.at(-256, 345, 0, () => {
    b.patch(0, 0, 9, 8, { mat: 'sandpath', lift: 0.035, rect: true });
    for (const [x, z, w, d] of [[0, -4.1, 9.4, 0.25], [0, 4.1, 9.4, 0.25], [-4.6, 0, 0.25, 8.2], [4.6, 0, 0.25, 8.2]]) b.box('wood', x, -0.2, z, w, 0.34, d, { tint: 0x5c4330 });
    for (let r = 1.1; r < 2.6; r += 0.35) b.torus('sand', -1.5, 0.05, -0.6, r, 0.03, { tint: 0xc8b48c, seg: 36 });
    for (let z = -3.4; z < 3.8; z += 0.4) b.beam('sand', [1.4, 0.05, z], [4.3, 0.05, z], 0.05, 0.05, { tint: 0xc8b48c });
    b.prop('boulder', -1.5, -0.2, -0.6, { scale: 0.55, solid: false }); b.prop('rock', -2.3, 0, 0.1); b.prop('rock', 2.6, 0, 2.2, { scale: 1.6 });
  });
  // striking posts and hanging logs
  b.at(-224, 347, -0.7, () => {
    for (const [x, z, h] of [[0, 0, 1.7], [1.8, 1.1, 1.4], [-1.6, 1.5, 1.9], [0.3, 2.9, 1.2], [3, -0.6, 1.6]] as const) {
      const y = b.gy(x, z);
      b.cyl('wood', x, y - 0.4, z, 0.17, h + 0.4, { tint: 0x8a6a4a });
      for (let i = 0; i < 5; i++) b.torus('rope', x, y + h - 0.5 + i * 0.07, z, 0.18, 0.03, { tint: 0xb89c6e });
      b.solidCyl(x, y, z, 0.2, h);
    }
    for (const x of [-4.5, -1.5]) { b.box('wood', x, -0.3, -3.5, 0.24, 3.5, 0.24, DARK); b.solidBox(x, 0, -3.5, 0.26, 3, 0.26); }
    b.box('wood', -3, 3.15, -3.5, 3.6, 0.2, 0.24, DARK);
    b.rope([-3.6, 3.15, -3.5], [-3.6, 1.6, -3.5], 0); b.rope([-2.4, 3.15, -3.5], [-2.4, 1.6, -3.5], 0);
    b.cyl('bark', -3, 0.5, -3.5, 0.22, 1.6, { rz: PI / 2 });
    b.sign({ x: 3.6, y: 1.3, z: 2.6, yaw: -0.4, w: 1.8, h: 0.6, text: 'PUNCH THE POSTS', sub: 'not each other. not Sensei', posts: true });
  });
  // the gong
  b.at(-240, 327, 0, () => {
    torii(b, 2.4, 2.9);
    b.cyl('copper', 0, 1.25, 0, 0.85, 0.09, { rx: PI / 2, seg: 32 });
    b.torus('copper', 0, 1.3, 0.05, 0.85, 0.06, { rx: PI / 2, seg: 32, tint: 0x8a5a30 });
    b.ball('gold', 0, 1.3, 0.09, 0.22, { sz: 0.4 });
    for (const s of [-1, 1]) b.rope([s * 0.5, 2.75, 0], [s * 0.45, 2.0, 0], 0);
    b.solidBox(0, 0, 0, 1.8, 2.2, 0.3);
    b.beam('wood', [1.9, 0, 0.5], [1.6, 1.3, 0.2], 0.06, 0.06); b.ball('fabric', 1.58, 1.36, 0.18, 0.14, { tint: 0x8c2f22 });
  });
  // stone lanterns and banners along the approach
  b.at(0, 0, 0, () => {
    for (const [x, z] of [[-226, 328], [-236, 333], [-232, 352], [-245, 353], [-214, 318], [-222, 324]]) {
      b.prop('stoneLantern', x, b.gy(x, z), z);
      b.light(x, b.gy(x, z) + 1.1, z, { color: 0xffb45a, intensity: 9, dist: 8 });
    }
    for (const [x, z, t] of [[-220, 328, 0x2f5a6a], [-232, 340, 0x8c2f22]] as const) {
      const y = b.gy(x, z);
      b.cyl('wood', x, y - 0.3, z, 0.06, 4.6, DARK); b.solidCyl(x, y, z, 0.08, 4);
      b.beam('wood', [x, y + 4.2, z], [x + 0.8, y + 4.2, z], 0.05, 0.05, DARK);
      b.sheet('cloth', 3, 10, (u, v) => [x + 0.08 + u * 0.65, y + 4.15 - (1 - v) * 2.6, z], { tint: t, back: true, swayAt: (_u, v) => (1 - v) * 0.5 });
    }
    b.prop('bench', -244, b.gy(-244, 354), 354, { yaw: PI });
    b.prop('barrel', -262, b.gy(-262, 336), 336); b.prop('woodpile', -263, b.gy(-263, 330), 330, { yaw: 1.2 });
  }, 0);
}

/* ───────── pier and boardwalk ───────── */
function deck(b: Builder, a: [number, number], c: [number, number], w: number, o: { lamps?: number; rail?: -1 | 1 | 0 } = {}) {
  const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  b.at(a[0], a[1], yaw, () => {
    for (let z = 0; z < L; z += 0.36) b.box('planks', 0, -0.09, z + 0.18, w + b.rnd(-0.08, 0.08), 0.09, 0.34, { tint: 0x9c7a55, vary: 0.18, grain: 'x' });
    b.solidBox(0, -0.35, L / 2, w, 0.35, L + 0.5);
    for (const s of [-1, 1]) {
      b.beam('wood', [s * (w / 2 - 0.12), -0.2, 0], [s * (w / 2 - 0.12), -0.2, L], 0.16, 0.2, DARK);
      for (let z = 1; z <= L; z += 3.4) b.cyl('bark', s * (w / 2 + 0.02), -6, z, 0.13, 6.25, { tint: 0x7a6250, seg: 9 });
    }
    if (o.rail) {
      for (let z = 1; z <= L; z += 3.4) b.box('wood', o.rail * (w / 2 + 0.02), 0, z, 0.12, 1, 0.12, DARK);
      for (const h of [0.6, 0.95]) b.rope([o.rail * (w / 2 + 0.02), h, 1], [o.rail * (w / 2 + 0.02), h, L - 0.4], 0.04, 0.025);
    }
    for (let z = o.lamps ?? 0; o.lamps && z < L; z += o.lamps * 2) {
      b.box('wood', -w / 2 - 0.05, 0, z, 0.12, 1.5, 0.12, DARK);
      b.box('window', -w / 2 - 0.05, 1.5, z, 0.22, 0.28, 0.22, { tint: 0xffd890 });
      b.box('wood', -w / 2 - 0.05, 1.78, z, 0.34, 0.07, 0.34, DARK);
      b.light(-w / 2 - 0.05, 1.7, z, { color: 0xffb45a, intensity: 8, dist: 8 });
    }
  }, DECK);
}

function piers(b: Builder, ctx: Ctx) {
  ctx.world.clear(-258, 358, 9);
  deck(b, [-250.5, 354.2], [-265.4, 361.9], 2.6, { lamps: 5 });
  deck(b, [-260.5, 360.4], [-271, 376], 1.9, { lamps: 6, rail: 1 });
  deck(b, [-270.6, 375.6], [-300, 386], 1.9, { lamps: 6 });
  deck(b, [-299.6, 386], [-338, 393], 1.9, { lamps: 6 });
  b.at(-251, 354.4, -1.1, () => torii(b, 3, 3.3), DECK);
  b.at(0, 0, 0, () => {
    // the sensei's landing stage
    b.prop('bucket', -260.6, DECK, 357.2); b.prop('basket', -259.4, DECK, 356.6);
    // koi lanterns, lily pads and reeds round the shore
    const lily = b.seed.bind(b); lily(77);
    for (let i = 0; i < 70; i++) {
      const a = b.rnd(0, TAU), r = b.rnd(40, 66), x = -335 + Math.cos(a) * r, z = 385 + Math.sin(a) * r;
      const wy = ctx.world.waterAt(x, z);
      if (wy === null || Math.hypot(x + 268, z - 362) < 6 || Math.abs(z - (386 + (-300 - x) * -0.18)) < 4) continue;
      if (wy - ctx.world.heightAt(x, z) < 1.6) b.prop('reeds', x, ctx.world.heightAt(x, z), z, { scale: b.rnd(1, 1.5), solid: false });
      else b.prop('lily', x, wy - 0.01, z, { yaw: a, scale: b.rnd(0.9, 1.8), solid: false });
    }
    const paper = glow(ctx, 0xffb060, 5, 0.4, 0xfff0d8);
    b.noShadow(() => { for (const [x, z] of [[-280, 366], [-296, 398], [-312, 372], [-318, 402], [-274, 390], [-330, 378], [-355, 408], [-352, 372]]) { b.box('planks', x, 7.47, z, 0.45, 0.06, 0.45); b.box(paper, x, 7.53, z, 0.26, 0.3, 0.26); } });
    // a rowing boat tied to the pier
    b.local(-256.5, 7.35, 364.5, 2.1, () => {
      b.sheet('planks', 14, 7, (u, v) => { const t = u * 2 - 1, a = v * PI, w = 0.75 * (1 - Math.pow(Math.abs(t), 2.4)) + 0.03; return [Math.cos(a) * w, 0.45 - Math.sin(a) * w * 0.65, t * 1.8]; }, { tint: 0x5a8a84, back: true });
      for (const z of [-0.5, 0.6]) b.box('planks', 0, 0.28, z, 1.25, 0.06, 0.25);
    });
  }, 0);
}

function isle(b: Builder, ctx: Ctx) {
  ctx.world.clear(-343, 395, 10);
  b.at(-338.6, 393.2, -1.37, () => torii(b, 2.6, 3));
  b.at(-346.5, 397, 2.3, () => {
    // a little shrine house to the first fish that went the other way
    b.box('stone', 0, -0.4, 0, 2.6, 0.9, 2.2, { solid: true, tint: 0x9a958c });
    b.box('wood', 0, 0.5, -0.25, 1.5, 1.4, 1.1, { solid: true, ...DARK });
    for (const s of [-1, 1]) b.box('paint', s * 0.9, 0.5, 0.6, 0.14, 1.6, 0.14, RED);
    b.hipRoof({ y: 2, w: 2.2, d: 1.9, h: 1, over: 0.45, mat: 'roofTile', tint: 0x55666a, curve: 1.8, lift: 0.4, ridge: 0.8 });
    // the golden trout
    const y = 1.2;
    b.ball('gold', 0, y, 0.5, 0.2, { sx: 2, sz: 0.7 });
    b.poly('gold', [[-0.35, y, 0.5], [-0.65, y + 0.22, 0.5], [-0.65, y - 0.22, 0.5]], { back: true });
    b.box('stone', 0, 0.5, 0.55, 0.7, 0.45, 0.4);
    for (const s of [-1, 1]) { b.prop('candle', s * 0.75, 0.5, 0.75); b.prop('bottle', s * 0.5, 0.5, 0.9, { tint: 0x6f8f8a }); }
    b.light(0, 1.6, 1.2, { color: 0xffd070, intensity: 10, dist: 9 });
  });
  b.at(0, 0, 0, () => {
    for (const [x, z] of [[-341, 398.5], [-341.5, 389.5], [-348, 391]]) { b.prop('stoneLantern', x, b.gy(x, z), z); b.light(x, b.gy(x, z) + 1.1, z, { color: 0x9fe0ff, intensity: 8, dist: 8 }); }
    for (let i = 0; i < 26; i++) { const a = b.rnd(0, TAU), r = b.rnd(4.5, 7.5), x = -343 + Math.cos(a) * r, z = 395 + Math.sin(a) * r; if (x > -340 && Math.abs(z - 393) < 3) continue; b.prop(b.pick(['rock', 'fern', 'flowers', 'tuft']), x, b.gy(x, z), z, { yaw: a, solid: false }); }
  }, 0);
}
