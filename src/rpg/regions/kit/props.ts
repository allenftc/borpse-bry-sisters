import type { Builder } from './build';
import { glow } from './mats';

/**
 * Shared props. Names:
 *  storage  barrel, barrelOpen, crate, crateOpen, sack, sackOpen, basket, appleBasket, bucket, milkcan, jar, bottle, book, books, scrolls, trunk, pot, potTall, urn
 *  farm     hay, hayRound, hayLoose, pumpkin, cabbage, cornstalk, lettuce, carrotRow, wheat, trough, wheelbarrow, handcart, woodpile, log, stump, scarecrowPost, dummy, target
 *  tools    shovel, pitchfork, rake, hoe, axe, broom, hammer, anvil, sawhorse, ladder, wheel, tyre, gear, coilRope, net
 *  rooms    bench, table, tableRound, stool, chair, bed, shelf, rug, stove, candle, lantern, cushion, plate, mug, pan, painting, teapot
 *  outside  lanternPost, lampPost, stoneLantern, rock, rockFlat, boulder, mushroom, mushroomGlow, mushroomRed, fern, reeds, flowers, tuft, lily, campfire, tent, bedroll, signArrow, mailbox, grave, buoy, rod, rowboat
 * Front is +Z; they stand on y = 0. Long-handled tools stand upright: lean them with rx/rz.
 */
export function registerProps(b: Builder) {
  const d = b.defineLazy.bind(b);
  const W = { tint: 0xb08a62 }, DK = { tint: 0x6f4d33 }, IR = { tint: 0x4b4a4c };
  const hoop = (y: number, r: number) => b.lathe('rust', 0, y, 0, [[r - 0.005, 0], [r + 0.008, 0.004], [r + 0.008, 0.041], [r - 0.005, 0.045]], { tint: 0x8c7a70, seg: 18 });
  const barrel = (open: boolean) => {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; b.local(0, 0, 0, a, () => b.sheet('wood', 1, 6, (u, v) => { const r = 0.25 + 0.06 * Math.sin(v * Math.PI), h = Math.PI / 16 - 0.008; const q = (u - 0.5) * 2 * h; return [Math.sin(q) * r, v * 0.88, Math.cos(q) * r]; }, { tint: 0x9a6f46, vary: 0.16 })); }
    b.cyl('planks', 0, open ? 0.06 : 0.02, 0, 0.245, open ? 0.02 : 0.82, { tint: 0x8c6743 });
    if (open) { b.sheet('planks', 16, 1, (u, v) => { const a = -u * 6.283; const r = 0.235 + 0.02 * v; return [Math.sin(a) * r, 0.05 + v * 0.83, Math.cos(a) * r]; }, { tint: 0x6b4c30 }); b.lathe('planks', 0, 0.865, 0, [[0.235, 0], [0.235, 0.015], [0.262, 0.015], [0.262, 0]], { tint: 0x9a6f46 }); }
    hoop(0.07, 0.266); hoop(0.25, 0.296); hoop(0.58, 0.296); hoop(0.77, 0.266);
  };
  d('barrel', () => barrel(false), { r: 0.31, h: 0.88 });
  d('barrelOpen', () => barrel(true), { r: 0.31, h: 0.88 });
  const crate = (open: boolean) => {
    const s = 0.7, t = 0.022;
    for (const [x, z, y] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) b.local(x * (s / 2 - 0.02), 0, z * (s / 2 - 0.02), y, () => {
      for (let i = 0; i < 5; i++) b.box('planks', 0, 0.02 + i * 0.132, 0, s - 0.04, 0.122, t, { tint: 0xb79468, vary: 0.15 });
      for (const e of [-1, 1]) b.box('planks', e * (s / 2 - 0.05), 0, 0.02, 0.08, 0.68, t, { tint: 0x9f7c53 });
      b.beam('planks', [-0.27, 0.07, 0.022], [0.27, 0.61, 0.022], 0.02, 0.07, { tint: 0x9f7c53 });
    });
    if (!open) for (let i = 0; i < 5; i++) b.box('planks', -0.27 + i * 0.135, 0.665, 0, 0.125, t, s, { tint: 0xb79468, vary: 0.15 });
    b.box('planks', 0, 0.02, 0, s - 0.06, 0.02, s - 0.06, W);
  };
  d('crate', () => crate(false), { w: 0.72, h: 0.69, d: 0.72 });
  d('crateOpen', () => crate(true), { w: 0.72, h: 0.69, d: 0.72 });
  const sack = (open: boolean) => {
    b.sheet('fabric', 16, 9, (u, v) => {
      const a = u * 6.283, r = (v < 0.06 ? 0.2 : 0.27 + 0.02 * Math.sin(a * 3 + 1) - 0.14 * Math.pow(v, 3.2)) * (1 + 0.05 * Math.sin(a * 5 + v * 7)) * (v > 0.93 && !open ? 0.45 : 1);
      return [Math.sin(a) * r, Math.max(0.01, v * 0.62) + 0.015 * Math.sin(a * 4), Math.cos(a) * r * 0.85];
    }, { tint: 0xb89c6e, back: open });
    if (!open) { b.torus('rope', 0, 0.55, 0, 0.085, 0.014); b.ball('fabric', 0, 0.64, 0, 0.1, { tint: 0xb89c6e, sy: 0.6, lump: 0.3 }); }
  };
  d('sack', () => sack(false), { r: 0.26, h: 0.6 });
  d('sackOpen', () => { sack(true); b.ball('hay', 0, 0.47, 0, 0.17, { sy: 0.45, tint: 0xe8c983, lump: 0.1 }); }, { r: 0.26, h: 0.6 });
  const basket = () => {
    for (let i = 0; i < 7; i++) b.torus('rope', 0, 0.03 + i * 0.038, 0, 0.17 + i * 0.011, 0.021, { tint: i % 2 ? 0xa37a45 : 0x8d6536, seg: 18 });
    b.cyl('rope', 0, 0.01, 0, 0.17, 0.02, { tint: 0x8d6536 });
    b.torus('rope', 0, 0.26, 0, 0.23, 0.012, { rx: -Math.PI / 2, arc: Math.PI, yaw: 0, tint: 0x8d6536 });
  };
  d('basket', basket, { r: 0.24, h: 0.28 });
  d('appleBasket', () => { basket(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i); b.ball('ceramic', Math.sin(a) * r, 0.27 + 0.06 * (1 - r / 0.18), Math.cos(a) * r, 0.045, { tint: b.pick([0xb3261e, 0xc43a25, 0x9fb13c]), seg: 8 }); } }, { r: 0.24, h: 0.3 });
  d('bucket', () => {
    b.sheet('metal', 18, 3, (u, v) => { const a = u * 6.283, r = 0.115 + v * 0.045; return [Math.sin(a) * r, v * 0.28, Math.cos(a) * r]; }, { tint: 0xa8adb0, back: true });
    b.cyl('metal', 0, 0.01, 0, 0.115, 0.01, { tint: 0x80868a }); b.torus('metal', 0, 0.28, 0, 0.16, 0.007, { tint: 0x80868a });
    b.torus('metal', 0, 0.28, 0, 0.158, 0.005, { rx: -Math.PI / 2, arc: Math.PI, tint: 0x555a5c });
  }, { r: 0.16, h: 0.28 }, { soft: true });
  d('milkcan', () => { b.lathe('metal', 0, 0, 0, [[0, 0], [0.17, 0], [0.18, 0.02], [0.18, 0.42], [0.1, 0.54], [0.1, 0.62], [0.13, 0.64], [0.13, 0.68], [0.05, 0.7], [0, 0.7]], { tint: 0xb9bec0 }); for (const s of [-1, 1]) b.torus('metal', s * 0.17, 0.44, 0, 0.05, 0.009, { rx: Math.PI / 2, tint: 0x8c9294 }); }, { r: 0.18, h: 0.7 });
  d('jar', () => { b.lathe('ceramic', 0, 0, 0, [[0, 0], [0.055, 0], [0.06, 0.01], [0.06, 0.12], [0.045, 0.14], [0.045, 0.15]], { tint: 0xffffff, seg: 12 }); b.cyl('fabric', 0, 0.145, 0, 0.055, 0.025, { tint: 0xa8352c, seg: 12 }); });
  d('bottle', () => { b.lathe('ceramic', 0, 0, 0, [[0, 0], [0.035, 0], [0.038, 0.01], [0.038, 0.15], [0.013, 0.2], [0.013, 0.26], [0.017, 0.262], [0.017, 0.275], [0, 0.275]], { tint: 0xffffff, seg: 10 }); });
  d('book', () => { b.box('paint', 0, 0, 0, 0.15, 0.035, 0.21, { tint: 0xffffff, bevel: 0.004 }); b.box('plain', 0.006, 0.005, 0, 0.146, 0.025, 0.2, { tint: 0xe8dfc8, bevel: 0 }); });
  d('books', () => { let x = -0.3; for (let i = 0; x < 0.27; i++) { const w = b.rnd(0.022, 0.05), h = b.rnd(0.17, 0.25); b.box('leather', x + w / 2, 0, 0, w, h, 0.15, { tint: b.pick([0x7c2f28, 0x2f4a5f, 0x4f5a32, 0x8a6a35, 0x3a2c3f, 0xa9a08a]), rz: i % 9 === 7 ? -0.15 : 0, bevel: 0.004 }); x += w + 0.003; } });
  d('scrolls', () => { for (let i = 0; i < 6; i++) b.cyl('plain', -0.1 + (i % 3) * 0.1 + (i > 2 ? 0.05 : 0), i > 2 ? 0.08 : 0, 0, 0.045, 0.3, { rx: Math.PI / 2, tint: 0xe6d8b4, seg: 9 }); });
  d('trunk', () => { b.box('wood', 0, 0, 0, 0.95, 0.42, 0.52, { tint: 0x7b5635, bevel: 0.02 }); b.extrude('wood', [[-0.26, 0], [0.26, 0], [0.22, 0.1], [0.11, 0.16], [-0.11, 0.16], [-0.22, 0.1]], 0.95, 0, 0.43, 0, { tint: 0x87603c, yaw: Math.PI / 2 }); for (const x of [-0.36, 0, 0.36]) b.box('rust', x, 0, 0, 0.05, 0.44, 0.54, { tint: 0x6d6058 }); b.box('copper', 0, 0.36, 0.275, 0.1, 0.13, 0.02, { tint: 0xd9b45a }); }, { w: 0.95, h: 0.58, d: 0.52 });
  d('pot', () => b.lathe('plasterClay', 0, 0, 0, [[0, 0], [0.13, 0], [0.19, 0.25], [0.215, 0.25], [0.215, 0.31], [0.185, 0.31], [0.17, 0.27], [0, 0.26]], { tint: 0xc96f45 }), { r: 0.21, h: 0.3 });
  d('potTall', () => b.lathe('plasterClay', 0, 0, 0, [[0, 0], [0.14, 0], [0.24, 0.2], [0.27, 0.42], [0.2, 0.66], [0.13, 0.76], [0.13, 0.84], [0.17, 0.87], [0.17, 0.9], [0.11, 0.89], [0.1, 0.7]], { tint: 0xc07a4c }), { r: 0.26, h: 0.9 });
  d('urn', () => { b.lathe('ceramic', 0, 0, 0, [[0, 0], [0.16, 0], [0.13, 0.06], [0.26, 0.3], [0.24, 0.5], [0.12, 0.62], [0.17, 0.7], [0.1, 0.69]], { tint: 0x3f6f88 }); b.torus('gold', 0, 0.36, 0, 0.256, 0.012); }, { r: 0.25, h: 0.7 });

  d('hay', () => {
    b.box('hay', 0, 0, 0, 1.05, 0.46, 0.52, { tint: 0xf0d08a, bevel: 0.05, grain: 'x' });
    for (const x of [-0.25, 0.25]) b.box('rope', x, -0.002, 0, 0.014, 0.468, 0.528, { tint: 0x9c5b3a, bevel: 0 });
    for (let i = 0; i < 46; i++) { const s = b.pick([-1, 1]), x = b.rnd(-0.5, 0.5), y = b.rnd(0.05, 0.47); b.beam('hay', [x, y, s * 0.255], [x + b.rnd(-0.12, 0.12), y + b.rnd(-0.07, 0.09), s * (0.27 + b.rnd(0, 0.06))], 0.005, 0.005, { tint: 0xffe3a0, bevel: 0 }); }
  }, { w: 1.05, h: 0.46, d: 0.52 });
  d('hayRound', () => { b.cyl('hay', 0, 0.05, 0, 0.7, 1.2, { rz: Math.PI / 2, tint: 0xeccb84, seg: 24 }); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) b.torus('hay', s * 0.602, 0.65, 0, i * 0.135, 0.02, { rz: Math.PI / 2, tint: 0xc9a662 }); }, { w: 1.2, h: 1.3, d: 1.3 });
  d('hayLoose', () => { b.ball('hay', 0, 0, 0, 0.8, { sy: 0.45, lump: 0.25, tint: 0xf0d08a }); for (let i = 0; i < 90; i++) { const a = b.rnd(0, 6.3), r = b.rnd(0.2, 0.95), y = 0.32 * (1 - r * 0.9) + 0.03; b.beam('hay', [Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * r + b.rnd(-0.16, 0.16), y + b.rnd(0, 0.13), Math.cos(a) * r + b.rnd(-0.16, 0.16)], 0.006, 0.006, { tint: 0xffe3a0, bevel: 0 }); } });
  d('pumpkin', () => {
    b.sheet('ceramic', 30, 9, (u, v) => { const a = u * 6.283, c = v * Math.PI, rib = 0.84 + 0.16 * Math.abs(Math.cos(a * 5)), r = 0.27 * Math.pow(Math.sin(c), 0.8) * rib; return [Math.sin(a) * r, 0.19 - 0.19 * Math.cos(c) * (1 - 0.22 * Math.pow(Math.abs(Math.cos(c)), 6)), Math.cos(a) * r]; }, { tint: 0xd9711c });
    b.tube('bark', [[0, 0.33, 0], [0.01, 0.41, 0.01], [0.06, 0.46, 0.02]], (t) => 0.03 - t * 0.012, { tint: 0x7d8a4a });
    for (let i = 0; i < 4; i++) leaf(0.5 + i * 1.7, 0.32, 0.17, 0x4f7a32);
  }, { r: 0.25, h: 0.36 }, { soft: true });
  const leaf = (a: number, r: number, s: number, tint: number, y = 0.02, up = 0.1) => b.local(Math.sin(a) * r, y, Math.cos(a) * r, a, () => b.sheet('crop', 4, 4, (u, v) => { const w = Math.sin(Math.min(1, v * 1.15) * Math.PI) * s; return [(u - 0.5) * 2 * w, up * Math.sin(v * 2.4) + Math.abs(u - 0.5) * 0.08 * s * 4, v * s * 2 - s * 0.6]; }, { tint, vary: 0.2, tintAt: (u) => (Math.abs(u - 0.5) < 0.1 ? 0xffffff : 0xd4dcc8) }));
  d('cabbage', () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) leaf(i * 1.047 + k * 0.5, 0.1 - k * 0.04, 0.17 - k * 0.03, k ? 0x9cb86a : 0x6f9654, 0.03 + k * 0.05, 0.14 + k * 0.08); b.ball('crop', 0, 0.14, 0, 0.13, { tint: 0xbfd08a, lump: 0.1, sy: 0.9 }); });
  d('lettuce', () => { for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) leaf(i * 1.047 + k * 0.4, 0.06, 0.13 - k * 0.025, k === 2 ? 0xb9d872 : 0x7fb04a, 0.02 + k * 0.03, 0.12 + k * 0.05); });
  d('cornstalk', () => {
    b.tube('crop', [[0, 0, 0], [0.02, 0.9, 0.01], [-0.01, 1.9, 0]], (t) => 0.02 * (1 - t * 0.6), { tint: 0x8ba04c, seg: 5 });
    for (let i = 0; i < 8; i++) { const y0 = 0.25 + i * 0.2; b.local(0, y0, 0, i * 2.6, () => b.sheet('crop', 2, 4, (u, v) => [(u - 0.5) * 0.1 * Math.sin(Math.min(1, v * 1.1 + 0.1) * Math.PI), 0.42 * Math.sin(v * 2.5) - v * v * 0.2 + Math.abs(u - 0.5) * 0.04, v * 0.62], { tint: 0x6d9440, vary: 0.2 })); }
    for (const [a, y] of [[0.6, 0.9], [3.4, 1.12]]) b.local(0, y, 0, a, () => { b.cyl('crop', 0, -0.02, 0.07, 0.034, 0.22, { r2: 0.012, rx: 0.35, tint: 0xa9bd5e, seg: 6, open: true }); b.cyl('ceramic', 0, 0.1, 0.105, 0.026, 0.12, { r2: 0.012, rx: 0.35, tint: 0xe8c33c, seg: 6, open: true }); });
    for (let i = 0; i < 5; i++) b.local(0, 1.85, 0, i * 1.26, () => b.sheet('crop', 1, 1, (u, v) => [(u - 0.5) * 0.015, v * 0.3, v * 0.12], { tint: 0xcbb56a }));
  });
  d('carrotRow', () => { for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.25; b.cyl('ceramic', x, -0.02, 0, 0.025, 0.05, { tint: 0xe07a2a, seg: 7 }); for (let k = 0; k < 7; k++) { const a = k * 0.9; b.sheet('crop', 1, 3, (u, v) => [x + Math.sin(a) * v * 0.12 + (u - 0.5) * 0.03, 0.02 + 0.24 * Math.sin(v * 1.9), Math.cos(a) * v * 0.12], { tint: 0x5f8f3a, vary: 0.25 }); } } });
  d('wheat', () => { for (let i = 0; i < 15; i++) { const x = b.rnd(-0.34, 0.34), z = b.rnd(-0.34, 0.34), l = b.rnd(-0.1, 0.1), h = b.rnd(0.7, 0.95); b.sheet('crop', 1, 2, (u, v) => [x + (u - 0.5) * 0.012 + l * v * v, v * h, z + l * v], { tint: 0xd8b560 }); b.cyl('crop', x + l, h - 0.03, z + l, 0.017, 0.15, { r2: 0.005, tint: 0xe2c06a, seg: 3, rz: -l * 2, open: true }); } });
  d('trough', () => { for (const s of [-1, 1]) { b.box('planks', 0, 0.12, s * 0.24, 1.7, 0.3, 0.04, { rx: s * 0.25, tint: 0x8a7358 }); b.box('planks', s * 0.82, 0.08, 0, 0.05, 0.34, 0.5, DK); b.box('planks', s * 0.6, 0, 0, 0.1, 0.12, 0.6, DK); } b.box('planks', 0, 0.1, 0, 1.64, 0.04, 0.4, DK); }, { w: 1.75, h: 0.44, d: 0.62 });
  const wheel = (r: number, x: number, y: number, z: number) => { b.torus('wood', x, y, z, r, r * 0.09, { rz: Math.PI / 2, tint: 0x7d5a3a, seg: 20 }); b.torus('rust', x, y, z, r * 1.075, r * 0.04, { rz: Math.PI / 2, tint: 0x6a5c54, seg: 20 }); b.cyl('wood', x, y - 0.08, z, r * 0.2, 0.16, { rz: Math.PI / 2, tint: 0x6b4a2f, seg: 10 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.beam('wood', [x, y + Math.cos(a) * r * 0.15, z + Math.sin(a) * r * 0.15], [x, y + Math.cos(a) * r * 0.96, z + Math.sin(a) * r * 0.96], r * 0.1, r * 0.08, { tint: 0x8c6843 }); } };
  d('wheel', () => wheel(0.45, 0, 0.5, 0), { w: 0.16, h: 0.95, d: 0.95 });
  d('wheelbarrow', () => { wheel(0.22, 0, 0.24, 0.72); for (const s of [-1, 1]) { b.beam('wood', [s * 0.1, 0.27, 0.74], [s * 0.3, 0.52, -0.85], 0.045, 0.05, W); b.beam('wood', [s * 0.24, 0.4, -0.2], [s * 0.28, 0, -0.3], 0.045, 0.045, W); b.beam('planks', [s * 0.27, 0.56, 0.42], [s * 0.34, 0.66, -0.4], 0.03, 0.26, { tint: 0x7f9a72, rz: -s * 0.25 }); } b.box('planks', 0, 0.4, 0, 0.5, 0.03, 0.86, { tint: 0x7f9a72, rx: 0.1 }); b.box('planks', 0, 0.42, 0.44, 0.55, 0.3, 0.03, { tint: 0x7f9a72, rx: 0.35 }); b.box('planks', 0, 0.48, -0.42, 0.62, 0.24, 0.03, { tint: 0x7f9a72, rx: -0.2 }); }, { w: 0.7, h: 0.7, d: 1.3 });
  d('handcart', () => { for (const s of [-1, 1]) { wheel(0.55, s * 0.72, 0.6, 0); b.beam('wood', [s * 0.5, 0.78, -1], [s * 0.42, 0.82, 2.1], 0.07, 0.08, W); b.box('planks', s * 0.6, 0.86, 0, 0.035, 0.34, 2, { tint: 0xa07b54 }); } b.beam('wood', [-0.45, 0.82, 2.05], [0.45, 0.82, 2.05], 0.06, 0.06, W); for (let i = 0; i < 9; i++) b.box('planks', 0, 0.82, -0.9 + i * 0.225, 1.2, 0.035, 0.21, { tint: 0xa07b54, vary: 0.14 }); b.box('planks', 0, 0.86, -1, 1.2, 0.34, 0.035, { tint: 0xa07b54 }); b.cyl('rust', 0, 0.55, 0, 0.035, 1.5, { rz: Math.PI / 2, tint: 0x6a5c54 }); b.beam('wood', [0, 0.78, 1.1], [0, 0, 1.25], 0.06, 0.06, W); }, { w: 1.6, h: 1.1, d: 2.1 });
  d('woodpile', () => { for (let j = 0; j < 5; j++) for (let i = 0; i < 9 - (j % 2); i++) { const r = b.rnd(0.085, 0.105), x = -0.86 + i * 0.215 + (j % 2) * 0.107; b.cyl('bark', x, j * 0.185 + 0.1 - 0.275, b.rnd(-0.03, 0.03), r, 0.55, { rx: Math.PI / 2, seg: 9, tint: 0xa58b72, vary: 0.2 }); for (const s of [-1, 1]) b.cyl('wood', x, j * 0.185 + 0.1 - 0.005, s * 0.3, r * 0.86, 0.012, { rx: Math.PI / 2, seg: 9, tint: 0xe2bf8c, vary: 0.2 }); } for (const s of [-1, 1]) b.box('planks', s * 1.03, 0, 0, 0.08, 1.1, 0.5, DK); }, { w: 2.1, h: 1, d: 0.6 });
  d('log', () => { b.cyl('bark', 0, -0.8, 0, 0.24, 2, { rz: Math.PI / 2, tint: 0xa58b72, seg: 14 }); for (const s of [-1, 1]) b.cyl('wood', s * 1.003, 0.19, 0, 0.215, 0.012, { rz: Math.PI / 2, tint: 0xe0bd8a, seg: 14 }); }, { w: 2, h: 0.42, d: 0.46 });
  d('stump', () => { b.lathe('bark', 0, -0.2, 0, [[0.42, 0], [0.33, 0.2], [0.27, 0.4], [0.27, 0.6]], { tint: 0xa58b72, seg: 14 }); b.cyl('wood', 0, 0.385, 0, 0.262, 0.02, { tint: 0xe0bd8a, seg: 14 }); }, { r: 0.28, h: 0.4 });
  d('dummy', () => {
    b.box('planks', 0, 0, 0, 0.9, 0.09, 0.14, DK); b.box('planks', 0, 0, 0, 0.14, 0.09, 0.9, DK); b.cyl('wood', 0, 0.05, 0, 0.055, 1.5, W);
    b.lathe('fabric', 0, 0.62, 0, [[0.05, 0], [0.21, 0.05], [0.25, 0.3], [0.24, 0.5], [0.12, 0.66], [0.05, 0.68]], { tint: 0xc0a272 }); b.ball('fabric', 0, 1.5, 0, 0.17, { tint: 0xc9ad7e, lump: 0.05 }); b.beam('wood', [-0.62, 1.1, 0], [0.62, 1.1, 0], 0.06, 0.06, W);
    for (const s of [-1, 1]) b.cyl('fabric', s * 0.42, 0.93, 0, 0.085, 0.34, { rz: Math.PI / 2, tint: 0xb89a6a }); for (const y of [0.74, 0.95, 1.13]) b.torus('rope', 0, y, 0, y > 1.1 ? 0.21 : 0.25, 0.014); b.cyl('hay', 0, 1.58, 0, 0.27, 0.04, { tint: 0xe2c47e, r2: 0.15 }); b.cyl('hay', 0, 1.62, 0, 0.15, 0.13, { r2: 0.1, tint: 0xe2c47e });
  }, { r: 0.3, h: 1.7 });
  d('target', () => { for (const s of [-1, 1]) b.beam('wood', [s * 0.42, 0, 0.08], [s * 0.2, 1.75, 0], 0.07, 0.07, W); b.beam('wood', [0, 0, -0.75], [0, 1.6, -0.02], 0.07, 0.07, W); b.cyl('hay', 0, 1.12 - 0.08, 0.1, 0.58, 0.16, { rx: Math.PI / 2, tint: 0xe3c483, seg: 26 }); const c = [0xf0ead8, 0x2e2e30, 0x3b7fb0, 0xc2382c, 0xf0c53a]; c.forEach((t, i) => b.cyl('plain', 0, 1.12 - 0.004, 0.184 + i * 0.003, 0.54 - i * 0.11, 0.008, { rx: Math.PI / 2, tint: t, seg: 28, vary: 0.02 })); }, { w: 1.1, h: 1.7, d: 0.5 });
  d('scarecrowPost', () => { b.cyl('wood', 0, -0.3, 0, 0.04, 2.1, W); b.beam('wood', [-0.7, 1.35, 0], [0.7, 1.35, 0], 0.045, 0.045, W); b.sheet('fabric', 12, 4, (u, v) => { const a = u * 6.283; return [Math.sin(a) * (0.3 - v * 0.08), 0.72 + v * 0.72, Math.cos(a) * (0.2 - v * 0.05)]; }, { tint: 0x5f7390, back: true }); for (const s of [-1, 1]) { b.cyl('fabric', s * 0.42, 1.35 - 0.24, 0, 0.1, 0.48, { rz: Math.PI / 2, tint: 0x5f7390 }); for (let i = 0; i < 6; i++) b.beam('hay', [s * 0.66, 1.34, 0], [s * 0.84, 1.34 + b.rnd(-0.1, 0.08), b.rnd(-0.08, 0.08)], 0.008, 0.008, { bevel: 0 }); } b.ball('fabric', 0, 1.68, 0, 0.17, { tint: 0xd2b88a }); b.cyl('hay', 0, 1.78, 0, 0.32, 0.03, { tint: 0xcfae68 }); b.cyl('hay', 0, 1.8, 0, 0.17, 0.18, { r2: 0.1, tint: 0xcfae68 }); for (const s of [-1, 1]) b.ball('plain', s * 0.06, 1.71, 0.155, 0.022, { tint: 0x1d1a18, seg: 6 }); }, { r: 0.15, h: 1.9 });

  const handle = (l: number, y = 0) => b.tube('wood', [[0, y, 0], [0.004, y + l / 2, 0], [0, y + l, 0]], 0.016, { tint: 0xb98f60, seg: 7 });
  d('shovel', () => { handle(1.05, 0.3); b.sheet('metal', 4, 4, (u, v) => [(u - 0.5) * 0.22 * Math.sin(0.5 + v * 1.9), v * 0.3, -0.03 * Math.cos((u - 0.5) * 3)], { back: true, tint: 0x8d9295 }); b.box('wood', 0, 1.33, 0, 0.13, 0.03, 0.03, W); });
  d('pitchfork', () => { handle(1.2, 0.32); b.box('metal', 0, 0.3, 0, 0.22, 0.02, 0.02, IR); for (const x of [-0.1, -0.033, 0.033, 0.1]) b.tube('metal', [[x, 0.31, 0], [x, 0.16, 0.02], [x, 0, 0]], (t) => 0.008 * (1 - t * 0.6), IR); });
  d('rake', () => { handle(1.45, 0.05); b.box('metal', 0, 0.04, 0, 0.42, 0.025, 0.025, IR); for (let i = 0; i < 9; i++) b.box('metal', -0.19 + i * 0.0475, 0, 0.03, 0.01, 0.01, 0.08, IR); });
  d('hoe', () => { handle(1.4, 0.04); b.box('metal', 0, 0.02, 0.06, 0.17, 0.012, 0.12, { ...IR, rx: 0.4 }); });
  d('broom', () => { handle(1.05, 0.35); b.cyl('hay', 0, 0, 0, 0.12, 0.4, { r2: 0.035, tint: 0xd9b766, seg: 9 }); b.torus('rope', 0, 0.3, 0, 0.065, 0.012); });
  d('axe', () => { handle(0.75, 0); b.extrude('metal', [[-0.02, -0.03], [0.1, -0.07], [0.12, 0], [0.1, 0.07], [-0.02, 0.03]], 0.025, 0, 0.68, 0, { tint: 0x9a9fa2, bevel: 0.004 }); });
  d('hammer', () => { handle(0.3, 0); b.box('metal', 0, 0.29, 0, 0.12, 0.04, 0.04, IR); });
  d('anvil', () => { b.cyl('bark', 0, 0, 0, 0.27, 0.48, { tint: 0x9a8068 }); b.box('metal', 0, 0.48, 0, 0.26, 0.07, 0.2, IR); b.box('metal', 0, 0.55, 0, 0.14, 0.09, 0.14, IR); b.box('metal', 0, 0.64, 0, 0.36, 0.11, 0.15, { ...IR, bevel: 0.012 }); b.cyl('metal', -0.28, 0.58, 0, 0.052, 0.22, { r2: 0.006, rz: Math.PI / 2, ...IR }); }, { r: 0.28, h: 0.75 });
  d('sawhorse', () => { b.box('wood', 0, 0.72, 0, 1.1, 0.09, 0.09, W); for (const x of [-0.42, 0.42]) for (const s of [-1, 1]) b.beam('wood', [x, 0.74, 0], [x, 0, s * 0.28], 0.06, 0.05, W); }, { w: 1.1, h: 0.8, d: 0.5 });
  d('ladder', () => { for (const s of [-1, 1]) b.beam('wood', [s * 0.21, 0, 0], [s * 0.19, 3, 0], 0.045, 0.07, W); for (let i = 0; i < 10; i++) b.beam('wood', [-0.2, 0.25 + i * 0.29, 0], [0.2, 0.25 + i * 0.29, 0], 0.035, 0.035, W); });
  d('tyre', () => b.torus('leather', 0, 0.11, 0, 0.27, 0.11, { tint: 0x2c2b2b, seg: 22 }), { r: 0.38, h: 0.22 });
  d('gear', () => { b.cyl('rust', 0, 0, 0, 0.2, 0.05, { tint: 0xa08a78, seg: 20 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.box('rust', Math.sin(a) * 0.22, 0.002, Math.cos(a) * 0.22, 0.05, 0.046, 0.06, { yaw: a, tint: 0xa08a78 }); } });
  d('coilRope', () => { for (let i = 0; i < 4; i++) b.torus('rope', b.rnd(-0.015, 0.015), 0.025 + i * 0.04, b.rnd(-0.015, 0.015), 0.19 - (i % 2) * 0.015, 0.024); });
  d('net', () => { for (let i = 0; i < 9; i++) b.tube('rope', [[-0.8 + i * 0.2, 1.5, 0], [-0.75 + i * 0.19, 0.8, 0.08], [-0.72 + i * 0.18, 0, 0.02]], 0.006, { seg: 4, smooth: 6, tint: 0x8fa39a }); for (let j = 0; j < 8; j++) b.tube('rope', [[-0.8, 1.5 - j * 0.2, 0], [0, 1.44 - j * 0.2, 0.08], [0.8, 1.5 - j * 0.2, 0]], 0.006, { seg: 4, smooth: 6, tint: 0x8fa39a }); });

  d('bench', () => { b.box('planks', 0, 0.42, 0.09, 1.6, 0.05, 0.16, { tint: 0xa88762 }); b.box('planks', 0, 0.42, -0.09, 1.6, 0.05, 0.16, { tint: 0xa88762 }); for (const s of [-1, 1]) { b.box('planks', s * 0.62, 0, 0, 0.06, 0.42, 0.34, DK); } b.box('planks', 0, 0.2, 0, 1.2, 0.07, 0.04, DK); }, { w: 1.6, h: 0.47, d: 0.36 });
  d('table', () => { for (let i = 0; i < 5; i++) b.box('planks', 0, 0.72, -0.34 + i * 0.17, 1.7, 0.045, 0.165, { tint: 0xa88762, vary: 0.12 }); for (const x of [-0.72, 0.72]) for (const z of [-0.33, 0.33]) b.box('wood', x, 0, z, 0.08, 0.72, 0.08, DK); for (const z of [-0.33, 0.33]) b.box('wood', 0, 0.62, z, 1.4, 0.09, 0.03, DK); }, { w: 1.7, h: 0.765, d: 0.86 });
  d('tableRound', () => { b.cyl('wood', 0, 0.7, 0, 0.5, 0.045, { tint: 0xa88762 }); b.cyl('wood', 0, 0.05, 0, 0.055, 0.66, DK); for (let i = 0; i < 3; i++) b.beam('wood', [0, 0.2, 0], [Math.sin(i * 2.09) * 0.36, 0.03, Math.cos(i * 2.09) * 0.36], 0.06, 0.06, DK); }, { r: 0.48, h: 0.745 });
  d('stool', () => { b.cyl('wood', 0, 0.42, 0, 0.18, 0.045, { tint: 0xa88762 }); for (let i = 0; i < 3; i++) b.beam('wood', [Math.sin(i * 2.09) * 0.1, 0.43, Math.cos(i * 2.09) * 0.1], [Math.sin(i * 2.09) * 0.18, 0, Math.cos(i * 2.09) * 0.18], 0.035, 0.035, DK); }, { r: 0.18, h: 0.46 });
  d('chair', () => { b.box('wood', 0, 0.43, 0, 0.42, 0.035, 0.42, { tint: 0xa88762 }); for (const s of [-1, 1]) { b.box('wood', s * 0.18, 0, 0.18, 0.04, 0.43, 0.04, DK); b.box('wood', s * 0.18, 0, -0.19, 0.04, 0.98, 0.04, { ...DK }); } for (const y of [0.62, 0.76, 0.9]) b.box('wood', 0, y, -0.19, 0.34, 0.07, 0.02, { tint: 0xa88762 }); }, { w: 0.42, h: 0.46, d: 0.42 });
  d('bed', () => {
    for (const [z, h] of [[-1.02, 1.05], [1.02, 0.62]]) { for (const s of [-1, 1]) { b.box('wood', s * 0.5, 0, z, 0.08, h, 0.08, { tint: 0x7d5838 }); b.ball('wood', s * 0.5, h + 0.03, z, 0.055, { tint: 0x7d5838 }); } for (let i = 0; i < 2; i++) b.box('planks', 0, h - 0.2 - i * 0.2, z, 0.94, 0.16, 0.035, { tint: 0x94704b }); }
    for (const s of [-1, 1]) b.box('wood', s * 0.5, 0.22, 0, 0.05, 0.16, 2, { tint: 0x7d5838 });
    b.box('fabric', 0, 0.3, 0, 0.94, 0.2, 1.98, { tint: 0xe9e2d2, bevel: 0.06 }); b.ball('fabric', 0, 0.56, -0.74, 0.2, { sx: 1.7, sy: 0.42, sz: 0.95, tint: 0xf5f1e6, lump: 0.06 });
    // quilt: tint the prop to colour it
    b.sheet('fabric', 10, 14, (u, v) => { const s = (u - 0.5) * 2, e = Math.pow(Math.abs(s), 6); return [s * 0.515, 0.55 - e * 0.26 + 0.008 * Math.sin(u * 40) * Math.sin(v * 50), 1.0 - v * 1.45]; }, { back: true, tintAt: (u, v) => ((Math.floor(u * 5.001) + Math.floor(v * 7.001)) % 2 ? 0xe6dcc6 : 0x8f5a4c) });
  }, { w: 1.05, h: 0.55, d: 2.08 });
  d('shelf', () => { for (const s of [-1, 1]) b.box('wood', s * 0.5, 0, 0, 0.035, 1.8, 0.28, { tint: 0x8b6645 }); for (let i = 0; i < 5; i++) b.box('wood', 0, 0.05 + i * 0.43, 0, 0.98, 0.03, 0.28, { tint: 0x9a744f }); b.box('planks', 0, 0.02, -0.135, 1, 1.76, 0.015, { tint: 0x7c5a3b }); }, { w: 1.04, h: 1.8, d: 0.3 });
  d('rug', () => b.sheet('carpet', 24, 16, (u, v) => [(u - 0.5) * 2.4, 0.016 + 0.004 * Math.sin(u * 30 + v * 9), (0.5 - v) * 1.6], { tintAt: (u, v) => { const e = Math.min(u * 24, 24 - u * 24, v * 16, 16 - v * 16); return e < 1 ? 0xe6d4ac : e < 2.5 ? 0x8f2f2a : e < 3.5 ? 0xd9b45a : (Math.round(u * 24) + Math.round(v * 16)) % 4 === 0 ? 0xd9b45a : 0x35526b; } }));
  d('stove', () => { b.box('metal', 0, 0.16, 0, 0.9, 0.66, 0.6, { tint: 0x2f2f33, bevel: 0.03 }); b.box('metal', 0, 0.82, 0, 1, 0.045, 0.68, { tint: 0x3a3a3f }); for (const x of [-0.4, 0.4]) for (const z of [-0.24, 0.24]) b.cyl('metal', x, 0, z, 0.03, 0.17, { tint: 0x2f2f33 }); for (const x of [-0.22, 0.22]) { b.torus('metal', x, 0.868, 0.05, 0.13, 0.01, { tint: 0x55555a }); b.box('metal', x, 0.34, 0.305, 0.36, 0.34, 0.025, { tint: 0x3a3a40 }); b.ball('copper', x + 0.13, 0.52, 0.335, 0.02, { seg: 7 }); } b.box(glow(b.ctx, 0xff6a1c, 2.4, 1.4, 0x331100), -0.22, 0.44, 0.316, 0.22, 0.1, 0.01, { bevel: 0 }); b.cyl('metal', 0.25, 0.86, -0.2, 0.07, 1.9, { tint: 0x2f2f33 }); }, { w: 1, h: 0.87, d: 0.68 });
  const flame = (y: number, h: number, r: number) => b.lathe(glow(b.ctx, 0xffa63d, 9, 4, 0xffe0a0), 0, y, 0, [[0, 0], [r, h * 0.3], [r * 0.5, h * 0.7], [0, h]], { seg: 7 });
  d('candle', () => { b.cyl('ceramic', 0, 0, 0, 0.06, 0.012, { tint: 0xb98f3f, seg: 12 }); b.cyl('ceramic', 0, 0.01, 0, 0.02, 0.11, { tint: 0xf1e6cc, seg: 9 }); b.noShadow(() => flame(0.125, 0.05, 0.009)); });
  const lantern = () => { b.cyl('metal', 0, 0, 0, 0.09, 0.03, IR); b.cyl('metal', 0, 0.24, 0, 0.1, 0.06, { ...IR, r2: 0.03 }); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; b.cyl('metal', Math.sin(a) * 0.075, 0.03, Math.cos(a) * 0.075, 0.006, 0.21, { ...IR, seg: 5 }); } b.noShadow(() => { b.cyl(glow(b.ctx, 0xffa84a, 5, 0.35, 0xffdfae), 0, 0.04, 0, 0.055, 0.19, { seg: 10 }); }); b.torus('metal', 0, 0.3, 0, 0.05, 0.005, { rx: -Math.PI / 2, arc: Math.PI, ...IR }); };
  d('lantern', lantern);
  d('cushion', () => b.ball('fabric', 0, 0.07, 0, 0.3, { sy: 0.24, sx: 1, sz: 1, tint: 0xffffff }));
  d('plate', () => b.lathe('ceramic', 0, 0, 0, [[0, 0.004], [0.07, 0], [0.12, 0.018], [0.12, 0.024], [0.07, 0.01], [0, 0.01]], { tint: 0xf3efe4, seg: 18 }));
  d('mug', () => { b.lathe('ceramic', 0, 0, 0, [[0, 0], [0.038, 0], [0.042, 0.09], [0.036, 0.09], [0.034, 0.02], [0, 0.02]], { tint: 0xffffff, seg: 12 }); b.torus('ceramic', 0.045, 0.045, 0, 0.025, 0.006, { rx: Math.PI / 2, tint: 0xffffff }); });
  d('pan', () => { b.lathe('metal', 0, 0, 0, [[0, 0], [0.13, 0], [0.15, 0.045], [0.145, 0.045], [0.125, 0.008], [0, 0.008]], { tint: 0x343438, seg: 18 }); b.beam('metal', [0.14, 0.04, 0], [0.38, 0.06, 0], 0.025, 0.012, { tint: 0x343438 }); });
  d('teapot', () => { b.ball('ceramic', 0, 0.08, 0, 0.09, { sy: 0.85, tint: 0xffffff }); b.ball('ceramic', 0, 0.165, 0, 0.018, { tint: 0xffffff }); b.tube('ceramic', [[0.07, 0.07, 0], [0.13, 0.1, 0], [0.15, 0.15, 0]], (t) => 0.02 - t * 0.01, { tint: 0xffffff, smooth: 6 }); b.torus('ceramic', -0.08, 0.085, 0, 0.045, 0.008, { rx: Math.PI / 2, tint: 0xffffff }); });

  d('lanternPost', () => { b.box('wood', 0, -0.4, 0, 0.11, 2.6, 0.11, { tint: 0x80644a }); b.beam('wood', [0, 2.05, 0], [0, 2.05, 0.55], 0.08, 0.08, { tint: 0x80644a }); b.beam('wood', [0, 1.7, 0], [0, 2.0, 0.32], 0.05, 0.05, { tint: 0x80644a }); b.rope([0, 2.01, 0.47], [0, 1.9, 0.47], 0, 0.008); b.local(0, 1.55, 0.47, 0, lantern); }, { r: 0.1, h: 2.2 }, { soft: true });
  d('lampPost', () => { b.lathe('metal', 0, 0, 0, [[0, 0], [0.16, 0], [0.16, 0.1], [0.08, 0.3], [0.05, 0.36], [0.045, 2.9], [0.07, 2.95], [0.07, 3.0]], { tint: 0x26302c }); b.noShadow(() => b.lathe(glow(b.ctx, 0xffb55e, 5, 0.3, 0xfff0d2), 0, 3, 0, [[0.08, 0], [0.15, 0.3], [0, 0.32]], { seg: 8 })); b.cyl('metal', 0, 3.31, 0, 0.2, 0.16, { r2: 0.02, tint: 0x26302c, seg: 8 }); }, { r: 0.15, h: 3.3 }, { soft: true });
  d('stoneLantern', () => { b.cyl('concrete', 0, 0, 0, 0.3, 0.12, { seg: 6 }); b.cyl('concrete', 0, 0.1, 0, 0.13, 0.62, { seg: 10 }); b.cyl('concrete', 0, 0.7, 0, 0.18, 0.1, { r2: 0.3, seg: 6 }); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; b.box('concrete', Math.sin(a) * 0.2, 0.8, Math.cos(a) * 0.2, 0.07, 0.26, 0.07, { yaw: a }); } b.noShadow(() => b.box(glow(b.ctx, 0xffa040, 5, 0.3, 0xffe2b8), 0, 0.81, 0, 0.24, 0.24, 0.24)); b.cyl('concrete', 0, 1.05, 0, 0.42, 0.2, { r2: 0.1, seg: 6 }); b.ball('concrete', 0, 1.3, 0, 0.08, { sy: 1.3 }); }, { r: 0.28, h: 1.35 });
  d('rock', () => b.ball('rock', 0, 0.12, 0, 0.35, { sy: 0.65, sx: 1.2, lump: 0.28, seg: 12 }), { r: 0.34, h: 0.32 });
  d('rockFlat', () => b.lathe('concrete', 0, -0.25, 0, [[0.5, 0], [0.55, 0.15], [0.52, 0.28], [0.4, 0.31], [0, 0.32]], { seg: 11 }));
  d('boulder', () => b.ball('mossrock', 0, 0.55, 0, 1.1, { sy: 0.8, sx: 1.15, lump: 0.25, seg: 18 }), { r: 1.05, h: 1.35 });
  const shroom = (cap: number, mat: 'ceramic' | ReturnType<typeof glow>, spots: boolean) => { b.tube('ceramic', [[0, -0.05, 0], [0.02, 0.12, 0], [0, 0.24, 0]], (t) => 0.04 - 0.014 * t, { tint: 0xeee2c8, seg: 8 }); b.lathe(mat, 0, 0.2, 0, [[0.02, 0.03], [0.13, 0], [0.16, 0.015], [0.145, 0.07], [0.09, 0.12], [0, 0.14]], { tint: cap, seg: 14 }); if (spots) for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 0.03 + i * 0.013; b.ball('ceramic', Math.sin(a) * r, 0.335 - r * r * 4.2, Math.cos(a) * r, 0.016, { tint: 0xf8f1df, sy: 0.5, seg: 6 }); } };
  d('mushroom', () => { shroom(0xa4764c, 'ceramic', false); b.local(0.16, 0, 0.07, 1, () => b.ball('ceramic', 0, 0.07, 0, 0.06, { tint: 0xa4764c, sy: 0.7 })); });
  d('mushroomRed', () => shroom(0xb5281f, 'ceramic', true));
  d('mushroomGlow', () => { const g = glow(b.ctx, 0x38ffd0, 3.2, 0.5, 0x6fd8c8); shroom(0xffffff, g, false); b.local(0.15, -0.03, 0.06, 1, () => { b.cyl('ceramic', 0, 0, 0, 0.018, 0.13, { tint: 0xd8f0e6 }); b.cyl(g, 0, 0.12, 0, 0.07, 0.05, { r2: 0.015 }); }); });
  d('fern', () => { for (let i = 0; i < 9; i++) b.local(0, 0, 0, i * 0.7, () => b.sheet('crop', 2, 7, (u, v) => [(u - 0.5) * 0.24 * Math.sin(Math.min(1, v + 0.12) * Math.PI) * (1 + 0.35 * Math.sin(v * 40)), 0.42 * Math.sin(v * 2.3) + Math.abs(u - 0.5) * 0.05, v * 0.62], { tint: 0x4f7d37, vary: 0.25 })); });
  d('reeds', () => { for (let i = 0; i < 16; i++) { const a = b.rnd(0, 6.3), r = b.rnd(0, 0.35), x = Math.sin(a) * r, z = Math.cos(a) * r, h = b.rnd(0.9, 1.7), l = b.rnd(-0.15, 0.15); b.sheet('crop', 1, 3, (u, v) => [x + (u - 0.5) * 0.03 * (1 - v * 0.8) + l * v * v, -0.3 + v * (h + 0.3), z + l * v * v], { tint: 0x7c9148, vary: 0.25 }); if (i % 3 === 0) b.cyl('bark', x + l, h - 0.05, z + l, 0.022, 0.2, { tint: 0x6b4427, seg: 7 }); } });
  d('flowers', () => { for (let i = 0; i < 9; i++) { const x = b.rnd(-0.3, 0.3), z = b.rnd(-0.3, 0.3), h = b.rnd(0.14, 0.34); b.beam('crop', [x, 0, z], [x + 0.02, h, z], 0.008, 0.008, { tint: 0x5b8a3a, bevel: 0 }); b.cyl('plain', x + 0.02, h, z, 0.01, 0.018, { r2: 0.04, tint: 0xffffff, seg: 7 }); b.ball('plain', x + 0.02, h + 0.02, z, 0.013, { tint: 0xf0c53a, seg: 5 }); } for (let i = 0; i < 7; i++) b.local(0, 0, 0, i * 0.9, () => b.sheet('crop', 1, 2, (u, v) => [(u - 0.5) * 0.05 * (1 - v), 0.14 * Math.sin(v * 2.2), 0.05 + v * 0.3], { tint: 0x5b8a3a })); });
  d('tuft', () => { for (let i = 0; i < 12; i++) b.local(b.rnd(-0.12, 0.12), 0, b.rnd(-0.12, 0.12), i * 0.9, () => b.sheet('crop', 1, 3, (u, v) => [(u - 0.5) * 0.025 * (1 - v), 0.34 * Math.sin(v * 1.6), v * v * 0.16], { tint: 0x7a9a48, vary: 0.25 })); });
  d('lily', () => { for (let i = 0; i < 3; i++) { const a = i * 2.3, r = i ? 0.42 : 0; b.cyl('crop', Math.sin(a) * r, 0, Math.cos(a) * r, 0.24 - i * 0.04, 0.012, { tint: 0x4d8a3c, seg: 14 }); } for (let i = 0; i < 9; i++) b.local(0, 0.02, 0, i * 0.7, () => b.sheet('plain', 2, 3, (u, v) => [(u - 0.5) * 0.06 * Math.sin(v * 3), 0.09 * v, v * 0.1], { tint: 0xf3c9d8, back: true })); });
  d('campfire', () => { for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283; b.ball('rock', Math.sin(a) * 0.55, 0.06, Math.cos(a) * 0.55, 0.14, { lump: 0.25, seg: 9 }); } for (let i = 0; i < 6; i++) { const a = i * 1.05; b.beam('bark', [Math.sin(a) * 0.4, 0.04, Math.cos(a) * 0.4], [-Math.sin(a) * 0.05, 0.42, -Math.cos(a) * 0.05], 0.09, 0.09, { tint: 0x4a3a30 }); } b.ball(glow(b.ctx, 0xff4a10, 3, 2, 0x401004), 0, 0.03, 0, 0.3, { sy: 0.25, lump: 0.3, seg: 10 }); b.noShadow(() => { for (let i = 0; i < 5; i++) b.local(Math.sin(i * 1.3) * 0.11, 0, Math.cos(i * 1.3) * 0.11, i, () => flame(0.08, 0.5 - i * 0.05, 0.09)); }); }, { r: 0.6, h: 0.25 }, { soft: true });
  d('tent', () => { b.sheet('fabric', 8, 6, (u, v) => { const s = u < 0.5 ? -1 : 1, q = Math.abs(u - 0.5) * 2; return [s * q * 1.15, 1.6 * (1 - q) + 0.05 * Math.sin(v * 9) * q, (0.5 - v) * 2.6]; }, { tint: 0xb9a57c, back: true }); b.poly('fabric', [[-1.15, 0, -1.3], [0, 1.6, -1.3], [1.15, 0, -1.3]], { tint: 0xa8946c, back: true }); for (const z of [-1.34, 1.34]) { for (const s of [-1, 1]) b.beam('wood', [s * 0.14, 1.82, z], [-s * 1.05, 0, z], 0.05, 0.05, W); } b.beam('wood', [0, 1.64, -1.5], [0, 1.64, 1.5], 0.05, 0.05, W); }, { w: 1.9, h: 1.4, d: 2.5 });
  d('bedroll', () => { b.box('fabric', 0, 0, 0, 0.75, 0.07, 1.8, { tint: 0x7d6a58, bevel: 0.03 }); b.box('fabric', 0, 0.05, 0.25, 0.78, 0.07, 1.3, { tint: 0x6d7f5a, bevel: 0.03 }); b.ball('fabric', 0, 0.12, -0.72, 0.17, { sx: 1.6, sy: 0.5, tint: 0xd8cbb0 }); });
  d('mailbox', () => { b.box('planks', 0, -0.4, 0, 0.1, 1.45, 0.1, W); b.box('metal', 0, 1.05, 0.04, 0.24, 0.13, 0.5, { tint: 0xa8352c }); b.cyl('metal', 0, 0.93, 0.04, 0.12, 0.5, { rx: Math.PI / 2, tint: 0xa8352c }); b.box('metal', 0.13, 1.12, 0.12, 0.012, 0.2, 0.03, { tint: 0xf2c53a }); b.box('metal', 0.13, 1.28, 0.16, 0.012, 0.07, 0.1, { tint: 0xf2c53a }); }, { r: 0.12, h: 1.3 }, { soft: true });
  d('grave', () => { const s: [number, number][] = [[-0.26, 0], [0.26, 0], [0.26, 0.5]]; for (let i = 1; i < 8; i++) s.push([Math.cos((i / 8) * Math.PI) * 0.26, 0.5 + Math.sin((i / 8) * Math.PI) * 0.22]); s.push([-0.26, 0.5]); b.extrude('concrete', s, 0.11, 0, 0, 0, { bevel: 0.012 }); b.ball('dirt', 0, -0.02, 0.62, 0.5, { sx: 0.6, sy: 0.26, sz: 1, lump: 0.08, tint: 0xa08468 }); }, { w: 0.52, h: 0.7, d: 0.14 }, { soft: true });
  d('buoy', () => { b.ball('ceramic', 0, 0.15, 0, 0.15, { tint: 0xd5402c }); b.torus('ceramic', 0, 0.15, 0, 0.148, 0.014, { tint: 0xf4f0e6 }); b.rope([0, 0.3, 0], [0, 0.5, 0], 0, 0.008); });
  d('rod', () => { b.tube('wood', [[0, 0, 0], [0, 1.2, 0.05], [0, 2.3, 0.35]], (t) => 0.014 - t * 0.01, { tint: 0x8a5d34, smooth: 8 }); b.cyl('metal', 0.02, 0.35, 0.05, 0.035, 0.04, { rz: Math.PI / 2, tint: 0x8c9294 }); b.tube('plain', [[0, 2.3, 0.35], [0, 1.4, 0.62], [0, 0.4, 0.7]], 0.002, { tint: 0xe8e8e8, seg: 3, smooth: 6 }); });
  d('rowboat', () => {
    const sec = (v: number) => { const q = (v - 0.5) * 2; return { w: 0.62 * Math.pow(1 - Math.pow(Math.abs(q), 2.6), 0.6) + 0.02, k: 0.12 * q * q, t: 0.5 + 0.2 * q * q * q * q }; };
    for (const ins of [0, 1]) b.sheet('paint', 10, 14, (u, v) => { const s = sec(v), a = (ins ? 0.5 - u : u - 0.5) * Math.PI, w = s.w - ins * 0.03; return [Math.sin(a) * w, s.k + ins * 0.04 + (1 - Math.cos(a)) * (s.t - s.k), (v - 0.5) * 3.1]; }, { tint: ins ? 0xa88a66 : 0x4c7f86 });
    for (const z of [-0.8, 0.1, 0.95]) b.box('planks', 0, 0.36, z, 1.12 * sec(z / 3.1 + 0.5).w * 1.7, 0.035, 0.24, { tint: 0xb89a72 });
    for (const s of [-1, 1]) b.tube('wood', Array.from({ length: 15 }, (_, i) => { const v = i / 14, q = sec(v); return [s * q.w, q.t, (v - 0.5) * 3.1] as [number, number, number]; }), 0.028, { tint: 0x7d5838 });
    for (const s of [-1, 1]) { b.beam('wood', [s * 0.3, 0.42, -0.9], [s * 0.34, 0.46, 0.9], 0.035, 0.035, W); b.box('wood', s * 0.345, 0.42, 1.05, 0.13, 0.02, 0.5, W); }
  }, { w: 1.1, h: 0.5, d: 2.9 });
  d('painting', () => { b.box('wood', 0, 0, 0, 0.72, 0.54, 0.035, { tint: 0xb58b3f, bevel: 0.012 }); b.sheet('plain', 8, 6, (u, v) => [(u - 0.5) * 0.6, 0.06 + v * 0.42, 0.02], { tintAt: (u, v) => (v < 0.35 + 0.12 * Math.sin(u * 7) ? 0x5f7d3c : v < 0.5 + 0.1 * Math.sin(u * 4 + 2) ? 0x86a05c : 0xa9c8d8) }); });
}
