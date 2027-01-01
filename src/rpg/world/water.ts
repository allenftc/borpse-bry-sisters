/**
 * The river and Trout Lake. The surface is built from the same 1 m water samples `waterAt` reads, and depth comes from the
 * same height texture the terrain renders, so what you see is exactly where you swim.
 */
import * as THREE from 'three';
import { HALF, N, RIVER_PATH, water, heights } from './field';
import { G } from './globals';
import { noiseTexture } from './noise';
import { fieldTextures, HEIGHT_GLSL } from './terrain';

const CHUNK = 96;

/** Downstream direction (scaled by speed) at a point; zero in the lake. */
function flowAt(x: number, z: number, out: [number, number]) {
  let best = 1e9, fx = 0, fz = 0;
  for (let i = 0; i < RIVER_PATH.length - 1; i++) {
    const a = RIVER_PATH[i], b = RIVER_PATH[i + 1];
    const d = (x - a[0]) ** 2 + (z - a[1]) ** 2;
    if (d < best) { best = d; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sp = 0.55 + Math.min(1.4, Math.max(0, a[2] - b[2]) / l * 30); fx = ((b[0] - a[0]) / l) * sp; fz = ((b[1] - a[1]) / l) * sp; }
  }
  const k = Math.min(1, Math.max(0, (360 - z) / 60));
  out[0] = fx * k; out[1] = fz * k;
}

function buildGeometry(step: number) {
  // chunk key → geometry under construction
  const chunks = new Map<number, { pos: number[]; flow: number[]; idx: number[]; map: Map<number, number> }>();
  const f: [number, number] = [0, 0];
  const level = (i: number, j: number) => water[Math.min(N - 1, j) * N + Math.min(N - 1, i)];
  for (let j = 0; j < N - 1; j += step)
    for (let i = 0; i < N - 1; i += step) {
      let top = -999, wet = false;
      for (let b = 0; b <= step; b++) for (let a = 0; a <= step; a++) {
        const k = Math.min(N - 1, j + b) * N + Math.min(N - 1, i + a), w = water[k];
        if (w > -900) { if (w > top) top = w; if (w > heights[k] - 0.15) wet = true; }
      }
      if (!wet) continue;
      const key = Math.floor(j / CHUNK) * 1000 + Math.floor(i / CHUNK);
      let c = chunks.get(key);
      if (!c) chunks.set(key, (c = { pos: [], flow: [], idx: [], map: new Map() }));
      const v = (a: number, b: number) => {
        const vk = b * N + a;
        let n = c!.map.get(vk);
        if (n === undefined) {
          const w = level(a, b), x = a - HALF, z = b - HALF;
          n = c!.pos.length / 3;
          c!.map.set(vk, n);
          c!.pos.push(x, w > -900 ? w : top, z);
          flowAt(x, z, f);
          c!.flow.push(f[0], f[1]);
        }
        return n;
      };
      const a = v(i, j), b = v(i + step, j), d = v(i, j + step), e = v(i + step, j + step);
      c.idx.push(a, d, b, b, d, e);
    }
  return [...chunks.values()].map((c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(c.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aFlow', new THREE.Float32BufferAttribute(c.flow, 2));
    g.setIndex(c.idx);
    g.computeBoundingSphere();
    return g;
  });
}

export function createWater() {
  const group = new THREE.Group();
  group.name = 'water';
  const time = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5 });
  mat.defines = { ...mat.defines, BB_DRY: '' };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tHeight: { value: fieldTextures().height }, tNoise: { value: noiseTexture() }, uTime: time, bbWind: G.bbWind });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFlow; varying vec2 vFlow; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow; vW = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        ${HEIGHT_GLSL}
        uniform sampler2D tNoise; uniform float uTime; varying vec2 vFlow; varying vec3 vW;
        float waveH( vec2 p ) {
          return texture2D( tNoise, p * 0.043 + uTime * vec2( 0.006, 0.004 ) ).r + 0.55 * texture2D( tNoise, p * 0.11 - uTime * vec2( 0.011, -0.007 ) ).g + 0.2 * texture2D( tNoise, p * 0.31 + uTime * vec2( -0.02, 0.018 ) ).b;
        }
        /* two offset phases carried along the current, cross-faded so the stretch never shows */
        float flowH( vec2 p ) {
          float a = fract( uTime * 0.22 ), b = fract( uTime * 0.22 + 0.5 );
          return mix( waveH( p - vFlow * a * 4.5 ), waveH( p + 17.3 - vFlow * b * 4.5 ), abs( a * 2.0 - 1.0 ) );
        }`)
      .replace('#include <map_fragment>', `
        float depth = vW.y - terrainH( vW.xz );
        if ( depth < 0.0 ) discard;
        float h0 = flowH( vW.xz ), hx = flowH( vW.xz + vec2( 0.35, 0.0 ) ), hz = flowH( vW.xz + vec2( 0.0, 0.35 ) );
        float speed = length( vFlow );
        vec3 wN = normalize( vec3( ( h0 - hx ) * ( 0.55 + speed * 0.5 ), 0.55, ( h0 - hz ) * ( 0.55 + speed * 0.5 ) ) );
        vec3 shallow = vec3( 0.055, 0.105, 0.075 ), deep = vec3( 0.004, 0.022, 0.028 );
        vec3 wcol = mix( shallow, deep, smoothstep( 0.15, 2.6, depth ) );
        float n = texture2D( tNoise, vW.xz * 0.21 - vFlow * uTime * 0.12 ).g;
        float edge = depth + ( n - 0.5 ) * 0.32 - 0.035 * sin( uTime * 1.3 + vW.x * 0.4 + vW.z * 0.3 );
        float foam = smoothstep( 0.17, 0.04, edge ) + smoothstep( 0.62, 0.78, texture2D( tNoise, vW.xz * 0.09 - vFlow * uTime * 0.2 ).r ) * smoothstep( 0.8, 1.7, speed ) * 0.6;
        foam = clamp( foam, 0.0, 1.0 ) * smoothstep( 0.62, 0.35, texture2D( tNoise, vW.xz * 0.6 + uTime * 0.02 ).b );
        diffuseColor.rgb = mix( wcol, vec3( 0.62, 0.68, 0.66 ), foam );
        diffuseColor.a = mix( 0.25, 0.94, smoothstep( 0.02, 1.5, depth ) ) * smoothstep( 0.0, 0.06, depth );
        diffuseColor.a = max( diffuseColor.a, foam * 0.8 );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, 0.6, foam );')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( ( viewMatrix * vec4( wN, 0.0 ) ).xyz ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <normal_fragment_maps>', '')
      // grazing angles turn the surface into a mirror
      .replace('#include <opaque_fragment>', `
        float fres = pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 4.0 );
        diffuseColor.a = mix( diffuseColor.a, 1.0, fres * smoothstep( 0.0, 0.12, depth ) );
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'bb-water';
  const geos = buildGeometry(3);
  for (const g of geos) {
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.renderOrder = 1;
    group.add(m);
  }
  return {
    group,
    update(dt: number) { time.value += dt; },
    dispose() { for (const g of geos) g.dispose(); mat.dispose(); group.removeFromParent(); },
  };
}
