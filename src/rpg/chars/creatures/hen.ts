import * as THREE from 'three';
import { Blob, Blueprint, PI, box, clamp01, cone, lathe, tor, type V3 } from './kit';
import { eye } from './parts';
import { TILE, type Card } from './pelt';
import { S } from './surface';
import type { Species } from './view';

/** evilwitchwhoisachicken: a laced mahogany hen, feather by feather, under a felt hat that has seen some weather. */
const RUST = 0xa35a28, DARK = 0x5f2913, GOLD = 0xbd7a30, INK = 0x16171b, FLUFF = 0x4a3a33;
function plumage(p: THREE.Vector3, n: THREE.Vector3): Card | null {
  const ax = Math.abs(p.x);
  if (p.y > 0.578) { // head: short and tight, bare round the eye
    if (p.z > 0.172 && p.y < 0.632 && ax > 0.018) return null;
    if (p.z > 0.222) return null;
    return { len: 0.022, wid: 0.011, tile: TILE.HACKLE, dir: [0, -0.35, -1], c: GOLD, gap: 0.0052, lift: 0.1, vary: 0.2 };
  }
  if (p.y > 0.43 && p.z > 0.05) return { len: 0.05 + (0.578 - p.y) * 0.42, wid: 0.021, tile: TILE.HACKLE, dir: [n.x * 0.2, -1, -0.28], c: p.y > 0.5 ? GOLD : 0xc27432, gap: 0.0088, lift: 0.17, bend: 0.6, vary: 0.2, mess: 0.12 };
  if (p.y < 0.215) return { len: 0.036, wid: 0.03, tile: TILE.DOWN, dir: [0, -1, -0.35], c: FLUFF, gap: 0.011, lift: 0.25, vary: 0.25, mess: 0.4 };
  if (n.y < -0.55) return { len: 0.05, wid: 0.04, tile: TILE.DOWN, dir: [0, -0.3, -1], c: FLUFF, gap: 0.016, lift: 0.3, vary: 0.25, mess: 0.4 };
  if (p.z < -0.07 && p.y > 0.37) return { len: 0.085, wid: 0.022, tile: TILE.HACKLE, dir: [n.x * 0.35, -0.3, -1], c: 0x9a4a1e, gap: 0.0105, lift: 0.16, bend: 0.5, vary: 0.2 };
  const front = clamp01(n.z), big = clamp01((0.42 - p.y) / 0.2);
  return { len: 0.043 + big * 0.014, wid: 0.036 + big * 0.012, tile: TILE.LACED, dir: [0, -0.55 - front, -0.75], c: front > 0.4 ? RUST : 0x8c401c, gap: 0.0155 + big * 0.003, lift: 0.2, bend: 0.55, cup: 0.2, vary: 0.14, mess: 0.1 };
}
function hat(): THREE.BufferGeometry {
  const g = lathe([[0.005, 0.012], [0.056, 0.008], [0.1, -0.003], [0.136, -0.012], [0.139, -0.006], [0.1, 0.004], [0.062, 0.015], [0.055, 0.032], [0.048, 0.07], [0.041, 0.105], [0.03, 0.15], [0.017, 0.195], [0.007, 0.228], [0, 0.236]], 56);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z), a = Math.atan2(x, z), h = Math.max(0, y - 0.03);
    // a slouched cone with two creases, and a brim that has been sat on
    const k = Math.max(0, h - 0.07);
    x += k * k * 3.4; z -= k * 0.5 + k * k * 2.2; y -= k * k * 2.3;
    const cr = Math.exp(-(((h - 0.085) / 0.012) ** 2)) + 0.7 * Math.exp(-(((h - 0.135) / 0.01) ** 2));
    x *= 1 - cr * 0.1 * (1 + Math.sin(a * 3)); z *= 1 - cr * 0.08;
    if (r > 0.066 && h < 0.02) y += ((r - 0.066) / 0.07) ** 1.4 * (0.02 * Math.sin(a * 2 + 0.7) + 0.009 * Math.sin(a * 5 + 2));
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
function henBp(): Blueprint {
  const b = new Blueprint(); b.height = 0.86; b.radius = 0.25;
  b.j('body', 'root', 0, 0.31, 0); b.j('neck', 'body', 0, 0.12, 0.1); b.j('head', 'neck', 0, 0.17, 0.085); b.j('jaw', 'head', 0, -0.012, 0.045); b.j('hat', 'head', 0, 0.036, -0.012); b.j('tail', 'body', 0, 0.08, -0.17);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.j('wing' + k, 'body', s * 0.1, 0.09, 0.07); b.j('leg' + k, 'body', s * 0.055, -0.08, 0.01); b.j('shank' + k, 'leg' + k, 0, -0.095, -0.03); b.j('foot' + k, 'shank' + k, 0, -0.115, 0.012);
  }
  const B = new Blob();
  B.ell('body', [0, 0.315, 0.065], [0.112, 0.118, 0.118], 0.06).ell('body', [0, 0.3, -0.04], [0.118, 0.112, 0.15], 0.07).ell('body', [0, 0.37, -0.13], [0.066, 0.072, 0.105], 0.07)
    .limb('neck', [0, 0.38, 0.09], [0, 0.56, 0.175], 0.082, 0.041, 0.06).ell('head', [0, 0.6, 0.186], [0.034, 0.037, 0.046], 0.025);
  for (const s of [1, -1]) B.limb('leg' + (s > 0 ? 'L' : 'R'), [s * 0.055, 0.25, 0.01], [s * 0.055, 0.155, -0.014], 0.056, 0.025, 0.03);
  b.skin(B, S.skin(0x6a3a1a, 0.8), { cell: 0.011, blend: 0.02, cards: plumage });
  // folded wings: coverts shingled over the flight feathers
  for (const s of [1, -1]) {
    const w = 'wing' + (s > 0 ? 'L' : 'R'), W = new Blob();
    W.ell(w, [s * 0.112, 0.35, 0.0], [0.026, 0.068, 0.115], 0.03);
    b.skin(W, S.skin(0x5a2c14, 0.8), { cell: 0.011, blend: 0.02, cards: (p, n) => {
      if (n.x * s < -0.25) return null;
      const low = clamp01((0.37 - p.y) / 0.06);
      return { len: 0.036 + low * 0.024, wid: 0.03 + low * 0.008, tile: TILE.LACED, dir: [0, -0.35, -1], c: low > 0.5 ? DARK : 0x85401e, gap: 0.0125 + low * 0.004, lift: 0.12, bend: 0.7, cup: 0.16, vary: 0.14, mess: 0.08 };
    } });
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      b.plume(w, [s * (0.032 - t * 0.008), -0.085 + t * 0.045, -0.03 - t * 0.035], [s, 0.25, 0], { len: 0.165 - t * 0.025, wid: 0.042, tile: TILE.FLIGHT, dir: [-s * 0.18, -0.02 - t * 0.12, -1], c: i % 3 ? 0x2a1a16 : 0x3a2018, ir: 0.45, gap: 0, lift: 0.03, bend: 0.2, mess: 0.03, vary: 0.1 });
    }
    // the tail is a tent: a fan on each side, longest on top
    for (let i = 0; i < 13; i++) {
      const a = 1.3 - i * 0.095;
      b.plume('tail', [s * (0.004 + i * 0.0022), 0.03 - i * 0.005, -0.02 - i * 0.002], [s, 0.05 + i * 0.06, 0.2], { len: 0.2 - i * 0.006 + (i % 2) * 0.014, wid: 0.062, tile: i < 3 ? TILE.SICKLE : TILE.FLIGHT, dir: [s * (0.05 + i * 0.03), Math.sin(a), -Math.cos(a)], c: INK, ir: 0.8, gap: 0, lift: 0.06, bend: 0.3, mess: 0.05, vary: 0.15 });
    }
    for (let i = 0; i < 9; i++) {
      const a = 1.1 - i * 0.13;
      b.plume('tail', [s * (0.016 + i * 0.004), 0.026 - i * 0.009, -0.004], [s, 0.2 + i * 0.08, 0.2], { len: 0.1 + (i % 3) * 0.012, wid: 0.04, tile: TILE.LACED, dir: [s * 0.16, Math.sin(a), -Math.cos(a)], c: i % 2 ? DARK : 0x241a18, ir: 0.4, gap: 0, lift: 0.16, bend: 0.5, mess: 0.1 });
    }
  }
  // bare red face, comb and wattles
  const red = S.skin(0xa81c18, 0.58), F = new Blob();
  F.noise = (x, y, z) => 0.0005 * (Math.sin(x * 900) * Math.sin(y * 950 + 1) * Math.sin(z * 870)) + 0.0002 * Math.sin(y * 1700 + z * 1300);
  for (const s of [1, -1]) F.ell('head', [s * 0.025, 0.604, 0.2], [0.0125, 0.024, 0.029], 0.008).ell('jaw', [s * 0.0105, 0.553, 0.222], [0.0068, 0.023, 0.0125], 0.004).limb('jaw', [s * 0.009, 0.585, 0.222], [s * 0.0105, 0.558, 0.222], 0.006, 0.006, 0.006).ell('head', [s * 0.036, 0.585, 0.176], [0.0045, 0.012, 0.0085], 0.004);
  F.limb('head', [0, 0.632, 0.236], [0, 0.641, 0.16], 0.0068, 0.008, 0.008);
  [[0.238, 0.014], [0.22, 0.026], [0.2, 0.03], [0.18, 0.026]].forEach(([z, h]) => F.limb('head', [0, 0.637, z], [0, 0.64 + h, z - 0.005], 0.0066, 0.0034, 0.005));
  b.skin(F, red, { cell: 0.0042, blend: 0.004 });
  const H = new Blob();
  H.limb('head', [0, 0.607, 0.222], [0, 0.603, 0.25], 0.0142, 0.0085, 0.006).limb('head', [0, 0.603, 0.25], [0, 0.592, 0.266], 0.0085, 0.0028, 0.006);
  b.skin(H, S.gloss(0xb88a44, 0.38), { cell: 0.0036, blend: 0.004, paint: (p, _n, c) => { c.multiplyScalar(1.1 - clamp01((p.z - 0.245) / 0.02) * 0.35); } });
  const L = new Blob();
  L.limb('jaw', [0, 0.592, 0.224], [0, 0.588, 0.254], 0.0095, 0.004, 0.004);
  b.skin(L, S.gloss(0x9a7238, 0.42), { cell: 0.0036, blend: 0.004 });
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    eye(b, 'head', [s * 0.0325, 0.009, 0.019], 0.0098, [s, 0.06, 0.34], { iris: 0xd9731c, white: 0x6a1a10, pr: 0.52, ir: 1.15 });
    b.add('head', tor(0.0094, 0.0021, 8, 22), red, { p: [s * 0.0348, 0.0092, 0.0197], r: [-0.06, s * 1.24, 0] });
    b.add('head', box(0.002, 0.0026, 0.007, 0.001), S.gloss(0x1b120c, 0.7), { p: [s * 0.011, 0.012, 0.05] });
    // scaled shanks, jointed toes, dark claws
    const T = new Blob(), x = s * 0.055, sh = 'shank' + k, ft = 'foot' + k;
    T.limb(sh, [x, 0.155, -0.016], [x, 0.03, -0.006], 0.0125, 0.0098, 0.01).ell(sh, [x, 0.14, -0.02], [0.0135, 0.016, 0.015], 0.01).ell(ft, [x, 0.02, 0], [0.014, 0.012, 0.016], 0.012);
    const toes: [number, number][] = [[-0.55, 0.066], [0, 0.082], [0.55, 0.066], [PI - s * 0.25, 0.034]];
    for (const [a, len] of toes) {
      const X = Math.sin(a), Z = Math.cos(a);
      T.limb(ft, [x, 0.016, 0], [x + X * len * 0.55, 0.013, Z * len * 0.55], 0.0085, 0.0066, 0.005).limb(ft, [x + X * len * 0.55, 0.013, Z * len * 0.55], [x + X * len, 0.008, Z * len], 0.0066, 0.0048, 0.004);
      b.add(ft, cone(0.0038, 0.02, 8), S.gloss(0x3a2c20, 0.45), { p: [X * (len + 0.009), -0.0165 + 0.008 - 0.0015, Z * (len + 0.009)], r: [PI / 2 + 0.22, 0, 0].map((v, i) => (i === 0 ? v : i === 1 ? 0 : 0)) as V3, ...(a ? { r: [PI / 2 + 0.22, a, 0] as V3 } : {}) });
    }
    T.noise = (px, py, pz) => 0.0007 * Math.sin(py * 620) * (py > 0.03 ? 1 : 0) + (py < 0.03 ? 0.0006 * Math.sin(Math.hypot(px - x, pz) * 560) : 0);
    b.skin(T, S.skin(0xc89332, 0.5), { cell: 0.0048, blend: 0.006 });
  }
  const r: V3 = [-0.2, 0.25, 0.1];
  b.add('hat', hat(), S.cloth(0x2b2338), { r });
  b.add('hat', tor(0.0555, 0.0075, 8, 40), S.cloth(0x6a2f9a), { p: [0, 0.026, -0.004], r: [PI / 2 - 0.2, 0, 0.1], s: [1, 1, 1.5] });
  b.add('hat', box(0.03, 0.026, 0.005, 0.0022), S.copper(0xcaa04a), { p: [0.006, 0.037, 0.056], r: [-0.25, 0.1, 0.1] }).add('hat', box(0.017, 0.013, 0.007, 0.0015), S.cloth(0x3a1b55), { p: [0.006, 0.037, 0.0565], r: [-0.25, 0.1, 0.1] });
  return b;
}

export const witchHen: Species = {
  build: henBp, death: 'fall', stiff: 26, scale: 1.32,
  slots: { head: ['hat', [0, 0.1, 0]] },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.4), a = v.phase * 9;
    for (const [k, o] of [['L', 0], ['R', PI]] as const) {
      const s = Math.sin(a + o), up = Math.max(0, Math.cos(a + o)) * mv;
      v.r('leg' + k, -s * 0.55 * mv - up * 0.35); v.r('shank' + k, up * 0.9); v.r('foot' + k, s * 0.4 * mv - up * 0.3);
    }
    const jerk = Math.floor(t * 1.3), y = Math.sin(jerk * 12.9) * 0.7; // chickens look in steps
    v.r('neck', 0.06); v.r('head', Math.sin(jerk * 7.1) * 0.2 + v.lookPitch, v.lookYaw || y, Math.sin(jerk * 3.3) * 0.12); v.p('neck', 0, 0, Math.sin(a * 2) * 0.025 * mv);
    v.r('tail', Math.sin(t * 1.7) * 0.05 + (Math.sin(t * 0.9) > 0.94 ? 0.25 * Math.sin(t * 30) : 0)); v.p('body', 0, Math.sin(t * 2.6) * 0.0025);
    if (!v.act && mv < 0.1 && !v.lookYaw && Math.sin(t * 0.7) > 0.7) { v.r('body', 0.5); v.r('neck', 0.9 + Math.sin(t * 15) * 0.35); v.r('legL', -0.5); v.r('legR', -0.5); }
    if (v.talking || v.is('talk')) { v.r('jaw', 0.4 * Math.abs(Math.sin(t * 14))); v.r('neck', -0.16 * Math.abs(Math.sin(t * 7))); v.r('head', 0.1 * Math.sin(t * 9)); }
    if (v.is('cast', 'castRaise', 'summon', 'cheer', 'taunt', 'wave') || v.attacking) {
      const k = v.bump(), f = Math.sin(t * 40) * 0.4 * k;
      v.r('wingL', 0, 0.3 * k, 1.5 * k + f); v.r('wingR', 0, -0.3 * k, -1.5 * k - f); v.r('neck', -0.3 * k); v.r('tail', -0.3 * k); v.p('body', 0, 0.05 * k * Math.abs(Math.sin(t * 20)));
    }
  },
};
