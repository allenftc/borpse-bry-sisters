import { lamps } from '../../world/lamps';
import * as THREE from 'three';
import { Blob, Blueprint, box, cap, clamp01, cone, cyl, fin, lathe, mix, PI, rng, sm, sph, tor, tube, type V3 } from './kit';
import { eye } from './parts';
import { K, S, type Surf } from './surface';
import type { CreatureView, Species } from './view';

const C = (h: number) => new THREE.Color(h);

/* ═════════════ Trout: a serious rainbow trout sensei. y = 0 is the water surface. ═════════════ */
function troutBp(): Blueprint {
  const b = new Blueprint();
  b.height = 1.55; b.radius = 0.5;
  // The fish lies along +Z in model space and the `swim` joint pitches him up out of the water.
  b.j('swim', 'root', 0, 0.38, 0);
  b.j('head', 'swim', 0, 0, 0.42); b.j('jaw', 'head', 0, -0.055, 0.14);
  b.j('b1', 'swim', 0, 0, -0.18); b.j('b2', 'b1', 0, 0, -0.34); b.j('b3', 'b2', 0, 0.01, -0.3); b.j('tail', 'b3', 0, 0.01, -0.22);
  b.j('finL', 'swim', 0.13, -0.14, 0.24); b.j('finR', 'swim', -0.13, -0.14, 0.24);
  b.j('dorsal', 'b1', 0, 0.2, 0.02);
  b.j('bandA', 'head', 0, 0.09, -0.2); b.j('bandB', 'bandA', 0, -0.02, -0.2);
  b.j('bandC', 'head', 0.03, 0.06, -0.2); b.j('bandD', 'bandC', 0.02, -0.03, -0.18);
  const y = 0.38, B = new Blob();
  B.ell('swim', [0, y, 0.12], [0.155, 0.235, 0.42], 0.1).ell('b1', [0, y + 0.005, -0.2], [0.15, 0.235, 0.42], 0.1).ell('b2', [0, y + 0.005, -0.5], [0.105, 0.17, 0.34], 0.1)
    .limb('b3', [0, y + 0.01, -0.68], [0, y + 0.012, -0.95], 0.078, 0.05, 0.08).ell('tail', [0, y + 0.012, -1.0], [0.03, 0.1, 0.09], 0.05)
    .ell('head', [0, y + 0.02, 0.5], [0.128, 0.165, 0.27], 0.07).ell('head', [0, y + 0.035, 0.7], [0.075, 0.07, 0.15], 0.06)
    .ell('jaw', [0, y - 0.065, 0.62], [0.072, 0.05, 0.19], 0.035).ell('jaw', [0, y - 0.035, 0.79], [0.035, 0.035, 0.035], 0.04);
  for (const s of [-1, 1]) {
    B.ell('head', [s * 0.088, y + 0.075, 0.56], [0.04, 0.045, 0.06], 0.03) // brow
      .ell('head', [s * 0.135, y - 0.01, 0.37], [0.02, 0.13, 0.1], 0.03, [0, s * 0.18, 0]); // gill plate
  }
  B.box('head', [0, y - 0.018, 0.74], [0.14, 0.008, 0.15], 0.006, 0.014, [0.1, 0, 0], true); // mouth line
  const back = C(0x4d5f26), side = C(0xa9b39a), rose = C(0xd8425c), belly = C(0xf3ede0), gold = C(0x9a8a44), dark = C(0x232a14);
  b.skin(B, S.scales(0x8fa08a), {
    cell: 0.021, blend: 0.03,
    paint: (p, n, c) => {
      const v = (p.y - y) / 0.22, hd = sm(0.3, 0.42, p.z);
      c.copy(belly).lerp(side, sm(-0.75, -0.25, v)).lerp(gold, sm(0.05, 0.4, v) * 0.7).lerp(back, sm(0.25, 0.68, v));
      const band = Math.exp(-((v - 0.03 - 0.05 * Math.sin(p.z * 9)) ** 2) / 0.035) * Math.abs(n.x);
      c.lerp(rose, band * 0.82);
      if (hd > 0) { const cheek = Math.exp(-((p.z - 0.4) ** 2) / 0.012 - ((v + 0.05) ** 2) / 0.2) * Math.abs(n.x); c.lerp(rose, cheek * 0.5); }
      if (p.z > 0.66) c.lerp(dark, sm(0.66, 0.84, p.z) * 0.35 * sm(-0.3, 0.1, v));
      const s: Surf = S.scales(0, hd > 0.5 ? 0.34 : 0.36);
      // `g` on scales is the density of black spots
      s.g = sm(-0.1, 0.45, v) * (hd > 0.5 ? 0.7 : 1);
      return s;
    },
  });
  for (const s of [-1, 1]) {
    eye(b, 'head', [s * 0.098, 0.05, 0.145], 0.041, [s, 0.16, 0.3], { iris: 0xd9b23c, white: 0x2b2a18, pr: 0.5, ir: 0.95 });
    // the stern sensei brow
    b.add('head', tube([[s * 0.06, 0.105, 0.24], [s * 0.105, 0.108, 0.17], [s * 0.128, 0.085, 0.09]], (t) => 0.019 * (1 - t * 0.5), 10, 7), S.fur(0xd8d4c4));
    // gill slits
    for (let i = 0; i < 3; i++) b.add('head', tube([[s * (0.147 - i * 0.002), 0.09, -0.1 - i * 0.02], [s * (0.158 - i * 0.002), -0.03, -0.135 - i * 0.02], [s * (0.115 - i * 0.002), -0.15, -0.08 - i * 0.02]], 0.0055, 12, 5), S.skin(0x7c2b33, 0.3));
    b.add(s > 0 ? 'finL' : 'finR', fin([[0, 0], [-0.045, 0.1], [-0.05, 0.26], [0.0, 0.34], [0.07, 0.27], [0.055, 0.08]], 0.012, 0.04), S.fin(0xc98a5a), { r: [-1.0, 0, -s * 1.9], s: [1, 1, 1] });
    b.add('b2', fin([[0, 0], [-0.03, 0.08], [-0.03, 0.17], [0.04, 0.18], [0.05, 0.04]], 0.01, 0.02), S.fin(0xd0825a), { p: [s * 0.06, -0.14, 0.05], r: [-2.5, 0, -s * 0.5] });
  }
  // dorsal, adipose, anal and the big square tail
  b.add('dorsal', fin([[-0.15, -0.03], [-0.14, 0.11], [-0.08, 0.2], [0.03, 0.15], [0.13, 0.07], [0.15, -0.03]], 0.012), S.fin(0x6f6a3a, 0.35), { r: [0, PI / 2, 0], paint: (p, _n, c) => { if (Math.sin(p.z * 70) * Math.sin(p.y * 75) > 0.45) c.multiplyScalar(0.25); } });
  b.add('b3', fin([[-0.03, -0.01], [0.0, 0.06], [0.05, 0.085], [0.06, 0.03], [0.03, -0.01]], 0.014), S.fin(0x6a6434), { p: [0, 0.07, 0.0], r: [0, PI / 2, 0] });
  b.add('b3', fin([[-0.07, 0], [-0.05, 0.14], [0.03, 0.16], [0.08, 0.02]], 0.012), S.fin(0xcf7a55), { p: [0, -0.07, 0.02], r: [PI, PI / 2, 0] });
  b.add('tail', fin([[-0.06, 0], [-0.17, 0.2], [-0.215, 0.34], [-0.1, 0.285], [0, 0.265], [0.1, 0.285], [0.215, 0.34], [0.17, 0.2], [0.06, 0]], 0.014), S.fin(0x8a7a42), { p: [0, 0, -0.04], r: [-PI / 2, 0, PI / 2], paint: (p, _n, c) => { c.lerp(rose, clamp01(-p.z * 1.6) * 0.5); if (Math.sin(p.y * 62) * Math.sin(p.z * 70) > 0.5) c.multiplyScalar(0.22); } });
  // hachimaki: band, sun disc, knot and two tails
  const ring = tor(0.172, 0.03, 8, 40); ring.scale(0.88, 1.09, 1.7);
  b.add('head', ring, S.cloth(0xf1ece0), { p: [0, 0.0, -0.045], r: [0.28, 0, 0], s: [1, 1, 1.15] });
  b.add('head', cyl(0.036, 0.036, 0.012, 24), S.cloth(0xc4231f), { p: [0, 0.172, 0.016], r: [0.3, 0, 0] });
  b.add('bandA', sph(0.032, 12, 8), S.cloth(0xe8e2d2), { s: [1.3, 0.9, 1] });
  const ribbon = (j: string, l: number) => b.add(j, box(0.06, 0.008, l, 0.003), S.cloth(0xf1ece0), { p: [0, 0, -l / 2] });
  ribbon('bandA', 0.21); ribbon('bandB', 0.2); ribbon('bandC', 0.19); ribbon('bandD', 0.17);
  return b;
}
export const trout: Species = {
  build: troutBp, death: 'fall', stiff: 12, scale: 1.25,
  slots: { handR: ['finR', [0, -0.3, 0.1]], handL: ['finL', [0, -0.3, 0.1]], back: ['b1', [0, 0.2, 0]], head: ['head', [0, 0.2, 0]], hip: ['b2', [0, 0, 0]] },
  dur: { atk2H_spin: 1.1, cheer: 1.3 },
  anim(v) {
    const t = v.t, run = clamp01(v.speed / 5), up = mix(-0.78, -0.12, run);
    v.p('swim', 0, Math.sin(t * 1.5) * 0.035 + 0.05 + run * 0.1); v.r('swim', up + Math.sin(t * 1.1) * 0.04, Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.9) * 0.05);
    const w = t * mix(3.2, 12, run), A = mix(0.13, 0.3, run);
    // the tail trails below the surface
    const sag = (1 - run) * 0.2;
    v.r('b1', sag * 0.3, Math.sin(w) * A * 0.5); v.r('b2', sag, Math.sin(w - 0.8) * A); v.r('b3', sag, Math.sin(w - 1.6) * A * 1.2); v.r('tail', sag * 0.5, Math.sin(w - 2.4) * A * 1.5);
    const fl = Math.sin(t * 3.1) * 0.22;
    v.r('finL', 0, 0, fl - 0.15); v.r('finR', 0, 0, -fl + 0.15);
    v.r('head', -up * 0.55 + v.lookPitch * 0.7 - 0.05, v.lookYaw * 0.7);
    v.r('bandA', -0.5 - up * 0.5 + Math.sin(t * 3.3) * 0.15, Math.sin(t * 2.3) * 0.2); v.r('bandB', -0.3 + Math.sin(t * 3.3 - 1) * 0.25); v.r('bandC', -0.7 - up * 0.5 + Math.sin(t * 2.9 + 1) * 0.15, 0.25); v.r('bandD', -0.3 + Math.sin(t * 2.9) * 0.25);
    v.r('jaw', 0.04 + Math.max(0, Math.sin(t * 2.2)) * 0.05 + (v.talking || v.is('talk') ? 0.16 + 0.16 * Math.sin(t * 17) * Math.sin(t * 5.3) : 0));
    if (v.attacking) {
      const wi = v.wind(), h = v.hit();
      if (v.act?.includes('spin')) { v.r('swim', 0, v.u * PI * 4); v.r('b2', 0, 0.5); v.r('b3', 0, 0.5); }
      else { v.r('swim', -0.35 * wi + 0.9 * h); v.r('b2', 0, -0.9 * wi + 0.8 * h); v.r('b3', 0, -0.9 * wi + 0.9 * h); v.p('swim', 0, 0.1 * wi, 0.5 * h); v.r('finR', -1.2 * wi + 1.6 * h); }
    } else if (v.is('wave', 'cheer', 'cast', 'castRaise', 'summon', 'taunt')) { const k = v.bump(); v.r('finR', -0.6 * k, 0, 1.7 * k + Math.sin(t * 14) * 0.35 * k); if (!v.is('wave')) { v.r('finL', -0.6 * k, 0, -1.7 * k - Math.sin(t * 14) * 0.35 * k); v.p('swim', 0, 0.5 * k); } }
    else if (v.is('talk')) { v.r('finR', -0.3 * Math.max(0, Math.sin(t * 2.1)), 0, 0.8 * Math.max(0, Math.sin(t * 2.1))); v.r('head', Math.sin(t * 3) * 0.05); }
    else if (v.is('eat', 'use')) v.r('jaw', 0.3 * Math.abs(Math.sin(t * 9)));
  },
};

/* ═════════════ Path Guppy: two legs, waders, far too many teeth. ═════════════ */
export function guppyBp(o: { mini?: boolean } = {}): Blueprint {
  const b = new Blueprint(), mini = !!o.mini;
  b.height = 1.95; b.radius = 0.45;
  b.j('body', 'root', 0, 0.92, 0);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('leg' + k, 'body', s * 0.15, 0, 0); b.j('shin' + k, 'leg' + k, 0, -0.42, 0.01); b.j('foot' + k, 'shin' + k, 0, -0.42, 0); }
  b.j('chest', 'body', 0, 0.3, 0); b.j('head', 'chest', 0, 0.3, 0.02); b.j('jaw', 'head', 0, 0.03, 0.06);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('arm' + k, 'chest', s * 0.27, 0.14, 0); b.j('fore' + k, 'arm' + k, s * 0.03, -0.3, 0); b.j('hand' + k, 'fore' + k, 0, -0.3, 0.03); b.j('gill' + k, 'head', s * 0.27, 0.06, -0.06); }
  b.j('tail', 'body', 0, 0.06, -0.24); b.j('tail2', 'tail', 0, 0.02, -0.26); b.j('crest', 'head', 0, 0.44, -0.08);
  const W = (j: string) => b.joints[b.idx[j]].w;
  // skin
  const B = new Blob();
  const hy = W('head').y;
  B.ell('head', [0, hy + 0.17, 0.02], [0.3, 0.29, 0.31], 0.1).ell('head', [0, hy + 0.1, 0.22], [0.245, 0.15, 0.17], 0.08).ell('chest', [0, hy - 0.12, -0.01], [0.27, 0.3, 0.22], 0.12)
    .ell('jaw', [0, hy - 0.035, 0.2], [0.235, 0.085, 0.19], 0.04).ell('tail', [0, 0.99, -0.27], [0.1, 0.13, 0.16], 0.08).limb('tail', [0, 0.99, -0.3], [0, 1.0, -0.5], 0.09, 0.055, 0.06);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R', a = W('arm' + k), f = W('fore' + k), h = W('hand' + k);
    B.ell('head', [s * 0.17, hy + 0.3, 0.16], [0.125, 0.12, 0.12], 0.05) // eye turrets
      .ell('arm' + k, [a.x - s * 0.03, a.y, a.z], [0.1, 0.1, 0.1], 0.08).limb('arm' + k, [a.x, a.y, a.z], [f.x, f.y, f.z], 0.068, 0.05, 0.05).limb('fore' + k, [f.x, f.y, f.z], [h.x, h.y, h.z], 0.056, 0.038, 0.03)
      .ell('hand' + k, [h.x, h.y - 0.05, h.z + 0.01], [0.032, 0.065, 0.055], 0.03);
    for (let i = 0; i < 4; i++) { const z = h.z + (i - 1.3) * 0.036; B.limb('hand' + k, [h.x, h.y - 0.08, z], [h.x + s * 0.01, h.y - 0.2 + Math.abs(i - 1.5) * 0.02, z + (i - 1.3) * 0.022], 0.016, 0.011, 0.012); }
  }
  B.box('head', [0, hy + 0.032, 0.34], [0.3, 0.012, 0.2], 0.01, 0.02, [0.06, 0, 0], true);
  const top = C(mini ? 0x6d7a3c : 0x3f8a6c), low = C(0xb9bf94), red = C(0x7c3a34), yel = C(0xb08a3c);
  b.skin(B, S.scales(0x3c6c60, 0.3), {
    cell: 0.024, blend: 0.03,
    paint: (p, n, c) => {
      const f = clamp01(0.3 - n.y * 0.9 + sm(hy + 0.1, hy - 0.05, p.y) * 0.8) * sm(0.02, 0.16, p.z);
      c.copy(top).lerp(low, f * 0.85);
      c.lerp(yel, Math.max(0, Math.sin(p.y * 16 + Math.sin(p.x * 12) * 1.5)) * 0.25 * (1 - f));
      const lip = Math.exp(-((p.y - hy - 0.03) ** 2) / 0.0009) * sm(0.15, 0.3, p.z); c.lerp(red, lip * 0.8);
      const s = S.scales(0, 0.5); s.m = 0.9; s.g = (1 - f) * 0.5; if (p.y < hy - 0.25 && Math.abs(p.x) > 0.24) { s.k = K.SKIN; s.r = 0.4; s.g = 0; s.m = 0; } return s;
    },
  });
  // mouth lining and needle teeth
  b.add('head', sph(0.2, 20, 12), S.skin(0x3a0d10, 0.25), { p: [0, 0.035, 0.18], s: [1.05, 0.3, 0.95] });
  const r = rng(5);
  for (let i = 0; i < 26; i++) {
    const a = mix(-1.35, 1.35, (i + 0.5) / 26), R = 0.222, x = Math.sin(a) * R, z = 0.18 + Math.cos(a) * 0.172, l = 0.045 + r() * 0.055, up = i % 2 === 0;
    b.add(up ? 'jaw' : 'head', cone(0.0085, l, 6), S.gloss(0xe9dfb8, 0.18), up ? { p: [x * 0.97, 0.0 + l / 2 - 0.01, z - 0.06 - 0.01], r: [0.1, 0, -x * 0.4] } : { p: [x, 0.035 - l / 2 + 0.02, z + 0.01], r: [PI - 0.1, 0, x * 0.4] });
  }
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    eye(b, 'head', [s * 0.2, 0.315, 0.2], 0.108, [s * 0.42, 0.06, 1], { iris: 0xd9a91e, white: 0xe6ddbb, pr: 0.3, ir: 0.68 });
    b.add('head', new THREE.SphereGeometry(0.117, 20, 10, 0, PI * 2, 0, PI * 0.33), S.skin(0x2a4a42, 0.3), { p: [s * 0.2, 0.315, 0.195], r: [0.12, 0, -s * 0.35] });
    b.add('gill' + k, fin([[-0.05, 0], [-0.13, 0.11], [-0.09, 0.19], [-0.02, 0.17], [0.05, 0.21], [0.12, 0.12], [0.05, 0]], 0.014, 0.05), S.fin(0xcf8a33), { r: [0, 0, -s * 1.3] });
    b.add('head', tube([[s * 0.16, 0.03, 0.32], [s * 0.24, -0.04, 0.38], [s * 0.25, -0.17, 0.36]], (t) => 0.011 * (1 - t * 0.8), 10, 6), S.skin(0x35594d, 0.25));
    b.add('hand' + k, fin([[-0.05, 0], [-0.075, 0.1], [0, 0.13], [0.07, 0.1], [0.05, 0]], 0.006), S.fin(0x6e8a5a), { p: [s * 0.005, -0.06, 0.01], r: [PI, PI / 2, 0] });
    // rubber boots
    const sh = S.skin(0x23261f, 0.42);
    b.add('foot' + k, lathe([[0.088, 0.16], [0.085, 0.05], [0.092, -0.02], [0.095, -0.06]]), sh);
    b.add('foot' + k, cap(0.078, 0.13), sh, { p: [0, -0.03, 0.09], r: [PI / 2, 0, 0], s: [1, 1, 0.8] });
    b.add('foot' + k, box(0.17, 0.035, 0.34, 0.016), S.skin(0x15160f, 0.8), { p: [0, -0.078, 0.07] });
  }
  b.add('crest', fin([[-0.2, -0.06], [-0.19, 0.12], [-0.12, 0.25], [-0.03, 0.2], [0.05, 0.22], [0.13, 0.1], [0.2, -0.06]], 0.016), S.fin(0xcf7a2b), { r: [-0.25, PI / 2, 0], paint: (p, _n, c) => { if (Math.sin(p.y * 46) * Math.sin(p.z * 50) > 0.45) c.multiplyScalar(0.2); } });
  // a guppy's ridiculous fan of a tail, torn at the edges
  b.add('tail2', fin([[-0.05, 0], [-0.3, 0.24], [-0.42, 0.5], [-0.3, 0.47], [-0.26, 0.6], [-0.12, 0.5], [-0.03, 0.66], [0.06, 0.52], [0.2, 0.64], [0.27, 0.48], [0.42, 0.52], [0.3, 0.24], [0.05, 0]], 0.016), S.fin(0xd9661f), { p: [0, 0.03, 0.02], r: [-PI / 2 - 0.25, 0, PI / 2], paint: (p, _n, c) => { c.lerp(C(0x23577a), sm(-0.15, -0.5, p.z) * 0.75); if (Math.sin(p.y * 34 + 1) * Math.sin(p.z * 30) > 0.5) c.setHex(0x14130f); } });
  // waders, braces, buckle, patch
  const Wd = new Blob(), rub = S.skin(0x49512f, 0.5);
  Wd.ell('body', [0, 0.96, 0.0], [0.245, 0.2, 0.2], 0.08).ell('chest', [0, 1.18, 0.015], [0.262, 0.2, 0.222], 0.09);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; Wd.limb('leg' + k, [s * 0.145, 0.9, 0], [s * 0.15, 0.5, 0.015], 0.135, 0.1, 0.05).limb('shin' + k, [s * 0.15, 0.5, 0.015], [s * 0.15, 0.16, 0], 0.105, 0.088, 0.04); }
  Wd.box('chest', [0, 1.5, 0], [0.5, 0.13, 0.5], 0.01, 0.01, undefined, true);
  Wd.noise = (x, y2, z) => 0.007 * Math.sin(y2 * 38 + Math.sin(x * 19 + z * 23) * 2.6 + Math.sin(z * 31 + y2 * 9) * 1.4) * Math.sin(x * 9 + z * 13 + y2 * 7) * (1 - sm(0.9, 1.15, y2) * 0.6) + 0.006 * Math.sin(y2 * 21 + x * 14) * (1 - sm(0.45, 0.6, y2));
  b.skin(Wd, rub, { cell: 0.024, blend: 0.04, paint: (p, _n, c) => { c.lerp(C(0x2b2a1c), (1 - sm(0.1, 0.6, p.y)) * 0.6); } });
  for (const s of [1, -1]) {
    b.add('chest', tube([[s * 0.13, 0.12, 0.215], [s * 0.175, 0.24, 0.17], [s * 0.17, 0.3, 0.02], [s * 0.1, 0.16, -0.2], [s * 0.05, 0.05, -0.215]], 0.017, 20, 6), S.cloth(0x7a3324));
    b.add('chest', box(0.06, 0.05, 0.02, 0.008), S.copper(0xc9a04a), { p: [s * 0.13, 0.12, 0.225], r: [-0.3, 0, 0] });
  }
  b.add('chest', box(0.19, 0.13, 0.03, 0.012), S.cloth(0x5c5a36), { p: [0, 0.0, 0.225], r: [-0.05, 0, 0] });
  b.add('chest', tube([[-0.03, 0.07, 0.24], [0, 0.1, 0.25], [0.02, 0.07, 0.25], [0.01, 0.045, 0.25]], 0.004, 10, 5), S.steel(0xd0d4d8)); // fish hook, for irony
  if (!mini) {
    // fishing rod across the back
    b.add('chest', cyl(0.006, 0.014, 1.7, 8), S.wood(0x8a5a2c), { p: [0.05, 0.35, -0.27], r: [0, 0, 0.5] });
    b.add('chest', cyl(0.035, 0.035, 0.04, 16), S.steel(0xa5abb0), { p: [0.28, -0.05, -0.3], r: [PI / 2, 0, 0] });
  }
  return b;
}
/** Shared two-legged walk for fish people. */
export function biped(v: CreatureView, k: { stride?: number; knee?: number; bob?: number; lean?: number; arms?: number } = {}) {
  const run = clamp01(v.speed / 4.5), mv = clamp01(v.speed / 0.6), f = (k.stride ?? 2.9);
  const a = v.phase * f, A = mix(0.3, 0.85, run) * mv;
  for (const [s, o] of [['L', 0], ['R', PI]] as const) {
    const sw = Math.sin(a + o);
    v.r('leg' + s, -sw * A - 0.08 * mv); v.r('shin' + s, (Math.max(0, Math.cos(a + o)) * mix(0.5, 1.25, run) + 0.1) * (k.knee ?? 1) * mv + 0.04);
    v.r('foot' + s, -0.15 * sw * mv); v.r('arm' + s, sw * A * (k.arms ?? 0.7)); v.r('fore' + s, -mix(0.15, 1.1, run) * mv);
  }
  v.p('body', 0, -Math.abs(Math.sin(a)) * (k.bob ?? 0.05) * mv + 0.02 * mv); v.r('body', (k.lean ?? 0.22) * run, 0, Math.sin(a) * 0.05 * mv); v.r('chest', 0, Math.sin(a) * 0.14 * mv);
  return { run, mv, a };
}
export const pathguppy: Species = {
  build: () => guppyBp(), death: 'fall', stiff: 16,
  slots: { handR: ['handR', [0, -0.1, 0.02]], handL: ['handL', [0, -0.13, 0.02]], back: ['chest', [0, 0.1, -0.28]], hip: ['body', [0.26, 0, 0]], head: ['head', [0, 0.5, 0]] },
  dur: { sneak: 1, taunt: 1.2 },
  anim(v) {
    const t = v.t;
    biped(v, { stride: 2.7, bob: 0.07, lean: 0.3 });
    v.r('chest', 0.16 + Math.sin(t * 1.4) * 0.02); v.r('head', -0.1 + v.lookPitch, v.lookYaw + Math.sin(t * 0.37) * 0.06, Math.sin(t * 0.6) * 0.07);
    const br = Math.sin(t * 2.2);
    v.r('jaw', 0.05 + 0.05 * Math.max(0, br)); v.r('gillL', 0, 0.35 * br); v.r('gillR', 0, -0.35 * br);
    v.r('tail', -0.2 + Math.sin(t * 1.1) * 0.06, Math.sin(t * 2.1) * 0.25); v.r('tail2', 0, Math.sin(t * 2.1 - 0.8) * 0.4); v.r('crest', 0, 0, 0); v.s('crest', 1 + 0.06 * br);
    // creeping posture: hands held up like a raptor, twitchy head
    v.r('armL', -0.55, 0, 0.2); v.r('foreL', -0.95); v.r('armR', -0.45, 0, -0.2); v.r('foreR', -1.0); v.r('handR', 0.7); v.r('handL', 0.9);
    if (Math.sin(t * 0.9) > 0.93) v.r('head', 0, 0, 0.35);
    if (v.talking || v.is('talk')) v.r('jaw', 0.15 + 0.2 * Math.abs(Math.sin(t * 13) * Math.sin(t * 4.1)));
    if (v.stance === 'sneak' || v.is('sneak', 'crouch')) { v.p('body', 0, -0.22); v.r('legL', -0.7); v.r('legR', -0.7); v.r('shinL', 1.25); v.r('shinR', 1.25); v.r('footL', -0.5); v.r('footR', -0.5); v.r('chest', 0.35); v.r('head', -0.4); }
    const w = v.wind(), h = v.hit();
    if (v.is('headbutt', 'punch')) { v.r('chest', -0.4 * w + 0.7 * h); v.r('head', -0.45 * w + 0.35 * h); v.r('jaw', 0.9 * w + 0.15 * h); v.p('body', 0, 0.05 * w - 0.12 * h, 0.35 * h); v.r('armL', 0.5 * w - 1.1 * h, 0, 0.9 * w); v.r('armR', 0.5 * w - 1.1 * h, 0, -0.9 * w); }
    else if (v.attacking && v.is('throw', 'atk2H_stab')) { v.r('armR', -1.9 * w + 0.5 * h); v.r('foreR', -0.6 * w + 0.9 * h); v.r('chest', -0.25 * w + 0.35 * h, -0.5 * w + 0.5 * h); }
    else if (v.attacking) { const sd = v.act === 'atk1H_sliceH' ? 1 : -1, a = sd > 0 ? 'L' : 'R'; v.r('chest', 0.1 * h, sd * (0.7 * w - 0.9 * h)); v.r('arm' + a, -1.1 * w - 0.5 * h, 0, sd * (1.1 * w - 0.5 * h)); v.r('fore' + a, 0.5 * h); v.r('jaw', 0.35 * h); v.p('body', 0, 0, 0.2 * h); }
    else if (v.is('taunt', 'summon', 'castRaise', 'cheer')) { const k = v.bump(); v.r('armL', -1.2 * k, 0, 1.2 * k); v.r('armR', -1.2 * k, 0, -1.2 * k); v.r('foreL', 0.7 * k); v.r('foreR', 0.7 * k); v.r('jaw', 1.0 * k); v.r('head', -0.3 * k, 0, Math.sin(t * 40) * 0.08 * k); v.s('crest', 1 + 0.5 * k); v.s('gillL', 1 + 0.6 * k); v.s('gillR', 1 + 0.6 * k); }
    else if (v.is('wave')) { v.r('armR', -1.9); v.r('foreR', 0.4, 0, Math.sin(t * 9) * 0.5); }
  },
};
/** His lantern: brass storm lamp hanging from a ring; attach it to handL. */
export function lanternParts(b: Blueprint, j = 'root', p: V3 = [0, 0, 0]) {
  const [x, y, z] = p, brass = S.copper(0xb98a3a);
  b.add(j, tor(0.055, 0.006, 6, 20), brass, { p: [x, y - 0.04, z] }).add(j, lathe([[0.01, 0.03], [0.035, 0.02], [0.05, 0], [0.085, -0.02], [0.09, -0.03]]), brass, { p: [x, y - 0.11, z] })
    .add(j, cyl(0.062, 0.062, 0.17, 20, true), S.gloss(0xffe2a0, 0.05, 0), { p: [x, y - 0.24, z] }).add(j, sph(0.034, 12, 10), S.glow(0xffb13d, 9), { p: [x, y - 0.25, z], s: [1, 1.7, 1] })
    .add(j, lathe([[0.088, 0.03], [0.095, 0], [0.095, -0.04], [0.0, -0.045]]), brass, { p: [x, y - 0.35, z] });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; b.add(j, cyl(0.005, 0.005, 0.22, 6), brass, { p: [x + Math.cos(a) * 0.078, y - 0.235, z + Math.sin(a) * 0.078] }); }
}

/* ═════════════ Hogs and boars ═════════════ */
interface HogStyle { coat: number; coat2: number; skin: number; bristle: number; n: number; tusk: number; bandana?: number; lantern?: boolean; patch?: number; mane?: number; lop?: boolean }
export const HOG_STYLES: HogStyle[] = [
  { coat: 0x5c4c40, coat2: 0x98866f, skin: 0xb58b7e, bristle: 0x4a3a2e, n: 2600, tusk: 0.07, lantern: true, lop: true }, // Herb
  { coat: 0x4c3a30, coat2: 0x7c6350, skin: 0x9a7063, bristle: 0x2e231d, n: 2800, tusk: 0.1, bandana: 0xb3241c }, // rebels
  { coat: 0xc79078, coat2: 0xe7bda6, skin: 0xdba294, bristle: 0xd9b89e, n: 1500, tusk: 0.05, bandana: 0xb3241c, patch: 0x2c2523 },
  { coat: 0x7d5c40, coat2: 0xb08c69, skin: 0xab7f6e, bristle: 0x6a4a2c, n: 2800, tusk: 0.11, bandana: 0xb3241c },
  { coat: 0x36302e, coat2: 0x5a4e48, skin: 0x75605a, bristle: 0x191615, n: 2800, tusk: 0.12, bandana: 0xb3241c, lop: true },
  { coat: 0xd79c8c, coat2: 0xf0c6b6, skin: 0xe3aa9e, bristle: 0xf0dccb, n: 1100, tusk: 0, lop: true }, // farm hogs
  { coat: 0xcf9482, coat2: 0xecc0ae, skin: 0xdb9f92, bristle: 0xe8cdb9, n: 1100, tusk: 0, patch: 0x3a2f2b },
  { coat: 0x3a2e27, coat2: 0x5d4a3c, skin: 0x4c3c36, bristle: 0x1d1714, n: 4200, tusk: 0.17, mane: 1 }, // wild boar
];
function hogBp(v: number): Blueprint {
  const st = HOG_STYLES[v], b = new Blueprint(), boar = !!st.mane;
  b.height = 1.02; b.radius = 0.48;
  b.j('body', 'root', 0, 0.56, 0);
  b.j('chest', 'body', 0, 0.03, 0.24); b.j('head', 'chest', 0, 0.05, 0.3); b.j('jaw', 'head', 0, -0.09, 0.1);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.j('ear' + k, 'head', s * 0.1, 0.13, 0.02);
    b.j('fl' + k, 'chest', s * 0.14, -0.17, 0.02); b.j('fk' + k, 'fl' + k, 0, -0.22, 0.0); b.j('hl' + k, 'body', s * 0.15, -0.06, -0.36); b.j('hk' + k, 'hl' + k, 0, -0.25, -0.05);
  }
  b.j('tail', 'body', 0, 0.12, -0.55);
  const B = new Blob(), hz = 0.54, H = b.joints[b.idx.head].w;
  B.ell('body', [0, 0.57, -0.15], [0.25, 0.255, 0.42], 0.12).ell('body', [0, 0.52, -0.08], [0.235, 0.235, 0.3], 0.1).ell('chest', [0, 0.6, 0.2], [0.235, 0.27, 0.27], 0.12).ell('body', [0, 0.6, -0.42], [0.21, 0.215, 0.2], 0.1)
    .ell('head', [0, H.y + 0.0, hz + 0.0], [0.165, 0.18, 0.18], 0.1).limb('head', [0, H.y - 0.01, hz + 0.06], [0, H.y - 0.07, hz + 0.34], 0.118, 0.073, 0.07).ell('jaw', [0, H.y - 0.115, hz + 0.17], [0.07, 0.045, 0.14], 0.04).ell('head', [0, H.y - 0.068, hz + 0.375], [0.082, 0.078, 0.026], 0.025);
  if (boar) B.ell('chest', [0, 0.76, 0.14], [0.13, 0.16, 0.26], 0.1);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    B.ell('head', [s * 0.1, H.y - 0.05, hz + 0.07], [0.07, 0.085, 0.09], 0.05).ell('fl' + k, [s * 0.15, 0.5, 0.25], [0.1, 0.17, 0.13], 0.07).limb('fl' + k, [s * 0.145, 0.44, 0.26], [s * 0.145, 0.24, 0.265], 0.07, 0.048, 0.04).limb('fk' + k, [s * 0.145, 0.24, 0.265], [s * 0.145, 0.07, 0.26], 0.047, 0.036, 0.02)
      .ell('hl' + k, [s * 0.15, 0.5, -0.36], [0.115, 0.2, 0.17], 0.07).limb('hl' + k, [s * 0.15, 0.42, -0.35], [s * 0.15, 0.25, -0.41], 0.085, 0.05, 0.04).limb('hk' + k, [s * 0.15, 0.25, -0.41], [s * 0.15, 0.07, -0.385], 0.048, 0.036, 0.02);
    B.ell('head', [s * 0.027, H.y - 0.068, hz + 0.405], [0.013, 0.021, 0.02], 0.01, undefined, true); // nostrils
  }
  B.box('head', [0, H.y - 0.108, hz + 0.28], [0.12, 0.005, 0.12], 0.004, 0.014, [0.22, 0, 0], true);
  B.noise = (x, y, z) => 0.006 * Math.sin(y * 34 + Math.sin(z * 9) * 2) * sm(0.4, 0.55, z) + 0.004 * Math.sin(x * 20 + z * 14) * Math.sin(y * 17);
  const c1 = C(st.coat), c2 = C(st.coat2), sk = C(st.skin), pt = C(st.patch ?? 0);
  const snout = (p: THREE.Vector3) => sm(hz + 0.24, hz + 0.36, p.z);
  const patchy = (p: THREE.Vector3) => st.patch !== undefined && Math.sin(p.x * 7 + 1.2 + v) + Math.sin(p.z * 6.3 + p.y * 4) > 0.75;
  b.skin(B, S.fur(st.coat), {
    cell: 0.022, blend: 0.035,
    paint: (p, n, c) => {
      c.copy(c1).lerp(c2, clamp01(-n.y * 0.7 + 0.25) * sm(0.75, 0.35, p.y));
      if (patchy(p)) c.lerp(pt, 0.9);
      if (p.y < 0.2) c.lerp(C(0x231b16), sm(0.2, 0.08, p.y) * 0.6);
      const s = snout(p); c.lerp(sk, s);
      const around = Math.exp(-((Math.abs(p.x) - 0.11) ** 2 + (p.y - H.y - 0.05) ** 2 + (p.z - hz - 0.14) ** 2) / 0.0012); c.lerp(C(0x2a1b16), around * 0.6);
      return s > 0.3 ? S.skin(0, 0.48) : S.fur(0);
    },
    strands: {
      n: st.n, width: boar ? 0.0042 : 0.0034, mess: 0.45, seed: v + 3, k: K.STRAW,
      at: (p, n) => {
        if (snout(p) > 0.25 || p.y < 0.14) return null;
        const top = clamp01(n.y), ridge = Math.exp(-(p.x * p.x) / 0.004) * top, belly = n.y < -0.3;
        const face = p.z > hz - 0.02;
        const col = patchy(p) ? st.patch! : belly ? st.coat2 : st.bristle;
        return { len: (face ? 0.035 : belly ? 0.05 : 0.065) + ridge * (boar ? 0.17 : 0.06), dir: [n.x * 0.1, -0.25 * (1 - top), -1], c: col, lift: 0.28 + ridge * (boar ? 1.5 : 0.5), droop: 0.3 * (1 - ridge), p: boar || p.y < 0.9 ? 0.55 + ridge * 2 : 1 };
      },
    },
  });
  const hoof = S.gloss(0x2a211c, 0.45);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    for (const [j, z] of [['fk', 0.0], ['hk', 0.03]] as const) for (const q of [-1, 1]) b.add(j + k, cyl(0.022, 0.034, 0.085, 12), hoof, { p: [q * 0.02, j === 'hk' ? -0.2 : -0.145, z + 0.018], r: [-0.18, 0, q * 0.05], s: [0.8, 1, 1.35] });
    eye(b, 'head', [s * 0.117, 0.055, 0.145], 0.024, [s, 0.12, 0.62], { iris: 0x4a2c14, white: 0xd8c8b4, pr: 0.55, ir: 1.15 });
    b.add('head', new THREE.SphereGeometry(0.0285, 14, 8, 0, PI * 2, 0, PI * 0.36), S.skin(st.coat, 0.6), { p: [s * 0.114, 0.057, 0.142], r: [-0.15, 0, -s * 0.15] });
    // ears: thick leaf with a pink inside
    const ear = (): [number, number][] => st.lop ? [[-0.045, 0], [-0.085, 0.08], [-0.06, 0.17], [0, 0.215], [0.06, 0.16], [0.07, 0.07], [0.04, 0]] : [[-0.05, 0], [-0.075, 0.07], [-0.045, 0.15], [0, 0.2], [0.045, 0.13], [0.06, 0.06], [0.045, 0]];
    b.add('ear' + k, fin(ear(), 0.022, st.lop ? 0.13 : 0.05), S.fur(st.coat), { r: [st.lop ? 0.55 : -0.1, s * 0.5, -s * (st.lop ? 0.85 : 0.5)], paint: (p, n, c) => { if (n.z > 0.2) c.lerp(sk, 0.55); void p; } });
    if (st.tusk > 0) b.add('jaw', tube([[s * 0.058, 0.0, 0.21], [s * 0.085, 0.03, 0.235], [s * 0.095, 0.03 + st.tusk * 0.6, 0.235], [s * 0.085, 0.03 + st.tusk, 0.205]], (t) => 0.0135 * (1 - t * 0.85), 12, 8), S.gloss(0xe8dcbc, 0.3));
  }
  b.add('tail', tube([[0, 0, 0.03], [0, 0.03, -0.05], [0.045, 0.06, -0.07], [0.03, 0.1, -0.08], [-0.03, 0.085, -0.09], [-0.02, 0.035, -0.1], [0.03, 0.03, -0.115]], (t) => 0.016 * (1 - t * 0.6), 26, 7), S.skin(st.skin, 0.6));
  if (st.bandana !== undefined) {
    const t = tor(0.205, 0.03, 8, 36); b.add('chest', t, S.cloth(st.bandana), { p: [0, 0.03, 0.18], r: [0.35, 0, 0], s: [1, 1.12, 1.1] });
    b.add('chest', fin([[-0.15, 0], [-0.05, 0.11], [0, 0.18], [0.05, 0.11], [0.15, 0]], 0.014, -0.05), S.cloth(st.bandana), { p: [0, -0.13, 0.27], r: [PI - 0.35, 0, 0], paint: (p, _n, c) => { if (Math.sin(p.x * 90) * Math.sin(p.y * 90) > 0.72) c.setHex(0xefe6d6); } });
    for (const s of [1, -1]) b.add('chest', box(0.045, 0.16, 0.012, 0.004), S.cloth(st.bandana), { p: [s * 0.05, 0.19, 0.06], r: [-0.7, 0, s * 0.5] });
  }
  if (st.lantern) {
    const t = tor(0.205, 0.016, 6, 36); b.add('chest', t, S.skin(0x4e3018, 0.6), { p: [0, 0.03, 0.17], r: [0.3, 0, 0], s: [1, 1.13, 1.6] });
    b.j('lamp', 'chest', 0, -0.2, 0.25); lanternParts(b, 'lamp', [0, 0.06, 0.03]);
    b.extra('lamp', [0, -0.2, 0.03], () => { const l = new THREE.Object3D(); lamps.set(l, { color: 0xffa646, intensity: 2.4, range: 9 }); return l; });
    // truffle satchel
    b.add('body', box(0.1, 0.17, 0.24, 0.04), S.skin(0x6b4526, 0.6), { p: [0.27, 0.03, -0.1], r: [0, 0, 0.12] }).add('body', box(0.03, 0.1, 0.25, 0.012), S.skin(0x55351c, 0.5), { p: [0.325, 0.07, -0.1], r: [0, 0, 0.12] });
    b.add('body', tor(0.262, 0.013, 6, 36), S.skin(0x55351c, 0.6), { p: [0, 0.0, -0.1], s: [1.02, 1.02, 1.8] });
  }
  return b;
}
function hogAnim(v: CreatureView, boar: boolean) {
  const t = v.t, run = clamp01((v.speed - 1.6) / 4), mv = clamp01(v.speed / 0.5), a = v.phase * mix(5.6, 2.9, run), A = mix(0.32, 0.8, run) * mv;
  // trot (diagonal pairs) opening into a bounding gallop
  const off = run > 0.5 ? [0, 0.5, PI, PI + 0.5] : [0, PI, PI, 0];
  (['flL', 'flR', 'hlL', 'hlR'] as const).forEach((j, i) => { const q = a + off[i]; v.r(j, -Math.sin(q) * A); v.r(j[0] + 'k' + j[2], (i < 2 ? 1 : 1) * Math.max(0, Math.cos(q)) * A * 1.25); });
  v.p('body', 0, Math.abs(Math.sin(a)) * 0.03 * mv + Math.max(0, Math.sin(a)) * 0.07 * run); v.r('body', Math.sin(a + 0.6) * 0.1 * run); v.r('chest', -Math.sin(a + 0.6) * 0.08 * run);
  v.r('head', 0.12 + Math.sin(t * 1.3) * 0.03 - Math.sin(a * 2) * 0.05 * mv + v.lookPitch * 0.7, v.lookYaw * 0.7); v.r('chest', 0, v.lookYaw * 0.25);
  v.r('tail', 0, Math.sin(t * 7) * 0.4, Math.sin(t * 5) * 0.2);
  const tw = Math.sin(t * 1.9 + v.seed) > 0.95 ? Math.sin(t * 40) * 0.3 : 0;
  v.r('earL', 0.1 * Math.sin(a) * mv, 0, tw); v.r('earR', 0.1 * Math.sin(a) * mv, 0, -tw);
  // idle: root about for a while
  if (mv < 0.1 && !v.act && v.stance !== 'combat') { const q = sm(0.2, 0.5, Math.sin(t * 0.33 + v.seed * 2)); v.r('chest', 0.2 * q); v.r('head', 0.55 * q + Math.sin(t * 8) * 0.07 * q, Math.sin(t * 2.2) * 0.15 * q); v.p('body', 0, 0.008 * Math.sin(t * 2)); }
  if (v.stance === 'combat') v.r('head', 0.25);
  if (v.talking || v.is('talk')) { v.r('jaw', 0.1 + 0.17 * Math.abs(Math.sin(t * 12) * Math.sin(t * 3.7))); v.r('head', Math.sin(t * 4) * 0.05); }
  const w = v.wind(), h = v.hit();
  if (v.attacking) {
    if (v.is('atk2H_chop', 'atk2H_stab')) { v.r('body', -0.55 * w + 0.15 * h); v.r('head', -0.1 * w + 0.4 * h); v.p('body', 0, 0.12 * w, 0.3 * h); v.r('flL', -0.9 * w); v.r('flR', -0.9 * w); v.r('fkL', 1.1 * w); v.r('fkR', 1.1 * w); }
    else { v.r('chest', 0.2 * w - 0.15 * h); v.r('head', 0.6 * w - 1.0 * h, 0, 0.35 * h); v.p('body', 0, -0.05 * w, -0.16 * w + 0.38 * h); v.r('jaw', 0.25 * h); }
  } else if (v.is('taunt')) { // pawing the ground
    v.r('head', 0.45 * v.bump()); v.r('flR', -0.5 + Math.sin(v.at * 11) * 0.5); v.r('fkR', 0.9); v.r('jaw', 0.15); }
  else if (v.is('sit', 'lie')) { v.p('body', 0, -0.25); v.r('hlL', -1.2); v.r('hlR', -1.2); v.r('hkL', 1.2); v.r('hkR', 1.2); }
  else if (v.is('eat', 'dig', 'pickup', 'interact', 'work')) { v.r('chest', 0.3); v.r('head', 0.6 + Math.sin(t * 11) * 0.12); v.r('jaw', 0.15 * Math.abs(Math.sin(t * 9))); }
  else if (v.is('cheer', 'dance', 'wave')) { const q = Math.abs(Math.sin(t * 7)); v.p('body', 0, 0.16 * q); v.r('body', -0.18 * q); v.r('head', -0.3 * q); v.r('tail', 0, Math.sin(t * 24) * 0.8); }
  void boar;
}
const HOG_SLOTS: Species['slots'] = { head: ['head', [0, 0.16, 0]], back: ['body', [0, 0.27, -0.05]], handR: ['jaw', [0, 0, 0.22]], handL: ['jaw', [0, 0, 0.22]], hip: ['body', [0.24, 0, -0.1]] };
export const hog: Species = { build: hogBp, variants: 7, death: 'fall', anim: (v) => hogAnim(v, false), slots: HOG_SLOTS, scale: 1.05 };
export const boar: Species = { build: () => hogBp(7), death: 'fall', anim: (v) => hogAnim(v, true), slots: HOG_SLOTS, scale: 1.25, dur: { taunt: 0.9 } };

/* ═════════════ evilwitchwhoisachicken ═════════════ */
function henBp(): Blueprint {
  const b = new Blueprint(); b.height = 0.85; b.radius = 0.25;
  b.j('body', 'root', 0, 0.3, 0); b.j('neck', 'body', 0, 0.12, 0.13); b.j('head', 'neck', 0, 0.16, 0.05); b.j('jaw', 'head', 0, -0.01, 0.05); b.j('hat', 'head', 0, 0.06, 0);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('wing' + k, 'body', s * 0.13, 0.07, 0.05); b.j('leg' + k, 'body', s * 0.06, -0.1, 0); b.j('foot' + k, 'leg' + k, 0, -0.17, 0); }
  const B = new Blob();
  B.ell('body', [0, 0.32, 0], [0.14, 0.14, 0.19], 0.08).ell('body', [0, 0.38, -0.17], [0.07, 0.1, 0.1], 0.08).limb('neck', [0, 0.38, 0.1], [0, 0.55, 0.17], 0.085, 0.055, 0.06).ell('head', [0, 0.59, 0.18], [0.055, 0.058, 0.065], 0.03);
  for (const s of [1, -1]) B.ell(s > 0 ? 'wingL' : 'wingR', [s * 0.14, 0.34, -0.02], [0.035, 0.09, 0.15], 0.03);
  const blk = C(0x1a1620);
  b.skin(B, S.fur(0x1a1620), { cell: 0.014, blend: 0.02, paint: (p, n, c) => { c.copy(blk).lerp(C(0x3b2a5a), clamp01(n.y) * 0.4); void p; }, strands: { n: 3000, width: 0.009, mess: 0.3, seed: 4, k: K.STRAW, at: (p, n) => ({ len: p.z < -0.15 ? 0.16 : p.y > 0.56 ? 0.018 : 0.045, dir: p.z < -0.15 ? [0, 1, -0.6] : [0, -0.5, -1], c: p.y > 0.42 && p.y < 0.55 ? 0x5a3f7a : 0x241f30, lift: 0.15, droop: 0.15, p: n.y < -0.6 ? 0.3 : 1 }) } });
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R', leg = S.scales(0xc98a2a, 0.5);
    eye(b, 'head', [s * 0.046, 0.012, 0.018], 0.017, [s, 0.1, 0.35], { iris: 0xd8321e, white: 0xd8321e, pr: 0.5 });
    b.add('leg' + k, cyl(0.016, 0.011, 0.18, 8), leg, { p: [0, -0.08, 0] });
    for (const a of [-0.5, 0, 0.5, PI]) b.add('foot' + k, cone(0.008, 0.09, 6), leg, { p: [Math.sin(a) * 0.04, -0.018, Math.cos(a) * 0.04], r: [PI / 2, a, 0] });
    b.add('jaw', sph(0.02, 10, 8), S.skin(0xc4231f, 0.4), { p: [s * 0.012, -0.05, 0.012], s: [0.6, 1.3, 0.6] });
  }
  b.add('head', cone(0.02, 0.06, 10), S.gloss(0xd8a02e, 0.35), { p: [0, 0, 0.085], r: [PI / 2 + 0.15, 0, 0] }).add('jaw', cone(0.014, 0.04, 10), S.gloss(0xb9821f, 0.4), { p: [0, -0.008, 0.025], r: [PI / 2, 0, 0] });
  b.add('head', fin([[-0.05, 0], [-0.045, 0.04], [-0.025, 0.025], [-0.01, 0.055], [0.01, 0.03], [0.03, 0.05], [0.05, 0]], 0.012), S.skin(0xc4231f, 0.4), { p: [0, 0.045, 0.02], r: [0, PI / 2, 0] });
  b.add('hat', lathe([[0.15, 0], [0.145, 0.008], [0.07, 0.012], [0.055, 0.05], [0.04, 0.13], [0.018, 0.22], [0.0, 0.27]]), S.cloth(0x201a2c), { r: [-0.1, 0, 0.12] }).add('hat', tor(0.066, 0.012, 6, 24), S.cloth(0x6a2f9a), { p: [0, 0.03, 0], r: [PI / 2, 0, 0] }).add('hat', box(0.035, 0.035, 0.01, 0.004), S.copper(0xd8b04a), { p: [0, 0.032, 0.07] });
  return b;
}
export const witchHen: Species = {
  build: henBp, death: 'fall', stiff: 26, scale: 1.1,
  slots: { head: ['hat', [0, 0.1, 0]] },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.4), a = v.phase * 9;
    v.r('legL', -Math.sin(a) * 0.7 * mv); v.r('legR', Math.sin(a) * 0.7 * mv);
    const jerk = Math.floor(t * 1.3), y = Math.sin(jerk * 12.9) * 0.7; // chickens look in steps
    v.r('neck', 0.1); v.r('head', Math.sin(jerk * 7.1) * 0.2 + v.lookPitch, v.lookYaw || y); v.p('neck', 0, 0, Math.sin(a * 2) * 0.025 * mv);
    if (!v.act && mv < 0.1 && Math.sin(t * 0.7) > 0.7) { v.r('body', 0.5); v.r('neck', 0.9 + Math.sin(t * 15) * 0.35); }
    if (v.talking || v.is('talk')) { v.r('jaw', 0.45 * Math.abs(Math.sin(t * 14))); v.r('neck', -0.2 * Math.abs(Math.sin(t * 7))); }
    if (v.is('cast', 'castRaise', 'summon', 'cheer', 'taunt', 'wave') || v.attacking) { const k = v.bump(); v.r('wingL', 0, 0, 1.5 * k + Math.sin(t * 40) * 0.4 * k); v.r('wingR', 0, 0, -1.5 * k - Math.sin(t * 40) * 0.4 * k); v.r('neck', -0.4 * k); v.p('body', 0, 0.12 * k); }
  },
};
