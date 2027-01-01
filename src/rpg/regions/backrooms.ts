import * as THREE from 'three';
import { ANCHORS, ARENAS } from '../core/layout';
import type { Ctx } from '../core/types';
import { onTick, windTime } from './kit/anim';
import { Builder, glow } from './kit/build';
import { CEIL, CELL, Edge, HALLS, Maze, N, OX, OZ } from './b/maze';
import { blob, CHROME, PI, rng, screen, TAU } from './b/common';
import { defineThings } from './b/things';
import { label } from './b/art';

const CHUNK = 50, TALL = 10;
type Surface = 'wall' | 'floor' | 'ceil' | 'panel';
interface Light { x: number; z: number; k: number; fl: boolean; ph: number }

/** Growable geometry with baked light: bake = (steady, flickering, phase). */
class Geo {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; b: number[] = []; i: number[] = [];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, tint: number, bake: readonly [number, number, number]) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(tint, tint, tint); this.b.push(...bake);
    return this.p.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('bake', new THREE.Float32BufferAttribute(this.b, 3));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

function texture(ctx: Ctx, px: number, metres: number, draw: (c: CanvasRenderingContext2D, n: number) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = px;
  draw(el.getContext('2d')!, px);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres);
  t.anisotropy = Math.min(8, ctx.gfx.renderer.capabilities.getMaxAnisotropy());
  return t;
}
/** Standard material whose own light is the baked fluorescent glow; real lights still add on top. */
function baked(map: THREE.Texture | null, rough: number, gain: number, bump = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, roughness: rough, vertexColors: true, color: 0xb0b0b0, envMapIntensity: 0.22, bumpMap: bump ? map : null, bumpScale: bump });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBt = windTime;
    sh.vertexShader = 'attribute vec3 bake; varying vec3 vBake;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBake = bake;');
    sh.fragmentShader = 'uniform float uBt; varying vec3 vBake;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
      { float q = uBt * 9. + vBake.z * 40.; float f = step(-.25, sin(q) * sin(q * .37 + 1.3) + sin(q * .113) * .7) * (.85 + .15 * sin(q * 7.));
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .955, .78) * (vBake.x + vBake.y * f) * ${gain.toFixed(2)}; }`);
  };
  m.customProgramCacheKey = () => 'backrooms' + gain;
  return m;
}

/** You noclipped. Endless yellow rooms around (3000, 3000), floor at y = 0. */
export function buildBackrooms(ctx: Ctx): void {
  const maze = new Maze(), group = ctx.world.regionGroup('backrooms'), ph = ctx.physics;
  const E = ANCHORS.backroomsEntry, X = ANCHORS.backroomsExit, K = ARENAS.backroomsCore;
  if (!maze.connected(E.x, E.z - 2, K.x + 1, K.z + 1) || !maze.connected(K.x + 1, K.z + 1, X.x, X.z + 2)) console.error('[backrooms] maze not connected');
  const r = rng(4711);
  const hallAt = (i: number, j: number) => (i < 0 || j < 0 || i >= N || j >= N ? '' : HALLS[maze.hall[i + j * N]]?.id ?? '');

  /* ───────── fluorescent panels ───────── */
  const lights: Light[] = [], grid: Light[][] = Array.from({ length: N * N }, () => []);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = hallAt(i, j);
    if (h === 'core' || ((i + j) % 2 && h !== 'entry' && h !== 'office')) continue;
    const q = r(), dead = h === 'entry' || h === 'exit' ? 0 : h === 'flood' ? 0.45 : h === 'party' ? 0.5 : 0.16;
    if (q < dead) { lights.push({ x: OX + (i + 0.5) * CELL, z: OZ + (j + 0.5) * CELL, k: 0, fl: false, ph: 0 }); continue; }
    const l = { x: OX + (i + 0.5) * CELL, z: OZ + (j + 0.5) * CELL, k: 0.8 + r() * 0.4, fl: q > 0.89 && h !== 'entry', ph: r() };
    lights.push(l); grid[i + j * N].push(l);
  }
  const out: [number, number, number] = [0, 0, 0];
  const bake = (x: number, y: number, z: number, nx: number, ny: number, nz: number): [number, number, number] => {
    let s = 0.05, f = 0, p = 0;
    const px = x + nx * 0.06, pz = z + nz * 0.06, ci = Math.floor((px - OX) / CELL), cj = Math.floor((pz - OZ) / CELL);
    for (let j = Math.max(0, cj - 2); j <= Math.min(N - 1, cj + 2); j++) for (let i = Math.max(0, ci - 2); i <= Math.min(N - 1, ci + 2); i++) for (const l of grid[i + j * N]) {
      const dx = l.x - px, dy = CEIL - 0.05 - y, dz = l.z - pz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 121) continue;
      const d = Math.sqrt(d2), face = Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * 0.78 + 0.22, down = Math.max(0.1, dy / d);
      const e = (l.k * face * (0.35 + 0.65 * down) * 5.2) / (d2 + 3.4);
      if (e < 0.006 || !maze.clear(px, pz, l.x, l.z)) continue;
      if (l.fl) { f += e; p = l.ph; } else s += e;
    }
    // the core bleeds cold light through its doors; kept neutral here
    out[0] = Math.min(1.25, s); out[1] = Math.min(1, f); out[2] = p;
    return out;
  };

  /* ───────── shell ───────── */
  const geos = new Map<string, Geo>();
  const geo = (s: Surface, x: number, z: number) => { const k = `${s}|${Math.floor((x - OX) / CHUNK)}|${Math.floor((z - OZ) / CHUNK)}`; let g = geos.get(k); if (!g) geos.set(k, (g = new Geo())); return g; };
  const stain = (x: number, z: number) => { const a = Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * Math.sin(z * 0.27 + Math.sin(x * 0.19) * 2); return 1 - 0.34 * THREE.MathUtils.smoothstep(a, 0.35, 0.9); };
  const wallNear = (x: number, z: number) => {
    const i = Math.round((x - OX) / CELL), j = Math.round((z - OZ) / CELL), fi = Math.min(N - 1, Math.max(0, Math.floor((x - OX) / CELL))), fj = Math.min(N - 1, Math.max(0, Math.floor((z - OZ) / CELL)));
    return (Math.abs(x - OX - i * CELL) < 0.2 && maze.v[i + fj * (N + 1)]) || (Math.abs(z - OZ - j * CELL) < 0.2 && maze.h[fi + j * N]);
  };
  const S = 4;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = OX + i * CELL, z0 = OZ + j * CELL, core = hallAt(i, j) === 'core';
    if (core) continue;
    for (const top of [false, true]) {
      const g = geo(top ? 'ceil' : 'floor', x0 + 1, z0 + 1), ids: number[] = [];
      for (let b = 0; b <= S; b++) for (let a = 0; a <= S; a++) {
        // sample a little inside so walls do not black out the edge
        const x = x0 + (a / S) * CELL, z = z0 + (b / S) * CELL, sx = THREE.MathUtils.clamp(x, x0 + 0.14, x0 + CELL - 0.14), sz = THREE.MathUtils.clamp(z, z0 + 0.14, z0 + CELL - 0.14);
        const e = bake(sx, top ? CEIL : 0, sz, 0, top ? -1 : 1, 0);
        const ao = wallNear(x, z) ? 0.62 : 1;
        e[0] = top ? e[0] * 0.25 * ao + 0.13 : e[0] * ao; e[1] *= ao;
        ids.push(g.vert(x, top ? CEIL : 0, z, 0, top ? -1 : 1, 0, x, z, top ? 0.7 + 0.3 * stain(x + 40, z) : stain(x, z), e));
      }
      const w = S + 1;
      for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const q = b * w + a; if (top) g.quad(ids[q], ids[q + 1], ids[q + w + 1], ids[q + w]); else g.quad(ids[q], ids[q + w], ids[q + w + 1], ids[q + 1]); }
    }
  }
  const T = 0.11;
  /** One face of a wall: from a to b along the wall, lit and papered. */
  const face = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number, y0: number, y1: number) => {
    const L = Math.hypot(bx - ax, bz - az), nu = Math.max(1, Math.round(L / 1.25)), ys = y0 > 0 ? [y0, y1] : [0, 0.5, 1.6, y1];
    const mx = (ax + bx) / 2 + nx, mz = (az + bz) / 2 + nz;
    if (mx < OX || mz < OZ || mx > OX + N * CELL || mz > OZ + N * CELL) return;
    const g = geo('wall', mx, mz), ids: number[] = [];
    for (const y of ys) for (let k = 0; k <= nu; k++) {
      const t = k / nu, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const e = bake(ax + (bx - ax) * THREE.MathUtils.clamp(t, 0.03, 0.97) + nx * 0.02, y, az + (bz - az) * THREE.MathUtils.clamp(t, 0.03, 0.97) + nz * 0.02, nx, 0, nz);
      const ao = y === 0 ? 0.72 : y >= CEIL ? 0.8 : 1;
      e[0] *= ao * 1.15; e[1] *= ao;
      ids.push(g.vert(x, y, z, nx, 0, nz, (x + z) * 1, y, y === 0 ? 0.8 : 1, e));
    }
    const w = nu + 1;
    for (let b = 0; b < ys.length - 1; b++) for (let k = 0; k < nu; k++) { const q = b * w + k; g.quad(ids[q], ids[q + 1], ids[q + w + 1], ids[q + w]); }
    // skirting board
    if (y0 === 0) {
      const ox = nx * 0.014, oz = nz * 0.014, v: number[] = [];
      for (const y of [0, 0.11]) for (const t of [0, 1]) { const x = ax + (bx - ax) * t + ox, z = az + (bz - az) * t + oz, e = bake(x + nx * 0.02, y, z + nz * 0.02, nx, 0, nz); v.push(g.vert(x, y, z, nx, 0, nz, 0.5, 0.5, 0.62, e)); }
      g.quad(v[0], v[1], v[3], v[2]);
    }
  };
  /** Solid stretch of wall between two points on a grid line; caps where it ends in the open. */
  const slab = (vert: boolean, line: number, a: number, b: number, y0: number) => {
    const y1 = CEIL;
    if (vert) {
      const x = OX + line * CELL;
      face(x + T, b, x + T, a, 1, 0, y0, y1); face(x - T, a, x - T, b, -1, 0, y0, y1);
      if (y0 === 0) { face(x - T, b, x + T, b, 0, 1, y0, y1); face(x + T, a, x - T, a, 0, -1, y0, y1); }
      ph.addBox(x, (a + b) / 2, T, (b - a) / 2, 0, y0 ? y0 : -0.5, 3.2);
    } else {
      const z = OZ + line * CELL;
      face(a, z + T, b, z + T, 0, 1, y0, y1); face(b, z - T, a, z - T, 0, -1, y0, y1);
      if (y0 === 0) { face(b, z + T, b, z - T, 1, 0, y0, y1); face(a, z - T, a, z + T, -1, 0, y0, y1); }
      ph.addBox((a + b) / 2, z, (b - a) / 2, T, 0, y0 ? y0 : -0.5, 3.2);
    }
    if (y0) { const g = geo('wall', vert ? OX + line * CELL : a, vert ? a : OZ + line * CELL), c = OX + line * CELL, d = OZ + line * CELL, e: [number, number, number] = [0.3, 0, 0]; const p = vert ? [[c - T, a], [c - T, b], [c + T, b], [c + T, a]] : [[a, d - T], [a, d + T], [b, d + T], [b, d - T]]; const q = p.map(([x, z]) => g.vert(x, y0, z, 0, -1, 0, x, z, 0.8, e)); g.quad(q[0], q[3], q[2], q[1]); }
  };
  const DW = 1.15, DH = 2.35;
  const line = (vert: boolean, n: number, get: (k: number) => number) => {
    let start = -1;
    const o = vert ? OZ : OX;
    for (let k = 0; k <= N; k++) {
      const e = k < N ? get(k) : Edge.open;
      if (e === Edge.wall) { if (start < 0) start = o + k * CELL - T; continue; }
      if (e === Edge.door) {
        const m = o + (k + 0.5) * CELL;
        if (start < 0) start = o + k * CELL - T;
        slab(vert, n, start, m - DW, 0); slab(vert, n, m - DW, m + DW, DH);
        start = m + DW;
        continue;
      }
      if (start >= 0) { slab(vert, n, start, o + k * CELL + T, 0); start = -1; }
    }
    if (start >= 0) slab(vert, n, start, o + N * CELL + T, 0);
  };
  for (let i = 0; i <= N; i++) line(true, i, (j) => (i === 0 || i === N ? Edge.wall : maze.v[i + j * (N + 1)]));
  for (let j = 0; j <= N; j++) line(false, j, (i) => (j === 0 || j === N ? Edge.wall : maze.h[i + j * N]));
  // pillars
  const hall = HALLS.find((h) => h.id === 'pillars')!;
  for (let j = hall.j0 + 1; j <= hall.j1; j++) for (let i = hall.i0 + 1; i <= hall.i1; i++) {
    const x = OX + i * CELL, z = OZ + j * CELL, q = 0.42;
    face(x - q, z + q, x + q, z + q, 0, 1, 0, CEIL); face(x + q, z + q, x + q, z - q, 1, 0, 0, CEIL); face(x + q, z - q, x - q, z - q, 0, -1, 0, CEIL); face(x - q, z - q, x - q, z + q, -1, 0, 0, CEIL);
    ph.addBox(x, z, q, q, 0, -0.5, 3.2);
  }
  // fittings: lit, dead and dying panels
  for (const l of lights) {
    const g = geo('panel', l.x, l.z), w = 0.6, d = 0.3, y = CEIL - 0.02, e: [number, number, number] = l.k ? (l.fl ? [0.1, 3.4, l.ph] : [3.4 * l.k, 0, 0]) : [0.05, 0, 0];
    const q = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => g.vert(l.x + a, y, l.z + b, 0, -1, 0, a + 0.6, b + 0.3, 1, e));
    g.quad(q[0], q[1], q[2], q[3]);
    const f = [[-w - 0.05, -d - 0.05], [w + 0.05, -d - 0.05], [w + 0.05, d + 0.05], [-w - 0.05, d + 0.05]].map(([a, b]) => g.vert(l.x + a, y + 0.01, l.z + b, 0, -1, 0, 0.02, 0.02, 0.55, [0.35, 0, 0]));
    g.quad(f[0], f[1], f[2], f[3]);
  }

  const speck = (c: CanvasRenderingContext2D, n: number, k: number, cols: string[], s: number) => { for (let i = 0; i < k; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(r() * n, r() * n, s * (0.5 + r()), s * (0.5 + r())); } };
  const paper = texture(ctx, 512, 1, (c, n) => {
    c.fillStyle = '#d6bd66'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++) { const x = (i + 0.5) * (n / 8); c.fillStyle = i % 2 ? 'rgba(150,118,40,.16)' : 'rgba(255,240,170,.13)'; c.fillRect(x - n / 16, 0, n / 8, n); }
    c.strokeStyle = 'rgba(128,98,34,.42)'; c.lineWidth = 2.2;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = (i + 0.5) * 64, y = (j + (i % 2) * 0.5) * 64; for (const s of [0, 7, 14]) { c.beginPath(); c.moveTo(x - 15 + s * 0.6, y + 20 - s); c.lineTo(x, y + 4 - s); c.lineTo(x + 15 - s * 0.6, y + 20 - s); c.stroke(); } }
    speck(c, n, 5200, ['rgba(90,64,16,.07)', 'rgba(255,246,200,.07)'], 3);
    c.fillStyle = 'rgba(110,82,26,.18)'; for (const x of [0, n / 2]) c.fillRect(x, 0, 1.5, n);
  });
  const rug = texture(ctx, 512, 1.4, (c, n) => { c.fillStyle = '#a58d4e'; c.fillRect(0, 0, n, n); speck(c, n, 26000, ['rgba(70,52,20,.3)', 'rgba(216,192,120,.26)', 'rgba(120,98,48,.3)', 'rgba(48,40,20,.16)'], 3.2); });
  const tiles = texture(ctx, 512, 1.2, (c, n) => {
    c.fillStyle = '#cfc59c'; c.fillRect(0, 0, n, n); speck(c, n, 5200, ['rgba(70,60,34,.34)', 'rgba(255,252,226,.2)', 'rgba(110,98,60,.24)'], 3);
    for (const k of [0, n / 2]) for (const v of [true, false]) { c.fillStyle = '#e6dfc0'; if (v) c.fillRect(k - 5, 0, 10, n); else c.fillRect(0, k - 5, n, 10); c.fillStyle = 'rgba(60,50,20,.5)'; for (const o of [-6, 5]) if (v) c.fillRect(k + o, 0, 1.5, n); else c.fillRect(0, k + o, n, 1.5); }
  });
  const mats: Record<Surface, THREE.Material> = { wall: baked(paper, 0.72, 1, 1.2), floor: baked(rug, 0.96, 1.15, 2.5), ceil: baked(tiles, 0.9, 1.05, 1.5), panel: baked(null, 0.4, 1) };
  const chunks: { m: THREE.Mesh; c: THREE.Vector3; r: number }[] = [];
  for (const [k, g] of geos) {
    const s = k.split('|')[0] as Surface, m = new THREE.Mesh(g.build(), mats[s]);
    m.name = `backrooms:${s}`; m.receiveShadow = s !== 'panel'; m.matrixAutoUpdate = false;
    group.add(m);
    const b = m.geometry.boundingSphere!;
    chunks.push({ m, c: b.center.clone(), r: b.radius });
  }
  // ceilings keep the camera in
  const cx0 = OX + 16 * CELL, cx1 = OX + 24 * CELL, cz0 = OZ + 6 * CELL, cz1 = OZ + 14 * CELL, far = OX + N * CELL, farZ = OZ + N * CELL;
  const lid = (x0: number, z0: number, x1: number, z1: number, y: number) => ph.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y, y + 0.5);
  lid(OX, OZ, far, cz0, CEIL); lid(OX, cz1, far, farZ, CEIL); lid(OX, cz0, cx0, cz1, CEIL); lid(cx1, cz0, far, cz1, CEIL); lid(cx0, cz0, cx1, cz1, TALL);
  for (const [x, z, hx, hz] of [[cx0, (cz0 + cz1) / 2, 0.2, 20], [cx1, (cz0 + cz1) / 2, 0.2, 20], [(cx0 + cx1) / 2, cz0, 20, 0.2], [(cx0 + cx1) / 2, cz1, 20, 0.2]]) ph.addBox(x, z, hx, hz, 0, CEIL, TALL + 0.5);

  /* ───────── the Wireframe's core ───────── */
  const voidMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uT: windTime },
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; varying vec3 vW; varying vec3 vN;
      float ln(float v){ float d=abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-min(d,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec3 a=abs(vN); vec2 p=a.y>.5?vW.xz:a.x>.5?vW.zy:vW.xy; vec2 o=vec2(a.y>.5?3000.:0.); vec2 q=p;
        float fine=max(ln(q.x*2.),ln(q.y*2.)), big=max(ln(q.x*.5),ln(q.y*.5)); float di=ln((q.x+q.y)*.5);
        float R=length(vW.xz-vec2(3000.,2950.)); float pulse=smoothstep(.9,1.,sin(R*.45-uT*2.2)); float cell=h(floor(q*.5)+floor(uT*.7));
        vec3 c=vec3(.006,.009,.016)+vec3(.05,.75,1.)*(fine*.035+big*.5+di*.16); c+=vec3(.05,.6,1.)*pulse*(big*1.6+.02);
        if(a.y>.5&&vW.y<1.){ c+=vec3(1.,.15,.75)*(smoothstep(.12,.0,abs(R-17.8))*1.6+smoothstep(.07,.0,abs(R-9.))*.9); }
        c+=step(.965,cell)*vec3(1.,.1,.7)*.22; if(a.y<.5) c+=vec3(1.,.82,.35)*smoothstep(4.6,3.,vW.y)*.16*(1.-big);
        gl_FragColor=vec4(c*1.25,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const shell = new Geo(), none: [number, number, number] = [0, 0, 0];
  const plane = (p: number[][], n: number[]) => { const q = p.map((v) => shell.vert(v[0], v[1], v[2], n[0], n[1], n[2], 0, 0, 1, none)); shell.quad(q[0], q[1], q[2], q[3]); };
  plane([[cx0, 0.01, cz0], [cx0, 0.01, cz1], [cx1, 0.01, cz1], [cx1, 0.01, cz0]], [0, 1, 0]); plane([[cx0, TALL, cz0], [cx1, TALL, cz0], [cx1, TALL, cz1], [cx0, TALL, cz1]], [0, -1, 0]);
  const e = 0.12;
  plane([[cx0 + e, CEIL, cz1], [cx0 + e, CEIL, cz0], [cx0 + e, TALL, cz0], [cx0 + e, TALL, cz1]], [1, 0, 0]); plane([[cx1 - e, CEIL, cz0], [cx1 - e, CEIL, cz1], [cx1 - e, TALL, cz1], [cx1 - e, TALL, cz0]], [-1, 0, 0]);
  plane([[cx0, CEIL, cz0 + e], [cx1, CEIL, cz0 + e], [cx1, TALL, cz0 + e], [cx0, TALL, cz0 + e]], [0, 0, 1]); plane([[cx1, CEIL, cz1 - e], [cx0, CEIL, cz1 - e], [cx0, TALL, cz1 - e], [cx1, TALL, cz1 - e]], [0, 0, -1]);
  const core = new THREE.Mesh(shell.build(), voidMat);
  core.name = 'backrooms:core';
  group.add(core);
  const wires: THREE.LineSegments[] = [];
  const wire = (g: THREE.BufferGeometry, x: number, y: number, z: number, color: number, k = 1.6) => { const m = new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })); m.position.set(x, y, z); group.add(m); wires.push(m); g.dispose(); return m; };
  const heart = wire(new THREE.IcosahedronGeometry(2.1, 1), K.x, 7, K.z, 0x38d8ff, 2.4), inner = wire(new THREE.OctahedronGeometry(1.1), K.x, 7, K.z, 0xff3fb0, 2.4);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; wire([new THREE.BoxGeometry(1, 1, 1), new THREE.TorusGeometry(0.7, 0.25, 6, 10), new THREE.ConeGeometry(0.7, 1.3, 5), new THREE.SphereGeometry(0.7, 8, 6)][i % 4], K.x + Math.sin(a) * 13, 5.6 + (i % 3) * 0.9, K.z + Math.cos(a) * 13, i % 2 ? 0x38d8ff : 0xffd34a, 1.3); }
  onTick(ctx, 'backrooms', (dt, t) => { wires.forEach((w, i) => { w.rotation.y += dt * (i % 2 ? 0.5 : -0.35); w.rotation.x += dt * 0.2; }); heart.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2)); inner.scale.setScalar(1 + 0.12 * Math.sin(t * 4.4)); }, { x: K.x, z: K.z, r: 60 });
  onTick(ctx, 'backrooms', () => { const p = ctx.camera.position; for (const q of chunks) q.m.visible = Math.hypot(p.x - q.c.x, p.z - q.c.z) < q.r + 75; core.visible = Math.hypot(p.x - K.x, p.z - K.z) < 90; for (const w of wires) w.visible = core.visible; });

  /* ───────── furniture of a place nobody furnished ───────── */
  const b = new Builder(ctx, 'backrooms');
  defineThings(b);
  const at = (x: number, z: number, yaw: number, fn: () => void) => b.at(x, z, yaw, fn, 0);
  b.define('rack', () => {
    b.box('plain', 0, 0, 0, 0.8, 2.3, 0.9, { tint: 0x17191c, bevel: 0.02 });
    for (let i = 0; i < 9; i++) { b.box('metal', 0, 0.12 + i * 0.235, 0.455, 0.7, 0.2, 0.02, { tint: 0x2f3337, bevel: 0.005 }); for (let k = 0; k < 7; k++) b.box(glow(ctx, k % 3 ? 0x39e0ff : 0xff3fb0, 3.5, 3.5, 0x101010), -0.3 + k * 0.045, 0.2 + i * 0.235, 0.468, 0.018, 0.018, 0.006, { bevel: 0 }); }
  }, { w: 0.8, h: 2.3, d: 0.9 });
  for (let i = 0; i < 24; i++) { const side = Math.floor(i / 6), q = (i % 6) - 2.5, o = Math.sign(q) * 8 + q * 3.1; if (Math.abs(o) < 5.2) continue; const [x, z, y] = side === 0 ? [o, -19, 0] : side === 1 ? [o, 19, PI] : side === 2 ? [-19, o, PI / 2] : [19, o, -PI / 2]; at(K.x + x, K.z + z, y, () => b.prop('rack', 0, 0, 0)); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) at(K.x + sx * 17.3, K.z + sz * 17.3, Math.atan2(-sx, -sz), () => { b.box('plain', 0, 0, 0, 1.6, 0.9, 0.7, { tint: 0x1b1d21, solid: true }); screen(b, 0, 1.42, 0.05, 1.3, 0.95, sx + sz * 2 + 20, { rx: -0.1 }); b.box('plain', 0, 0.9, -0.05, 1.45, 1.05, 0.12, { tint: 0x111214, rx: -0.1 }); for (let i = 0; i < 4; i++) b.tube('plain', [[-0.5 + i * 0.3, 0.5, -0.3], [-0.7 + i * 0.4, 0.05, -0.9], [-1 + i * 0.6, 0.04, -1.6]], 0.03, { tint: 0x0d0e10, smooth: 8 }); });
  b.light(K.x, 6.2, K.z, { color: 0x4fd6ff, intensity: 70, dist: 26, always: true });

  b.define('vending', () => {
    b.box('plain', 0, 0, 0, 0.95, 1.95, 0.8, { tint: 0xd8cfae, bevel: 0.03 }); b.box('plain', -0.12, 0.62, 0.395, 0.62, 1.16, 0.03, { tint: 0x14181a });
    for (let y = 0; y < 5; y++) { b.box('metal', -0.12, 0.66 + y * 0.22, 0.38, 0.6, 0.012, 0.08, { tint: 0xa0a4a6, bevel: 0 }); for (let x = 0; x < 6; x++) { b.cyl('ceramic', -0.365 + x * 0.098, 0.672 + y * 0.22, 0.415, 0.033, 0.13, { tint: 0xf3ecd8, seg: 8 }); b.cyl('ceramic', -0.365 + x * 0.098, 0.8 + y * 0.22, 0.415, 0.018, 0.025, { tint: 0xc8782a, seg: 8 }); } }
    b.box(glow(ctx, 0xfff2c4, 2.2, 2.2), -0.12, 1.73, 0.4, 0.62, 0.03, 0.03, { bevel: 0 }); b.box('plain', 0.33, 1.15, 0.41, 0.16, 0.34, 0.02, { tint: 0x2a2d2f }); b.box('plain', -0.12, 0.2, 0.41, 0.6, 0.24, 0.02, { tint: 0x1b1d1e });
    b.box(glow(ctx, 0x7fe06a, 2, 2), 0.33, 1.4, 0.425, 0.1, 0.035, 0.01, { bevel: 0 });
  }, { w: 0.95, h: 1.95, d: 0.8 });
  const vending = (x: number, z: number, yaw: number) => at(x, z, yaw, () => { b.prop('vending', 0, 0, 0); b.sign({ x: 0, y: 1.72, z: 0.4, w: 0.88, h: 0.16, res: 360, text: 'ALMOND WATER', bg: '#7a4a1c', fg: '#fff3d0', board: false, lit: true }); });
  const door = (x: number, z: number, yaw: number, tint: number, o: { lie?: boolean; sign?: string } = {}) => at(x, z, yaw, () => {
    for (const s of [-1, 1]) b.box('paint', s * 0.53, 0, 0, 0.1, 2.15, 0.16, { tint: 0xe8ddb4 }); b.box('paint', 0, 2.1, 0, 1.16, 0.1, 0.16, { tint: 0xe8ddb4 }); b.box('paint', 0, 0.01, 0, 0.95, 2.08, 0.05, { tint, grain: 'y' });
    for (const y of [0.25, 1.2]) for (const s of [-1, 1]) for (const f of [-1, 1]) b.box('paint', s * 0.21, y, f * 0.03, 0.3, 0.72, 0.015, { tint }); for (const s of [-1, 1]) b.ball(CHROME, 0.38, 1, s * 0.07, 0.035, { tint: 0xd8b25a });
    b.solidBox(0, 0, 0, 1.16, 2.2, 0.16);
    if (o.sign) b.sign({ x: 0, y: 1.5, z: 0.035, w: 0.5, h: 0.2, res: 400, text: o.sign, bg: '#efe6c4', fg: '#4a3a18', board: false });
  });
  // the way out
  at(X.x, X.z - 3.4, 0, () => {
    b.box('plain', 0, 0, -0.2, 2.1, 2.75, 0.3, { tint: 0xd8cfae, solid: true }); b.box('paint', 0, 0.02, 0, 1.3, 2.15, 0.08, { tint: 0x2f6a46, grain: 'y' }); for (const s of [-1, 1]) b.box('metal', s * 0.72, 0, 0, 0.12, 2.25, 0.16, { tint: 0xb8b8b0 }); b.box('metal', 0, 2.17, 0, 1.56, 0.12, 0.16, { tint: 0xb8b8b0 });
    b.box(CHROME, 0, 0.95, 0.09, 1.1, 0.07, 0.07, { tint: 0xd0d4d6 }); b.box(glow(ctx, 0xfffbe0, 3, 3), 0, 0.005, 0.1, 1.25, 0.02, 0.05, { bevel: 0 });
    b.sign({ x: 0, y: 2.34, z: 0.06, w: 0.95, h: 0.34, res: 300, text: 'EXIT', bg: '#0d4a24', fg: '#9dffb4', board: 'plain', lit: true });
    b.light(0, 2.2, 1.2, { color: 0x6dffa0, intensity: 14, dist: 9, always: true }); decalMat(b, 0, 1.4, 1.2, 0.8);
  });
  // party room
  const P = HALLS.find((h) => h.id === 'party')!, px = OX + ((P.i0 + P.i1 + 1) / 2) * CELL, pz = OZ + ((P.j0 + P.j1 + 1) / 2) * CELL;
  at(px, pz, 0, () => {
    b.prop('table', 0, 0, 0, { scale: [1.5, 1, 1.1] }); b.sheet('cloth', 20, 1, (u, v) => [(u - 0.5) * 2.5, 0.785 - v * 0.3, -0.49 - v * 0.01 * Math.sin(u * 60)], { tint: 0xe8d8d8, back: true }); b.sheet('cloth', 20, 1, (u, v) => [(u - 0.5) * 2.5, 0.485 + v * 0.3, 0.49 + 0.01 * Math.sin(u * 60)], { tint: 0xe8d8d8, back: true });
    b.cyl('ceramic', 0, 0.78, 0, 0.26, 0.2, { tint: 0xf6ead2 }); b.cyl('ceramic', 0, 0.98, 0, 0.17, 0.14, { tint: 0xf0b8c0 }); b.ball(glow(ctx, 0xffa63d, 9, 9, 0xffe0a0), 0, 1.24, 0, 0.02, { sy: 2 }); b.cyl('ceramic', 0, 1.12, 0, 0.012, 0.1, { tint: 0xffffff });
    for (let i = 0; i < 8; i++) b.local((i % 4) * 0.62 - 0.93, 0, i < 4 ? -1 : 1, i < 4 ? 0 : PI, () => { b.prop('chair', 0, 0, 0); b.cyl('fabric', 0, 0.5, 0, 0.001, 0.001); }); for (let i = 0; i < 8; i++) { b.prop('plate', (i % 4) * 0.62 - 0.93, 0.785, i < 4 ? -0.34 : 0.34); b.cyl('plain', (i % 4) * 0.62 - 0.8, 0.785, i < 4 ? -0.3 : 0.3, 0.07, 0.2, { r2: 0, tint: [0xd8443a, 0x3f7fc0, 0xe8b830][i % 3], seg: 10 }); }
    b.bunting([-9.6, 2.75, -9.6], [9.6, 2.75, 9.6], 0.6); b.bunting([9.6, 2.75, -9.6], [-9.6, 2.75, 9.6], 0.6);
    b.sign({ x: 0, y: 1.55, z: -9.84, w: 5, h: 0.8, text: 'HAPPY BIRTHDAY _______', sub: 'we have been expecting you since 1998', bg: '#efe2b8', fg: '#b03a2e', board: false });
    b.light(0, 2.2, 0, { color: 0xffb060, intensity: 20, dist: 11, flicker: 0.6, always: true });
    // one balloon that never quite sinks
    const bal = b.moving(3.2, 0, -2.4, 0, () => { b.ball({ id: 'plain', roughness: 0.18, metalness: 0 }, 0, 1.75, 0, 0.19, { sy: 1.18, tint: 0xd02a22, seg: 20 }); b.cyl('plain', 0, 1.5, 0, 0.03, 0.03, { r2: 0.01, tint: 0xd02a22 }); b.tube('plain', [[0, 1.5, 0], [0.04, 1, 0.02], [-0.03, 0.5, 0], [0.02, 0.05, 0.03]], 0.004, { tint: 0xf0f0f0, smooth: 12, seg: 4 }); });
    b.tick((_d, t) => { bal.position.set(Math.sin(t * 0.21) * 1.2, 0.12 + Math.sin(t * 0.7) * 0.09, Math.cos(t * 0.17) * 1.1); bal.rotation.z = Math.sin(t * 0.9) * 0.05; }, 40);
  });
  // flooded room
  const F = HALLS.find((h) => h.id === 'flood')!, fx = OX + ((F.i0 + F.i1 + 1) / 2) * CELL, fz = OZ + ((F.j0 + F.j1 + 1) / 2) * CELL, fw = (F.i1 - F.i0 + 1) * CELL, fd = (F.j1 - F.j0 + 1) * CELL;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(fw + 1, fd + 1, 48, 40).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3a1c, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.72, envMapIntensity: 1.6 }));
  water.material.onBeforeCompile = (sh) => { sh.uniforms.uWt = windTime; sh.fragmentShader = 'uniform float uWt;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec3 p = -vViewPosition; vec2 q = vec2(p.x + p.z, p.y * 3. - p.z); normal = normalize(normal + .035 * vec3(sin(q.x*5.+uWt*1.4)+sin(q.y*7.-uWt), 0., cos(q.y*6.+uWt*1.1)+cos(q.x*8.-uWt*1.7))); }'); };
  water.position.set(fx, 0.14, fz); water.receiveShadow = true; water.name = 'backrooms:water';
  group.add(water);
  at(fx, fz, 0, () => {
    b.prop('chair', -3, 0.02, 2, { rz: 1.5, yaw: 0.6 }); b.prop('chair', 4.4, 0.05, -3.1, { rx: -1.4 }); b.prop('bucket', 1.5, 0.05, 0.5); b.prop('rowboat', -7, 0.05, -4, { yaw: 1.2 }); b.prop('cone', 8, 0, 6); b.prop('cone', 9, 0, 5);
    b.ball({ id: 'plain', roughness: 0.3 }, 6.2, 0.2, 3, 0.16, { tint: 0xf0c020 }); b.ball({ id: 'plain', roughness: 0.3 }, 6.3, 0.38, 3.02, 0.09, { tint: 0xf0c020 }); b.cyl('plain', 6.42, 0.35, 3.03, 0.03, 0.06, { rz: -1.5, r2: 0.01, tint: 0xe8702a });
    b.tube('rust', [[-12, 2.8, -6], [0, 2.8, -6], [0, 2.8, 8], [12, 2.8, 8]], 0.07, { tint: 0x9a7a5a }); for (let i = 0; i < 5; i++) b.cyl('plain', -2 + i * 0.02, 0.2 + i * 0.5, -6, 0.006, 0.42, { tint: 0xa8b0a0, seg: 4 });
    b.sign({ x: -fw / 2 + 0.16, y: 1.4, z: 2, yaw: PI / 2, w: 0.9, h: 0.5, text: 'NO LIFEGUARD\nNO LIFE', bg: '#efe6c4', fg: '#7a2c1c' });
  });
  // the chair room: a great many chairs, facing one chair
  const C = HALLS.find((h) => h.id === 'chairs')!, qx = OX + ((C.i0 + C.i1 + 1) / 2) * CELL, qz = OZ + ((C.j0 + C.j1 + 1) / 2) * CELL;
  at(qx, qz, 0, () => { b.prop('chair', 0, 0, -6, { tint: 0xd05a3a }); for (let i = 0; i < 7; i++) for (let k = 0; k < 6; k++) b.prop('chair', -6 + i * 2, 0, -1 + k * 1.5, { yaw: PI + b.rnd(-0.1, 0.1), solid: 'soft' }); });
  // the office
  const O = HALLS.find((h) => h.id === 'office')!, ox = OX + ((O.i0 + O.i1 + 1) / 2) * CELL, oz = OZ + ((O.j0 + O.j1 + 1) / 2) * CELL;
  b.define('cubicle', () => {
    b.box('fabric', 0, 0, -1.1, 2.3, 1.45, 0.07, { tint: 0x9a9468 }); b.box('fabric', -1.12, 0, -0.1, 0.07, 1.45, 2, { tint: 0x9a9468 }); b.box('metal', 0, 1.45, -1.1, 2.34, 0.04, 0.09, { tint: 0xb8b4a4 }); b.box('plain', 0, 0.72, -0.7, 2.1, 0.04, 0.72, { tint: 0xcabf98 }); for (const x of [-1, 1]) b.box('metal', x * 0.98, 0, -0.7, 0.05, 0.72, 0.66, { tint: 0x8a877c });
    b.box('plain', 0.1, 0.76, -0.85, 0.44, 0.05, 0.36, { tint: 0xc8c0a0 }); b.box('plain', 0.1, 0.82, -0.86, 0.44, 0.38, 0.38, { tint: 0xc8c0a0, bevel: 0.04 }); b.box('plain', 0.1, 0.76, -0.5, 0.44, 0.025, 0.15, { tint: 0xbdb594 });
    b.box('plain', -0.7, 0.76, -0.75, 0.24, 0.12, 0.3, { tint: 0xf2eede }); b.prop('mug', 0.6, 0.76, -0.6);
  }, null);
  at(ox, oz, 0, () => { for (let i = 0; i < 12; i++) { const x = (i % 4) * 5 - 7.5, z = Math.floor(i / 4) * 5 - 5; b.local(x, 0, z, 0, () => { b.prop('cubicle', 0, 0, 0); b.solidBox(0, 0, -0.75, 2.3, 1.45, 0.75); b.solidBox(-1.12, 0, -0.1, 0.1, 1.45, 2); screen(b, 0.1, 1.02, -0.665, 0.34, 0.26, i === 5 ? 21 : 40 + i); if (i % 3) b.prop('chair', 0.1, 0, 0.1, { yaw: PI + b.rnd(-0.7, 0.7), solid: 'soft' }); }); } b.sign({ x: 0, y: 1.9, z: -oz + OZ + O.j0 * CELL + 0.16, w: 4.5, h: 0.55, text: 'DAYS SINCE LAST EXIT: 9,731', bg: '#efe6c4', fg: '#5a4418', board: false }); });

  // scattered oddities in ordinary cells
  const free: [number, number][] = [];
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) if (maze.hall[i + j * N] < 0 && Math.hypot(i - 19.5, j - 27) > 2.5) free.push([i, j]);
  const wallOf = (i: number, j: number): number | null => (maze.h[i + j * N] === 1 ? 0 : maze.v[i + j * (N + 1)] === 1 ? PI / 2 : maze.h[i + (j + 1) * N] === 1 ? PI : maze.v[i + 1 + j * (N + 1)] === 1 ? -PI / 2 : null);
  const cell = () => free.splice(Math.floor(r() * free.length), 1)[0];
  const against = (fn: (i: number) => void, i: number, off: number) => { for (let t = 0; t < 30; t++) { const c = cell(), y = wallOf(c[0], c[1]); if (y === null) continue; const x = OX + (c[0] + 0.5) * CELL, z = OZ + (c[1] + 0.5) * CELL; at(x - Math.sin(y) * (2.39 - off), z - Math.cos(y) * (2.39 - off), y, () => fn(i)); return; } };
  for (let i = 0; i < 7; i++) against(() => { b.prop('vending', 0, 0, 0); b.sign({ x: 0, y: 1.72, z: 0.4, w: 0.88, h: 0.16, res: 360, text: 'ALMOND WATER', bg: '#7a4a1c', fg: '#fff3d0', board: false, lit: true }); b.light(0, 1.6, 1.1, { color: 0xffe8b0, intensity: 7, dist: 6, always: true }); }, i, 0.42);
  vending(E.x + 9.4, E.z - 4, -PI / 2);
  for (let i = 0; i < 16; i++) { const c = cell(), a = r() * TAU; at(OX + (c[0] + 0.5) * CELL, OZ + (c[1] + 0.5) * CELL, a, () => { if (i % 4 === 3) { b.prop('chair', 0, 0, 0); b.prop('chair', 0.03, 0.47, 0.02, { yaw: 0.5, solid: false }); b.prop('chair', -0.02, 0.94, 0, { yaw: 1.3, solid: false }); } else b.prop('chair', 0, 0, 0, { yaw: 0, rz: i % 5 === 1 ? 1.5 : 0 }); }); }
  const notes = ['DO NOT\nRUN', 'ROOM 2\n← → ↑ ↓', 'THE HUM\nIS NORMAL', 'KIOFF WAS HERE\n(by accident)', 'WET CARPET\nAPPROX. ALWAYS', 'A.B.H. ate\nthe doughnut', 'You are here.\nSorry.', 'IT HEARS\nWASD'];
  notes.forEach((t, i) => against(() => b.sign({ x: 0, y: 1.35, z: -0.07, w: 0.62, h: 0.46, res: 320, rz: b.rnd(-0.06, 0.06), text: t, bg: '#f2ecd6', fg: '#3c3216', font: '"Comic Sans MS", "Segoe Print", cursive', board: false }), i, 0.05));
  for (let i = 0; i < 9; i++) against(() => { b.box('paint', 0, 0, -0.06, 0.95, 2.08, 0.05, { tint: [0x8a5a34, 0x6f6a48, 0x4f6a78][i % 3], grain: 'y' }); for (const s of [-1, 1]) b.box('paint', s * 0.53, 0, -0.05, 0.1, 2.15, 0.1, { tint: 0xe8ddb4 }); b.box('paint', 0, 2.1, -0.05, 1.16, 0.1, 0.1, { tint: 0xe8ddb4 }); b.ball(CHROME, i % 4 === 1 ? 0 : 0.38, i % 4 === 1 ? 1.8 : 1, 0, 0.035, { tint: 0xd8b25a }); if (i % 3 === 2) b.sign({ x: 0, y: 1.5, z: -0.045, w: 0.5, h: 0.16, res: 400, text: ['STAFF ONLY', 'NOT A DOOR', 'PULL (LOL)'][Math.floor(i / 3)], bg: '#efe6c4', fg: '#4a3a18', board: false }); }, i, 0);
  for (let i = 0; i < 4; i++) { const c = cell(); door(OX + (c[0] + 0.5) * CELL, OZ + (c[1] + 0.5) * CELL, r() * 3, [0x8a5a34, 0xb03a2e, 0x4f6a78, 0xe8ddb4][i], { sign: ['ALLEN', 'MAYBE', 'NO', 'DOOR'][i] }); }
  for (let i = 0; i < 8; i++) against(() => { for (let k = 0; k < 1 + (i % 3); k++) { b.box('metal', k * 0.5, 0, 0.3, 0.46, 1.32, 0.6, { tint: 0x8c8a6c, solid: true, bevel: 0.01 }); for (let y = 0; y < 4; y++) { b.box('metal', k * 0.5, 0.04 + y * 0.32, 0.61, 0.42, 0.3, 0.015, { tint: 0x9c9a7a }); b.box(CHROME, k * 0.5, 0.22 + y * 0.32, 0.63, 0.12, 0.02, 0.02, { tint: 0xc8c8c0 }); } } }, i, 0);
  for (let i = 0; i < 10; i++) { const c = cell(); at(OX + (c[0] + r()) * CELL, OZ + (c[1] + r()) * CELL, 0, () => b.noShadow(() => blob(b, { id: 'plain', roughness: 0.12 }, 0, 0.004, 0, 0.7 + r() * 0.9, 0.006, 0x4a3f20, i))); }
  { const c = cell(); at(OX + (c[0] + 0.5) * CELL, OZ + (c[1] + 0.5) * CELL, 1, () => { b.prop('trolley', 0, 0, 0); }); }
  { const c = cell(); at(OX + (c[0] + 0.5) * CELL, OZ + (c[1] + 0.5) * CELL, 1, () => { b.prop('ladder', 0, 0, 0, { rx: -0.12 }); b.box('plain', 0, 2.985, -0.3, 1.1, 0.02, 1.1, { tint: 0x080806 }); }); }
  b.finish();
  void label;
}
/** Worn mat in front of a door. */
function decalMat(b: Builder, x: number, z: number, w: number, d: number) { b.box('carpet', x, 0, z, w, 0.02, d, { tint: 0x6a6a58 }); }
