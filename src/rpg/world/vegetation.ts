/**
 * Trees, shrubs, ground cover and rocks for the whole overworld. One instanced draw per model and level of detail,
 * refilled from a 64 m grid as the camera moves: full models close up, light ones in the middle distance and a single
 * draw of baked impostors beyond. Region builders place through `world.placeTree`; the rest is scattered here.
 */
import * as THREE from 'three';
import { ANCHORS, ARENAS, CAMPS, LAKE, REGIONS, WORLD_HALF } from '../core/layout';
import type { Ctx, Quality } from '../core/types';
import { biomeWeights, heightAt, isClear, onPad, RIVER_PATH, roadDistAt, surfAt, waterLevelAt } from './field';
import { G } from './globals';
import { loadImage, makeArray } from './materials';
import { rng } from './noise';
import { LAYER_COUNT, MAKE, rockGeometry } from './plants';
import { groundTex } from './terrain';

const TREES = ['oak', 'maple', 'autumnMaple', 'birch', 'goldenBirch', 'apple', 'pine', 'fir', 'dead', 'palm', 'cypress'] as const;
const SMALL = ['bush', 'berryBush', 'fern', 'reeds', 'dryGrass', 'daisy', 'buttercup', 'lupin', 'poppy', 'mushroom', 'redcap', 'stump', 'log'] as const;
const ROCKS = ['rock', 'mossrock', 'boulder'] as const;
/** Ids accepted by `world.placeTree` ('conifer' is an alias for pine and fir). */
export const TREE_KINDS: readonly string[] = [...TREES, ...SMALL, ...ROCKS, 'conifer'];

const TRUNK: Record<string, number> = { oak: 0.42, maple: 0.34, autumnMaple: 0.34, birch: 0.2, goldenBirch: 0.2, apple: 0.2, pine: 0.34, fir: 0.38, dead: 0.25, palm: 0.25, cypress: 0.4, stump: 0.45 };
interface Plant { kind: string; x: number; z: number; s: number; yaw: number }

const queued = new WeakMap<Ctx, Plant[]>();
/** Queue a plant; only useful while regions are being built. */
export function plant(ctx: Ctx, kind: string, x: number, z: number, s = 1, yaw = (x * 7.31 + z * 3.17) % 6.28) {
  let q = queued.get(ctx);
  if (!q) queued.set(ctx, (q = []));
  q.push({ kind, x, z, s, yaw });
}

const MIX: Record<string, { p: number; kinds: string[]; under: string[] }> = {
  folkvalley: { p: 0.8, kinds: ['pine', 'pine', 'fir', 'fir', 'oak', 'birch'], under: ['fern', 'fern', 'fern', 'bush', 'stump', 'log', 'mushroom', 'mossrock', 'redcap'] },
  troutlake: { p: 0.4, kinds: ['pine', 'birch', 'goldenBirch', 'cypress', 'maple'], under: ['bush', 'fern', 'rock'] },
  farm: { p: 0.2, kinds: ['oak', 'maple', 'birch'], under: ['bush', 'berryBush'] },
  puyallup: { p: 0.15, kinds: ['oak', 'autumnMaple', 'maple'], under: ['bush', 'dryGrass'] },
  arcade: { p: 0.08, kinds: ['oak', 'dead', 'birch'], under: ['dryGrass', 'bush'] },
  gened: { p: 0.12, kinds: ['oak', 'maple', 'cypress'], under: ['bush'] },
  kebab: { p: 0.05, kinds: ['palm', 'palm', 'dead'], under: ['dryGrass', 'rock'] },
  wilds: { p: 0.07, kinds: ['oak', 'pine', 'maple', 'birch'], under: ['bush', 'dryGrass', 'fern', 'rock'] },
};
function regionOf(x: number, z: number) {
  let id = 'wilds', best = 1;
  for (const r of REGIONS) { const k = Math.hypot(x - r.x, z - r.z) / r.r; if (k < best) { best = k; id = r.id; } }
  return id;
}

function scatter(ctx: Ctx, out: Plant[]) {
  const r = rng(91);
  const rnd = (a = 0, b = 1) => a + r() * (b - a);
  const pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length) % l.length];
  const keep = [...Object.values(ANCHORS).map((a) => ({ x: a.x, z: a.z, r: 7 })), ...Object.values(ARENAS).map((a) => ({ x: a.x, z: a.z, r: a.r + 4 })), ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: c.r * 0.7 }))];
  const walled = (x: number, z: number) => Math.abs(x - 40) < 140 && Math.abs(z + 520) < 120;
  const open = (x: number, z: number, pad: number) => !isClear(x, z, pad) && roadDistAt(x, z) > pad + 1.6 && !walled(x, z)
    && !keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + pad * 0.5) && !ctx.physics.near(x, z, pad).some((c) => c.y1 > heightAt(x, z) + 0.2);
  const free = (x: number, z: number, pad: number) => waterLevelAt(x, z) === null && !onPad(x, z, 1) && open(x, z, pad);
  const add = (kind: string, x: number, z: number, s: number) => out.push({ kind, x, z, s, yaw: rnd(0, 6.28) });
  const E = WORLD_HALF + 60;
  // trees and undergrowth
  const S = 7.5;
  for (let gx = -E; gx < E; gx += S) for (let gz = -E; gz < E; gz += S) {
    const x = gx + rnd(0, S), z = gz + rnd(0, S), mix = MIX[regionOf(x, z)], w = biomeWeights(x, z);
    const p = Math.max(mix.p * (1 - w.desert * 0.9) * 0.7, w.forest * 0.6), roll = r();
    if (roll > p + 0.12) continue;
    if (!free(x, z, 2)) continue;
    const dense = w.forest > 0.4;
    if (roll < p) add(w.desert > 0.6 ? pick(['palm', 'dead'] as const) : pick(mix.kinds), x, z, rnd(0.8, 1.3));
    else add(pick(mix.under), x, z, rnd(0.8, 1.35));
    for (let k = 0; k < (dense ? 2 : 1); k++) {
      if (r() > p * 0.8) continue;
      const ux = x + rnd(-4, 4), uz = z + rnd(-4, 4);
      if (free(ux, uz, 0.8)) add(pick(mix.under), ux, uz, rnd(0.7, 1.3));
    }
  }
  // forest floor: a close carpet of young ferns, moss stones and toadstools
  const floor = ['fern', 'fern', 'fern', 'fern', 'fern', 'fern', 'mushroom', 'mossrock', 'redcap', 'bush'] as const;
  const U = 3.4;
  for (let gx = -WORLD_HALF; gx < WORLD_HALF; gx += U) for (let gz = -WORLD_HALF; gz < WORLD_HALF; gz += U) {
    const x = gx + rnd(0, U), z = gz + rnd(0, U);
    if (biomeWeights(x, z).forest < 0.45 || r() > 0.55 || !free(x, z, 0.5)) continue;
    const kind = pick(floor);
    add(kind, x, z, kind === 'fern' ? rnd(0.3, 0.65) : kind === 'mossrock' ? rnd(0.2, 0.45) : rnd(0.35, 0.7));
  }
  // meadow flowers in drifts
  const F = 13, flowers = ['daisy', 'buttercup', 'lupin', 'poppy'] as const;
  for (let gx = -WORLD_HALF; gx < WORLD_HALF; gx += F) for (let gz = -WORLD_HALF; gz < WORLD_HALF; gz += F) {
    const x = gx + rnd(0, F), z = gz + rnd(0, F);
    if (r() > 0.42 || surfAt(3, x, z) < 0.6) continue;
    const kind = pick(flowers), n = 3 + Math.floor(r() * 7);
    for (let i = 0; i < n; i++) { const ux = x + rnd(-2.8, 2.8), uz = z + rnd(-2.8, 2.8); if (surfAt(3, ux, uz) > 0.5 && !isClear(ux, uz, 0.4)) add(kind, ux, uz, rnd(0.65, 1.1)); }
  }
  // reeds and stones along the water's edge
  const bank = (x: number, z: number, level: number) => {
    const d = level - heightAt(x, z);
    if (d < -0.5 || d > 0.55 || !open(x, z, 0.8)) return;
    if (r() < 0.16) add('mossrock', x, z, rnd(0.35, 1.1));
    else for (let i = 0; i < 3; i++) add('reeds', x + rnd(-1, 1), z + rnd(-1, 1), rnd(0.55, 1));
  };
  for (let i = 0; i < 2600; i++) {
    const a = rnd(0, 6.283), d = LAKE.r + rnd(-14, 10);
    if (r() < 0.6) bank(LAKE.x + Math.cos(a) * d, LAKE.z + Math.sin(a) * d, LAKE.level);
  }
  for (const [px, pz, lv] of RIVER_PATH) if (Math.abs(pz) < WORLD_HALF + 100) for (let i = 0; i < 9; i++) bank(px + rnd(4, 11) * (r() < 0.5 ? -1 : 1), pz + rnd(-3, 3), lv);
  // boulders on the hills
  for (let i = 0; i < 2200; i++) {
    const x = rnd(-E, E), z = rnd(-E, E);
    if (!free(x, z, 2.5)) continue;
    const rough = Math.abs(heightAt(x + 3, z) - heightAt(x - 3, z)) + Math.abs(heightAt(x, z + 3) - heightAt(x, z - 3));
    if (rough < 1.6 && r() < 0.75) continue;
    add(biomeWeights(x, z).forest > 0.4 ? 'mossrock' : 'rock', x, z, rnd(0.6, 1.8));
    if (r() < 0.12) add('boulder', x + rnd(2, 4), z + rnd(-3, 3), rnd(0.8, 1.4));
  }
}

async function foliageMaterials(quality: Quality, time: { value: number }) {
  const size = quality === 'low' || quality === 'medium' ? 256 : 512;
  const src = await Promise.all([loadImage('veg_c'), loadImage('veg_d')]);
  const tex = makeArray(size, LAYER_COUNT, (c, l, s) => c.drawImage(src[s], 0, -l * size, size, size * LAYER_COUNT), 2, (out, o, px, i) => {
    out[o] = px[0][i]; out[o + 1] = px[0][i + 1]; out[o + 2] = px[0][i + 2]; out[o + 3] = px[1][i + 2];
  }, true);
  const patch = (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.uniforms.uVeg = { value: tex };
    s.uniforms.uWindT = time;
    s.uniforms.bbWind = G.bbWind;
    s.vertexShader = 'attribute vec4 aPlant; varying vec4 vPlant; varying vec2 vLeaf; uniform float uWindT; uniform vec4 bbWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlant = aPlant; vLeaf = uv;
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        transformed.xz += aPlant.z * 0.16 * ( 0.4 + 0.6 * bbWind.z ) * vec2( sin( uWindT * 1.1 + ph ), cos( uWindT * 0.9 + ph ) );
        transformed += aPlant.w * 0.03 * bbWind.z * sin( uWindT * 4.0 + ph + position.x * 3.0 + position.y * 2.0 );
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
  mat.customProgramCacheKey = () => 'bb-veg';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => patch(s as THREE.WebGLProgramParametersWithUniforms);
  depth.customProgramCacheKey = () => 'bb-veg-depth';
  return { mat, depth, tex };
}

/** Triplanar stone using the ground's own rock layers. */
function rockMaterial(layer: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.gCol = { value: groundTex()!.col };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPlant; varying vec3 vRP; varying vec3 vRN; varying float vAo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 rw = vec4( position, 1.0 ); vec3 rn = normal;
        #ifdef USE_INSTANCING
          rw = instanceMatrix * rw; rn = mat3( instanceMatrix ) * rn;
        #endif
        vRP = rw.xyz; vRN = normalize( rn ); vAo = aPlant.y * mix( 0.45, 1.0, smoothstep( 0.0, 0.45, position.y ) );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray gCol; varying vec3 vRP; varying vec3 vRN; varying float vAo;')
      .replace('#include <map_fragment>', `
        vec3 bw = pow( abs( normalize( vRN ) ), vec3( 4.0 ) ); bw /= bw.x + bw.y + bw.z;
        diffuseColor.rgb = ( texture( gCol, vec3( vRP.zy * 0.28, ${layer}.0 ) ).rgb * bw.x + texture( gCol, vec3( vRP.xz * 0.28, ${layer}.0 ) ).rgb * bw.y + texture( gCol, vec3( vRP.xy * 0.28, ${layer}.0 ) ).rgb * bw.z ) * vAo;`);
  };
  m.customProgramCacheKey = () => 'bb-rock' + layer;
  return m;
}

/** Render each tree once into an atlas, for the far level of detail. */
function bakeImpostors(renderer: THREE.WebGLRenderer, geos: THREE.BufferGeometry[], veg: THREE.Texture) {
  const COLS = 4, CELL = 256;
  const rt = new THREE.WebGLRenderTarget(COLS * CELL, COLS * CELL, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const bake = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uVeg: { value: veg } },
    vertexShader: 'attribute vec4 aPlant; attribute vec3 color; varying vec4 vPlant; varying vec2 vLeaf; varying vec3 vC; void main(){ vPlant = aPlant; vLeaf = uv; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'uniform highp sampler2DArray uVeg; varying vec4 vPlant; varying vec2 vLeaf; varying vec3 vC; void main(){ vec4 leaf = texture( uVeg, vec3( vLeaf, floor( vPlant.x + 0.5 ) ) ); if ( vPlant.x > 3.5 && leaf.a < 0.38 ) discard; gl_FragColor = vec4( leaf.rgb * vC * vPlant.y * 1.25, 1.0 ); }',
  });
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(geos[0], bake), cam = new THREE.OrthographicCamera();
  mesh.frustumCulled = false;
  scene.add(mesh);
  const oldColor = renderer.getClearColor(new THREE.Color()), oldAlpha = renderer.getClearAlpha(), oldTarget = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x16220c, 0);
  const size: [number, number][] = [];
  rt.scissorTest = true;
  geos.forEach((g, n) => {
    g.computeBoundingBox();
    const b = g.boundingBox!;
    const w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), h = b.max.y;
    size.push([w, h]);
    cam.left = -w; cam.right = w; cam.bottom = 0; cam.top = h; cam.near = 1; cam.far = 200;
    cam.position.set(0, 0, 100);
    cam.updateProjectionMatrix();
    rt.viewport.set((n % COLS) * CELL, Math.floor(n / COLS) * CELL, CELL, CELL);
    rt.scissor.copy(rt.viewport);
    renderer.setRenderTarget(rt);
    mesh.geometry = g;
    renderer.render(scene, cam);
  });
  renderer.setRenderTarget(oldTarget);
  renderer.setClearColor(oldColor, oldAlpha);
  renderer.shadowMap.autoUpdate = auto;
  bake.dispose();

  const q = new THREE.InstancedBufferGeometry();
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let p = 0; p < 2; p++) {
    const o = p * 4;
    for (let k = 0; k < 4; k++) {
      const s = (k & 1) * 2 - 1, t = k >> 1;
      pos.push(p ? 0 : s, t, p ? s : 0);
      const n = new THREE.Vector3(p ? 0 : s * 0.55, 0.75, p ? s * 0.55 : 0).normalize();
      nrm.push(n.x, n.y, n.z);
      uv.push(k & 1, t);
    }
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  q.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  q.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0, envMapIntensity: 0.7 });
  mat.defines = { BB_FOLIAGE: '0.4' };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uAtlas = { value: rt.texture };
    s.vertexShader = 'attribute float aCell; varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt = ( vec2( mod( aCell, ${COLS}.0 ), floor( aCell / ${COLS}.0 ) ) + clamp( uv, 0.004, 0.996 ) ) / ${COLS}.0;`);
    s.fragmentShader = 'uniform sampler2D uAtlas; varying vec2 vAt;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec4 imp = texture2D( uAtlas, vAt );
      if ( imp.a < 0.34 ) discard;
      diffuseColor.rgb = imp.rgb;`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  mat.customProgramCacheKey = () => 'bb-impostor';
  return { geo: q, mat, rt, size };
}

const GRID = 64;
const RANGE: Record<Quality, { near: number; mid: number; far: number; small: number; thin: number }> = {
  low: { near: 28, mid: 70, far: 330, small: 32, thin: 2 },
  medium: { near: 40, mid: 105, far: 460, small: 46, thin: 1 },
  high: { near: 52, mid: 140, far: 650, small: 62, thin: 1 },
  ultra: { near: 75, mid: 210, far: 900, small: 90, thin: 1 },
};

/** One InstancedMesh being refilled. */
interface Batch { mesh: THREE.InstancedMesh; n: number }

/** Tree models for places that move their own trees (the interstate). Filled in once the vegetation exists. */
export const firs: { now: { near: THREE.BufferGeometry; mat: THREE.Material; far: THREE.InstancedBufferGeometry | null; farMat: THREE.Material | null; size: [number, number]; cell: number } | null } = { now: null };

export async function createVegetation(ctx: Ctx) {
  const list = [...(queued.get(ctx) ?? [])];
  queued.delete(ctx);
  scatter(ctx, list);
  const time = { value: 0 };
  const { mat, depth, tex } = await foliageMaterials(ctx.quality, time);
  const group = new THREE.Group();
  group.name = 'vegetation';
  const rocks: Record<string, { mat: THREE.Material; geo: THREE.BufferGeometry[] }> = {};
  const stone = rockMaterial(3), moss = rockMaterial(4);
  rocks.rock = { mat: stone, geo: [rockGeometry(3, 3, 0.65), rockGeometry(3, 1, 0.65)] };
  rocks.mossrock = { mat: moss, geo: [rockGeometry(7, 3, 0.55), rockGeometry(7, 1, 0.55)] };
  rocks.boulder = { mat: stone, geo: [rockGeometry(12, 4, 0.85), rockGeometry(12, 2, 0.85)] };
  for (const k of ROCKS) for (const g of rocks[k].geo) g.scale(1.1, 1.1, 1.1);

  // a "type" is one model: kind + variant
  interface Type { key: string; kind: string; v: number; tree: boolean; rock: boolean; cell: number; count: number; lod: (Batch | null)[] }
  const types: Type[] = [];
  const typeOf = new Map<string, number>();
  const items = list.length;
  const itemType = new Uint16Array(items), px = new Float32Array(items), pz = new Float32Array(items), ps = new Float32Array(items), matrices = new Float32Array(items * 16);
  const cells = new Map<number, { x: number; z: number; y0: number; y1: number; items: number[] }>();
  const m = new THREE.Matrix4(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((p, i) => {
    let kind = p.kind;
    const h = Math.abs(Math.floor(p.x * 13.13 + p.z * 7.77));
    if (kind === 'conifer') kind = h % 2 ? 'pine' : 'fir';
    if (!TREE_KINDS.includes(kind)) kind = 'oak';
    const rock = (ROCKS as readonly string[]).includes(kind);
    const v = rock ? 0 : h % Math.min(2, MAKE[kind].variants);
    const key = `${kind}|${v}`;
    let t = typeOf.get(key);
    if (t === undefined) { typeOf.set(key, (t = types.length)); types.push({ key, kind, v, rock, tree: (TREES as readonly string[]).includes(kind), cell: -1, count: 0, lod: [null, null] }); }
    types[t].count++;
    itemType[i] = t; px[i] = p.x; pz[i] = p.z; ps[i] = p.s;
    const y = heightAt(p.x, p.z) - (rock ? 0.15 * p.s : 0.08);
    m.compose(at.set(p.x, y, p.z), quat.setFromAxisAngle(up, p.yaw), sc.setScalar(p.s)).toArray(matrices, i * 16);
    const ck = Math.floor(p.z / GRID) * 4096 + Math.floor(p.x / GRID);
    let c = cells.get(ck);
    if (!c) cells.set(ck, (c = { x: Math.floor(p.x / GRID) * GRID, z: Math.floor(p.z / GRID) * GRID, y0: y, y1: y, items: [] }));
    c.items.push(i); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y);
    const tr = TRUNK[kind];
    if (tr) ctx.physics.addCylinder(p.x, p.z, tr * p.s, y - 0.5, y + 4, { soft: true });
    else if (rock && p.s > 0.75) ctx.physics.addCylinder(p.x, p.z, p.s * 0.95, y - 0.5, y + p.s * (kind === 'boulder' ? 1.5 : 0.8), {});
  });

  const geos: THREE.BufferGeometry[] = [];
  const batch = (geo: THREE.BufferGeometry, material: THREE.Material, count: number, cast: boolean, receive: boolean, custom: boolean): Batch => {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (custom) mesh.customDepthMaterial = depth;
    mesh.count = 0;
    mesh.visible = false;
    group.add(mesh);
    return { mesh, n: 0 };
  };
  const impostorGeos: THREE.BufferGeometry[] = [], impostorKind = new Map<string, number>();
  let slice = performance.now();
  for (const t of types) {
    if (t.rock) {
      const r = rocks[t.kind];
      t.lod = [batch(r.geo[0], r.mat, t.count, t.kind !== 'rock' || ctx.quality !== 'low', true, false), batch(r.geo[1], r.mat, t.count, false, false, false)];
      continue;
    }
    const g0 = MAKE[t.kind].make(t.v, 0);
    geos.push(g0);
    t.lod[0] = batch(g0, mat, t.count, t.tree || t.kind === 'bush' || t.kind === 'log', true, true);
    if (t.tree) {
      const g1 = MAKE[t.kind].make(t.v, 1);
      geos.push(g1);
      t.lod[1] = batch(g1, mat, t.count, false, false, false);
      let n = impostorKind.get(t.kind);
      if (n === undefined) { impostorKind.set(t.kind, (n = impostorGeos.length)); impostorGeos.push(g1); }
      t.cell = n;
    }
    if (performance.now() - slice > 40) { await new Promise((r) => setTimeout(r, 0)); slice = performance.now(); }
  }
  const imp = impostorGeos.length ? bakeImpostors(ctx.gfx.renderer, impostorGeos, tex) : null;
  const firType = types.find((t) => t.kind === 'fir');
  if (firType && imp) firs.now = { near: firType.lod[1]!.mesh.geometry, mat, far: imp.geo, farMat: imp.mat, size: imp.size[firType.cell], cell: firType.cell };
  let far: Batch | null = null, farCell: THREE.InstancedBufferAttribute | null = null;
  const treeCount = types.reduce((a, t) => a + (t.tree ? t.count : 0), 0);
  if (imp) {
    farCell = new THREE.InstancedBufferAttribute(new Float32Array(treeCount), 1);
    farCell.setUsage(THREE.DynamicDrawUsage);
    imp.geo.setAttribute('aCell', farCell);
    far = batch(imp.geo, imp.mat, treeCount, false, false, false);
  }
  const batches: Batch[] = types.flatMap((t) => t.lod.filter((b): b is Batch => !!b));
  if (far) batches.push(far);

  let q = ctx.quality;
  const frustum = new THREE.Frustum(), box = new THREE.Box3(), wide = new THREE.PerspectiveCamera(), view = new THREE.Matrix4();
  const lastPos = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();

  const push = (b: Batch, i: number) => {
    const a = b.mesh.instanceMatrix.array as Float32Array, o = b.n++ * 16, s = i * 16;
    for (let k = 0; k < 16; k++) a[o + k] = matrices[s + k];
  };
  const refill = (cam: THREE.PerspectiveCamera) => {
    const R = RANGE[q], cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    // a wider frustum than the view, so small turns need no refill
    wide.fov = Math.min(130, cam.fov + 24); wide.aspect = cam.aspect * 1.15; wide.near = cam.near; wide.far = R.far + 100;
    wide.updateProjectionMatrix();
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(wide.projectionMatrix, cam.matrixWorldInverse));
    for (const b of batches) b.n = 0;
    for (const c of cells.values()) {
      const dx = Math.max(c.x - cx, 0, cx - c.x - GRID), dz = Math.max(c.z - cz, 0, cz - c.z - GRID), cd = Math.hypot(dx, dz);
      if (cd > R.far) continue;
      box.min.set(c.x - 8, c.y0 - 3, c.z - 8); box.max.set(c.x + GRID + 8, c.y1 + 26, c.z + GRID + 8);
      const seen = frustum.intersectsBox(box);
      if (!seen && cd > 30) continue;
      for (const i of c.items) {
        const t = types[itemType[i]];
        const d = Math.hypot(px[i] - cx, pz[i] - cz, Math.max(0, cy - 40) * 0.5);
        if (t.tree) {
          if (d < R.near) push(t.lod[0]!, i);
          else if (d < R.mid) { if (seen) push(t.lod[1]!, i); }
          else if (seen && d < R.far && far && (R.thin === 1 || i % R.thin === 0 || d < R.mid * 2)) {
            const a = far.mesh.instanceMatrix.array as Float32Array, o = far.n * 16, [w, h] = imp!.size[t.cell], s = ps[i], src = i * 16;
            const yw = w * s, yaw = i * 2.4;
            a[o] = Math.cos(yaw) * yw; a[o + 1] = 0; a[o + 2] = -Math.sin(yaw) * yw; a[o + 3] = 0;
            a[o + 4] = 0; a[o + 5] = h * s; a[o + 6] = 0; a[o + 7] = 0;
            a[o + 8] = Math.sin(yaw) * yw; a[o + 9] = 0; a[o + 10] = Math.cos(yaw) * yw; a[o + 11] = 0;
            a[o + 12] = matrices[src + 12]; a[o + 13] = matrices[src + 13]; a[o + 14] = matrices[src + 14]; a[o + 15] = 1;
            farCell!.array[far.n++] = t.cell;
          }
        } else if (t.rock) {
          const reach = R.mid * Math.max(0.7, ps[i]) * (t.kind === 'boulder' ? 2.5 : 1);
          if (d < R.near) push(t.lod[0]!, i); else if (seen && d < reach) push(t.lod[1]!, i);
        } else {
          const reach = t.kind === 'bush' || t.kind === 'berryBush' || t.kind === 'log' || t.kind === 'reeds' ? R.small * 1.7 : R.small;
          if (d < reach && (seen || d < 20)) push(t.lod[0]!, i);
        }
      }
    }
    for (const b of batches) {
      b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (!b.n) continue;
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.mesh.instanceMatrix.addUpdateRange(0, b.n * 16);
      b.mesh.instanceMatrix.needsUpdate = true;
    }
    if (farCell) farCell.needsUpdate = true;
  };

  return {
    group,
    count: items,
    update(dt: number) { time.value += dt; },
    setQuality(nq: Quality) { q = nq; lastPos.x = 1e9; },
    beforeRender(cam: THREE.PerspectiveCamera) {
      cam.getWorldDirection(dir);
      if (cam.position.distanceToSquared(lastPos) < 16 && dir.dot(lastDir) > 0.99) return;
      lastPos.copy(cam.position); lastDir.copy(dir);
      refill(cam);
    },
    dispose() {
      for (const b of batches) b.mesh.dispose();
      for (const g of geos) g.dispose();
      for (const k of ROCKS) for (const g of rocks[k].geo) g.dispose();
      for (const x of [mat, depth, tex, stone, moss]) x.dispose();
      imp?.geo.dispose(); imp?.mat.dispose(); imp?.rt.dispose();
      group.removeFromParent();
    },
  };
}
