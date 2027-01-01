import * as THREE from 'three';
import type { Ctx, MaterialId } from '../../core/types';
import { onTick, windTime } from '../kit/anim';
import { rng, type Surf } from './b';
import { printSheet } from './print';

function paint(n: number, draw: (c: CanvasRenderingContext2D, n: number) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const el = document.createElement('canvas');
  el.width = el.height = n;
  draw(el.getContext('2d')!, n);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const srgb = (t: THREE.Texture | null, rep: number) => { if (t) { t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); } return t; };

/** Eight-pointed star tiling, one star per tile edge, with grout. `bump` draws the height version. */
function zellige(bump: boolean) {
  return (c: CanvasRenderingContext2D, n: number) => {
    const r = rng(11), k = n / 4;
    c.fillStyle = bump ? '#000' : '#123f52'; c.fillRect(0, 0, n, n);
    const blue = ['#1c5570', '#21657a', '#174a66', '#2a7480'], warm = ['#c9772c', '#b4561d', '#d99a3c'], pale = ['#e6d29c', '#2b8583', '#dcc389'];
    const poly = (p: number[][], col: string) => { c.fillStyle = bump ? '#ddd' : col; c.beginPath(); for (const q of p) c.lineTo(q[0], q[1]); c.fill(); };
    for (let i = -1; i <= 4; i++) for (let j = -1; j <= 4; j++) {
      const x = (i + 0.5) * k, y = (j + 0.5) * k, star: number[][] = [], in2: number[][] = [];
      for (let a = 0; a < 16; a++) { const t = (a / 16) * 6.2832, R = k * (a % 2 ? 0.33 : 0.44); star.push([x + Math.cos(t) * R, y + Math.sin(t) * R]); in2.push([x + Math.cos(t) * R * 0.52, y + Math.sin(t) * R * 0.52]); }
      const s = ((i + 4) % 4) * 4 + ((j + 4) % 4);
      poly(star, blue[s % 4]); poly(in2, warm[s % 3]);
      const d = k * 0.15, X = x + k / 2, Y = y + k / 2;
      poly([[X, Y - d * 1.9], [X + d, Y - d], [X + d * 1.9, Y], [X + d, Y + d], [X, Y + d * 1.9], [X - d, Y + d], [X - d * 1.9, Y], [X - d, Y - d]], pale[s % 3]);
    }
    if (!bump) for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.1})`; c.fillRect(r() * n, r() * n, 3 + r() * 9, 3 + r() * 9); }
  };
}
/** Sliced, seared, glistening. Horizontal shingles of meat with charred edges. */
function doner(bump: boolean) {
  return (c: CanvasRenderingContext2D, n: number) => {
    const r = rng(5);
    c.fillStyle = bump ? '#555' : '#7a3c1a'; c.fillRect(0, 0, n, n);
    for (let row = 0; row < 26; row++) for (let i = 0; i < 13; i++) {
      const y = (row / 26) * n, x = ((i + (row % 2) * 0.5 + r() * 0.3) / 13) * n, w = n / 8 * (0.7 + r() * 0.6), h = n / 20 * (0.7 + r() * 0.6);
      const g = c.createLinearGradient(0, y - h, 0, y + h), l = 24 + r() * 16;
      if (bump) { g.addColorStop(0, '#fff'); g.addColorStop(1, '#222'); }
      else { g.addColorStop(0, `hsl(${22 + r() * 8},62%,${l + 14}%)`); g.addColorStop(0.55, `hsl(${18 + r() * 6},60%,${l}%)`); g.addColorStop(1, `hsl(16,55%,${8 + r() * 7}%)`); }
      c.fillStyle = g;
      for (const ox of [0, -n]) for (const oy of [0, n]) { c.beginPath(); c.ellipse(x + ox, y + oy, w, h, (r() - 0.5) * 0.12, 0, 7); c.fill(); }
      if (!bump && r() < 0.5) { c.fillStyle = `rgba(255,214,150,${0.1 + r() * 0.25})`; c.beginPath(); c.ellipse(x, y - h * 0.45, w * 0.5, h * 0.16, 0, 0, 7); c.fill(); }
    }
  };
}

/** Dressed blocks (`flags` = street slabs). Near-white: the builder tints them. Covers 4 m. */
function masonry(bump: boolean, flags: boolean) {
  return (c: CanvasRenderingContext2D, n: number) => {
    const r = rng(flags ? 31 : 17), rows = flags ? 5 : 9, h = n / rows;
    c.fillStyle = bump ? '#161616' : flags ? '#a08f76' : '#bda98a'; c.fillRect(0, 0, n, n);
    for (let j = 0; j < rows; j++) {
      const k = flags ? 4 + (j % 2) : 5 + (j % 3 === 1 ? 1 : 0), cuts: number[] = [];
      for (let i = 0; i < k; i++) cuts.push(((i + (j % 2) * 0.5 + (r() - 0.5) * 0.36) / k) * n);
      for (let i = 0; i < k; i++) {
        const x = cuts[i], w = (i + 1 < k ? cuts[i + 1] : cuts[0] + n) - x, g = flags ? 5 : 3.5, R = flags ? 12 : 8, v = 205 + r() * 44, warm = r() * 14, lift = 150 + r() * 70;
        const col = bump ? `rgb(${lift},${lift},${lift})` : `rgb(${v},${v - 5 - warm * 0.5},${v - 14 - warm})`;
        for (const ox of [0, -n]) {
          c.fillStyle = col; c.beginPath(); c.roundRect(x + g + ox, j * h + g, w - g * 2, h - g * 2, R); c.fill();
          c.save(); c.clip();
          for (let q = 0; q < 46; q++) { const a = r(), px = x + ox + r() * w, py = j * h + r() * h; c.fillStyle = bump ? `rgba(0,0,0,${a * 0.3})` : `rgba(${a < 0.4 ? '255,250,236' : '110,84,54'},${r() * 0.13})`; c.beginPath(); c.ellipse(px, py, 1 + r() * (a < 0.15 ? 34 : 6), 1 + r() * (a < 0.15 ? 16 : 3), r() * 3, 0, 7); c.fill(); }
          if (!bump) { const s = c.createLinearGradient(0, j * h, 0, (j + 1) * h); s.addColorStop(0, 'rgba(255,250,235,.16)'); s.addColorStop(0.75, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(70,44,20,.2)'); c.fillStyle = s; c.fillRect(x + ox, j * h, w, h); }
          c.restore();
        }
      }
    }
  };
}

/** Cloth and hanging things sway by their vertex alpha (1 = pinned, 0 = free). */
function sway(m: THREE.MeshStandardMaterial, amp: number) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.uniforms.uWindK = windTime;
    sh.vertexShader = 'uniform float uWindK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_COLOR_ALPHA
      { float sw = (1. - color.a) * ${amp.toFixed(2)}; float a = uWindK * 1.7 + position.x * .5 + position.z * .45;
        transformed += sw * vec3(.5 * sin(a) + .2 * sin(a * 2.7 + position.y), .18 * sin(a * 1.9 + position.x * 2.), .5 * cos(a * 1.13) + .2 * sin(a * 3.1 + position.y * 2.)); }
      #endif`);
  };
  m.customProgramCacheKey = () => key + 'kebabsway' + amp;
}

export function surfaces(ctx: Ctx): Record<Surf, THREE.Material> {
  const lib = (id: MaterialId, o: Parameters<Ctx['gfx']['mat']>[1]) => { const m = ctx.gfx.mat(id, { color: 0xffffff, unique: true, ...o }); m.vertexColors = true; return m; };
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const out = {
    sandstone: std({ map: srgb(paint(1024, masonry(false, false)), 0.25), bumpMap: srgbless(paint(1024, masonry(true, false)), 0.25), bumpScale: 2.2, roughness: 0.93 }),
    plaster: lib('plaster', { repeat: 0.3 }),
    stone: lib('stone', { repeat: 0.35 }),
    wood: lib('planks', { repeat: 0.55 }),
    fabric: lib('fabric', { repeat: 1.2, doubleSide: true }),
    gold: lib('gold', { repeat: 0.5 }),
    metal: lib('metal', { repeat: 0.5 }),
    ground: lib('sandstone', { repeat: 0.22 }),
    slab: std({ map: srgb(paint(1024, masonry(false, true)), 0.2), bumpMap: srgbless(paint(1024, masonry(true, true)), 0.2), bumpScale: 2, roughness: 0.85 }),
    mosaic: std({ map: srgb(paint(512, zellige(false)), 0.5), bumpMap: srgbless(paint(512, zellige(true)), 0.5), bumpScale: 0.7, roughness: 0.34 }),
    inlay: std({ map: srgb(paint(512, zellige(false)), 0.5), roughness: 0.36 }),
    plain: std({ roughness: 0.82 }),
    glaze: std({ roughness: 0.22, metalness: 0.05 }),
    carpet: std({ roughness: 1 }),
    meat: std({ map: srgb(paint(1024, doner(false)), 0.14), bumpMap: srgbless(paint(1024, doner(true)), 0.14), bumpScale: 5, roughness: 0.48 }),
    glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffa64d, emissiveIntensity: 0 }),
    ember: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: 0xff5a14, emissiveIntensity: 2.2 }),
    print: std({ roughness: 0.9, side: THREE.DoubleSide }),
  } satisfies Record<Surf, THREE.Material>;
  // the library's photographs are darker than the tints were chosen for
  out.wood.color.setRGB(2.3, 2.4, 2.5); out.ground.color.setRGB(1.55, 1.75, 2); out.plaster.color.setRGB(1.3, 1.35, 1.45); out.stone.color.setScalar(2);
  out.sandstone.color.setRGB(0.96, 0.84, 0.68); out.slab.color.setRGB(0.86, 0.76, 0.63);
  const sheet = printSheet();
  if (sheet) { const t = new THREE.CanvasTexture(sheet); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; out.print.map = t; out.carpet.map = t; }
  sway(out.fabric, 1); sway(out.print, 1);
  for (const [m, k] of [[out.ground, 1], [out.slab, 1], [out.inlay, 2], [out.carpet, 3]] as const) { m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -4 * k; }
  onTick(ctx, 'kebab', (_dt, t, night) => {
    out.glow.emissiveIntensity = 0.08 + night * 1.7;
    out.ember.emissiveIntensity = 1.9 + Math.sin(t * 3.1) * 0.25 + Math.sin(t * 7.7) * 0.15;
  });
  return out;
}
function srgbless(t: THREE.Texture | null, rep: number) { if (t) t.repeat.set(rep, rep); return t; }
