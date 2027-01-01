/** Small quest props and markers, built from shared geometry and the PBR material library. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ActorView, MaterialId } from '../core/types';
import { G } from './core';

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Library material, or a plain one when the library has nothing. */
export function mat(id: MaterialId, color = 0xffffff, o: { emissive?: number; ei?: number; metal?: number; rough?: number; repeat?: number } = {}): THREE.MeshStandardMaterial {
  const k = `${id}|${color}|${JSON.stringify(o)}`;
  let m = matCache.get(k);
  if (!m) {
    m = G.ctx.gfx.mat(id, { color, repeat: o.repeat ?? 1, emissive: o.emissive, emissiveIntensity: o.ei, metalness: o.metal, roughness: o.rough })
      ?? new THREE.MeshStandardMaterial({ color, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1, metalness: o.metal ?? 0, roughness: o.rough ?? 0.8 });
    matCache.set(k, m);
  }
  return m;
}
const flat = new Map<string, THREE.MeshStandardMaterial>();
/** Untextured material for tiny things. */
export function col(color: number, rough = 0.6, metal = 0, emissive = 0, ei = 1): THREE.MeshStandardMaterial {
  const k = [color, rough, metal, emissive, ei].join();
  let m = flat.get(k);
  if (!m) flat.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei })));
  return m;
}
type Part = [THREE.BufferGeometry, THREE.Material, number, number, number, number?, number?, number?];
/** Merge parts that share a material into one mesh each. */
export function build(parts: Part[]): THREE.Group {
  const g = new THREE.Group();
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  for (const [geo, m, x, y, z, rx = 0, ry = 0, rz = 0] of parts) {
    const q = geo.index ? geo.toNonIndexed() : geo;
    q.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S));
    const l = by.get(m);
    if (l) l.push(q); else by.set(m, [q]);
  }
  for (const [m, l] of by) {
    const mesh = new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], m);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (a: number, b: number, h: number, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
const sph = (r: number, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const tor = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 24, arc);
const lathe = (pts: [number, number][], n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

/** Lumpy earthy truffle. */
function truffleGeo(r: number) {
  const g = new THREE.IcosahedronGeometry(r, 3);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 21 / (r * 4) + 1) * Math.sin(v.y * 23 / (r * 4)) * Math.sin(v.z * 19 / (r * 4) + 2);
    v.multiplyScalar(1 + n * 0.16 + Math.sin(v.x * 60 / (r * 4)) * 0.02);
    p.setXYZ(i, v.x, v.y * 0.85, v.z);
  }
  g.computeVertexNormals();
  return g;
}
let paperTex: THREE.Texture | null = null;
function paper(): THREE.Material {
  if (!paperTex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 176;
    const x = c.getContext('2d')!;
    x.fillStyle = '#e9dcb9'; x.fillRect(0, 0, 128, 176);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${120 + Math.random() * 60},${90 + Math.random() * 40},50,${Math.random() * 0.1})`; x.fillRect(Math.random() * 128, Math.random() * 176, 1 + Math.random() * 12, 1 + Math.random() * 3); }
    x.strokeStyle = '#4b3a2a'; x.lineWidth = 1.4;
    for (let y = 26; y < 160; y += 9) { x.beginPath(); x.moveTo(12, y); for (let q = 12; q < 60 + Math.random() * 54; q += 3) x.lineTo(q, y + Math.sin(q * 1.7 + y) * 1.5); x.stroke(); }
    x.fillStyle = '#7a2a1c'; x.fillRect(12, 10, 62, 6);
    paperTex = new THREE.CanvasTexture(c);
    paperTex.colorSpace = THREE.SRGBColorSpace;
  }
  return (paperMat ??= new THREE.MeshStandardMaterial({ map: paperTex, color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }));
}
let paperMat: THREE.MeshStandardMaterial | null = null;

export type PropId =
  | 'crate' | 'page' | 'truffle' | 'goldtruffle' | 'jar' | 'bottle' | 'poster' | 'valve' | 'cage' | 'cartridge' | 'router' | 'lever' | 'pie' | 'glasses' | 'shell' | 'chest' | 'bell'
  | 'flower' | 'pumpkin' | 'rod' | 'stove' | 'barrel' | 'plate' | 'bug' | 'mushroom' | 'lantern' | 'ledger' | 'fountain' | 'gearbox' | 'trap' | 'stump' | 'sack' | 'tofu' | 'sign' | 'noodles' | 'fire' | 'hole' | 'none';

const bottle = (glass: number, label: number): Part[] => [
  [lathe([[0, 0], [0.12, 0], [0.13, 0.04], [0.13, 0.3], [0.05, 0.42], [0.045, 0.55], [0, 0.55]]), col(glass, 0.12, 0.05), 0, 0, 0],
  [cyl(0.055, 0.055, 0.06), col(0x2a1a12, 0.5), 0, 0.57, 0], [cyl(0.134, 0.134, 0.16), col(label, 0.9), 0, 0.17, 0],
];
const MAKE: Record<PropId, () => THREE.Group> = {
  none: () => new THREE.Group(),
  crate: () => {
    const w = mat('planks', 0xd8b48a), i = mat('metal', 0x6f6a64);
    const p: Part[] = [[box(0.9, 0.7, 0.7), w, 0, 0.37, 0]];
    for (const x of [-0.42, 0.42]) for (const z of [-0.36, 0.36]) p.push([box(0.1, 0.78, 0.05), w, x, 0.39, z]);
    for (const y of [0.1, 0.66]) for (const z of [-0.37, 0.37]) p.push([box(0.96, 0.09, 0.04), w, 0, y, z]);
    p.push([box(0.16, 0.12, 0.03), i, 0, 0.45, 0.4]);
    return build(p);
  },
  page: () => build([[new THREE.PlaneGeometry(0.36, 0.5), paper(), 0, 0.55, 0, -0.3], [new THREE.PlaneGeometry(0.36, 0.5), paper(), 0.03, 0.54, -0.02, -0.34, 0.12, 0.09]]),
  truffle: () => build([[truffleGeo(0.2), mat('bark', 0x6b4a36), 0, 0.18, 0], [truffleGeo(0.13), mat('bark', 0x6b4a36), 0.24, 0.1, 0.08]]),
  goldtruffle: () => build([[truffleGeo(0.22), mat('gold', 0xffd25a, { emissive: 0xffa010, ei: 0.35, metal: 1, rough: 0.28 }), 0, 0.45, 0]]),
  jar: () => build([[cyl(0.17, 0.17, 0.36), col(0xc4481c, 0.15, 0, 0x3a0800, 0.6), 0, 0.2, 0], [cyl(0.19, 0.19, 0.07), mat('gold'), 0, 0.41, 0]]),
  bottle: () => build(bottle(0xbfe8d8, 0xf2e6c0)),
  poster: () => build([[box(0.08, 2.1, 0.08), mat('wood', 0x8a6a4a), 0, 1.05, 0], [box(0.95, 1.2, 0.04), mat('planks', 0xb08a5a), 0, 1.5, 0.05], [new THREE.PlaneGeometry(0.8, 1.05), paper(), 0, 1.5, 0.08], [sph(0.19), col(0xf0a7a0), 0, 1.58, 0.06], [sph(0.07), col(0xe07c78), 0, 1.55, 0.24]]),
  valve: () => build([[cyl(0.16, 0.2, 0.9), mat('metal', 0x8b9298), 0, 0.45, 0], [cyl(0.05, 0.05, 0.4), mat('metal'), 0, 1.0, 0.12, 1.57], [tor(0.32, 0.045), mat('metal', 0xc0392b), 0, 1.0, 0.3], [box(0.6, 0.05, 0.05), mat('metal', 0xc0392b), 0, 1.0, 0.3], [box(0.05, 0.6, 0.05), mat('metal', 0xc0392b), 0, 1.0, 0.3]]),
  cage: () => {
    const m = mat('metal', 0x77706a), p: Part[] = [[cyl(1.0, 1.05, 0.12, 20), m, 0, 0.06, 0], [cyl(0.2, 1.0, 0.3, 20), m, 0, 2.2, 0]];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; p.push([cyl(0.028, 0.028, 2, 6), m, Math.sin(a) * 0.95, 1.06, Math.cos(a) * 0.95]); }
    p.push([tor(0.96, 0.03), m, 0, 1.1, 0, 1.57], [box(0.24, 0.3, 0.1), mat('gold'), 0, 1.05, 1.02]);
    return build(p);
  },
  cartridge: () => build([[box(0.5, 0.42, 0.09), col(0x8d9096, 0.6), 0, 0.5, 0], [box(0.36, 0.24, 0.02), col(0xd6332c, 0.5, 0, 0x55100c, 0.8), 0, 0.53, 0.05], [box(0.38, 0.06, 0.05), mat('gold'), 0, 0.27, 0]]),
  router: () => build([[box(0.9, 1.3, 0.6), col(0x23262c, 0.5, 0.3), 0, 0.65, 0], [cyl(0.02, 0.02, 1.0, 6), col(0x111111), -0.3, 1.8, 0], [cyl(0.02, 0.02, 1.0, 6), col(0x111111), 0.3, 1.8, 0], ...[0, 1, 2, 3].map((i): Part => [box(0.08, 0.05, 0.02), col(0xff3018, 0.4, 0, 0xff2010, 3), -0.24 + i * 0.16, 1.05, 0.31]), [box(0.66, 0.4, 0.02), col(0x3b4048, 0.6, 0.4), 0, 0.5, 0.305]]),
  lever: () => build([[box(0.5, 0.25, 0.5), mat('concrete'), 0, 0.12, 0], [cyl(0.035, 0.035, 0.9, 8), mat('metal'), 0.12, 0.6, 0, 0, 0, -0.3], [sph(0.09), col(0xc0392b, 0.35), 0.26, 1.04, 0]]),
  pie: () => build([[lathe([[0, 0], [0.26, 0], [0.34, 0.1], [0.36, 0.11], [0.33, 0.13], [0, 0.15]]), col(0xcf9142, 0.85), 0, 0, 0], ...[-0.16, 0, 0.16].map((x): Part => [box(0.05, 0.025, 0.56), col(0xe0aa5c, 0.8), x, 0.155, 0]), ...[-0.16, 0, 0.16].map((x): Part => [box(0.56, 0.025, 0.05), col(0xe0aa5c, 0.8), 0, 0.16, x])]),
  glasses: () => build([[tor(0.13, 0.018), col(0x171717, 0.3), -0.16, 0.45, 0], [tor(0.13, 0.018), col(0x171717, 0.3), 0.16, 0.45, 0], [box(0.07, 0.018, 0.018), col(0x171717, 0.3), 0, 0.47, 0], [new THREE.CircleGeometry(0.125, 20), col(0xcfe6f2, 0.05, 0.3), -0.16, 0.45, 0], [new THREE.CircleGeometry(0.125, 20), col(0xcfe6f2, 0.05, 0.3), 0.16, 0.45, 0]]),
  shell: () => build([[new THREE.ConeGeometry(0.2, 0.42, 14, 6), col(0xf2cdb2, 0.35), 0, 0.2, 0, 1.2], ...[0.05, 0.13, 0.2].map((y, i): Part => [tor(0.16 - i * 0.045, 0.03), col(0xd99c7c, 0.4), 0, 0.17 + y * 0.35, y, 0.35])]),
  chest: () => {
    const w = mat('planks', 0x9a6a3c), i = mat('metal', 0x8b7a55, { metal: 0.9, rough: 0.4 });
    const p: Part[] = [[box(1.1, 0.5, 0.7), w, 0, 0.28, 0], [cyl(0.35, 0.35, 1.1, 18), w, 0, 0.53, 0, 0, 0, Math.PI / 2]];
    for (const x of [-0.5, 0, 0.5]) p.push([box(0.08, 0.54, 0.74), i, x, 0.28, 0], [cyl(0.365, 0.365, 0.08, 18), i, x, 0.53, 0, 0, 0, Math.PI / 2]);
    p.push([box(0.2, 0.22, 0.06), mat('gold'), 0, 0.5, 0.37]);
    return build(p);
  },
  bell: () => build([[lathe([[0, 0.42], [0.1, 0.4], [0.16, 0.2], [0.26, 0.02], [0.28, 0], [0.24, 0]]), mat('gold'), 0, 0.3, 0], [sph(0.06), mat('metal'), 0, 0.3, 0]]),
  flower: () => build([[cyl(0.015, 0.02, 0.5, 6), col(0x4c7a33), 0, 0.25, 0], ...[0, 1, 2, 3, 4, 5].map((i): Part => [sph(0.07, 8), col(0xf4f0e4), Math.sin(i * 1.047) * 0.1, 0.52, Math.cos(i * 1.047) * 0.1]), [sph(0.06, 10), col(0xe8b628), 0, 0.53, 0]]),
  pumpkin: () => {
    const p: Part[] = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, g = sph(0.62, 14); g.scale(0.72, 1, 0.72); p.push([g, col(i % 2 ? 0xd9741a : 0xe2821f, 0.55), Math.sin(a) * 0.42, 0.6, Math.cos(a) * 0.42]); }
    p.push([cyl(0.06, 0.1, 0.35, 8), col(0x5b6b2c, 0.9), 0, 1.28, 0, 0.15]);
    return build(p);
  },
  rod: () => build([[cyl(0.05, 0.07, 3.2, 8), mat('metal', 0xa8b0b6), 0, 1.6, 0], [sph(0.17), mat('copper', 0xffffff, { metal: 1, rough: 0.3 }), 0, 3.25, 0], ...[2.1, 2.4, 2.7].map((y): Part => [tor(0.2, 0.03), mat('copper', 0xffffff, { metal: 1, rough: 0.3 }), 0, y, 0, 1.57]), [box(0.7, 0.14, 0.7), mat('concrete'), 0, 0.07, 0]]),
  stove: () => build([[box(1.4, 0.9, 0.9), mat('metal', 0x50555a), 0, 0.5, 0], [box(1.0, 0.5, 0.04), col(0x150d08, 0.4, 0.2, 0xff5010, 1.4), 0, 0.45, 0.46], ...[-0.35, 0.35].map((x): Part => [cyl(0.24, 0.24, 0.05), col(0x2a1410, 0.5, 0.3, 0xff3a08, 2), x, 0.97, 0]), [cyl(0.13, 0.13, 1.1), mat('metal', 0x3c3f42), -0.5, 1.5, -0.3]]),
  barrel: () => build([[lathe([[0, 0], [0.34, 0], [0.44, 0.3], [0.46, 0.5], [0.44, 0.7], [0.34, 1], [0, 1]]), mat('planks', 0xa87848), 0, 0, 0], ...[0.14, 0.5, 0.86].map((y): Part => [tor(y === 0.5 ? 0.46 : 0.4, 0.022), mat('metal', 0x5d5348), 0, y, 0, 1.57])]),
  plate: () => build([[box(0.9, 0.3, 0.06), mat('wood', 0xa87c50), 0, 0.5, 0], [box(0.7, 0.1, 0.02), col(0x3a2414), 0, 0.5, 0.04], [cyl(0.03, 0.03, 0.5, 6), mat('wood'), 0, 0.2, -0.04]]),
  bug: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 9; i++) { const s = 0.12 + (i % 3) * 0.1; const m = new THREE.Mesh(box(s, s, s), col([0xff00c8, 0x101010, 0x00ffd0][i % 3], 0.3, 0, [0xff00c8, 0, 0x00ffd0][i % 3], 1.6)); m.position.set(Math.sin(i * 2.4) * 0.35, 1 + Math.cos(i * 1.7) * 0.4, Math.cos(i * 2.4) * 0.35); m.rotation.set(i, i * 2, 0); g.add(m); }
    return g;
  },
  mushroom: () => build([[cyl(0.05, 0.08, 0.26, 10), col(0xf1e2c4), 0, 0.13, 0], [new THREE.SphereGeometry(0.19, 16, 8, 0, 6.3, 0, 1.6), col(0xa8331f, 0.45), 0, 0.22, 0], [cyl(0.03, 0.05, 0.16, 8), col(0xf1e2c4), 0.2, 0.08, 0.08], [new THREE.SphereGeometry(0.11, 12, 6, 0, 6.3, 0, 1.6), col(0xa8331f, 0.45), 0.2, 0.14, 0.08], ...[0, 1, 2, 3].map((i): Part => [sph(0.03, 6), col(0xf4ead2), Math.sin(i * 1.6) * 0.12, 0.35, Math.cos(i * 1.6) * 0.12])]),
  lantern: () => build([[cyl(0.14, 0.16, 0.06), mat('metal', 0x4a4038), 0, 0.03, 0], [cyl(0.11, 0.11, 0.26), col(0xffd28a, 0.2, 0, 0xffa030, 2.4), 0, 0.19, 0], [cyl(0.05, 0.16, 0.12), mat('metal', 0x4a4038), 0, 0.38, 0], [tor(0.1, 0.012), mat('metal'), 0, 0.5, 0]]),
  ledger: () => build([[box(0.5, 0.1, 0.66), mat('leather', 0x8a3a22), 0, 0.85, 0], [box(0.46, 0.08, 0.62), col(0xeadfc0, 0.95), 0.02, 0.85, 0], [box(0.7, 0.8, 0.5), mat('wood', 0x6e4a2c), 0, 0.4, 0]]),
  fountain: () => build([[box(0.3, 0.6, 0.3), mat('stone'), 0, 0.3, 0], [lathe([[0, 0], [0.5, 0], [0.56, 0.16], [0.5, 0.16], [0.42, 0.06], [0, 0.06]]), mat('stone'), 0, 0.6, 0]]),
  gearbox: () => build([[box(1.1, 0.9, 0.7), mat('metal', 0xc98a2a), 0, 0.5, 0], [cyl(0.3, 0.3, 0.1, 12), mat('metal', 0x555555), 0.15, 0.55, 0.4, 1.57], [cyl(0.17, 0.17, 0.1, 9), mat('metal', 0x777777), -0.27, 0.62, 0.4, 1.57]]),
  trap: () => build([[cyl(0.5, 0.55, 0.08), mat('wood', 0x7a5636), 0, 0.04, 0], [cyl(0.36, 0.36, 0.2), col(0xa62f22, 0.5), 0, 0.15, 0], [cyl(0.3, 0.3, 0.02), col(0xe8b06a, 0.4, 0, 0x6a3a08, 0.6), 0, 0.26, 0]]),
  stump: () => build([[cyl(0.34, 0.42, 0.5, 14), mat('bark', 0xb0906a), 0, 0.25, 0], [cyl(0.32, 0.32, 0.02, 14), col(0xd8b88a, 0.9), 0, 0.51, 0]]),
  sack: () => build([[lathe([[0, 0], [0.34, 0.02], [0.4, 0.22], [0.32, 0.5], [0.12, 0.62], [0.17, 0.74], [0, 0.72]]), mat('fabric', 0xcfb083), 0, 0, 0], [tor(0.12, 0.022), col(0x6a4a2a), 0, 0.62, 0, 1.57]]),
  tofu: () => build([[box(0.5, 0.3, 0.4), col(0xfbf6e6, 0.35, 0, 0xfff4d0, 0.25), 0, 0.65, 0], [cyl(0.42, 0.36, 0.05), col(0x23405a, 0.3), 0, 0.47, 0], [cyl(0.3, 0.4, 0.45), mat('stone'), 0, 0.22, 0]]),
  sign: () => build([[box(0.1, 1.5, 0.1), mat('wood', 0x8a6a4a), 0, 0.75, 0], [box(1.2, 0.5, 0.07), mat('planks', 0xc09a68), 0, 1.35, 0.06]]),
  noodles: () => build([[lathe([[0, 0], [0.14, 0], [0.27, 0.2], [0.25, 0.2], [0.13, 0.03], [0, 0.03]]), col(0xc0392b, 0.3), 0, 0.4, 0], [cyl(0.23, 0.2, 0.05), col(0xe6b45c, 0.5), 0, 0.57, 0], [cyl(0.01, 0.014, 0.5, 6), col(0x2a1a12), 0.05, 0.75, 0, 0.3, 0, 0.3], [cyl(0.01, 0.014, 0.5, 6), col(0x2a1a12), 0.1, 0.75, 0, 0.36, 0, 0.24]]),
  fire: () => build([[lathe([[0, 0], [0.75, 0], [0.85, 0.5], [0.7, 0.9], [0, 1]]), mat('hay', 0x8a6038), 0, 0, 0], ...[0, 1, 2, 3, 4].map((i): Part => [new THREE.ConeGeometry(0.2, 0.8 + (i % 3) * 0.25, 8), col(i % 2 ? 0xffb040 : 0xff6010, 1, 0, i % 2 ? 0xffa020 : 0xff4a08, 2.6), Math.sin(i * 1.3) * 0.4, 1.15, Math.cos(i * 1.3) * 0.4])]),
  hole: () => build([[new THREE.SphereGeometry(0.6, 16, 8, 0, 6.3, 0, 1.2), mat('dirt', 0x8a6a4a), 0, -0.25, 0]]),
};
const proto = new Map<PropId, THREE.Group>();
export const resetProps = () => { proto.clear(); matCache.clear(); flat.clear(); glintTex = null; glintMat.clear(); };
/** A copy of a prop (geometry and materials are shared). */
export function prop(id: PropId): THREE.Group {
  let p = proto.get(id);
  if (!p) proto.set(id, (p = MAKE[id]()));
  return p.clone();
}

let glintTex: THREE.Texture | null = null;
const glintMat = new Map<number, THREE.SpriteMaterial>();
/** Soft twinkle hovering over something usable. */
export function glint(color = 0xffd98a, size = 0.9): THREE.Sprite {
  if (!glintTex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d')!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.globalCompositeOperation = 'lighter';
    for (const [w, h] of [[60, 2], [2, 60]]) { x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(32 - w / 2, 32 - h / 2, w, h); }
    glintTex = new THREE.CanvasTexture(c);
  }
  let m = glintMat.get(color);
  if (!m) glintMat.set(color, (m = new THREE.SpriteMaterial({ map: glintTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })));
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}
/** Flat ring on the ground (race gates, standing spots). */
export function groundRing(r: number, color: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}
/** Upright hoop to run through. */
export function gate(color: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.1, 10, 40), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 }));
}
export function disposeOwn(m: THREE.Mesh) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }

/** evilwitchwhoisachicken: there is no chicken rig, so she is built by hand, hat and all. */
export function chickenView(): ActorView {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  root.add(body); body.add(head);
  const w = col(0xf4efe4, 0.9), red = col(0xc4302a, 0.6), or = col(0xe09a2a, 0.5), blk = col(0x1a1422, 0.8), pur = col(0x5a2f86, 0.75);
  const egg = sph(0.3, 20); egg.scale(0.85, 0.9, 1.15);
  const wing = sph(0.2, 14); wing.scale(0.3, 0.75, 1.15);
  const wing2 = wing.clone();
  body.add(build([[egg, w, 0, 0.5, 0], [wing, w, 0.25, 0.52, -0.02], [wing2, w, -0.25, 0.52, -0.02], ...[0, 1, 2, 3].map((i): Part => { const t = sph(0.13, 8); t.scale(0.25, 1.1, 0.5); return [t, i % 2 ? w : col(0xddd4c2, 0.9), (i - 1.5) * 0.07, 0.74, -0.34, -0.7]; }), [cyl(0.2, 0.27, 0.16, 16), pur, 0, 0.72, 0.1, 0.3]]));
  root.add(build([-0.1, 0.1].flatMap((x): Part[] => [[cyl(0.018, 0.018, 0.28, 6), or, x, 0.14, 0], ...[-0.5, 0, 0.5].map((a): Part => [cyl(0.008, 0.016, 0.13, 5), or, x + Math.sin(a) * 0.06, 0.015, Math.cos(a) * 0.06, 1.5, a])])));
  head.position.set(0, 0.86, 0.2);
  head.add(build([[sph(0.15, 16), w, 0, 0, 0], [new THREE.ConeGeometry(0.05, 0.14, 8), or, 0, -0.01, 0.18, 1.57], [sph(0.045, 8), red, 0, -0.12, 0.13], [sph(0.022, 8), blk, 0.07, 0.04, 0.13], [sph(0.022, 8), blk, -0.07, 0.04, 0.13], [cyl(0.25, 0.25, 0.02, 20), blk, 0, 0.12, 0, -0.12], [new THREE.ConeGeometry(0.15, 0.42, 16), blk, 0, 0.32, -0.03, -0.16], [cyl(0.152, 0.158, 0.05, 16), pur, 0, 0.15, -0.005, -0.12]]));
  let t = 0, talking = false, peck = 0;
  const look = new THREE.Vector3(); let has = false;
  return {
    root, height: 1.15, radius: 0.35,
    play: () => { peck = 0.9; return 0.9; }, stop: () => undefined, locomotion: () => undefined, attach: () => undefined,
    slotPos: (_s, o) => root.getWorldPosition(o).add(new THREE.Vector3(0, 0.9, 0)), flash: () => undefined, tint: () => undefined, setOpacity: () => undefined,
    setTalking: (on) => { talking = on; }, lookAt: (p) => { has = !!p; if (p) look.copy(p); },
    update(dt) {
      t += dt; peck = Math.max(0, peck - dt);
      const jerk = Math.floor(t * 1.3) % 3;
      let y = (jerk - 1) * 0.5;
      if (has) { y = Math.atan2(look.x - root.position.x, look.z - root.position.z) - root.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); y = THREE.MathUtils.clamp(y, -1.1, 1.1); }
      head.rotation.y += (y - head.rotation.y) * Math.min(1, dt * 18);
      head.rotation.x = talking ? Math.sin(t * 17) * 0.16 : peck > 0 ? Math.sin(peck * 10) * 0.7 : 0;
      body.position.y = Math.abs(Math.sin(t * 2.2)) * 0.015 + (talking ? Math.abs(Math.sin(t * 9)) * 0.03 : 0);
    },
    dispose: () => root.removeFromParent(),
  };
}
