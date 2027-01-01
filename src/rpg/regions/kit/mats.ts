import * as THREE from 'three';
import type { Ctx, MaterialId } from '../../core/types';
import { onGlobalTick, windTime } from './anim';

/** Extra surfaces painted on canvases at load: neutral greys, meant to be tinted per piece. */
export type KitMatId = 'paint' | 'corrugated' | 'shoji' | 'window' | 'cloth' | 'rope' | 'plain' | 'crop' | 'ceramic' | 'path' | 'mud' | 'gravelpath' | 'sandpath';
export interface MatSpec { id: MaterialId | KitMatId; /** tiles per metre */ repeat?: number; roughness?: number; metalness?: number; normalScale?: number; doubleSide?: boolean }
export type Mat = MaterialId | KitMatId | MatSpec | THREE.Material;

/** Default tiles per metre. */
const REPEAT: Partial<Record<string, number>> = {
  planks: 0.5, wood: 0.7, woodfloor: 0.5, bark: 0.6, brickRed: 0.5, brickWhite: 0.5, stone: 0.4, roofTile: 0.5, shingle: 0.5, tile: 0.7, fabric: 1.5, carpet: 0.8,
  leather: 1, hay: 0.8, metal: 0.6, rust: 0.5, gold: 0.6, copper: 0.6, plaster: 0.35, plasterClay: 0.35, marble: 0.4, paint: 0.6, corrugated: 1, cloth: 1, rope: 4, shoji: 1,
};
const KIT = new Set<string>(['paint', 'corrugated', 'shoji', 'window', 'cloth', 'rope', 'plain', 'crop', 'ceramic', 'path', 'mud', 'gravelpath', 'sandpath']);
/** Buckets whose per-vertex `sway` attribute is needed: cloth movement, or the fade of ground decals. */
export const WEIGHTED = new Set<string>(['cloth', 'path', 'mud', 'gravelpath', 'sandpath']);
/** Exposure of dark source photos, so that tints land where you expect them. */
const GAIN: Partial<Record<string, number>> = { planks: 2.1, wood: 1.7, woodfloor: 1.9, bark: 2, dirt: 1.9, stone: 1.7, hay: 1.5, rock: 1.5, mossrock: 1.6, leather: 1.6, shingle: 1.7, rust: 1.6, roofTile: 1.3, brickRed: 1.25, concrete: 1.25 };
/** Long-grained surfaces: boards get their grain along their length and a random texture offset. */
export const GRAINED = new Set<string>(['planks', 'wood', 'woodfloor', 'bark', 'paint', 'rope', 'hay']);

const caches = new WeakMap<Ctx, Map<string, THREE.Material>>();
function cacheOf(ctx: Ctx) {
  let c = caches.get(ctx);
  if (!c) caches.set(ctx, (c = new Map()));
  return c;
}

export function matKey(m: Mat): string {
  if (typeof m === 'string') return m;
  if (m instanceof THREE.Material) return '@' + m.uuid;
  return `${m.id}|${m.repeat ?? ''}|${m.roughness ?? ''}|${m.metalness ?? ''}|${m.normalScale ?? ''}|${m.doubleSide ? 2 : ''}`;
}
export function matId(m: Mat): string {
  return typeof m === 'string' ? m : m instanceof THREE.Material ? '' : m.id;
}

/** A vertex-coloured material for a spec; one instance per spec for the whole game. */
export function resolveMat(ctx: Ctx, m: Mat): THREE.Material {
  if (m instanceof THREE.Material) return m;
  const c = cacheOf(ctx), key = matKey(m);
  const hit = c.get(key);
  if (hit) return hit;
  const s: MatSpec = typeof m === 'string' ? { id: m } : m;
  const repeat = s.repeat ?? REPEAT[s.id] ?? 0.5;
  let out: THREE.MeshStandardMaterial;
  if (KIT.has(s.id)) out = kitMat(ctx, s, repeat);
  else {
    out = ctx.gfx.mat(s.id as MaterialId, { repeat, color: s.id === 'gold' || s.id === 'copper' ? undefined : 0xffffff, roughness: s.roughness, metalness: s.metalness, normalScale: s.normalScale, doubleSide: s.doubleSide, unique: true });
    out.color.multiplyScalar(GAIN[s.id] ?? 1);
    // the wood photos are very orange
    if (s.id === 'wood' || s.id === 'woodfloor') { out.color.r *= 0.86; out.color.b *= 1.2; }
    out.vertexColors = true;
  }
  c.set(key, out);
  return out;
}

const glows = new WeakMap<Ctx, Map<string, { m: THREE.MeshStandardMaterial; day: number; night: number }>>();
/** Self-lit material: brightness `day` in daylight, `night` after dark. Shared per argument set. */
export function glow(ctx: Ctx, color: number, night = 4, day = 0.5, base = 0xffffff): THREE.MeshStandardMaterial {
  let g = glows.get(ctx);
  if (!g) {
    const made = new Map<string, { m: THREE.MeshStandardMaterial; day: number; night: number }>();
    glows.set(ctx, (g = made));
    onGlobalTick(ctx, (_dt, _t, n) => { for (const e of made.values()) e.m.emissiveIntensity = e.day + (e.night - e.day) * n; });
  }
  const k = `${color}|${night}|${day}|${base}`;
  let e = g.get(k);
  if (!e) g.set(k, (e = { m: new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: day, roughness: 0.5 }), day, night }));
  return e.m;
}

function canvas(n: number, draw: (c: CanvasRenderingContext2D, n: number) => void): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = el.height = n;
  draw(el.getContext('2d', { willReadFrequently: true })!, n);
  return el;
}
function tex(ctx: Ctx, el: HTMLCanvasElement, repeat: number, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, ctx.gfx.renderer.capabilities.getMaxAnisotropy());
  return t;
}
/** Tangent-space normals from a greyscale height canvas (wraps). */
function normals(h: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const n = h.width;
  const src = h.getContext('2d')!.getImageData(0, 0, n, n).data;
  return canvas(n, (c) => {
    const im = c.createImageData(n, n);
    const at = (x: number, y: number) => src[(((y + n) % n) * n + ((x + n) % n)) * 4];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const dx = ((at(x - 1, y) - at(x + 1, y)) / 255) * k, dy = ((at(x, y + 1) - at(x, y - 1)) / 255) * k;
        const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
        im.data[i] = (dx / l) * 127 + 128; im.data[i + 1] = (-dy / l) * 127 + 128; im.data[i + 2] = (1 / l) * 127 + 128; im.data[i + 3] = 255;
      }
    c.putImageData(im, 0, 0);
  });
}
const grey = (v: number) => { const g = Math.max(0, Math.min(255, v | 0)); return `rgb(${g},${g},${g})`; };
function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Vertical boards (grain along V), 6 per tile, painted and weathered. `height` draws the relief version. */
function boards(height: boolean) {
  return (c: CanvasRenderingContext2D, n: number) => {
    const r = rng(77);
    const w = n / 6;
    for (let i = 0; i < 6; i++) {
      const b = height ? 190 : 214 + r() * 22;
      c.fillStyle = grey(b);
      c.fillRect(i * w, 0, w, n);
      c.save();
      c.beginPath(); c.rect(i * w, 0, w, n); c.clip();
      for (let k = 0; k < 60; k++) {
        c.strokeStyle = `rgba(0,0,0,${(height ? 0.16 : 0.07) * r()})`;
        c.lineWidth = 0.6 + r() * 1.6;
        const x = i * w + r() * w, a = 1 + r() * 4;
        c.beginPath();
        for (let y = 0; y <= n; y += 16) c.lineTo(x + Math.sin((y / n) * Math.PI * 2 * (1 + (k % 2))) * a, y);
        c.stroke();
      }
      // flaking paint: pale bare wood with soft grey rims
      for (let k = 0; k < 12; k++) {
        const x = i * w + r() * w, y = r() * n, h = 5 + r() * 34, ww = 0.8 + r() * 2.4;
        c.fillStyle = height ? 'rgba(60,60,60,.5)' : `rgba(${118 + r() * 40},${104 + r() * 36},${88 + r() * 30},${0.2 + r() * 0.3})`;
        for (const oy of [0, -n]) { c.beginPath(); c.ellipse(x, y + oy, ww, h / 2, 0, 0, 7); c.fill(); }
      }
      c.restore();
      c.fillStyle = height ? 'rgb(20,20,20)' : 'rgba(18,13,9,.62)';
      c.fillRect(i * w, 0, 2.2, n);
      c.fillStyle = height ? 'rgb(110,110,110)' : 'rgba(40,30,22,.28)';
      c.fillRect(i * w + 3, 0, 3, n);
      for (const y of [n * 0.13, n * 0.63]) for (const x of [0.25, 0.75]) { c.fillStyle = height ? '#444' : 'rgba(50,30,20,.75)'; c.beginPath(); c.arc((i + x) * w, y, 2.2, 0, 7); c.fill(); if (!height) { c.fillStyle = 'rgba(80,45,25,.18)'; c.fillRect((i + x) * w - 1.5, y, 3, 26); } }
    }
  };
}

function kitMat(ctx: Ctx, s: MatSpec, repeat: number): THREE.MeshStandardMaterial {
  const side = s.doubleSide || s.id === 'cloth' || s.id === 'crop' ? THREE.DoubleSide : THREE.FrontSide;
  const ns = new THREE.Vector2(1, 1).multiplyScalar(s.normalScale ?? 1);
  const base = { vertexColors: true, side, normalScale: ns };
  const q = ctx.quality === 'low' ? 256 : 512;
  switch (s.id as KitMatId) {
    case 'paint':
      return new THREE.MeshStandardMaterial({ ...base, map: tex(ctx, canvas(q, boards(false)), repeat, true), normalMap: tex(ctx, normals(canvas(q, boards(true)), 2.2), repeat, false), roughness: s.roughness ?? 0.82 });
    case 'corrugated': {
      const h = canvas(256, (c, n) => { for (let x = 0; x < n; x++) { c.fillStyle = grey(128 + 120 * Math.sin((x / n) * Math.PI * 2 * 12)); c.fillRect(x, 0, 1, n); } });
      const col = canvas(q, (c, n) => {
        const r = rng(5);
        c.fillStyle = '#dcdcd8'; c.fillRect(0, 0, n, n);
        for (let x = 0; x < n; x++) { c.fillStyle = `rgba(20,20,24,${0.16 + 0.16 * Math.sin((x / n) * Math.PI * 2 * 12 + 2.4)})`; c.fillRect(x, 0, 1, n); }
        for (let i = 0; i < 240; i++) { const x = r() * n, y = r() * n, l = 10 + r() * 90, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(${120 + r() * 30},${60 + r() * 20},25,${0.4 * r()})`); g.addColorStop(1, 'rgba(120,70,30,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + r() * 9, l); }
      });
      return new THREE.MeshStandardMaterial({ ...base, map: tex(ctx, col, repeat, true), normalMap: tex(ctx, normals(h, 1.6), repeat, false), roughness: s.roughness ?? 0.48, metalness: s.metalness ?? 0.55 });
    }
    case 'shoji': {
      const m = new THREE.MeshStandardMaterial({ ...base, map: tex(ctx, canvas(128, (c, n) => { const r = rng(9); c.fillStyle = '#f3ead6'; c.fillRect(0, 0, n, n); for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(150,130,90,${r() * 0.18})`; c.beginPath(); const x = r() * n, y = r() * n; c.moveTo(x, y); c.lineTo(x + r() * 20 - 10, y + r() * 20 - 10); c.stroke(); } }), repeat, true), roughness: 0.9, emissive: 0xffc27a, emissiveIntensity: 0 });
      onGlobalTick(ctx, (_d, _t, n) => { m.emissiveIntensity = 0.06 + n * 0.75; });
      return m;
    }
    case 'window': {
      const m = new THREE.MeshStandardMaterial({ ...base, color: 0x6f8790, roughness: 0.08, metalness: 0.35, emissive: 0xffb45e, emissiveIntensity: 0 });
      onGlobalTick(ctx, (_d, _t, n) => { m.emissiveIntensity = n * 1.6; });
      return m;
    }
    case 'cloth': {
      const weave = canvas(128, (c, n) => { for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) { c.fillStyle = grey((x / 4 + y / 4) % 2 ? 250 : 226); c.fillRect(x, y, 4, 4); } });
      const m = new THREE.MeshStandardMaterial({ ...base, map: tex(ctx, weave, repeat * 2, true), roughness: 0.92 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uWind = windTime;
        sh.vertexShader = 'uniform float uWind;\nattribute float sway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          { float a = uWind * 2.1 + position.x * .9 + position.z * .7;
            transformed += sway * vec3(.10 * sin(a) + .05 * sin(a * 2.7), .05 * sin(a * 1.9 + position.x * 3.), .10 * cos(a * 1.13) + .05 * sin(a * 3.1)); }`);
      };
      m.customProgramCacheKey = () => 'kit-cloth';
      return m;
    }
    case 'path': case 'mud': case 'gravelpath': case 'sandpath': {
      // ground decal: the library texture with edges faded by the vertex weight
      const src: MaterialId = s.id === 'gravelpath' ? 'gravel' : s.id === 'sandpath' ? 'sand' : 'dirt';
      const m = ctx.gfx.mat(src, { repeat: 0.35, color: 0xffffff, roughness: s.id === 'mud' ? 0.22 : s.roughness, unique: true });
      m.color.multiplyScalar(s.id === 'sandpath' ? 1 : 1.7); m.vertexColors = true; m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6;
      const prev = m.onBeforeCompile.bind(m), pk = m.customProgramCacheKey.bind(m)();
      m.onBeforeCompile = (sh, r) => {
        prev(sh, r);
        sh.vertexShader = 'attribute float sway;\nvarying float vFade;\nvarying vec2 vFadeP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = sway; vFadeP = position.xz;');
        sh.fragmentShader = 'varying float vFade;\nvarying vec2 vFadeP;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', `{ vec2 q = vFadeP; float n = sin(q.x*2.3+sin(q.y*1.7))*sin(q.y*2.9+sin(q.x*1.3)) + .6*sin(q.x*7.1+q.y*3.)*sin(q.y*6.3-q.x*2.);
          diffuseColor.a *= smoothstep(.0, .55, vFade + n * .16 * (1. - vFade)); }\n#include <alphatest_fragment>`);
      };
      m.customProgramCacheKey = () => pk + 'kit-decal';
      return m;
    }
    case 'rope':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 1, map: tex(ctx, canvas(64, (c, n) => { c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, n, n); c.strokeStyle = 'rgba(70,50,25,.6)'; c.lineWidth = 5; for (let i = -n; i < n * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + n, n); c.stroke(); } }), repeat, true) });
    case 'crop':
      return new THREE.MeshStandardMaterial({ ...base, roughness: 0.75 });
    case 'ceramic':
      return new THREE.MeshStandardMaterial({ ...base, roughness: s.roughness ?? 0.28, metalness: s.metalness ?? 0 });
    default:
      return new THREE.MeshStandardMaterial({ ...base, roughness: s.roughness ?? 0.8, metalness: s.metalness ?? 0 });
  }
}
