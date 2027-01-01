import * as THREE from 'three';
import { shared, type CharData, type PartName } from './data';

/** Per-actor uniforms living outside the standard material set. */
export interface Extra { uGlow: { value: number } }

const VERT_HEAD = '#include <common>\nattribute vec4 aMat;\nvarying vec3 vMat;\nflat out float vLayer;';
const VERT_MAIN = '#include <begin_vertex>\nvMat = aMat.yzw / 255.0; vLayer = aMat.x;';
const FRAG_HEAD = '#include <common>\nuniform sampler2DArray uFab;\nuniform sampler2DArray uFabN;\nuniform float uGlow;\nvarying vec3 vMat;\nflat in float vLayer;';
/** Tangent-space normal without tangents. */
const PERTURB = `
vec3 bumpBy(vec3 n, vec2 uv, vec2 t, float k) {
  vec3 p = -vViewPosition, dx = dFdx(p), dy = dFdy(p); vec2 a = dFdx(uv), b = dFdy(uv);
  vec3 q = cross(dy, n), r = cross(n, dx), T = q * a.x + r * b.x, B = q * a.y + r * b.y;
  float l = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  return normalize(n + (T * t.x + B * t.y) * l * k);
}`;
const AO = `
  reflectedLight.indirectDiffuse *= vMat.z; reflectedLight.indirectSpecular *= vMat.z * vMat.z;
  reflectedLight.directDiffuse *= mix(1.0, vMat.z, 0.45); reflectedLight.directSpecular *= mix(1.0, vMat.z, 0.7);`;

const patch: Record<PartName, (f: string) => string> = {
  cloth: (f) => f
    .replace('#include <map_fragment>', 'vec4 fab = texture(uFab, vec3(vMapUv, vLayer)); vec3 fabN = texture(uFabN, vec3(vMapUv, vLayer)).xyz; diffuseColor.rgb *= fab.rgb;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x > 0.998 ? fabN.z : vMat.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
    .replace('#include <normal_fragment_maps>', 'normal = bumpBy(normal, vMapUv, fabN.xy * 2.0 - 1.0, 1.0);')
    // cloth catches a soft rim of light
    .replace('#include <aomap_fragment>', `{ float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * (1.0 - vMat.y) * step(0.7, roughnessFactor); reflectedLight.indirectDiffuse *= 1.0 + rim * 1.2; }${AO}`),
  skin: (f) => f
    // pores: two scales of fine grain break up the sheen, fading with distance before they can shimmer
    .replace('#include <roughnessmap_fragment>', `vec3 poreA = texture(uFabN, vec3(vMapUv * 30.0, 5.0)).xyz, poreB = texture(uFabN, vec3(vMapUv * 11.0 + 0.37, 5.0)).xyz;
      float pore = smoothstep(5.0, 1.2, vViewPosition.z); float roughnessFactor = clamp(vMat.x * 0.86 + (poreA.z - 0.5) * 0.3 * pore, 0.2, 1.0);`)
    .replace('#include <normal_fragment_maps>', 'normal = bumpBy(normal, vMapUv * 30.0, poreA.xy * 2.0 - 1.0, 0.34 * pore); normal = bumpBy(normal, vMapUv * 11.0, poreB.xy * 2.0 - 1.0, 0.14 * pore);')
    // light bleeds red through thin and grazing skin
    .replace('#include <aomap_fragment>', `{ float nv = saturate(dot(normal, normalize(vViewPosition))); float rim = pow(1.0 - nv, 2.5); reflectedLight.indirectDiffuse *= 1.0 + vec3(0.8, 0.26, 0.15) * rim; reflectedLight.directDiffuse += diffuseColor.rgb * sssLight * vec3(0.34, 0.085, 0.04);
      reflectedLight.directDiffuse *= mix(vec3(vMat.z), vec3(1.0), vec3(0.55, 0.35, 0.3)); reflectedLight.indirectDiffuse *= mix(vec3(vMat.z), vec3(1.0), vec3(0.22, 0.06, 0.03)); reflectedLight.indirectSpecular *= vMat.z * vMat.z; reflectedLight.directSpecular *= vMat.z; }`)
    .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      vec3 sssLight = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
        { float w = dot(normal, directionalLights[0].direction); sssLight = directionalLights[0].color * (saturate((w + 0.45) / 1.45) - saturate(w)) * 0.318; }
      #endif`),
  hair: (f) => f
    // sharper mips keep single strands from melting into leaves
    .replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = texture2D(map, vMapUv, -1.6); diffuseColor *= sampledDiffuseColor;')
    .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
    .replace('#include <aomap_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      { // highlights run across the strands
        vec3 V = normalize(vViewPosition), L = directionalLights[0].direction, dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 q = cross(dy, normal), r = cross(normal, dx), T = normalize(q * dFdx(vMapUv.y) + r * dFdy(vMapUv.y) + 1e-9);
        float s = dot(T, normalize(L + V)), k = sqrt(max(0.0, 1.0 - s * s)), lit = saturate(dot(normal, L) * 0.7 + 0.3);
        reflectedLight.directSpecular += directionalLights[0].color * lit * (pow(k, 90.0) * 0.014 + pow(k, 14.0) * 0.004) * (0.4 + sampledDiffuseColor.r);
      }
      #endif${AO}`),
  detail: (f) => f
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
    .replace('#include <emissivemap_fragment>', 'if (vLayer > 0.5) { totalEmissiveRadiance += uGlow * mix(vec3(3.2, 0.05, 0.03), vec3(5.0, 3.6, 3.4), smoothstep(0.12, 0.05, sampledDiffuseColor.r)); }')
    .replace('#include <aomap_fragment>', AO),
};

const protos = new Map<string, THREE.MeshStandardMaterial>();
export function material(part: PartName, d: CharData): { m: THREE.MeshStandardMaterial; x: Extra } {
  const key = part === 'skin' ? part + d.id : part;
  let p = protos.get(key);
  if (!p) {
    p = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
    p.map = part === 'skin' ? d.skinMap : part === 'hair' ? shared.hair : shared.detail; // cloth only needs the uv slot
    if (part === 'hair') { p.alphaTest = 0.4; p.side = THREE.DoubleSide; p.roughness = 0.75; p.envMapIntensity = 0.35; }
    if (part === 'detail') { p.alphaTest = 0.35; p.side = THREE.DoubleSide; }
    if (part === 'cloth') p.side = THREE.DoubleSide;
    protos.set(key, p);
  }
  const m = p.clone(), x: Extra = { uGlow: { value: 0 } };
  m.onBeforeCompile = (s) => {
    s.uniforms.uFab = { value: shared.fabric }; s.uniforms.uFabN = { value: shared.fabricN }; s.uniforms.uGlow = x.uGlow;
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_MAIN);
    s.fragmentShader = patch[part](s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\n' + PERTURB));
  };
  m.customProgramCacheKey = () => 'char-' + part;
  return { m, x };
}
