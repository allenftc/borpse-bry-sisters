import * as THREE from 'three';

const BASE = 'rpg/chars/';

/** gzip file = u32 header length, JSON, then the arrays it points into. */
async function unpack(file: string): Promise<[any, ArrayBuffer, number]> {
  // some hosts only hand out text and images: scripts/pack-page.mjs swaps every .bin for base64 in a .json
  const text = import.meta.env.VITE_PACK === 'json';
  const r = await fetch(BASE + (text ? file.replace(/bin$/, 'json') : file));
  if (!r.ok || !r.body) throw new Error(`${file}: ${r.status}`);
  const body = text ? new Blob([Uint8Array.from(atob(((await r.json()) as { gzip: string }).gzip), (c) => c.charCodeAt(0))]).stream() : r.body;
  const buf = await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  return [JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), buf, 4 + n];
}

/* ───────────── characters ───────────── */
export type PartName = 'skin' | 'cloth' | 'hair' | 'detail';
export interface Part { name: PartName; lods: THREE.BufferGeometry[]; morphs: string[] }
export interface CharData {
  id: string; bones: string[]; parent: number[]; offset: number[]; inv: THREE.Matrix4[]; parts: Part[]; index: Record<string, number>;
  height: number; leg: number; radius: number; armdown: number; head: [number, number, number]; headh: number; glow: number; skinMap: THREE.Texture;
  /** Index range, per cloth LOD, holding the whole coarse body: the only thing drawn into shadow maps. */
  caster: { start: number; count: number }[];
}

const cache = new Map<string, Promise<CharData>>();
export const ready = new Map<string, CharData>();
/** People cut from the same cloth as somebody else, in their own colours. `dye` gets and returns 0..1 linear colour. */
const mix = (c: number[], to: [number, number, number], ref: number) => { const k = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / ref; return to.map((v) => Math.min(1, v * k)); };
const OTHERS: Record<string, { base: string; dye: (part: PartName, c: number[]) => number[] }> = {
  // Kioff's parallel: same bones, green work shirt, brown trousers, red ear cups
  kian: { base: 'kioff', dye: (part, c) => (part !== 'cloth' ? c : c[2] > c[1] * 2.2 && c[2] > 0.06 ? mix(c, [0.05, 0.13, 0.05], 0.075) : c[0] < 0.03 ? mix(c, [0.085, 0.055, 0.03], 0.014) : c) },
  // a rust work jacket over grey jeans
  quincy: { base: 'villagerM2', dye: (part, c) => (part !== 'cloth' ? c : c[0] > 0.28 ? mix(c, [0.26, 0.075, 0.035], 0.42) : c[2] > c[0] * 1.6 ? mix(c, [0.075, 0.08, 0.09], 0.075) : c) },
};
function redress(id: string, d: CharData): CharData {
  const o = OTHERS[id];
  return { ...d, id, parts: d.parts.map((p) => {
    const old = p.lods[0].attributes.color as THREE.BufferAttribute, a = (old.array as Float32Array).slice();
    for (let i = 0; i < a.length; i += 3) { const c = o.dye(p.name, [a[i], a[i + 1], a[i + 2]]); a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; }
    const col = new THREE.BufferAttribute(a, 3);
    return { ...p, lods: p.lods.map((g) => {
      const t = new THREE.BufferGeometry();
      for (const k in g.attributes) t.setAttribute(k, k === 'color' ? col : g.attributes[k]);
      t.setIndex(g.index); t.morphAttributes = g.morphAttributes; t.morphTargetsRelative = g.morphTargetsRelative;
      t.boundingSphere = g.boundingSphere; t.boundingBox = g.boundingBox; t.setDrawRange(g.drawRange.start, g.drawRange.count);
      return t;
    }) };
  }) };
}
export function loadChar(id: string): Promise<CharData> {
  let p = cache.get(id);
  if (!p && OTHERS[id]) {
    p = loadChar(OTHERS[id].base).then((d) => { const v = redress(id, d); ready.set(id, v); return v; });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  if (!p) {
    p = Promise.all([unpack(id + '.bin'), loadTexture(id + '.webp')]).then(([[h, buf, o], map]) => { const d = build(id, h, buf, o, map); ready.set(id, d); return d; });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

const SRGB = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round(255 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 256) / 65280; });
function build(id: string, h: any, buf: ArrayBuffer, o: number, map: THREE.Texture): CharData {
  const arr = <T>(C: { new (b: ArrayBuffer, o: number, n: number): T }, r: [number, number]) => new C(buf, o + r[0], r[1]);
  const sphere = new THREE.Sphere(new THREE.Vector3(0, h.height * 0.5, 0), h.height * 1.3);
  const parts: Part[] = h.parts.map((p: any) => {
    const g = new THREE.BufferGeometry(), q = arr(Uint16Array, p.pos), pos = new Float32Array(p.nv * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = p.lo[i % 3] + (q[i] / 65535) * p.size[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const n3 = arr(Int8Array, p.nrm), n4 = new Int8Array(p.nv * 4);
    for (let i = 0; i < p.nv; i++) { n4[i * 4] = n3[i * 3]; n4[i * 4 + 1] = n3[i * 3 + 1]; n4[i * 4 + 2] = n3[i * 3 + 2]; }
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n4, 4), 3, 0, true));
    const uq = arr(Int16Array, p.uv), uv = new Float32Array(uq.length);
    for (let i = 0; i < uv.length; i++) uv[i] = (uq[i] / 32767) * p.uvs;
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(arr(Uint8Array, p.ji), 4));
    g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(arr(Uint8Array, p.jw), 4, true));
    const c = arr(Uint8Array, p.col), col = new Float32Array(p.nv * 3), ex = new Uint8Array(p.nv * 4), m = p.mat ? arr(Uint8Array, p.mat) : null;
    for (let i = 0; i < p.nv; i++) {
      for (let k = 0; k < 3; k++) { col[i * 3 + k] = SRGB[c[i * 4 + k]]; if (m) ex[i * 4 + k] = m[i * 4 + k]; }
      ex[i * 4 + 3] = c[i * 4 + 3];
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aMat', new THREE.Uint8BufferAttribute(ex, 4)); // layer | eye, roughness, metalness, occlusion
    const morphs = Object.keys(p.morph);
    if (morphs.length) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = morphs.map((k) => {
        const s = p.morph[k], d = new Float32Array(p.nv * 3), ix = arr(Uint32Array, s.i), dq = arr(Int16Array, s.d);
        for (let i = 0; i < ix.length; i++) for (let a = 0; a < 3; a++) d[ix[i] * 3 + a] = (dq[i * 3 + a] / 32767) * s.s;
        return new THREE.BufferAttribute(d, 3);
      });
    }
    g.boundingSphere = sphere; g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1).multiplyScalar(h.height), new THREE.Vector3(1, 1.3, 1).multiplyScalar(h.height));
    const lods = p.idx.map((r: [number, number], i: number) => {
      const t = i ? new THREE.BufferGeometry() : g;
      if (i) { for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); if (i < 2) { t.morphTargetsRelative = true; t.morphAttributes = g.morphAttributes; } t.boundingSphere = sphere; t.boundingBox = g.boundingBox; }
      t.setIndex(new THREE.BufferAttribute(p.wide ? arr(Uint32Array, r) : arr(Uint16Array, r), 1));
      return t;
    });
    return { name: p.name, lods, morphs };
  });
  const caster = addCaster(parts);
  const inv = h.bones.map((_: string, i: number) => new THREE.Matrix4().fromArray(h.inv, i * 16));
  return { id, bones: h.bones, parent: h.parent, offset: h.offset, inv, parts, index: Object.fromEntries(h.bones.map((b: string, i: number) => [b, i])), height: h.height, leg: h.leg, radius: h.radius, armdown: h.armdown, head: h.head, headh: h.headh, glow: h.glow, skinMap: map, caster };
}

/** Appends the coarsest skin and hair to the cloth buffers so one draw casts the shadow of the whole person. */
function addCaster(parts: Part[]): { start: number; count: number }[] {
  const cloth = parts.find((p) => p.name === 'cloth')!, base = cloth.lods[0], nv = base.attributes.position.count;
  const extra = parts.filter((p) => p.name === 'skin' || p.name === 'hair').map((p) => {
    const ix = p.lods[p.lods.length - 1].index!, seen = new Map<number, number>(), verts: number[] = [], tri = new Uint32Array(ix.count);
    for (let i = 0; i < ix.count; i++) { const v = ix.getX(i); let n = seen.get(v); if (n === undefined) { n = verts.length; seen.set(v, n); verts.push(v); } tri[i] = n; }
    return { g: p.lods[0], verts, tri };
  });
  const more = extra.reduce((a, e) => a + e.verts.length, 0), grow = (a: THREE.BufferAttribute, src: ((e: (typeof extra)[0]) => THREE.BufferAttribute) | null) => {
    const k = a.itemSize, out = new (a.array.constructor as Float32ArrayConstructor)((nv + more) * k);
    out.set(a.array as Float32Array);
    let o = nv * k;
    for (const e of extra) { if (!src) break; const f = src(e).array; for (const v of e.verts) for (let c = 0; c < k; c++) out[o++] = f[v * k + c]; }
    return new THREE.BufferAttribute(out, k, a.normalized);
  };
  for (const k of ['position', 'skinIndex', 'skinWeight', 'uv', 'color', 'aMat']) { const a = grow(base.attributes[k] as THREE.BufferAttribute, k === 'position' || k.startsWith('skin') ? (e) => e.g.attributes[k] as THREE.BufferAttribute : null); for (const l of cloth.lods) l.setAttribute(k, a); }
  const n = base.attributes.normal as THREE.InterleavedBufferAttribute, n4 = new Int8Array((nv + more) * 4); n4.set(n.data.array as Int8Array);
  const na = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n4, 4), 3, 0, true);
  const morph = base.morphAttributes.position?.map((a) => grow(a as THREE.BufferAttribute, null));
  const low = cloth.lods[cloth.lods.length - 1].index!.array.slice();
  return cloth.lods.map((l) => {
    const own = l.index!.array, all = new Uint32Array(own.length + low.length + extra.reduce((a, e) => a + e.tri.length, 0));
    all.set(own); all.set(low, own.length);
    let o = own.length + low.length, first = nv;
    for (const e of extra) { for (let i = 0; i < e.tri.length; i++) all[o++] = e.tri[i] + first; first += e.verts.length; }
    l.setAttribute('normal', na); l.setIndex(new THREE.BufferAttribute(all, 1)); l.setDrawRange(0, own.length);
    if (morph && l.morphAttributes.position) l.morphAttributes = { position: morph };
    return { start: own.length, count: all.length - own.length };
  });
}

/* ───────────── textures ───────────── */
async function bitmap(file: string): Promise<ImageBitmap> {
  const r = await fetch(BASE + file);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
async function loadTexture(file: string): Promise<THREE.Texture> {
  const t = await new THREE.TextureLoader().loadAsync(BASE + file);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** A vertical strip of square tiles -> repeating texture array. */
async function loadArray(file: string, srgb: boolean): Promise<THREE.DataArrayTexture> {
  const im = await bitmap(file), s = im.width, c = document.createElement('canvas');
  c.width = s; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0); im.close();
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, s, c.height).data.buffer), s, s, c.height / s);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
export interface Shared { fabric: THREE.DataArrayTexture; fabricN: THREE.DataArrayTexture; hair: THREE.Texture; detail: THREE.Texture }
export const shared = {} as Shared;
export async function loadShared() {
  [shared.fabric, shared.fabricN, shared.hair, shared.detail] = await Promise.all([loadArray('fabric.webp', true), loadArray('fabric_n.webp', false), loadTexture('hair.webp'), loadTexture('detail.webp')]);
}

/* ───────────── animation clips ───────────── */
export interface Clip { n: number; loop: boolean; stride: number; q: Int16Array; h: Int16Array }
export const FPS = 30;
export const anims = { bones: [] as string[], clips: {} as Record<string, Clip> };
export async function loadAnims() {
  const [h, buf, o] = await unpack('anims.bin');
  anims.bones = h.bones;
  const nb = h.bones.length;
  for (const k in h.clips) { const c = h.clips[k]; anims.clips[k] = { n: c.n, loop: !!c.loop, stride: c.stride ?? 0, q: new Int16Array(buf, o + c.o, c.n * nb * 4), h: new Int16Array(buf, o + c.o + c.n * nb * 8, c.n * 3) }; }
}
