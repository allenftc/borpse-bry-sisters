import * as THREE from 'three';
import { ANCHORS, ARENAS } from '../../core/layout';
import type { Ctx } from '../../core/types';
import { glow, type Builder, type V3 } from '../kit/build';
import { billboard, label, poster } from './art';
import { blob, CHROME, GLOSS, PI, TAU, drape, painted, type Fires } from './common';

/** Flat ring (or disc) with planar UVs in metres, clockwise gap free. */
export function flatRing(r0: number, r1: number, seg = 72): THREE.BufferGeometry {
  const g = r0 > 0 ? new THREE.RingGeometry(r0, r1, seg, 1) : new THREE.CircleGeometry(r1, seg);
  g.rotateX(-PI / 2);
  const p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i));
  return g;
}
const LACQUER = { id: 'plain', roughness: 0.2, metalness: 0.1 } as const;

/** Hwang Manor, its walls and gate, and Hwang Court: the boss arena laid out as the world's largest place setting. */
export function buildManor(b: Builder, ctx: Ctx, fires: Fires) {
  const A = ARENAS.hwangCourt, G = ANCHORS.hwangGate, M = ANCHORS.hwangManor;
  const gateA = Math.atan2(G.x - A.x, G.z - A.z), manorA = Math.atan2(M.x - A.x, M.z - A.z);
  for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 6.4 * Math.sqrt(i); ctx.world.clear(A.x + Math.sin(a) * r, A.z + Math.cos(a) * r, 7); }
  for (let x = 600; x <= 704; x += 9) for (let z = 120; z <= 210; z += 9) ctx.world.clear(x, z, 6.5);

  /* ───────── the court ───────── */
  b.at(A.x, A.z, 0, () => {
    const top = 0.07;
    b.solidCyl(0, -0.5, 0, 35.2, 0.5 + top);
    b.noShadow(() => {
      b.geo('brickRed', flatRing(8.4, 32.2, 96), 0, top, 0, { tint: 0xd8c4b4, vary: 0 });
      b.geo('stone', flatRing(32, 35.4, 96), 0, top + 0.006, 0, { tint: 0xd9cfbd, vary: 0 });
      for (const [r0, r1] of [[7.6, 8.7], [19.6, 20.5], [30.4, 31]]) b.geo('stone', flatRing(r0, r1, 96), 0, top + 0.012, 0, { tint: 0xc9bda8, vary: 0 });
      for (let i = 0; i < 16; i++) b.local(0, 0, 0, (i / 16) * TAU, () => b.poly('stone', [[-0.3, top + 0.009, 30.5], [0.3, top + 0.009, 30.5], [0.3, top + 0.009, 8.6], [-0.3, top + 0.009, 8.6]], { tint: 0xc4b8a4 }));
      // old scorch marks and sauce
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1, r = 10 + (i % 4) * 5; b.geo({ id: 'plain', roughness: 0.95 }, flatRing(0, 0.9 + (i % 3) * 0.5, 18), Math.sin(a) * r, top + 0.015, Math.cos(a) * r, { tint: i % 2 ? 0x3a2a22 : 0x6e2c18 }); }
    });
    const crest = painted(ctx, 1024, null, (c, n) => {
      const h = n / 2;
      c.fillStyle = '#1b1412'; c.fillRect(0, 0, n, n);
      c.translate(h, h);
      for (const [r, w, col] of [[500, 14, '#c98f2e'], [470, 4, '#c98f2e'], [352, 6, '#c98f2e']] as [number, number, string][]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
      c.fillStyle = '#7c1d12'; c.beginPath(); c.arc(0, 0, 346, 0, 7); c.fill();
      c.fillStyle = '#e0a93f'; c.font = 'bold 74px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const s = 'EAT OR BE EATEN  ✦  HWANG COURT  ✦  ';
      for (let i = 0; i < s.length; i++) { c.save(); c.rotate((i / s.length) * TAU); c.translate(0, -412); c.fillText(s[i], 0, 0); c.restore(); }
      // crossed fork and chopsticks over a bitten apple
      c.save(); c.rotate(-0.62); c.lineCap = 'round'; c.strokeStyle = '#e0a93f'; c.lineWidth = 26; c.beginPath(); c.moveTo(0, 290); c.lineTo(0, -60); c.stroke(); c.fillRect(-62, -130, 124, 74); for (const x of [-52, -17, 17, 52]) { c.fillRect(x - 10, -270, 20, 150); } c.restore();
      c.save(); c.rotate(0.62); c.fillRect(-32, -280, 18, 570); c.fillRect(14, -280, 18, 570); c.restore();
      c.fillStyle = '#c93a22'; c.beginPath(); c.arc(-42, 22, 92, 0, 7); c.arc(42, 22, 92, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 70, 92, 72, 0, 0, 7); c.fill();
      c.fillStyle = '#7c1d12'; for (const [x, y] of [[138, -26], [150, 30], [134, 78]]) { c.beginPath(); c.arc(x, y, 38, 0, 7); c.fill(); }
      c.fillStyle = '#4d7a2c'; c.beginPath(); c.ellipse(34, -96, 44, 18, -0.5, 0, 7); c.fill();
      c.globalAlpha = 0.16; for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? '#000' : '#d8c3a0'; c.fillRect(((i * 97) % n) - h, ((i * 173) % n) - h, 4 + (i % 40), 2); }
    }, { roughness: 0.35 });
    const disc = new THREE.CircleGeometry(7.7, 64).rotateX(-PI / 2);
    b.noShadow(() => b.geo(crest, disc, 0, top + 0.008, 0, { vary: 0, yaw: gateA + PI }));

    // low wall with a coping; openings towards the gate and the manor
    const N = 60, gap = (a: number, c: number) => Math.abs(THREE.MathUtils.euclideanModulo(a - c + PI, TAU) - PI);
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU;
      if (gap(a, gateA) < 0.155 || gap(a, manorA) < 0.155) continue;
      const w = (TAU * 34.2) / N + 0.06;
      b.local(Math.sin(a) * 34.2, 0, Math.cos(a) * 34.2, a, () => {
        b.box('brickRed', 0, -0.3, 0, w, 1.12, 0.6, { tint: 0xb4867a, solid: true });
        b.box('stone', 0, 0.82, 0, w, 0.14, 0.8, { tint: 0xe2d8c6, bevel: 0.03 });
      });
    }
    const piers: number[] = [];
    for (const c of [gateA, manorA]) piers.push(c - 0.17, c + 0.17);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2; if (gap(a, gateA) > 0.3 && gap(a, manorA) > 0.3) piers.push(a); }
    for (const a of piers) b.local(Math.sin(a) * 34.2, 0, Math.cos(a) * 34.2, a, () => {
      b.box('stone', 0, -0.3, 0, 1.3, 1.75, 1.3, { tint: 0xd6ccba, solid: true, bevel: 0.04 });
      b.box('stone', 0, 1.45, 0, 1.55, 0.16, 1.55, { tint: 0xe6ddcc, bevel: 0.03 });
      b.prop('brazier', 0, 1.6, 0, { solid: false });
      fires.add(0, 2.45, 0, 1.25);
      b.light(0, 3.2, 0, { color: 0xff8a3a, intensity: 60, dist: 24, flicker: 1 });
    });

    // chopstick pillars, held by nobody, pointing at whoever stands in the middle
    const tips: V3[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.36;
      if (gap(a, gateA) < 0.26 || gap(a, manorA) < 0.24) continue;
      b.local(Math.sin(a) * 38, 0, Math.cos(a) * 38, a + PI, () => {
        b.box('stone', 0, -0.4, 0, 4, 0.9, 2, { tint: 0xcabfab, solid: true, bevel: 0.05 });
        for (const s of [-1, 1]) {
          const P = (t: number): V3 => [s * (1.15 - t * 0.55), 0.3 + t * 15.5, t * 3.4];
          const seg = (t0: number, t1: number, r0: number, r1: number, tint: number, gold = false) => b.tube(gold ? 'gold' : LACQUER, [P(t0), P(t1)], (q) => r0 + (r1 - r0) * q, { tint, seg: 12 });
          seg(0, 0.64, 0.44, 0.34, 0x8d1710); seg(0.64, 0.67, 0.37, 0.36, 0xffffff, true); seg(0.67, 0.7, 0.34, 0.33, 0x1c1512); seg(0.7, 0.72, 0.36, 0.35, 0xffffff, true); seg(0.72, 1, 0.33, 0.17, 0x1c1512);
          seg(0.03, 0.06, 0.47, 0.465, 0xffffff, true);
          b.solidCyl(s * 1.1, 0, 0.3, 0.5, 4);
        }
        const t = b.world(0, 10.2, 2.25).sub(b.world(0, 0, 0)), o = [Math.sin(a) * 38, 0, Math.cos(a) * 38];
        tips.push([t.x + o[0], 10.2, t.z + o[2]]);
      });
    }
    // lantern ropes from pillar to pillar
    for (let i = 0; i < tips.length; i++) {
      const p = tips[i], q = tips[(i + 1) % tips.length], L = Math.hypot(q[0] - p[0], q[2] - p[2]);
      if (L > 46) continue;
      b.rope(p, q, 1.8, 0.03, { mat: 'plain', tint: 0x2a1c14 });
      const n = Math.round(L / 3.4);
      b.noShadow(() => { for (let k = 1; k < n; k++) { const t = k / n; b.prop('lanternRed', p[0] + (q[0] - p[0]) * t, p[1] - 1.8 * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t, { scale: 1.25 }); } });
    }

    // entrance of crossed forks
    b.local(Math.sin(gateA) * 34.6, 0, Math.cos(gateA) * 34.6, gateA, () => {
      for (const s of [-1, 1]) { b.prop('forkGiant', s * 6.6, 0, 0, { rz: s * 0.66, yaw: 0, scale: 1.12 }); b.box('stone', s * 6.6, -0.3, 0, 1.9, 1.3, 1.9, { tint: 0xd6ccba, solid: true, bevel: 0.05 }); }
      b.sign({ x: 0, y: 5.2, z: 0.1, w: 5.4, h: 1.15, text: 'HWANG COURT', sub: 'kindly be seated, then eaten', bg: '#1d1412', fg: '#e5b04a', border: '#c98f2e', double: true, lit: true, board: 'wood' });
      for (const s of [-1, 1]) b.cyl('metal', s * 2.3, 6.3, 0.1, 0.02, 1.5, { tint: 0x332a24, seg: 6 });
      for (const s of [-1, 1]) for (const [k, z] of [[7.2, 3], [6.6, 7.4]]) b.local(s * k, 0, z, -s * 0.9, () => { b.box('stone', 0, -0.3, 0, 1.5, 1.2, 1.5, { tint: 0xd6ccba, solid: true, bevel: 0.04 }); b.box('stone', 0, 0.9, 0, 1.7, 0.14, 1.7, { tint: 0xe6ddcc }); b.prop(k > 7 ? 'allenGold' : 'allenStone', 0, 1.04, 0, { scale: 1.35 }); });
    });
    for (let i = 0; i < 6; i++) { const a = [0.5, 1.9, 2.5, -2.75, -0.35, -1.15][i]; b.local(Math.sin(a) * 36.6, 0, Math.cos(a) * 36.6, a + PI, () => { b.prop('kettleGrill', 0, 0, 0); b.smoke(0, 1.4, 0, { size: 0.5, height: 4, alpha: 0.22, n: 8 }); }); }
  });

  /* ───────── forecourt ───────── */
  b.at(0, 0, 0, () => {
    b.noShadow(() => {
      drape(b, 'stone', [[597, 149.5], [603, 153], [606, 156.5]], 8, 0.05, { tint: 0xcfc4b0 });
      drape(b, 'gravel', [[645, 137], [612, 137]], 9, 0.03, { tint: 0xd8cbb4 });
      drape(b, 'stone', [[664, 187.5], [676, 190]], 7, 0.05, { tint: 0xcfc4b0 });
      drape(b, 'gravel', [[676, 205], [676, 160], [655, 140], [645, 137]], 6, 0.03, { tint: 0xd8cbb4 });
    });
  }, 0);
  // banquet: 20 m of table, one guest
  b.at(630, 133, 0, () => {
    b.box('wood', 0, 0.72, 0, 20, 0.07, 1.7, { tint: 0x6b3a20 });
    b.sheet('cloth', 40, 1, (u, v) => [(u - 0.5) * 19.6, 0.8 - (1 - v) * (0.42 + 0.05 * Math.sin(u * 90)), 0.86 + (1 - v) * 0.02], { tint: 0xf3ead8, back: true });
    b.sheet('cloth', 40, 1, (u, v) => [(u - 0.5) * 19.6, 0.8 - v * (0.42 + 0.05 * Math.sin(u * 90)), -0.86 - v * 0.02], { tint: 0xf3ead8, back: true });
    b.box('fabric', 0, 0.79, 0, 19.7, 0.015, 1.72, { tint: 0xf3ead8 }); b.box('fabric', 0, 0.8, 0, 19.7, 0.012, 0.5, { tint: 0xc4551a });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.lathe('wood', -9 + i * 3.6, 0, s * 0.6, [[0.09, 0], [0.05, 0.1], [0.08, 0.35], [0.05, 0.6], [0.08, 0.72]], { tint: 0x5a2f1a });
    b.solidBox(0, 0, 0, 20, 0.8, 1.7);
    b.near(70, () => {
      for (let i = 0; i < 12; i++) {
        const x = -8.9 + i * 1.62;
        b.prop(['roast', 'cloche', 'pie', 'cloche'][i % 4], x, 0.82, b.rnd(-0.08, 0.08), { yaw: b.rnd(0, 6) });
        if (i % 3 === 1) b.prop('candelabra', x + 0.8, 0.82, 0);
        for (const s of [-1, 1]) { b.prop('plate', x, 0.815, s * 0.62, { scale: 1.2 }); if ((i + s) % 3) b.prop('mug', x + 0.28, 0.815, s * 0.5, { tint: 0xd9a441 }); }
      }
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.prop('feastChair', -8 + i * 2, 0, s * 1.35 + b.rnd(-0.1, 0.1), { yaw: s > 0 ? PI : 0, rz: i === 4 && s > 0 ? 1.5 : 0 });
    });
    b.local(11.2, 0, 0, -PI / 2, () => b.prop('feastChair', 0, 0, 0, { scale: 2, solid: true }));
    for (let i = 0; i < 5; i++) { b.cyl('wood', -10 + i * 5, 0, -3, 0.07, 4, { tint: 0x3b241a }); b.cyl('wood', -10 + i * 5, 0, 3, 0.07, 4, { tint: 0x3b241a }); b.solidCyl(-10 + i * 5, 0, -3, 0.12, 4, true); b.solidCyl(-10 + i * 5, 0, 3, 0.12, 4, true); b.stringLights([-10 + i * 5, 3.9, -3], [-10 + i * 5, 3.9, 3], 0.5); if (i < 4) for (const s of [-1, 1]) b.stringLights([-10 + i * 5, 3.9, s * 3], [-5 + i * 5, 3.9, s * 3], 0.4); }
    b.light(-5, 3.4, 0, { intensity: 30, dist: 16 }); b.light(5, 3.4, 0, { intensity: 30, dist: 16 });
  });
  // the Colossus of Puyallup
  b.at(650, 125, Math.atan2(A.x - 650, A.z - 125), () => {
    b.box('stone', 0, -0.5, 0, 5.4, 1.2, 5.4, { tint: 0xcfc5b2, solid: true, bevel: 0.06 }); b.box('marble', 0, 0.7, 0, 4.2, 2.3, 4.2, { tint: 0xe4dccb, solid: true, bevel: 0.05 }); b.box('stone', 0, 3, 0, 4.7, 0.3, 4.7, { tint: 0xe6ddcc, bevel: 0.05 });
    b.prop('allenGold', 0, 3.3, 0, { scale: 4.4 });
    b.sign({ x: 0, y: 1, z: 2.13, w: 3.4, h: 1.5, text: 'ALLEN B. HWANG', sub: 'founder · chef · landlord · customer of the month\n(every month)', bg: '#6d4a1c', fg: '#f6dfa4', border: '#f0c868', board: false });
    b.light(0, 5, 6, { intensity: 70, dist: 26, color: 0xffc27a });
    for (const s of [-1, 1]) b.cyl('metal', s * 2, 0.7, 4, 0.16, 0.22, { rx: -0.8, tint: 0x33363a });
  });
  // the Giant Grill
  b.at(669, 153, -0.9, () => {
    b.box('brickRed', 0, -0.4, 0, 7.4, 1.4, 3.4, { tint: 0xa87a6c, solid: true }); b.box('stone', 0, 1, 0, 7.7, 0.14, 3.7, { tint: 0xd9cfbd, bevel: 0.03 }); b.box('plain', 0, 1.1, 0, 6.8, 0.1, 2.8, { tint: 0x16110f });
    const g = glow(ctx, 0xff4512, 5, 2.4, 0x331108);
    for (let i = 0; i < 90; i++) b.ball(i % 4 ? g : 'plain', b.rnd(-3.2, 3.2), 1.2, b.rnd(-1.25, 1.25), b.rnd(0.07, 0.14), { tint: 0x1d1a19, lump: 0.25, seg: 6 });
    for (let i = 0; i < 29; i++) b.cyl('metal', -3.3 + i * 0.236, 1.48 - 1.45, 0, 0.022, 2.9, { rx: PI / 2, tint: 0x3b3b3e, seg: 6 });
    for (let i = 0; i < 8; i++) { const x = -2.8 + i * 0.8; b.ball('ceramic', x, 1.58, b.rnd(-0.6, 0.6), 0.3, { sy: 0.36, sz: 1.5, tint: 0x7a3a18, lump: 0.08 }); b.cyl('ceramic', x, 1.58, 0.95, 0.03, 0.4, { rx: PI / 2, tint: 0xf0e6d2 }); }
    for (const s of [-1, 1]) { b.cyl('metal', s * 3.9, 0, -1.5, 0.12, 4.4, { tint: 0x3a3c40 }); b.cyl('metal', s * 3.9, 0, 1.5, 0.12, 4.4, { tint: 0x3a3c40 }); }
    b.hipRoof({ y: 4.3, w: 7.8, d: 3.2, h: 1.4, over: 0.6, ridge: 3, mat: 'copper', tint: 0xb07a5c, solid: false, trimTint: 0x4a3020 }); b.cyl('copper', 0, 5.3, 0, 0.5, 1.8, { tint: 0xa06c50 });
    fires.add(-2, 1.6, 0, 1.3); fires.add(0.4, 1.6, 0.3, 1.7); fires.add(2.3, 1.6, -0.2, 1.2);
    b.light(0, 3, 1.5, { color: 0xff7a2a, intensity: 60, dist: 20, flicker: 1, always: true });
    b.smoke(0, 7, 0, { size: 1.6, height: 11, alpha: 0.34, n: 16 });
    b.sign({ x: 0, y: 0.1, z: 1.73, w: 3, h: 0.7, text: 'DO NOT FEED THE GRILL', sub: 'the grill feeds ME', bg: '#3a1510', fg: '#f0c070', board: false });
  });

  /* ───────── manor house ───────── */
  b.at(686, M.z, M.yaw, () => {
    const W = 32, D = 13, H = 8.4, wallT = 0xefe3cb;
    b.solidBox(0, -1, 0, W, H + 1, D);
    b.box('stone', 0, -1.5, 0, W + 0.7, 2.3, D + 0.7, { tint: 0xb9ae9b });
    const row = (y: number, h: number, arch: boolean) => [-13, -9.8, -6.6, 6.6, 9.8, 13].map((at) => ({ kind: 'window' as const, at, y, w: 1.3, h, arch, panes: [2, 4] as [number, number], frameTint: 0xf8f1e2 }));
    b.wall('plaster', -W / 2, D / 2, W / 2, D / 2, H, { t: 0.5, solid: false, tint: wallT, openings: [...row(1.3, 2.5, true), { kind: 'door', at: -0.01, w: 2.6, h: 3.6, tint: 0x5d1710, frame: 'stone', frameTint: 0xe6ddcc }] });
    b.wall('plaster', W / 2, D / 2, W / 2, -D / 2, H, { t: 0.5, solid: false, tint: wallT, openings: [-3.5, 0, 3.5].map((at) => ({ kind: 'window' as const, at, y: 1.3, w: 1.3, h: 2.5, arch: true, frameTint: 0xf8f1e2 })) });
    b.wall('plaster', W / 2, -D / 2, -W / 2, -D / 2, H, { t: 0.5, solid: false, tint: wallT });
    b.wall('plaster', -W / 2, -D / 2, -W / 2, D / 2, H, { t: 0.5, solid: false, tint: wallT, openings: [-3.5, 0, 3.5].map((at) => ({ kind: 'window' as const, at, y: 1.3, w: 1.3, h: 2.5, arch: true, frameTint: 0xf8f1e2 })) });
    // upper windows with iron balconies, belt course, cornice with brackets
    for (const at of [-13, -9.8, -6.6, 6.6, 9.8, 13]) b.local(at, 5.2, D / 2 + 0.26, 0, () => {
      b.box('window', 0, 0, 0, 1.2, 2, 0.04, { bevel: 0 }); for (const s of [-1, 1]) { b.box('paint', s * 0.66, -0.1, 0.02, 0.13, 2.2, 0.12, { tint: 0xf8f1e2 }); b.box('paint', s * 0.2, 0, 0.03, 0.035, 2, 0.05, { tint: 0xf8f1e2 }); b.box('paint', s * 1.02, 0, 0.03, 0.5, 2, 0.05, { tint: 0x8a2a18 }); }
      b.box('paint', 0, 1, 0.03, 1.2, 0.04, 0.05, { tint: 0xf8f1e2 }); b.box('stone', 0, 2.05, 0.05, 1.8, 0.24, 0.24, { tint: 0xe6ddcc }); b.box('stone', 0, -0.3, 0.25, 1.9, 0.14, 0.6, { tint: 0xe6ddcc });
      for (let i = 0; i < 9; i++) b.cyl('metal', -0.84 + i * 0.21, -0.16, 0.5, 0.014, 0.7, { tint: 0x23211f, seg: 5 }); b.box('metal', 0, 0.54, 0.5, 1.8, 0.04, 0.04, { tint: 0x23211f });
    });
    b.box('stone', 0, 4.3, 0, W + 0.9, 0.28, D + 0.9, { tint: 0xe6ddcc }); b.box('stone', 0, H - 0.05, 0, W + 1.3, 0.3, D + 1.3, { tint: 0xe6ddcc }); b.box('stone', 0, H + 0.25, 0, W + 1.7, 0.2, D + 1.7, { tint: 0xf0e8d8 });
    for (let i = 0; i < 33; i++) b.box('stone', -16 + i, H - 0.4, D / 2 + 0.5, 0.3, 0.36, 0.45, { tint: 0xe6ddcc });
    b.hipRoof({ y: H + 0.44, w: W + 0.6, d: D + 0.6, h: 4.2, over: 0.5, ridge: 20, mat: 'shingle', tint: 0x6e5a55, trimTint: 0xe6ddcc });
    for (const x of [-10, -4, 4, 10]) b.local(x, H + 1.3, D / 2 - 1.1, 0, () => { b.box('plaster', 0, -0.6, 0, 1.7, 2.1, 1.8, { tint: wallT }); b.box('window', 0, 0.1, 0.92, 1, 1.1, 0.03, { bevel: 0 }); b.gableRoof({ y: 1.5, w: 1.9, d: 1.9, h: 0.8, over: 0.2, ridge: 'z', tint: 0x6e5a55, solid: false }); });
    for (const x of [-13.4, 13.4]) { b.box('brickRed', x, H + 1, -2, 1.3, 5.2, 1.3, { tint: 0xa87a6c }); b.box('stone', x, H + 6.2, -2, 1.6, 0.25, 1.6, { tint: 0xe6ddcc }); b.smoke(x, H + 6.6, -2, { size: 1.1, height: 9, alpha: 0.28 }); }
    // portico on lacquered chopstick columns
    b.box('stone', 0, -0.5, D / 2 + 2, 11, 0.62, 4.1, { tint: 0xd9cfbd, solid: true });
    for (let i = 0; i < 2; i++) b.box('stone', 0, -0.5, D / 2 + 4.15 + i * 0.32, 8, 0.44 - i * 0.16 + 0.1, 0.34, { tint: 0xcfc4b0, solid: true });
    for (const x of [-4.8, -2.4, 2.4, 4.8]) {
      b.lathe('stone', x, 0.12, D / 2 + 3.5, [[0.55, 0], [0.55, 0.16], [0.46, 0.22], [0.5, 0.34], [0.4, 0.4]], { tint: 0xe6ddcc, seg: 20 }); b.solidCyl(x, 0, D / 2 + 3.5, 0.42, 6.4);
      b.cyl(LACQUER, x, 0.5, D / 2 + 3.5, 0.37, 5.4, { r2: 0.3, tint: 0x8d1710, seg: 20 }); for (const y of [0.9, 4.9, 5.2]) b.torus('gold', x, y, D / 2 + 3.5, 0.37 - y * 0.011, 0.03); b.lathe('stone', x, 5.8, D / 2 + 3.5, [[0.3, 0], [0.36, 0.1], [0.5, 0.25], [0.5, 0.42]], { tint: 0xe6ddcc, seg: 20 });
    }
    b.box('stone', 0, 6.2, D / 2 + 2, 11.6, 0.75, 4.3, { tint: 0xe6ddcc });
    b.extrude('plaster', [[-6, 0], [6, 0], [0, 2.3]], 0.5, 0, 6.95, D / 2 + 3.8, { tint: wallT }); b.roofPlane('shingle', [6.3, 6.95, D / 2 + 4.3], [6.3, 6.95, D / 2 - 0.3], [0, 9.35, D / 2 - 0.3], [0, 9.35, D / 2 + 4.3], { tint: 0x6e5a55, solid: false }); b.roofPlane('shingle', [-6.3, 6.95, D / 2 - 0.3], [-6.3, 6.95, D / 2 + 4.3], [0, 9.35, D / 2 + 4.3], [0, 9.35, D / 2 - 0.3], { tint: 0x6e5a55, solid: false });
    b.torus('gold', 0, 7.8, D / 2 + 4.08, 0.62, 0.05, { rx: PI / 2 }); b.sign({ x: 0, y: 7.5, z: D / 2 + 4.08, w: 0.6, h: 0.56, text: 'H', bg: '#7c1d12', fg: '#f0c04a', board: false });
    b.sign({ x: 0, y: 6.33, z: D / 2 + 4.18, w: 6, h: 0.5, text: 'HWANG MANOR · NO TOFU BEYOND THIS POINT', bg: '#e6ddcc', fg: '#6a1a10', board: false });
    for (const s of [-1, 1]) { b.prop('lanternRed', s * 1.9, 5.6, D / 2 + 2.6, { scale: 1.6 }); b.prop('topiaryDrum', s * 6.8, 0, D / 2 + 3.4); b.prop('allenGold', s * 3.6, 0.12, D / 2 + 1.2, { scale: 1.05, yaw: -s * 0.3 }); b.flag(s * 5.4, 6.1, D / 2 + 4.3, 1.1, 3.6, 0xd2691e, { yaw: 0, stripe: 0xf0c04a }); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.prop('hedge', s * (9 + i * 1.98), 0, D / 2 + 1.5, { scale: [1, 0.55, 1] });
    b.light(0, 4.6, D / 2 + 3, { intensity: 40, dist: 16 }); b.light(-11, 3, D / 2 + 3, { intensity: 26, dist: 14 }); b.light(11, 3, D / 2 + 3, { intensity: 26, dist: 14 });
  });

  /* ───────── walls, hedges, gate ───────── */
  const run = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4)), yaw = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      b.at(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, yaw, () => {
        const w = L / n;
        b.box('brickRed', 0, -1.5, 0, w + 0.02, 4.1, 0.42, { tint: 0xa9796a, solid: true }); b.box('stone', 0, 2.6, 0, w + 0.02, 0.14, 0.62, { tint: 0xd9cfbd, bevel: 0.02 });
        b.box('stone', -w / 2, -1.5, 0, 0.66, 4.5, 0.66, { tint: 0xcfc4b0 }); b.box('stone', -w / 2, 3, 0, 0.8, 0.14, 0.8, { tint: 0xe2d8c6 });
        for (let k = 0; k < 9; k++) b.beam('metal', [-w / 2 + 0.5 + k * ((w - 0.9) / 8), 2.72, 0], [-w / 2 + 0.5 + k * ((w - 0.9) / 8), 3.15, 0], 0.03, 0.03, { tint: 0x231f1d, bevel: 0 });
      });
    }
  };
  run(598, 143.6, 598, 119); run(598, 119, 704, 119); run(704, 119, 706, 213); run(706, 213, 625, 213); run(625, 213, 606, 206); run(598, 200, 598, 156.4);
  b.at(0, 0, 0, () => {
    for (let z = 161; z < 199; z += 2) if (Math.abs(z - A.z) > 12) b.drop('hedge', 600, z, { yaw: PI / 2 });
    for (let z = 121.5; z < 141; z += 2) b.drop('hedge', 600, z, { yaw: PI / 2 });
    for (let x = 602; x < 642; x += 2) b.drop('hedge', x, 121.3); for (let x = 660; x < 702; x += 2) b.drop('hedge', x, 121.3);
    for (const [x, z] of [[606, 128], [614, 126.5], [622, 125.5], [638, 125.5], [664, 134], [676, 138], [690, 146], [612, 142], [603.5, 160], [602.5, 195], [690, 160]]) b.drop((x + z) % 2 ? 'topiaryCone' : 'topiaryDrum', x, z);
  }, 0);
  b.at(G.x, G.z, G.yaw, () => {
    for (const s of [-1, 1]) {
      b.box('brickRed', s * 5.6, -1, 0, 1.7, 5.6, 1.7, { tint: 0xa9796a, solid: true }); for (const y of [0, 1.5, 3]) b.box('stone', s * 5.6, y, 0, 1.84, 0.26, 1.84, { tint: 0xd9cfbd }); b.box('stone', s * 5.6, 4.6, 0, 2.1, 0.3, 2.1, { tint: 0xe2d8c6, bevel: 0.04 });
      // bitten golden apples on the piers
      b.ball('gold', s * 5.6, 5.6, 0, 0.75, { sy: 0.9 }); b.ball('plain', s * 5.15, 5.75, 0.45, 0.32, { tint: 0xf6ecd0 }); b.tube('bark', [[s * 5.6, 6.2, 0], [s * 5.65, 6.6, 0.05]], 0.05, { tint: 0x6a4a2c });
      b.sign({ x: s * 5.6, y: 1.95, z: 0.88, w: 1.15, h: 0.95, text: s < 0 ? 'DELIVERIES:\nLEAVE FOOD' : 'VISITORS:\nARE FOOD', sub: s < 0 ? 'then leave' : undefined, bg: '#2a1612', fg: '#efc264', border: '#b9822c', board: false });
      b.prop('streetLamp', s * 8, b.gy(s * 8, 1.6), 1.6); b.light(s * 8, 4, 1.6, { intensity: 24 });
      b.sign({ x: s * 9.2, y: 0.25, z: 0.28, w: 1.5, h: 2.1, text: '', board: false, paint: poster(s < 0 ? 'PAY YOUR RENT' : 'TRY HIS CUISINE', s < 0 ? 'IN APPLES' : 'OR BE IT', undefined, s < 0 ? 'stern' : 'grin') });
    }
    b.tube('metal', [[-4.9, 4.4, 0], [-3.4, 5.5, 0], [0, 6.2, 0], [3.4, 5.5, 0], [4.9, 4.4, 0]], 0.07, { smooth: 24, tint: 0x231f1d });
    b.sign({ x: 0, y: 4.9, z: 0, w: 5.2, h: 0.95, text: 'HWANG MANOR', bg: '#1d1412', fg: '#e5b04a', border: '#c98f2e', double: true, lit: true, board: 'metal' });
    // iron leaves swing open when somebody walks up
    const leaves = [-1, 1].map((s) => b.moving(s * 4.7, 0, 0, 0, () => {
      const w = 4.6, I = { tint: 0x231f1d, bevel: 0 };
      for (const y of [0.15, 1.2, 3]) b.box('metal', -s * w / 2, y, 0, w, 0.08, 0.06, I);
      for (let i = 0; i <= 15; i++) { const x = -s * (i / 15) * w, t = 3.05 + Math.sin((i / 15) * 1.5) * 0.7; b.cyl('metal', x, 0.1, 0, 0.022, t, { ...I, seg: 6 }); b.cyl('gold', x, t + 0.1, 0, 0.04, 0.16, { r2: 0, seg: 6 }); }
      b.torus('gold', -s * w / 2, 2.1, 0, 0.6, 0.045, { rx: PI / 2 }); b.torus('gold', -s * w / 2, 2.1, 0, 0.32, 0.03, { rx: PI / 2 });
    }));
    const bar = b.world(0, 0, 0), door = ctx.physics.addBox(bar.x, bar.z, 4.7, 0.12, b.wyaw(), bar.y, bar.y + 3.2, { tag: 'hwangGate' });
    let open = 0;
    b.tick((dt) => {
      const p = ctx.player.pos;
      const want = p && Math.hypot(p.x - bar.x, p.z - bar.z) < 13 ? 1 : 0;
      open = THREE.MathUtils.clamp(open + (want - open) * Math.min(1, dt * 2.2), 0, 1);
      door.enabled = open < 0.25;
      leaves[0].rotation.y = open * 1.5; leaves[1].rotation.y = -open * 1.5;
    }, 160);
  });
  b.at(575, 138, -PI / 2 - 0.45, () => {
    const W = 9, H = 4;
    for (const s of [-1, 1]) { b.box('wood', s * 3, b.gy(s * 3, 0) - 0.5, -0.3, 0.28, 5 - b.gy(s * 3, 0), 0.28, { tint: 0x7d654c, solid: true }); b.beam('wood', [s * 3, 3, -0.3], [s * 3, b.gy(s * 3, -2.4), -2.4], 0.16, 0.16, { tint: 0x7d654c }); }
    b.sign({ x: 0, y: 2.6, z: 0, w: W, h: H, res: 110, text: '', paint: billboard('EAT OR', 'BE EATEN', 'A message from your landlord, A. B. Hwang', undefined, 'bite'), board: 'planks' });
    b.box('planks', 0, 2.4, 0.5, W, 0.08, 0.9, { tint: 0x8b6f50 }); for (let i = 0; i < 4; i++) b.tube('metal', [[-3.6 + i * 2.4, 2.45, 0.9], [-3.6 + i * 2.4, 2.2, 1.5], [-3.6 + i * 2.4, 2.5, 1.7]], 0.03, { tint: 0x333333, smooth: 6 });
    b.light(0, 4.5, 3, { intensity: 40, dist: 16 });
  });
  void blob; void CHROME; void GLOSS; void label;
}
