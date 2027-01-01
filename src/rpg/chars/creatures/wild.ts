import * as THREE from 'three';
import { biped, guppyBp } from './animals';
import { Blob, Blueprint, PI, box, cap, clamp01, cone, cyl, lathe, rng, sph, sm, tor, tube } from './kit';
import { eye, lens } from './parts';
import { S } from './surface';
import type { CreatureView, Species } from './view';

/* Orchard, forest and kingdom creatures. */

const C = (h: number) => new THREE.Color(h);
type Blade = { hip: number; shoulder: number };
/** Skeleton shared by the upright ones: legs from the hips, arms from the chest. */
function upright(b: Blueprint, hipY: number, o: Blade & { chest: number; head: number; thigh?: number; arm?: number }) {
  b.j('body', 'root', 0, hipY, 0); b.j('chest', 'body', 0, o.chest, 0); b.j('head', 'chest', 0, o.head, 0);
  const leg = o.thigh ?? hipY * 0.48, arm = o.arm ?? 0.3;
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.j('leg' + k, 'body', s * o.hip, 0, 0); b.j('shin' + k, 'leg' + k, 0, -leg, 0.01); b.j('foot' + k, 'shin' + k, 0, -(hipY - leg - 0.06), 0);
    b.j('arm' + k, 'chest', s * o.shoulder, 0, 0); b.j('fore' + k, 'arm' + k, s * arm * 0.2, -arm, 0); b.j('hand' + k, 'fore' + k, 0, -arm, 0.03);
  }
}
/** Walk, wind-up and strike for anything built on `upright`. Returns the envelopes for extra flavour. */
function fight(v: CreatureView, o: { stride?: number; bob?: number; lean?: number; out?: number } = {}) {
  const m = biped(v, { stride: o.stride ?? 2.8, bob: o.bob ?? 0.05, lean: o.lean ?? 0.18 }), w = v.wind(), h = v.hit(), t = v.t, out = o.out ?? 0.18;
  v.r('armL', 0, 0, out); v.r('armR', 0, 0, -out); v.r('chest', Math.sin(t * 1.7) * 0.03); v.r('head', v.lookPitch, v.lookYaw);
  if (v.attacking) {
    if (v.is('headbutt', 'kick')) { v.r('body', -0.3 * w + 0.6 * h); v.r('head', -0.3 * w + 0.3 * h); v.p('body', 0, 0.06 * w, 0.22 * h); }
    else if (v.act?.includes('spin')) { v.r('armL', 0, 0, 1.35); v.r('armR', 0, 0, -1.35); v.r('root', 0, t * 13); }
    else { const both = !!v.act?.startsWith('atk2H') || !!v.act?.startsWith('atkDual'), left = v.act === 'atk1H_sliceH'; v.r('chest', -0.3 * w + 0.45 * h, left ? 0.6 * w - 0.8 * h : -0.6 * w + 0.8 * h);
      for (const s of both ? ['L', 'R'] : [left ? 'L' : 'R']) { v.r('arm' + s, -2.4 * w - 0.9 * h); v.r('fore' + s, -0.7 * w + 0.5 * h); } }
  } else if (v.is('cast', 'castLong', 'castRaise', 'summon', 'taunt', 'cheer')) { const k = v.is('cast', 'castLong') ? clamp01(v.at * 3) : v.bump(); v.r('armL', -1.8 * k, 0, 0.7 * k); v.r('armR', -1.8 * k, 0, -0.7 * k); v.r('head', -0.25 * k); }
  else if (v.is('crouch')) { v.p('body', 0, -0.16); v.r('legL', -0.6); v.r('legR', -0.6); v.r('shinL', 1.1); v.r('shinR', 1.1); v.r('chest', 0.25); }
  if (v.is('hitA', 'hitB')) { const k = v.bump(); v.r('chest', -0.45 * k, 0.25 * k); v.r('head', -0.4 * k); }
  return { ...m, w, h };
}
const limbs = (B: Blob, b: Blueprint, rL: [number, number, number], rA: [number, number, number]) => {
  const W = (j: string) => b.joints[b.idx[j]].w.toArray() as [number, number, number];
  for (const k of ['L', 'R']) {
    B.limb('leg' + k, W('leg' + k), W('shin' + k), rL[0], rL[1], 0.04).limb('shin' + k, W('shin' + k), W('foot' + k), rL[1], rL[2], 0.03);
    B.limb('arm' + k, W('arm' + k), W('fore' + k), rA[0], rA[1], 0.04).limb('fore' + k, W('fore' + k), W('hand' + k), rA[1], rA[2], 0.03);
    const h = W('hand' + k), f = W('foot' + k);
    B.ell('hand' + k, h, [rA[2] * 1.5, rA[2] * 1.5, rA[2] * 1.5], 0.03).ell('foot' + k, [f[0], 0.05, f[2] + 0.05], [rL[2] * 1.5, 0.05, rL[2] * 2.6], 0.03);
  }
};

/* ── Rotten Apple: a bruised, furious windfall with a worm. ── */
const APPLES = [0x8a2418, 0x9a6a14, 0x5f7a1c];
export const rottenApple: Species = {
  variants: 3, death: 'burst', stiff: 18,
  build(n) {
    const b = new Blueprint();
    b.height = 1.15; b.radius = 0.42;
    upright(b, 0.42, { hip: 0.16, shoulder: 0.36, chest: 0.12, head: 0.16, arm: 0.18 });
    const r = rng(n + 2), spots = Array.from({ length: 5 }, () => new THREE.Vector3(r() - 0.5, r() * 0.7 + 0.4, r() - 0.4).normalize().multiplyScalar(0.4).setY(0.45 + r() * 0.55));
    const body = lathe([[0.001, -0.3], [0.12, -0.34], [0.33, -0.2], [0.41, 0.06], [0.36, 0.27], [0.19, 0.36], [0.07, 0.31], [0.001, 0.27]], 40);
    b.add('chest', body, S.apple(APPLES[n]), { p: [0, 0.2, 0], paint: (p, _n, c) => { for (const q of spots) c.lerp(C(0x33200f), 1 - sm(0.05, 0.15, p.distanceTo(q))); } });
    b.add('head', tube([[0, 0.14, 0], [0.02, 0.27, 0], [0.09, 0.34, 0.01]], 0.025, 8, 6), S.wood(0x4a3018)).add('head', sph(0.09, 10, 8), S.cloth(0x4d6b1e), { p: [-0.09, 0.27, 0], s: [1.5, 0.18, 0.8], r: [0, 0, 0.5] });
    for (const s of [1, -1]) { eye(b, 'chest', [s * 0.13, 0.28, 0.35], 0.075, [s * 0.25, 0, 1], { iris: 0xd9c01e, white: 0xf0e8c8, pr: 0.35 }); b.add('chest', box(0.17, 0.035, 0.05, 0.01), S.wood(0x2a1a0c), { p: [s * 0.13, 0.38, 0.38], r: [0, s * 0.2, s * 0.45] }); }
    b.add('chest', sph(0.14, 16, 10), S.skin(0x22060a, 0.4), { p: [0, 0.07, 0.36], s: [1.2, 0.5, 0.45] });
    for (let i = 0; i < 5; i++) b.add('chest', cone(0.022, 0.06, 5), S.paint(0xe8dfc0), { p: [(i - 2) * 0.06, 0.105 - Math.abs(i - 2) * 0.008, 0.415], r: [PI, 0, 0] });
    b.j('worm', 'chest', 0.28, 0.33, 0.14);
    b.add('worm', tube([[0, 0, 0], [0.09, 0.1, 0.03], [0.1, 0.2, 0.08], [0.16, 0.25, 0.14]], (t) => 0.045 - t * 0.012, 14, 8), S.skin(0xb9d06a, 0.4)).add('worm', sph(0.042, 10, 8), S.skin(0xb9d06a, 0.4), { p: [0.16, 0.25, 0.14] });
    for (const s of [1, -1]) b.add('worm', sph(0.012, 8, 6), S.gloss(0x0a0a0a), { p: [0.16 + s * 0.02, 0.27, 0.175] });
    const B = new Blob(); limbs(B, b, [0.065, 0.05, 0.045], [0.05, 0.04, 0.04]);
    b.skin(B, S.wood(0x51351c), { cell: 0.022 });
    return b;
  },
  anim(v) { const m = fight(v, { stride: 3.6, bob: 0.09, out: 0.7 }); v.r('worm', Math.sin(v.t * 3) * 0.25, 0, Math.sin(v.t * 4.3) * 0.35); v.r('chest', 0, 0, Math.sin(m.a) * 0.18 * m.mv); v.s('chest', 1 + Math.sin(v.t * 2.4) * 0.025 + m.w * 0.18); },
};

/* ── Codling Drone: an orchard moth bolted into a quadcopter. ── */
export const codlingDrone: Species = {
  death: 'apart', stiff: 22,
  build() {
    const b = new Blueprint();
    b.height = 0.75; b.radius = 0.45;
    b.j('body', 'root', 0, 0.35, 0);
    const dk = S.iron(0x33352f, 0.5), br = S.copper(0xa9763a, 0.35);
    b.add('body', sph(0.2, 24, 16), S.paint(0x7c8a3c, 0.4), { s: [1, 0.85, 1.25] }).add('body', tor(0.2, 0.018, 8, 32), br, { r: [PI / 2, 0, 0], s: [1, 1.25, 1] })
      .add('body', cone(0.07, 0.24, 12), br, { p: [0, -0.02, -0.34], r: [-PI / 2, 0, 0] }).add('body', cyl(0.012, 0.004, 0.18, 6), S.steel(0xcfd4d8), { p: [0, -0.03, -0.52], r: [PI / 2, 0, 0] });
    lens(b, 'body', [0, 0.03, 0.235], 0.085, [0, 0, 1], 0xffa21e, 5);
    for (const s of [1, -1]) b.add('body', tube([[s * 0.07, 0.13, 0.16], [s * 0.13, 0.28, 0.25], [s * 0.2, 0.3, 0.33]], 0.008, 10, 5), dk).add('body', sph(0.022, 8, 6), S.glow(0xff5a1a, 4), { p: [s * 0.2, 0.3, 0.33] });
    for (const [sx, sz, n] of [[1, 1, 0], [-1, 1, 1], [1, -1, 2], [-1, -1, 3]]) {
      b.j('rotor' + n, 'body', sx * 0.34, 0.12, sz * 0.3);
      b.add('body', tube([[sx * 0.14, 0, sz * 0.13], [sx * 0.27, 0.03, sz * 0.24], [sx * 0.34, 0.1, sz * 0.3]], 0.022, 10, 6), dk);
      b.add('rotor' + n, cyl(0.025, 0.03, 0.05, 10), br).add('rotor' + n, box(0.3, 0.006, 0.036, 0.003), S.steel(0xbfc4c8), { p: [0, 0.03, 0] }).add('rotor' + n, box(0.036, 0.006, 0.3, 0.003), S.steel(0xbfc4c8), { p: [0, 0.032, 0] });
      b.add('body', tor(0.165, 0.01, 6, 28), dk, { p: [sx * 0.34, 0.15, sz * 0.3], r: [PI / 2, 0, 0] });
    }
    for (const s of [1, -1]) {
      const k = s > 0 ? 'wingL' : 'wingR';
      b.j(k, 'body', s * 0.15, 0.08, -0.06);
      b.add(k, sph(0.22, 16, 10), S.fin(0xc9b184), { p: [s * 0.24, 0, -0.06], s: [1.25, 0.04, 0.75], r: [0, s * 0.35, 0], paint: (p, _n, c) => c.lerp(C(0x5a3a22), Math.max(0, Math.sin(p.x * 55) * Math.sin(p.z * 31)) * 0.7) });
    }
    return b;
  },
  anim(v) {
    const t = v.t, w = v.wind(), h = v.hit();
    for (let i = 0; i < 4; i++) v.r('rotor' + i, 0, t * 34 * (i % 2 ? 1 : -1));
    const f = Math.sin(t * 22);
    v.r('wingL', 0, 0, 0.15 + f * 0.4); v.r('wingR', 0, 0, -0.15 - f * 0.4);
    v.r('body', clamp01(v.speed / 6) * 0.35 - 0.5 * w + 0.7 * h + v.lookPitch, v.lookYaw * 0.4, Math.sin(t * 1.9) * 0.07 - v.vx * 0.03); v.p('body', 0, Math.sin(t * 3.1) * 0.03, -0.1 * w + 0.2 * h);
  },
};

/* ── Scarecrow: straw, sacking and a grudge. ── */
export const scarecrow: Species = {
  variants: 2, death: 'fall', stiff: 10,
  build(n) {
    const b = new Blueprint();
    b.height = 2.05; b.radius = 0.45;
    upright(b, 0.86, { hip: 0.13, shoulder: 0.29, chest: 0.36, head: 0.2, arm: 0.34 });
    const B = new Blob(), hy = b.joints[b.idx.head].w.y;
    limbs(B, b, [0.11, 0.09, 0.07], [0.09, 0.07, 0.055]);
    B.ell('body', [0, 0.94, 0], [0.22, 0.18, 0.15], 0.08).ell('chest', [0, 1.24, 0], [0.28, 0.24, 0.17], 0.1);
    const shirt = n ? 0x8a2a1c : 0x35537a;
    b.skin(B, S.cloth(shirt), { cell: 0.028, blend: 0.035, paint: (p, _q, c) => { c.copy(p.y < 0.95 ? C(0x54422c) : C(shirt)); if (p.y >= 0.95) c.multiplyScalar(0.7 + 0.35 * (Number(Math.sin(p.x * 55) > 0.3) + Number(Math.sin(p.y * 55) > 0.3))); } });
    const H = new Blob(); H.ell('head', [0, hy + 0.17, 0], [0.2, 0.22, 0.19], 0.05).ell('head', [0, hy, 0], [0.09, 0.07, 0.09], 0.05);
    H.noise = (x, y, z) => 0.008 * Math.sin(x * 47 + y * 29) * Math.sin(z * 39 - y * 17);
    b.skin(H, S.burlap(0xb39a68), { cell: 0.02 });
    for (const s of [1, -1]) { b.add('head', sph(0.038, 12, 8), S.gloss(0x0c0a08), { p: [s * 0.075, 0.21, 0.175], s: [1, 1.15, 0.5] }).add('head', sph(0.012, 8, 6), S.glow(0xff8a1a, 6), { p: [s * 0.075, 0.21, 0.198] }); }
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.035; b.add('head', box(0.008, 0.05, 0.008, 0.002), S.cloth(0x2a1a10), { p: [x, 0.08 + Math.abs(x) * 0.25, 0.18 - x * x], r: [0, 0, x * 3] }); }
    b.add('head', tube([[-0.13, 0.085, 0.15], [0, 0.065, 0.19], [0.13, 0.085, 0.15]], 0.006, 16, 5), S.cloth(0x2a1a10)).add('head', tor(0.1, 0.018, 6, 24), S.straw(0x8a6a30), { p: [0, 0.01, 0], r: [PI / 2, 0, 0] });
    // floppy hat
    const hat = S.straw(0x9a7a3a);
    b.add('head', cyl(0.37, 0.39, 0.025, 32), hat, { p: [0, 0.35, 0], r: [0.1, 0, n ? 0.16 : -0.1] }).add('head', lathe([[0.2, 0], [0.18, 0.13], [0.1, 0.2], [0.001, 0.21]], 24), hat, { p: [0, 0.355, 0], r: [0.1, 0, n ? 0.16 : -0.1] }).add('head', cyl(0.197, 0.203, 0.05, 24, true), S.cloth(0x6a2a20), { p: [0, 0.385, 0], r: [0.1, 0, n ? 0.16 : -0.1] });
    // straw bursting out of every cuff
    const r = rng(n + 11);
    for (const [j, m, len] of [['handL', 26, 0.22], ['handR', 26, 0.22], ['footL', 16, 0.16], ['footR', 16, 0.16], ['head', 22, 0.14]] as const) {
      for (let i = 0; i < m; i++) {
        const a = r() * PI * 2, q = r() * 0.06, up = j === 'head' ? 0.04 : 0.02, d = new THREE.Vector3((r() - 0.5) * 1.1, j.startsWith('foot') ? 0.5 : -0.8, (r() - 0.5) * 1.1).normalize(), l = len * (0.5 + r());
        const p0: [number, number, number] = [Math.cos(a) * q, up, Math.sin(a) * q];
        b.add(j, tube([p0, [p0[0] + d.x * l, p0[1] + d.y * l, p0[2] + d.z * l]], 0.006, 2, 3), S.straw(0xd8b25a));
      }
    }
    b.add('chest', cyl(0.035, 0.035, 1.5, 10), S.wood(0x6a4a28), { p: [0, 0.02, -0.17], r: [0, 0, PI / 2] }).add('body', tor(0.225, 0.02, 6, 32), S.burlap(0x8a7048), { p: [0, 0.08, 0], r: [PI / 2, 0, 0], s: [1, 0.72, 1] });
    return b;
  },
  anim(v) { const m = fight(v, { stride: 2.3, bob: 0.07, out: 0.85, lean: 0.25 }); v.r('head', 0, 0, Math.sin(v.t * 0.9) * 0.28); v.r('chest', 0, 0, Math.sin(m.a) * 0.15 * m.mv + Math.sin(v.t * 1.3) * 0.06); v.r('foreL', -0.3 + Math.sin(v.t * 2.2) * 0.2); v.r('foreR', -0.3 + Math.sin(v.t * 2.6 + 1) * 0.2); },
};

/* ── Mushling: a small indignant toadstool. ── */
const CAPS = [0x9a2a1a, 0x7a4a8a, 0xb0761c];
export const mushling: Species = {
  variants: 3, death: 'burst', stiff: 14,
  build(n) {
    const b = new Blueprint();
    b.height = 1.15; b.radius = 0.36;
    upright(b, 0.28, { hip: 0.11, shoulder: 0.2, chest: 0.16, head: 0.35, arm: 0.13 });
    const B = new Blob();
    limbs(B, b, [0.075, 0.065, 0.06], [0.05, 0.04, 0.038]);
    B.ell('body', [0, 0.36, 0], [0.2, 0.17, 0.19], 0.08).limb('chest', [0, 0.42, 0], [0, 0.8, 0], 0.18, 0.13, 0.08);
    b.skin(B, S.skin(0xd9cfae, 0.75), { cell: 0.018, paint: (p, _q, c) => { c.lerp(C(0x7a6a48), (1 - sm(0.02, 0.35, p.y)) * 0.7); } });
    const r = rng(n + 3), dots = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, q = i ? 0.14 + r() * 0.24 : 0; return new THREE.Vector3(Math.sin(a) * q, 0, Math.cos(a) * q); });
    b.add('head', lathe([[0.43, -0.03], [0.44, 0.02], [0.37, 0.15], [0.23, 0.25], [0.001, 0.29]], 40), S.skin(CAPS[n], 0.35), { p: [0, 0.02, 0], paint: (p, _q, c) => { for (const d of dots) if (Math.hypot(p.x - d.x, p.z - d.z) < 0.045 + (d.x * 7 % 1) * 0.012) c.set(0xf2ead2); } });
    b.add('head', lathe([[0.001, 0.02], [0.14, 0], [0.43, -0.03]], 40), S.skin(0xe0cda8, 0.9), { p: [0, 0.02, 0] });
    for (let i = 0; i < 44; i++) { const a = (i / 44) * PI * 2; b.add('head', box(0.006, 0.018, 0.26, 0.002), S.skin(0xb89a78, 0.9), { p: [Math.sin(a) * 0.28, -0.005, Math.cos(a) * 0.28], r: [0.08, a, 0] }); }
    for (const s of [1, -1]) { eye(b, 'chest', [s * 0.065, 0.16, 0.13], 0.04, [s * 0.3, 0, 1], { iris: 0x3a2410, white: 0xfaf4e0, pr: 0.5 }); b.add('chest', box(0.08, 0.018, 0.02, 0.006), S.wood(0x3a2412), { p: [s * 0.065, 0.212, 0.16], r: [0, s * 0.3, s * 0.4] }); }
    b.add('chest', tor(0.04, 0.01, 6, 14, PI), S.skin(0x3a1a14), { p: [0, 0.07, 0.165] });
    return b;
  },
  anim(v) { const m = fight(v, { stride: 5, bob: 0.07, out: 0.6 }); v.r('head', Math.sin(m.a * 2) * 0.07 * m.mv, 0, Math.sin(v.t * 1.6 + v.seed) * 0.06); v.s('head', 1 + Math.sin(v.t * 2) * 0.02 + m.w * 0.25 - m.h * 0.1); },
};

/* ── Guppyling: the Path Guppy's children, boots and all. ── */
export const guppyling: Species = {
  variants: 2, death: 'fall', stiff: 18, scale: 0.55,
  build: () => guppyBp({ mini: true }),
  anim(v) {
    const m = fight(v, { stride: 3.4, bob: 0.1, lean: 0.35 }), t = v.t;
    v.r('tail', -0.2, Math.sin(t * 5) * 0.35); v.r('tail2', 0, Math.sin(t * 5 - 0.8) * 0.5); v.r('jaw', 0.1 + 0.1 * Math.max(0, Math.sin(t * 7)) + m.w * 0.8); v.r('gillL', 0, Math.sin(t * 3) * 0.35); v.r('gillR', 0, -Math.sin(t * 3) * 0.35);
    v.r('armL', -0.35); v.r('foreL', -0.7); v.r('armR', -0.3); v.r('foreR', -0.75);
  },
};

/* ── Tandoor Golem: a walking clay oven, lit. ── */
export const tandoorGolem: Species = {
  death: 'apart', stiff: 7,
  build() {
    const b = new Blueprint();
    b.height = 2.7; b.radius = 0.85;
    upright(b, 0.85, { hip: 0.35, shoulder: 0.78, chest: 0.6, head: 0.72, arm: 0.5 });
    const clay = S.clay(0xa9572f), dk = S.clay(0x70351f), iron = S.iron(0x2c2a28, 0.55), br = S.copper(0xb98a3a, 0.3);
    // oven belly, mouth and coals
    b.add('chest', lathe([[0.001, -0.62], [0.48, -0.6], [0.66, -0.3], [0.7, 0.05], [0.56, 0.42], [0.4, 0.6], [0.34, 0.66], [0.001, 0.66]], 40), clay, { paint: (p, _n, c) => c.multiplyScalar(0.8 + 0.25 * Math.abs(Math.sin(p.x * 9) * Math.sin(p.y * 13 + p.z * 7))) });
    for (const y of [-0.42, 0.32]) b.add('chest', tor(y < 0 ? 0.62 : 0.61, 0.045, 10, 48), iron, { p: [0, y, 0], r: [PI / 2, 0, 0] });
    b.add('chest', sph(0.34, 24, 16), S.coal(2.6), { p: [0, -0.06, 0.52], s: [1, 0.85, 0.5] }).add('chest', tor(0.35, 0.07, 12, 36), br, { p: [0, -0.06, 0.66], s: [1, 0.85, 1] });
    for (let i = -2; i <= 2; i++) b.add('chest', cyl(0.018, 0.018, 0.56 - Math.abs(i) * 0.08, 8), iron, { p: [i * 0.11, -0.06, 0.72] });
    b.add('head', lathe([[0.001, -0.14], [0.27, -0.12], [0.31, 0.1], [0.23, 0.24], [0.26, 0.3], [0.17, 0.3], [0.001, 0.22]], 32), dk);
    for (const s of [1, -1]) { b.add('head', sph(0.06, 12, 10), S.glow(0xffa21e, 5), { p: [s * 0.11, 0.08, 0.27], s: [1, 0.6, 0.5] }).add('head', box(0.17, 0.05, 0.09, 0.015), iron, { p: [s * 0.11, 0.145, 0.28], r: [0, s * 0.4, s * 0.35] }); }
    b.add('head', sph(0.17, 16, 10), S.coal(3), { p: [0, 0.24, 0], s: [1, 0.35, 1] });
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      b.add('arm' + k, sph(0.27, 20, 14), clay).add('arm' + k, cap(0.15, 0.24), dk, { p: [s * 0.05, -0.28, 0] }).add('fore' + k, sph(0.17, 14, 10), iron).add('fore' + k, cap(0.19, 0.2), clay, { p: [0, -0.24, 0.01] })
        .add('hand' + k, lathe([[0.001, -0.3], [0.24, -0.26], [0.29, -0.1], [0.23, 0.08], [0.12, 0.12]], 24), dk).add('hand' + k, tor(0.27, 0.035, 8, 28), br, { p: [0, -0.1, 0], r: [PI / 2, 0, 0] });
      b.add('leg' + k, cap(0.19, 0.2), dk, { p: [0, -0.2, 0] }).add('shin' + k, sph(0.16, 12, 10), iron).add('shin' + k, cyl(0.18, 0.24, 0.3, 20), clay, { p: [0, -0.2, 0] })
        .add('foot' + k, box(0.44, 0.17, 0.56, 0.06), dk, { p: [0, 0.01, 0.06] });
      // skewers stuck in the shoulders
      for (let i = 0; i < 2; i++) { b.add('arm' + k, cyl(0.014, 0.014, 0.8, 6), S.steel(0xcfd4d8), { p: [s * (0.08 + i * 0.1), 0.45, -0.06 + i * 0.1], r: [i * 0.3 - 0.15, 0, -s * (0.25 + i * 0.25)] }); for (let q = 0; q < 3; q++) b.add('arm' + k, sph(0.07, 10, 8), S.meat(q % 2 ? 0x8a2a16 : 0x6a3a18), { p: [s * (0.11 + i * 0.1 + q * (0.03 + i * 0.03)), 0.46 + q * 0.12, -0.06 + i * 0.1], s: [1, 0.75, 1] }); }
    }
    return b;
  },
  anim(v) { const m = fight(v, { stride: 1.9, bob: 0.1, lean: 0.1, out: 0.3 }); v.r('chest', 0, Math.sin(m.a) * 0.08 * m.mv); v.heat(0.85 + 0.2 * Math.sin(v.t * 6) + m.w * 0.9); v.s('chest', 1 + 0.012 * Math.sin(v.t * 2) + m.w * 0.06); },
};
export { fight, upright, limbs };
