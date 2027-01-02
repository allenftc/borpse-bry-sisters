import * as THREE from 'three';
import { clamp01, rng, type V3 } from './kit';

/**
 * Real plumage and fur: thousands of small curved cards, each a whole feather or a lock of hair, rooted on the sculpted
 * skin and moving with its joints. One texture sheet and one extra draw call per animal.
 */
export const TILE = { LACED: 0, HACKLE: 1, FLIGHT: 2, SICKLE: 3, FUR: 4, LOCK: 5, DOWN: 6, PLAIN: 7 } as const;
const TW = 192, TH = 384, COLS = 4, ROWS = 2;
let sheet: THREE.Texture | null = null;
const nz = (x: number, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const sn = (x: number) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return nz(i) * (1 - k) + nz(i + 1) * k; };

/** One feather, pixel by pixel: shaft, barbs that run out to the edge, splits, downy foot. */
function feather(d: Uint8ClampedArray, W: number, ox: number, oy: number, o: { w: (t: number) => number; lace: number; foot: number; barb: number; bend: number; seed: number }) {
  for (let y = 0; y < TH; y++) {
    const t = 1 - y / (TH - 1), hw = Math.max(0.001, o.w(t)) * TW * 0.47, cx = TW / 2 + o.bend * (t * t - 0.3) * TW * 0.2;
    for (let x = 0; x < TW; x++) {
      const dx = (x - cx) / hw, a = Math.abs(dx), sd = dx < 0 ? 17 : 0;
      // barbs leave the shaft pointing at the tip, so their lines rise toward the edge
      const s = (t * TH - a * hw * o.barb) / 3.1, line = sn(s + sd + o.seed), fine = sn(s * 2.7 + sd * 3 + o.seed);
      const split = sn(s * 0.13 + sd + o.seed * 3) > 0.83 ? 0.22 * (a - 0.35) : 0;
      const edge = 1 - 0.1 * fine - 0.07 * line - split;
      let al = a < edge ? 1 : 0;
      if (a < edge && a > edge - 0.05) al = 0.75;
      const foot = clamp01((o.foot - t) / Math.max(0.01, o.foot));
      if (foot > 0 && a > 0.12) al *= sn(x * 0.45 + y * 0.1 + o.seed) * 0.6 + 0.55 - foot * 0.35 > 0.35 ? 1 : 0;
      const shaft = clamp01(1 - Math.abs(x - cx) / (2.4 - t * 1.6));
      let l = 0.62 + 0.3 * line + 0.14 * fine - 0.12 * (1 - a) + (dx > 0 ? 0.06 : -0.03);
      // dark lacing follows the rim
      if (o.lace) { const rim = Math.max(a, clamp01((t - (1 - o.lace * 1.25)) / (o.lace * 1.25)) ** 0.8 * (0.72 + 0.28 * a)); const k = clamp01((rim - (1 - o.lace) + 0.05 * (line - 0.5)) / 0.09); l = l * (1 - k) + 0.045 * k; }
      l = l * (1 - foot * 0.65) + shaft * 0.22;
      const i = ((oy + y) * W + ox + x) * 4, v = 255 * clamp01(l);
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255 * al;
    }
  }
}
/** A tuft of tapering hairs. */
function hairs(d: Uint8ClampedArray, W: number, ox: number, oy: number, n: number, spread: number, wid: number, curl: number, seed: number, root = 0.42) {
  const r = rng(seed);
  for (let h = 0; h < n; h++) {
    const x0 = TW / 2 + (r() - 0.5) * TW * 0.5, x1 = x0 + (r() - 0.5) * TW * spread, len = 0.55 + r() * 0.44, lum = 0.5 + r() * 0.5, w = wid * (0.7 + r() * 0.7), cu = (r() - 0.5) * curl * TW;
    for (let y = 0; y < TH; y++) {
      const t = 1 - y / (TH - 1), u = t / len;
      if (u > 1) continue;
      const cx = x0 + (x1 - x0) * u * u + Math.sin(u * 3) * cu, hw = Math.max(0.55, w * (1 - u ** 3));
      for (let x = Math.max(0, Math.floor(cx - hw)); x <= Math.min(TW - 1, Math.ceil(cx + hw)); x++) {
        const e = Math.abs(x - cx) / hw;
        if (e > 1) continue;
        const i = ((oy + y) * W + ox + x) * 4, v = 255 * lum * (root + (1 - root) * u) * (1 - 0.45 * e * e);
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    }
  }
}
function peltSheet(): THREE.Texture {
  if (sheet) return sheet;
  const W = TW * COLS, H = TH * ROWS, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, im = c.createImageData(W, H), d = im.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 90; }
  const at = (k: number): [number, number] => [(k % COLS) * TW, Math.floor(k / COLS) * TH];
  const body = (t: number) => Math.min(1, 0.25 + t * 1.5) * (t > 0.62 ? Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2)) : 1);
  const slim = (t: number) => (0.16 + 0.42 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62)) * clamp01((1 - t) * 2.6) ** 0.7;
  const flight = (t: number) => Math.min(0.62, 0.15 + t * 1.6) * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
  feather(d, W, ...at(0), { w: body, lace: 0.17, foot: 0.34, barb: 0.9, bend: 0, seed: 3 });
  feather(d, W, ...at(1), { w: slim, lace: 0.24, foot: 0.2, barb: 1.6, bend: 0.1, seed: 11 });
  feather(d, W, ...at(2), { w: flight, lace: 0, foot: 0.06, barb: 1.5, bend: 0.5, seed: 23 });
  feather(d, W, ...at(3), { w: (t) => flight(t) * 1.15, lace: 0, foot: 0.1, barb: 1.2, bend: 1.3, seed: 37 });
  hairs(d, W, ...at(4), 46, 0.75, 1.9, 0.1, 5, 0.74);
  hairs(d, W, ...at(5), 95, 0.45, 2.4, 0.14, 9, 0.5);
  hairs(d, W, ...at(6), 70, 1.1, 1.6, 0.5, 13);
  feather(d, W, ...at(7), { w: body, lace: 0, foot: 0.3, barb: 0.9, bend: 0, seed: 41 });
  c.putImageData(im, 0, 0);
  sheet = new THREE.CanvasTexture(cv);
  sheet.anisotropy = 8;
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.generateMipmaps = true;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  return sheet;
}

export type PeltMaterial = THREE.MeshStandardMaterial & { uFlash: { value: THREE.Vector4 } };
export function peltMaterial(): PeltMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, map: peltSheet(), alphaTest: 0.42, roughness: 0.62 }) as PeltMaterial;
  m.shadowSide = THREE.DoubleSide;
  m.uFlash = { value: new THREE.Vector4(1, 1, 1, 0) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlash = m.uFlash;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aIr; varying float vIr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIr=aIr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIr; uniform vec4 uFlash;')
      // cards are shaded like the body they lie on, whichever way they face
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); { float lm=texture2D(map,vMapUv).r; vec2 g=vec2(dFdx(lm),dFdy(lm)); normal=normalize(normal-vec3(clamp(g,-.4,.4)*.9,0.)); } vec3 nonPerturbedNormal=normal;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.74,.34,vIr);')
      .replace('#include <emissivemap_fragment>', `vec3 pv=normalize(vViewPosition); float nv=clamp(dot(normal,pv),0.,1.);
diffuseColor.rgb=mix(diffuseColor.rgb, diffuseColor.rgb*1.1+(.5+.5*cos(6.2831*(nv*.8+vec3(.62,.3,.05))))*vec3(.012,.04,.034)*texture2D(map,vMapUv).r, vIr);
totalEmissiveRadiance+=uFlash.rgb*uFlash.a*.6;`);
  };
  m.customProgramCacheKey = () => 'bbs-pelt-1';
  return m;
}

export interface Card { len: number; wid: number; tile: number; dir: V3; c: number; /** how far the tip stands off the skin */ lift?: number; /** droop of the tip in metres; negative curls up */ bend?: number; /** beetle sheen 0..1 */ ir?: number; /** gap to the next card */ gap: number; /** random turn in radians */ mess?: number; /** colour spread */ vary?: number; cup?: number; /** bends along its length */ seg?: number }
const _d = new THREE.Vector3(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _a = new THREE.Vector3();
export class Pelt {
  private P: number[] = []; private N: number[] = []; private U: number[] = []; private C: number[] = []; private R: number[] = []; private SI: number[] = []; private SW: number[] = []; private I: number[] = [];
  private geo: THREE.BufferGeometry | null = null;
  private r = rng(91);
  /** One card at a point on the skin (model space, rest pose). */
  card(p: THREE.Vector3, n: THREE.Vector3, o: Card, si: number[], sw: number[], seg = 4, skin?: (x: number, y: number, z: number) => number) {
    const r = this.r;
    _n.copy(n);
    _d.set(...o.dir).addScaledVector(_n, -_d.dot(_n)).normalize();
    _d.applyAxisAngle(_n, (r() - 0.5) * 2 * (o.mess ?? 0.15));
    _s.crossVectors(_n, _d).normalize();
    const lift = o.lift ?? 0.2, len = o.len * (0.85 + r() * 0.3), wid = o.wid * (0.88 + r() * 0.24) * 0.5, base = this.P.length / 3, u0 = (o.tile % COLS) / COLS, v0 = 1 - Math.floor(o.tile / COLS) / ROWS - 1 / ROWS, flip = r() < 0.5;
    _c.setHex(o.c).multiplyScalar(1 + (r() - 0.5) * 2 * (o.vary ?? 0.16));
    const soft = o.tile === TILE.FUR || o.tile === TILE.DOWN;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, up = (lift * t - (o.bend ?? 0.25) * lift * t * t * 1.4) * len;
      for (const e of [-1, 1]) {
        _a.copy(p).addScaledVector(_d, t * len).addScaledVector(_n, up - (o.cup ?? 0.12) * wid * (i ? 1 : 0)).addScaledVector(_s, e * wid);
        // in hollows, ride over the skin instead of cutting through it
        if (skin && i) { const want = up + 0.0012, h = skin(_a.x, _a.y, _a.z); if (h < want) _a.addScaledVector(_n, Math.min(0.03, (want - h) * 1.15)); else if (h > want + 0.008) _a.addScaledVector(_n, -(h - want - 0.008) * 0.6); }
        this.P.push(_a.x, _a.y, _a.z);
        _p.copy(_n).addScaledVector(_s, e * (soft ? 0.05 : 0.28)).addScaledVector(_d, 0.25 * t).normalize();
        this.N.push(_p.x, _p.y, _p.z);
        const e2 = flip ? -e : e;
        this.U.push(u0 + (0.5 + e2 * 0.485) / COLS, v0 + (0.01 + t * 0.98) / ROWS);
        const sh = soft ? 0.94 + 0.06 * t : 0.72 + 0.28 * t;
        this.C.push(_c.r * sh, _c.g * sh, _c.b * sh);
        this.R.push(o.ir ?? 0);
        this.SI.push(...si); this.SW.push(...sw);
      }
      if (i) { const k = base + i * 2; this.I.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    }
  }
  /** Shingle a skin with cards, keeping each one's own gap to its neighbours. */
  cover(P: number[], N: number[], tri: number[], SI: number[], SW: number[], base: number, at: (p: THREE.Vector3, n: THREE.Vector3) => Card | null, skin?: (x: number, y: number, z: number) => number, seed = 5) {
    const r = rng(seed), A: number[] = [], cell = 0.02, grid = new Map<string, [number, number, number, number][]>();
    let sum = 0;
    const v = (i: number, o: THREE.Vector3) => o.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
    for (let t = 0; t < tri.length; t += 3) { v(base + tri[t], a); v(base + tri[t + 1], b).sub(a); v(base + tri[t + 2], c).sub(a); sum += b.cross(c).length() / 2; A.push(sum); }
    let miss = 0;
    for (let tries = 0; tries < 240000 && miss < 5000; tries++) {
      const w = r() * sum;
      let lo = 0, hi = A.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (A[m] < w) lo = m + 1; else hi = m; }
      const i0 = base + tri[lo * 3], i1 = base + tri[lo * 3 + 1], i2 = base + tri[lo * 3 + 2];
      let x = r(), y = r(); if (x + y > 1) { x = 1 - x; y = 1 - y; }
      const z = 1 - x - y;
      q.set(0, 0, 0); n.set(0, 0, 0);
      for (const [i, k] of [[i0, z], [i1, x], [i2, y]]) { q.x += P[i * 3] * k; q.y += P[i * 3 + 1] * k; q.z += P[i * 3 + 2] * k; n.x += N[i * 3] * k; n.y += N[i * 3 + 1] * k; n.z += N[i * 3 + 2] * k; }
      n.normalize();
      const o = at(q, n);
      if (!o) { miss++; continue; }
      const gx = Math.floor(q.x / cell), gy = Math.floor(q.y / cell), gz = Math.floor(q.z / cell), R = Math.ceil(o.gap / cell);
      let ok = true;
      for (let i = -R; i <= R && ok; i++) for (let j = -R; j <= R && ok; j++) for (let k = -R; k <= R && ok; k++) for (const e of grid.get(`${gx + i},${gy + j},${gz + k}`) ?? []) if (Math.hypot(e[0] - q.x, e[1] - q.y, e[2] - q.z) < Math.min(o.gap, e[3])) { ok = false; break; }
      if (!ok) { miss++; continue; }
      miss = 0;
      const key = `${gx},${gy},${gz}`, l = grid.get(key);
      if (l) l.push([q.x, q.y, q.z, o.gap]); else grid.set(key, [[q.x, q.y, q.z, o.gap]]);
      this.card(q, n, o, SI.slice(i0 * 4, i0 * 4 + 4), SW.slice(i0 * 4, i0 * 4 + 4), o.seg ?? 4, skin);
    }
  }
  geometry(): THREE.BufferGeometry {
    if (this.geo) return this.geo;
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('uv', f(this.U, 2)); g.setAttribute('color', f(this.C, 3)); g.setAttribute('aIr', f(this.R, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.SI), 4)); g.setAttribute('skinWeight', f(this.SW, 4));
    g.setIndex(this.I);
    g.computeBoundingSphere();
    this.P = this.N = this.U = this.C = this.R = this.SI = this.SW = this.I = [];
    return (this.geo = g);
  }
}
