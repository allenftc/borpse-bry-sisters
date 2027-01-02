import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GfxApi, MaterialId } from '../core/types';

/**
 * Procedural weapon models. Convention: grip at the origin, business end towards +Y, front +Z.
 * Guns and bows are the exception: barrel along +Z, up +Y.
 */
export interface WeaponModel { r: THREE.Object3D; l?: THREE.Object3D; base: THREE.Vector3; tip: THREE.Vector3; muzzle: THREE.Vector3; two?: boolean; dispose(): void }

type M = { id: MaterialId; color?: number; rough?: number; metal?: number; glow?: number; gi?: number };
const STEEL: M = { id: 'metal', color: 0xc9ced4, rough: 0.28, metal: 1 };
const DARK: M = { id: 'metal', color: 0x4a4d52, rough: 0.42, metal: 1 };
const BRASS: M = { id: 'gold', color: 0xd9a94a, rough: 0.3, metal: 1 };
const WOOD: M = { id: 'wood', color: 0xa87848, rough: 0.6 };
const PALE: M = { id: 'wood', color: 0xe0bd8a, rough: 0.5 };
const WRAP: M = { id: 'leather', color: 0x6b4026, rough: 0.8 };
const CLOTH: M = { id: 'fabric', color: 0xa8322a, rough: 0.9 };

class Kit {
  private by = new Map<string, { m: M; g: THREE.BufferGeometry[] }>();
  add(m: M, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.updateMatrix();
    g.applyMatrix4(o.matrix);
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    const key = JSON.stringify(m), e = this.by.get(key);
    if (e) e.g.push(n); else this.by.set(key, { m, g: [n] });
    return this;
  }
  build(gfx: GfxApi): THREE.Group {
    const out = new THREE.Group();
    for (const { m, g } of this.by.values()) {
      const geo = mergeGeometries(g, false)!;
      const mat = gfx.mat(m.id, { repeat: 1, color: m.color, roughness: m.rough, metalness: m.metal ?? 0, emissive: m.glow, emissiveIntensity: m.gi ?? (m.glow ? 1.5 : undefined) });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      out.add(mesh);
    }
    return out;
  }
}
const cyl = (r0: number, r1: number, h: number, n = 14) => new THREE.CylinderGeometry(r1, r0, h, n);
const ball = (r: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz);
const lathe = (pts: [number, number][], n = 22) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const tube = (pts: [number, number, number][], r: number, n = 20, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, k);
/** Tube that thins towards the end. */
function horn(pts: [number, number, number][], r0: number, r1: number, n = 22, k = 12) {
  const g = tube(pts, 1, n, k), c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const pos = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    c.getPointAt(i / n, o);
    const r = r0 + (r1 - r0) * (i / n) ** 1.25;
    for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; v.fromBufferAttribute(pos, a).sub(o).multiplyScalar(r).add(o); pos.setXYZ(a, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return g;
}
/** Flat bevelled blade from an outline in XY. */
function blade(pts: [number, number][], thick: number, bevel: number) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -thick / 2);
  return g;
}
const wrapRings = (k: Kit, m: M, r: number, y0: number, y1: number, n: number) => { for (let i = 0; i < n; i++) k.add(m, new THREE.TorusGeometry(r, r * 0.22, 6, 14), 0, y0 + ((y1 - y0) * i) / (n - 1), 0, Math.PI / 2 + 0.16, 0, 0); };

const MAKE: Record<string, (g: GfxApi) => Omit<WeaponModel, 'dispose'>> = {
  tusks(g) {
    const one = (s: number) => {
      const k = new Kit();
      const ivory: M = { id: 'marble', color: 0xf2e6c8, rough: 0.32 };
      k.add(ivory, horn([[0, 0.02, 0.05], [0.02 * s, 0.17, 0.1], [0.05 * s, 0.33, 0.06], [0.05 * s, 0.46, -0.03]], 0.05, 0.006));
      k.add(WRAP, cyl(0.05, 0.055, 0.1, 16), 0, 0.03, 0.045, 0.25).add(BRASS, new THREE.TorusGeometry(0.056, 0.012, 8, 18), 0, 0.085, 0.06, Math.PI / 2 + 0.25);
      k.add(WRAP, new THREE.TorusGeometry(0.055, 0.018, 8, 18), 0, 0, 0, 0, Math.PI / 2, 0).add(CLOTH, blade([[-0.02, 0], [0.02, 0], [0.03, -0.13], [0, -0.1], [-0.02, -0.14]], 0.004, 0.002), 0, 0, 0.06);
      return k.build(g);
    };
    return { r: one(1), l: one(-1), base: new THREE.Vector3(0, 0.08, 0.06), tip: new THREE.Vector3(0.05, 0.5, -0.02), muzzle: new THREE.Vector3() };
  },
  pitchfork(g) {
    const k = new Kit();
    k.add(WOOD, lathe([[0, -0.72], [0.022, -0.71], [0.024, -0.4], [0.021, 0.1], [0.023, 0.5], [0.02, 0.62], [0, 0.63]]));
    wrapRings(k, WRAP, 0.025, -0.1, 0.1, 9);
    k.add(DARK, cyl(0.03, 0.026, 0.16), 0, 0.64, 0).add(DARK, tube([[-0.13, 0.84, 0], [-0.1, 0.74, 0.01], [0, 0.71, 0.012], [0.1, 0.74, 0.01], [0.13, 0.84, 0]], 0.013, 26));
    for (const x of [-0.13, 0, 0.13]) k.add(STEEL, horn([[x, x ? 0.82 : 0.7, 0], [x * 1.02, 0.98, 0.022], [x, 1.18, 0]], 0.013, 0.003, 16, 8));
    return { r: k.build(g), base: new THREE.Vector3(0, 0.5, 0), tip: new THREE.Vector3(0, 1.18, 0), muzzle: new THREE.Vector3(), two: true };
  },
  rollingpin(g) {
    const k = new Kit();
    k.add(PALE, lathe([[0, 0.13], [0.05, 0.13], [0.066, 0.15], [0.07, 0.2], [0.072, 0.4], [0.07, 0.6], [0.066, 0.65], [0.05, 0.67], [0, 0.67]]));
    k.add(WOOD, lathe([[0, -0.08], [0.02, -0.08], [0.03, -0.05], [0.024, 0], [0.026, 0.05], [0.018, 0.12], [0.018, 0.14]])).add(WOOD, lathe([[0.018, 0.66], [0.018, 0.69], [0.027, 0.74], [0.03, 0.8], [0.02, 0.83], [0, 0.83]]));
    k.add(STEEL, cyl(0.024, 0.024, 0.02), 0, 0.125, 0).add(STEEL, cyl(0.024, 0.024, 0.02), 0, 0.675, 0);
    return { r: k.build(g), base: new THREE.Vector3(0, 0.16, 0), tip: new THREE.Vector3(0, 0.84, 0), muzzle: new THREE.Vector3() };
  },
  troutblades(g) {
    const one = () => {
      const k = new Kit();
      const scale: M = { id: 'metal', color: 0x9fc0cc, rough: 0.22, metal: 0.95 };
      // a fish in profile: belly curve is the edge, tail is the pommel
      k.add(scale, blade([[-0.018, 0.1], [-0.05, 0.2], [-0.058, 0.34], [-0.04, 0.48], [0, 0.6], [0.035, 0.52], [0.048, 0.38], [0.036, 0.2], [0.018, 0.1]], 0.008, 0.006));
      k.add({ id: 'metal', color: 0xe07f6a, rough: 0.35, metal: 0.7 }, blade([[0.02, 0.16], [0.03, 0.34], [0.02, 0.5], [0.012, 0.5], [0.018, 0.34], [0.01, 0.16]], 0.014, 0.003));
      k.add(WRAP, cyl(0.017, 0.019, 0.15), 0, 0.01, 0).add(BRASS, ball(0.03, 1.6, 0.5, 0.9), 0, 0.095, 0);
      wrapRings(k, CLOTH, 0.02, -0.05, 0.07, 6);
      k.add(scale, blade([[-0.012, -0.06], [-0.06, -0.15], [0, -0.115], [0.06, -0.15], [0.012, -0.06]], 0.006, 0.003)).add(BRASS, ball(0.008), -0.012, 0.5, 0.012);
      return k.build(g);
    };
    return { r: one(), l: one(), base: new THREE.Vector3(0, 0.12, 0), tip: new THREE.Vector3(0, 0.62, 0), muzzle: new THREE.Vector3() };
  },
  greatfork(g) {
    const k = new Kit();
    k.add(STEEL, lathe([[0, -0.66], [0.045, -0.65], [0.05, -0.58], [0.03, -0.45], [0.026, 0], [0.024, 0.4], [0.034, 0.56], [0, 0.57]]).scale(1, 1, 0.7));
    wrapRings(k, { ...CLOTH, color: 0xd8641e }, 0.03, -0.24, 0.12, 15);
    k.add(BRASS, new THREE.TorusGeometry(0.035, 0.011, 8, 20), 0, 0.17, 0, Math.PI / 2).add(BRASS, new THREE.TorusGeometry(0.035, 0.011, 8, 20), 0, -0.29, 0, Math.PI / 2);
    k.add(STEEL, blade([[-0.03, 0.52], [-0.12, 0.66], [-0.15, 0.82], [0.15, 0.82], [0.12, 0.66], [0.03, 0.52]], 0.02, 0.01));
    for (let i = 0; i < 4; i++) { const x = -0.128 + i * 0.0853; k.add(STEEL, horn([[x, 0.8, 0], [x * 1.03, 1.02, 0.03], [x, 1.34, -0.005]], 0.021, 0.004, 18, 8)); }
    return { r: k.build(g), base: new THREE.Vector3(0, 0.55, 0), tip: new THREE.Vector3(0, 1.34, 0), muzzle: new THREE.Vector3(), two: true };
  },
  tenderizer(g) {
    const k = new Kit();
    k.add(WOOD, lathe([[0, -0.55], [0.03, -0.54], [0.032, -0.46], [0.024, -0.3], [0.026, 0.2], [0.03, 0.62], [0, 0.63]]));
    wrapRings(k, WRAP, 0.028, -0.26, 0.06, 13);
    k.add(DARK, new THREE.BoxGeometry(0.24, 0.24, 0.34), 0, 0.72, 0).add(DARK, cyl(0.05, 0.05, 0.3), 0, 0.72, 0);
    for (const s of [-1, 1]) {
      k.add(STEEL, new THREE.BoxGeometry(0.27, 0.27, 0.06), 0, 0.72, s * 0.19);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.add(STEEL, new THREE.ConeGeometry(0.034, 0.055, 4), -0.098 + i * 0.065, 0.622 + j * 0.065, s * 0.245, (s * Math.PI) / 2, Math.PI / 4, 0);
      k.add(BRASS, ball(0.014), s * 0.122, 0.79, 0.1).add(BRASS, ball(0.014), s * 0.122, 0.65, 0.1).add(BRASS, ball(0.014), s * 0.122, 0.79, -0.1).add(BRASS, ball(0.014), s * 0.122, 0.65, -0.1);
    }
    return { r: k.build(g), base: new THREE.Vector3(0, 0.5, 0), tip: new THREE.Vector3(0, 0.95, 0), muzzle: new THREE.Vector3(), two: true };
  },
  royalskewer(g) {
    const k = new Kit();
    k.add(STEEL, horn([[0, 0.08, 0], [0, 0.5, 0], [0, 1.08, 0]], 0.014, 0.002, 10, 8)).add(WRAP, cyl(0.017, 0.015, 0.16), 0, -0.01, 0);
    wrapRings(k, BRASS, 0.018, -0.07, 0.05, 7);
    k.add(BRASS, lathe([[0.016, 0.065], [0.085, 0.075], [0.09, 0.1], [0.05, 0.085], [0.016, 0.09]])).add(BRASS, tube([[0.07, 0.085, 0], [0.085, 0, 0], [0.045, -0.09, 0], [0.012, -0.1, 0]], 0.008)).add(BRASS, ball(0.026), 0, -0.11, 0);
    // dinner, permanently fused
    const meat: M = { id: 'leather', color: 0x8a4a24, rough: 0.55 };
    k.add(meat, ball(0.05, 1, 0.75, 1), 0, 0.22, 0).add({ ...meat, color: 0xc43a28 }, ball(0.045, 1, 0.5, 1), 0, 0.285, 0).add(meat, ball(0.05, 1, 0.75, 1), 0, 0.35, 0).add({ ...meat, color: 0x6f9a3c }, ball(0.046, 1, 0.42, 1), 0, 0.41, 0).add(meat, ball(0.046, 1, 0.75, 1), 0, 0.47, 0);
    k.add({ id: 'metal', color: 0xff8030, rough: 0.5, metal: 0.6, glow: 0xff5510, gi: 1.1 }, horn([[0, 0.8, 0], [0, 0.95, 0], [0, 1.085, 0]], 0.0085, 0.0025, 8, 8));
    return { r: k.build(g), base: new THREE.Vector3(0, 0.15, 0), tip: new THREE.Vector3(0, 1.08, 0), muzzle: new THREE.Vector3() };
  },
  slingshot(g) {
    const k = new Kit();
    k.add(WOOD, horn([[0, -0.1, 0], [0.004, 0, 0], [0, 0.09, 0]], 0.022, 0.02, 10, 10));
    for (const s of [-1, 1]) k.add(WOOD, horn([[0, 0.07, 0], [s * 0.05, 0.13, 0], [s * 0.085, 0.25, 0.01]], 0.019, 0.014, 14, 10)).add(WRAP, cyl(0.018, 0.018, 0.03), s * 0.083, 0.235, 0.01).add({ id: 'leather', color: 0x9a3b2c, rough: 0.7 }, tube([[s * 0.083, 0.235, -0.005], [s * 0.05, 0.215, -0.08], [s * 0.015, 0.2, -0.13]], 0.005, 10, 6));
    wrapRings(k, CLOTH, 0.022, -0.06, 0.03, 6);
    k.add(WRAP, blade([[-0.025, -0.016], [0.025, -0.016], [0.02, 0.016], [-0.02, 0.016]], 0.006, 0.003), 0, 0.2, -0.135).add(PALE, ball(0.021), 0, 0.2, -0.122);
    return { r: k.build(g), base: new THREE.Vector3(), tip: new THREE.Vector3(0, 0.25, 0), muzzle: new THREE.Vector3(0, 0.2, 0.06) };
  },
  corncannon(g) {
    const k = new Kit(), B = Math.PI / 2;
    const corn: M = { id: 'plaster', color: 0xf2c230, rough: 0.35 };
    for (let i = 0; i < 15; i++) for (let j = 0; j < 12; j++) { const a = ((j + (i % 2) * 0.5) / 12) * Math.PI * 2, r = 0.062 - Math.max(0, i - 10) * 0.003; k.add(corn, new THREE.SphereGeometry(0.0175, 7, 5).scale(1, 1, 0.85), Math.cos(a) * r, 0.03 + Math.sin(a) * r, 0.1 + i * 0.027); }
    k.add(DARK, cyl(0.055, 0.05, 0.42), 0, 0.03, 0.29, B).add(DARK, lathe([[0.03, 0], [0.05, 0], [0.056, 0.05], [0.05, 0.06], [0.034, 0.05]]), 0, 0.03, 0.5, B);
    k.add({ id: 'leather', color: 0x7f9a3e, rough: 0.7 }, horn([[0.05, 0, 0.1], [0.1, 0.0, 0.24], [0.13, 0.02, 0.36]], 0.03, 0.004)).add({ id: 'leather', color: 0x6f8a36, rough: 0.7 }, horn([[-0.05, 0.02, 0.1], [-0.1, 0.05, 0.22], [-0.12, 0.09, 0.34]], 0.03, 0.004));
    k.add(DARK, new THREE.BoxGeometry(0.09, 0.12, 0.2), 0, 0.02, 0).add(WOOD, blade([[-0.1, 0.05], [-0.32, 0.03], [-0.33, -0.09], [-0.1, -0.04]], 0.035, 0.008), 0, 0, 0, 0, -B, 0).add(WRAP, new THREE.BoxGeometry(0.035, 0.13, 0.05), 0, -0.09, 0.0, 0.25).add(BRASS, cyl(0.045, 0.045, 0.07), 0, 0.11, 0.01).add(STEEL, tube([[0.05, 0.05, 0], [0.11, 0.06, 0.0], [0.11, 0.11, 0]], 0.007));
    return { r: k.build(g), base: new THREE.Vector3(), tip: new THREE.Vector3(0, 0, 0.5), muzzle: new THREE.Vector3(0, 0.03, 0.56) };
  },
  zapper(g) {
    const k = new Kit(), B = Math.PI / 2;
    k.add({ id: 'metal', color: 0xb98a5a, rough: 0.35, metal: 0.9 }, lathe([[0, 0], [0.05, 0.01], [0.058, 0.08], [0.05, 0.16], [0.028, 0.2], [0.02, 0.3], [0, 0.3]]), 0, 0.03, -0.06, B);
    for (let i = 0; i < 6; i++) k.add({ id: 'copper', color: 0xd07a45, rough: 0.3, metal: 1 }, new THREE.TorusGeometry(0.036 - i * 0.002, 0.007, 8, 20), 0, 0.03, 0.13 + i * 0.026);
    k.add({ id: 'glass', color: 0xbcd6ff, rough: 0.1, glow: 0x6fa0ff, gi: 2 }, ball(0.03), 0, 0.03, 0.315).add(DARK, blade([[-0.03, 0], [0.02, 0], [0.005, -0.15], [-0.045, -0.15]], 0.028, 0.006), 0, 0.0, 0.0, 0, -B, 0);
    k.add({ id: 'glass', color: 0xa8c4ff, rough: 0.15, glow: 0x5f90ff, gi: 1.2 }, cyl(0.018, 0.018, 0.08), 0, 0.105, 0.03, B).add(BRASS, cyl(0.022, 0.022, 0.014), 0, 0.105, -0.015, B).add(BRASS, cyl(0.022, 0.022, 0.014), 0, 0.105, 0.075, B).add({ id: 'plaster', color: 0xc4372c, rough: 0.5 }, tube([[0.04, 0.05, -0.03], [0.08, 0.1, 0.04], [0.03, 0.1, 0.09], [0.03, 0.05, 0.14]], 0.006));
    return { r: k.build(g), base: new THREE.Vector3(), tip: new THREE.Vector3(0, 0, 0.3), muzzle: new THREE.Vector3(0, 0.03, 0.35) };
  },
  chopstickbow(g) {
    const k = new Kit(), red: M = { id: 'wood', color: 0x7a1f18, rough: 0.3 };
    for (const s of [-1, 1]) k.add(red, horn([[0, s * 0.03, 0], [0, s * 0.26, 0.05], [0, s * 0.5, -0.04], [0, s * 0.58, -0.02]], 0.017, 0.007, 20, 8)).add(BRASS, cyl(0.012, 0.012, 0.03), 0, s * 0.53, -0.032).add(BRASS, cyl(0.0185, 0.0185, 0.02), 0, s * 0.09, 0.012);
    k.add(WRAP, cyl(0.02, 0.02, 0.15), 0, 0, 0.002).add({ id: 'fabric', color: 0xf0dfb0, rough: 0.6 }, tube([[0, 0.54, -0.035], [0, 0, -0.06], [0, -0.54, -0.035]], 0.0035, 12, 6));
    return { r: k.build(g), base: new THREE.Vector3(), tip: new THREE.Vector3(0, 0.55, 0), muzzle: new THREE.Vector3(0, 0.02, 0.12) };
  },
  creamcannon(g) {
    const k = new Kit(), B = Math.PI / 2, chrome: M = { id: 'metal', color: 0xe4e8ec, rough: 0.14, metal: 1 };
    k.add(chrome, lathe([[0, 0], [0.07, 0.005], [0.085, 0.04], [0.085, 0.24], [0.06, 0.3], [0.03, 0.33], [0, 0.33]]), 0, 0.04, -0.2, B).add({ id: 'plaster', color: 0x6fb4dc, rough: 0.4 }, cyl(0.0865, 0.0865, 0.11, 24), 0, 0.04, -0.06, B);
    k.add(chrome, cyl(0.032, 0.03, 0.2), 0, 0.04, 0.2, B).add({ id: 'plaster', color: 0xf7f0e2, rough: 0.5 }, lathe([[0.045, 0], [0.05, 0.02], [0.028, 0.12], [0.018, 0.14], [0.012, 0.12]], 8), 0, 0.04, 0.28, B);
    k.add(DARK, blade([[-0.03, 0], [0.02, 0], [0.005, -0.15], [-0.04, -0.15]], 0.03, 0.006), 0, -0.02, 0, 0, -B, 0).add(BRASS, cyl(0.03, 0.03, 0.02), 0.03, 0.14, -0.08).add(STEEL, tube([[0, 0.12, 0], [0, 0.17, 0.05], [0, 0.15, 0.14], [0, 0.07, 0.2]], 0.008)).add(chrome, tube([[-0.03, 0.02, 0.22], [-0.03, -0.1, 0.24], [0.03, -0.1, 0.24], [0.03, 0.02, 0.22]], 0.01));
    return { r: k.build(g), base: new THREE.Vector3(), tip: new THREE.Vector3(0, 0, 0.4), muzzle: new THREE.Vector3(0, 0.04, 0.44) };
  },
  applelauncher(g) {
    const k = new Kit(), B = Math.PI / 2;
    k.add(WOOD, lathe([[0.066, 0], [0.085, 0.1], [0.09, 0.18], [0.085, 0.26], [0.066, 0.36], [0.05, 0.36], [0.06, 0.18], [0.05, 0]], 14), 0, 0.03, 0.12, B);
    for (const z of [0.14, 0.24, 0.36, 0.46]) k.add(DARK, new THREE.TorusGeometry(z > 0.2 && z < 0.4 ? 0.088 : 0.075, 0.008, 8, 24), 0, 0.03, z);
    k.add(DARK, new THREE.BoxGeometry(0.1, 0.12, 0.2), 0, 0.02, 0.03).add(WOOD, blade([[-0.05, 0.05], [-0.3, 0.02], [-0.31, -0.1], [-0.05, -0.05]], 0.04, 0.008), 0, 0, 0, 0, -B, 0).add(WRAP, new THREE.BoxGeometry(0.035, 0.13, 0.05), 0, -0.09, 0.02, 0.25);
    for (let i = 0; i < 3; i++) k.add({ id: 'plaster', color: i === 1 ? 0x9ab83c : 0xb8261e, rough: 0.25 }, ball(0.042, 1, 0.9, 1), 0, 0.125, -0.05 + i * 0.075);
    k.add(BRASS, tube([[0.045, 0.09, -0.1], [0.045, 0.15, -0.05], [0.045, 0.15, 0.1], [0.045, 0.09, 0.15]], 0.006)).add(BRASS, tube([[-0.045, 0.09, -0.1], [-0.045, 0.15, -0.05], [-0.045, 0.15, 0.1], [-0.045, 0.09, 0.15]], 0.006));
    return { r: k.build(g), base: new THREE.Vector3(), tip: new THREE.Vector3(0, 0, 0.48), muzzle: new THREE.Vector3(0, 0.03, 0.52) };
  },
};
/** Food-grade, platinum-cured, slightly see-through at the edges. */
export const silicone = (gfx: GfxApi) => gfx.mat('plaster', { repeat: 1, color: 0x5fd0bd, roughness: 0.34, metalness: 0, emissive: 0x1c6a5c, emissiveIntensity: 0.35 });
export function makeWeapon(gfx: GfxApi, id: string): WeaponModel {
  const m = (MAKE[id.replace('~', '')] ?? MAKE.tusks)(gfx);
  // the same shape, poured: one soft colour all over and nothing sharp about it
  if (id.endsWith('~')) { const s = silicone(gfx); for (const o of [m.r, m.l]) o?.traverse((x) => { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).material = s; }); }
  return { ...m, dispose() { for (const o of [m.r, m.l]) o?.traverse((x) => (x as THREE.Mesh).geometry?.dispose()); } };
}

/** What comes out of each weapon: pointed along +Z. */
export function makeShot(gfx: GfxApi, kind: string): THREE.Object3D {
  const k = new Kit(), B = Math.PI / 2;
  let spin = false;
  switch (kind) {
    case 'chopstickbow': k.add({ id: 'wood', color: 0x7a1f18, rough: 0.3 }, cyl(0.011, 0.004, 0.62, 8), 0, 0, 0, B).add(BRASS, cyl(0.013, 0.013, 0.04, 8), 0, 0, -0.24, B); break;
    case 'creamcannon': k.add({ id: 'plaster', color: 0xfff6e6, rough: 0.4 }, ball(0.14, 1, 1, 1.2)).add({ id: 'plaster', color: 0xfff6e6, rough: 0.4 }, ball(0.09), 0.05, 0.04, -0.1).add({ id: 'plaster', color: 0xfff6e6, rough: 0.4 }, ball(0.07), -0.05, -0.03, -0.14); break;
    case 'applelauncher': case 'apple': spin = true; k.add({ id: 'plaster', color: 0xb8261e, rough: 0.22 }, lathe([[0, -0.085], [0.05, -0.1], [0.1, -0.05], [0.115, 0.03], [0.08, 0.09], [0.03, 0.085], [0, 0.06]])).add(WRAP, cyl(0.007, 0.01, 0.06, 6), 0, 0.1, 0, 0, 0, 0.2); break;
    case 'skewer': k.add(STEEL, horn([[0, 0, -0.45], [0, 0, 0], [0, 0, 0.5]], 0.014, 0.003, 8, 8)).add({ id: 'leather', color: 0x8a4a24, rough: 0.55 }, ball(0.055, 1, 1, 0.8), 0, 0, -0.05).add({ id: 'leather', color: 0xc43a28, rough: 0.5 }, ball(0.05, 1, 1, 0.5), 0, 0, 0.04).add({ id: 'leather', color: 0x8a4a24, rough: 0.55 }, ball(0.055, 1, 1, 0.8), 0, 0, 0.13).add(BRASS, new THREE.TorusGeometry(0.03, 0.008, 6, 14), 0, 0, -0.46, 0, B); break;
    case 'trout': { const f: M = { id: 'metal', color: 0x9fc4d4, rough: 0.25, metal: 0.6, glow: 0x3a88b0, gi: 0.8 }; k.add(f, ball(0.1, 0.6, 0.9, 2.4)).add(f, blade([[0, 0], [0.13, 0.1], [0.09, 0], [0.13, -0.1]], 0.012, 0.004), 0, 0, -0.2, 0, B, 0).add({ ...f, color: 0xe08a78 }, ball(0.06, 0.95, 0.35, 2.6), 0, 0, 0); break; }
    case 'potato': spin = true; k.add({ id: 'leather', color: 0xa67c48, rough: 0.85 }, ball(0.13, 1, 0.8, 1.3)); break;
    default: spin = true; k.add({ id: 'wood', color: 0x9a6c40, rough: 0.55 }, new THREE.IcosahedronGeometry(0.055, 1));
  }
  const g = k.build(gfx);
  const root = new THREE.Group();
  root.add(g);
  root.userData.spin = spin;
  return root;
}
