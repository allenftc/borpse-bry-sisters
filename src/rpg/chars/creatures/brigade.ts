import * as THREE from 'three';
import { Blueprint, box, cap, clamp01, cone, cyl, lathe, mix, PI, sm, sph, tor, tube, type V3 } from './kit';
import { bolts, lens, skewer, strut } from './parts';
import { flameMesh, S } from './surface';
import type { CreatureView, Species } from './view';

/* Allen's kitchen brigade: appliances with grudges. */

const scared = (v: CreatureView) => Math.sin(v.t * 1.7 + v.seed);

/* ── Grillbot: kettle barbecue on three legs; the lid is its jaw ── */
function grillBp(variant: number): Blueprint {
  const b = new Blueprint(); b.height = 1.45; b.radius = 0.5;
  const enamel = [0xa51f17, 0x1d2a33, 0x2d4a2a][variant];
  b.j('body', 'root', 0, 0.78, 0); b.j('lid', 'body', 0, 0.07, -0.43); b.j('armL', 'body', 0.44, -0.08, 0.05); b.j('foreL', 'armL', 0.06, -0.26, 0); b.j('armR', 'body', -0.44, -0.08, 0.05); b.j('foreR', 'armR', -0.06, -0.26, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + PI / 2 + PI / 3; b.j('leg' + i, 'body', Math.cos(a) * 0.27, -0.27, Math.sin(a) * 0.27); b.j('knee' + i, 'leg' + i, Math.cos(a) * 0.17, -0.19, Math.sin(a) * 0.17); }
  // bowl with rolled rim, ash catcher, side shelf brackets
  b.add('body', lathe([[0.0, -0.36], [0.12, -0.355], [0.27, -0.29], [0.39, -0.17], [0.445, -0.03], [0.452, 0.0]], 40), S.paint(0x17181a, 0.38), { paint: (p, _n, c) => { c.multiplyScalar(mix(0.7, 1, sm(-0.3, 0, p.y))); } });
  b.add('body', tor(0.452, 0.017, 8, 44), S.steel(0xb9bec4), { r: [PI / 2, 0, 0] });
  b.add('body', lathe([[0.1, 0.05], [0.15, 0.03], [0.155, -0.05], [0.06, -0.075], [0, -0.075]], 24), S.steel(0x8d9298), { p: [0, -0.38, 0] });
  b.add('body', sph(0.4, 30, 12), S.coal(2.6), { p: [0, -0.06, 0], s: [1, 0.17, 1] });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.075; b.add('body', new THREE.IcosahedronGeometry(0.06, 1), S.coal(3.2), { p: [Math.cos(a) * r, -0.005, Math.sin(a) * r], r: [i, i * 2, 0], s: [1, 0.7, 1.1] }); }
  for (let i = -5; i <= 5; i++) { const x = i * 0.072, l = Math.sqrt(Math.max(0.01, 0.425 ** 2 - x * x)) * 2; b.add('body', cyl(0.006, 0.006, l, 6), S.iron(0x3c3c3e), { p: [x, 0.022, 0], r: [PI / 2, 0, 0] }); }
  for (const z of [-0.2, 0.2]) b.add('body', cyl(0.008, 0.008, 0.74, 6), S.iron(0x3c3c3e), { p: [0, 0.014, z], r: [0, 0, PI / 2] });
  // burger still on the grate
  b.add('body', cyl(0.075, 0.075, 0.035, 18), S.meat(0x5f2f1a), { p: [0.12, 0.045, 0.12] }).add('body', cap(0.026, 0.13), S.meat(0x9c4026), { p: [-0.12, 0.05, 0.08], r: [PI / 2, 0, 0.5] });
  // dome lid: teeth, lenses, vent, gauge, handle. Joint sits on the hinge.
  b.add('lid', lathe([[0.452, 0.0], [0.45, 0.04], [0.405, 0.18], [0.3, 0.28], [0.16, 0.335], [0, 0.35]], 40), S.paint(enamel, 0.22), { p: [0, 0, 0.43], paint: (p, _n, c) => { c.multiplyScalar(mix(0.45, 1, sm(0.0, 0.14, p.y))); } });
  b.add('lid', lathe([[0.44, 0.002], [0.395, 0.17], [0.29, 0.27], [0, 0.335]], 30), S.iron(0x141414, 0.9), { p: [0, 0, 0.43] });
  b.add('lid', tor(0.452, 0.014, 8, 44), S.steel(0xc3c7cc), { p: [0, 0, 0.43], r: [PI / 2, 0, 0] });
  for (let i = 0; i < 13; i++) { const a = mix(-1.25, 1.25, i / 12); b.add('lid', cone(0.022, i % 2 ? 0.075 : 0.1, 5), S.steel(0xd4d7da, 0.25), { p: [Math.sin(a) * 0.437, -0.03, 0.43 + Math.cos(a) * 0.437], r: [PI, a, 0] }); if (i < 12) { const q = mix(-1.15, 1.15, i / 11); b.add('body', cone(0.018, 0.06, 5), S.steel(0xb0b4b8, 0.3), { p: [Math.sin(q) * 0.437, 0.03, Math.cos(q) * 0.437] }); } }
  for (const s of [1, -1]) {
    lens(b, 'lid', [s * 0.15, 0.14, 0.43 + 0.385], 0.052, [s * 0.35, 0.35, 1], 0xffb92e, 5);
    b.add('lid', box(0.15, 0.025, 0.06, 0.01), S.iron(0x202022), { p: [s * 0.15, 0.205, 0.43 + 0.37], r: [0.3, s * 0.35, s * -0.38] });
    b.add('lid', cyl(0.014, 0.014, 0.07, 8), S.steel(0xaab0b6), { p: [s * 0.09, 0.37, 0.43] });
    b.add('body', tor(0.06, 0.014, 8, 16, PI), S.wood(0x6b4322), { p: [s * 0.46, -0.02, -0.12], r: [PI / 2, 0, s * PI / 2] });
  }
  b.add('lid', cap(0.022, 0.15), S.wood(0x7a4c26), { p: [0, 0.405, 0.43], r: [0, 0, PI / 2] });
  b.add('lid', cyl(0.055, 0.055, 0.012, 20), S.steel(0xaeb3b8), { p: [0, 0.335, 0.27], r: [-0.45, 0, 0] });
  b.add('lid', cyl(0.045, 0.045, 0.02, 24), S.steel(0xd0d3d6), { p: [0, 0.07, 0.43 + 0.446], r: [PI / 2 - 0.2, 0, 0] }).add('lid', cyl(0.038, 0.038, 0.004, 24), S.paper(0xf2eee0), { p: [0, 0.073, 0.43 + 0.457], r: [PI / 2 - 0.2, 0, 0] }).add('lid', box(0.005, 0.034, 0.004, 0.001), S.paint(0xc4241b), { p: [0.008, 0.08, 0.43 + 0.461], r: [-0.2, 0, -0.7] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + PI / 2 + PI / 3, d: V3 = [Math.cos(a), -1.1, Math.sin(a)], n = Math.hypot(...d);
    const tilt: V3 = [Math.asin(d[2] / n), 0, -Math.asin(d[0] / n)];
    const r1: V3 = [-tilt[0], 0, -tilt[2] * 1];
    b.add('leg' + i, sph(0.05, 12, 8), S.steel(0x9aa0a6)).add('leg' + i, cyl(0.024, 0.02, 0.28, 10), S.steel(0xb4b9be), { p: [d[0] * 0.085, -0.095, d[2] * 0.085], r: r1 });
    b.add('knee' + i, sph(0.035, 12, 8), S.iron(0x2a2a2c)).add('knee' + i, cyl(0.018, 0.013, 0.34, 10), S.steel(0xa7acb2), { p: [d[0] * 0.05, -0.15, d[2] * 0.05], r: [r1[0] * 0.45, 0, r1[2] * 0.45] });
    if (i === 0) b.add('knee' + i, cyl(0.06, 0.06, 0.045, 18), S.skin(0x1b1b1b, 0.8), { p: [d[0] * 0.1, -0.27, d[2] * 0.1], r: [0, 0, PI / 2] });
    else b.add('knee' + i, sph(0.04, 12, 8), S.skin(0x1b1b1b, 0.8), { p: [d[0] * 0.1, -0.29, d[2] * 0.1], s: [1.2, 0.6, 1.2] });
  }
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.add('arm' + k, sph(0.045, 12, 8), S.iron(0x2c2c2e)).add('arm' + k, cyl(0.018, 0.018, 0.27, 8), S.steel(0xa7acb2), { p: [s * 0.03, -0.13, 0], r: [0, 0, s * 0.23] }).add('fore' + k, sph(0.032, 12, 8), S.iron(0x2c2c2e)).add('fore' + k, cyl(0.016, 0.014, 0.22, 8), S.steel(0xa7acb2), { p: [0, -0.02, 0.1], r: [PI / 2, 0, 0] });
  }
  // right: spatula; left: tongs
  b.add('foreR', box(0.13, 0.008, 0.17, 0.003), S.steel(0xd2d5d8, 0.2), { p: [0, -0.03, 0.33], r: [0.12, 0, 0] });
  for (const s of [1, -1]) b.add('foreL', tube([[s * 0.01, -0.02, 0.18], [s * 0.06, -0.02, 0.28], [s * 0.05, -0.02, 0.38], [s * 0.012, -0.02, 0.44]], 0.009, 12, 6), S.steel(0xd2d5d8, 0.2));
  b.extra('body', [0, 0, 0], () => flameMesh([[-0.18, 0.0, 0.05, 0.3, 0.42], [0.17, 0.0, 0.08, 0.34, 0.5], [0, 0.0, -0.14, 0.36, 0.55], [0.02, 0.0, 0.22, 0.26, 0.36]]));
  return b;
}
export const grillbot: Species = {
  build: grillBp, variants: 3, death: 'apart', stiff: 20, scale: 1,
  slots: { handR: ['foreR', [0, 0, 0.3]], handL: ['foreL', [0, 0, 0.3]], head: ['lid', [0, 0.35, 0.43]], back: ['body', [0, 0, -0.45]] },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.5), a = v.phase * 4.2;
    // three-legged scuttle
    for (let i = 0; i < 3; i++) { const q = a + (i / 3) * PI * 2, l = Math.max(0, Math.cos(q)) * mv; v.r('leg' + i, -Math.sin(q) * 0.5 * mv); v.r('knee' + i, l * 0.7); v.p('leg' + i, 0, l * 0.06); }
    v.p('body', 0, Math.abs(Math.sin(a * 1.5)) * 0.06 * mv + Math.sin(t * 2.4) * 0.012); v.r('body', 0.08 * mv, 0, Math.sin(a) * 0.12 * mv); v.r('body', 0, v.lookYaw * 0.4);
    const chat = Math.max(0, Math.sin(t * 9)) * 0.1 * mv + Math.max(0, scared(v) - 0.8) * 0.9;
    v.r('lid', -0.06 - chat - (v.stance === 'combat' ? 0.14 + 0.08 * Math.sin(t * 6) : 0));
    v.r('armL', 0.1 + Math.sin(a) * 0.4 * mv, 0, 0.25); v.r('armR', 0.1 - Math.sin(a) * 0.4 * mv, 0, -0.25); v.r('foreL', -0.3); v.r('foreR', -0.3);
    const w = v.wind(), h = v.hit();
    if (v.is('atk1H_chop', 'punch', 'headbutt')) { v.r('lid', -1.15 * w + 0.15 * h); v.r('body', -0.25 * w + 0.4 * h); v.p('body', 0, 0.08 * w + 0.05 * h, 0.35 * h - 0.1 * w); }
    else if (v.is('throw', 'cast', 'shoot1H')) { v.r('lid', -1.3 * Math.max(w, h)); v.r('body', -0.2 * w + 0.45 * h); v.p('body', 0, -0.1 * w); v.s('lid', 1); }
    else if (v.is('atk2H_spin', 'atk2H_spinLoop')) { v.r('body', 0, (v.loopSpin += 0.55)); v.r('armL', 0, 0, 1.3); v.r('armR', 0, 0, -1.3); }
    else if (v.is('taunt', 'cheer', 'summon')) { v.r('lid', -0.7 * Math.abs(Math.sin(t * 13))); v.r('armL', -2.2, 0, 0.3); v.r('armR', -2.2, 0, -0.3); v.r('foreL', Math.sin(t * 15) * 0.3); v.p('body', 0, 0.06 * Math.abs(Math.sin(t * 9))); }
  },
};

/* ── Spitter: a hot-sauce bottle with legs and opinions ── */
function spitBp(): Blueprint {
  const b = new Blueprint(); b.height = 1.95; b.radius = 0.4;
  b.j('body', 'root', 0, 0.42, 0); b.j('neck', 'body', 0, 1.08, 0); b.j('nozzle', 'neck', 0, 0.17, 0);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('leg' + k, 'body', s * 0.15, 0.02, 0); b.j('knee' + k, 'leg' + k, 0, -0.19, 0.01); b.j('arm' + k, 'body', s * 0.34, 0.66, 0.02); b.j('fore' + k, 'arm' + k, s * 0.06, -0.22, 0); }
  const red = S.gloss(0xb3160e, 0.1);
  // squeezable bottle: ribbed shoulder, moulded waist, sauce visible as darker swirls
  b.add('body', lathe([[0, 0], [0.26, 0.0], [0.315, 0.03], [0.325, 0.12], [0.32, 0.34], [0.31, 0.52], [0.325, 0.72], [0.318, 0.86], [0.27, 0.97], [0.17, 1.05], [0.13, 1.09]], 44), red, { paint: (p, _n, c) => { const s = Math.sin(p.y * 9 + Math.atan2(p.x, p.z) * 2) * 0.5 + 0.5; c.multiplyScalar(mix(0.72, 1.12, s)); } });
  for (let i = 0; i < 5; i++) b.add('body', tor(0.322 - Math.abs(i - 2) * 0.001, 0.009, 6, 44), red, { p: [0, 0.05 + i * 0.03, 0], r: [PI / 2, 0, 0] });
  // paper label with a chilli, stripes and torn corner
  b.add('body', new THREE.CylinderGeometry(0.331, 0.329, 0.38, 40, 6, true, -1.15, 2.3), S.paper(0xf3ead2), { p: [0, 0.5, 0], paint: (p, _n, c) => { const q = (p.y - 0.5) / 0.19; if (Math.abs(q) > 0.8) c.setHex(0xb3160e); else if (Math.abs(q) > 0.7) c.setHex(0xd8a53a); } });
  b.add('body', tube([[-0.13, 0.42, 0.315], [-0.06, 0.43, 0.338], [0.03, 0.48, 0.34], [0.1, 0.57, 0.325]], (t) => 0.032 * Math.sin(Math.min(1, t * 1.15 + 0.12) * PI * 0.9) + 0.002, 20, 10), S.gloss(0xd0200f, 0.15)).add('body', tube([[0.095, 0.565, 0.325], [0.12, 0.6, 0.325], [0.155, 0.6, 0.31]], 0.008, 8, 6), S.gloss(0x2f8a2e, 0.3));
  // green twist cap and nozzle
  b.add('neck', cyl(0.145, 0.155, 0.13, 36), S.gloss(0x1f8a35, 0.3), { p: [0, 0.05, 0] });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; b.add('neck', box(0.012, 0.12, 0.012, 0.004), S.gloss(0x1f8a35, 0.3), { p: [Math.cos(a) * 0.152, 0.05, Math.sin(a) * 0.152], r: [0, -a, 0] }); }
  b.add('nozzle', lathe([[0.13, -0.06], [0.11, -0.02], [0.055, 0.06], [0.04, 0.2], [0.03, 0.27], [0.018, 0.275], [0.018, 0.24]], 26), S.gloss(0x1f8a35, 0.26)).add('nozzle', sph(0.02, 10, 8), S.glow(0xff3a0c, 4), { p: [0, 0.262, 0] });
  b.add('nozzle', tube([[0.025, 0.25, 0.02], [0.05, 0.15, 0.04], [0.07, 0.05, 0.06], [0.1, -0.03, 0.08]], (t) => 0.014 * (1.1 - t * 0.4), 14, 8), S.gloss(0xc41a0c, 0.08));
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    lens(b, 'body', [s * 0.12, 0.82, 0.285], 0.055, [s * 0.32, 0.12, 1], 0xffc62e, 5);
    b.add('body', box(0.16, 0.03, 0.05, 0.012), S.iron(0x1b1b1d), { p: [s * 0.12, 0.895, 0.285], r: [0.15, s * 0.35, s * -0.42] });
    strut(b, 'leg' + k, 0.19, 0.035); strut(b, 'knee' + k, 0.17, 0.03);
    b.add('knee' + k, cap(0.065, 0.14), S.skin(0x17181a, 0.7), { p: [0, -0.175, 0.06], r: [PI / 2, 0, 0], s: [1.1, 1, 0.85] });
    b.add('arm' + k, sph(0.05, 12, 8), S.steel(0x9ea4aa)).add('arm' + k, cyl(0.022, 0.02, 0.22, 10), S.steel(0xaeb3b8), { p: [s * 0.03, -0.11, 0], r: [0, 0, s * 0.27] });
    b.add('fore' + k, sph(0.032, 12, 8), S.iron(0x2c2c2e)).add('fore' + k, cyl(0.02, 0.025, 0.18, 10), S.steel(0xaeb3b8), { p: [0, -0.03, 0.09], r: [PI / 2, 0, 0] });
    for (const q of [-1, 0, 1]) b.add('fore' + k, cap(0.013, 0.06), S.skin(0x17181a, 0.7), { p: [q * 0.026, -0.035, 0.215], r: [PI / 2 - 0.3, 0, q * 0.35] });
  }
  return b;
}
export const spitter: Species = {
  build: spitBp, death: 'apart', stiff: 17, slots: { handR: ['foreR', [0, -0.03, 0.2]], handL: ['foreL', [0, -0.03, 0.2]], head: ['nozzle', [0, 0.28, 0]], back: ['body', [0, 0.5, -0.33]] },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.5), a = v.phase * 3.9;
    for (const [s, o] of [['L', 0], ['R', PI]] as const) { v.r('leg' + s, -Math.sin(a + o) * 0.75 * mv); v.r('knee' + s, Math.max(0, Math.cos(a + o)) * 1.0 * mv); v.r('arm' + s, Math.sin(a + o) * 0.6 * mv, 0, (s === 'L' ? 1 : -1) * 0.3); v.r('fore' + s, -0.3); }
    v.p('body', 0, Math.abs(Math.cos(a)) * 0.05 * mv); v.r('body', 0.05, v.lookYaw * 0.3, Math.sin(a) * 0.16 * mv + Math.sin(t * 1.6) * 0.03);
    v.r('neck', 0.25 + v.lookPitch * 0.5, v.lookYaw * 0.5); v.s('body', 1 + Math.sin(t * 3) * 0.008);
    const w = v.wind(), h = v.hit();
    if (v.is('throw', 'shoot1H', 'shoot2H', 'cast')) { v.r('body', -0.35 * w + 0.5 * h); v.s('body', 1 - 0.07 * w + 0.05 * h); v.p('body', 0, -0.08 * w); v.r('neck', -0.3 * w + 0.55 * h); v.r('armL', 0, 0, -0.6 * w); v.r('armR', 0, 0, 0.6 * w); v.s('nozzle', 1 + 0.25 * w); }
    else if (v.attacking) { v.r('body', 0.3 * w + 0.9 * h, 0, 0); v.p('body', 0, 0.25 * w - 0.05 * h, 0.35 * h); }
    else if (v.is('taunt', 'cheer', 'summon')) { v.r('body', 0, 0, Math.sin(t * 12) * 0.2); v.r('armL', -2.4); v.r('armR', -2.4); v.p('body', 0, 0.08 * Math.abs(Math.sin(t * 12))); }
  },
};

/* ── Skewerhound: stainless, four legs, two lances of yakitori ── */
function houndBp(): Blueprint {
  const b = new Blueprint(); b.height = 1.05; b.radius = 0.5;
  b.j('body', 'root', 0, 0.62, 0); b.j('chest', 'body', 0, 0.02, 0.28); b.j('neck', 'chest', 0, 0.1, 0.18); b.j('head', 'neck', 0, 0.12, 0.14); b.j('jaw', 'head', 0, -0.05, 0.02); b.j('lance', 'chest', 0, -0.02, 0.1); b.j('tail', 'body', 0, 0.08, -0.38); b.j('tail2', 'tail', 0, 0.1, -0.16);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('fl' + k, 'chest', s * 0.19, 0, 0.02); b.j('fk' + k, 'fl' + k, s * 0.02, -0.28, -0.06); b.j('hl' + k, 'body', s * 0.18, 0.0, -0.28); b.j('hk' + k, 'hl' + k, s * 0.02, -0.26, 0.05); b.j('hp' + k, 'hk' + k, 0, -0.17, -0.14); }
  const st = S.steel(0xb3b8be, 0.28), dk = S.iron(0x25262a), trim = S.paint(0x8f1e16, 0.35);
  b.add('chest', lathe([[0.0, 0.2], [0.09, 0.19], [0.17, 0.1], [0.195, -0.03], [0.165, -0.16], [0.1, -0.22], [0, -0.23]], 26), st, { r: [PI / 2, 0, 0], s: [0.92, 1, 1.12] });
  b.add('body', lathe([[0.0, 0.22], [0.1, 0.2], [0.135, 0.06], [0.13, -0.1], [0.155, -0.24], [0.12, -0.35], [0, -0.38]], 26), S.iron(0x36383d, 0.5), { r: [PI / 2, 0, 0] });
  for (let i = 0; i < 5; i++) b.add('body', tor(0.15 - Math.abs(i - 2) * 0.008, 0.016, 8, 26), st, { p: [0, 0, 0.14 - i * 0.085], s: [1, 1.1, 1] });
  // armour plates down the spine, each with a cocktail-stick spike
  for (let i = 0; i < 6; i++) { const z = 0.32 - i * 0.13, j = i < 2 ? 'chest' : 'body', zz = i < 2 ? z - 0.28 : z; b.add(j, box(0.17 - i * 0.008, 0.03, 0.15, 0.014), trim, { p: [0, 0.2 - Math.abs(i - 1) * 0.012, zz], r: [0.15, 0, 0] }); b.add(j, cone(0.014, 0.13, 8), S.steel(0xdfe2e5, 0.16), { p: [0, 0.27 - Math.abs(i - 1) * 0.012, zz - 0.03], r: [-0.5, 0, 0] }); }
  b.add('neck', cyl(0.06, 0.085, 0.22, 14), dk, { p: [0, 0.05, 0.05], r: [0.85, 0, 0] }); for (let i = 0; i < 3; i++) b.add('neck', tor(0.078 - i * 0.007, 0.012, 6, 20), st, { p: [0, 0.02 + i * 0.045, 0.02 + i * 0.045], r: [0.85 + PI / 2, 0, 0] });
  // head: cleaver-like wedge with a red visor and serrated jaws
  b.add('head', box(0.19, 0.13, 0.2, 0.05), st, { p: [0, 0.02, 0.02] }).add('head', box(0.125, 0.08, 0.24, 0.03), st, { p: [0, -0.005, 0.2], r: [0.1, 0, 0] }).add('head', box(0.2, 0.02, 0.3, 0.008), trim, { p: [0, 0.087, 0.07], r: [0.16, 0, 0] });
  b.add('head', box(0.196, 0.034, 0.06, 0.012), S.glow(0xff2212, 5), { p: [0, 0.035, 0.095] });
  b.add('jaw', box(0.11, 0.035, 0.27, 0.014), dk, { p: [0, -0.015, 0.16] });
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) { b.add('head', cone(0.01, 0.04, 5), S.steel(0xe5e7ea, 0.15), { p: [s * 0.05, -0.058, 0.1 + i * 0.033], r: [PI, 0, 0] }); b.add('jaw', cone(0.009, 0.035, 5), S.steel(0xe5e7ea, 0.15), { p: [s * 0.044, 0.014, 0.1 + i * 0.033] }); }
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.add('head', cone(0.035, 0.14, 4), trim, { p: [s * 0.075, 0.13, -0.06], r: [-0.5, 0, -s * 0.25], s: [1, 1, 0.45] });
    skewer(b, 'lance', { len: 1.0, p: [s * 0.115, -0.06, 0], r: [PI / 2, 0, 0], from: 0.3, to: 0.82, chunk: 0.042, thick: 0.011 });
    b.add('lance', cyl(0.03, 0.03, 0.24, 12), dk, { p: [s * 0.115, -0.06, 0.06], r: [PI / 2, 0, 0] });
    b.add('fl' + k, sph(0.085, 16, 12), st, { s: [0.7, 1.1, 1.1] }); b.add('hl' + k, sph(0.1, 16, 12), st, { s: [0.65, 1.15, 1.15] });
    for (const [u, l] of [['fl', 'fk'], ['hl', 'hk']] as const) {
      const f = u === 'fl';
      b.add(u + k, cap(0.035, 0.22), dk, { p: [s * 0.01, -0.14, f ? -0.03 : 0.025], r: [f ? 0.2 : -0.19, 0, 0], s: [1, 1, 1.3] }).add(u + k, cyl(0.013, 0.013, 0.2, 8), S.steel(0xd5d8db, 0.15), { p: [s * 0.01, -0.13, f ? 0.02 : 0.08], r: [f ? 0.25 : -0.25, 0, 0] });
      b.add(l + k, sph(0.038, 12, 8), st);
    }
    b.add('fk' + k, cap(0.023, 0.24), st, { p: [0, -0.15, 0.035], r: [-0.22, 0, 0] }).add('fk' + k, cone(0.032, 0.13, 8), S.steel(0xe5e7ea, 0.15), { p: [0, -0.3, 0.085], r: [PI - 0.6, 0, 0] });
    b.add('hk' + k, cap(0.024, 0.19), st, { p: [0, -0.085, -0.07], r: [0.68, 0, 0] }).add('hp' + k, sph(0.03, 10, 8), dk).add('hp' + k, cap(0.02, 0.14), st, { p: [0, -0.08, 0.02], r: [-0.22, 0, 0] }).add('hp' + k, cone(0.03, 0.11, 8), S.steel(0xe5e7ea, 0.15), { p: [0, -0.16, 0.055], r: [PI - 0.7, 0, 0] });
  }
  b.add('tail', tube([[0, 0, 0], [0, 0.04, -0.08], [0, 0.1, -0.16]], 0.018, 10, 8), dk); skewer(b, 'tail2', { len: 0.42, r: [-0.7, 0, 0], from: 0.3, to: 0.85, chunk: 0.03, thick: 0.007 });
  b.add('body', cyl(0.045, 0.05, 0.07, 14), S.iron(0x1b1b1d), { p: [0, 0.03, -0.4], r: [PI / 2, 0, 0] }).add('body', sph(0.034, 10, 8), S.glow(0xff6a14, 4), { p: [0, 0.03, -0.43] });
  return b;
}
export const skewerhound: Species = {
  build: houndBp, death: 'apart', stiff: 24, scale: 1.1, dur: { atk2H_stab: 1.1 },
  slots: { head: ['head', [0, 0.1, 0]], handR: ['lance', [-0.11, -0.06, 1]], handL: ['lance', [0.11, -0.06, 1]], back: ['body', [0, 0.2, 0]] },
  anim(v) {
    const t = v.t, run = clamp01((v.speed - 2) / 5), mv = clamp01(v.speed / 0.5), a = v.phase * mix(4.6, 2.3, run), A = mix(0.45, 0.95, run) * mv;
    const off = run > 0.4 ? [0, 0.5, PI + 0.2, PI + 0.7] : [0, PI, PI, 0];
    (['flL', 'flR', 'hlL', 'hlR'] as const).forEach((j, i) => { const q = a + off[i]; v.r(j, -Math.sin(q) * A); v.r(j[0] + 'k' + j[2], (i < 2 ? 1 : -1) * Math.max(0, Math.cos(q)) * A * (i < 2 ? 1.3 : 0.6)); if (i > 1) v.r('hp' + j[2], Math.max(0, Math.cos(q)) * A); });
    const spine = Math.sin(a + 0.4) * 0.28 * run;
    v.r('body', spine); v.r('chest', -spine * 1.3); v.p('body', 0, Math.max(0, Math.sin(a)) * 0.1 * run + Math.sin(t * 2.5) * 0.008);
    v.r('neck', 0.1 + 0.3 * run + v.lookPitch * 0.5, v.lookYaw * 0.5); v.r('head', -0.1 - 0.3 * run, v.lookYaw * 0.5); v.r('jaw', 0.06 + Math.max(0, Math.sin(t * 5)) * 0.1);
    v.r('tail', 0, Math.sin(t * (4 + run * 8)) * 0.3); v.r('tail2', 0, Math.sin(t * (4 + run * 8) - 0.6) * 0.3); v.p('lance', 0, 0, -0.35);
    if (v.stance === 'combat' && mv < 0.3) { v.p('body', 0, -0.07); v.r('flL', -0.25); v.r('flR', -0.25); v.r('fkL', 0.5); v.r('fkR', 0.5); v.r('neck', 0.25); }
    const w = v.wind(), h = v.hit();
    if (v.is('atk2H_stab', 'kick')) { v.p('body', 0, -0.16 * w + 0.05 * h, -0.2 * w + 0.3 * h); v.p('lance', 0, 0, 0.1 * w + 0.5 * h); v.r('hlL', 0.5 * w - 0.5 * h); v.r('hlR', 0.5 * w - 0.5 * h); v.r('flL', -0.6 * w - 0.6 * h); v.r('flR', -0.6 * w - 0.6 * h); v.r('neck', 0.5 * w); }
    else if (v.attacking) { v.r('neck', -0.5 * w + 0.5 * h, 0, 0.5 * h); v.r('head', -0.3 * w + 0.3 * h); v.r('jaw', 0.75 * w); v.p('body', 0, 0.03 * w, 0.3 * h); }
    else if (v.is('taunt', 'cheer', 'summon')) { v.r('neck', -0.6 * v.bump()); v.r('head', -0.35 * v.bump()); v.r('jaw', 0.6 * v.bump()); }
  },
};

/* ── Tenderizer: butcher-block brute ── */
function tenderBp(): Blueprint {
  const b = new Blueprint(); b.height = 2.75; b.radius = 0.75;
  b.j('body', 'root', 0, 0.95, 0); b.j('chest', 'body', 0, 0.28, 0); b.j('head', 'chest', 0, 1.0, 0.12); b.j('hat', 'head', 0, 0.2, 0);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('leg' + k, 'body', s * 0.3, -0.05, 0); b.j('knee' + k, 'leg' + k, 0, -0.38, 0.02); b.j('arm' + k, 'chest', s * 0.72, 0.78, 0); b.j('fore' + k, 'arm' + k, s * 0.06, -0.48, 0.02); b.j('hand' + k, 'fore' + k, 0, -0.42, 0.06); }
  // torso: end-grain block bound in steel
  const wood = S.wood(0xa8713c, 0.6);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) b.add('chest', box(0.3, 0.98, 0.37, 0.022), S.wood([0xa8713c, 0x8e5a2c, 0xba8248, 0x9a6634][(i + k * 2) % 4], 0.58), { p: [-0.45 + i * 0.3, 0.42, -0.19 + k * 0.375] });
  b.add('chest', box(1.18, 0.05, 0.72, 0.02), wood, { p: [0, 0.915, 0] });
  for (const y of [0.06, 0.78]) { b.add('chest', box(1.27, 0.11, 0.81, 0.02), S.steel(0x9da3a9, 0.35), { p: [0, y, 0] }); for (let i = 0; i < 6; i++) for (const z of [-0.41, 0.41]) b.add('chest', sph(0.022, 10, 8), S.steel(0xc8ccd0), { p: [-0.5 + i * 0.2, y, z] }); }
  // knife scars and a cleaver left stuck in the shoulder
  for (let i = 0; i < 7; i++) b.add('chest', box(0.012, 0.2 + (i % 3) * 0.08, 0.012, 0.004), S.wood(0x3e2512), { p: [-0.42 + i * 0.14, 0.5 + Math.sin(i * 3) * 0.12, 0.377], r: [0, 0, Math.sin(i * 5) * 0.7] });
  b.add('chest', box(0.3, 0.2, 0.014, 0.005), S.steel(0xd0d4d8, 0.18), { p: [0.33, 1.0, -0.12], r: [0, 0.5, 0.5] }).add('chest', cap(0.024, 0.14), S.wood(0x2f1c10), { p: [0.54, 1.13, -0.24], r: [0, 0.5, -1.05] });
  // apron with straps and stains
  b.add('chest', box(0.8, 0.72, 0.03, 0.014), S.cloth(0xded6c4), { p: [0, 0.3, 0.405], r: [-0.03, 0, 0], paint: (p, _n, c) => { const s = Math.sin(p.x * 9) * Math.sin(p.y * 11 + 1) + Math.sin(p.x * 21 + p.y * 17) * 0.4; if (s > 0.62) c.setHex(0xa8612a); } }).add('body', box(0.84, 0.5, 0.03, 0.014), S.cloth(0xd4ccb8), { p: [0, -0.08, 0.37], r: [0.08, 0, 0] });
  b.add('chest', tor(0.33, 0.06, 10, 30), S.cloth(0xa81e17), { p: [0, 0.97, 0.08], r: [PI / 2 - 0.15, 0, 0] }).add('chest', cone(0.09, 0.26, 10), S.cloth(0xa81e17), { p: [0.05, 0.84, 0.42], r: [PI - 0.1, 0, 0.15], s: [1, 1, 0.35] });
  b.add('body', box(0.86, 0.32, 0.56, 0.08), S.iron(0x2a2b2f), { p: [0, 0.06, 0] });
  // head: stock-pot with slit eyes, moustache of brushes, toque
  b.add('head', lathe([[0.0, -0.05], [0.2, -0.05], [0.235, -0.02], [0.24, 0.2], [0.25, 0.215], [0.0, 0.22]], 32), S.steel(0xa9afb5, 0.3)); b.add('head', box(0.36, 0.055, 0.1, 0.02), S.iron(0x0c0c0d), { p: [0, 0.11, 0.18] });
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    b.add('head', sph(0.03, 12, 10), S.glow(0xffa41e, 6), { p: [s * 0.085, 0.11, 0.222] }); b.add('head', box(0.16, 0.032, 0.06, 0.01), S.iron(0x1c1c1e), { p: [s * 0.09, 0.165, 0.225], r: [0.1, s * 0.3, s * -0.35] });
    b.add('head', tube([[s * 0.01, 0.02, 0.25], [s * 0.1, 0.03, 0.25], [s * 0.19, -0.01, 0.2], [s * 0.24, 0.04, 0.16]], (t) => 0.034 * (1 - t) + 0.006, 14, 8), S.fur(0x241812));
    strut(b, 'leg' + k, 0.38, 0.1, 0x2e3035); strut(b, 'knee' + k, 0.32, 0.085, 0x2e3035);
    b.add('knee' + k, box(0.3, 0.16, 0.46, 0.06), S.skin(0x141414, 0.55), { p: [0, -0.43, 0.07] }).add('knee' + k, box(0.28, 0.08, 0.16, 0.035), S.steel(0xa0a5aa), { p: [0, -0.42, 0.25] });
    b.add('arm' + k, sph(0.2, 20, 14), S.steel(0x9aa0a6, 0.34), { s: [1, 0.95, 1.05] }); bolts(b, 'arm' + k, [0, 0.02, 0], 0.19, 8); strut(b, 'arm' + k, 0.48, 0.09, 0x3b3e44); strut(b, 'fore' + k, 0.38, 0.1, 0x8f1e16);
    b.add('hand' + k, sph(0.11, 16, 12), S.iron(0x2b2c30)); for (let i = 0; i < 3; i++) b.add('hand' + k, cap(0.035, 0.08), S.iron(0x3a3b40), { p: [s * -0.05, -0.05, -0.07 + i * 0.07], r: [0, 0, s * 0.9] });
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; b.add('hat', sph(0.145, 14, 10), S.cloth(0xefebe2), { p: [Math.cos(a) * 0.15, 0.36 + Math.sin(i * 2.3) * 0.025, Math.sin(a) * 0.15], s: [1, 1.05, 1] }); }
  b.add('hat', sph(0.19, 18, 12), S.cloth(0xefebe2), { p: [0, 0.43, 0], s: [1, 0.7, 1] }).add('hat', cyl(0.245, 0.235, 0.28, 32), S.cloth(0xf4f1ea), { p: [0, 0.13, 0] });
  // the mallet, gripped in the right hand
  b.j('mallet', 'handR', 0.02, -0.03, 0);
  b.add('mallet', cyl(0.035, 0.04, 1.35, 14), S.wood(0x5a3519), { p: [0, 0, 0.42], r: [PI / 2, 0, 0] }).add('mallet', tor(0.042, 0.012, 6, 18), S.steel(0xb0b5ba), { p: [0, 0, -0.22] });
  b.add('mallet', box(0.3, 0.52, 0.3, 0.03), S.steel(0x9aa0a6, 0.32), { p: [0, 0, 1.05] });
  for (const s of [1, -1]) { b.add('mallet', box(0.34, 0.05, 0.34, 0.012), S.steel(0xc0c4c9, 0.25), { p: [0, s * 0.27, 1.05] }); for (let i = 0; i < 4; i++) for (let q = 0; q < 4; q++) b.add('mallet', cone(0.038, 0.07, 4), S.steel(0xd2d6da, 0.22), { p: [-0.12 + i * 0.08, s * 0.325, 0.93 + q * 0.08], r: [s > 0 ? 0 : PI, PI / 4, 0] }); }
  return b;
}
export const tenderizer: Species = {
  build: tenderBp, death: 'apart', stiff: 11, scale: 1.02, dur: { atk2H_chop: 1.5, atk2H_slice: 1.35, kick: 1.1, taunt: 1.4, hitA: 0.5 },
  slots: { handR: ['handR', [0, 0, 0]], handL: ['handL', [0, 0, 0]], head: ['hat', [0, 0.5, 0]], back: ['chest', [0, 0.4, -0.4]] },
  anim(v) {
    const t = v.t, run = clamp01((v.speed - 1) / 3), mv = clamp01(v.speed / 0.4), a = v.phase * 2.1, A = mix(0.4, 0.7, run) * mv;
    for (const [s, o] of [['L', 0], ['R', PI]] as const) { v.r('leg' + s, -Math.sin(a + o) * A); v.r('knee' + s, Math.max(0, Math.cos(a + o)) * A * 1.2); }
    v.p('body', 0, -Math.abs(Math.sin(a)) * 0.08 * mv + Math.sin(t * 1.5) * 0.01); v.r('body', 0.1 * run, 0, Math.sin(a) * 0.09 * mv); v.r('chest', 0.03 + Math.sin(t * 1.5) * 0.015, Math.sin(a) * 0.15 * mv);
    v.r('head', v.lookPitch * 0.6, v.lookYaw * 0.8); v.r('hat', Math.sin(t * 2) * 0.03 - 0.1 * run, 0, Math.sin(a + 0.6) * 0.1 * mv);
    v.r('armL', Math.sin(a) * 0.4 * mv + 0.1, 0, 0.15); v.r('armR', -Math.sin(a) * 0.15 * mv + 0.15, 0, -0.12); v.r('foreL', -0.45); v.r('foreR', -0.75); v.r('mallet', 0.3);
    const w = v.wind(), h = v.hit();
    if (v.is('atk2H_chop', 'atk1H_chop', 'atk1H_jumpChop')) { v.r('chest', -0.35 * w + 0.65 * h, 0.35 * w - 0.2 * h); v.r('armR', -2.7 * w - 0.55 * h); v.r('foreR', -0.5 * w + 0.65 * h); v.r('armL', -1.9 * w - 0.6 * h); v.r('mallet', -0.5 * w + 0.55 * h); v.p('body', 0, 0.05 * w - 0.2 * h, 0.25 * h); v.r('legL', -0.4 * h); v.r('kneeL', 0.5 * h); v.r('body', 0.25 * h); }
    else if (v.is('atk2H_slice', 'atk1H_sliceH', 'atk2H_spin')) { v.r('chest', 0.1, -1.0 * w + 1.3 * h); v.r('armR', -0.9 * Math.max(w, h), 0, -1.0 * w + 0.4 * h); v.r('foreR', 0.4 * h); v.r('mallet', 0.2, 0, 0); v.p('body', 0, -0.1 * w, 0.15 * h); }
    else if (v.is('kick', 'punch')) { v.r('legL', -0.9 * w + 0.15 * h); v.r('kneeL', 0.9 * w); v.p('body', 0, 0.1 * w - 0.1 * h); v.r('chest', -0.2 * w + 0.2 * h); }
    else if (v.is('taunt', 'cheer', 'summon')) { const k = v.bump(); v.r('armL', -0.9 * k); v.r('foreL', -1.0 * k + Math.sin(t * 22) * 0.35 * k); v.r('armR', -0.6 * k); v.r('head', -0.2 * k); }
  },
};

/* ── Bomber: copper pressure cooker, no off switch ── */
function bombBp(): Blueprint {
  const b = new Blueprint(); b.height = 1.35; b.radius = 0.45;
  b.j('body', 'root', 0, 0.38, 0); b.j('lid', 'body', 0, 0.58, 0); b.j('valve', 'lid', 0, 0.2, 0);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R'; b.j('leg' + k, 'body', s * 0.18, 0.04, 0); b.j('knee' + k, 'leg' + k, 0, -0.17, 0.02); b.j('arm' + k, 'body', s * 0.43, 0.42, 0); }
  const cu = S.copper(0xc46a3a, 0.24), st = S.steel(0xc2c7cc, 0.25), dk = S.iron(0x202124);
  b.add('body', lathe([[0, 0], [0.3, 0.0], [0.385, 0.05], [0.415, 0.18], [0.41, 0.4], [0.4, 0.56], [0.405, 0.58]], 44), cu);
  for (const y of [0.13, 0.5]) b.add('body', tor(0.413, 0.012, 8, 44), S.copper(0x8f4722, 0.35), { p: [0, y, 0], r: [PI / 2, 0, 0] });
  bolts(b, 'body', [0, 0.5, 0], 0.422, 14, { r: 0.013, color: 0xd8b48a });
  b.add('lid', lathe([[0.425, -0.02], [0.43, 0.02], [0.4, 0.045], [0.33, 0.11], [0.2, 0.165], [0.08, 0.185], [0, 0.19]], 44), st).add('lid', tor(0.425, 0.022, 8, 44), dk, { r: [PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; b.add('lid', box(0.09, 0.13, 0.05, 0.015), dk, { p: [Math.cos(a) * 0.43, -0.01, Math.sin(a) * 0.43], r: [0, -a, 0] }); b.add('lid', cyl(0.018, 0.018, 0.1, 10), st, { p: [Math.cos(a) * 0.47, 0.02, Math.sin(a) * 0.47] }); }
  b.add('lid', box(0.6, 0.045, 0.07, 0.02), dk, { p: [0, 0.2, 0] }); b.add('valve', cyl(0.035, 0.045, 0.1, 14), S.copper(0xc9a24a, 0.25), { p: [0, 0.04, 0] }).add('valve', sph(0.068, 18, 12), S.glow(0xff2b12, 5), { p: [0, 0.14, 0], s: [1, 0.85, 1] }).add('valve', tor(0.06, 0.012, 6, 18), S.copper(0xc9a24a, 0.25), { p: [0, 0.09, 0], r: [PI / 2, 0, 0] });
  // gauge nose, lens eyes, riveted frown
  b.add('body', cyl(0.095, 0.095, 0.05, 28), S.copper(0xc9a24a, 0.22), { p: [0, 0.27, 0.42], r: [PI / 2, 0, 0] }).add('body', cyl(0.082, 0.082, 0.01, 28), S.paper(0xf4f0e2), { p: [0, 0.27, 0.446], r: [PI / 2, 0, 0], paint: (p, _n, c) => { const a = Math.atan2(p.x, p.y - 0.27); if (a > 0.9 && Math.hypot(p.x, p.y - 0.27) > 0.05) c.setHex(0xc4241b); } }).add('body', box(0.008, 0.075, 0.006, 0.002), S.paint(0xc4241b), { p: [0.025, 0.29, 0.455], r: [0, 0, -0.9] });
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    lens(b, 'body', [s * 0.17, 0.4, 0.375], 0.055, [s * 0.42, 0.1, 1], 0xff3a1c, 5); b.add('body', box(0.16, 0.03, 0.05, 0.01), dk, { p: [s * 0.165, 0.475, 0.385], r: [0, s * 0.42, s * -0.4] });
    strut(b, 'leg' + k, 0.17, 0.04); strut(b, 'knee' + k, 0.13, 0.034); b.add('knee' + k, cap(0.06, 0.12), S.skin(0x161616, 0.7), { p: [0, -0.15, 0.05], r: [PI / 2, 0, 0], s: [1.15, 1, 0.85] });
    b.add('arm' + k, cyl(0.03, 0.03, 0.08, 12), dk, { r: [0, 0, PI / 2] }).add('arm' + k, box(0.16, 0.05, 0.09, 0.022), dk, { p: [s * 0.11, 0.0, 0] }).add('arm' + k, cap(0.03, 0.09), S.skin(0x161616, 0.6), { p: [s * 0.2, 0.01, 0], r: [PI / 2, 0, 0] });
  }
  b.add('body', tube([[-0.11, 0.13, 0.405], [-0.05, 0.16, 0.415], [0.05, 0.16, 0.415], [0.11, 0.13, 0.405]], 0.012, 14, 6), dk);
  b.add('body', tube([[0.25, 0.1, -0.33], [0.3, 0.3, -0.38], [0.2, 0.55, -0.4], [0.12, 0.75, -0.28], [0.03, 0.82, -0.06]], 0.018, 26, 8), S.copper(0xa8562c, 0.3));
  return b;
}
export const bomber: Species = {
  build: bombBp, death: 'apart', stiff: 24, slots: { head: ['valve', [0, 0.2, 0]], handR: ['armR', [-0.2, 0, 0]], handL: ['armL', [0.2, 0, 0]], back: ['body', [0, 0.3, -0.42]] },
  anim(v) {
    const t = v.t, mv = clamp01(v.speed / 0.5), run = clamp01(v.speed / 5), a = v.phase * 3.6;
    for (const [s, o] of [['L', 0], ['R', PI]] as const) { v.r('leg' + s, -Math.sin(a + o) * mix(0.5, 1.0, run) * mv); v.r('knee' + s, Math.max(0, Math.cos(a + o)) * 1.1 * mv); v.r('arm' + s, 0, 0, (s === 'L' ? 1 : -1) * (0.2 + Math.sin(t * 20) * 0.15 * run)); }
    v.p('body', 0, Math.abs(Math.cos(a)) * 0.07 * mv); v.r('body', 0.16 * run, v.lookYaw * 0.3, Math.sin(a) * 0.14 * mv);
    const rat = 0.012 + 0.02 * run; v.p('lid', Math.sin(t * 47) * rat * 0.4, Math.abs(Math.sin(t * 31)) * rat); v.r('valve', 0, t * 3); v.s('valve', 1 + 0.06 * Math.sin(t * 9));
    if (v.is('cast', 'castLong', 'taunt', 'crouch')) { const k = Math.min(1, v.at * 1.4); v.p('lid', Math.sin(t * 60) * 0.02 * k, 0.05 * k + Math.abs(Math.sin(t * 42)) * 0.05 * k); v.s('body', 1 + 0.1 * k + Math.sin(t * 30) * 0.03 * k); v.s('valve', 1 + 0.5 * k); v.r('body', 0, 0, Math.sin(t * 45) * 0.06 * k); v.heat(1 + k * 2.5); }
    else { v.heat(0.75 + 0.35 * Math.sin(t * 5)); const w = v.wind(), h = v.hit(); if (v.attacking) { v.r('body', -0.5 * w + 0.5 * h); v.p('body', 0, 0.1 * w, 0.3 * h); } }
  },
};

/* ── Mini robot fired (on fire) from Earwhen's cannon ── */
export function miniRobotBp(b: Blueprint) {
  const st = S.iron(0x4a4f57, 0.5);
  b.add('root', box(0.34, 0.3, 0.27, 0.05), st).add('root', box(0.27, 0.2, 0.24, 0.05), S.steel(0x8f959c), { p: [0, 0.26, 0.01] }).add('root', box(0.2, 0.05, 0.03, 0.01), S.iron(0x111112), { p: [0, 0.27, 0.125] }).add('root', box(0.16, 0.14, 0.02, 0.01), S.coal(3.5), { p: [0, 0, 0.135] });
  for (const s of [1, -1]) { b.add('root', sph(0.026, 10, 8), S.glow(0xff3b1f, 6), { p: [s * 0.05, 0.27, 0.14] }); b.add('root', cap(0.035, 0.14), st, { p: [s * 0.21, -0.02, 0.05], r: [-0.6, 0, s * 0.6] }); b.add('root', cap(0.042, 0.1), st, { p: [s * 0.085, -0.2, 0] }); }
  b.add('root', cyl(0.007, 0.007, 0.13, 6), S.steel(0xb0b0b0), { p: [0.05, 0.42, 0] }).add('root', sph(0.02, 8, 6), S.glow(0xffd23f, 5), { p: [0.05, 0.49, 0] });
}
