import * as THREE from 'three';
import { box, cap, cone, cyl, sph, tor, type Blueprint, type V3 } from './kit';
import { S } from './surface';

const UP = new THREE.Vector3(0, 1, 0);
/** Euler that turns +Y toward a direction. */
export function aim(d: V3): V3 {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...d).normalize()));
  return [e.x, e.y, e.z];
}
/** Glossy eyeball: pupil and iris rings are aligned with `dir`, so edges stay crisp. */
export function eye(b: Blueprint, j: string, p: V3, r: number, dir: V3, o: { iris?: number; white?: number; pupil?: number; pr?: number; ir?: number; glow?: number } = {}) {
  const d = new THREE.Vector3(...dir).normalize(), c = new THREE.Vector3(...p), v = new THREE.Vector3();
  const pr = Math.cos(o.pr ?? 0.42), ir = Math.cos(o.ir ?? 0.8);
  const iris = new THREE.Color(o.iris ?? 0xc79a2b), white = new THREE.Color(o.white ?? 0xeee6d4), pup = new THREE.Color(o.pupil ?? 0x050505);
  b.add(j, new THREE.SphereGeometry(r, 24, 30), S.gloss(0xffffff, 0.07, o.glow ?? 0), { p, r: aim(dir), paint: (q, _n, k) => { const a = v.copy(q).sub(c).normalize().dot(d); k.copy(a > pr ? pup : a > ir ? iris : white); if (a <= pr && a > pr - 0.05) k.multiplyScalar(0.5); if (a <= ir && a > ir - 0.06) k.lerp(iris, 0.5).multiplyScalar(0.6); } });
}
/** Glowing lens in a dark bezel. */
export function lens(b: Blueprint, j: string, p: V3, r: number, dir: V3, color: number, g = 4) {
  b.add(j, tor(r, r * 0.28, 8, 20), S.iron(0x26262a), { p, r: lookZ(dir) });
  b.add(j, sph(r * 0.95, 16, 10), S.glow(color, g), { p, r: lookZ(dir), s: [1, 1, 0.45] });
}
/** Euler that turns +Z toward a direction. */
export function lookZ(d: V3): V3 { return [-Math.atan2(d[1], Math.hypot(d[0], d[2])), Math.atan2(d[0], d[2]), 0]; }
/** Ring of bolts facing a direction. */
export function bolts(b: Blueprint, j: string, c: V3, radius: number, n: number, o: { axis?: 'y' | 'z'; r?: number; color?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * radius, y = Math.sin(a) * radius, r = o.r ?? 0.02;
    if (o.axis === 'z') b.add(j, cyl(r, r * 1.15, r, 6), S.steel(o.color ?? 0xa9adb2), { p: [c[0] + x, c[1] + y, c[2]], r: [Math.PI / 2, 0, 0] });
    else b.add(j, sph(r, 8, 6), S.steel(o.color ?? 0xa9adb2), { p: [c[0] + x, c[1], c[2] + y] });
  }
}
/** A robot limb segment: piston over a strut, hanging down -Y from the joint. */
export function strut(b: Blueprint, j: string, len: number, r: number, color = 0x3a3d42) {
  b.add(j, sph(r * 1.5, 14, 10), S.steel(0x8b9096));
  b.add(j, cyl(r, r * 0.85, len, 12), S.paint(color), { p: [0, -len / 2, 0] });
  b.add(j, cyl(r * 0.55, r * 0.55, len * 0.7, 10), S.steel(0xc4c8cc), { p: [0, -len * 0.45, -r * 1.25] });
  b.add(j, cyl(r * 0.8, r * 0.8, len * 0.28, 10), S.iron(0x2a2a2d), { p: [0, -len * 0.25, -r * 1.25] });
}
/** One skewer: steel spit along +Y from 0 to len, loaded with char-grilled chunks. */
export function skewer(b: Blueprint, j: string, o: { len: number; p?: V3; r?: V3; from?: number; to?: number; thick?: number; chunk?: number; ring?: boolean }) {
  const len = o.len, t = o.thick ?? 0.011, [x, y, z] = o.p ?? [0, 0, 0], r = o.r ?? [0, 0, 0], ck = o.chunk ?? 0.05;
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)), at = (d: number): V3 => { const v = new THREE.Vector3(0, d, 0).applyMatrix4(m); return [x + v.x, y + v.y, z + v.z]; };
  b.add(j, cyl(t, t, len, 8), S.steel(0xd5d8dc, 0.22), { p: at(len / 2), r });
  b.add(j, cone(t * 1.9, len * 0.09 + 0.04, 8), S.steel(0xe8eaee, 0.16), { p: at(len + len * 0.03), r });
  if (o.ring) b.add(j, tor(t * 3.4, t, 8, 18), S.steel(0xd5d8dc, 0.22), { p: at(-t * 3), r });
  const a = (o.from ?? 0.35) * len, e = (o.to ?? 0.9) * len;
  const COL = [0x8a4522, 0x4f8a2a, 0x93502a, 0xc8321e, 0x7e3d1e, 0xe3ce9f, 0x96552c, 0xd8901f];
  let d = a, i = 0;
  while (d < e) {
    const meat = i % 2 === 0, h = ck * (meat ? 1.5 : 0.7);
    if (meat) b.add(j, box(ck * 2, h, ck * 2, ck * 0.45), S.meat(COL[i % 8]), { p: at(d + h / 2), r: [r[0], r[1] + 0 * i, r[2]] });
    else if (i % 4 === 1) b.add(j, box(ck * 2.1, h * 0.7, ck * 2, ck * 0.25), S.gloss(COL[i % 8], 0.28), { p: at(d + h / 2), r });
    else b.add(j, sph(ck * 1.05, 14, 10), S.gloss(COL[i % 8], 0.2), { p: at(d + h / 2), r, s: [1, 0.75, 1] });
    d += h * 1.04; i++;
  }
}
export { box, cap, cone, cyl, sph, tor };
