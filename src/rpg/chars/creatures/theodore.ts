import * as THREE from 'three';
import { biped } from './animals';
import { Blob, Blueprint, PI, clamp01, mix, rng, sph, tube, type V3 } from './kit';
import { eye } from './parts';
import { TILE, type Card } from './pelt';
import { S } from './surface';
import type { Species } from './view';

/** Theodore: a chipmunk in a green hoodie whose cheeks arrive a second before he does. Master of silicone. */
const TAN = 0xc98f58, PALE = 0xe2b583, RUSSET = 0x9a5a2c, HAIR = 0x2b1d15;
const T1 = new THREE.Color(TAN), T2 = new THREE.Color(PALE), T3 = new THREE.Color();
const tone = (y: number, near: number) => T3.copy(T1).lerp(T2, clamp01((0.97 - y) / 0.09) * 0.75 + near * 0.15).getHex();
function headFur(p: THREE.Vector3): Card | null {
  const x = Math.abs(p.x), y = p.y, z = p.z;
  if (y > 1.215 || (y > 1.045 && z < -0.03) || (y > 1.1 && z < 0.08 && x > 0.17)) return null; // under the hair
  const face = Math.hypot((p.x) / 0.15, (y - 1.05) / 0.15), near = clamp01(1.25 - face) * (z > 0.1 ? 1 : 0);
  if (near > 0.15 && Math.hypot(x - 0.088, (y - 1.126) * 1.5) < 0.042) return null; // lids stay clean
  if (y < 0.984 && y > 0.955 && x < 0.05 && z > 0.2) return null; // lips
  if (x < 0.03 && y > 1.042 && y < 1.09 && z > 0.2) return null; // nose
  const cheek = clamp01((x - 0.14) / 0.12);
  return { seg: 2, len: mix(0.046 + cheek * 0.014, 0.024, near), wid: mix(0.036, 0.027, near), tile: TILE.FUR, dir: [Math.sign(p.x) * (0.5 + cheek), -0.45, -0.75 + cheek * 0.25], c: tone(y, near), gap: mix(0.0115, 0.0082, near), lift: mix(0.34, 0.06, near), bend: 0.4, vary: 0.16 - near * 0.1, mess: 0.3, cup: 0.05 };
}
const furOn = (c: number, len: number, dir: V3, gap = 0.014, lift = 0.35) => (p: THREE.Vector3): Card => ({ seg: 2, len: len * 1.3, wid: 0.036, tile: TILE.FUR, dir, c: p.y > 9 ? 0 : c, gap, lift, vary: 0.18, mess: 0.35, cup: 0.05 });

function bp(): Blueprint {
  const b = new Blueprint(); b.height = 1.36; b.radius = 0.42;
  b.j('body', 'root', 0, 0.34, 0); b.j('chest', 'body', 0, 0.2, 0); b.j('head', 'chest', 0, 0.26, 0.01); b.j('jaw', 'head', 0, 0.12, 0.12);
  b.j('cheekL', 'head', 0.2, 0.16, 0.08); b.j('cheekR', 'head', -0.2, 0.16, 0.08); b.j('lidL', 'head', 0.088, 0.326, 0.2); b.j('lidR', 'head', -0.088, 0.326, 0.2);
  b.j('earL', 'head', 0.265, 0.36, -0.03); b.j('earR', 'head', -0.265, 0.36, -0.03); b.j('tail', 'body', 0, -0.02, -0.16); b.j('tail2', 'tail', 0, 0.26, -0.14); b.j('tail3', 'tail2', 0, 0.26, 0.0);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.j('arm' + k, 'chest', s * 0.2, 0.12, 0); b.j('fore' + k, 'arm' + k, s * 0.06, -0.17, 0.01); b.j('hand' + k, 'fore' + k, s * 0.01, -0.15, 0.03);
    b.j('leg' + k, 'body', s * 0.1, -0.06, 0); b.j('shin' + k, 'leg' + k, 0, -0.13, 0.01); b.j('foot' + k, 'shin' + k, 0, -0.11, -0.01);
  }
  // ── head: a small face lost between two enormous cheeks ──
  const B = new Blob();
  B.ell('head', [0, 1.14, 0], [0.235, 0.215, 0.215], 0.07).ell('head', [0, 0.98, 0.05], [0.23, 0.15, 0.19], 0.09);
  for (const s of [1, -1]) B.ell(s > 0 ? 'cheekL' : 'cheekR', [s * 0.235, 0.955, 0.055], [0.185, 0.16, 0.185], 0.09).ell('head', [s * 0.088, 1.135, 0.185], [0.05, 0.034, 0.03], 0.03);
  B.ell('jaw', [0, 0.9, 0.13], [0.13, 0.07, 0.1], 0.07).ell('head', [0, 1.0, 0.175], [0.075, 0.055, 0.055], 0.05);
  B.ell('head', [0, 1.1, 0.215], [0.02, 0.05, 0.022], 0.03).ell('head', [0, 1.064, 0.238], [0.027, 0.021, 0.026], 0.018);
  for (const s of [1, -1]) B.ell('head', [s * 0.024, 1.059, 0.226], [0.0155, 0.0145, 0.02], 0.01);
  const skin = new THREE.Color(0xb9814f), pink = new THREE.Color(0xb8664a), scalp = new THREE.Color(HAIR);
  b.skin(B, S.skin(0xb9814f, 0.55), { cell: 0.0125, blend: 0.03, cards: headFur, paint: (p, _n, c) => {
    c.copy(skin);
    if (p.z > 0.19 && Math.abs(p.x) < 0.05 && p.y > 1.03 && p.y < 1.09) c.lerp(pink, 0.15);
    c.lerp(scalp, clamp01((p.y - 1.2) * 20) + (p.z < -0.03 ? clamp01((p.y - 1.03) * 20) : 0) > 0.5 ? 1 : 0);
    return c.r < 0.05 ? S.cloth(HAIR) : undefined;
  } });
  // nostrils, the line under the nose and a small, unimpressed mouth
  for (const s of [1, -1]) b.add('head', sph(0.0078, 12, 8), S.skin(0x24100a, 0.9), { p: [s * 0.0145, 1.0495 - 0.8 - 0.0, 0.2435], s: [1.15, 0.8, 0.9] });
  const lip = (pts: V3[], r: number, c: number, j: string, o: number, oz: number) => b.add(j, tube(pts.map(([x, y, z]): V3 => [x, y - o, z - oz]), (t) => r * (0.25 + 0.75 * Math.sin(Math.max(0.02, Math.min(0.98, t)) * PI)), 20, 8), S.skin(c, 0.45));
  lip([[-0.05, 0.967, 0.212], [-0.025, 0.978, 0.229], [0, 0.981, 0.235], [0.025, 0.978, 0.229], [0.05, 0.967, 0.212]], 0.0042, 0xa0604a, 'head', 0.8, -0.008);
  lip([[-0.056, 0.958, 0.209], [-0.025, 0.973, 0.231], [0, 0.976, 0.2375], [0.025, 0.973, 0.231], [0.056, 0.958, 0.209]], 0.003, 0x3a1710, 'head', 0.8, -0.008);
  lip([[-0.046, 0.96, 0.213], [-0.022, 0.966, 0.231], [0, 0.9675, 0.237], [0.022, 0.966, 0.231], [0.046, 0.96, 0.213]], 0.005, 0xa8654e, 'jaw', 0.92, 0.115);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    eye(b, 'head', [s * 0.088, 0.326, 0.189], 0.0265, [s * 0.12, -0.02, 1], { iris: 0x1f1310, white: 0xcfc2b2, pr: 0.34, ir: 0.72 });
    // heavy lids, nearly shut, turned down at the outside
    const L = new Blob();
    L.ell('lid' + k, [s * 0.088, 1.1475, 0.1965], [0.0385, 0.0225, 0.0335], 0.01, [0.1, 0, s * -0.13]);
    b.skin(L, S.skin(0xc2845a, 0.5), { cell: 0.005, blend: 0.01 });
    const D = new Blob();
    D.ell('head', [s * 0.087, 1.1005, 0.193], [0.038, 0.017, 0.0335], 0.01, [-0.1, 0, s * -0.1]);
    b.skin(D, S.skin(0xbd7f58, 0.5), { cell: 0.005, blend: 0.01 });
    b.add('lid' + k, tube([[-0.036, 0.0005, 0.021], [-0.012, -0.0045, 0.031], [0.012, -0.0045, 0.031], [0.036, 0.0005, 0.021]].map(([x, y, z]): V3 => [x, y + 0.0015 - s * x * 0.13, z + 0.004]), 0.0026, 14, 6), S.skin(0x1a0f0b, 0.8));
    // round furry ears, low on the sides
    const e = new Blob(), q: V3 = [0, s * 0.55, s * -0.35];
    e.ell('ear' + k, [s * 0.285, 1.165, -0.025], [0.072, 0.088, 0.026], 0.02, q).ell('ear' + k, [s * 0.287, 1.165, 0.012], [0.05, 0.064, 0.026], 0.02, q, true);
    b.skin(e, S.skin(0xb06a42, 0.6), { cell: 0.0095, blend: 0.02, paint: (p, n, c) => { if (n.z > 0.35) c.multiplyScalar(0.9); void p; }, cards: (p, n) => (n.z > 0.55 && Math.hypot(Math.abs(p.x) - 0.287, p.y - 1.165) < 0.055 ? (Math.hypot(Math.abs(p.x) - 0.287, p.y - 1.165) > 0.03 ? { seg: 2, len: 0.034, wid: 0.024, tile: TILE.FUR, dir: [s, 0.3, 0.4], c: PALE, gap: 0.013, lift: 0.5 } : null) : { seg: 2, len: 0.03, wid: 0.026, tile: TILE.FUR, dir: [s * 0.8, 0.8, -0.2], c: TAN, gap: 0.0105, lift: 0.3, vary: 0.2, mess: 0.3 }) });
    for (let i = 0; i < 10; i++) b.plume('head', [s * (0.072 - 0.036 + i * 0.0088), 0.3765 + Math.sin(i * 0.33) * 0.005 - i * 0.0009, 0.212 - i * 0.0015], [0, 0.1, 1], { len: 0.024, wid: 0.014, tile: TILE.FUR, dir: [s, 0.25 - i * 0.07, 0], c: 0x20140e, gap: 0, lift: 0.14, mess: 0.25 }, 3);
  }
  // ── hair: a heavy, choppy mop with a fringe ──
  const r = rng(17), hair = (x: number, y: number, z: number, n: V3, dir: V3, len: number, wid = 0.06, lift = 0.3, bend = 0.9) => b.plume('head', [x, y - 0.8, z], n, { len, wid, tile: TILE.LOCK, dir, c: r() < 0.14 ? 0x49311f : r() < 0.3 ? 0x36251a : HAIR, ir: 0.1, gap: 0, lift, bend, vary: 0.3, mess: 0.4, cup: 0.3 }, 6);
  for (let ring = 0; ring < 11; ring++) {
    const el = 1.45 - ring * 0.19, cnt = Math.round(8 + Math.cos(el) * 42);
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * PI * 2 + ring * 0.37 + r() * 0.1, ce = Math.cos(el), n: V3 = [Math.sin(a) * ce, Math.sin(el), Math.cos(a) * ce];
      const front = Math.cos(a), x = n[0] * 0.238, y = 1.135 + n[1] * 0.222, z = n[2] * 0.215;
      if (y < 1.215 && front > 0.25) continue;
      if (y < 1.0) continue;
      const down: V3 = front > 0.2 ? [n[0] * 0.55 + (r() - 0.5) * 0.5, -0.75, 1] : [n[0] * 1.1, -1, n[2]];
      hair(x, y, z, n, down, 0.11 + r() * 0.05, 0.062, 0.34 + (ring < 4 ? 0.22 : 0), 0.75);
    }
  }
  for (let i = 0; i < 46; i++) { // a crown that never lies down
    const a = r() * PI * 2, el = 0.75 + r() * 0.75, ce = Math.cos(el), n: V3 = [Math.sin(a) * ce, Math.sin(el), Math.cos(a) * ce];
    hair(n[0] * 0.236, 1.137 + n[1] * 0.222, n[2] * 0.214, n, [n[0] + (r() - 0.5) * 1.6, 0.1, n[2] + (r() - 0.5) * 1.6], 0.07 + r() * 0.035, 0.036, 0.75, 0.55);
  }
  for (let i = 0; i < 46; i++) { // the fringe, long enough to hide a brow
    const t = (i + r()) / 46, x = (t - 0.5) * 0.4, z = 0.2 * Math.sqrt(Math.max(0.1, 1 - (x / 0.245) ** 2)) + 0.012;
    hair(x, 1.235 + r() * 0.03 - Math.abs(x) * 0.06, z, [x * 3, 0.35, 1], [x * 1.1 + (r() - 0.5) * 0.35, -1, 0.1], 0.078 + r() * 0.035 + Math.abs(x) * 0.12, 0.042, 0.16, 0.9);
  }
  for (const s of [1, -1]) for (let i = 0; i < 16; i++) hair(s * (0.205 + r() * 0.035), 1.2 - r() * 0.05, 0.1 - r() * 0.16, [s, 0.2, 0.2], [s * 0.1, -1, 0.1], 0.13 + r() * 0.04, 0.05, 0.14, 0.8);
  // ── green hoodie, jeans ──
  const G = new Blob(), wr = (x: number, y: number, z: number) => 0.0035 * Math.sin(y * 60 + Math.sin(x * 23) * 2.2 + z * 17) * clamp01(1 - Math.abs(y - 0.45) * 2.2) + 0.0022 * Math.sin(x * 44 + y * 31);
  G.noise = wr;
  G.ell('chest', [0, 0.58, 0], [0.205, 0.19, 0.17], 0.08).ell('body', [0, 0.41, 0.015], [0.225, 0.15, 0.2], 0.08).box('body', [0, 0.315, 0.005], [0.2, 0.028, 0.175], 0.026, 0.012);
  G.limb('chest', [0.16, 0.755, 0.1], [-0.16, 0.755, 0.1], 0.07, 0.07, 0.05).limb('chest', [0.2, 0.765, 0.02], [0.13, 0.77, -0.15], 0.072, 0.075, 0.05).limb('chest', [-0.2, 0.765, 0.02], [-0.13, 0.77, -0.15], 0.072, 0.075, 0.05).ell('chest', [0, 0.73, -0.17], [0.16, 0.1, 0.075], 0.05);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    G.limb('arm' + k, [s * 0.18, 0.66, 0], [s * 0.265, 0.5, 0.01], 0.085, 0.074, 0.04).limb('fore' + k, [s * 0.265, 0.49, 0.01], [s * 0.27, 0.365, 0.035], 0.074, 0.06, 0.03).limb('fore' + k, [s * 0.27, 0.352, 0.038], [s * 0.27, 0.338, 0.041], 0.052, 0.05, 0.006);
  }
  G.box('body', [0, 0.415, 0.2], [0.115, 0.06, 0.018], 0.016, 0.01);
  b.skin(G, S.cloth(0x4a7d50), { cell: 0.0145, blend: 0.035, paint: (p, _n, c) => { if (p.y > 0.3 && p.y < 0.345 && Math.abs(p.x) < 0.23) c.multiplyScalar(0.86 + 0.14 * Math.sin(p.x * 420)); } });
  for (const s of [1, -1]) b.add('chest', tube([[s * 0.045, 0.19, 0.172], [s * 0.05, 0.13, 0.192], [s * 0.042, 0.05, 0.188], [s * 0.046, -0.01, 0.192]], 0.0055, 20, 7), S.cloth(0xd9d4c4)).add('chest', sph(0.009, 10, 8), S.cloth(0xd9d4c4), { p: [s * 0.046, -0.014, 0.192] });
  const J = new Blob();
  J.noise = (x, y, z) => 0.003 * Math.sin(y * 90 + x * 20 + z * 12);
  J.ell('body', [0, 0.3, 0], [0.18, 0.075, 0.155], 0.05);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; J.limb('leg' + k, [s * 0.1, 0.27, 0], [s * 0.105, 0.155, 0.01], 0.092, 0.078, 0.03).limb('shin' + k, [s * 0.105, 0.15, 0.01], [s * 0.105, 0.085, 0.002], 0.077, 0.071, 0.02); }
  b.skin(J, S.cloth(0x4a5870), { cell: 0.0145, blend: 0.03 });
  // ── paws, feet and a striped bottle-brush of a tail ──
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R', P = new Blob(), hx = s * 0.27, F = new Blob(), fx = s * 0.105;
    P.ell('hand' + k, [hx, 0.3, 0.048], [0.038, 0.045, 0.034], 0.02);
    for (let i = 0; i < 4; i++) P.limb('hand' + k, [hx + (i - 1.5) * 0.019, 0.275, 0.052], [hx + (i - 1.5) * 0.022, 0.235, 0.062], 0.0125, 0.01, 0.008);
    P.limb('hand' + k, [hx - s * 0.03, 0.3, 0.06], [hx - s * 0.048, 0.268, 0.082], 0.0135, 0.0105, 0.01);
    b.skin(P, S.skin(0xb07a50, 0.6), { cell: 0.0085, blend: 0.02, cards: (p, n) => (p.y < 0.262 || n.z > 0.75 ? null : furOn(TAN, 0.022, [0, -1, 0.1], 0.01, 0.22)(p)) });
    F.ell('foot' + k, [fx, 0.048, 0.045], [0.068, 0.046, 0.115], 0.03);
    for (let i = 0; i < 3; i++) F.ell('foot' + k, [fx + (i - 1) * 0.04, 0.032, 0.14], [0.023, 0.026, 0.034], 0.014);
    b.skin(F, S.skin(0xa87048, 0.6), { cell: 0.012, blend: 0.02, cards: (p) => (p.y < 0.016 ? null : furOn(TAN, 0.028, [0, -0.25, 1], 0.0125, 0.25)(p)) });
    for (let i = 0; i < 3; i++) b.add('foot' + k, sph(0.009, 10, 6), S.gloss(0x2a1a12, 0.4), { p: [(i - 1) * 0.042, -0.07, 0.178], s: [0.8, 0.7, 1.8] });
  }
  const T = new Blob();
  T.limb('tail', [0, 0.33, -0.16], [0, 0.55, -0.31], 0.05, 0.085, 0.05).limb('tail2', [0, 0.58, -0.31], [0, 0.82, -0.33], 0.088, 0.092, 0.05).limb('tail3', [0, 0.85, -0.33], [0, 1.0, -0.42], 0.088, 0.05, 0.05);
  b.skin(T, S.skin(0x6a3c1e, 0.8), { cell: 0.016, blend: 0.05, cards: (p, n) => {
    const a = Math.abs(p.x), c = a < 0.018 ? 0x1f130d : a < 0.045 ? 0xe6cfa6 : a < 0.066 ? 0x1f130d : RUSSET;
    return { len: 0.085, wid: 0.042, tile: TILE.FUR, dir: [n.x * 0.5, 1, n.z * 0.3 - 0.2], c: n.z < 0.2 ? c : RUSSET, gap: 0.0165, lift: 0.5, bend: 0.5, vary: 0.2, mess: 0.25 };
  } });
  return b;
}

export const theodore: Species = {
  build: bp, death: 'fall', stiff: 15,
  slots: { handR: ['handR', [0, -0.05, 0.03]], handL: ['handL', [0, -0.05, 0.03]], back: ['chest', [0, 0.1, -0.24]], hip: ['body', [0.24, 0, 0]], head: ['head', [0, 0.56, 0]] },
  dur: { taunt: 1.5 },
  anim(v) {
    const t = v.t, blink = Math.sin(t * 0.83) > 0.985 || Math.sin(t * 1.37 + 2) > 0.992 ? 1 : 0;
    const { mv } = biped(v, { stride: 3.6, bob: 0.05, lean: 0.25 });
    v.r('chest', Math.sin(t * 1.5) * 0.02); v.r('head', v.lookPitch * 0.7, v.lookYaw * 0.9, Math.sin(t * 0.5) * 0.04);
    v.r('lidL', blink * 0.35); v.r('lidR', blink * 0.35); v.p('lidL', 0, blink * -0.012); v.p('lidR', 0, blink * -0.012);
    // he is always, slightly, chewing; the cheeks lag behind everything
    const chew = Math.max(0, Math.sin(t * 0.31)) > 0.5 && !v.talking ? Math.sin(t * 9) : 0, wob = Math.sin(v.phase * 7.2) * 0.03 * mv;
    v.p('jaw', 0, chew * 0.003); v.p('cheekL', 0.003 * chew, wob, 0); v.p('cheekR', -0.003 * chew, wob, 0); v.s('cheekL', 1 + 0.012 * chew); v.s('cheekR', 1 + 0.012 * chew);
    v.r('armL', -0.12, 0, 0.1); v.r('armR', -0.12, 0, -0.1); v.r('foreL', -0.35); v.r('foreR', -0.35);
    v.r('earL', 0, 0, Math.sin(t * 7) > 0.97 ? 0.3 : 0); v.r('earR', 0, 0, Math.sin(t * 6.1) > 0.97 ? -0.3 : 0);
    v.r('tail', -0.1 + Math.sin(t * 1.3) * 0.06 - 0.35 * mv, Math.sin(t * 1.1) * 0.12); v.r('tail2', Math.sin(t * 1.3 - 0.7) * 0.09, Math.sin(t * 1.1 - 0.8) * 0.16); v.r('tail3', Math.sin(t * 1.3 - 1.4) * 0.14, Math.sin(t * 1.1 - 1.6) * 0.2);
    if (v.talking || v.is('talk')) { const m = Math.abs(Math.sin(t * 11) * Math.sin(t * 3.7)); v.p('jaw', 0, -0.014 * m, 0); v.p('cheekL', 0.006 * m, 0.004 * m); v.p('cheekR', -0.006 * m, 0.004 * m); v.r('foreR', -0.5 * Math.max(0, Math.sin(t * 1.9))); v.r('head', 0.03 * Math.sin(t * 5)); }
    const w = v.wind(), h = v.hit();
    if (v.attacking || v.is('throw')) { v.r('armR', -1.9 * w - 0.9 * h); v.r('foreR', -0.8 * w + 0.35 * h); v.r('chest', -0.1 * w + 0.25 * h, -0.5 * w + 0.5 * h); v.p('cheekL', 0, 0.02 * h); v.p('cheekR', 0, 0.02 * h); }
    else if (v.is('taunt', 'summon', 'castRaise', 'cast', 'cheer')) { const k = v.bump(); v.r('armL', -1.5 * k, 0, 0.5 * k); v.r('armR', -1.5 * k, 0, -0.5 * k); v.r('foreL', -0.5 * k); v.r('foreR', -0.5 * k); v.s('cheekL', 1 + 0.12 * k); v.s('cheekR', 1 + 0.12 * k); }
    else if (v.is('wave')) { v.r('armR', -2.3); v.r('foreR', -0.3, 0, Math.sin(t * 8) * 0.5); }
    else if (v.is('sit')) { v.p('body', 0, -0.16); v.r('legL', -1.45, 0.1); v.r('legR', -1.45, -0.1); v.r('shinL', 1.0); v.r('shinR', 1.0); }
  },
};
