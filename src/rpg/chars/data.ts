import * as THREE from 'three';

const BASE = 'rpg/chars/';

/** gzip file = u32 header length, JSON, then the arrays it points into. */
async function unpack(file: string): Promise<[any, ArrayBuffer, number]> {
  const r = await fetch(BASE + file);
  if (!r.ok || !r.body) throw new Error(`${file}: ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  return [JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), buf, 4 + n];
}

/* ───────────── characters ───────────── */
export type PartName = 'skin' | 'cloth' | 'hair' | 'detail';
export interface Part { name: PartName; lods: THREE.BufferGeometry[]; morphs: string[] }
export interface CharData {
  id: string; bones: string[]; parent: number[]; offset: number[]; inv: THREE.Matrix4[]; parts: Part[]; index: Record<string, number>;
  height: number; leg: number; radius: number; armdown: number; head: [number, number, number]; headh: number; glow: number; skinMap: THREE.Texture;
}

const cache = new Map<string, Promise<CharData>>();
export const ready = new Map<string, CharData>();
export function loadChar(id: string): Promise<CharData> {
  let p = cache.get(id);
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
  const inv = h.bones.map((_: string, i: number) => new THREE.Matrix4().fromArray(h.inv, i * 16));
  return { id, bones: h.bones, parent: h.parent, offset: h.offset, inv, parts, index: Object.fromEntries(h.bones.map((b: string, i: number) => [b, i])), height: h.height, leg: h.leg, radius: h.radius, armdown: h.armdown, head: h.head, headh: h.headh, glow: h.glow, skinMap: map };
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
