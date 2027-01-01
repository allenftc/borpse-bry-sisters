import * as THREE from 'three';
import { miniRobotBp } from '../chars/creatures/brigade';
import { bakeProp, box, cap, cone, cyl, lathe, PI, sph, tor, tube } from '../chars/creatures/kit';
import { skewer } from '../chars/creatures/parts';
import { flameMesh, S } from '../chars/creatures/surface';

/* Hand-held props run along +Y from the grip (origin). Projectiles fly along +Z. */

/** Kebab spear, 2.1 m, gripped a third of the way up. */
export const kebabSpear = bakeProp((b) => {
  b.add('root', cyl(0.019, 0.021, 1.15, 12), S.wood(0x5a3a20), { p: [0, -0.12, 0] }).add('root', sph(0.032, 12, 8), S.copper(0xc9a24a), { p: [0, -0.7, 0] });
  for (const y of [-0.1, 0.1, 0.44]) b.add('root', tor(0.023, 0.008, 6, 16), S.copper(0xc9a24a), { p: [0, y, 0], r: [PI / 2, 0, 0] });
  skewer(b, 'root', { len: 1.0, p: [0, 0.44, 0], from: 0.12, to: 0.82, chunk: 0.052, thick: 0.013 });
});
/** Gyros-slicer sabre for captains. */
export const kebabSabre = bakeProp((b) => {
  b.add('root', cap(0.022, 0.14), S.wood(0x38200f)).add('root', tube([[0, 0.1, 0.02], [0, 0.05, 0.085], [0, -0.05, 0.085], [0, -0.1, 0.02]], 0.011, 16, 8), S.copper(0xd8ae52)).add('root', box(0.05, 0.02, 0.12, 0.008), S.copper(0xd8ae52), { p: [0, 0.1, 0] });
  b.add('root', tube([[0, 0.1, 0], [0, 0.4, 0.015], [0, 0.7, 0.075], [0, 0.95, 0.18]], (t) => 0.045 * (1 - t ** 4 * 0.95), 26, 8), S.steel(0xd9dde1, 0.16), { s: [0.17, 1, 1] });
  for (let i = 0; i < 9; i++) b.add('root', cone(0.014, 0.035, 5), S.steel(0xe4e7ea, 0.16), { p: [0, 0.2 + i * 0.07, 0.045 + (i / 9) ** 2 * 0.09], r: [PI / 2, 0, 0] });
});
/** Serving platter shield; faces +Z. */
export const platter = bakeProp((b) => {
  b.add('root', lathe([[0, 0.02], [0.26, 0.02], [0.33, 0.05], [0.44, 0.07], [0.455, 0.06], [0.44, 0.045], [0.33, 0.02], [0, -0.005]], 48), S.copper(0xcaa24e, 0.22), { r: [PI / 2, 0, 0], p: [0, 0, 0.05] });
  b.add('root', tor(0.24, 0.008, 6, 40), S.copper(0x9a7430), { p: [0, 0, 0.075] }).add('root', sph(0.085, 22, 12), S.copper(0xe2bd66, 0.18), { p: [0, 0, 0.07], s: [1, 1, 0.5] });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; b.add('root', sph(0.016, 10, 8), S.gloss(i % 2 ? 0x9c1f18 : 0x1f6a4a, 0.1), { p: [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.11] }); }
  b.add('root', box(0.06, 0.3, 0.02, 0.008), S.skin(0x4a2c17), { p: [0, 0, 0.02] });
});
/** Recurve bow; grip at origin, limbs along Y, shoots +Z. */
export const skewerBow = bakeProp((b) => {
  b.add('root', tube([[0, 0.78, -0.02], [0, 0.66, -0.13], [0, 0.35, -0.03], [0, 0, 0.03], [0, -0.35, -0.03], [0, -0.66, -0.13], [0, -0.78, -0.02]], (t) => 0.019 * (0.55 + Math.sin(t * PI) * 0.7), 40, 8), S.wood(0x6b3a1c, 0.4));
  b.add('root', cyl(0.024, 0.024, 0.16, 12), S.skin(0x3a1d12), { p: [0, 0, 0.028] }).add('root', cyl(0.003, 0.003, 1.5, 5), S.cloth(0xe9dfc8), { p: [0, 0, -0.11] });
  for (const s of [1, -1]) b.add('root', tor(0.02, 0.006, 6, 14), S.copper(0xd8ae52), { p: [0, s * 0.3, -0.02], r: [PI / 2, 0, 0] });
});
/** Allen's fork: as tall as a person. Grip at origin. */
export const giantFork = bakeProp((b) => {
  const st = S.steel(0xd6dade, 0.16);
  b.add('root', lathe([[0, -0.8], [0.045, -0.78], [0.055, -0.6], [0.03, -0.35], [0.022, 0.1], [0.028, 0.55], [0.05, 0.72], [0, 0.78]], 20), st).add('root', box(0.3, 0.16, 0.045, 0.02), st, { p: [0, 0.78, 0.005] });
  for (let i = 0; i < 4; i++) b.add('root', tube([[-0.129 + i * 0.086, 0.82, 0.01], [-0.129 + i * 0.086, 1.0, 0.035], [-0.129 + i * 0.086, 1.22, 0.01], [-0.129 + i * 0.086, 1.36, -0.03]], (t) => 0.02 * (1 - t ** 3 * 0.85), 16, 8), st);
});
export const chopsticks = bakeProp((b) => { for (const s of [1, -1]) b.add('root', cyl(0.012, 0.022, 1.3, 10), S.gloss(0xa81d15, 0.18), { p: [s * 0.03, 0.35, 0], r: [0, 0, s * -0.05] }).add('root', cyl(0.0235, 0.0235, 0.06, 10), S.copper(0xd8ae52), { p: [s * 0.055, -0.15, 0], r: [0, 0, s * -0.05] }); });
/** Wok shield; hollow faces the holder, faces +Z. */
export const wokShield = bakeProp((b) => {
  b.add('root', lathe([[0, 0.24], [0.2, 0.215], [0.4, 0.13], [0.55, 0.0], [0.575, -0.005], [0.56, -0.03], [0.4, 0.1], [0.2, 0.185], [0, 0.21]], 44), S.iron(0x2a2b2e, 0.38), { r: [PI / 2, 0, 0], p: [0, 0, 0.02] });
  for (const s of [1, -1]) b.add('root', tor(0.07, 0.014, 8, 18, PI), S.steel(0x9da3a9), { p: [s * 0.57, 0, 0.02], r: [0, 0, -s * PI / 2] });
});
/** Döner blade on a royal grip. */
export const royalSkewer = bakeProp((b) => {
  const gold = S.copper(0xe0b54a, 0.16);
  b.add('root', lathe([[0, -0.72], [0.04, -0.7], [0.05, -0.64], [0.022, -0.58], [0.022, 0.5], [0.05, 0.55], [0.06, 0.6], [0.02, 0.64]], 20), gold);
  for (let i = 0; i < 9; i++) b.add('root', tor(0.025, 0.006, 6, 14), S.gloss(0x8a1414, 0.2), { p: [0, -0.3 + i * 0.07, 0], r: [PI / 2, 0, 0] });
  b.add('root', sph(0.035, 14, 10), S.gloss(0xb3121a, 0.05), { p: [0, -0.74, 0] });
  skewer(b, 'root', { len: 1.35, p: [0, 0.58, 0], from: 0.08, to: 0.86, chunk: 0.075, thick: 0.017 });
});
/** Whipped-cream cannon; barrel along +Z, grip at origin. */
export const creamCannon = bakeProp((b) => {
  const st = S.steel(0xd4d8dc, 0.14), blue = S.paint(0x7fc4e8, 0.3);
  b.add('root', lathe([[0, -0.3], [0.1, -0.29], [0.115, -0.2], [0.115, 0.25], [0.09, 0.36], [0.06, 0.42], [0.055, 0.62], [0.075, 0.66], [0.05, 0.67], [0.04, 0.6], [0, 0.58]], 32), st, { r: [PI / 2, 0, 0] });
  b.add('root', cyl(0.12, 0.12, 0.12, 32), blue, { r: [PI / 2, 0, 0], p: [0, 0, -0.05] }).add('root', cyl(0.12, 0.12, 0.05, 32), blue, { r: [PI / 2, 0, 0], p: [0, 0, 0.15] });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; b.add('root', cone(0.02, 0.12, 6), st, { p: [Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.71], r: [PI / 2, 0, 0] }); }
  b.add('root', sph(0.05, 16, 12), S.paint(0xfff8ea, 0.5), { p: [0, 0, 0.66] }).add('root', cap(0.028, 0.12), S.skin(0x202225), { p: [0, -0.16, -0.08], r: [0.25, 0, 0] }).add('root', cyl(0.05, 0.05, 0.02, 20), S.paper(0xf4f0e2), { p: [0.11, 0.05, -0.16], r: [0, 0, PI / 2] });
});
/** Allen's sauce jar, 1.3 m, glowing. */
export const sauceJar = bakeProp((b) => {
  b.add('root', lathe([[0, 0], [0.3, 0], [0.36, 0.05], [0.47, 0.3], [0.48, 0.6], [0.38, 0.88], [0.25, 0.98], [0.25, 1.06], [0.29, 1.09], [0.27, 1.12], [0, 1.12]], 40), S.clay(0x6a2f18, 0.35), { paint: (p, _n, c) => { if (p.y > 0.86) c.setHex(0x1f1410); } });
  b.add('root', lathe([[0.492, 0.35], [0.5, 0.46], [0.492, 0.58]], 40), { ...S.clay(0xff8a24, 0.5), g: 6 }).add('root', sph(0.25, 24, 10), S.glow(0xff6a14, 3), { p: [0, 1.09, 0], s: [1, 0.25, 1] });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; b.add('root', tube([[Math.cos(a) * 0.27, 1.07, Math.sin(a) * 0.27], [Math.cos(a) * 0.31, 0.95, Math.sin(a) * 0.31], [Math.cos(a) * 0.37, 0.86 - (i % 3) * 0.04, Math.sin(a) * 0.37]], 0.016, 8, 6), S.cloth(0xb08a4a)); }
  b.add('root', new THREE.CylinderGeometry(0.487, 0.487, 0.26, 20, 1, true, -0.5, 1), S.paper(0xb3160e), { p: [0, 0.47, 0.012] });
});
/** Snack cart: a roast, a pie, a stack of buns under a parasol. Eaten by bosses. */
export const snackCart = bakeProp((b) => {
  b.add('root', box(1.5, 0.09, 0.85, 0.02), S.wood(0x9a6a38), { p: [0, 0.82, 0] }).add('root', box(1.4, 0.45, 0.75, 0.02), S.paint(0xb3271b, 0.5), { p: [0, 0.55, 0] });
  for (const x of [-0.5, 0.5]) for (const s of [1, -1]) { b.add('root', tor(0.26, 0.035, 8, 26), S.wood(0x55351c), { p: [x, 0.3, s * 0.42] }); for (let i = 0; i < 3; i++) b.add('root', cyl(0.014, 0.014, 0.5, 6), S.wood(0x6b4526), { p: [x, 0.3, s * 0.42], r: [0, 0, (i * PI) / 3] }); }
  b.add('root', sph(0.2, 26, 18), S.meat(0x8a4422), { p: [-0.42, 1.0, 0], s: [1.3, 0.8, 1] }).add('root', cap(0.03, 0.12), S.paint(0xefe4cc), { p: [-0.14, 1.06, 0.06], r: [0, 0, -1.1] }).add('root', lathe([[0, 0], [0.16, 0], [0.21, 0.09], [0.2, 0.1], [0, 0.12]], 26), S.clay(0xc48a45, 0.6), { p: [0.1, 0.87, 0.12] });
  for (let i = 0; i < 6; i++) b.add('root', sph(0.085, 18, 12), S.paint(0xf1e2c4, 0.55), { p: [0.44 + (i % 3) * 0.13 - (i > 2 ? -0.06 : 0) - 0.05, 0.93 + (i > 2 ? 0.11 : 0), -0.05 + (i > 2 ? 0.02 : 0)], s: [1, 0.8, 1] });
  b.add('root', cyl(0.02, 0.02, 1.7, 8), S.wood(0x7a5230), { p: [0, 1.65, -0.3] }).add('root', lathe([[0, 0.3], [0.5, 0.2], [0.95, 0.0], [0.94, -0.02], [0.45, 0.17], [0, 0.27]], 16, true), S.cloth(0xffffff), { p: [0, 2.3, -0.1], paint: (p, _n, c) => { c.setHex(Math.floor((Math.atan2(p.x, p.z + 0.1) / PI) * 8 + 8) % 2 ? 0xf3e9d5 : 0xc0392b); } });
});

/* ── projectiles ── */
export const shotSkewer = bakeProp((b) => skewer(b, 'root', { len: 0.95, p: [0, 0, -0.5], r: [PI / 2, 0, 0], from: 0.3, to: 0.8, chunk: 0.034, thick: 0.009 }));
export const shotChopstick = bakeProp((b) => { b.add('root', cyl(0.012, 0.024, 1.1, 8), S.gloss(0xa81d15, 0.18), { r: [PI / 2, 0, 0] }).add('root', cyl(0.025, 0.025, 0.06, 8), S.copper(0xd8ae52), { r: [PI / 2, 0, 0], p: [0, 0, -0.38] }); });
export const shotChili = bakeProp((b) => { b.add('root', sph(0.19, 18, 14), S.gloss(0xc21a0a, 0.08, 0), { s: [1, 1, 1.25] }).add('root', sph(0.1, 12, 10), S.gloss(0xd8330f, 0.08), { p: [0.05, 0.06, -0.24] }).add('root', sph(0.06, 10, 8), S.gloss(0xd8330f, 0.08), { p: [-0.04, -0.03, -0.38] }); });
export const shotEmber = bakeProp((b) => { b.add('root', new THREE.IcosahedronGeometry(0.13, 1), S.coal(4)); });
export const shotApple = bakeProp((b) => { b.add('root', lathe([[0, -0.1], [0.06, -0.125], [0.13, -0.06], [0.145, 0.03], [0.1, 0.11], [0.03, 0.1], [0, 0.07]], 24), S.apple(0x8f2a1c)).add('root', cyl(0.006, 0.008, 0.08, 6), S.wood(0x3e2512), { p: [0, 0.12, 0] }); });
export const shotSpore = bakeProp((b) => { b.add('root', sph(0.15, 16, 12), S.skin(0xa68cc8, 0.7, 0.3)); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 1 - (i / 13) * 2, r = Math.sqrt(1 - y * y); b.add('root', sph(0.03, 8, 6), S.glow(0xd6b4ff, 1.5), { p: [Math.cos(a) * r * 0.15, y * 0.15, Math.sin(a) * r * 0.15] }); } });
export const shotPixel = bakeProp((b) => { b.add('root', box(0.2, 0.2, 0.2, 0.005), S.glitch(0xff3fd8, 2)).add('root', box(0.12, 0.12, 0.12, 0.004), S.glitch(0x3fe8ff, 2), { p: [0.05, 0.04, -0.2] }).add('root', box(0.07, 0.07, 0.07, 0.003), S.glitch(0xfff04a, 2), { p: [-0.03, -0.02, -0.34] }); });
export const shotCream = bakeProp((b) => { b.add('root', sph(0.16, 16, 12), S.paint(0xfff6e4, 0.42), { s: [1, 1, 1.5] }).add('root', sph(0.09, 12, 10), S.paint(0xfff6e4, 0.42), { p: [0.03, 0.03, -0.24] }); });
export const shotDollop = bakeProp((b) => { const c = S.paint(0xfff6e4, 0.4); b.add('root', lathe([[0, -0.5], [0.45, -0.42], [0.58, -0.15], [0.44, 0.08], [0.46, 0.14], [0.3, 0.34], [0.31, 0.4], [0.12, 0.6], [0, 0.78]], 30), c).add('root', sph(0.11, 16, 12), S.gloss(0xb81420, 0.08), { p: [0, 0.82, 0] }); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add('root', sph(0.16, 12, 10), c, { p: [Math.cos(a) * 0.45, -0.3 + (i % 2) * 0.1, Math.sin(a) * 0.45] }); } });
export const shotMeatball = bakeProp((b) => { b.add('root', sph(0.2, 18, 14), S.meat(0x6a3118)); });
export const shotFeather = bakeProp((b) => { b.add('root', cyl(0.02, 0.005, 0.5, 6), S.straw(0xd8b25a), { r: [PI / 2, 0, 0] }); for (let i = 0; i < 5; i++) b.add('root', cyl(0.008, 0.002, 0.45, 4), S.straw(0xc49a3e), { r: [PI / 2 + Math.sin(i * 2) * 0.12, 0, Math.cos(i * 2) * 0.12], p: [Math.sin(i) * 0.02, Math.cos(i) * 0.02, 0] }); });
export const shotPolygon = bakeProp((b) => { b.add('root', new THREE.OctahedronGeometry(0.24, 0), S.checker(0xff2fd0, 0.6, 2)); });
const roboBody = bakeProp((b) => miniRobotBp(b));
export function shotRobot(): THREE.Object3D { const g = new THREE.Group(); g.add(roboBody(), flameMesh([[0, -0.1, 0, 0.7, 1.0], [0.12, 0.1, 0.05, 0.45, 0.8], [-0.14, 0.05, -0.05, 0.5, 0.7]])); return g; }
