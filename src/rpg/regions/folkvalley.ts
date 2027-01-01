import type { Ctx } from '../core/types';
import { Builder, buildShrine, glow, type V3 } from './kit/build';
import { Fires, PI, TAU } from './b/common';

/** The road from the farm and the raked path beyond Herb's camp (also the escort route). */
const PATH: [number, number][] = [[-330, -50], [-360, -60], [-390, -70], [-412, -65], [-432, -61], [-456, -68], [-480, -75], [-505, -72], [-530, -70], [-543, -76]];
const WOOD = { tint: 0x8a6a4a }, DARK = { tint: 0x5c4330 };

/** Folk Valley: the river bridge, the rebel hogs, the Path and what lives at the end of it, and the Deepwood. */
export function buildFolkValley(ctx: Ctx): void {
  const b = new Builder(ctx, 'folkvalley');
  const fires = new Fires(b);
  bridge(b);
  buildShrine(b, ctx, 'shrine_folkvalley');
  camp(b, ctx, fires);
  burrows(b, ctx);
  path(b);
  guppysEnd(b, ctx);
  oldCamp(b, ctx, fires);
  stump(b, ctx);
  deepwood(b, ctx, fires);
  stones(b, ctx);
  b.finish();
  fires.finish(ctx, 'folkvalley');
}

function campfire(b: Builder, fires: Fires, x: number, z: number, s = 1, color = 0xff8a30) {
  const y = b.gy(x, z);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.ball('rock', x + Math.sin(a) * 0.62 * s, y + 0.07, z + Math.cos(a) * 0.62 * s, 0.17 * s, { sy: 0.7, lump: 0.3, seg: 8, tint: 0x8f8a82 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.beam('bark', [x + Math.sin(a) * 0.48 * s, y + 0.04, z + Math.cos(a) * 0.48 * s], [x - Math.sin(a) * 0.06, y + 0.42 * s, z - Math.cos(a) * 0.06], 0.1 * s, 0.1 * s, DARK); }
  fires.add(x, y + 0.05, z, 0.75 * s);
  fires.add(x + 0.12 * s, y + 0.05, z - 0.08, 0.45 * s);
  b.light(x, y + 1, z, { color, intensity: 22, dist: 13, flicker: 0.8 });
  b.smoke(x, y + 1.1, z, { size: 0.5 * s, height: 4, alpha: 0.25, n: 8 });
  b.solidCyl(x, y, z, 0.6 * s, 0.45, true);
}

/** A hanging lantern on a post that leans over the path. */
function lantern(b: Builder, x: number, z: number, yaw: number, lit = true) {
  const y = b.gy(x, z);
  b.prop('lanternPost', x, y, z, { yaw });
  if (lit) b.light(x + Math.sin(yaw) * 0.5, y + 1.8, z + Math.cos(yaw) * 0.5, { color: 0xffb45a, intensity: 12, dist: 10, flicker: 0.35 });
}

function tent(b: Builder, x: number, z: number, yaw: number, tint: number, o: { torn?: boolean } = {}) {
  b.local(x, b.gy(x, z), z, yaw, () => {
    const w = 1.3, h = 1.6, d = 1.5;
    b.poly('cloth', [[-w, 0, d], [0, h, d], [0, h, -d], [-w, 0, -d]], { tint, back: true, sways: [0, 0.15, 0.15, 0] });
    if (!o.torn) b.poly('cloth', [[0, h, d], [w, 0, d], [w, 0, -d], [0, h, -d]], { tint, back: true, sways: [0.15, 0, 0, 0.15] });
    else b.poly('cloth', [[0, h, -0.2], [0.7, 0.7, -0.4], [w, 0, -d], [0, h, -d]], { tint, back: true, sways: [0.2, 0.8, 0, 0] });
    b.poly('cloth', [[-w, 0, -d], [0, h, -d], [w, 0, -d]], { tint: tint, back: true });
    b.beam('wood', [0, h + 0.03, -d - 0.25], [0, h + 0.03, d + 0.25], 0.08, 0.08, WOOD);
    for (const s of [-1, 1]) for (const e of [-d, d]) b.beam('wood', [s * 0.12, h + 0.18, e], [-s * 0.5, -0.05, e], 0.06, 0.06, WOOD);
    b.patch(0, 0, 2, 2.6, { mat: 'hay', lift: 0.03 });
    b.solidBox(0, 0, -0.3, w * 1.7, 1.1, d * 1.5);
  });
}

function logSeat(b: Builder, x: number, z: number, yaw: number, len = 1.8) {
  const y = b.gy(x, z);
  b.cyl('bark', x, y + 0.2 - len / 2, z, 0.23, len, { rz: PI / 2, yaw, seg: 12 });
  for (const s of [-1, 1]) b.cyl('wood', x + Math.cos(yaw) * s * len / 2, y + 0.2 - 0.01, z - Math.sin(yaw) * s * len / 2, 0.2, 0.02, { rz: PI / 2, yaw, tint: 0xd8b482, seg: 12 });
  b.solidBox(x, y, z, len, 0.43, 0.45, yaw);
}

/* ───────── the bridge ───────── */
function bridge(b: Builder) {
  // absolute heights: banks sit at 14.4, the river at 11
  const Y = 14.5, L = 12.6;
  b.at(-210, -43.4, -0.122, () => {
    for (let x = -L; x < L; x += 0.42) b.box('planks', x + 0.21, Y - 0.12, 0, 0.4, 0.12, 5.8 + b.rnd(-0.1, 0.1), { tint: 0x9c7a55, vary: 0.18, grain: 'z' });
    b.solidBox(0, Y - 0.5, 0, L * 2 + 0.2, 0.5, 5.8);
    for (const s of [-1, 1]) {
      b.beam('wood', [-L, Y - 0.35, s * 2.5], [L, Y - 0.35, s * 2.5], 0.3, 0.46, DARK);
      for (let x = -L; x <= L + 0.01; x += L / 5) {
        b.box('wood', x, Y - 0.4, s * 2.82, 0.22, 1.65, 0.22, { ...WOOD, bevel: 0.03 });
        b.box('wood', x, Y + 1.25, s * 2.82, 0.3, 0.08, 0.3, DARK);
      }
      for (const h of [0.55, 1.08]) b.beam('wood', [-L, Y + h, s * 2.82], [L, Y + h, s * 2.82], 0.13, 0.13, WOOD);
      for (let x = -L; x < L - 0.1; x += L / 5) b.beam('wood', [x, Y + 0.1, s * 2.82], [x + L / 5, Y + 1.0, s * 2.82], 0.07, 0.09, WOOD);
      b.solidBox(0, Y, s * 2.84, L * 2, 1.15, 0.2);
    }
    for (const x of [-4.4, 4.4]) {
      for (const s of [-1, 1]) {
        b.cyl('bark', x, 8.6, s * 2.3, 0.34, Y - 0.5 - 8.6, { tint: 0x8a715a, seg: 12 });
        b.solidCyl(x, 8.6, s * 2.3, 0.34, 5);
        for (const q of [-1, 1]) b.beam('wood', [x, 11.6, s * 2.3], [x + q * 3, Y - 0.5, s * 2.3], 0.2, 0.24, DARK);
      }
      b.beam('wood', [x, Y - 0.7, -2.6], [x, Y - 0.7, 2.6], 0.32, 0.34, DARK);
      b.beam('wood', [x, 11.5, -2.3], [x, 13.6, 2.3], 0.12, 0.16, DARK);
    }
    // stone abutments
    for (const s of [-1, 1]) for (let i = 0; i < 46; i++) {
      const z = b.rnd(-3.1, 3.1), y = b.rnd(9, Y - 0.7);
      b.ball('mossrock', s * (L - 1.9 + (y - 9) * 0.2 + b.rnd(-0.3, 0.3)), y, z, b.rnd(0.45, 0.8), { sy: 0.65, lump: 0.25, seg: 9 });
    }
    for (const s of [-1, 1]) for (const q of [-1, 1]) {
      b.box('wood', s * (L + 0.1), Y - 0.3, q * 3.05, 0.2, 2.7, 0.2, DARK);
      b.prop('lantern', s * (L + 0.1), Y + 2.4, q * 3.05, { scale: 1.3, solid: false });
      b.light(s * (L + 0.1), Y + 2.6, q * 3.05, { color: 0xffb45a, intensity: 10, dist: 10 });
    }
    b.sign({ x: L + 0.6, y: Y + 1.5, z: 3.5, yaw: PI / 2, w: 2.2, h: 0.75, text: 'SLOPWOOD FOREST', sub: 'Folk Valley · 1 span · hogs welcome', posts: true });
    b.sign({ x: -L - 0.6, y: Y + 1.5, z: -3.6, yaw: -PI / 2, w: 2.2, h: 0.75, text: 'BORPSE BRY FARM', sub: 'this way home', posts: true });
  }, 0);
}

/* ───────── Herb's lantern camp ───────── */
function camp(b: Builder, ctx: Ctx, fires: Fires) {
  ctx.world.clear(-334, -46, 17);
  b.at(-330, -50, 0, () => {
    campfire(b, fires, -8, 5, 1.15);
    logSeat(b, -10.8, 5.2, PI / 2);
    logSeat(b, -7.4, 2.4, 0.25);
    logSeat(b, -6.2, 7.3, -0.75);
    const pot = b.gy(-8, 5);
    for (const a of [0, 2.1, 4.2]) b.beam('wood', [-8 + Math.sin(a) * 0.9, pot, 5 + Math.cos(a) * 0.9], [-8, pot + 1.55, 5], 0.06, 0.06, DARK);
    b.lathe('metal', -8, pot + 0.72, 5, [[0, 0], [0.22, 0.02], [0.3, 0.18], [0.26, 0.34], [0.29, 0.38]], { tint: 0x2e2c2a });
    b.rope([-8, pot + 1.5, 5], [-8, pot + 1.08, 5], 0, 0.01);
    tent(b, -4, -10, 0.25, 0x8d5f3c);
    tent(b, -11, -6.5, 0.9, 0x5f7248);
    tent(b, 4, 12.5, PI - 0.35, 0x9a8052);
    // Herb's stall of folklore and truffles
    b.local(3.5, b.gy(3.5, -6.5), -6.5, -0.35, () => {
      b.prop('table', 0, 0, 0); b.prop('basket', -0.4, 0.76, 0, { solid: false }); b.prop('scrolls', 0.35, 0.76, 0.05); b.prop('lantern', 0.6, 0.76, -0.2);
      for (let i = 0; i < 7; i++) b.ball('bark', -0.4 + b.rnd(-0.1, 0.1), 1.03 + b.rnd(0, 0.05), b.rnd(-0.1, 0.1), 0.07, { lump: 0.4, seg: 7, tint: 0x8a6a50 });
      for (const s of [-1, 1]) b.box('wood', s * 1.05, -0.2, -0.45, 0.1, 2.55, 0.1, WOOD);
      b.awning(0, 2.35, -0.5, 2.4, 1.3, 0.45, { a: 0x8c3b2c, b: 0xcdb687 });
      b.sign({ x: 0, y: 2.65, z: -0.4, w: 1.9, h: 0.45, text: 'TRUFFLES & TALES', sub: 'no path questions after dark' });
    });
    b.local(-13, b.gy(-13, 11), 11, 2.2, () => { b.prop('woodpile', 0, 0, 0); b.prop('axe', 1.2, 0, 0.2, { rx: -0.3 }); });
    for (const [n, x, z, y] of [['barrel', -2.6, -8.4, 0], ['crate', 1.6, -9.5, 0.4], ['sack', 2.2, -8.6, 1], ['sackOpen', 5.4, -5.4, 2], ['milkcan', -13.2, -3, 0], ['barrelOpen', 7, 12, 0], ['trough', -15, 3, 1.4]] as const) b.drop(n, x, z, { yaw: y });
    // lanterns strung between poles over the camp
    const poles: [number, number][] = [[-13.5, -2], [-7, -8.5], [2.5, -9.8], [9, -3], [-2, 13], [-12.5, 10]];
    const tops = poles.map(([x, z]): V3 => { const y = b.gy(x, z); b.cyl('wood', x, y - 0.3, z, 0.08, 3.5, DARK); b.solidCyl(x, y, z, 0.1, 3); return [x, y + 3.1, z]; });
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [4, 5], [5, 0]]) b.stringLights(tops[i], tops[j], 0.45, 0.9);
    b.light(-6, b.gy(-6, -6) + 2.8, -6, { color: 0xffc46b, intensity: 14, dist: 12 });
    b.sign({ x: 13, y: b.gy(13, 5) + 1.6, z: 5, yaw: PI / 2, w: 2, h: 0.8, text: "HERB'S CAMP", sub: 'lanterns lent · songs quartered', posts: true });
    b.patch(-3, 1, 15, 13, { mat: 'path', lift: 0.025 });
    b.near(45, () => { for (let i = 0; i < 40; i++) { const a = b.rnd(0, TAU), r = b.rnd(9, 16), x = Math.sin(a) * r, z = Math.cos(a) * r; if (x < 5 || Math.abs(z) > 5) b.drop(b.pick(['fern', 'tuft', 'flowers', 'mushroom']), x, z, { yaw: a, scale: b.rnd(0.8, 1.3), solid: false }); } });
  });
}

/* ───────── the hog burrows ───────── */
function burrows(b: Builder, ctx: Ctx) {
  ctx.world.clear(-350, -20, 15);
  const doors = [0xa8402f, 0x3f6f88, 0x5f7a3a, 0xc9a03f];
  b.at(-350, -20, 0, () => {
    ([[-8, -3, 0.9, 1.1], [-1, -8, 0.15, 1.25], [8, -6, -0.6, 1], [-9, 7, 2.2, 0.9]] as const).forEach(([x, z, yaw, s], i) => {
      b.local(x, b.gy(x, z), z, yaw, () => {
        // turfed mound with a round door in a timber face
        b.ball('grass', 0, -0.2, -1.2, 2.5 * s, { sy: 0.82, lump: 0.08, seg: 22, tint: 0xaec07a });
        b.solidCyl(0, 0, -1.2, 2.2 * s, 2);
        const f = -1.2 + 2.35 * s;
        b.cyl('planks', 0, 0.75 * s - 0.04, f, 0.8 * s, 0.1, { rx: PI / 2, tint: doors[i], seg: 24 });
        b.torus('wood', 0, 0.75 * s + 0.01, f + 0.06, 0.84 * s, 0.1, { rx: PI / 2, tint: 0x6b4a30, seg: 24 });
        b.ball('gold', 0.35 * s, 0.75 * s, f + 0.1, 0.05);
        b.ball('window', -0.22 * s, 1.0 * s, f + 0.03, 0.16 * s, { sy: 1, tint: 0xffd890 });
        b.torus('wood', -0.22 * s, 1.0 * s, f + 0.14, 0.17 * s, 0.035, { rx: PI / 2, tint: 0x6b4a30 });
        for (const q of [-1, 1]) b.box('wood', q * 1.02 * s, -0.2, f - 0.05, 0.18, 1.5 * s, 0.25, DARK);
        b.cyl('brickRed', 0.7 * s, 1.2 * s, -1.5, 0.2, 1.1 * s, { r2: 0.16 });
        b.smoke(0.7 * s, 2.35 * s, -1.5, { size: 0.35, height: 3, alpha: 0.2, n: 6 });
        b.light(0, 1.2, f + 0.7, { color: 0xffb45a, intensity: 8, dist: 8 });
        b.patch(0, f + 1.2, 1.8, 2.4, { mat: 'path', lift: 0.03 });
        b.prop('lantern', 1.25 * s, b.gy(1.25 * s, f + 0.3), f + 0.3, { solid: false });
        b.near(50, () => { for (let k = 0; k < 7; k++) { const a = b.rnd(1, 5.3); b.ball('ceramic', Math.sin(a) * 1.7 * s, 1.55 * s + b.rnd(-0.2, 0.25), -1.2 + Math.cos(a) * 1.5 * s, 0.07, { tint: b.pick([0xf4d35e, 0xf08a8a, 0xffffff]), seg: 6 }); } });
      });
    });
    b.fence([[3, 5], [9, 5], [10, 10], [3, 10], [3, 7]], { style: 'rail', h: 0.8 });
    for (let i = 0; i < 14; i++) b.drop(i % 3 ? 'cabbage' : 'pumpkin', 4 + (i % 5) * 1.1, 6 + Math.floor(i / 5) * 1.3, { scale: b.rnd(0.6, 0.9), solid: false });
    b.drop('wheelbarrow', -3, 3, { yaw: 2 });
    b.sign({ x: 2, y: b.gy(2, 12) + 1.3, z: 12, w: 1.8, h: 0.6, text: 'SIX SMALL HOMES', sub: '(four built, two planned)', posts: true });
  });
}

/* ───────── the Path ───────── */
function path(b: Builder) {
  const signs: [string, string][] = [
    ['NO TRESPASSING', '- PATH GUPPY'],
    ['NO TRESPASSING. I MEAN IT', '- PATH GUPPY'],
    ['I RAKED THIS', '- PATH GUPPY (raked it)'],
    ['WHO IS WALKING. WHO', '- PATH GUPPY'],
    ['YOU CAN HEAR ME CAN’T YOU', '- not a sign. PATH GUPPY'],
    ['FINE. WALK ON IT. SEE IF I CARE', '(I care) - PATH GUPPY'],
    ['I HAVE MADE SOUP FOR NOBODY', 'TURN BACK - PATH GUPPY'],
  ];
  let n = 0, k = 0;
  b.at(0, 0, 0, () => {
    for (let i = 0; i < PATH.length - 1; i++) {
      const [ax, az] = PATH[i], [cx, cz] = PATH[i + 1], L = Math.hypot(cx - ax, cz - az), dx = (cx - ax) / L, dz = (cz - az) / L;
      for (let s = i ? 2 : 14; s < L; s += 11) {
        const side = n++ % 2 ? 1 : -1, x = ax + dx * s - dz * 3.1 * side, z = az + dz * s + dx * 3.1 * side;
        lantern(b, x, z, Math.atan2(ax + dx * s - x, az + dz * s - z), i < 7 || n % 2 === 0);
      }
      if (i >= 1 && i < 8) {
        const [t, sub] = signs[k++], x = ax + dx * 4 - dz * 3.6, z = az + dz * 4 + dx * 3.6;
        b.sign({ x, y: b.gy(x, z) + 1.35, z, yaw: Math.atan2(-dx, -dz) + 0.35, rz: b.rnd(-0.05, 0.05) * k, w: 1.7, h: 0.62, text: t, sub, posts: true, bg: k > 4 ? '#7a2a1e' : undefined, fg: k > 4 ? '#f4e8d0' : undefined });
      }
      // neatly raked stones along both verges
      b.near(40, () => { for (let s = 0; s < L; s += 0.9) for (const q of [-1, 1]) { const x = ax + dx * s - dz * 2.45 * q, z = az + dz * s + dx * 2.45 * q; if (i) b.ball('rock', x, b.gy(x, z) + 0.04, z, b.rnd(0.09, 0.15), { sy: 0.65, seg: 7, lump: 0.2, tint: 0xd8d4c8 }); } });
    }
  }, 0);
}

/* ───────── Guppy's End ───────── */
function guppysEnd(b: Builder, ctx: Ctx) {
  ctx.world.clear(-562, -80, 25);
  b.at(-582, -84, PI / 2, () => {
    // a sad plank hut on short stilts, facing the arena
    const y = Math.max(b.gy(-2, 0), b.gy(2, 0), b.gy(0, 2)) + 0.1;
    b.box('planks', 0, y - 0.9, 0, 4.6, 0.9, 3.8, { tint: 0x6f5a45, solid: true });
    b.room({ y, w: 4, d: 3.2, h: 2.2, mat: 'planks', tint: 0x8d8272, front: [{ kind: 'open', at: -0.8, w: 1.1, h: 1.9 }, { kind: 'window', at: 1.1, w: 0.8, h: 0.7, y: 0.9 }], left: [{ kind: 'window', w: 0.6, h: 0.6, y: 1 }] });
    b.gableRoof({ y: y + 2.2, w: 4, d: 3.2, h: 1.2, over: 0.45, mat: 'corrugated', tint: 0x8a6a55 });
    b.stairs('planks', 0, y - 0.9, 2.7, 2.4, 0.9, 0.9, { tint: 0x7a6650 });
    b.prop('stool', 1.2, y, -0.6); b.prop('pot', -1.2, y, -0.9); b.prop('bed', 0.9, y, -0.9, { yaw: PI / 2, scale: 0.8, tint: 0x6f8a8a });
    b.prop('painting', -0.4, y + 1.4, -1.45);
    b.sign({ x: 0, y: y + 2.4, z: 1.75, w: 2.4, h: 0.5, text: 'GUPPY’S END', sub: 'nobody comes here and that is FINE', lit: true });
    b.light(-0.4, y + 1.7, 0.4, { color: 0xffb45a, intensity: 10, dist: 8, always: false });
    // drying line with waders
    const g = (x: number, z: number) => b.gy(x, z);
    for (const x of [3.6, 7]) b.cyl('wood', x, g(x, 1) - 0.3, 1, 0.07, 2.5, DARK);
    b.rope([3.6, g(3.6, 1) + 2.1, 1], [7, g(7, 1) + 2.1, 1], 0.15);
    for (const s of [-1, 1]) b.sheet('cloth', 3, 5, (u, v) => [4.8 + s * 0.17 + (u - 0.5) * 0.26, g(5, 1) + 0.75 + v * 0.75, 1 + Math.sin(u * PI) * 0.07], { tint: 0x5c6b4a, back: true, swayAt: (_u, v) => (1 - v) * 0.4 });
    b.sheet('cloth', 4, 3, (u, v) => [4.8 + (u - 0.5) * 0.65, g(5, 1) + 1.45 + v * 0.52, 1.03], { tint: 0x5c6b4a, back: true });
    b.sheet('cloth', 3, 3, (u, v) => [6.2 + (u - 0.5) * 0.6, g(6, 1) + 1.4 + v * 0.55, 1], { tint: 0xa85a48, back: true, swayAt: (_u, v) => (1 - v) * 0.7 });
    // rods in a rack, nets, fish crates, and a table set for two
    b.box('wood', -4.2, g(-4.2, 1) + 0.9, 1, 1.8, 0.08, 0.1, WOOD);
    for (const x of [-5, -3.4]) b.box('wood', x, g(x, 1) - 0.2, 1, 0.1, 1.2, 0.1, WOOD);
    for (let i = 0; i < 5; i++) { const x = -4.9 + i * 0.34; b.tube('wood', [[x, g(x, 1.3), 1.35], [x, g(x, 1) + 1.1, 1.06], [x + b.rnd(-0.1, 0.1), g(x, 1) + 2.8, 0.6]], 0.018, { tint: 0x9a7650 }); b.rope([x, g(x, 1) + 2.75, 0.62], [x + 0.1, g(x, 1) + 0.9, 1], 0.05, 0.004); }
    b.drop('net', -3, -2.6); b.drop('crateOpen', -3.6, 2.8, { yaw: 0.4 }); b.drop('crate', -4.5, 3.4); b.drop('bucket', -2.7, 3); b.drop('bucket', 3, 2.6); b.drop('barrel', 3.2, -1.4); b.drop('coilRope', 2.8, 1.9);
    b.drop('table', 5.8, 5); b.drop('chair', 5.1, 5, { yaw: PI / 2 }); b.drop('chair', 6.6, 5, { yaw: -PI / 2 });
    for (const x of [5.5, 6.1]) { b.prop('plate', x, g(5.8, 5) + 0.77, 5, {}); b.prop('mug', x, g(5.8, 5) + 0.77, 5.25, { tint: 0x4c8fb8 }); }
    b.drop('rake', -6, -1, { rz: 0.15 });
    b.drop('woodpile', -5.5, -3.2, { yaw: 0.3 });
  });
  // a picket fence of old rod blanks and warnings around the back of the clearing
  b.at(-560, -80, 0, () => {
    const ring: [number, number][] = [];
    for (let a = 2.1; a <= 5.3; a += 0.4) ring.push([Math.sin(a + PI / 1) * -19.5 * -1, Math.cos(a) * 19.5]);
    for (const [deg, text] of [[40, 'SECOND THOUGHTS?'], [-40, 'LEAVE'], [140, 'OR STAY FOR SOUP'], [-140, 'LEAVE (politely)']] as const) {
      const a = (deg * PI) / 180, x = Math.sin(a) * 19.5, z = Math.cos(a) * 19.5;
      b.sign({ x, y: b.gy(x, z) + 1.25, z, yaw: a + PI, w: 1.6, h: 0.45, text, posts: true });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.2, x = Math.sin(a) * 18.4, z = Math.cos(a) * 18.4;
      if (Math.abs(x) > 14 && x > 0) continue;
      lantern(b, x, z, a + PI, i % 3 === 0);
    }
    b.patch(0, 0, 30, 30, { mat: 'sandpath', lift: 0.02 });
    // rake furrows
    b.near(45, () => { for (let r = 3; r < 14; r += 1.6) { const pts: V3[] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; pts.push([x, b.gy(x, z) + 0.035, z]); } b.tube('sand', pts, 0.035, { tint: 0xb8a582 }); } });
  });
}

/* ───────── old camp ruins ───────── */
function oldCamp(b: Builder, ctx: Ctx, fires: Fires) {
  ctx.world.clear(-477, 23, 15);
  b.at(-480, 20, 0, () => {
    tent(b, -6, -5, 0.6, 0x7c7262, { torn: true });
    tent(b, 5, -7, -0.5, 0x6d6a55, { torn: true });
    campfire(b, fires, -2.5, -3.5, 0.6, 0xff7020);
    for (const [x, z, h] of [[-9, 2, 2.4], [-9, 6, 1.5], [-5.5, 7.5, 2.9], [-5, 2.5, 0.9]] as const) { b.box('wood', x, b.gy(x, z) - 0.3, z, 0.26, h, 0.26, { tint: 0x4a3c30, rz: b.rnd(-0.12, 0.12) }); b.solidBox(x, b.gy(x, z), z, 0.3, h - 0.3, 0.3); }
    b.beam('wood', [-9, b.gy(-9, 2) + 2, 2], [-5.5, b.gy(-5.5, 7.5) + 0.2, 7.5], 0.22, 0.22, { tint: 0x4a3c30 });
    b.beam('wood', [-8.5, b.gy(-8.5, 4) + 0.15, 4], [-4, b.gy(-4, 4.5) + 0.15, 4.5], 0.2, 0.2, { tint: 0x3a3028 });
    // an upturned boat Marin believes is a wreck on his reef
    b.local(3, b.gy(3, 3.5), 3.5, 0.9, () => {
      b.sheet('planks', 14, 7, (u, v) => { const t = u * 2 - 1, a = v * PI, w = 1.05 * (1 - Math.pow(Math.abs(t), 2.5)) + 0.04; return [-Math.cos(a) * w, Math.sin(a) * w * 0.8, t * 2.6]; }, { tint: 0x7c9a96, back: true });
      b.beam('wood', [0, 0.86, -2.4], [0, 0.86, 2.4], 0.1, 0.1, DARK);
      b.solidBox(0, 0, 0, 1.8, 0.8, 4.4);
    });
    for (const [x, z, t] of [[8, 5, 0xc8402f], [11, 8, 0xf2ead8], [6.5, 11.5, 0xc8402f]] as const) { const y = b.gy(x, z); b.ball('ceramic', x, y + 0.3, z, 0.34, { tint: t }); b.torus('plain', x, y + 0.34, z, 0.34, 0.025, { tint: 0x2c2c2c }); }
    b.drop('trunk', -7.5, -2, { yaw: 1 }); b.drop('pot', -3.6, -1.8, { rz: 1.4 }); b.drop('sack', 1.5, -6, { rz: 1.5 }); b.drop('wheel', 7, -2, { rx: -PI / 2 }); b.drop('book', -4, -4.5);
    for (let i = 0; i < 14; i++) b.drop(b.pick(['fern', 'rock', 'mushroom', 'fern']), b.rnd(-12, 12), b.rnd(-11, -8), { yaw: b.rnd(0, 6), solid: false });
    b.sign({ x: -2, y: b.gy(-2, 9) + 1.2, z: 9, rz: -0.11, w: 1.7, h: 0.6, text: 'THE OLD CAMP', sub: 'abandoned in a hurry. twice', posts: true });
    b.patch(-1, 0, 16, 13, { mat: 'path', lift: 0.025 });
  });
}

/* ───────── the hollow stump ───────── */
function stump(b: Builder, ctx: Ctx) {
  ctx.world.clear(-401, 62, 11);
  b.at(-400, 60, 0, () => {
    const R = 3.5, GAP = 0.36, y = b.gy(0, 0) - 0.1;
    const H = (a: number) => 4.2 + Math.sin(a * 5) * 0.7 + Math.sin(a * 11 + 1) * 0.35;
    const bulge = (a: number, v: number) => (1 - v) ** 4 * (1 + Math.sin(a * 7) * 0.5) + Math.sin(a * 23) * 0.07;
    // outer bark (door faces +Z), pale inner wood, and a lintel of wood over the way in
    const wall = (v0: number, v1: number, a0: number, a1: number) => {
      b.sheet('bark', 40, 6, (u, v) => { const a = a0 + (a1 - a0) * u, k = v0 + (v1 - v0) * v, r = R + 0.35 + bulge(a, k); return [Math.sin(a) * r, y + k * H(a), Math.cos(a) * r]; });
      b.sheet('wood', 40, 4, (u, v) => { const a = a1 - (a1 - a0) * u, k = v0 + (v1 - v0) * v; return [Math.sin(a) * R, y + k * H(a), Math.cos(a) * R]; }, { tint: 0x9a7650 });
      b.sheet('wood', 40, 1, (u, v) => { const a = a0 + (a1 - a0) * u, r = R + v * (0.35 + bulge(a, v1)); return [Math.sin(a) * r, y + v1 * H(a), Math.cos(a) * r]; }, { tint: 0xc49a66, back: true });
    };
    wall(0, 1, GAP, TAU - GAP);
    wall(0.64, 1, -GAP, GAP);
    for (const s of [-1, 1]) {
      const a = s * GAP;
      b.beam('bark', [Math.sin(a) * (R + 0.2), y - 0.2, Math.cos(a) * (R + 0.2)], [Math.sin(a) * (R + 0.2), y + 3, Math.cos(a) * (R + 0.2)], 0.4, 0.4);
    }
    for (let i = 0; i < 20; i++) { const a = GAP + ((i + 0.5) / 20) * (TAU - GAP * 2); b.solidBox(Math.sin(a) * (R + 0.2), y, Math.cos(a) * (R + 0.2), 0.5, 3.8, 1.1, a + PI / 2); }
    for (let i = 0; i < 7; i++) { const a = GAP + 0.4 + i * 0.85; b.tube('bark', [[Math.sin(a) * R, y + 1, Math.cos(a) * R], [Math.sin(a) * (R + 1.1), y + 0.3, Math.cos(a) * (R + 1.1)], [Math.sin(a + 0.15) * (R + 2.6), b.gy(Math.sin(a) * 6, Math.cos(a) * 6) - 0.2, Math.cos(a + 0.15) * (R + 2.6)]], (t) => 0.42 * (1 - t * 0.75), { smooth: 10 }); }
    b.patch(0, 0, 6.4, 6.4, { mat: 'hay', lift: 0.04 });
    // the stash inside
    const f = y + 0.12;
    b.prop('rug', 0, f, -0.3); b.prop('crate', -2.2, f, -1.4, { yaw: 0.5 }); b.prop('lantern', -2.2, f + 0.7, -1.4); b.prop('barrel', 2.3, f, -1.3); b.prop('sackOpen', 1.5, f, -2.3); b.prop('shelf', 0, f, -2.95);
    b.prop('jar', -0.3, f + 0.96, -2.95, { tint: 0xc46a2c }); b.prop('jar', 0.2, f + 0.96, -2.95, { tint: 0x6f8f4a }); b.prop('books', 0, f + 0.53, -2.95);
    b.sign({ x: 0, y: y + 2.4, z: -3.42, w: 1.9, h: 0.55, text: 'EMULSIFIED HQ', sub: 'members: me', board: 'wood' });
    b.light(-1.2, y + 1.9, -0.6, { color: 0xffb45a, intensity: 10, dist: 7, always: true });
    for (let i = 0; i < 10; i++) { const a = GAP + 0.2 + i * 0.57; b.prop(i % 2 ? 'mushroomGlow' : 'fern', Math.sin(a) * (R + 0.9), b.gy(Math.sin(a) * 4.4, Math.cos(a) * 4.4), Math.cos(a) * (R + 0.9), { scale: b.rnd(0.9, 1.6), solid: false }); }
  });
}

/* ───────── the Deepwood ───────── */
function giantShroom(b: Builder, x: number, z: number, s: number, glowing: boolean) {
  const y = b.gy(x, z), lx = b.rnd(-0.3, 0.3) * s, lz = b.rnd(-0.3, 0.3) * s;
  b.tube('ceramic', [[x, y - 0.2, z], [x + lx * 0.3, y + 1.2 * s, z + lz * 0.3], [x + lx, y + 2.4 * s, z + lz]], (t) => (0.34 - t * 0.14) * s, { smooth: 8, tint: 0xe6dcc4 });
  const cap = glowing ? glow(b.ctx, 0x38ffd0, 1.5, 0.15, 0x3a9a8a) : 'ceramic';
  b.lathe(cap, x + lx, y + 2.2 * s, z + lz, [[0.15 * s, 0.25 * s], [1.35 * s, 0], [1.4 * s, 0.14 * s], [1.05 * s, 0.6 * s], [0.5 * s, 0.9 * s], [0, 1 * s]], { tint: glowing ? 0xffffff : 0xa8402f, seg: 22 });
  b.lathe('ceramic', x + lx, y + 2.2 * s, z + lz, [[0.14 * s, 0.22 * s], [1.34 * s, -0.005]], { tint: 0xd8c9a8, seg: 22 });
  if (!glowing) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (0.3 + (i % 3) * 0.33) * s; b.ball('ceramic', x + lx + Math.sin(a) * r, y + 2.2 * s + (1.02 - (r / s) * (r / s) * 0.46) * s, z + lz + Math.cos(a) * r, 0.11 * s, { sy: 0.4, tint: 0xf2ead8, seg: 7 }); }
  b.solidCyl(x, y, z, 0.32 * s, 2.2 * s);
}

function deepwood(b: Builder, ctx: Ctx, fires: Fires) {
  ctx.world.clear(-422, -193, 17);
  ctx.world.clear(-441, -209, 8);
  b.at(-420, -190, 0, () => {
    // fairy ring, open towards the path (+Z)
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU;
      if (Math.cos(a) > 0.93) continue;
      const x = Math.sin(a) * 9.5 + b.rnd(-0.3, 0.3), z = Math.cos(a) * 9.5 + b.rnd(-0.3, 0.3);
      b.drop(i % 4 === 0 ? 'mushroomGlow' : 'mushroomRed', x, z, { scale: b.rnd(0.9, 1.9), yaw: a, solid: false });
    }
    for (const [x, z, s, g] of [[-13, 2, 1.3, 0], [13.5, -3, 1.6, 1], [6, -14, 1.1, 0], [-4, -15.5, 1.7, 1], [15, 6, 0.9, 0], [-14, -8, 1, 1], [9, 13, 0.75, 1]] as const) {
      giantShroom(b, x, z, s, !!g);
      if (g) b.light(x, b.gy(x, z) + 2 * s, z, { color: 0x38ffd0, intensity: 12, dist: 11 });
    }
    b.near(60, () => { for (let i = 0; i < 70; i++) { const a = b.rnd(0, TAU), r = b.rnd(10.5, 18); b.drop(b.pick(['fern', 'fern', 'mushroomGlow', 'tuft', 'mushroom']), Math.sin(a) * r, Math.cos(a) * r, { yaw: a, scale: b.rnd(0.8, 1.5), solid: false }); } });
    b.patch(0, 0, 11, 11, { mat: 'mud', lift: 0.025 });
  });
  // glow mushrooms marking the way up from the path
  b.at(0, 0, 0, () => {
    for (let i = 0; i < 28; i++) {
      const t = i / 28, x = t < 0.46 ? -390 - (t / 0.46) * 15 : -405 - ((t - 0.46) / 0.54) * 14, z = t < 0.46 ? -74 - (t / 0.46) * 56 : -130 - ((t - 0.46) / 0.54) * 52;
      const q = i % 2 ? 3 : -3;
      b.drop('mushroomGlow', x + q + b.rnd(-0.5, 0.5), z + b.rnd(-1, 1), { scale: b.rnd(0.8, 1.6), yaw: i, solid: false });
      if (i % 6 === 2) b.light(x + q, b.gy(x + q, z) + 0.8, z, { color: 0x38ffd0, intensity: 8, dist: 9 });
    }
  }, 0);
  // the crooked cottage
  b.at(-441, -209, 0.75, () => {
    const y = Math.max(b.gy(-2, -2), b.gy(2, 2), b.gy(0, 0)) + 0.12;
    b.box('stone', 0, y - 1.4, 0, 5.4, 1.4, 4.8, { solid: true, tint: 0x9a958c });
    b.room({ y, w: 5, d: 4.4, h: 2.5, mat: 'plasterClay', tint: 0xb9a888, inner: 'plasterClay', posts: 'wood', postTint: 0x4a3626,
      front: [{ kind: 'door', at: -0.6, w: 1.1, h: 2.05, ajar: 1.5, tint: 0x5c3a4a }, { kind: 'window', at: 1.4, w: 0.9, h: 0.9, y: 0.9, shutters: 0x4a3a5a }],
      left: [{ kind: 'window', w: 0.8, h: 0.8, y: 1 }], right: [{ kind: 'window', w: 0.8, h: 0.8, y: 1 }] });
    // a tall, bent roof
    b.gableRoof({ y: y + 2.5, w: 5, d: 4.4, h: 3, over: 0.65, mat: 'shingle', tint: 0x5a4a62 });
    b.tube('brickRed', [[1.6, y + 3, -0.8], [1.8, y + 4.6, -0.8], [1.4, y + 5.4, -0.7], [1.7, y + 6.1, -0.7]], 0.28, { smooth: 10 });
    b.smoke(1.7, y + 6.3, -0.7, { size: 0.6, height: 6, tint: 0xb090d0, alpha: 0.35, n: 10 });
    b.stairs('stone', -0.6, y - 0.6, 3.1, 1.6, 0.6, 0.8, {});
    b.prop('bed', 1.3, y, -1.3, { tint: 0x6a4a7a }); b.prop('table', -1.6, y, -1.2); b.prop('jar', -1.9, y + 0.76, -1.2, { tint: 0x6f8f4a }); b.prop('jar', -1.6, y + 0.76, -1.0, { tint: 0x9c2f7a }); b.prop('book', -1.3, y + 0.76, -1.3); b.prop('candle', -1.2, y + 0.76, -1.05); b.prop('shelf', -2.2, y, 0.6, { yaw: PI / 2 }); b.prop('broom', 2.3, y, 1.7, { rz: -0.15 }); b.prop('hayLoose', 1.4, y, 0.8, { scale: 0.8, solid: false });
    b.light(0, y + 1.9, 0, { color: 0xc080ff, intensity: 10, dist: 7, always: true });
    b.sign({ x: 1.4, y: y + 2.2, z: 2.35, w: 1.5, h: 0.42, text: 'EVIL WITCH', sub: '(also a chicken)', board: 'wood' });
    // nest box, perch and drying herbs
    b.box('planks', 3.5, b.gy(3.5, 0), 0, 1, 0.6, 1.2, { tint: 0x7a6248, solid: true });
    b.ball('hay', 3.5, b.gy(3.5, 0) + 0.62, 0, 0.5, { sy: 0.3, lump: 0.15 });
    for (const x of [-0.16, 0.14]) b.ball('ceramic', 3.5 + x, b.gy(3.5, 0) + 0.8, x, 0.11, { sy: 1.3, tint: 0xf2ead8 });
    for (let i = 0; i < 8; i++) { const x = -2 + i * 0.55; b.ball('crop', x, y + 2.25, 2.33, 0.11, { sy: 1.8, lump: 0.4, seg: 7, tint: b.pick([0x7a8a4a, 0x8a6a8a, 0xa89a50]) }); }
  });
  // cauldron beside her
  b.at(-423.5, -204.5, 0, () => {
    campfire(b, fires, 0, 0, 0.75, 0x80ff60);
    const y = b.gy(0, 0);
    b.lathe('metal', 0, y + 0.35, 0, [[0, 0], [0.35, 0.03], [0.55, 0.28], [0.52, 0.55], [0.44, 0.68], [0.5, 0.74]], { tint: 0x26242a, seg: 22 });
    b.cyl(glow(ctx, 0x70ff40, 2.5, 0.8, 0x224418), 0, y + 1.0, 0, 0.45, 0.03, { seg: 22 });
    b.smoke(0, y + 1.15, 0, { size: 0.3, height: 2.5, tint: 0x90ff70, alpha: 0.35, n: 8 });
  });
}

/* ───────── standing stones ───────── */
function stones(b: Builder, ctx: Ctx) {
  ctx.world.clear(-478, -212, 11);
  const rune = glow(ctx, 0xffc040, 3, 0.25, 0x705828);
  b.at(-478, -212, 0, () => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, x = Math.sin(a) * 7, z = Math.cos(a) * 7, y = b.gy(x, z), h = b.rnd(2.2, 3.6);
      if (i === 5) { b.box('mossrock', x, y - 0.1, z, 1.1, 0.55, h, { yaw: a + 1, solid: true, bevel: 0.15 }); continue; }
      b.box('mossrock', x, y - 0.4, z, 1.05, h, 0.55, { yaw: a, rz: b.rnd(-0.08, 0.08), bevel: 0.18 });
      b.solidBox(x, y, z, 1.05, h - 0.5, 0.55, a);
      b.torus(rune, x - Math.sin(a) * 0.3, y + h * 0.5, z - Math.cos(a) * 0.3, 0.2, 0.02, { rx: PI / 2, yaw: a, arc: TAU * b.rnd(0.6, 0.9) });
    }
    b.box('stone', 0, b.gy(0, 0) - 0.2, 0, 2, 0.75, 1.1, { solid: true, bevel: 0.1, tint: 0x9a958c });
    const y = b.gy(0, 0) + 0.55;
    b.ball('bark', 0, y + 0.16, 0, 0.2, { lump: 0.4, tint: 0x8a6a50 });
    b.prop('candle', -0.65, y, 0); b.prop('candle', 0.65, y, 0.15); b.prop('bottle', 0.4, y, -0.25, { tint: 0x8fb8a8 });
    b.light(0, y + 0.8, 0, { color: 0xffc040, intensity: 10, dist: 10 });
    b.patch(0, 0, 13, 13, { mat: 'mud', lift: 0.02 });
  });
}
