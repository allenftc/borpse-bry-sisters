/**
 * Trees and shrubs for the whole overworld, instanced per 120 m cell with a near and a far model.
 * Geometry and textures are the world module's (plants.ts, rpg/world/veg_*.webp); this only scatters and draws them.
 * Region builders can queue their own with plant(); buildForest() runs once, after every region is built.
 */
import * as THREE from 'three';
import { ANCHORS, ARENAS, CAMPS, WORLD_HALF, REGIONS } from '../core/layout';
import type { Ctx } from '../core/types';
import { biomeWeights, heightAt, isClear, onPad, roadDistAt, waterLevelAt } from '../world/field';
import { loadImage, makeArray } from '../world/materials';
import { LAYER_COUNT, MAKE } from '../world/plants';
import { onGlobalTick, windTime } from './kit/anim';

export type Kind = 'oak' | 'maple' | 'autumnMaple' | 'birch' | 'goldenBirch' | 'apple' | 'pine' | 'fir' | 'dead' | 'palm' | 'cypress' | 'bush' | 'berryBush' | 'fern' | 'reeds' | 'dryGrass' | 'stump' | 'log';
interface Plant { kind: Kind; x: number; z: number; s: number; yaw: number }
const TRUNK: Partial<Record<Kind, number>> = { oak: 0.42, maple: 0.34, autumnMaple: 0.34, birch: 0.2, goldenBirch: 0.2, apple: 0.2, pine: 0.34, fir: 0.38, dead: 0.25, palm: 0.25, cypress: 0.4, stump: 0.45 };
const SMALL = new Set<Kind>(['bush', 'berryBush', 'fern', 'reeds', 'dryGrass', 'stump', 'log']);
const CELL = 120;

const queued = new WeakMap<Ctx, Plant[]>();
export function plant(ctx: Ctx, kind: Kind, x: number, z: number, s = 1, yaw = (x * 7.31 + z * 3.17) % 6.28) {
  let q = queued.get(ctx);
  if (!q) queued.set(ctx, (q = []));
  q.push({ kind, x, z, s, yaw });
}

let seed = 91;
const rnd = (a = 0, b = 1) => { seed = (seed * 48271) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const pick = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length) % l.length];

const MIX: Record<string, { p: number; kinds: Kind[]; under?: Kind[] }> = {
  folkvalley: { p: 0.75, kinds: ['pine', 'pine', 'fir', 'oak', 'birch'], under: ['fern', 'fern', 'bush', 'stump', 'log'] },
  troutlake: { p: 0.4, kinds: ['pine', 'birch', 'goldenBirch', 'cypress', 'maple'], under: ['reeds', 'bush', 'fern'] },
  farm: { p: 0.22, kinds: ['oak', 'maple', 'birch'], under: ['bush', 'berryBush'] },
  puyallup: { p: 0.14, kinds: ['oak', 'autumnMaple', 'maple'], under: ['bush', 'dryGrass'] },
  arcade: { p: 0.08, kinds: ['oak', 'dead', 'birch'], under: ['dryGrass', 'bush'] },
  gened: { p: 0.12, kinds: ['oak', 'maple', 'cypress'], under: ['bush'] },
  kebab: { p: 0.06, kinds: ['palm', 'palm', 'cypress'], under: ['dryGrass'] },
  wilds: { p: 0.05, kinds: ['oak', 'pine', 'maple', 'birch'], under: ['bush', 'dryGrass', 'fern'] },
};

function regionOf(x: number, z: number) {
  let id = 'wilds', best = 1;
  for (const r of REGIONS) { const k = Math.hypot(x - r.x, z - r.z) / r.r; if (k < best) { best = k; id = r.id; } }
  return id;
}

function scatter(ctx: Ctx, out: Plant[]) {
  const keep = [...Object.values(ANCHORS).map((a) => ({ x: a.x, z: a.z, r: 7 })), ...Object.values(ARENAS).map((a) => ({ x: a.x, z: a.z, r: a.r + 5 })), ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: c.r * 0.7 }))];
  const free = (x: number, z: number, pad: number) => waterLevelAt(x, z) === null && !isClear(x, z, pad) && !onPad(x, z, 1) && roadDistAt(x, z) > pad + 1.5
    && !keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r) && !ctx.physics.near(x, z, pad).some((c) => c.y1 > heightAt(x, z) + 0.2);
  const E = WORLD_HALF - 20, S = 9;
  for (let gx = -E; gx < E; gx += S) for (let gz = -E; gz < E; gz += S) {
    const x = gx + rnd(0, S), z = gz + rnd(0, S), mix = MIX[regionOf(x, z)], w = biomeWeights(x, z);
    const p = Math.max(mix.p * (1 - w.desert * 0.9), w.forest * 0.55);
    const roll = rnd();
    if (roll > p + 0.08 || !free(x, z, 2.4)) continue;
    if (roll < p) out.push({ kind: w.desert > 0.6 ? pick(['palm', 'dead'] as const) : pick(mix.kinds), x, z, s: rnd(0.8, 1.25), yaw: rnd(0, 6.28) });
    else if (mix.under) out.push({ kind: pick(mix.under), x, z, s: rnd(0.8, 1.4), yaw: rnd(0, 6.28) });
    if (mix.under && rnd() < p * 0.7) { const ux = x + rnd(-4, 4), uz = z + rnd(-4, 4); if (free(ux, uz, 1)) out.push({ kind: pick(mix.under), x: ux, z: uz, s: rnd(0.7, 1.3), yaw: rnd(0, 6.28) }); }
  }
}

async function foliage(ctx: Ctx) {
  const size = ctx.quality === 'low' || ctx.quality === 'medium' ? 256 : 512;
  const src = await Promise.all([loadImage('veg_c'), loadImage('veg_d')]);
  const tex = makeArray(size, LAYER_COUNT, (c, l, s) => c.drawImage(src[s], 0, -l * size, size, size * LAYER_COUNT), 2, (out, o, px, i) => {
    out[o] = px[0][i]; out[o + 1] = px[0][i + 1]; out[o + 2] = px[0][i + 2]; out[o + 3] = px[1][i + 2];
  }, true);
  const patch = (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.uniforms.uVeg = { value: tex };
    s.uniforms.uWindT = windTime;
    s.vertexShader = 'attribute vec4 aPlant; varying vec4 vPlant; varying vec2 vLeaf; uniform float uWindT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlant = aPlant; vLeaf = uv;
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        transformed.xz += aPlant.z * 0.16 * vec2(sin(uWindT * 1.1 + ph), cos(uWindT * 0.9 + ph));
        transformed += aPlant.w * 0.035 * sin(uWindT * 4.0 + ph + position.x * 3.0 + position.y * 2.0);
      #endif`);
    s.fragmentShader = 'uniform highp sampler2DArray uVeg; varying vec4 vPlant; varying vec2 vLeaf;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec4 leaf = texture(uVeg, vec3(vLeaf, floor(vPlant.x + 0.5)));
      if (vPlant.x > 3.5 && leaf.a < 0.38) discard;
      diffuseColor.rgb *= leaf.rgb * vPlant.y;`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 });
  mat.defines = { BB_FOLIAGE: '0.55' };
  mat.onBeforeCompile = patch;
  mat.customProgramCacheKey = () => 'bb-forest';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => {
    patch(s as THREE.WebGLProgramParametersWithUniforms);
  };
  depth.customProgramCacheKey = () => 'bb-forest-depth';
  return { mat, depth };
}

export async function buildForest(ctx: Ctx): Promise<void> {
  const list = [...(queued.get(ctx) ?? [])];
  seed = 91;
  scatter(ctx, list);
  const { mat, depth } = await foliage(ctx);
  const root = new THREE.Group();
  root.name = 'forest';
  ctx.scene.add(root);
  const geos = new Map<string, THREE.BufferGeometry>();
  const geo = (kind: Kind, v: number, lod: 0 | 1) => {
    const k = `${kind}|${v}|${lod}`;
    let g = geos.get(k);
    if (!g) geos.set(k, (g = MAKE[kind].make(v, lod)));
    return g;
  };
  interface Cell { x: number; z: number; near: THREE.Group; far: THREE.Group }
  const cells = new Map<string, { cell: Cell; by: Map<string, Plant[]> }>();
  for (const p of list) {
    const i = Math.floor(p.x / CELL), j = Math.floor(p.z / CELL), key = `${i},${j}`;
    let c = cells.get(key);
    if (!c) cells.set(key, (c = { cell: { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, near: new THREE.Group(), far: new THREE.Group() }, by: new Map() }));
    // two variants at most per cell keeps the draw calls down
    const v = MAKE[p.kind].variants > 1 ? (((i + j) % 2) + 2) % 2 : 0, k = `${p.kind}|${v}`;
    let l = c.by.get(k);
    if (!l) c.by.set(k, (l = []));
    l.push(p);
    const r = TRUNK[p.kind];
    if (r) { const y = heightAt(p.x, p.z); ctx.physics.addCylinder(p.x, p.z, r * p.s, y - 0.5, y + 4, { soft: true }); }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const { cell, by } of cells.values()) {
    for (const [k, plants] of by) {
      const [kind, v] = k.split('|') as [Kind, string];
      for (const lod of [0, 1] as const) {
        const small = SMALL.has(kind);
        if (small && lod === 1) continue;
        const im = new THREE.InstancedMesh(geo(kind, Number(v), lod), mat, plants.length);
        plants.forEach((p, n) => im.setMatrixAt(n, m.compose(at.set(p.x, heightAt(p.x, p.z) - 0.08, p.z), q.setFromAxisAngle(up, p.yaw), sc.setScalar(p.s))));
        im.castShadow = lod === 0 && !small;
        im.receiveShadow = lod === 0;
        im.customDepthMaterial = depth;
        im.computeBoundingSphere();
        (lod === 0 ? cell.near : cell.far).add(im);
      }
    }
    root.add(cell.near, cell.far);
  }
  const NEAR = ctx.quality === 'low' ? 60 : 95, FAR = ctx.quality === 'low' ? 300 : 460;
  onGlobalTick(ctx, () => {
    const cam = ctx.camera.position;
    root.visible = cam.x < 2000;
    if (!root.visible) return;
    for (const { cell } of cells.values()) {
      const d = Math.hypot(Math.max(0, Math.abs(cam.x - cell.x) - CELL / 2), Math.max(0, Math.abs(cam.z - cell.z) - CELL / 2));
      cell.near.visible = d < NEAR;
      cell.far.visible = d >= NEAR && d < FAR;
    }
  });
}
