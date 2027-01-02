import * as THREE from 'three';
import { ANCHORS, REGIONS } from '../core/layout';
import type { Ctx } from '../core/types';
import { firs } from '../world/vegetation';
import { CHROME, GLOSS, PI, rng } from './b/common';
import { defineThings } from './b/things';
import { Builder, glow, type Mat } from './kit/build';

/**
 * Interstate 5. The truck stays put and 100 m pieces of motorway slide past it, so the drive can be any length.
 * Travel is towards +Z; right is -X. Southbound lanes run from x = +5.4 (carpool) to x = -5.4.
 */
const HOME = REGIONS.find((r) => r.id === 'i5')!;
export const I5 = { x: HOME.x, z: HOME.z, LEN: 100, COUNT: 9, BACK: 200 };
export const LANES = [5.4, 1.8, -1.8, -5.4];
export type CarKind = 'sedan' | 'pickup' | 'van' | 'semi' | 'bus';
export interface I5Parts { chunks: THREE.Group[]; truck: THREE.Group; cars: Record<CarKind, THREE.Group[]>; signs: THREE.Group[]; rainier: THREE.Object3D; puddle: THREE.Group[]; box: THREE.Group[]; trees(): void }
export const i5: { now: I5Parts | null } = { now: null };
export const EXITS: [string, string, string][] = [
  ['BELLEVUE', 'Crossroads · that one mall', 'EXIT NOW'], ['RENTON', 'Ahead of the curve', '1 MILE'], ['TUKWILA', 'Southcenter · parking: no', '2 MILES'], ['SEA-TAC', 'Departures, arrivals, regrets', '1 MILE'],
  ['FEDERAL WAY', 'Wild Raves Theme Park', '1½ MILES'], ['FIFE', 'Cars. Just cars', '½ MILE'], ['TACOMA', 'You will know by the aroma', 'KEEP GOING'], ['PUYALLUP', 'Say it right or be fined', 'EXIT 127 →'],
];

export function buildI5(ctx: Ctx): void {
  const b = new Builder(ctx, 'i5'), r = rng(127);
  defineThings(b);
  const park = (fn: () => void) => { const g = b.moving(I5.x, -80, I5.z, 0, fn); const o = g.parent as THREE.Group; o.position.set(I5.x, 0, I5.z); return o; };
  const ROAD: Mat = { id: 'asphalt', repeat: 0.22 }, CONC: Mat = { id: 'concrete', repeat: 0.35 };
  const flat = (m: Mat, x0: number, x1: number, z0: number, z1: number, y: number, tint: number) => b.poly(m, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], { tint, vary: 0.03 });
  const chunk = (k: number) => {
    const L = I5.LEN;
    // ground: verge, both carriageways, far verge
    for (let i = 0; i < 4; i++) {
      const z0 = i * 25, z1 = z0 + 25;
      flat(ROAD, -10.4, 8.3, z0, z1, 0, [0x8f9092, 0x8a8b8d, 0x949597, 0x8c8e8f][(i + k) % 4]); flat(ROAD, 9.1, 28, z0, z1, 0, [0x949597, 0x8d8e90, 0x8a8c8d, 0x909193][(i + k) % 4]);
    }
    const bank = (x0: number, x1: number, h: number, tint: number) => b.sheet({ id: 'grass' as never, repeat: 0.3 }, 8, 10, (u, v) => { const x = x0 + (x1 - x0) * u; return [x, -0.06 + h * Math.pow(u, 1.5) + Math.sin(v * PI * 2) * Math.sin(u * 7) * u * 1.3, L * (x1 > x0 ? v : 1 - v)]; }, { tint, back: true });
    bank(-10.4, -130, 15, 0x748c4a); bank(28, 150, 12, 0x748c4a);
    // paint
    for (const x of [3.6, 0, -3.6]) for (let z = 2; z < L; z += 12) flat('plain', x - 0.07, x + 0.07, z, z + 3.4, 0.012, 0xe8e6da);
    for (const x of [7.35, 9.9]) flat('plain', x - 0.07, x + 0.07, 0, L, 0.012, 0xe0b83a); for (const x of [-7.35, 24.6]) flat('plain', x - 0.07, x + 0.07, 0, L, 0.012, 0xe8e6da);
    for (const x of [13.6, 17.2, 20.8]) for (let z = 6; z < L; z += 12) flat('plain', x - 0.07, x + 0.07, z, z + 3.4, 0.012, 0xe8e6da);
    // carpool diamond
    b.poly('plain', [[5.4, 0.013, 42.6], [5.75, 0.013, 41], [5.4, 0.013, 39.4], [5.05, 0.013, 41]], { tint: 0xe8e6da });
    // tar snakes and tyre marks
    for (let i = 0; i < 5; i++) { const x = -6 + r() * 12, z = r() * 80; b.tube('plain', [[x, 0.004, z], [x + r() - 0.5, 0.004, z + 6], [x + r() * 2 - 1, 0.004, z + 14]], 0.03, { tint: 0x1c1c1e, smooth: 8, seg: 4 }); }
    // median barrier, guard rail
    for (let i = 0; i < 25; i++) b.extrude(CONC, [[-0.38, 0], [0.38, 0], [0.34, 0.12], [0.14, 0.4], [0.1, 0.95], [-0.1, 0.95], [-0.14, 0.4], [-0.34, 0.12]], 3.97, 8.7, 0, i * 4 + 2, { tint: 0xc4c0b4, vary: 0.08 });
    for (let z = 2; z < L; z += 4) b.box('wood', -10.2, 0, z, 0.14, 0.72, 0.18, { tint: 0x8a7a66 });
    for (const y of [0.46, 0.6]) b.box('metal', -10.08, y, L / 2, 0.06, 0.12, L, { tint: 0xb4b8b8, bevel: 0.02 });
    // light poles and their arms
    for (const z of [25, 75]) { b.cyl('metal', 8.7, 0.95, z, 0.1, 10, { r2: 0.06, tint: 0x9aa0a2 }); for (const s of [-1, 1]) { b.tube('metal', [[8.7, 10.6, z], [8.7 + s * 1.4, 11.2, z], [8.7 + s * 2.8, 11.2, z]], 0.05, { tint: 0x9aa0a2, smooth: 6 }); b.box(glow(ctx, 0xffd9a0, 0.3, 6, 0xd8d4c4), 8.7 + s * 3.1, 11.12, z, 0.8, 0.1, 0.3); } }
    // noise wall on some of it, with a mural of the local produce
    if (k % 3 === 1) for (let i = 0; i < 10; i++) { const z = i * 10 + 5; b.box(CONC, -15.4, 0.1, z, 0.3, 4.4, 9.7, { tint: 0xb8ab96, vary: 0.1 }); b.box(CONC, -15.3, 0, z + 5, 0.5, 4.8, 0.5, { tint: 0xa89a84 }); if (i % 3 === 1) for (let q = 0; q < 3; q++) b.ball('plain', -15.24, 1.6 + (q % 2) * 0.9, z - 2.6 + q * 2.4, 0.75, { sx: 0.05, tint: [0xb8382e, 0x7a9a3a, 0xd8a83a][(i + q) % 3] }); }
    // billboards
    if (k === 2 || k === 5) {
      const t = k === 2 ? ['HWANG CATERING', 'WE COME TO YOU. WE EAT WITH YOU.'] : ['HUNGRY? HE IS.', 'ALLEN B. HWANG · NEXT 4 EXITS'];
      for (const z of [46, 54]) b.cyl('metal', -24, 0, z, 0.22, 7, { tint: 0x6a6e70 });
      b.sign({ x: -24, y: 7, z: 50, yaw: PI - 0.5, w: 11, h: 4.6, res: 60, text: t[0], sub: t[1], bg: k === 2 ? '#b3241c' : '#f1c84b', fg: k === 2 ? '#fff3d8' : '#2a1608', board: 'plain' });
    }
  };
  const chunks = Array.from({ length: I5.COUNT }, (_, k) => park(() => chunk(k)));

  /* ───────── things on wheels ───────── */
  const wheel = (x: number, z: number, rad = 0.42) => { b.cyl('plain', x, rad, z, rad, 0.28, { rz: PI / 2, tint: 0x1a1a1c, seg: 18 }); b.cyl(CHROME, x + Math.sign(x) * 0.02, rad, z, rad * 0.55, 0.28, { rz: PI / 2, tint: 0xb8bcc0, seg: 12 }); };
  const TAIL = glow(ctx, 0xff2010, 1.4, 3, 0x8a1810), HEAD = glow(ctx, 0xfff0c8, 1.2, 6, 0xf0ece0);
  const van = () => {
    b.box(GLOSS, 0, 0.5, -0.5, 2, 2.1, 4.2, { tint: 0xa8201a, bevel: 0.1 }); b.box(GLOSS, 0, 0.5, 2.1, 1.96, 1, 1.3, { tint: 0xa8201a, bevel: 0.12 }); b.box({ id: 'plain', roughness: 0.1, metalness: 0.6 }, 0, 1.45, 1.72, 1.8, 0.85, 0.5, { tint: 0x1c242a, rx: -0.5, bevel: 0.05 });
    for (const s of [-1, 1]) { wheel(s * 0.9, 1.9); wheel(s * 0.9, -1.7); b.box(HEAD, s * 0.72, 0.85, 2.76, 0.32, 0.2, 0.06); b.box(TAIL, s * 0.85, 1, -2.62, 0.16, 0.44, 0.05); b.sign({ x: s * 1.01, y: 1.05, z: -0.5, yaw: (s * PI) / 2, w: 3.4, h: 1.1, res: 90, text: 'HWANG CATERING', sub: 'we bring the appetite', bg: '#a8201a', fg: '#f8e0a0', board: false }); }
    b.sign({ x: 0, y: 1.2, z: -2.62, yaw: PI, w: 1.7, h: 0.9, res: 120, text: "HOW'S MY\nEATING?", sub: 'call Earwhen', bg: '#f3e6c4', fg: '#7a1610', board: false });
    // a fork on the roof, naturally
    b.cyl(CHROME, 0, 2.75, -0.6, 0.06, 2.6, { rx: PI / 2, tint: 0xd8dcde }); for (const x of [-0.24, -0.08, 0.08, 0.24]) b.cyl(CHROME, x, 2.75, 1.1, 0.03, 0.8, { rx: PI / 2, tint: 0xd8dcde }); b.box(CHROME, 0, 2.72, 0.7, 0.55, 0.07, 0.1, { tint: 0xd8dcde });
  };
  const semi = (i: number) => {
    b.box('corrugated', 0, 1.1, -2.6, 2.5, 2.8, 11.5, { tint: [0xe8e4da, 0x3a6a8a][i % 2] }); b.box(GLOSS, 0, 0.9, 5, 2.3, 2.5, 2.3, { tint: [0x2c5a3a, 0xc07a22][i % 2], bevel: 0.15 }); b.box({ id: 'plain', roughness: 0.1, metalness: 0.6 }, 0, 2.2, 6.14, 2, 0.9, 0.06, { tint: 0x1c242a }); b.box('metal', 0, 0.6, -1, 1, 0.3, 14, { tint: 0x33373a });
    for (const s of [-1, 1]) { for (const z of [5.3, -5.6, -6.8, 2.6]) wheel(s * 1.05, z, 0.5); b.box(TAIL, s * 1, 1.1, -8.4, 0.3, 0.16, 0.05); b.sign({ x: s * 1.27, y: 1.7, z: -2.6, yaw: (s * PI) / 2, w: 9, h: 1.7, res: 60, text: i % 2 ? 'SALMON (WARY)' : 'PUYALLUP APPLES', sub: i % 2 ? 'keep refrigerated, keep calm' : 'there used to be more', bg: i % 2 ? '#3a6a8a' : '#e8e4da', fg: i % 2 ? '#fff' : '#a82a1e', board: false }); }
    b.sign({ x: 0, y: 2, z: -8.37, yaw: PI, w: 2, h: 1, res: 100, text: 'IF YOU CAN READ THIS', sub: 'you are probably a pig', bg: '#e8e4da', fg: '#222', board: false });
  };
  const bus = () => {
    b.box(GLOSS, 0, 0.45, 0, 2.5, 2.7, 11, { tint: 0x2a7a5a, bevel: 0.15 }); b.box('plain', 0, 1.0, 0, 2.54, 0.25, 11.02, { tint: 0xe8c23a }); b.box({ id: 'plain', roughness: 0.1, metalness: 0.6 }, 0, 1.75, 0, 2.53, 0.85, 10, { tint: 0x1c242a });
    for (const s of [-1, 1]) { wheel(s * 1.05, 3.8, 0.5); wheel(s * 1.05, -3.4, 0.5); b.box(TAIL, s * 1, 0.9, -5.52, 0.26, 0.3, 0.05); }
    b.sign({ x: 0, y: 2.5, z: -5.53, yaw: PI, w: 1.8, h: 0.4, res: 120, text: 'B LINE  CROSSROADS', bg: '#111', fg: '#ffb02a', board: false, lit: true });
  };
  const cars: Record<CarKind, THREE.Group[]> = {
    sedan: [0xb8bcc0, 0x26323e, 0x7a2420, 0xe8e6e0, 0x3a5a78].map((tint) => park(() => b.prop('sedan', 0, 0, 0, { tint }))),
    pickup: [0x5a7a9a, 0xd8d4c8].map((tint) => park(() => b.prop('pickup', 0, 0, 0, { tint }))),
    van: [0, 1, 2].map(() => park(van)), semi: [0, 1].map((i) => park(() => semi(i))), bus: [0].map(() => park(bus)),
  };
  const truck = park(() => { b.prop('pickup', 0, 0, 0, { tint: 0xa85a32 }); b.prop('hay', 0, 0.95, -1.5, { scale: 0.7 }); b.sign({ x: 0, y: 0.6, z: -2.42, yaw: PI, w: 0.62, h: 0.26, res: 260, text: 'B0RPSE', sub: 'the pork state', bg: '#f4f2ea', fg: '#23406a', board: false }); });

  /* ───────── gantries ───────── */
  const signs = EXITS.map(([t, s, d], i) => park(() => {
    const last = i === EXITS.length - 1;
    for (const x of [-11, 8.7]) b.cyl('metal', x, 0, 0, 0.22, 8.4, { tint: 0x9aa0a2 });
    for (const y of [7, 8]) b.box('metal', -1.1, y, 0, 19.9, 0.14, 0.14, { tint: 0x9aa0a2 }); for (let k = 0; k < 13; k++) b.beam('metal', [-10.6 + k * 1.5, k % 2 ? 7 : 8, 0], [-9.1 + k * 1.5, k % 2 ? 8 : 7, 0], 0.08, 0.08, { tint: 0x9aa0a2 });
    b.sign({ x: -5.2, y: 5.6, z: -0.3, yaw: PI, w: 7.6, h: 3.3, res: 80, text: t, sub: `${s}\n${d}`, bg: '#0b5a34', fg: '#ffffff', board: 'plain' });
    if (!last) b.sign({ x: 3.6, y: 5.7, z: -0.3, yaw: PI, w: 6, h: 2.4, res: 80, text: 'I-5 SOUTH', sub: 'Puyallup, eventually', bg: '#0b5a34', fg: '#ffffff', board: 'plain' });
  }));
  const puddle = Array.from({ length: 5 }, (_, i) => park(() => { b.sheet({ id: 'plain', roughness: 0.2 }, 20, 3, (u, v) => { const a = -u * PI * 2, q = (1 - v) * (1.5 + Math.sin(a * 3 + i) * 0.25); return [Math.sin(a) * q, 0.02 + 0.05 * v, Math.cos(a) * q * 1.4]; }, { tint: [0xd8b060, 0xb8482a, 0xe8d8b0][i % 3] }); for (let k = 0; k < 6; k++) b.ball('ceramic', Math.sin(k * 2.1) * 0.9, 0.12, Math.cos(k * 2.1) * 1.1, 0.14, { tint: 0xf2e6cc, sy: 0.7 }); }));
  const box = Array.from({ length: 6 }, () => park(() => { b.box('paint', 0, 0.35, 0, 1, 0.8, 1, { tint: 0xd8b25a, bevel: 0.05 }); b.ball('leather', 0, 1.35, 0, 0.34, { tint: 0x6a4a34, lump: 0.1 }); b.torus(glow(ctx, 0xffd65a, 2.4, 3), 0, 0.02, 0, 1, 0.06, { rx: PI / 2 }); }));
  // the mountain is out today
  const rg = new THREE.PlaneGeometry(1900, 620, 90, 30), rp = rg.attributes.position as THREE.BufferAttribute, rc: number[] = [], jag = (x: number) => Math.sin(x * 0.021) * 14 + Math.sin(x * 0.053 + 1) * 8 + Math.sin(x * 0.13 + 2) * 4;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), v = (rp.getY(i) + 310) / 620, peak = 430 * Math.exp(-Math.pow(Math.abs(x) / 330, 1.35)) + 60 * Math.exp(-Math.pow((x - 130) / 90, 2)) + 42 + jag(x) * 0.7, y = v * peak;
    rp.setXYZ(i, x, y - 8, Math.sin(x * 0.03 + v * 9) * 10);
    const snow = THREE.MathUtils.smoothstep(y + jag(x * 3 + y) * 2.2, 110, 190), gully = 0.84 + 0.16 * Math.sin(x * 0.07 + y * 0.05 + Math.sin(y * 0.08) * 2), haze = THREE.MathUtils.clamp(1 - y / 330, 0.25, 0.9), c = new THREE.Color(0x4a5d6e).lerp(new THREE.Color(0xf4f8ff), snow).multiplyScalar(gully).lerp(new THREE.Color(0xa9c0d6), haze * 0.8);
    rc.push(c.r, c.g, c.b);
  }
  rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
  const rainier = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  rainier.name = 'i5:rainier'; rainier.position.set(I5.x - 160, 0, I5.z + 980); rainier.rotation.y = PI; rainier.scale.set(0.8, 0.46, 1);
  ctx.world.regionGroup('i5').add(rainier);
  b.finish();

  let planted = false;
  const trees = () => {
    const f = firs.now;
    if (planted || !f) return;
    planted = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
    chunks.forEach((g, k) => {
      const wall = k % 3 === 1, near = 16, far = 70, a = new THREE.InstancedMesh(f.near, f.mat, near);
      for (let i = 0; i < near; i++) { const left = i % 3 === 0, x = left ? 33 + r() * 9 : (wall ? -18 : -15) - r() * 9, s = 0.75 + r() * 0.5; m.compose(at.set(x, left ? 0.2 : 0.3, (i + r() * 0.8) * (I5.LEN / near)), q.setFromAxisAngle(up, r() * 6), sc.setScalar(s)); a.setMatrixAt(i, m); }
      a.frustumCulled = false; g.add(a);
      if (!f.far || !f.farMat) return;
      const geo = f.far.clone(), cell = new Float32Array(far).fill(f.cell), [w, h] = f.size, fm = new THREE.InstancedMesh(geo, f.farMat, far);
      geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
      for (let i = 0; i < far; i++) { const left = i % 2 === 0, d = 8 + Math.pow(r(), 0.8) * 80, x = left ? 38 + d : -24 - d, u = left ? (x - 28) / 122 : (-10.4 - x) / 119.6, s = 0.8 + r() * 0.8; m.compose(at.set(x, Math.pow(Math.min(1, u), 1.5) * (left ? 12 : 15) - 0.6, r() * I5.LEN), q.setFromAxisAngle(up, r() * 6), sc.set(w * s, h * s, w * s)); fm.setMatrixAt(i, m); }
      fm.frustumCulled = false; g.add(fm);
    });
  };
  i5.now = { chunks, truck, cars, signs, rainier, puddle, box, trees };
  ramps(ctx);
}

/** The two ends you can walk up to: a tunnel through the ridge with a truck parked at it. */
function ramps(ctx: Ctx) {
  for (const [region, id, head, sub, dir] of [['farm', 'i5South', 'I-5 SOUTH', 'Renton · Tacoma · Puyallup', 1], ['puyallup', 'i5North', 'I-5 NORTH', 'Bellevue · Farm · Everywhere else', -1]] as const) {
    const b = new Builder(ctx, region), a = ANCHORS[id], yaw = dir > 0 ? PI / 2 : -PI / 2;
    defineThings(b);
    // the frame faces back towards the arriving road: +z is away from the hill
    const y0 = ctx.world.heightAt(a.x, a.z);
    b.at(a.x + dir * 25, a.z + (dir > 0 ? 4 : -1.5), dir > 0 ? -PI / 2 + 0.06 : PI / 2 - 0.1, () => {
      const W = 11, H = 6.4, C: Mat = { id: 'concrete', repeat: 0.3 };
      for (const s of [-1, 1]) { b.box(C, s * (W / 2 + 1.1), -2, 0, 2.2, H + 2.4, 5, { tint: 0xbdb7a8, solid: true }); b.box(C, s * (W / 2 + 5.5), -2, 0.6, 7, H - 0.6, 2, { tint: 0xb0aa9a, solid: true, yaw: s * 0.3 }); }
      b.box(C, 0, H, 0, W + 4.4, 2.6, 5, { tint: 0xc4beae, solid: true }); b.box(C, 0, H + 2.5, 0.2, W + 5.4, 0.5, 5.6, { tint: 0xd0cabb });
      for (let i = 0; i < 9; i++) { const q = (i - 4) / 4, h = 0.55 + 0.5 * (1 - q * q); b.box(C, q * (W / 2 - 0.3), H - h * 0.5, 2.55, W / 9 - 0.06, h, 0.3, { tint: 0xa8a294 }); }
      // dark, and lights going into it
      b.box('plain', 0, -2, -2.45, W + 0.4, H + 2.2, 0.1, { tint: 0x030303, solid: true }); b.box('plain', 0, -0.06, 0.4, W, 0.1, 6, { tint: 0x35363a });
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(glow(ctx, 0xffc070, 4, 5), s * (W / 2 - 0.12), 4.6, 1.6 - i * 1.6, 0.1, 0.22, 0.9);
      b.sign({ x: 0, y: H + 0.55, z: 2.6, w: 9, h: 1.6, res: 90, text: head, sub, bg: '#0b5a34', fg: '#ffffff', board: 'plain' });
      b.light(0, 4, 3, { color: 0xffc070, intensity: 26, dist: 16, always: true });
      for (const x of [-4.4, 4.4]) b.prop('cone', x, b.gy(x, 7), 7);
      b.sign({ x: -6.6, y: 1.2, z: 9, yaw: 0.3, w: 1.5, h: 1, res: 170, text: 'NO PEDESTRIANS', sub: 'pigs count', bg: '#f4f2ea', fg: '#1c1c1c', posts: true });
      b.sign({ x: 6.8, y: 1.2, z: 9, yaw: -0.3, w: 1.5, h: 1, res: 170, text: dir > 0 ? 'PUYALLUP  38 MI' : 'FARM  38 MI', sub: 'about two minutes, the way you drive', bg: '#0b5a34', fg: '#fff', posts: true });
    }, y0);
    b.at(a.x + dir * 2, a.z + (dir > 0 ? 7.5 : -7), yaw + 0.1, () => { b.prop('pickup', 0, 0, 0, { tint: 0xa85a32 }); b.prop('hay', 0, 0.95, -1.5, { scale: 0.7 }); });
    b.finish();
  }
}
