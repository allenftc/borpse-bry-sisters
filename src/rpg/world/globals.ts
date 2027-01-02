import * as THREE from 'three';

/**
 * Uniforms shared by every material in the game, plus the shader-chunk patches that read them:
 * directional height fog, two-cascade sun shadows, drifting cloud shadows, rain wetness and leaf translucency.
 * The values are plain objects, so three's uniform cloning passes them by reference and one write reaches all materials.
 * Import this before any material is created.
 */
const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ x, y, z, w });
export const G = {
  /** ground-fog density, falloff per metre, base height, max opacity */
  bbFogA: { value: v4(0.0008, 0.05, 10, 1) },
  /** haze density, clear distance, sun glow strength, 1 = ready */
  bbFogB: { value: v4(0.0002, 10, 0.5, 1) },
  bbFogSun: { value: v3(1, 0.8, 0.6) },
  bbFogSide: { value: v3(0.6, 0.7, 0.8) },
  bbFogAnti: { value: v3(0.5, 0.6, 0.8) },
  bbFogGlow: { value: v3(1, 0.7, 0.4) },
  bbSunDir: { value: v3(0, 1, 0) },
  /** wetness, cloud-shadow strength, cloud-shadow coverage, time */
  bbSky: { value: v4(0, 0.5, 0.5, 0) },
  /** wind direction x,z; strength; gust phase */
  bbWind: { value: v4(0.8, 0.6, 1, 0) },
  /** player position and brush radius */
  bbPlayer: { value: v4(0, -999, 0, 0.9) },
  /** main camera position (also right in the shadow pass) */
  bbCam: { value: v3() },
};
const GLOBAL_DECL = /* glsl */ `
#ifndef BB_GLOBALS
#define BB_GLOBALS
uniform vec4 bbFogA; uniform vec4 bbFogB;
uniform vec3 bbFogSun; uniform vec3 bbFogSide; uniform vec3 bbFogAnti; uniform vec3 bbFogGlow; uniform vec3 bbSunDir;
uniform vec4 bbSky;
#endif
`;
/** Fog colour seen along a world direction, and the amount over a path. Needs GLOBAL_DECL. */
export const FOG_GLSL = GLOBAL_DECL + /* glsl */ `
#ifndef BB_FOG_FN
#define BB_FOG_FN
vec3 bbFogColor( vec3 d ) {
  vec2 h = d.xz / max( length( d.xz ), 1e-4 );
  vec2 s = bbSunDir.xz / max( length( bbSunDir.xz ), 1e-4 );
  float c = dot( h, s );
  vec3 col = bbFogSide + 0.5 * ( bbFogSun - bbFogAnti ) * c + 0.5 * ( bbFogSun + bbFogAnti - 2.0 * bbFogSide ) * c * c;
  float g = max( dot( d, bbSunDir ), 0.0 );
  return max( col, vec3( 0.0 ) ) + bbFogGlow * ( pow( g, 8.0 ) * 0.35 + pow( g, 64.0 ) ) * bbFogB.z;
}
float bbFogAmount( vec3 cam, vec3 rel ) {
  float dist = length( rel );
  float dy = rel.y * bbFogA.y;
  float k = abs( dy ) > 1e-3 ? ( 1.0 - exp( - clamp( dy, -30.0, 30.0 ) ) ) / dy : 1.0;
  float tau = bbFogA.x * min( exp( - ( cam.y - bbFogA.z ) * bbFogA.y ), 6.0 ) * k * max( dist - bbFogB.y, 0.0 );
  tau += bbFogB.x * max( dist - bbFogB.y * 3.0, 0.0 );
  return min( 1.0 - exp( - tau ), bbFogA.w );
}
#endif
`;

const C = THREE.ShaderChunk as unknown as Record<string, string>;
let patched = false;
export function patchShaders(): void {
  if (patched) return;
  patched = true;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRel;\n#endif\n';
  C.fog_vertex = '#ifdef USE_FOG\n vFogRel = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif\n';
  C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor;\n varying vec3 vFogRel;\n#ifdef FOG_EXP2\n uniform float fogDensity;\n#else\n uniform float fogNear; uniform float fogFar;\n#endif\n' + FOG_GLSL + '\n#endif\n';
  // fog belongs in linear light, before tone mapping; materials that skip that chunk get it here
  const apply = /* glsl */ `
#if defined( USE_FOG ) && ! defined( BB_FOGGED )
#define BB_FOGGED
  {
    float fogFactor = bbFogAmount( cameraPosition, vFogRel );
    #ifdef BB_ADDITIVE
      gl_FragColor.rgb *= 1.0 - fogFactor;
    #else
      gl_FragColor.rgb = mix( gl_FragColor.rgb, bbFogColor( normalize( vFogRel ) ), fogFactor );
    #endif
  }
#endif
`;
  C.tonemapping_fragment = apply + C.tonemapping_fragment;
  C.fog_fragment = apply;
  C.lights_pars_begin = GLOBAL_DECL + /* glsl */ `
float bbCloudShadow( vec3 wp ) {
  vec2 p = ( wp.xz + bbSunDir.xz * ( 300.0 - wp.y ) * 0.6 ) * 0.0042 + vec2( 0.011, 0.006 ) * bbSky.w;
  float n = sin( p.x * 1.7 + sin( p.y * 1.3 ) * 1.1 ) * sin( p.y * 1.9 + sin( p.x * 1.1 + 1.7 ) * 1.2 );
  n += 0.45 * sin( p.x * 4.3 + 1.3 * sin( p.y * 3.1 ) ) * sin( p.y * 4.7 + 1.1 * sin( p.x * 3.7 ) );
  return 1.0 - bbSky.y * smoothstep( 1.0 - bbSky.z * 1.6, 1.35 - bbSky.z * 1.3, n );
}
` + C.lights_pars_begin;
  C.lights_physical_fragment += /* glsl */ `
#ifndef BB_DRY
  if ( bbSky.x > 0.001 ) {
    float bbUp = saturate( inverseTransformDirection( normal, viewMatrix ).y * 1.3 );
    float bbWet = bbSky.x * mix( 0.35, 1.0, bbUp ) * ( 1.0 - metalnessFactor );
    material.diffuseColor *= 1.0 - 0.35 * bbWet;
    material.roughness = mix( material.roughness, min( material.roughness, 0.28 ), bbWet * 0.75 );
  }
#endif
`;
  // light 0 + 1 are the sun's near and far cascades: lit once, shadowed by whichever map covers the point
  const l = C.lights_fragment_begin;
  const a = l.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = l.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  const original = l.slice(a, b);
  // a lamp that is off or out of reach costs nothing
  C.lights_fragment_begin = l.slice(0, a).replace(/\t\tRE_Direct\( directLight,/g, '\t\tif ( directLight.visible ) RE_Direct( directLight,') + /* glsl */ `
#if ( NUM_DIR_LIGHTS > 1 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 ) && defined( USE_SHADOWMAP ) && defined( RE_Direct )
  {
    DirectionalLight sun = directionalLights[ 0 ];
    getDirectionalLightInfo( sun, directLight );
    float sunVis = 1.0;
    if ( receiveShadow ) {
      vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz;
      vec2 e0 = abs( c0.xy - 0.5 );
      float k0 = smoothstep( 0.49, 0.43, max( e0.x, e0.y ) ) * step( c0.z, 1.0 );
      float s0 = 1.0, s1 = 1.0;
      if ( k0 > 0.0 ) s0 = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, 1.0, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
      if ( k0 < 1.0 ) {
        vec2 e1 = abs( vDirectionalShadowCoord[ 1 ].xy - 0.5 );
        float k1 = smoothstep( 0.5, 0.42, max( e1.x, e1.y ) );
        if ( k1 > 0.0 ) s1 = mix( 1.0, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1.0, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), k1 );
      }
      sunVis = mix( s1, s0, k0 );
    }
    vec3 bbWorld = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition;
    sunVis *= bbCloudShadow( bbWorld );
    directLight.color *= sunVis;
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    #ifdef BB_FOLIAGE
      // light coming through the leaf towards the viewer, and wrap around the soft crown
      float bbThrough = pow( saturate( dot( geometryViewDir, - directLight.direction ) ), 2.5 ) * 0.85 + 0.22;
      float bbWrap = saturate( 0.55 - dot( geometryNormal, directLight.direction ) * 0.5 );
      reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( 1.15, 1.1, 0.55 ) * bbThrough * bbWrap * BB_FOLIAGE * RECIPROCAL_PI;
    #endif
    DirectionalLight directionalLight;
    #pragma unroll_loop_start
    for ( int i = 2; i < NUM_DIR_LIGHTS; i ++ ) {
      directionalLight = directionalLights[ i ];
      getDirectionalLightInfo( directionalLight, directLight );
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }
    #pragma unroll_loop_end
  }
#else
` + original + '\n#endif\n' + l.slice(b);
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, THREE.IUniform> }>;
  for (const k in lib) if (lib[k].uniforms) Object.assign(lib[k].uniforms, G);
  Object.assign(THREE.UniformsLib.fog, G);
}
patchShaders();
