import type { Builder, Mat, V3 } from '../kit/build';
import { glow } from '../kit/build';
import { CHROME, DARKGLASS, GLOSS, PI, TAU } from './common';

/**
 * Props for the eastern regions, added to a Builder with defineThings(b). Front is +Z, standing on y = 0.
 *  estate   allenGold, allenStone (1.9 m figures), forkGiant, brazier, kettleGrill, hedge (2 m), topiaryCone, topiaryDrum, lanternRed
 *  feast    roast, cloche, pie, candelabra, feastChair
 *  street   pickup, sedan, streetLamp, telegraph, hydrant, meter, trash, bikeRack, planter, parkBench, trolley, dumpster, acUnit, cone, pallet, appleBin
 */
export function defineThings(b: Builder) {
  const d = b.defineLazy.bind(b);

  /* ───────── the man himself ───────── */
  const allen = (m: Mat, t: number, dark: number) => {
    const o = { tint: t, vary: 0.02 }, k = { tint: dark, vary: 0.02 };
    for (const s of [-1, 1]) {
      b.ball(m, s * 0.17, 0.06, 0.05, 0.13, { ...k, sy: 0.55, sz: 1.45 });
      b.lathe(m, s * 0.16, 0.04, 0, [[0.1, 0], [0.13, 0.1], [0.15, 0.4], [0.17, 0.62]], { ...k, seg: 14 });
    }
    b.lathe(m, 0, 0.55, 0, [[0, 0], [0.3, 0.02], [0.37, 0.08], [0.395, 0.25], [0.37, 0.45], [0.3, 0.6], [0.2, 0.7], [0.12, 0.74], [0.11, 0.84]], { ...o, seg: 26 });
    b.torus(m, 0, 0.6, 0, 0.365, 0.016, k);
    b.box(m, 0.02, 0.62, 0.385, 0.02, 0.5, 0.02, { ...k, rx: -0.1 });
    for (let i = 0; i < 4; i++) b.ball(m, 0.07, 0.72 + i * 0.12, 0.385 - Math.abs(i - 1) * 0.02, 0.018, { ...k, seg: 8 });
    // bow tie
    for (const s of [-1, 1]) b.ball(m, s * 0.07, 1.27, 0.2, 0.07, { ...o, sy: 0.75, sz: 0.5, rz: s * 0.3 });
    b.ball(m, 0, 1.27, 0.23, 0.032, k);
    // head, hair, face
    b.ball(m, 0, 1.53, 0.01, 0.215, { ...o, sy: 1.05, sz: 0.98, seg: 24 });
    b.ball(m, 0, 1.46, 0.045, 0.19, { ...o, sx: 1.06, sy: 0.82, seg: 20 });
    b.ball(m, 0, 1.6, -0.025, 0.222, { ...k, sy: 0.9, lump: 0.05, seg: 22 });
    for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.3; b.ball(m, Math.sin(a) * 0.19, 1.7 - Math.abs(Math.sin(a)) * 0.05, Math.cos(a) * 0.165, 0.042, { ...k, sy: 1.1, rz: -a * 0.3, seg: 7 }); }
    for (const s of [-1, 1]) {
      b.ball(m, s * 0.215, 1.5, 0, 0.05, { ...o, sx: 0.5, sy: 1.2 });
      b.ball(m, s * 0.08, 1.55, 0.197, 0.024, { ...k, sy: 0.6, seg: 10 });
      b.beam(m, [s * 0.14, 1.615, 0.185], [s * 0.035, 1.583, 0.222], 0.02, 0.022, k);
      b.ball(m, s * 0.1, 1.46, 0.17, 0.055, { ...o, sy: 0.8 });
    }
    b.ball(m, 0, 1.5, 0.222, 0.032, { ...o, sy: 0.75 });
    b.tube(m, [[-0.085, 1.425, 0.208], [0, 1.4, 0.232], [0.085, 1.425, 0.208]], 0.012, { ...k, smooth: 8 });
    // right arm raises the fork, left holds the chopsticks
    b.tube(m, [[-0.3, 1.18, 0], [-0.5, 1.12, 0.1], [-0.53, 1.4, 0.2]], (q) => 0.11 - q * 0.04, { ...o, smooth: 10, seg: 12 });
    b.ball(m, -0.53, 1.44, 0.2, 0.075, o);
    b.cyl(m, -0.53, 0.55, 0.2, 0.022, 1.6, { ...k, seg: 10 });
    b.extrude(m, [[-0.05, 0], [0.05, 0], [0.12, 0.12], [0.12, 0.45], [0.085, 0.47], [0.075, 0.2], [0.045, 0.2], [0.04, 0.47], [0, 0.49], [-0.04, 0.47], [-0.045, 0.2], [-0.075, 0.2], [-0.085, 0.47], [-0.12, 0.45], [-0.12, 0.12]], 0.035, -0.53, 2.1, 0.2, { ...k, bevel: 0.008 });
    b.tube(m, [[0.3, 1.18, 0], [0.47, 0.95, 0.08], [0.44, 0.82, 0.3]], (q) => 0.11 - q * 0.04, { ...o, smooth: 10, seg: 12 });
    b.ball(m, 0.44, 0.82, 0.33, 0.072, o);
    for (const s of [-1, 1]) b.beam(m, [0.44 + s * 0.02, 0.72, 0.2], [0.44 + s * 0.05, 1.1, 0.78], 0.02, 0.02, k);
  };
  d('allenGold', () => allen({ id: 'plain', roughness: 0.28, metalness: 1 }, 0xe8a838, 0xb9781f), { r: 0.45, h: 1.9 });
  d('allenStone', () => allen('stone', 0xe6e0d2, 0xbdb5a4), { r: 0.45, h: 1.9 });

  // 10 m of cutlery, standing on its handle
  d('forkGiant', () => {
    b.lathe(CHROME, 0, 0, 0, [[0.34, 0], [0.4, 0.5], [0.34, 2.5], [0.2, 5.4], [0.19, 6.1]], { tint: 0xc9ced2, seg: 18 });
    b.extrude(CHROME, [[-0.18, 0], [0.18, 0], [0.75, 0.75], [0.85, 1.3], [0.85, 3.5], [0.72, 3.9], [0.6, 3.5], [0.57, 1.7], [0.36, 1.7], [0.33, 3.6], [0.22, 4], [0.1, 3.6], [0.08, 1.7], [-0.08, 1.7], [-0.1, 3.6], [-0.22, 4], [-0.33, 3.6], [-0.36, 1.7], [-0.57, 1.7], [-0.6, 3.5], [-0.72, 3.9], [-0.85, 3.5], [-0.85, 1.3], [-0.75, 0.75]], 0.24, 0, 6, 0, { tint: 0xc9ced2, bevel: 0.05 });
  });
  const coals = (n: number, w: number, dd: number, y: number) => { const g = glow(b.ctx, 0xff4a12, 5, 2.6, 0x331108); for (let i = 0; i < n; i++) b.ball(i % 3 ? g : 'plain', b.rnd(-w, w), y + b.rnd(0, 0.05), b.rnd(-dd, dd), b.rnd(0.05, 0.1), { tint: 0x1d1a19, lump: 0.25, seg: 6 }); };
  d('brazier', () => {
    b.lathe('rust', 0, 0.55, 0, [[0.05, 0], [0.3, 0.05], [0.52, 0.28], [0.58, 0.42], [0.53, 0.42], [0.46, 0.28], [0, 0.2]], { tint: 0x5a4a42, seg: 20 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.beam('rust', [Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45], [Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.3], 0.06, 0.06, { tint: 0x4a3f3a }); }
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.09 * Math.sqrt(i); b.ball(i % 3 ? glow(b.ctx, 0xff4a12, 5, 2.6, 0x331108) : 'plain', Math.sin(a) * r, 0.92, Math.cos(a) * r, 0.075, { tint: 0x1d1a19, lump: 0.25, seg: 6 }); }
  }, { r: 0.5, h: 0.95 });
  d('kettleGrill', () => {
    b.lathe(GLOSS, 0, 0.75, 0, [[0.05, 0], [0.45, 0.12], [0.62, 0.4], [0.64, 0.5], [0.58, 0.5], [0.5, 0.35], [0, 0.3]], { tint: 0x8f1d12, seg: 24 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.beam('metal', [Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], [Math.sin(a) * 0.35, 0.95, Math.cos(a) * 0.35], 0.045, 0.045, { tint: 0x55595c }); }
    for (let i = -6; i <= 6; i++) b.beam('metal', [i * 0.085, 1.24, -Math.sqrt(0.36 - i * i * 0.0072)], [i * 0.085, 1.24, Math.sqrt(0.36 - i * i * 0.0072)], 0.015, 0.015, { tint: 0x3a3a3c, bevel: 0 });
    coals(26, 0.34, 0.34, 1.08);
    for (let i = 0; i < 5; i++) b.ball('ceramic', -0.35 + i * 0.17, 1.28, b.rnd(-0.2, 0.2), 0.09, { sy: 0.4, sz: 1.6, tint: 0x6e3316, lump: 0.1 });
    b.beam('wood', [0.64, 1.2, 0], [0.95, 1.2, 0], 0.05, 0.05, { tint: 0x7a5232 });
  }, { r: 0.62, h: 1.3 });

  /* ───────── clipped greenery ───────── */
  const leaves = (n: number, at: () => [V3, V3]) => {
    for (let i = 0; i < n; i++) {
      const [p, q] = at(), s = b.rnd(0.05, 0.1), a = b.rnd(0, TAU), tint = b.pick([0x3f6b2b, 0x52803a, 0x2f5522, 0x6c9447]);
      const u: V3 = [Math.cos(a) * s, b.rnd(-0.4, 0.9) * s, Math.sin(a) * s], v: V3 = [q[0] * 0.07, q[1] * 0.07 + 0.05, q[2] * 0.07];
      b.poly('crop', [[p[0] - u[0] * 0.5, p[1] - u[1] * 0.5, p[2] - u[2] * 0.5], [p[0] + u[0] * 0.5, p[1] + u[1] * 0.5, p[2] + u[2] * 0.5], [p[0] + v[0], p[1] + v[1], p[2] + v[2]]], { tint, vary: 0.2 });
    }
  };
  const GREEN: Mat = { id: 'forest', repeat: 0.9, roughness: 1 };
  d('hedge', () => {
    b.sheet(GREEN, 14, 12, (u, v) => {
      const a = v * 3, w = 0.44, h = 1.45, t = a < 1 ? a : a < 2 ? a - 1 : a - 2, j = 0.05 * Math.sin(u * 23 + v * 31) + 0.04 * Math.sin(u * 51 - v * 17);
      const x = (u - 0.5) * 2.06;
      return a < 1 ? [x, t * h, w + j] : a < 2 ? [x, h + j, w - t * w * 2] : [x, h - t * h, -w + j];
    }, { tint: 0x6d8a4c });
    for (const s of [-1, 1]) b.box(GREEN, s * 0.99, 0, 0, 0.1, 1.44, 0.84, { tint: 0x5f7c42 });
    leaves(420, () => { const s = b.pick([-1, 1, 0, 1, -1]); return s ? [[b.rnd(-1, 1), b.rnd(0.02, 1.47), s * b.rnd(0.43, 0.49)], [0, 0.2, s]] : [[b.rnd(-1, 1), b.rnd(1.43, 1.5), b.rnd(-0.44, 0.44)], [0, 1, 0]]; });
  }, { w: 2, h: 1.45, d: 0.95 });
  const pot = () => b.lathe('stone', 0, 0, 0, [[0.36, 0], [0.36, 0.08], [0.3, 0.12], [0.4, 0.5], [0.48, 0.55], [0.48, 0.66], [0.38, 0.66], [0.34, 0.56], [0, 0.55]], { tint: 0xded6c4, seg: 20 });
  const bush = (y: number, r: number, sy: number) => { b.ball(GREEN, 0, y, 0, r, { sy, lump: 0.05, tint: 0x6d8a4c, seg: 18 }); leaves(Math.round(260 * r), () => { const a = b.rnd(0, TAU), c = b.rnd(-1, 1), s = Math.sqrt(1 - c * c); return [[Math.sin(a) * s * r, y + c * r * sy, Math.cos(a) * s * r], [Math.sin(a) * s, c, Math.cos(a) * s]]; }); };
  d('topiaryCone', () => { pot(); b.cyl('bark', 0, 0.5, 0, 0.05, 0.5); b.lathe(GREEN, 0, 0.9, 0, [[0.2, 0], [0.62, 0.15], [0.45, 0.9], [0.2, 1.7], [0, 2]], { tint: 0x6d8a4c, seg: 18 }); leaves(380, () => { const t = b.rnd(0, 1), a = b.rnd(0, TAU), r = 0.62 * (1 - t) + 0.02; return [[Math.sin(a) * r, 1.05 + t * 1.85, Math.cos(a) * r], [Math.sin(a), 0.3, Math.cos(a)]]; }); }, { r: 0.55, h: 2.6 });
  // a drumstick, naturally
  d('topiaryDrum', () => { pot(); b.cyl('bark', 0, 0.5, 0, 0.06, 1); bush(2.1, 0.85, 1.25); bush(1.25, 0.34, 1.2); }, { r: 0.55, h: 3 });
  d('lanternRed', () => {
    const g = glow(b.ctx, 0xff5a22, 2.6, 0.35, 0xe8502a);
    b.lathe(g, 0, -0.62, 0, [[0.14, 0], [0.27, 0.08], [0.33, 0.25], [0.27, 0.43], [0.14, 0.5]], { seg: 14 });
    for (const y of [-0.68, -0.13]) b.cyl('gold', 0, y, 0, 0.145, 0.07, { seg: 14 });
    b.cyl('cloth', 0, -1, 0, 0.03, 0.34, { r2: 0.015, tint: 0xd9a63a, seg: 7 });
  });

  /* ───────── feast ───────── */
  d('roast', () => {
    b.lathe(CHROME, 0, 0, 0, [[0, 0], [0.34, 0], [0.44, 0.03], [0.44, 0.045], [0.34, 0.02], [0, 0.02]], { tint: 0xd6dadd, seg: 24 });
    b.ball('ceramic', 0, 0.17, 0, 0.21, { sz: 1.3, sy: 0.8, tint: 0xa85a22, lump: 0.06 });
    for (const s of [-1, 1]) { b.ball('ceramic', s * 0.17, 0.15, 0.15, 0.09, { sz: 1.5, tint: 0x9a4f1d }); b.cyl('ceramic', s * 0.2, 0.13, 0.28, 0.02, 0.14, { rx: 1.3, tint: 0xf0e6d2, seg: 8 }); b.ball('ceramic', s * 0.2, 0.2, 0.4, 0.035, { tint: 0xf5eee0 }); }
    for (let i = 0; i < 9; i++) { const a = i * 0.7; b.ball('crop', Math.sin(a) * 0.33, 0.05, Math.cos(a) * 0.35, 0.07, { tint: i % 2 ? 0x6f9a3c : 0x8fb356, lump: 0.35, seg: 7 }); }
  });
  d('cloche', () => { b.cyl(CHROME, 0, 0, 0, 0.36, 0.02, { tint: 0xd6dadd, seg: 24 }); b.lathe(CHROME, 0, 0.02, 0, [[0.31, 0], [0.31, 0.06], [0.24, 0.2], [0.12, 0.27], [0, 0.29]], { tint: 0xe2e5e8, seg: 24 }); b.ball('gold', 0, 0.33, 0, 0.035); });
  d('pie', () => { b.lathe('ceramic', 0, 0, 0, [[0, 0], [0.16, 0], [0.22, 0.07], [0.22, 0.09]], { tint: 0xe8e0d0, seg: 22 }); b.ball('ceramic', 0, 0.07, 0, 0.2, { sy: 0.35, tint: 0xd9964a, seg: 20 }); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; b.ball('ceramic', Math.sin(a) * 0.205, 0.095, Math.cos(a) * 0.205, 0.032, { tint: 0xc9822f, seg: 6 }); } for (const a of [0, 1.57]) b.beam('ceramic', [Math.sin(a) * 0.1, 0.142, Math.cos(a) * 0.1], [-Math.sin(a) * 0.1, 0.142, -Math.cos(a) * 0.1], 0.02, 0.006, { tint: 0x7a2c12 }); });
  d('candelabra', () => {
    b.lathe('gold', 0, 0, 0, [[0.12, 0], [0.12, 0.02], [0.03, 0.06], [0.02, 0.45], [0.035, 0.5]], { seg: 14 });
    for (const s of [-1, 1]) b.tube('gold', [[0, 0.3, 0], [s * 0.13, 0.28, 0], [s * 0.2, 0.42, 0]], 0.012, { smooth: 8, seg: 6 });
    for (const [x, y] of [[0, 0.5], [-0.2, 0.42], [0.2, 0.42]]) { b.cyl('ceramic', x, y, 0, 0.014, 0.18, { tint: 0xf4ecd8, seg: 8 }); b.noShadow(() => b.ball(glow(b.ctx, 0xffa63d, 9, 4, 0xffe0a0), x, y + 0.21, 0, 0.018, { sy: 1.9, seg: 7 })); }
  });
  d('feastChair', () => {
    b.box('wood', 0, 0.45, 0, 0.5, 0.06, 0.5, { tint: 0x5a2818 }); b.box('fabric', 0, 0.5, 0, 0.44, 0.06, 0.44, { tint: 0xc65a1c, bevel: 0.025 });
    for (const x of [-0.21, 0.21]) { b.box('wood', x, 0, 0.21, 0.06, 0.46, 0.06, { tint: 0x5a2818 }); b.box('wood', x, 0, -0.22, 0.06, 1.35, 0.06, { tint: 0x5a2818, rx: 0.06 }); b.ball('gold', x, 1.38, -0.26, 0.045); }
    b.box('fabric', 0, 0.62, -0.23, 0.36, 0.62, 0.05, { tint: 0xc65a1c, rx: 0.06 }); b.extrude('wood', [[-0.22, 0], [0.22, 0], [0.12, 0.1], [0, 0.16], [-0.12, 0.1]], 0.05, 0, 1.24, -0.255, { tint: 0x5a2818 });
  }, { w: 0.5, h: 0.5, d: 0.5 }, { soft: true });

  /* ───────── vehicles ───────── */
  const wheelAt = (x: number, y: number, z: number, r: number, w = 0.2) => {
    b.torus('leather', x, y, z, r - 0.09, 0.1, { rz: PI / 2, tint: 0x242322, seg: 20 });
    b.cyl('leather', x, y - w / 2, z, r - 0.07, w, { rz: PI / 2, tint: 0x242322, seg: 18 });
    for (const s of [-1, 1]) { b.cyl(CHROME, x + s * (w / 2 + 0.012), y - 0.01, z, r * 0.5, 0.02, { rz: PI / 2, tint: 0xbfc4c8, seg: 16 }); b.ball(CHROME, x + s * (w / 2 + 0.02), y, z, 0.06, { sx: 0.5, tint: 0xd8dcdf }); }
  };
  /** Cabin with slanted glass: floor rectangle to a smaller roof rectangle. */
  const cabin = (y0: number, y1: number, w0: number, w1: number, z0: number, z1: number, t0: number, t1: number, paint: Mat, tint: number) => {
    const A: V3[] = [[-w0, y0, z1], [w0, y0, z1], [w0, y0, z0], [-w0, y0, z0]], B: V3[] = [[-w1, y1, t1], [w1, y1, t1], [w1, y1, t0], [-w1, y1, t0]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, p = [A[i], A[j], B[j], B[i]];
      b.poly(paint, p, { tint });
      const mid: V3 = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4) as V3;
      const n: V3 = i === 0 ? [0, 0.4, 0.9] : i === 1 ? [0.95, 0.3, 0] : i === 2 ? [0, 0.4, -0.9] : [-0.95, 0.3, 0];
      b.poly(DARKGLASS, p.map((q) => [0, 1, 2].map((k) => mid[k] + (q[k] - mid[k]) * 0.84 + n[k] * 0.012) as V3), { tint: 0x26323a });
    }
    b.box(paint, 0, y1 - 0.03, (t0 + t1) / 2, w1 * 2 + 0.05, 0.07, t1 - t0 + 0.06, { tint, bevel: 0.03 });
  };
  d('pickup', () => {
    const P = GLOSS, W = { tint: 0xffffff, vary: 0 };
    b.box('plain', 0, 0.38, 0, 1.5, 0.18, 4.7, { tint: 0x2a2724 });
    // bonnet, rounded
    b.sheet(P, 12, 8, (u, v) => { const a = (u - 0.5) * PI, q = 1 - Math.pow(1 - Math.min(1, (1 - v) * 3.2), 3) * 0.22; return [Math.sin(a) * 0.62 * q, 0.62 + Math.pow(Math.max(0, Math.cos(a)), 0.55) * 0.58 * q, 0.85 + (1 - v) * 1.35]; }, W);
    b.box(P, 0, 0.5, 1.5, 1.2, 0.3, 1.3, W);
    b.box(CHROME, 0, 0.58, 2.2, 0.8, 0.46, 0.04, { tint: 0xc8cdd0 }); for (let i = 0; i < 5; i++) b.box('plain', 0, 0.63 + i * 0.08, 2.225, 0.72, 0.03, 0.02, { tint: 0x1b1b1b, bevel: 0 });
    // cab
    b.box(P, 0, 0.5, 0.15, 1.6, 0.66, 1.45, { ...W, bevel: 0.08 });
    cabin(1.13, 1.78, 0.76, 0.62, -0.55, 0.88, -0.45, 0.55, P, 0xffffff);
    for (const s of [-1, 1]) {
      b.box('plain', s * 0.805, 0.55, 0.15, 0.01, 0.6, 0.012, { tint: 0x555555 }); b.box(CHROME, s * 0.815, 1, -0.2, 0.02, 0.03, 0.14, { tint: 0xd0d4d7 });
      // swollen fenders
      b.ball(P, s * 0.74, 0.62, 1.45, 0.3, { ...W, sx: 0.75, sy: 1.15, sz: 1.9 }); b.ball(P, s * 0.84, 0.62, -1.4, 0.3, { ...W, sx: 0.55, sy: 1.1, sz: 1.8 });
      b.box('plain', s * 0.82, 0.36, 0.1, 0.22, 0.06, 1.5, { tint: 0x33302d });
      b.ball(CHROME, s * 0.66, 0.84, 1.93, 0.13, { tint: 0xd0d4d7, sz: 0.8 }); b.ball(glow(b.ctx, 0xfff0c8, 1.5, 0.15, 0xf8f4e8), s * 0.66, 0.84, 1.98, 0.108, { sz: 0.7 });
      b.box(glow(b.ctx, 0xff2010, 1.5, 0.15, 0xa01810), s * 0.72, 0.72, -2.32, 0.12, 0.12, 0.04);
      for (const z of [1.45, -1.4]) wheelAt(s * 0.76, 0.37, z, 0.37);
      b.box(P, s * 0.76, 0.62, -1.45, 0.06, 0.52, 1.75, W); b.beam(P, [s * 0.76, 1.15, -0.6], [s * 0.76, 1.15, -2.32], 0.1, 0.05, W);
    }
    b.box('planks', 0, 0.62, -1.45, 1.46, 0.05, 1.75, { tint: 0x9a7650 }); b.box(P, 0, 0.62, -2.32, 1.5, 0.52, 0.06, W); b.box(P, 0, 0.62, -0.62, 1.5, 0.55, 0.06, W);
    for (const z of [2.34, -2.42]) b.box(CHROME, 0, 0.4, z, 1.75, 0.16, 0.08, { tint: 0xc8cdd0, bevel: 0.03 });
  }, { w: 1.9, h: 1.35, d: 4.8 });
  d('sedan', () => {
    const P: Mat = { id: 'plain', roughness: 0.42, metalness: 0.2 }, W = { tint: 0xffffff, vary: 0 };
    b.extrude(P, [[-2.2, 0.35], [-1.78, 0.35], [-1.7, 0.6], [-1.4, 0.72], [-1.1, 0.6], [-1.02, 0.35], [0.98, 0.35], [1.06, 0.6], [1.36, 0.72], [1.66, 0.6], [1.74, 0.35], [2.2, 0.38], [2.22, 0.66], [2.1, 0.8], [0.95, 0.92], [-1.35, 0.95], [-2.15, 0.88], [-2.24, 0.6]], 1.72, 0, 0, 0, { ...W, bevel: 0.06, yaw: -PI / 2 });
    b.box('plain', 0, 0.3, 0, 1.5, 0.3, 3.9, { tint: 0x1c1b1a });
    cabin(0.9, 1.38, 0.78, 0.6, -1.45, 1.05, -0.95, 0.35, P, 0xffffff);
    for (const s of [-1, 1]) {
      for (const z of [1.36, -1.4]) wheelAt(s * 0.76, 0.31, z, 0.31, 0.18);
      b.box(glow(b.ctx, 0xfff0c8, 0.4, 0.1, 0xf0ece0), s * 0.62, 0.58, 2.2, 0.34, 0.13, 0.05); b.box(glow(b.ctx, 0xff2010, 0.3, 0.1, 0x8a1810), s * 0.66, 0.66, -2.22, 0.32, 0.13, 0.05);
      b.box('plain', s * 0.865, 0.45, -0.1, 0.012, 0.44, 0.012, { tint: 0x444444 }); b.box('plain', s * 0.87, 0.62, 0, 0.02, 0.04, 1.9, { tint: 0x2b2b2b }); b.box('plain', s * 0.9, 0.95, 0.72, 0.16, 0.1, 0.08, { tint: 0x2b2b2b });
    }
    b.box('plain', 0, 0.55, 2.22, 0.86, 0.14, 0.03, { tint: 0x1b1b1b }); for (const z of [2.24, -2.26]) b.box('plain', 0, 0.36, z, 1.7, 0.14, 0.1, { tint: 0x4b4b4b, bevel: 0.03 });
    b.box('plain', 0, 0.5, -2.27, 0.4, 0.1, 0.02, { tint: 0xe8e4d4 });
  }, { w: 1.8, h: 1.1, d: 4.5 });

  /* ───────── street furniture ───────── */
  d('streetLamp', () => {
    const I = { tint: 0x22302a };
    b.lathe('metal', 0, 0, 0, [[0, 0], [0.24, 0], [0.24, 0.16], [0.15, 0.24], [0.13, 0.7], [0.08, 0.86], [0.06, 1], [0.045, 3.7], [0.08, 3.78], [0.04, 3.86]], { ...I, seg: 14 });
    b.beam('metal', [-0.42, 3.82, 0], [0.42, 3.82, 0], 0.04, 0.05, I);
    for (const s of [-1, 1]) { b.cyl('metal', s * 0.42, 3.8, 0, 0.09, 0.08, { ...I, r2: 0.11 }); b.noShadow(() => b.ball(glow(b.ctx, 0xffc271, 5, 0.3, 0xfff6e4), s * 0.42, 4.06, 0, 0.19, { sy: 1.15, seg: 14 })); b.cyl('metal', s * 0.42, 4.24, 0, 0.1, 0.1, { ...I, r2: 0.01 }); }
  }, { r: 0.2, h: 4 }, { soft: true });
  d('telegraph', () => {
    b.cyl('bark', 0, -0.5, 0, 0.17, 9.5, { r2: 0.12, tint: 0x8a7460, seg: 10 });
    for (const y of [8, 7.2]) { b.box('wood', 0, y, 0.16, 2.3, 0.12, 0.1, { tint: 0x80694f }); for (const x of [-1.05, -0.6, 0.6, 1.05]) b.lathe('ceramic', x, y + 0.12, 0.16, [[0.02, 0], [0.05, 0.02], [0.03, 0.07], [0.045, 0.1], [0, 0.14]], { tint: 0x6f9a8c, seg: 8 }); }
    b.cyl('metal', 0.3, 5.9, 0, 0.2, 0.7, { tint: 0x8d9290 });
  }, { r: 0.18, h: 9 }, { soft: true });
  d('hydrant', () => { b.lathe('ceramic', 0, 0, 0, [[0, 0], [0.17, 0], [0.17, 0.05], [0.11, 0.07], [0.11, 0.5], [0.15, 0.52], [0.15, 0.56], [0.1, 0.66], [0.03, 0.72], [0.03, 0.77], [0, 0.77]], { tint: 0xc8311f, seg: 14 }); b.cyl('ceramic', 0, 0.36, 0, 0.055, 0.34, { rz: PI / 2, tint: 0xc8311f }); b.cyl('metal', 0, 0.3, 0.12, 0.075, 0.08, { rx: PI / 2, tint: 0xb5b0a0 }); }, { r: 0.18, h: 0.75 }, { soft: true });
  d('meter', () => { b.cyl('metal', 0, 0, 0, 0.03, 1.1, { tint: 0x7b8083 }); b.box('metal', 0, 1.08, 0, 0.15, 0.22, 0.11, { tint: 0x4f6a78, bevel: 0.03 }); b.ball('metal', 0, 1.31, 0, 0.075, { sz: 0.7, tint: 0x4f6a78 }); b.box(DARKGLASS, 0, 1.28, 0.05, 0.09, 0.06, 0.01, { tint: 0x30404a }); }, { r: 0.07, h: 1.35 }, { soft: true });
  d('trash', () => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.box('metal', Math.sin(a) * 0.27, 0.06, Math.cos(a) * 0.27, 0.05, 0.78, 0.015, { yaw: a, tint: 0x2f4a3c, bevel: 0 }); } b.cyl('plain', 0, 0.04, 0, 0.24, 0.72, { tint: 0x1e2221 }); for (const y of [0.1, 0.8]) b.torus('metal', 0, y, 0, 0.28, 0.018, { tint: 0x2f4a3c }); b.lathe('metal', 0, 0.84, 0, [[0.29, 0], [0.24, 0.1], [0.12, 0.13]], { tint: 0x2f4a3c, seg: 16 }); }, { r: 0.3, h: 0.95 }, { soft: true });
  d('bikeRack', () => { for (let i = 0; i < 5; i++) b.tube('metal', [[-1 + i * 0.5, 0, 0], [-1 + i * 0.5, 0.7, 0], [-0.9 + i * 0.5, 0.82, 0], [-0.75 + i * 0.5, 0.82, 0], [-0.65 + i * 0.5, 0.7, 0], [-0.65 + i * 0.5, 0, 0]], 0.022, { tint: 0x9aa0a3, seg: 6 }); }, { w: 2.5, h: 0.8, d: 0.15 }, { soft: true });
  d('bike', () => {
    const f = { tint: 0xffffff, seg: 6 };
    for (const z of [-0.5, 0.5]) { b.torus('leather', 0, 0.34, z, 0.32, 0.022, { rz: PI / 2, tint: 0x222222, seg: 22 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI; b.beam('metal', [0, 0.34 - Math.sin(a) * 0.31, z - Math.cos(a) * 0.31], [0, 0.34 + Math.sin(a) * 0.31, z + Math.cos(a) * 0.31], 0.004, 0.004, { tint: 0xbcc0c2, bevel: 0 }); } }
    for (const [p, q] of [[[0, 0.34, -0.5], [0, 0.32, -0.05]], [[0, 0.32, -0.05], [0, 0.82, -0.2]], [[0, 0.34, -0.5], [0, 0.75, -0.18]], [[0, 0.74, -0.18], [0, 0.78, 0.34]], [[0, 0.32, -0.05], [0, 0.7, 0.36]], [[0, 0.92, 0.3], [0, 0.34, 0.5]]] as [V3, V3][]) b.tube(GLOSS, [p, q], 0.018, f);
    b.tube('metal', [[-0.26, 0.95, 0.2], [-0.2, 0.96, 0.32], [0.2, 0.96, 0.32], [0.26, 0.95, 0.2]], 0.014, { tint: 0x444444, seg: 6 }); b.ball('leather', 0, 0.86, -0.22, 0.09, { sy: 0.35, sz: 1.5, tint: 0x2a2522 });
  }, { w: 0.4, h: 0.9, d: 1.6 }, { soft: true });
  d('planter', () => { b.box('concrete', 0, 0, 0, 1.6, 0.5, 0.7, { tint: 0xd5cfc2, bevel: 0.04 }); b.box('dirt', 0, 0.44, 0, 1.44, 0.08, 0.54, { tint: 0x7a6350 }); for (let i = 0; i < 46; i++) { const x = b.rnd(-0.66, 0.66), z = b.rnd(-0.22, 0.22), h = b.rnd(0.1, 0.3); b.ball('crop', x, 0.52 + h * 0.4, z, 0.1, { tint: 0x4f7d36, lump: 0.4, seg: 6 }); b.ball('plain', x + b.rnd(-0.05, 0.05), 0.58 + h, z, 0.036, { tint: b.pick([0xe2483a, 0xf0c33a, 0xf1ece4, 0xc64f8f, 0xe8812c]), seg: 6 }); } }, { w: 1.6, h: 0.55, d: 0.7 });
  d('parkBench', () => { for (const s of [-1, 1]) { b.tube('metal', [[s * 0.75, 0, 0.25], [s * 0.75, 0.42, 0.22], [s * 0.75, 0.42, -0.18], [s * 0.75, 0.9, -0.3]], 0.025, { tint: 0x26302c }); b.tube('metal', [[s * 0.75, 0, -0.25], [s * 0.75, 0.42, -0.18]], 0.025, { tint: 0x26302c }); b.tube('metal', [[s * 0.75, 0.42, 0.22], [s * 0.75, 0.64, 0.2], [s * 0.75, 0.64, -0.22]], 0.02, { tint: 0x26302c }); } for (let i = 0; i < 4; i++) b.box('planks', 0, 0.43, 0.19 - i * 0.11, 1.75, 0.035, 0.095, { tint: 0xa9764a }); for (let i = 0; i < 3; i++) b.box('planks', 0, 0.56 + i * 0.13, -0.225 - i * 0.033, 1.75, 0.1, 0.03, { tint: 0xa9764a, rx: -0.25 }); }, { w: 1.75, h: 0.47, d: 0.55 }, { soft: true });
  d('trolley', () => {
    const M = { tint: 0xb4babd, bevel: 0 };
    for (let i = 0; i <= 8; i++) { const t = i / 8; for (const s of [-1, 1]) b.beam(CHROME, [s * (0.2 + t * 0.05), 0.48, -0.4 + t * 0.8], [s * (0.22 + t * 0.06), 0.95 + t * 0.06, -0.46 + t * 0.94], 0.008, 0.008, M); b.beam(CHROME, [-0.25, 0.48, -0.4 + t * 0.8], [0.25, 0.48, -0.4 + t * 0.8], 0.008, 0.008, M); }
    for (const y of [0.6, 0.72, 0.84, 0.98]) for (const s of [-1, 1]) b.beam(CHROME, [s * 0.24, y, -0.44], [s * 0.27, y, 0.46], 0.01, 0.01, M);
    for (let i = 0; i < 8; i++) for (const z of [-0.43, 0.45]) b.beam(CHROME, [-0.24 + i * 0.068, 0.48, z * 0.9], [-0.24 + i * 0.068, 0.98, z], 0.008, 0.008, M);
    b.cyl('plain', 0, 1 - 0.27, -0.52, 0.018, 0.54, { rz: PI / 2, tint: 0xc43a2a });
    for (const s of [-1, 1]) { b.beam(CHROME, [s * 0.24, 0.98, -0.52], [s * 0.2, 0.2, -0.38], 0.022, 0.022, M); b.beam(CHROME, [s * 0.2, 0.2, -0.38], [s * 0.2, 0.2, 0.4], 0.022, 0.022, M); for (const z of [-0.36, 0.38]) b.cyl('leather', s * 0.2, 0.045, z, 0.06, 0.03, { rz: PI / 2, tint: 0x2a2a2a }); }
  }, { w: 0.6, h: 1, d: 1 }, { soft: true });
  d('dumpster', () => { b.extrude('rust', [[-0.75, 0.15], [0.7, 0.15], [0.85, 0.5], [0.85, 1.15], [-0.75, 1.35]], 2, 0, 0, 0, { yaw: -PI / 2, tint: 0x4f7a5c, bevel: 0.03 }); for (const s of [-1, 1]) { b.box('plain', s * 0.49, 1.22, 0, 0.96, 0.05, 1.68, { rx: 0.125, tint: 0x26292b }); b.box('rust', s * 1.04, 0.7, 0, 0.1, 0.12, 1.2, { tint: 0x46684f }); } for (let i = 0; i < 5; i++) b.box('rust', -0.8 + i * 0.4, 0.3, 0.79, 0.07, 0.85, 0.06, { tint: 0x46684f, rx: 0.1 }); }, { w: 2.1, h: 1.3, d: 1.7 });
  d('acUnit', () => { b.box('metal', 0, 0, 0, 1.3, 0.95, 1, { tint: 0xb9bdba, bevel: 0.03 }); for (let i = 0; i < 9; i++) b.box('plain', 0, 0.12 + i * 0.085, 0.505, 1.1, 0.03, 0.02, { tint: 0x55595a, bevel: 0 }); b.cyl('plain', 0, 0.95, 0, 0.38, 0.05, { tint: 0x33373a }); for (let i = 0; i < 4; i++) b.torus('metal', 0, 1.01, 0, 0.1 + i * 0.09, 0.008, { tint: 0x8c9192 }); }, { w: 1.3, h: 1, d: 1 });
  d('cone', () => { b.box('plain', 0, 0, 0, 0.36, 0.035, 0.36, { tint: 0xd9541c }); b.lathe('plain', 0, 0.03, 0, [[0.14, 0], [0.095, 0.24]], { tint: 0xe8601f, seg: 14 }); b.lathe('plain', 0, 0.27, 0, [[0.096, 0], [0.07, 0.13]], { tint: 0xf1efe8, seg: 14 }); b.lathe('plain', 0, 0.4, 0, [[0.07, 0], [0.03, 0.22], [0, 0.22]], { tint: 0xe8601f, seg: 14 }); }, { r: 0.16, h: 0.6 }, { soft: true });
  d('pallet', () => { for (const z of [-0.5, 0, 0.5]) b.box('planks', 0, 0, z, 1.2, 0.09, 0.09, { tint: 0xa98b64 }); for (let i = 0; i < 7; i++) b.box('planks', -0.54 + i * 0.18, 0.09, 0, 0.13, 0.022, 1.1, { tint: 0xb3946b, vary: 0.15, grain: 'z' }); }, { w: 1.2, h: 0.12, d: 1.1 });
  // field bin heaped with fruit
  d('appleBin', () => {
    for (const [x, z, y] of [[0, 1, 0], [0, -1, PI], [1, 0, PI / 2], [-1, 0, -PI / 2]]) b.local(x * 0.58, 0, z * 0.58, y, () => { for (let i = 0; i < 4; i++) b.box('planks', 0, 0.1 + i * 0.17, 0, 1.2, 0.155, 0.03, { tint: 0xb39066, vary: 0.15 }); for (const s of [-1, 1]) b.box('planks', s * 0.5, 0, 0.03, 0.09, 0.78, 0.03, { tint: 0x96744d }); });
    b.box('planks', 0, 0.62, 0, 1.14, 0.03, 1.14, { tint: 0x5c1b12 });
    for (let i = 0; i < 90; i++) { const x = b.rnd(-0.51, 0.51), z = b.rnd(-0.51, 0.51), r = Math.hypot(x, z); b.ball('ceramic', x, 0.72 + Math.max(0, 0.17 - r * 0.28) + b.rnd(-0.02, 0.02), z, 0.052, { tint: b.pick([0xb3201a, 0xc73324, 0xa51a18, 0xd0482c, 0xc9a638]), seg: 7, sy: 0.92 }); }
  }, { w: 1.2, h: 0.8, d: 1.2 });
}
