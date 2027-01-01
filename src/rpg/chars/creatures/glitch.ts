import * as THREE from 'three';
import { Blob, Blueprint, PI, box, clamp01, cone, cyl, rng, sph, tube } from './kit';
import { lens } from './parts';
import { S } from './surface';
import type { Species } from './view';
import { fight, limbs, upright } from './wild';

/* The arcade and the Backrooms: things that did not load properly. */

const NEON = [0xff2fd0, 0x3fe8ff, 0xb4ff3a, 0xffb21e];

/** Arcade fighter made of loose voxels. */
export const glitchFighter: Species = {
  variants: 4, death: 'burst', stiff: 30,
  build(n) {
    const b = new Blueprint();
    b.height = 1.85; b.radius = 0.4;
    upright(b, 0.88, { hip: 0.14, shoulder: 0.3, chest: 0.32, head: 0.28, arm: 0.3 });
    const main = S.glitch(NEON[n], 0.5), dark = S.paint(0x17141f, 0.35), edge = S.glow(NEON[(n + 1) % 4], 2.5), r = rng(n + 21);
    const vox = (j: string, w: number, h: number, d: number, s = main, p: [number, number, number] = [0, 0, 0]) => b.add(j, box(w, h, d, 0.008), s, { p });
    vox('body', 0.32, 0.18, 0.2, dark); vox('chest', 0.44, 0.34, 0.24, main, [0, 0.02, 0]); vox('chest', 0.46, 0.035, 0.26, edge, [0, -0.1, 0]);
    vox('head', 0.28, 0.26, 0.26, dark, [0, 0.06, 0]); vox('head', 0.22, 0.06, 0.02, edge, [0, 0.08, 0.135]); vox('head', 0.31, 0.07, 0.29, main, [0, 0.21, 0]);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      vox('arm' + k, 0.14, 0.26, 0.15, dark, [0, -0.14, 0]); vox('fore' + k, 0.12, 0.24, 0.13, main, [0, -0.13, 0]); vox('hand' + k, 0.17, 0.16, 0.17, edge, [0, -0.04, 0]);
      vox('leg' + k, 0.17, 0.38, 0.18, dark, [0, -0.19, 0]); vox('shin' + k, 0.16, 0.34, 0.17, main, [0, -0.18, 0]); vox('foot' + k, 0.19, 0.11, 0.3, dark, [0, 0, 0.06]);
      vox('arm' + k, 0.2, 0.13, 0.21, main, [s * 0.04, 0.03, 0]);
    }
    for (let i = 0; i < 12; i++) { const j = ['chest', 'head', 'armL', 'armR', 'body'][i % 5], q = 0.025 + r() * 0.05; vox(j, q, q, q, i % 2 ? edge : main, [(r() - 0.5) * 0.65, (r() - 0.5) * 0.5, -0.05 - r() * 0.22]); }
    return b;
  },
  setup: (v) => v.glitch(0.25),
  anim(v) {
    const m = fight(v, { stride: 2.6, out: 0.35 });
    // permanent fighting-game stance
    if (!v.attacking && m.mv < 0.5) { v.r('armL', -0.9); v.r('foreL', -1.5); v.r('armR', -0.5); v.r('foreR', -1.9); v.r('legL', -0.25); v.r('legR', 0.2); v.r('shinL', 0.3); v.p('body', 0, -0.04 + Math.abs(Math.sin(v.t * 6)) * 0.04); }
    if (Math.sin(v.t * 2.3 + v.seed * 3) > 0.96) v.p('chest', Math.sin(v.t * 80) * 0.09, 0);
  },
};

/** A possessed arcade cabinet on stubby legs. */
export const glitchTurret: Species = {
  variants: 3, death: 'apart', stiff: 20,
  build(n) {
    const b = new Blueprint();
    b.height = 1.95; b.radius = 0.6;
    b.j('body', 'root', 0, 0.3, 0); b.j('head', 'body', 0, 1.1, 0);
    const side = S.paint([0x2a1650, 0x50161e, 0x123a44][n], 0.3), dk = S.paint(0x0e0d12, 0.4), trim = S.glow(NEON[n], 2.2);
    b.add('body', box(0.82, 0.85, 0.7, 0.04), side, { p: [0, 0.42, 0] }).add('head', box(0.82, 0.66, 0.6, 0.04), side, { p: [0, 0.03, -0.05] });
    for (const s of [1, -1]) {
      b.add('body', box(0.035, 0.87, 0.72, 0.012), trim, { p: [s * 0.42, 0.42, 0], s: [0.5, 1, 1] }).add('head', box(0.035, 0.68, 0.64, 0.012), trim, { p: [s * 0.42, 0.03, -0.05], s: [0.5, 1, 1] });
      const k = s > 0 ? 'L' : 'R';
      b.j('leg' + k, 'root', s * 0.25, 0.3, 0);
      b.add('leg' + k, cyl(0.07, 0.06, 0.24, 12), dk, { p: [0, -0.13, 0] }).add('leg' + k, box(0.22, 0.09, 0.34, 0.03), side, { p: [0, -0.25, 0.06] });
    }
    b.add('head', box(0.7, 0.5, 0.03, 0.01), dk, { p: [0, 0.02, 0.255] }).add('head', box(0.62, 0.43, 0.02, 0.008), S.screen([0xff3a6a, 0x3aff8a, 0x3aa8ff][n], 1.4), { p: [0, 0.02, 0.272] });
    for (const s of [1, -1]) b.add('head', box(0.16, 0.05, 0.015, 0.006), S.glow(0xffffff, 3), { p: [s * 0.14, 0.09, 0.29], r: [0, 0, s * 0.45] });
    for (let i = 0; i < 7; i++) b.add('head', box(0.06, 0.055, 0.015, 0.004), S.glow(0xffffff, 2.5), { p: [(i - 3) * 0.063, -0.1 + (i % 2) * 0.045, 0.29] });
    b.add('head', box(0.86, 0.17, 0.64, 0.035), dk, { p: [0, 0.45, -0.03] }).add('head', box(0.72, 0.11, 0.02, 0.008), trim, { p: [0, 0.45, 0.29] });
    b.add('body', box(0.86, 0.06, 0.42, 0.02), dk, { p: [0, 0.82, 0.4], r: [0.22, 0, 0] });
    b.j('stick', 'body', -0.2, 0.86, 0.43);
    b.add('stick', cyl(0.018, 0.018, 0.12, 8), S.steel(0xd0d4d8), { p: [0, 0.05, 0] }).add('stick', sph(0.055, 14, 10), S.gloss(0xd81e1e), { p: [0, 0.13, 0] });
    for (let i = 0; i < 4; i++) b.add('body', cyl(0.038, 0.042, 0.035, 16), S.gloss(NEON[i]), { p: [0.03 + i * 0.1, 0.87 - (i % 2) * 0.012, 0.4 + (i % 2) * 0.05], r: [0.22, 0, 0] });
    b.add('body', box(0.3, 0.24, 0.02, 0.008), S.iron(0x3a3c44), { p: [0, 0.28, 0.355] }).add('body', box(0.02, 0.07, 0.01, 0.003), S.glow(0xff8a1a, 3), { p: [0.07, 0.3, 0.372] });
    // cannon in the coin tray
    b.j('gun', 'body', 0, 0.6, 0.34);
    b.add('gun', cyl(0.085, 0.11, 0.3, 18), S.iron(0x2a2c34), { p: [0, 0, 0.14], r: [PI / 2, 0, 0] }).add('gun', cyl(0.06, 0.06, 0.02, 18), trim, { p: [0, 0, 0.295], r: [PI / 2, 0, 0] });
    for (let i = 0; i < 3; i++) b.add('body', tube([[-0.25 + i * 0.25, 0.3, -0.35], [-0.35 + i * 0.35, 0.1, -0.55], [-0.4 + i * 0.4, -0.24, -0.75]], 0.018, 14, 6), dk);
    return b;
  },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.5), a = v.phase * 5, w = v.wind(), h = v.hit();
    v.r('legL', Math.sin(a) * 0.5 * mv); v.r('legR', -Math.sin(a) * 0.5 * mv); v.r('body', 0, 0, Math.sin(a) * 0.09 * mv); v.p('body', 0, Math.abs(Math.cos(a)) * 0.05 * mv);
    v.r('head', Math.sin(t * 1.3) * 0.04 - 0.2 * w + 0.3 * h, v.lookYaw * 0.4); v.r('stick', Math.sin(t * 7) * 0.35, 0, Math.cos(t * 5.3) * 0.35);
    v.p('gun', 0, 0, -0.14 * w + 0.16 * h); v.s('gun', 1 + 0.3 * w);
    if (v.attacking || v.is('cast', 'taunt')) v.p('head', Math.sin(t * 55) * 0.025, 0);
  },
};

/** The untextured mannequin: flat grey facets and missing-texture pink. */
export const nullMesh: Species = {
  variants: 2, death: 'melt', stiff: 40,
  build(n) {
    const b = new Blueprint();
    b.height = 2.1; b.radius = 0.42;
    upright(b, 1.02, { hip: 0.14, shoulder: 0.28, chest: 0.4, head: 0.32, arm: 0.44 });
    const grey = S.paint(0x8a8d92, 0.5), pink = S.checker(0xff2fd0, 0.6, 1);
    const facet = (r: number) => new THREE.IcosahedronGeometry(r, 0), seg = (rt: number, rb: number, h: number) => new THREE.CylinderGeometry(rt, rb, h, 5, 1);
    b.add('body', facet(0.18), grey, { s: [1.1, 0.8, 0.75] }).add('chest', facet(0.3), grey, { p: [0, 0, 0], s: [1.05, 1.15, 0.65] }).add('chest', seg(0.07, 0.05, 0.3), grey, { p: [0, -0.28, 0] })
      .add('head', facet(0.19), n ? pink : grey, { p: [0, 0.07, 0], s: [0.9, 1.15, 0.9] });
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R', odd = (s > 0) === !n;
      b.add('arm' + k, facet(0.09), pink).add('arm' + k, seg(0.07, 0.05, 0.44), odd ? pink : grey, { p: [s * 0.04, -0.22, 0] }).add('fore' + k, seg(0.06, 0.035, 0.44), grey, { p: [0, -0.22, 0.015] }).add('hand' + k, cone(0.07, 0.34, 4), odd ? grey : pink, { p: [0, -0.14, 0], r: [PI, 0, 0] })
        .add('leg' + k, seg(0.11, 0.07, 0.49), odd ? grey : pink, { p: [0, -0.24, 0] }).add('shin' + k, facet(0.07), pink).add('shin' + k, seg(0.07, 0.045, 0.47), grey, { p: [0, -0.23, 0] }).add('foot' + k, facet(0.11), grey, { p: [0, 0, 0.05], s: [0.8, 0.5, 1.6] });
    }
    lens(b, 'head', [0, 0.1, 0.17], 0.035, [0, 0, 1], 0x3fe8ff, 6);
    return b;
  },
  anim(v) {
    // animates on threes, like a bad import
    const t = Math.floor(v.t * 9) / 9, m = fight(v, { stride: 2, out: 0.3, lean: 0.1 });
    v.r('head', 0, 0, Math.sin(t * 2) * 0.5); v.r('chest', 0, Math.sin(t * 1.3) * 0.15);
    if (!v.attacking && m.mv < 0.3) { v.r('armL', 0, 0, 0.5); v.r('armR', 0, 0, -0.5); }
  },
};

/** Hall Crawler: too many limbs, sallow as the wallpaper, on all fours. */
export const hallCrawler: Species = {
  death: 'melt', stiff: 22,
  build() {
    const b = new Blueprint();
    b.height = 1.25; b.radius = 0.62;
    b.j('body', 'root', 0, 0.7, -0.1); b.j('chest', 'body', 0, 0.05, 0.4); b.j('head', 'chest', 0, 0.08, 0.34);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      b.j('leg' + k, 'body', s * 0.17, 0, -0.1); b.j('shin' + k, 'leg' + k, s * 0.22, 0.2, -0.2); b.j('foot' + k, 'shin' + k, s * 0.08, -0.84, 0.08);
      b.j('arm' + k, 'chest', s * 0.2, 0.02, 0); b.j('fore' + k, 'arm' + k, s * 0.34, 0.24, 0.12); b.j('hand' + k, 'fore' + k, s * 0.1, -0.94, 0.16);
    }
    const B = new Blob();
    limbs(B, b, [0.08, 0.05, 0.028], [0.075, 0.046, 0.026]);
    B.ell('body', [0, 0.7, -0.14], [0.17, 0.15, 0.24], 0.07).ell('chest', [0, 0.78, 0.28], [0.22, 0.2, 0.24], 0.09).limb('body', [0, 0.73, 0], [0, 0.77, 0.22], 0.08, 0.09, 0.06).limb('head', [0, 0.8, 0.4], [0, 0.84, 0.6], 0.06, 0.05, 0.05);
    for (let i = 0; i < 7; i++) B.ell(i < 4 ? 'chest' : 'body', [0, 0.97 - i * 0.026, 0.42 - i * 0.12], [0.035, 0.04, 0.035], 0.03);
    b.skin(B, S.skin(0xb3a468, 0.65), { cell: 0.022, blend: 0.035, paint: (p, _n, c) => { c.multiplyScalar(0.75 + 0.25 * Math.abs(Math.sin(p.y * 34) * Math.sin(p.z * 19 + p.x * 11))); } });
    b.add('head', sph(0.19, 24, 18), S.paper(0xd9cf94), { p: [0, 0.03, 0.04], s: [0.95, 1.05, 0.85] });
    for (const s of [1, -1]) b.add('head', sph(0.052, 14, 10), S.gloss(0x050505), { p: [s * 0.075, 0.07, 0.185], s: [1, 1.35, 0.5] }).add('head', sph(0.01, 8, 6), S.glow(0xfff6b0, 6), { p: [s * 0.072, 0.075, 0.217] });
    b.add('head', sph(0.07, 14, 10), S.skin(0x140c06, 0.8), { p: [0, -0.07, 0.175], s: [1.2, 0.75, 0.4] });
    for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; for (let i = -1; i <= 1; i++) b.add('hand' + k, cone(0.016, 0.17, 6), S.gloss(0x2a2416, 0.3), { p: [i * 0.035, -0.02, 0.08], r: [PI / 2 + 0.25, i * 0.35, 0] }); }
    return b;
  },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.5), a = v.phase * 3.4, w = v.wind(), h = v.hit();
    for (const [s, o] of [['L', 0], ['R', PI]] as const) {
      const sg = s === 'L' ? 1 : -1, arm = Math.sin(a + o), leg = Math.sin(a + o + PI);
      v.r('arm' + s, -arm * 0.5 * mv, 0, sg * Math.max(0, Math.cos(a + o)) * 0.3 * mv); v.r('leg' + s, -leg * 0.45 * mv, 0, sg * Math.max(0, Math.cos(a + o + PI)) * 0.25 * mv);
    }
    v.p('body', 0, Math.abs(Math.sin(a)) * 0.06 * mv - 0.02 * Math.sin(t * 2)); v.r('body', 0, 0, Math.sin(a) * 0.1 * mv);
    v.r('head', v.lookPitch, v.lookYaw + Math.sin(t * 0.7) * 0.2, Math.sin(t * 0.45) * 0.9);
    if (v.attacking) { v.r('chest', -0.5 * w + 0.35 * h); v.r('armL', -1.4 * w - 0.4 * h, 0, 0.3 * w - 0.5 * h); v.r('armR', -1.4 * w - 0.4 * h, 0, -0.3 * w + 0.5 * h); v.p('body', 0, 0.12 * w - 0.1 * h, 0.4 * h); v.r('head', -0.3 * w + 0.2 * h); }
    else if (v.is('taunt', 'crouch', 'cast')) { const k = v.bump() || 1; v.r('chest', -0.35 * k); v.r('head', -0.3 * k, 0, Math.sin(t * 40) * 0.25 * k); }
    if (v.is('hitA', 'hitB')) v.r('chest', -0.4 * v.bump());
  },
};
