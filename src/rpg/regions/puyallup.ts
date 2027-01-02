import type { Ctx } from '../core/types';
import { Builder, buildShrine, glow, type V3 } from './kit/build';
import { billboard, poster } from './b/art';
import { CHROME, Fires, PI, TAU, drape } from './b/common';
import { buildManor } from './b/manor';
import { defineThings } from './b/things';
import { plant } from './forest';

/** Apple country: downtown, the fair, the orchards, the creamery and Hwang Manor with its boss court. */
export function buildPuyallup(ctx: Ctx): void {
  const b = new Builder(ctx, 'puyallup');
  const fires = new Fires(b);
  defineThings(b);
  buildShrine(b, ctx, 'shrine_puyallup');
  downtown(b, ctx);
  fairground(b, ctx);
  orchard(b, ctx);
  ciderMill(b, ctx);
  creamery(b, ctx);
  buildManor(b, ctx, fires);
  b.finish();
  fires.finish(ctx, 'puyallup');
}

/* ───────── downtown ───────── */
/** Main Street's centre line. */
const roadZ = (x: number) => (x <= 420 ? 115 + (x - 420) * 0.125 : 115 - (x - 420) * 0.1875);

interface Shop { name: string; sub?: string; w: number; h: number; mat: 'brickRed' | 'brickWhite' | 'paint' | 'plaster'; tint?: number; door: number; awning?: [number, number]; bg?: string; open?: boolean }

/** A two-storey storefront facing +Z, 9 m deep, on flat ground. */
function storefront(b: Builder, s: Shop) {
  const { w, h } = s, D = 9;
  b.box('concrete', 0, -0.4, 0, w + 0.2, 0.46, D + 0.2, { solid: true, tint: 0xbdb7aa });
  const win = Math.min(3.2, (w - 3) / 2), wx = 0.9 + win / 2;
  b.room({ y: 0.06, w, d: D, h, mat: s.mat, tint: s.tint, inner: 'plaster', front: [
    s.open ? { kind: 'open', w: 1.5, h: 2.4 } : { kind: 'door', w: 1.2, h: 2.4, tint: s.door },
    { kind: 'window', at: -wx, w: win, h: 1.9, y: 0.6, panes: [3, 1], frameTint: s.door },
    { kind: 'window', at: wx, w: win, h: 1.9, y: 0.6, panes: [3, 1], frameTint: s.door },
  ] });
  // upper windows, cornice and flat roof
  const n = Math.max(2, Math.floor(w / 3));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5), f = D / 2 + 0.04;
    b.box('paint', x, h - 2.15, f, 1.25, 1.55, 0.1, { tint: 0xe8e0d0 });
    b.box('window', x, h - 2.05, f + 0.04, 1.05, 1.35, 0.06, { tint: b.rnd() < 0.5 ? 0xffe0a0 : 0x8aa0b0 });
    b.box('paint', x, h - 2.05, f + 0.08, 0.05, 1.35, 0.03, { tint: 0xe8e0d0 });
    b.box('paint', x, h - 1.4, f + 0.08, 1.05, 0.05, 0.03, { tint: 0xe8e0d0 });
    b.box('stone', x, h - 2.25, f + 0.06, 1.4, 0.1, 0.2, { tint: 0xcfc8bb });
  }
  b.box('concrete', 0, h + 0.06, 0, w - 0.3, 0.16, D - 0.3, { tint: 0x66625c, solid: true });
  b.box('stone', 0, h + 0.05, D / 2, w + 0.35, 0.28, 0.45, { tint: 0xd8d0c0 });
  b.box(s.mat, 0, h + 0.33, D / 2 - 0.08, w, 0.75, 0.3, { tint: s.tint });
  b.box('stone', 0, h + 1.08, D / 2 - 0.08, w + 0.2, 0.12, 0.42, { tint: 0xd8d0c0 });
  for (const x of [-w / 2 + 0.14, w / 2 - 0.14]) b.box('stone', x, 0, D / 2 + 0.06, 0.34, h + 0.1, 0.18, { tint: 0xcfc8bb });
  b.sign({ x: 0, y: 3.35, z: D / 2 + 0.17, w: Math.min(w - 1.2, 6.5), h: 0.85, text: s.name, sub: s.sub, bg: s.bg ?? '#2f3d33', fg: '#f4e8cc', lit: true, board: 'wood' });
  if (s.awning) b.awning(0, 2.85, D / 2 + 0.16, w - 1, 1.5, 0.55, { a: s.awning[0], b: s.awning[1], poles: false });
  b.box('metal', w * 0.2, h + 0.2, -1.5, 1.2, 0.7, 1, { tint: 0xa8aca8 });
}

function diner(b: Builder) {
  const f = 0.07;
  for (const x of [-3.6, 3.6]) for (const z of [-1.2, 1.6]) {
    b.prop('table', x, f, z, { scale: 0.75 });
    for (const s of [-1, 1]) b.prop('bench', x, f, z + s * 0.85, { yaw: s > 0 ? PI : 0, scale: 0.75, tint: 0xc8402f });
    b.prop('plate', x - 0.2, f + 0.58, z); b.prop('mug', x + 0.25, f + 0.58, z + 0.1, { tint: 0xf2ead8 });
  }
  b.box('planks', 0, f, -2.6, 6, 1.05, 0.7, { tint: 0x8c4a38, solid: true });
  b.box(CHROME, 0, f + 1.05, -2.6, 6.2, 0.07, 0.85, { tint: 0xd6dadd });
  for (let i = -2; i <= 2; i++) { b.cyl(CHROME, i * 1.1, f, -1.75, 0.04, 0.6); b.cyl('leather', i * 1.1, f + 0.6, -1.75, 0.2, 0.1, { tint: 0xc8402f }); }
  b.prop('pie', -1.6, f + 1.12, -2.6); b.prop('pie', 1.9, f + 1.12, -2.6); b.prop('cloche', 0.2, f + 1.12, -2.6, { scale: 0.6 });
  b.prop('stove', 2, f, -3.9); b.prop('shelf', -2, f, -4.15);
  b.sign({ x: 0, y: 2.6, z: -4.33, w: 3.4, h: 1, text: 'PIE 2 TRUFFLES', sub: 'no tofu. house rule. HIS house rule.' });
  for (const x of [-3, 3]) b.light(x, 3.1, 0, { color: 0xffd9a0, intensity: 12, dist: 9, always: true });
}

/** One sesame bun after another out front; behind the counter, everything in the building is made of silicone. */
function theodores(b: Builder) {
  const f = 0.07, G1 = 0x5fd0bd, MOLD = [0x5fd0bd, 0xff8ab0, 0xf2c84a, 0x8a7ae8, 0xe8e4d8];
  b.box('tile', 0, f, 0, 11.4, 0.012, 8.4, { tint: 0xe8dcc0 });
  b.near(40, () => { for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) b.box('tile', -4.9 + i * 1.4, f + 0.01, -3.5 + k * 1.4, 1.38, 0.006, 1.38, { tint: 0x5f7a3a }); });
  const burger = (x: number, y: number, z: number, s = 1) => b.local(x, y, z, 0, () => {
    b.cyl('ceramic', 0, 0, 0, 0.2 * s, 0.015, { tint: 0xf0ece0 }); b.cyl('plaster', 0, 0.02, 0, 0.11 * s, 0.035 * s, { tint: 0xc8863e }); b.cyl('leather', 0, 0.055 * s, 0, 0.118 * s, 0.03 * s, { tint: 0x5a3220 });
    b.box('plain', 0, 0.088 * s, 0, 0.2 * s, 0.008, 0.2 * s, { tint: 0xf0b030, yaw: 0.4 }); b.cyl('plain', 0, 0.096 * s, 0, 0.125 * s, 0.012 * s, { tint: 0x7ab84a });
    b.ball('plaster', 0, 0.108 * s, 0, 0.118 * s, { tint: 0xd08a3a, sy: 0.62 }); for (let i = 0; i < 9; i++) b.ball('plain', Math.sin(i * 2.4) * 0.07 * s, 0.168 * s, Math.cos(i * 2.4) * 0.07 * s, 0.007 * s, { tint: 0xfff0cc, seg: 6 });
  });
  for (const x of [-3.9, 3.9]) { b.prop('table', x, f, 1.9, { scale: 0.75 }); for (const s of [-1, 1]) b.prop('bench', x, f, 1.9 + s * 0.85, { yaw: s > 0 ? PI : 0, scale: 0.75, tint: 0x5f7a3a }); b.near(25, () => burger(x + 0.2, f + 0.58, 1.9)); }
  // the counter, and the grill behind it
  b.box('planks', 0, f, -1, 6.6, 1.02, 0.7, { tint: 0x6a5030, solid: true }); b.box(CHROME, 0, f + 1.02, -1, 6.8, 0.06, 0.85, { tint: 0xd6dadd });
  b.near(28, () => { for (const x of [-2.4, -1.7, 1.9]) burger(x, f + 1.08, -1, 1.1); });
  b.prop('stove', -3.9, f, -3.6);
  // molds: a wall of them, a vat, and the things he has poured "to see"
  b.box('planks', 1.4, f, -3.9, 6.6, 0.95, 0.7, { tint: 0x8a6a4a, solid: true });
  b.near(30, () => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const x = -1.5 + i * 0.72, y = f + 1.35 + r * 0.55, t = MOLD[(i * 2 + r) % 5]; b.box('plaster', x, y, -4.28, 0.58, 0.42, 0.06, { tint: t, bevel: 0.03 }); for (const q of [-0.15, 0, 0.15]) b.cyl('plaster', x + q, y + 0.2, -4.24, 0.055, 0.02, { rx: PI / 2, tint: 0x3a3a3a, seg: [3, 4, 5, 6, 18][(i + r) % 5] }); }
    // silicone hammer, silicone bust of himself, silicone hammer again
    b.cyl('plaster', -0.9, f + 0.95, -3.85, 0.035, 0.5, { tint: G1 }); b.box('plaster', -0.9, f + 1.4, -3.85, 0.3, 0.14, 0.14, { tint: G1, bevel: 0.04 });
    b.ball('plaster', 0.3, f + 1.15, -3.85, 0.17, { tint: 0xff8ab0, sx: 1.25 }); for (const s of [-1, 1]) b.ball('plaster', 0.3 + s * 0.13, f + 1.31, -3.85, 0.055, { tint: 0xff8ab0, seg: 10 }); b.cyl('plaster', 0.3, f + 0.95, -3.85, 0.1, 0.1, { tint: 0xff8ab0 });
    b.ball('plaster', 1.3, f + 1.02, -3.8, 0.13, { tint: 0xf2c84a, sx: 1.6, sy: 0.7 }); b.poly('plaster', [[1.5, f + 1.04, -3.8], [1.66, f + 1.16, -3.8], [1.66, f + 0.95, -3.8]], { tint: 0xf2c84a, back: true });
  });
  b.cyl('metal', 4.3, f, -2.6, 0.62, 1.1, { tint: 0xb8bcc0, solid: true }); b.cyl('plaster', 4.3, f + 1.06, -2.6, 0.56, 0.06, { tint: G1 }); b.beam('wood', [4.3, f + 1, -2.6], [4.65, f + 2, -2.4], 0.05, 0.05, { tint: 0x9a744f });
  b.sign({ x: -3.6, y: f + 2.5, z: -4.33, w: 2.6, h: 1, text: 'BURGER', sub: 'that is the menu', bg: '#3f5a2c', fg: '#ffe9b0' });
  b.sign({ x: 4.6, y: f + 2.3, z: -4.33, w: 1.7, h: 0.9, text: 'WET', sub: 'do not touch. you touched it', bg: '#1f6a5c', fg: '#e8fff8' });
  for (const x of [-3, 3]) b.light(x, 3.1, 0, { color: 0xffd9a0, intensity: 12, dist: 9, always: true });
}

function downtown(b: Builder, ctx: Ctx) {
  ctx.world.clear(420, 112, 66);
  // pavements follow the street
  for (const side of [-1, 1]) {
    const pts = [362, 390, 418].map((x): [number, number] => [x, roadZ(x) + side * 7.6]);
    const east = [side < 0 ? 429 : 434, 460, 481].map((x): [number, number] => [x, roadZ(x) + side * 7.6]);
    b.at(0, 0, 0, () => { drape(b, { id: 'concrete', repeat: 0.5 }, pts, 5.6, 0.07, { tint: 0xc9c3b5 }); drape(b, { id: 'concrete', repeat: 0.5 }, east, 5.6, 0.07, { tint: 0xc9c3b5 }); }, 0);
  }
  const put = (x: number, north: boolean, off: number, fn: () => void) => {
    const slope = x <= 420 ? -0.124 : 0.185;
    b.at(x, roadZ(x) + (north ? -off : off), north ? slope : PI + slope, fn);
  };
  put(378, true, 16, () => storefront(b, { name: 'HAMMER & SCYTHE HARDWARE', sub: 'no the other kind · nails, mostly', w: 12, h: 6.2, mat: 'brickRed', door: 0x2f4a5a, awning: [0x2f4a5a, 0xe8e0d0] }));
  put(395, true, 16, () => storefront(b, { name: 'CORE VALUES APPLES', sub: 'est. before him', w: 11, h: 5.6, mat: 'paint', tint: 0xe4d2ac, door: 0x8c2f22, awning: [0x8c2f22, 0xe8d8b0], bg: '#7a2a1e' }));
  put(409, true, 16, () => storefront(b, { name: 'PUYALLUP PHARMACY', sub: 'antacids SOLD OUT', w: 10.5, h: 6, mat: 'brickWhite', door: 0x3a5c48 }));
  put(440, true, 16, () => {
    storefront(b, { name: 'FIRST BITE SAVINGS BANK', sub: 'your snacks are FDIC insured', w: 13, h: 7, mat: 'brickWhite', tint: 0xe8e0cc, door: 0x4a3626 });
    for (const x of [-5.6, -3.9, 3.9, 5.6]) { b.cyl('marble', x, 0, 5.6, 0.28, 4.4, { seg: 14 }); b.box('marble', x, 4.4, 5.6, 0.75, 0.25, 0.75); b.solidCyl(x, 0, 5.6, 0.3, 4.4); }
    b.box('stone', 0, 4.65, 5.2, 12.6, 0.5, 1.6, { tint: 0xd8d0c0 });
  });
  put(457, true, 16, () => storefront(b, { name: 'HAIR TODAY BARBERS', sub: 'one style: his', w: 11, h: 5.6, mat: 'brickRed', tint: 0xd8a890, door: 0x8c2f22, awning: [0xc8402f, 0xf2ead8] }));
  put(381, false, 16, () => { storefront(b, { name: 'THE BOTTOMLESS CUP DINER', sub: 'open · booth by the window is HIS', w: 12, h: 5.4, mat: 'paint', tint: 0x9cc4bc, door: 0x8c2f22, awning: [0xc8402f, 0xf2ead8], open: true, bg: '#8c2f22' }); diner(b); });
  put(404, false, 19, () => {
    // town hall: steps, columns, pediment and a clock that is always at lunch
    b.box('stone', 0, -0.5, 0, 15, 1.25, 9.4, { solid: true, tint: 0xc9c2b2 });
    b.stairs('stone', 0, 0, 6, 8, 0.75, 1.3, { tint: 0xc9c2b2 });
    b.room({ y: 0.75, w: 13.6, d: 7.6, h: 5.4, mat: 'brickWhite', front: [{ kind: 'door', w: 2, h: 3, tint: 0x4a2a1c, arch: true }, { kind: 'window', at: -4.4, w: 1.3, h: 2.4, y: 1, panes: [2, 3] }, { kind: 'window', at: 4.4, w: 1.3, h: 2.4, y: 1, panes: [2, 3] }], left: [{ kind: 'window', w: 1.3, h: 2.4, y: 1, panes: [2, 3] }], right: [{ kind: 'window', w: 1.3, h: 2.4, y: 1, panes: [2, 3] }] });
    for (const x of [-5.4, -2.2, 2.2, 5.4]) { b.cyl('marble', x, 0.75, 4.4, 0.32, 4.9, { seg: 14, r2: 0.27 }); b.solidCyl(x, 0.75, 4.4, 0.34, 4.9); }
    b.box('stone', 0, 5.65, 2.8, 12.4, 0.55, 3.8, { tint: 0xd8d0c0 });
    b.gableRoof({ y: 6.2, w: 14, d: 9, h: 2.2, mat: 'shingle', tint: 0x6a5a52 });
    b.box('brickWhite', 0, 7.6, 0, 3, 3.4, 3); b.hipRoof({ y: 11, w: 3, d: 3, h: 1.8, over: 0.35, mat: 'roofTile', tint: 0x7a3a2a });
    b.cyl('ceramic', 0, 9.3, 1.52, 0.95, 0.08, { rx: PI / 2, tint: 0xf4f0e4, seg: 24 });
    b.box('plain', 0, 9.75, 1.6, 0.07, 0.65, 0.03, { tint: 0x111111 }); b.box('plain', 0.02, 9.74, 1.62, 0.5, 0.07, 0.03, { tint: 0x111111 });
    b.sign({ x: 0, y: 5.95, z: 4.75, w: 7, h: 0.5, text: 'PUYALLUP TOWN HALL', sub: 'all complaints will be eaten', board: 'stone', bg: '#d8d0c0', fg: '#3a2a20' });
    for (const x of [-3.3, 2.4]) b.flag(x, 3.6, 4.8, 0.9, 1.5, 0xe07a1e, {});
    b.prop('allenStone', 7, 0, 7);
    b.sign({ x: 7, y: 0.5, z: 7.6, w: 1.4, h: 0.35, text: 'OUR BELOVED', sub: '(carved by court order)' });
  });
  put(447, false, 16, () => { storefront(b, { name: "THEODORE'S", sub: 'burgers in the front · molds in the back', w: 12, h: 5.8, mat: 'brickRed', door: 0x4a5a2a, awning: [0x5f7a3a, 0xe8e0d0], open: true, bg: '#3f5a2c' }); theodores(b); });
  put(464, false, 16, () => storefront(b, { name: 'PICTURE HOUSE', sub: 'now showing: HE EATS 3', w: 13, h: 7, mat: 'plaster', tint: 0xd8b89a, door: 0x4a1a1a, bg: '#4a1a1a' }));

  // street furniture
  b.at(0, 0, 0, () => {
    for (const [i, x] of [368, 386, 400, 414, 432, 450, 468].entries()) {
      for (const s of [-1, 1]) {
        if ((s > 0 && (x === 414 || x === 432)) || (x === 386 && s < 0)) continue;
        const z = roadZ(x) + s * 5.4;
        b.prop('streetLamp', x, b.gy(x, z), z);
        if ((i + (s > 0 ? 1 : 0)) % 2 === 0) b.light(x, 20, z, { color: 0xffc271, intensity: 22, dist: 15 });
      }
    }
    for (const [x, s, t] of [[374, -1, 0xa8402f], [399, -1, 0x3f6f88], [446, -1, 0xe8e0d0], [392, 1, 0x5f7a3a], [461, 1, 0xc9882f]] as const) {
      const z = roadZ(x) + s * 3.1;
      b.prop(t === 0xe8e0d0 ? 'sedan' : 'pickup', x, b.gy(x, z), z, { yaw: x <= 420 ? PI / 2 - 0.124 : PI / 2 + 0.185, tint: t });
    }
    for (const [n, x, s] of [['hydrant', 372, 1], ['meter', 396, -1], ['meter', 443, -1], ['trash', 411, -1], ['trash', 455, 1], ['parkBench', 402, -1], ['parkBench', 470, -1], ['planter', 389, -1], ['planter', 434.6, 1], ['bikeRack', 449, -1]] as const) {
      const z = roadZ(x) + s * 9.6;
      b.prop(n, x, b.gy(x, z), z, { yaw: s > 0 ? PI : 0 });
    }
    b.prop('parkBench', 440.35, b.gy(440.35, 119.72), 119.72, { yaw: PI + 0.185 });
    for (const x of [366, 395, 428, 462]) { const z = roadZ(x) - 10.4; b.prop('telegraph', x, b.gy(x, z) , z, { yaw: PI / 2 }); }
    b.bunting([398, 21.4, roadZ(398) - 10], [398, 21.4, roadZ(398) + 10], 0.9, [0xe07a1e, 0xf2ead8]);
    b.bunting([450, 21.4, roadZ(450) - 10], [450, 21.4, roadZ(450) + 10], 0.9, [0xe07a1e, 0xf2ead8]);
  }, 0);

  // welcome signs and billboards
  const board = (x: number, z: number, yaw: number, paint: ReturnType<typeof billboard>, w = 8, h = 3.6, y = 3.6) => b.at(x, z, yaw, () => {
    b.sign({ x: 0, y, z: 0, w, h, text: '', paint, res: 110, lit: true, board: 'wood' });
    for (const s of [-1, 1]) { b.box('wood', s * (w / 2 - 0.7), -0.5, -0.15, 0.24, y + 0.6, 0.24, { tint: 0x6a5040 }); b.solidBox(s * (w / 2 - 0.7), 0, -0.15, 0.3, y, 0.3); }
  });
  b.at(346, 97, -PI / 2, () => { b.sign({ x: 0, y: 2.2, z: 0, w: 5.4, h: 1.7, text: 'WELCOME TO PUYALLUP', sub: '— HWANG TERRITORY — pop. 4,000 (and one appetite)', bg: '#c85a14', fg: '#fff4dc', posts: true, double: true, lit: true }); b.solidBox(0, 0, 0, 4.6, 2, 0.2); });
  board(356, 122, -PI / 2 + 0.45, billboard('SHARE YOUR', 'LUNCH. WITH ME.', 'A message from your neighbour, A. B. Hwang'));
  board(447, 42, 0.25, billboard('TOFU IS A', 'RUMOUR', 'Report sightings to the Manor', ['#d8e4c0', '#c4d4a8', '#2f4a28'], 'stern'), 8, 3.6, 3.2);
  board(520, 111, -PI / 2, billboard('VOTE HWANG', 'OR SNACK', 'Mayor of Apetite (write-in, self-written)', undefined, 'bite'));
  for (const [x, s, top, bot] of [[388, -1, 'HAVE YOU SEEN', 'MY SANDWICH'], [430, -1, 'APPLE TAX', 'IS LOVE'], [470, 1, 'NO SHARING', 'NO TOFU']] as const) {
    b.at(x, roadZ(x) + s * 9, s < 0 ? 0.4 : PI - 0.4, () => {
      b.box('wood', 0, -0.3, 0, 0.14, 3, 0.14, { tint: 0x6a5040 });
      b.sign({ x: 0, y: 1.9, z: 0.1, w: 1.1, h: 1.5, text: '', paint: poster(top, bot), res: 200 });
    });
  }

  // the water tower
  b.at(372, 78, 0.4, () => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + PI / 4, x = Math.sin(a), z = Math.cos(a);
      b.beam('metal', [x * 4.2, -0.4, z * 4.2], [x * 2.8, 13, z * 2.8], 0.28, 0.28, { tint: 0x8a9490 });
      b.solidCyl(x * 4.1, 0, z * 4.1, 0.3, 6);
      const c = a + PI / 2, x2 = Math.sin(c), z2 = Math.cos(c);
      for (const [y0, y1] of [[1, 6.5], [6.5, 12]]) { b.tube('metal', [[x * (4.1 - y0 * 0.1), y0, z * (4.1 - y0 * 0.1)], [x2 * (4.1 - y1 * 0.1), y1, z2 * (4.1 - y1 * 0.1)]], 0.05, { tint: 0x6a726e }); b.tube('metal', [[x2 * (4.1 - y0 * 0.1), y0, z2 * (4.1 - y0 * 0.1)], [x * (4.1 - y1 * 0.1), y1, z * (4.1 - y1 * 0.1)]], 0.05, { tint: 0x6a726e }); }
    }
    b.lathe('metal', 0, 12.4, 0, [[0, 0], [2.2, 0.25], [3.6, 1.3], [3.7, 4.6], [2.6, 5.7], [0.5, 6.6], [0.15, 7.1], [0, 7.1]], { tint: 0xd9e0dc, seg: 28 });
    for (const y of [13.9, 17]) b.torus('metal', 0, y, 0, 3.72, 0.07, { tint: 0x9aa4a0, seg: 30 });
    b.cyl('metal', 0, 0, 0, 0.3, 12.6, { tint: 0x8a9490 });
    for (const yaw of [0, PI]) b.sign({ x: Math.sin(yaw) * 3.78, y: 15.4, z: Math.cos(yaw) * 3.78, yaw, w: 5, h: 1.5, text: 'PUYALLUP', sub: 'home of the apple (most of it eaten)', bg: '#d9e0dc', fg: '#a5260f', board: false });
    b.ball(glow(ctx, 0xff3020, 6, 1), 0, 19.65, 0, 0.18);
  });
}

/* ───────── the fairground ───────── */
function ferrisWheel(b: Builder, ctx: Ctx) {
  b.at(470, 262, PI, () => {
    const R = 10.5, HUB = 12.4, N = 12;
    for (const z of [-1.7, 1.7]) for (const s of [-1, 1]) {
      b.beam('metal', [s * 6.5, -0.3, z], [0, HUB, z * 0.75], 0.42, 0.42, { tint: 0xe8e0d0 });
      b.solidCyl(s * 6.4, 0, z, 0.35, 4);
      b.box('concrete', s * 6.5, -0.3, z, 1.2, 0.6, 1.2, { solid: true });
    }
    b.cyl('metal', 0, HUB - 1.6, 0, 0.4, 3.2, { rx: PI / 2, tint: 0x8a2f22 });
    const wheel = b.moving(0, HUB, 0, 0, () => {
      for (const z of [-0.75, 0.75]) {
        b.torus('metal', 0, 0, z, R, 0.13, { rx: PI / 2, tint: 0xd8463a, seg: 64 });
        b.torus('metal', 0, 0, z, R * 0.55, 0.07, { rx: PI / 2, tint: 0xf2ead8, seg: 48 });
        for (let i = 0; i < N; i++) { const a = (i / N) * TAU; b.tube('metal', [[0, 0, z], [Math.cos(a) * R, Math.sin(a) * R, z]], 0.07, { tint: 0xf2ead8 }); }
      }
      const bulbs = [glow(ctx, 0xffd060, 7, 0.6), glow(ctx, 0xff5a3a, 7, 0.6), glow(ctx, 0x60c8ff, 7, 0.6)];
      b.noShadow(() => { for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; b.ball(bulbs[i % 3], Math.cos(a) * R, Math.sin(a) * R, 0.92, 0.11, { seg: 6 }); } });
      for (let i = 0; i < N; i++) { const a = (i / N) * TAU; b.cyl('metal', Math.cos(a) * R, Math.sin(a) * R - 0.85, 0, 0.07, 1.7, { rx: PI / 2, tint: 0x55504a }); }
    });
    const tints = [0xd8463a, 0xf1c84b, 0x4c8fb8, 0x6f9a4c];
    const cars = Array.from({ length: N }, (_, i) => b.moving(0, HUB, 0, 0, () => {
      const t = tints[i % 4];
      b.tube('metal', [[-0.75, -1.15, 0], [0, 0, 0], [0.75, -1.15, 0]], 0.04, { tint: 0x8a8680 });
      b.box('paint', 0, -2.35, 0, 1.6, 0.12, 1.1, { tint: t });
      for (const s of [-1, 1]) { b.box('paint', 0, -2.23, s * 0.52, 1.6, 0.6, 0.07, { tint: t }); b.box('paint', s * 0.77, -2.23, 0, 0.07, 0.6, 1.1, { tint: t }); }
      b.lathe('paint', 0, -1.2, 0, [[0.95, 0], [0.7, 0.22], [0, 0.36]], { tint: t, seg: 14 });
    }));
    let ang = 0;
    const place = () => cars.forEach((c, i) => { const a = ang + (i / N) * TAU; c.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); });
    place();
    b.tick((dt) => { ang += dt * 0.11; wheel.rotation.z = ang; place(); });
    b.fence([[-8, 4], [8, 4], [8, -4], [-8, -4]], { style: 'rail', h: 0.9 });
    b.sign({ x: 0, y: 1.6, z: 4.2, w: 4, h: 0.9, text: 'THE BIG DIGESTER', sub: 'closed during lunch (always)', posts: true, lit: true });
    b.light(0, 6, 3, { color: 0xffc060, intensity: 40, dist: 22 });
  });
}

function carousel(b: Builder, ctx: Ctx) {
  b.at(436, 250, 0, () => {
    b.cyl('planks', 0, -0.2, 0, 5.4, 0.45, { seg: 24, tint: 0xa8804c });
    b.solidCyl(0, -0.2, 0, 5.4, 0.45);
    b.cyl('paint', 0, 0.2, 0, 0.9, 4, { tint: 0xe8d8b0, seg: 16 }); b.solidCyl(0, 0, 0, 0.95, 4);
    const spin = b.moving(0, 0, 0, 0, () => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU, x = Math.sin(a) * 4, z = Math.cos(a) * 4;
        b.cyl('gold', x, 0.25, z, 0.045, 3.4);
        // a rocking-horse apple pig to ride
        b.local(x, 1.15 + Math.sin(i * 2.2) * 0.3, z, a + PI / 2, () => {
          const t = [0xf08a8a, 0xd8463a, 0xf1c84b, 0x8fb86a][i % 4];
          b.ball('ceramic', 0, 0, 0, 0.36, { sz: 1.5, tint: t }); b.ball('ceramic', 0, 0.22, 0.55, 0.26, { tint: t }); b.ball('ceramic', 0, 0.17, 0.8, 0.1, { tint: 0xf4b0a8 });
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('ceramic', sx * 0.2, -0.55, sz * 0.3, 0.07, 0.35, { tint: t });
        });
      }
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU, c = ((i + 1) / 20) * TAU;
        b.poly('cloth', [[0, 5.3, 0], [Math.sin(a) * 5.5, 3.65, Math.cos(a) * 5.5], [Math.sin(c) * 5.5, 3.65, Math.cos(c) * 5.5]], { tint: i % 2 ? 0xf2ead8 : 0xc8402f, back: true, sways: [0, 0, 0] });
      }
      b.torus('gold', 0, 3.65, 0, 5.5, 0.09, { seg: 40 });
      const bulb = glow(ctx, 0xffd070, 7, 0.6);
      b.noShadow(() => { for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; b.ball(bulb, Math.sin(a) * 5.52, 3.5, Math.cos(a) * 5.52, 0.08, { seg: 6 }); } });
      b.ball('gold', 0, 5.5, 0, 0.3);
    });
    b.tick((dt) => { spin.rotation.y += dt * 0.35; });
    b.light(0, 3, 0, { color: 0xffc060, intensity: 28, dist: 14 });
  });
}

function fairground(b: Builder, ctx: Ctx) {
  ctx.world.clear(455, 240, 46);
  ferrisWheel(b, ctx);
  carousel(b, ctx);
  b.at(455, 235, 0, () => {
    b.patch(0, 6, 44, 40, { mat: 'path', lift: 0.03 });
    const stall = (x: number, z: number, yaw: number, name: string, sub: string, t: number, goods: () => void) => b.local(x, 0, z, yaw, () => {
      b.box('planks', 0, 0, 0.5, 2.8, 0.95, 0.7, { tint: 0xa8804c, solid: true });
      b.box('planks', 0, 0.95, 0.5, 3, 0.08, 0.9, { tint: 0xc49a66 });
      for (const sx of [-1.45, 1.45]) for (const sz of [-0.9, 0.9]) b.box('wood', sx, 0, sz, 0.1, 2.7, 0.1, { tint: 0x8a6a4a });
      b.awning(0, 2.75, -0.95, 3.2, 2.2, 0.35, { a: t, b: 0xf2ead8, poles: false });
      b.sign({ x: 0, y: 2.85, z: 1.25, w: 2.8, h: 0.55, text: name, sub, lit: true });
      goods();
      b.prop('crate', -1, 0, -0.7); b.prop('sack', 1, 0, -0.75);
      b.light(0, 2.1, 0.2, { color: 0xffc46b, intensity: 9, dist: 7 });
    });
    stall(-12, -6, PI / 2, 'PIE TOSS', 'he catches every one', 0xc8402f, () => { for (let i = 0; i < 4; i++) b.prop('pie', -0.9 + i * 0.6, 1.03, 0.5); });
    stall(-12, 3, PI / 2, 'CANDY APPLES', '1 truffle · 2 for his tax', 0x8c2f6a, () => { for (let i = 0; i < 8; i++) { const x = -1 + i * 0.28; b.ball('ceramic', x, 1.1, 0.5, 0.075, { tint: 0xb81818 }); b.cyl('wood', x, 1.15, 0.5, 0.01, 0.16); } });
    stall(12, -6, -PI / 2, 'GUESS HIS WEIGHT', 'nobody has survived guessing', 0x3f6f88, () => { b.prop('jar', -0.5, 1.03, 0.5, { scale: 1.6 }); b.prop('book', 0.4, 1.03, 0.5); });
    stall(12, 3, -PI / 2, 'CIDER', 'pressed today, guarded always', 0x5f7a3a, () => { for (let i = 0; i < 5; i++) b.prop('bottle', -0.8 + i * 0.4, 1.03, 0.5, { tint: 0xc9882f }); });
    // hay maze corner, picnic tables and the strength tester
    for (let i = 0; i < 7; i++) b.prop('hay', -18 + i * 1.15, 0, 14);
    for (let i = 0; i < 4; i++) b.prop('hay', -18, 0, 10 + i * 1.15, { yaw: PI / 2 });
    b.prop('hay', -18, 0.46, 13.9); b.prop('pumpkin', -16.9, 0.46, 14, { solid: false });
    for (const [x, z] of [[10, 12], [14, 15], [8, 16]]) { b.prop('table', x, 0, z); b.prop('bench', x, 0, z - 0.85); b.prop('bench', x, 0, z + 0.85, { yaw: PI }); b.prop('appleBasket', x + 0.3, 0.76, z, { solid: false }); }
    b.box('paint', 17, 0, -10, 0.7, 6, 0.3, { tint: 0xe8d8b0, solid: true });
    for (let i = 0; i < 9; i++) b.box('paint', 17, 0.9 + i * 0.52, -9.83, 0.55, 0.3, 0.06, { tint: [0x6f9a4c, 0xf1c84b, 0xd8463a][Math.floor(i / 3)] });
    b.cyl('gold', 17, 6, -10, 0.45, 0.4, { r2: 0.1 }); b.box('wood', 17, 0, -9, 1, 0.3, 0.8, { solid: true });
    b.sign({ x: 17, y: 6.9, z: -10, w: 2.4, h: 0.6, text: 'RING THE DINNER BELL', lit: true });
    const posts: V3[] = [[-9, 4.2, -12], [9, 4.2, -12], [15, 4.2, 9], [0, 4.2, 20], [-15, 4.2, 9]];
    for (const p of posts) { b.cyl('wood', p[0], -0.2, p[2], 0.09, 4.5, { tint: 0x8a6a4a }); b.solidCyl(p[0], 0, p[2], 0.1, 4); }
    posts.forEach((p, i) => b.stringLights(p, posts[(i + 1) % posts.length], 0.8, 1));
    b.bunting(posts[0], posts[1], 0.5);
  });
  // entrance arch over the road and a rail fence round the field
  b.at(447, 200, 0.23, () => {
    for (const s of [-1, 1]) { b.box('paint', s * 4.6, -0.3, 0, 0.7, 5.5, 0.7, { tint: 0xc8402f, solid: true }); b.ball('gold', s * 4.6, 5.55, 0, 0.4); }
    b.sign({ x: 0, y: 5, z: 0, w: 8.4, h: 1.3, text: 'HARVEST FAIR', sub: 'entry: one snack (surrendered)', bg: '#8c2f22', fg: '#f8e8c0', double: true, lit: true, board: 'wood' });
    const bulb = glow(b.ctx, 0xffd070, 7, 0.6);
    for (let i = 0; i <= 16; i++) b.ball(bulb, -4.2 + i * 0.525, 5.85, 0, 0.09, { seg: 6 });
  });
  b.at(0, 0, 0, () => {
    b.fence([[442, 201], [418, 205], [413, 245], [424, 272], [450, 280], [490, 276], [497, 235], [490, 205], [453, 199]], { style: 'picket', h: 1 });
  }, 0);
}

/* ───────── orchards ───────── */
function orchard(b: Builder, ctx: Ctx) {
  const keep: [number, number, number][] = [
    [545, 62, 5], [578, 38, 6], [548, 30, 4], [534, 46, 3.5], [542, 16, 3.5], [560, 38, 3.5], [568, 20, 3.5], [577, 39, 3.5], [596, 34, 13],
    [540, 70, 7], [560, 50, 5], [530, 82, 6], [516, 92, 6], [530, -10, 9],
  ];
  for (let row = 0, z = 2; z <= 92; z += 8, row++) {
    for (let x = 506 + (row % 2) * 1.5; x <= 612; x += 7) {
      if (keep.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r + 1.5)) continue;
      // the road in: (500,100) → (540,70) → (560,50)
      if (x < 562 && z > 46 && Math.abs(z - (x < 540 ? 100 - (x - 500) * 0.75 : 70 - (x - 540))) < 8) continue;
      if (z > 84 && x < 535) continue;
      plant(ctx, 'apple', x + b.rnd(-0.6, 0.6), z + b.rnd(-0.6, 0.6), b.rnd(0.85, 1.15));
      const n = b.rnd();
      b.at(x, z, b.rnd(0, TAU), () => {
        if (n < 0.14) b.prop('appleBin', 2.2, 0, 0.4);
        else if (n < 0.24) b.prop('ladder', 0, 0, 1.75, { rx: -0.32, scale: [1, 1.15, 1] });
        else if (n < 0.4) b.prop('appleBasket', 1.4, b.gy(1.4, 0.8), 0.8);
        b.near(45, () => { for (let i = 0; i < 5; i++) { const ax = b.rnd(-2, 2), az = b.rnd(-2, 2); b.ball('ceramic', ax, b.gy(ax, az) + 0.06, az, 0.06, { tint: b.pick([0xb8281c, 0xc8402f, 0xd89a30]), seg: 7 }); } });
      });
    }
  }
  b.at(540, 66, 0.75, () => {
    b.sign({ x: -6, y: b.gy(-6, 0) + 1.7, z: 0, w: 2.8, h: 0.9, text: "GRANNY SMITH'S ORCHARD", sub: 'pick your own · he picks yours too', posts: true });
    b.drop('handcart', -5.5, 4, { yaw: 1.4 }); b.drop('crate', -6, 2.5); b.drop('crate', -6.8, 2.8, { yaw: 0.4 }); b.drop('appleBin', -8, 5);
  });
  // a scarecrow that looks worryingly like the landlord
  b.at(556, 24, -0.5, () => {
    b.cyl('wood', 0, -0.3, 0, 0.08, 2.4); b.beam('wood', [-0.8, 1.5, 0], [0.8, 1.5, 0], 0.08, 0.08);
    b.box('fabric', 0, 0.95, 0, 0.62, 0.75, 0.32, { tint: 0xe07a1e, bevel: 0.08 });
    b.ball('fabric', 0, 2, 0, 0.27, { tint: 0xd8c49a }); b.cyl('fabric', 0, 2.2, 0, 0.22, 0.34, { tint: 0xf4f0e4, r2: 0.27 });
    for (const s of [-1, 1]) b.ball('plain', s * 0.09, 2.04, 0.25, 0.035, { tint: 0x111111 });
  });
}

function ciderMill(b: Builder, ctx: Ctx) {
  ctx.world.clear(596, 34, 14);
  b.at(596, 34, -PI / 2, () => {
    const W = 11, D = 8, H = 4;
    b.box('stone', 0, -0.4, 0, W + 0.4, 0.5, D + 0.4, { solid: true });
    b.room({ y: 0.1, w: W, d: D, h: H, mat: 'planks', tint: 0x9c5a44, inner: 'planks', posts: 'wood', front: [{ kind: 'open', at: -0.6, w: 2.8, h: 2.8 }, { kind: 'window', at: 3.6, w: 1.4, h: 1.2, y: 1 }], back: [{ kind: 'window', w: 1.4, h: 1.2, y: 1.2 }], gable: 2.6, ridge: 'x' });
    b.gableRoof({ y: H + 0.1, w: W, d: D, h: 2.6, ridge: 'x', over: 0.6, mat: 'shingle', tint: 0x7a5c48 });
    b.sign({ x: -0.6, y: 3.25, z: D / 2 + 0.2, w: 4.4, h: 0.7, text: 'CIDER PETE’S MILL', sub: 'the press never stops', lit: true, board: 'wood' });
    // the screw press and vats
    b.cyl('planks', -2.8, 0.1, -1.6, 1.25, 0.8, { tint: 0x8a6a44, seg: 20 }); b.solidCyl(-2.8, 0.1, -1.6, 1.3, 0.9);
    for (const s of [-1, 1]) b.box('wood', -2.8 + s * 1.4, 0.1, -1.6, 0.25, 3, 0.25);
    b.box('wood', -2.8, 2.9, -1.6, 3.1, 0.3, 0.35); b.cyl('metal', -2.8, 1.2, -1.6, 0.1, 1.8, { tint: 0x55504a }); b.cyl('planks', -2.8, 1.15, -1.6, 0.9, 0.18, { tint: 0xa8804c });
    b.beam('wood', [-4.1, 2.6, -1.6], [-1.5, 2.6, -1.6], 0.09, 0.09);
    for (let i = 0; i < 3; i++) b.prop('barrel', 2.2 + i * 0.75, 0.1, -3.1);
    b.prop('barrel', 2.6, 0.98, -3.1); b.prop('barrelOpen', 4.6, 0.1, -1.6); b.prop('appleBin', 3.4, 0.1, 1.4); b.prop('sack', -4.8, 0.1, 2.9); b.prop('table', 0.6, 0.1, -2.9); for (let i = 0; i < 4; i++) b.prop('jar', 0.1 + i * 0.3, 0.86, -2.9, { tint: 0xc9882f, scale: 1.2 });
    b.light(0, 3.4, 0, { color: 0xffc070, intensity: 22, dist: 11, always: true });
    b.smoke(3.5, H + 3.2, -1, { size: 0.5, height: 4, alpha: 0.22 });
    b.box('brickRed', 3.5, H, -1, 0.8, 3, 0.8);
    // water wheel on the end wall
    const wheel = b.moving(-W / 2 - 0.75, 2.2, 0, 0, () => {
      for (const s of [-0.45, 0.45]) { b.torus('wood', s, 0, 0, 2.2, 0.11, { rz: PI / 2, rx: 0, tint: 0x6a5040, seg: 32 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam('wood', [s, 0, 0], [s, Math.sin(a) * 2.2, Math.cos(a) * 2.2], 0.09, 0.09, { tint: 0x6a5040 }); } }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.box('planks', 0, Math.sin(a) * 2.25 - 0.03, Math.cos(a) * 2.25, 1.1, 0.06, 0.55, { rx: -a, tint: 0x8a6a4a }); }
    });
    b.tick((dt) => { wheel.rotation.x += dt * 0.6; });
    b.solidBox(-W / 2 - 0.8, 0, 0, 1.4, 3.5, 4.6);
    for (const [n, x, z] of [['appleBin', 5.4, 5.4], ['appleBin', 6.6, 5], ['crate', -5, 5.2], ['handcart', -6.6, 6.5], ['woodpile', 6.8, -1]] as const) b.prop(n, x, b.gy(x, z), z, { yaw: x });
  });
}

/* ───────── Earwhen's Creamery ───────── */
function tank(b: Builder, x: number, z: number, r: number, h: number, name: string, yaw: number) {
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; b.cyl(CHROME, x + Math.sin(a) * r * 0.75, 0, z + Math.cos(a) * r * 0.75, 0.09, 0.8, { tint: 0x9aa0a2 }); }
  b.lathe(CHROME, x, 0.55, z, [[0, 0], [r * 0.6, 0.06], [r, 0.4], [r, h], [r * 0.75, h + 0.35], [0.2, h + 0.5], [0, h + 0.5]], { tint: 0xd6dadd, seg: 28 });
  for (const y of [1.3, h * 0.65 + 0.55]) b.torus('metal', x, y, z, r + 0.02, 0.05, { tint: 0x8a9094, seg: 28 });
  b.solidCyl(x, 0, z, r, h + 1);
  b.sign({ x: x + Math.sin(yaw) * (r + 0.07), y: h * 0.62, z: z + Math.cos(yaw) * (r + 0.07), yaw, w: r * 1.5, h: 0.5, text: name, board: false, bg: '#f4f0e4', fg: '#1c4a7a' });
}

function creamery(b: Builder, ctx: Ctx) {
  ctx.world.clear(610, 236, 22);
  // front faces -Z, towards the anchor: local +X is world west
  b.at(610, 236, PI, () => {
    const W = 32, D = 18, H = 6.5;
    b.box('concrete', 0, -2, 0, W + 0.6, 2.06, D + 0.6, { solid: true, tint: 0xa8a49a });
    b.box('tile', 0, 0.06, 0, W - 0.5, 0.02, D - 0.5, { tint: 0xcfdde4 });
    const ribbon = [-11, 11].map((at) => ({ kind: 'window' as const, at, w: 5, h: 1.5, y: 2.6, panes: [5, 1] as [number, number] }));
    b.room({ y: 0.06, w: W, d: D, h: H, mat: 'corrugated', tint: 0xaed0e0, inner: 'paint', innerTint: 0xe8eef0, posts: 'metal', postTint: 0x44606e,
      front: [{ kind: 'open', w: 8, h: 4.2 }, ...ribbon], back: ribbon, left: [{ kind: 'window', w: 6, h: 1.5, y: 2.6, panes: [6, 1] }], right: [{ kind: 'open', w: 2, h: 2.6 }], gable: 2.2, ridge: 'x' });
    b.gableRoof({ y: H + 0.06, w: W, d: D, h: 2.2, ridge: 'x', over: 0.7, mat: 'corrugated', tint: 0x6f8894 });
    b.sign({ x: 0, y: 5.4, z: D / 2 + 0.22, w: 10, h: 1.4, text: 'EARWHEN’S CREAMERY', sub: 'Did somebody say… DINNER?', bg: '#1c4a7a', fg: '#f4fbff', lit: true });
    // tanks along the back and sides, clear of the middle
    ([[-12.6, -5.6, 2.1, 3.9, 'VANILLA'], [-7.4, -6, 1.9, 3.6, 'STRAWB.'], [12.6, -5.6, 2.1, 3.9, 'MORE VANILLA'], [7.4, -6, 1.9, 3.6, 'DO NOT'], [-13, 5.4, 1.8, 3.4, 'WHIP'], [13, 5.4, 1.8, 3.4, 'EARWHEN ONLY']] as const).forEach(([x, z, r, h, n]) => tank(b, x, z, r, h, n, z < 0 ? 0 : PI));
    const pipe = (pts: V3[], r = 0.14) => b.tube(CHROME, pts, r, { tint: 0xc4c8cc });
    for (const s of [-1, 1]) {
      pipe([[s * 12.6, 4.9, -5.6], [s * 12.6, 5.6, -5.6], [s * 7.4, 5.6, -6], [s * 7.4, 4.5, -6]]);
      pipe([[s * 7.4, 5.6, -6], [s * 2, 5.6, -7.6], [s * 2, 3, -8.4]]);
      pipe([[s * 13, 4.4, 5.4], [s * 14.8, 5.3, 5.4], [s * 14.8, 5.3, -5.6], [s * 12.6, 4.9, -5.6]], 0.1);
    }
    // the churn, conveyor and crates of tubs
    b.box('metal', 0, 0.9, -6.6, 11, 0.16, 1.2, { tint: 0x55606a, solid: true });
    for (let x = -5; x <= 5; x += 2) for (const z of [-7.1, -6.1]) b.box('metal', x, 0.06, z, 0.1, 0.86, 0.1, { tint: 0x55606a });
    for (let i = 0; i < 9; i++) b.lathe('ceramic', -4.8 + i * 1.2, 1.06, -6.6, [[0, 0], [0.24, 0], [0.3, 0.42], [0.32, 0.46], [0.14, 0.62], [0, 0.72]], { tint: [0xf6ecd8, 0xf4a8b0, 0x8a5a3a][i % 3], seg: 14 });
    for (const [x, z] of [[-11, 0], [11, -0.5], [11, 1], [-11.4, 1.3]]) { b.prop('pallet', x, 0.08, z); for (let i = 0; i < 4; i++) b.prop('milkcan', x - 0.45 + (i % 2) * 0.9, 0.18, z - 0.3 + Math.floor(i / 2) * 0.6); }
    for (const x of [-9, 0, 9]) { b.cyl('metal', x, 5.4, 0, 0.02, 1.4); b.lathe('metal', x, 5.1, 0, [[0.5, 0], [0.16, 0.3], [0, 0.32]], { tint: 0x2a4a6a }); b.ball(glow(ctx, 0xdff4ff, 5, 2), x, 5.15, 0, 0.16); b.light(x, 4.9, 0, { color: 0xdff4ff, intensity: 24, dist: 13, always: true }); }
    b.sign({ x: 0, y: 4.2, z: -D / 2 + 0.2, w: 6, h: 1.2, text: 'IF THE VALVE IS OPEN', sub: 'close the valve. IF THE VALVE IS CLOSED, why are you reading', bg: '#f1c84b', fg: '#1c1a14' });
    // the giant cone
    b.lathe('paint', 0, H + 2, 0, [[0, 0], [0.4, 0.2], [2, 4.6], [2.15, 4.8]], { tint: 0xd89a50, seg: 20 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; for (const q of [1, -1]) b.tube('paint', [[Math.sin(a) * 0.45, H + 2.25, Math.cos(a) * 0.45], [Math.sin(a + q * 0.5) * 1.3, H + 4.5, Math.cos(a + q * 0.5) * 1.3], [Math.sin(a + q) * 2.05, H + 6.65, Math.cos(a + q) * 2.05]], 0.06, { tint: 0xb87830, smooth: 8 }); }
    b.ball('ceramic', 0, H + 7.4, 0, 2.3, { tint: 0xf4a8b0, lump: 0.06, sy: 0.85, seg: 28 }); b.ball('ceramic', 0.2, H + 9, 0, 1.75, { tint: 0xf6ecd8, lump: 0.06, sy: 0.85, seg: 24 });
    b.ball('ceramic', 0.35, H + 10.6, 0, 0.6, { tint: 0xc81c28 }); b.tube('wood', [[0.35, H + 11.1, 0], [0.5, H + 11.6, 0], [0.9, H + 11.9, 0]], 0.05);
    b.light(0, H + 5, 5, { color: 0xffb0c0, intensity: 30, dist: 18 });
    // loading yard
    b.prop('pickup', -12, b.gy(-12, 13), 13, { yaw: 1.9, tint: 0x8fc4e0 });
    for (const [x, z] of [[-6, 11], [6, 11], [-6, 14], [6, 14]]) b.prop('cone', x, b.gy(x, z), z);
    for (const [x, z] of [[-17.5, 4], [-17.5, 5.5], [17.5, -2]]) b.prop('barrel', x, b.gy(x, z), z, { tint: 0x7a9ab8 });
  });
}
