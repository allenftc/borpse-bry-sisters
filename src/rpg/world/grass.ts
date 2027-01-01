/**
 * Dense wind-blown grass around the camera. Two layers of blades share one shader: a thick short-range carpet and a
 * sparser, wider long-range one. Blades are placed in the vertex shader from the terrain's own height, density and
 * biome textures, so they follow the ground and stay off roads, floors and clear zones.
 */
import * as THREE from 'three';
import type { Quality } from '../core/types';
import { BN, HALF, N } from './field';
import { G } from './globals';
import { noiseTexture, rng } from './noise';
import { fieldTextures, HEIGHT_GLSL } from './terrain';

const T = 8;
const SET: Record<Quality, { near: number; nearR: number; far: number; farR: number }> = {
  low: { near: 14, nearR: 16, far: 4, farR: 36 },
  medium: { near: 28, nearR: 22, far: 6, farR: 50 },
  high: { near: 44, nearR: 27, far: 8, farR: 70 },
  ultra: { near: 56, nearR: 36, far: 11, farR: 95 },
};

/** One tile of blades, grouped in clumps. position = (side -1..1, height 0..1, 0); aBlade = (x, z, yaw, random). */
function tileGeometry(perM2: number, segs: number, seed: number) {
  const r = rng(seed), count = Math.round(T * T * perM2);
  const pos: number[] = [], blade: number[] = [], idx: number[] = [];
  let cx = 0, cz = 0;
  for (let b = 0; b < count; b++) {
    if (b % 6 === 0) { cx = r() * T; cz = r() * T; }
    const x = cx + (r() - 0.5) * 0.55, z = cz + (r() - 0.5) * 0.55, yaw = r() * 6.283, q = r();
    const o = pos.length / 3;
    for (let s = 0; s < segs; s++) { const t = s / segs; for (const side of [-1, 1]) { pos.push(side, t, 0); blade.push(x, z, yaw, q); } }
    pos.push(0, 1, 0); blade.push(x, z, yaw, q);
    for (let s = 0; s < segs - 1; s++) { const a = o + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const a = o + (segs - 1) * 2;
    idx.push(a, a + 1, a + 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 4));
  g.setIndex(idx);
  return g;
}

const VERT = /* glsl */ `
attribute vec4 aBlade; attribute vec2 aTile;
uniform sampler2D tSurf; uniform sampler2D tBiome; uniform sampler2D tNoise;
uniform vec4 bbWind; uniform vec4 bbPlayer; uniform vec3 bbCam; uniform vec4 uBlade; /* width, fade start, fade end, height */
varying vec3 vBlade;
${HEIGHT_GLSL}
vec3 gPos; vec3 gNrm;
void blade() {
  vec2 xz = aTile + aBlade.xy;
  float t = position.y, rnd = aBlade.w;
  float dist = distance( xz, bbCam.xz );
  float dens = textureLod( tSurf, ( xz + ${HALF + 0.5} ) / ${N}.0, 0.0 ).a;
  /* nothing grows inside the walls of the kingdom */
  if ( abs( xz.x - 40.0 ) < 133.0 && abs( xz.y + 520.0 ) < 113.0 ) dens = 0.0;
  float keep = dens * smoothstep( uBlade.z, uBlade.y, dist + rnd * ( uBlade.z - uBlade.y ) * 0.6 );
  vec4 bio = textureLod( tBiome, ( ( xz + ${HALF}.0 ) * 0.5 + 0.5 ) / ${BN}.0, 0.0 );
  vec4 nz = textureLod( tNoise, xz * 0.021, 0.0 );
  if ( rnd * 0.92 + 0.04 > keep || xz.x > 2000.0 ) { gPos = vec3( xz.x, -900.0, xz.y ); gNrm = vec3( 0.0, 1.0, 0.0 ); vBlade = vec3( 0.0 ); return; }
  float gold = bio.a, woods = bio.g;
  float H = uBlade.w * ( 0.55 + 0.75 * fract( rnd * 13.7 ) ) * ( 0.62 + 0.75 * nz.g * nz.g ) * ( 1.0 + gold * 0.35 ) * ( 0.5 + 0.5 * smoothstep( 0.0, 0.8, dens ) );
  H *= smoothstep( uBlade.z, uBlade.y, dist );
  float yaw = aBlade.z;
  vec2 face = vec2( cos( yaw ), sin( yaw ) ), side = vec2( -face.y, face.x );
  float gust = textureLod( tNoise, xz * 0.012 - bbWind.xy * bbWind.w * 0.045, 0.0 ).r;
  float sway = ( 0.10 + gust * gust * 0.85 + 0.09 * sin( bbWind.w * 2.6 + xz.x * 0.9 + xz.y * 0.7 + rnd * 6.0 ) ) * bbWind.z;
  vec2 lean = face * ( 0.18 + 0.35 * fract( rnd * 7.3 ) ) + bbWind.xy * sway;
  vec2 away = xz - bbPlayer.xz;
  float push = ( 1.0 - smoothstep( 0.35, 1.25, length( away ) ) );
  lean += normalize( away + 1e-4 ) * push * 1.4;
  float bend = t * t;
  vec2 p = xz + side * position.x * uBlade.x * ( 1.0 - t * 0.8 ) + lean * bend * H;
  float drop = min( 0.75, dot( lean, lean ) * 0.38 ) * bend;
  gPos = vec3( p.x, terrainH( xz ) - 0.03 + t * H * ( 1.0 - drop ) * ( 1.0 - push * 0.5 ), p.y );
  gNrm = normalize( vec3( face.x * 0.35 + side.x * position.x * 0.35 - lean.x * t * 0.5, 1.0, face.y * 0.35 + side.y * position.x * 0.35 - lean.y * t * 0.5 ) );
  /* tint: lush, deep under trees, straw in apple country and the desert, with patches */
  vec3 tip = mix( vec3( 0.085, 0.175, 0.030 ), vec3( 0.150, 0.230, 0.042 ), smoothstep( 0.35, 0.7, nz.r ) );
  tip = mix( tip, vec3( 0.045, 0.100, 0.030 ), woods * 0.8 );
  tip = mix( tip, vec3( 0.34, 0.235, 0.050 ), gold * smoothstep( 0.25, 0.65, nz.b + fract( rnd * 3.1 ) * 0.25 ) );
  tip = mix( tip, vec3( 0.40, 0.27, 0.10 ), bio.r );
  tip *= 0.82 + 0.36 * fract( rnd * 29.0 );
  vBlade = mix( tip * vec3( 0.34, 0.40, 0.45 ), tip * 1.25, smoothstep( 0.0, 1.0, t ) );
}
`;

export function createGrass(quality: Quality) {
  const group = new THREE.Group();
  group.name = 'grass';
  const f = fieldTextures();
  const shared = { tHeight: { value: f.height }, tSurf: { value: f.surf }, tBiome: { value: f.biome }, tNoise: { value: noiseTexture() }, bbWind: G.bbWind, bbPlayer: G.bbPlayer, bbCam: G.bbCam };
  const makeLayer = () => {
    const blade = { value: new THREE.Vector4() };
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.78, metalness: 0, envMapIntensity: 0.55 });
    mat.defines = { BB_FOLIAGE: '0.5' };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uBlade: blade });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
        .replace('#include <beginnormal_vertex>', 'blade(); vec3 objectNormal = gNrm;')
        .replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
        .replace('#include <map_fragment>', 'diffuseColor.rgb = vBlade;')
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    };
    mat.customProgramCacheKey = () => 'bb-grass';
    const mesh = new THREE.Mesh(new THREE.BufferGeometry() as THREE.BufferGeometry, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return { mesh, mat, blade, tiles: null as THREE.InstancedBufferAttribute | null, geo: null as THREE.InstancedBufferGeometry | null, radius: 0 };
  };
  const layers = [makeLayer(), makeLayer()];
  const frustum = new THREE.Frustum(), box = new THREE.Box3(), m4 = new THREE.Matrix4();

  const setQuality = (q: Quality) => {
    const s = SET[q];
    layers.forEach((l, i) => {
      const radius = i ? s.farR : s.nearR, per = i ? s.far : s.near;
      const geo = tileGeometry(per, i ? 1 : 2, 11 + i);
      const cap = Math.ceil((2 * radius) / T + 2) ** 2;
      const tiles = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
      tiles.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aTile', tiles);
      geo.instanceCount = 0;
      l.mesh.geometry.dispose();
      l.mesh.geometry = geo;
      l.geo = geo; l.tiles = tiles; l.radius = radius;
      l.blade.value.set(i ? 0.045 : 0.015, radius * (i ? 0.62 : 0.55), radius, i ? 0.26 : 0.24);
    });
  };
  setQuality(quality);

  return {
    group,
    setQuality,
    beforeRender(cam: THREE.Camera, heightAt: (x: number, z: number) => number) {
      frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const cx = cam.position.x, cz = cam.position.z;
      for (const l of layers) {
        const a = l.tiles!.array as Float32Array, R = l.radius;
        let n = 0;
        // from high above the blades are out of range anyway
        if (cam.position.y - heightAt(cx, cz) < R)
          for (let i = Math.floor((cx - R) / T); i <= Math.floor((cx + R) / T); i++)
            for (let j = Math.floor((cz - R) / T); j <= Math.floor((cz + R) / T); j++) {
              const x = i * T, z = j * T;
              const dx = Math.max(x - cx, 0, cx - x - T), dz = Math.max(z - cz, 0, cz - z - T);
              if (dx * dx + dz * dz > R * R || n * 2 >= a.length) continue;
              const y = heightAt(x + T / 2, z + T / 2);
              box.min.set(x - 0.5, y - 4, z - 0.5);
              box.max.set(x + T + 0.5, y + 5, z + T + 0.5);
              if (!frustum.intersectsBox(box)) continue;
              a[n * 2] = x; a[n * 2 + 1] = z; n++;
            }
        l.geo!.instanceCount = n;
        l.mesh.visible = n > 0;
        l.tiles!.clearUpdateRanges();
        l.tiles!.addUpdateRange(0, n * 2);
        l.tiles!.needsUpdate = true;
      }
    },
    dispose() { for (const l of layers) { l.mesh.geometry.dispose(); l.mat.dispose(); } group.removeFromParent(); },
  };
}
