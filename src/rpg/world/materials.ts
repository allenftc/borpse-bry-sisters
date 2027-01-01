import * as THREE from 'three';
import type { GfxApi, MaterialId } from '../core/types';
import './globals';

/** file, natural tiles per metre, and how the surface behaves. `metal` uses the blue channel of the packed map. */
interface Def { f: string; rep: number; rough?: number; metal?: number; color?: number; normal?: number }
const DEFS: Record<Exclude<MaterialId, 'glass'>, Def> = {
  grass: { f: 'grass', rep: 0.4 }, dirt: { f: 'dirt', rep: 0.4 }, forest: { f: 'forest', rep: 0.33 }, rock: { f: 'rock', rep: 0.25 }, mossrock: { f: 'mossrock', rep: 0.28 },
  sand: { f: 'sand', rep: 0.25 }, sandstone: { f: 'sandstone', rep: 0.3 }, gravel: { f: 'gravel', rep: 0.6 }, asphalt: { f: 'asphalt', rep: 0.25 }, concrete: { f: 'concrete', rep: 0.33 },
  planks: { f: 'planks', rep: 0.6 }, bark: { f: 'bark', rep: 0.6 }, wood: { f: 'wood', rep: 0.8 }, woodfloor: { f: 'woodfloor', rep: 0.5 }, plaster: { f: 'plaster', rep: 0.4 }, plasterClay: { f: 'plasterclay', rep: 0.33 },
  brickRed: { f: 'brickred', rep: 0.45 }, brickWhite: { f: 'brickwhite', rep: 0.35 }, stone: { f: 'stone', rep: 0.42 }, tile: { f: 'tile', rep: 0.6 },
  metal: { f: 'metal', rep: 0.8, metal: 1 }, rust: { f: 'rust', rep: 0.5, metal: 1 }, gold: { f: 'gold', rep: 1, metal: 1, color: 0xffc04a }, copper: { f: 'gold', rep: 1, metal: 1, color: 0xe08a5c },
  fabric: { f: 'fabric', rep: 1.6 }, carpet: { f: 'carpet', rep: 0.8 }, leather: { f: 'leather', rep: 1.4 }, hay: { f: 'hay', rep: 0.7 }, roofTile: { f: 'rooftile', rep: 0.55 }, shingle: { f: 'shingle', rep: 0.5 },
  snow: { f: 'snow', rep: 0.25 }, marble: { f: 'marble', rep: 0.4 },
};
/** Average colours, shown for the instant before a texture arrives. */
const loader = new THREE.ImageLoader();
const images = new Map<string, Promise<HTMLImageElement>>();
const pending = new Set<Promise<unknown>>();

export function loadImage(name: string): Promise<HTMLImageElement> {
  let p = images.get(name);
  if (!p) {
    p = loader.loadAsync(`rpg/world/${name}.webp`);
    images.set(name, p);
    const done = p.catch((e: unknown) => console.warn('texture missing', name, e)).finally(() => pending.delete(done));
    pending.add(done);
  }
  return p;
}
/** Resolves once every texture requested so far is in. */
export async function texturesReady(): Promise<void> {
  while (pending.size) await Promise.all([...pending]);
}

const bases = new Map<string, THREE.Texture>();
const texs = new Map<string, THREE.Texture>();
const waiting = new Map<string, THREE.Texture[]>();
let aniso = 4;
export const setAnisotropy = (n: number) => { aniso = n; };
function tex(file: string, rep: number): THREE.Texture {
  const key = `${file}@${rep}`;
  let t = texs.get(key);
  if (t) return t;
  let base = bases.get(file);
  if (!base) {
    base = new THREE.Texture();
    bases.set(file, base);
    waiting.set(file, []);
    void loadImage(file).then((im) => {
      base!.image = im;
      for (const c of waiting.get(file)!) c.needsUpdate = true;
      waiting.delete(file);
    }, () => undefined);
  }
  t = base.clone(); // shares the source, so the image is uploaded once
  if (waiting.has(file)) { t.version = 0; waiting.get(file)!.push(t); }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = aniso;
  t.colorSpace = file.endsWith('_c') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texs.set(key, t);
  return t;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
export const mat: GfxApi['mat'] = (id, o = {}) => {
  const key = `${id}|${o.repeat ?? ''}|${o.color ?? ''}|${o.roughness ?? ''}|${o.metalness ?? ''}|${o.normalScale ?? ''}|${o.emissive ?? ''}|${o.emissiveIntensity ?? ''}|${o.doubleSide ? 1 : 0}`;
  const hit = o.unique ? undefined : mats.get(key);
  if (hit) return hit;
  let m: THREE.MeshStandardMaterial;
  if (id === 'glass') {
    m = new THREE.MeshPhysicalMaterial({ color: o.color ?? 0x9fb8bd, roughness: o.roughness ?? 0.05, metalness: o.metalness ?? 0, transparent: true, opacity: 0.32, envMapIntensity: 1.6, side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide, depthWrite: false });
  } else {
    const d = DEFS[id];
    const rep = o.repeat ?? d.rep;
    const orm = tex(d.f + '_m', rep);
    m = new THREE.MeshStandardMaterial({
      color: o.color ?? d.color ?? 0xffffff, map: tex(d.f + '_c', rep), normalMap: tex(d.f + '_n', rep), roughnessMap: orm, aoMap: orm,
      roughness: o.roughness ?? d.rough ?? 1, metalness: o.metalness ?? d.metal ?? 0, side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (d.metal) m.metalnessMap = orm;
    m.normalScale.setScalar(o.normalScale ?? d.normal ?? 1);
  }
  if (o.emissive !== undefined) { m.emissive.setHex(o.emissive); m.emissiveIntensity = o.emissiveIntensity ?? 1; }
  m.name = id;
  if (!o.unique) mats.set(key, m);
  return m;
};
export function disposeMaterials(): void {
  for (const m of mats.values()) m.dispose();
  for (const t of texs.values()) t.dispose();
  mats.clear(); texs.clear(); bases.clear();
}

/** Packs square images into a texture array. `f` writes one texel: (out, index, per-source pixel arrays, index). */
export function makeArray(size: number, layers: number, draw: (ctx: CanvasRenderingContext2D, layer: number, src: number) => void, sources: number, pack: (out: Uint8Array, o: number, px: Uint8ClampedArray[], i: number) => void, srgb: boolean): THREE.DataArrayTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c2 = cv.getContext('2d', { willReadFrequently: true })!;
  const data = new Uint8Array(size * size * 4 * layers);
  for (let l = 0; l < layers; l++) {
    const px: Uint8ClampedArray[] = [];
    for (let s = 0; s < sources; s++) { c2.clearRect(0, 0, size, size); draw(c2, l, s); px.push(c2.getImageData(0, 0, size, size).data); }
    const off = l * size * size * 4;
    for (let i = 0; i < size * size * 4; i += 4) pack(data, off + i, px, i);
  }
  const t = new THREE.DataArrayTexture(data, size, size, layers);
  t.format = THREE.RGBAFormat;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  // the CPU copy is only needed once
  t.onUpdate = () => { (t.image as { data: Uint8Array | null }).data = null; };
  return t;
}
