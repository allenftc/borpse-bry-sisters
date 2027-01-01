import * as THREE from 'three';
import type { Quality } from '../core/types';
import { biome, BN, HALF, heights, N, roadDist, surf } from './field';
import { G } from './globals';
import { loadImage, makeArray } from './materials';
import { fbm, noiseTexture, ridged, smooth } from './noise';

/** Ground texture layers, in array order. */
export const LAYERS = ['grass', 'dirt', 'forest', 'rock', 'mossrock', 'sand', 'sandstone', 'gravel', 'asphalt', 'snow'] as const;
export interface GroundTex { col: THREE.DataArrayTexture; nrm: THREE.DataArrayTexture }
let ground: GroundTex | null = null;

/** colour.rgb + height, and normal.xy + roughness + AO, for all ground layers. */
export async function loadGround(size: number): Promise<GroundTex> {
  const im = await Promise.all(LAYERS.map((l) => Promise.all([loadImage(l + '_c'), loadImage(l + '_n'), loadImage(l + '_m')])));
  const col = makeArray(size, LAYERS.length, (c, l, s) => c.drawImage(im[l][s ? 2 : 0], 0, 0, size, size), 2, (o, k, p, i) => { o[k] = p[0][i]; o[k + 1] = p[0][i + 1]; o[k + 2] = p[0][i + 2]; o[k + 3] = p[1][i + 2]; }, true);
  await new Promise((r) => setTimeout(r, 0));
  const nrm = makeArray(size, LAYERS.length, (c, l, s) => c.drawImage(im[l][s ? 2 : 1], 0, 0, size, size), 2, (o, k, p, i) => { o[k] = p[0][i]; o[k + 1] = p[0][i + 1]; o[k + 2] = p[1][i + 1]; o[k + 3] = p[1][i]; }, false);
  ground = { col, nrm };
  return ground;
}
export const groundTex = () => ground;

/* ───────────── data textures ───────────── */
function dataTex(data: ArrayBufferView<ArrayBuffer>, n: number, format: THREE.PixelFormat, type: THREE.TextureDataType, linear: boolean, mips = false): THREE.DataTexture {
  const t = new THREE.DataTexture(data, n, n, format, type);
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : linear ? THREE.LinearFilter : THREE.NearestFilter;
  t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  t.generateMipmaps = mips;
  t.unpackAlignment = 1;
  t.anisotropy = mips ? 4 : 1;
  t.needsUpdate = true;
  return t;
}
export interface FieldTex { height: THREE.DataTexture; normal: THREE.DataTexture; road: THREE.DataTexture; surf: THREE.DataTexture; biome: THREE.DataTexture }
let fieldTex: FieldTex | null = null;
export function fieldTextures(): FieldTex {
  if (fieldTex) return fieldTex;
  const nrm = new Uint8Array(N * N * 2);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const gx = (heights[i < N - 1 ? k + 1 : k] - heights[i ? k - 1 : k]) / (i && i < N - 1 ? 2 : 1);
      const gz = (heights[j < N - 1 ? k + N : k] - heights[j ? k - N : k]) / (j && j < N - 1 ? 2 : 1);
      const l = 1 / Math.sqrt(gx * gx + gz * gz + 1);
      nrm[k * 2] = (-gx * l * 0.5 + 0.5) * 255 + 0.5;
      nrm[k * 2 + 1] = (-gz * l * 0.5 + 0.5) * 255 + 0.5;
    }
  const half = new Uint16Array(N * N);
  for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(roadDist[k]);
  fieldTex = {
    height: dataTex(heights, N, THREE.RedFormat, THREE.FloatType, false),
    normal: dataTex(nrm, N, THREE.RGFormat, THREE.UnsignedByteType, true, true),
    road: dataTex(half, N, THREE.RedFormat, THREE.HalfFloatType, true),
    surf: dataTex(surf, N, THREE.RGBAFormat, THREE.UnsignedByteType, true, true),
    biome: dataTex(biome, BN, THREE.RGBAFormat, THREE.UnsignedByteType, true),
  };
  return fieldTex;
}

/** Vertex helpers: exact height fetch on the same triangulation as `heightAt`. */
export const HEIGHT_GLSL = /* glsl */ `
uniform highp sampler2D tHeight;
float hTexel( ivec2 p ) { return texelFetch( tHeight, clamp( p, ivec2( 0 ), ivec2( ${N - 1} ) ), 0 ).r; }
float terrainH( vec2 xz ) {
  vec2 u = clamp( xz + ${HALF}.0, vec2( 0.0 ), vec2( ${N - 1}.0 - 0.001 ) ); ivec2 i = ivec2( u ); vec2 f = u - vec2( i );
  float a = hTexel( i ), d = hTexel( i + 1 );
  if ( f.x > f.y ) { float b = hTexel( i + ivec2( 1, 0 ) ); return a + ( b - a ) * f.x + ( d - b ) * f.y; }
  float c = hTexel( i + ivec2( 0, 1 ) ); return a + ( c - a ) * f.y + ( d - c ) * f.x;
}
`;
/** Ground texture lookups with world-space gradients; shared with rocks. */
export const TRI_GLSL = /* glsl */ `
uniform mediump sampler2DArray gCol; uniform mediump sampler2DArray gNrm;
`;

const GRID = 32, LEAF = 32, LEVELS = 6;
const VERT_PARS = /* glsl */ `
attribute vec4 aTile; uniform float uR0; uniform vec3 bbCam; varying vec3 vW;
${HEIGHT_GLSL}
vec3 tileVertex( vec3 p ) {
  float cell = aTile.z / ${GRID}.0;
  vec2 g = p.xz * ${GRID}.0, w = aTile.xy + p.xz * aTile.z;
  float R = uR0 * exp2( aTile.w );
  float k = clamp( ( distance( w, bbCam.xz ) - R * 0.72 ) / ( R * 0.24 ), 0.0, 1.0 );
  vec2 odd = fract( g * 0.5 ) * 2.0, e = w - odd * cell;
  float h0 = hTexel( ivec2( w + ${HALF}.5 ) ), h1 = hTexel( ivec2( e + ${HALF}.5 ) );
  vec2 x = mix( w, e, k );
  return vec3( x.x, mix( h0, h1, k ) - p.y * ( 1.5 + cell * 3.0 ), x.y );
}
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vW; uniform sampler2D tNormal; uniform sampler2D tRoad; uniform sampler2D tSurf; uniform sampler2D tBiome; uniform sampler2D tNoise; uniform float uDetail;
${TRI_GLSL}
vec3 gN; float gRough; float gAo; float gWetF;
vec3 dx3, dy3;
void layer( float id, float w, vec2 uv0, float s, inout vec4 C, inout vec4 D, inout float W, float far, float mixN ) {
  if ( w < 0.015 ) return;
  vec2 uv = uv0 * s; vec2 gx = dx3.xz * s, gy = dy3.xz * s;
  vec4 c = textureGrad( gCol, vec3( uv, id ), gx, gy ), d = textureGrad( gNrm, vec3( uv, id ), gx, gy );
  if ( uDetail > 0.5 ) {
    // a rotated, larger copy breaks up the repeat and takes over in the distance
    mat2 R = mat2( 0.8, 0.6, -0.6, 0.8 ); float s2 = 0.27;
    vec2 uv2 = R * uv * s2 + 0.37; vec2 hx = R * gx * s2, hy = R * gy * s2;
    float k = clamp( far * 0.75 + ( mixN - 0.5 ) * 0.9, 0.0, 0.85 );
    vec4 c2 = textureGrad( gCol, vec3( uv2, id ), hx, hy ), d2 = textureGrad( gNrm, vec3( uv2, id ), hx, hy );
    d2.xy = ( ( d2.xy * 2.0 - 1.0 ) * R ) * 0.5 + 0.5;
    c = mix( c, c2, k ); d = mix( d, d2, k );
  }
  float b = w * exp( 5.0 * ( c.a - 0.5 ) * ( 1.0 - 0.6 * far ) );
  C += c * b; D += d * b; W += b;
}
`;

const FRAG_MAIN = /* glsl */ `
  vec2 fuv = ( vW.xz + ${HALF}.5 ) / ${N}.0;
  vec2 nn = texture2D( tNormal, fuv ).rg * 2.0 - 1.0;
  vec3 mN = normalize( vec3( nn.x, sqrt( max( 0.0, 1.0 - dot( nn, nn ) ) ), nn.y ) );
  vec4 sf = texture2D( tSurf, fuv ), bm = texture2D( tBiome, ( vW.xz + ${HALF}.0 + 1.0 ) / ${BN * 2}.0 );
  float road = texture2D( tRoad, fuv ).r;
  dx3 = dFdx( vW ); dy3 = dFdy( vW );
  float dist = length( vFogRel ), far = smoothstep( 12.0, 75.0, dist );
  vec4 n1 = texture2D( tNoise, vW.xz * 0.0043 ), n2 = texture2D( tNoise, vW.xz * 0.031 ), n3 = texture2D( tNoise, vW.xz * 0.19 );
  float slope = mN.y + ( n2.b - 0.5 ) * 0.10 + ( n3.r - 0.5 ) * 0.05;
  float rockW = smoothstep( 0.84, 0.72, slope );
  float high = smoothstep( 62.0, 125.0, vW.y + ( n1.r - 0.5 ) * 50.0 );
  float snowW = smoothstep( 168.0, 205.0, vW.y + ( n1.g - 0.5 ) * 46.0 + n2.r * 14.0 ) * smoothstep( 0.52, 0.72, slope );
  float desert = smoothstep( 0.25, 0.75, bm.r + ( n2.r - 0.5 ) * 0.5 ) * smoothstep( 75.0, 48.0, vW.y ), forest = smoothstep( 0.3, 0.7, bm.g + ( n2.a - 0.5 ) * 0.7 ), gold = bm.a;
  float wet = smoothstep( 0.1, 0.85, bm.b + ( n3.b - 0.5 ) * 0.3 );
  float ruts = smoothstep( 0.55, 0.1, abs( abs( road ) - 0.85 + ( n3.r - 0.5 ) * 0.4 ) );
  float dirtR = sf.r, strip = sf.r * smoothstep( 0.62, 0.05, abs( road + ( n3.b - 0.5 ) * 0.7 ) ) * 0.55 * smoothstep( 0.3, 0.7, n2.b );
  dirtR = max( dirtR - strip, 0.0 );
  float w[10]; float rest = 1.0;
  for ( int i = 0; i < 10; i ++ ) w[ i ] = 0.0;
  w[8] = sf.g; rest *= 1.0 - sf.g;
  float sandR = sf.b * rest; rest -= sandR; w[5] += sandR * 0.55; w[7] += sandR * 0.45 * ( 0.4 + n3.g );
  w[1] += dirtR * rest; rest *= 1.0 - dirtR;
  w[9] = snowW * rest; rest *= 1.0 - snowW;
  float rk = rockW * rest; rest -= rk;
  w[6] += rk * desert; w[4] += rk * ( 1.0 - desert ) * max( forest * 0.8, 0.45 * ( 1.0 - high ) * smoothstep( 0.35, 0.65, n2.g ) ); w[3] += rk - w[6] - w[4];
  float shore = wet * rest; rest -= shore; w[7] += shore * 0.75; w[1] += shore * 0.25;
  float scree = high * rest; rest -= scree; w[7] += scree * 0.35; w[3] += scree * 0.4; w[0] += scree * 0.25;
  float ds = desert * rest; rest -= ds; w[5] += ds * smoothstep( 0.25, 0.55, n2.r ) ; w[6] += ds * ( 1.0 - smoothstep( 0.25, 0.55, n2.r ) );
  float fo = forest * rest; rest -= fo; w[2] += fo * ( 0.55 + 0.45 * smoothstep( 0.4, 0.6, n2.g ) ); w[0] += fo * 0.45 * ( 1.0 - smoothstep( 0.4, 0.6, n2.g ) );
  float worn = smoothstep( 0.60, 0.86, n2.g * 0.6 + n1.g * 0.45 ) * rest * 0.65; rest -= worn; w[1] += worn;
  w[0] += rest;

  vec4 C = vec4( 0.0 ), D = vec4( 0.0 ); float W = 0.0;
  vec2 p = vW.xz;
  layer( 0.0, w[0], p, 0.36, C, D, W, far, n2.a );
  layer( 1.0, w[1], p, 0.42, C, D, W, far, n2.a );
  layer( 2.0, w[2], p, 0.34, C, D, W, far, n2.a );
  layer( 5.0, w[5], p, 0.21, C, D, W, far, n2.a );
  layer( 7.0, w[7], p, 0.55, C, D, W, far, n2.a );
  layer( 8.0, w[8], p, 0.25, C, D, W, far, n2.a );
  layer( 9.0, w[9], p, 0.16, C, D, W, far, n2.a );
  layer( 6.0, w[6] * ( 1.0 - rockW ), p, 0.17, C, D, W, far, n2.a );
  vec3 flatC = C.rgb / max( W, 1e-4 ); D /= max( W, 1e-4 );
  vec2 t2 = D.xy * 2.0 - 1.0;
  vec3 wn = normalize( mN + vec3( t2.x, 0.0, - t2.y ) * ( 1.0 - 0.35 * far ) );
  float rough = D.z, ao = D.w;
  vec3 alb = flatC;
  // cliffs: triplanar rock
  float cliff = ( w[3] + w[4] + w[6] * rockW );
  if ( cliff > 0.02 ) {
    float id = w[6] * rockW > w[3] + w[4] ? 6.0 : w[4] > w[3] ? 4.0 : 3.0;
    vec3 bw = pow( abs( mN ), vec3( 4.0 ) ); bw /= bw.x + bw.y + bw.z;
    float s = mix( 0.22, 0.085, far * 0.8 );
    vec4 rc = vec4( 0.0 ), rd = vec4( 0.0 ); vec3 rn = mN;
    if ( bw.x > 0.05 ) { vec3 q = vec3( vW.z * s, - vW.y * s, id ); vec2 a = vec2( dx3.z, - dx3.y ) * s, b = vec2( dy3.z, - dy3.y ) * s; vec4 d = textureGrad( gNrm, q, a, b ); rc += textureGrad( gCol, q, a, b ) * bw.x; rd += d * bw.x; rn += vec3( 0.0, d.y * 2.0 - 1.0, d.x * 2.0 - 1.0 ) * bw.x; }
    if ( bw.y > 0.05 ) { vec3 q = vec3( vW.xz * s, id ); vec2 a = dx3.xz * s, b = dy3.xz * s; vec4 d = textureGrad( gNrm, q, a, b ); rc += textureGrad( gCol, q, a, b ) * bw.y; rd += d * bw.y; rn += vec3( d.x * 2.0 - 1.0, 0.0, 1.0 - d.y * 2.0 ) * bw.y; }
    if ( bw.z > 0.05 ) { vec3 q = vec3( vW.x * s, - vW.y * s, id ); vec2 a = vec2( dx3.x, - dx3.y ) * s, b = vec2( dy3.x, - dy3.y ) * s; vec4 d = textureGrad( gNrm, q, a, b ); rc += textureGrad( gCol, q, a, b ) * bw.z; rd += d * bw.z; rn += vec3( d.x * 2.0 - 1.0, d.y * 2.0 - 1.0, 0.0 ) * bw.z; }
    // strata
    rc.rgb *= 0.80 + 0.42 * texture2D( tNoise, vec2( vW.y * 0.045, ( vW.x + vW.z ) * 0.002 ) ).r;
    float k = W < 1e-4 ? 1.0 : clamp( ( cliff + ( rc.a - 0.5 ) * 0.5 * step( cliff, 0.98 ) ) * 1.4 - 0.15, 0.0, 1.0 );
    alb = mix( alb, rc.rgb, k ); wn = normalize( mix( wn, rn, k ) ); rough = mix( rough, rd.z, k ); ao = mix( ao, rd.w, k );
  }
  // large-scale colour drift
  float grassy = clamp( w[0] + w[2] * 0.4, 0.0, 1.0 ) * ( 1.0 - cliff );
  alb *= 0.78 + 0.44 * n1.r * ( 0.6 + 0.8 * n2.b );
  alb = mix( alb, alb * mix( vec3( 1.28, 1.06, 0.72 ), vec3( 0.86, 1.02, 0.92 ), smoothstep( 0.3, 0.7, n1.a ) ), grassy * 0.75 );
  alb = mix( alb, alb * vec3( 1.34, 1.05, 0.62 ), grassy * gold * 0.8 );
  // turf reads green between the blades; woodland floor is leaf litter with cushions of moss
  alb = mix( alb, alb * vec3( 0.80, 1.16, 0.70 ), clamp( w[0], 0.0, 1.0 ) * ( 1.0 - cliff ) * ( 1.0 - gold ) * ( 1.0 - desert ) );
  float moss = forest * ( 1.0 - cliff ) * ( 1.0 - sf.r ) * smoothstep( 0.42, 0.62, n3.g * 0.6 + n2.b * 0.5 );
  alb = mix( alb, vec3( 0.050, 0.092, 0.020 ) * ( 0.6 + 1.3 * n3.r ), moss * 0.75 );
  alb = mix( alb, alb * vec3( 1.05, 0.97, 0.88 ), desert * ( 1.0 - sf.g ) * 0.6 );
  alb *= 1.0 - 0.20 * ruts * sf.r;
  // asphalt: worn lanes and a faded centre line
  if ( sf.g > 0.3 ) {
    float gr = length( vec2( dFdx( road ), dFdy( road ) ) ) / max( length( dx3.xz ) + length( dy3.xz ), 1e-5 );
    float aa = clamp( fwidth( road ), 0.01, 0.4 );
    alb *= 1.0 + 0.28 * smoothstep( 1.1, 0.3, abs( abs( road ) - 1.9 ) );
    float ln = smoothstep( 0.065 + aa, 0.065, abs( abs( road ) - 0.13 ) ) * smoothstep( 1.6, 1.15, gr ) * min( 1.0, 0.13 / ( aa * 1.4 ) );
    ln *= smoothstep( 0.28, 0.55, n3.r * 0.6 + n2.b * 0.5 );
    alb = mix( alb, vec3( 0.52, 0.37, 0.075 ), ln * 0.85 ); rough = mix( rough, 0.62, ln );
  }
  gWetF = clamp( wet * 0.85 * ( 1.0 - 0.4 * n3.r ), 0.0, 1.0 );
  float rainW = bbSky.x;
  float puddle = rainW * smoothstep( 0.985, 0.998, mN.y ) * smoothstep( 0.50, 0.62, n2.r * 0.75 + n3.g * 0.3 + 0.10 * ( sf.g + sf.r ) ) * ( 1.0 - 0.75 * grassy );
  float damp = max( gWetF, rainW * 0.75 );
  alb *= 1.0 - 0.48 * damp; rough = mix( rough, rough * 0.55, damp );
  alb = mix( alb, alb * 0.6, puddle ); rough = mix( rough, 0.06, puddle ); wn = normalize( mix( wn, vec3( 0.0, 1.0, 0.0 ), puddle * 0.95 ) );
  // blades shade their own roots
  ao *= 1.0 - 0.22 * sf.a * ( 1.0 - far );
  diffuseColor.rgb = alb; gN = wn; gRough = clamp( rough, 0.05, 1.0 ); gAo = ao;
`;

const RANGES: Record<Quality, number> = { low: 60, medium: 76, high: 96, ultra: 130 };

/** Quadtree terrain, drawn as one instanced call; vertices morph between levels so nothing pops. */
export class Terrain {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private tiles: THREE.InstancedBufferAttribute;
  private r0 = { value: 96 };
  private detail = { value: 1 };
  private viewCount = 0;
  private allCount = 0;
  /** min/max height per quadtree node, per level */
  private bounds: { n: number; lo: Float32Array; hi: Float32Array }[] = [];
  private frustum = new THREE.Frustum();
  private box = new THREE.Box3();
  private m4 = new THREE.Matrix4();
  private extra: number[] = [];
  constructor(tex: GroundTex) {
    const f = fieldTextures();
    // one grid with a skirt (y = 1 marks the dropped rim)
    const pos: number[] = [], idx: number[] = [];
    const S = GRID + 1;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) pos.push(i / GRID, 0, j / GRID);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * S + i; idx.push(a, a + S + 1, a + 1, a, a + S, a + S + 1); }
    const rim: number[] = [];
    for (let i = 0; i < GRID; i++) rim.push(i);
    for (let i = 0; i < GRID; i++) rim.push(i * S + GRID);
    for (let i = GRID; i > 0; i--) rim.push(GRID * S + i);
    for (let i = GRID; i > 0; i--) rim.push(i * S);
    const base = pos.length / 3;
    for (const k of rim) pos.push(pos[k * 3], 1, pos[k * 3 + 2]);
    for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length; idx.push(rim[i], rim[j], base + i, rim[j], base + j, base + i); }
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.geo.setIndex(idx);
    this.tiles = new THREE.InstancedBufferAttribute(new Float32Array(900 * 4), 4);
    this.tiles.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aTile', this.tiles);
    this.makeBounds();

    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, shadowSide: THREE.FrontSide });
    const shared = { tHeight: { value: f.height }, uR0: this.r0, bbCam: G.bbCam };
    mat.defines = { ...mat.defines, BB_DRY: '' };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { tNormal: { value: f.normal }, tRoad: { value: f.road }, tSurf: { value: f.surf }, tBiome: { value: f.biome }, tNoise: { value: noiseTexture() }, gCol: { value: tex.col }, gNrm: { value: tex.nrm }, uDetail: this.detail });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS)
        .replace('#include <begin_vertex>', 'vec3 transformed = tileVertex( position ); vW = transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n' + FRAG_PARS)
        .replace('#include <map_fragment>', FRAG_MAIN)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( ( viewMatrix * vec4( gN, 0.0 ) ).xyz ); vec3 nonPerturbedNormal = normalize( ( viewMatrix * vec4( mN, 0.0 ) ).xyz );')
        .replace('#include <normal_fragment_maps>', '')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= gAo * gAo; reflectedLight.directDiffuse *= mix( 1.0, gAo, 0.35 );');
    };
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', 'vec3 transformed = tileVertex( position ); vW = transformed;');
    };
    this.mesh.customDepthMaterial = dm;
    this.mesh.onBeforeRender = () => { this.geo.instanceCount = this.viewCount; };
    this.mesh.onBeforeShadow = () => { this.geo.instanceCount = this.allCount; };
  }
  private makeBounds() {
    const n0 = (HALF * 2) / LEAF;
    let lo = new Float32Array(n0 * n0), hi = new Float32Array(n0 * n0);
    for (let j = 0; j < n0; j++)
      for (let i = 0; i < n0; i++) {
        let a = 1e9, b = -1e9;
        for (let y = 0; y <= LEAF; y += 2) for (let x = 0; x <= LEAF; x += 2) { const h = heights[(j * LEAF + y) * N + i * LEAF + x]; if (h < a) a = h; if (h > b) b = h; }
        lo[j * n0 + i] = a - 1; hi[j * n0 + i] = b + 1;
      }
    this.bounds.push({ n: n0, lo, hi });
    for (let l = 1; l <= LEVELS; l++) {
      const p = this.bounds[l - 1], n = p.n / 2;
      const a = new Float32Array(n * n), b = new Float32Array(n * n);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = [2 * j * p.n + 2 * i, 2 * j * p.n + 2 * i + 1, (2 * j + 1) * p.n + 2 * i, (2 * j + 1) * p.n + 2 * i + 1];
          a[j * n + i] = Math.min(...k.map((q) => p.lo[q])); b[j * n + i] = Math.max(...k.map((q) => p.hi[q]));
        }
      this.bounds.push({ n, lo: a, hi: b });
      lo = a; hi = b;
    }
  }
  setQuality(q: Quality) { this.r0.value = RANGES[q]; this.detail.value = q === 'low' ? 0 : 1; }
  update(cam: THREE.Camera): void {
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.viewCount = 0;
    this.extra.length = 0;
    const root = this.bounds[LEVELS].n;
    for (let j = 0; j < root; j++) for (let i = 0; i < root; i++) this.walk(LEVELS, i, j, cam.position.x, cam.position.z);
    const a = this.tiles.array as Float32Array;
    let n = this.viewCount;
    for (let i = 0; i < this.extra.length && n < 900; i += 4, n++) { a[n * 4] = this.extra[i]; a[n * 4 + 1] = this.extra[i + 1]; a[n * 4 + 2] = this.extra[i + 2]; a[n * 4 + 3] = this.extra[i + 3]; }
    this.allCount = n;
    this.tiles.clearUpdateRanges();
    this.tiles.addUpdateRange(0, n * 4);
    this.tiles.needsUpdate = true;
  }
  private walk(l: number, i: number, j: number, cx: number, cz: number) {
    const s = LEAF << l, x = i * s - HALF, z = j * s - HALF;
    const dx = Math.max(x - cx, 0, cx - x - s), dz = Math.max(z - cz, 0, cz - z - s);
    const d2 = dx * dx + dz * dz;
    if (l > 0) {
      const r = this.r0.value * (1 << (l - 1));
      if (d2 < r * r) { for (let k = 0; k < 4; k++) this.walk(l - 1, i * 2 + (k & 1), j * 2 + (k >> 1), cx, cz); return; }
    }
    const b = this.bounds[l], k = j * b.n + i;
    this.box.min.set(x, b.lo[k], z);
    this.box.max.set(x + s, b.hi[k], z + s);
    if (this.frustum.intersectsBox(this.box)) {
      if (this.viewCount >= 900) return;
      const a = this.tiles.array as Float32Array, o = this.viewCount++ * 4;
      a[o] = x; a[o + 1] = z; a[o + 2] = s; a[o + 3] = l;
    } else if (d2 < 200 * 200) this.extra.push(x, z, s, l); // unseen, but may throw a shadow into view
  }
  dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial?.dispose(); for (const t of Object.values(fieldTextures())) t.dispose(); }
}

/* ───────────── distant mountains ───────────── */
const RAINIER = { x: 2900, z: 1150, r: 1350, h: 1020 };
/** Ranges beyond the map edge and a Rainier-like volcano to the east-south-east. */
export function makeBackdrop(tex: GroundTex): THREE.Mesh {
  const pos: number[] = [], idx: number[] = [];
  const A = 420, R = 46;
  const H = (x: number, z: number) => {
    const d = Math.hypot(x, z);
    let h = 20 + ridged(x * 0.0017 + 3, z * 0.0017 + 8, 5) * 330 * smooth(1000, 1900, d) * smooth(3400, 2200, d) + fbm(x * 0.004, z * 0.004, 4) * 30;
    h = h * 0.9 + 40 * smooth(950, 1200, d);
    const q = Math.hypot(x - RAINIER.x, z - RAINIER.z) / RAINIER.r, an = Math.atan2(z - RAINIER.z, x - RAINIER.x);
    if (q < 1) {
      const cone = Math.pow(1 - q, 1.45) * (1 + 0.35 * q);
      const ribs = (ridged(an * 2.2 + 20, q * 2.4 + 5, 5) - 0.45) * 0.34 * smooth(0.02, 0.35, q) * (1 - q) + fbm(x * 0.006, z * 0.006, 4) * 0.045 * (1 - q);
      const top = smooth(0.09, 0.0, q) * 0.045;
      h = Math.max(h * smooth(0.35, 0.9, q), 0) + RAINIER.h * Math.max(0, cone + ribs - top);
    }
    return h;
  };
  const rows: number[] = [];
  for (let j = 0; j <= R; j++) rows.push(1010 + Math.pow(j / R, 1.35) * 2900);
  for (let j = 0; j <= R; j++)
    for (let i = 0; i < A; i++) { const a = (i / A) * Math.PI * 2, x = Math.cos(a) * rows[j], z = Math.sin(a) * rows[j]; pos.push(x, H(x, z) - (j ? 0 : 60), z); }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const k = (i + 1) % A, a = j * A + i, b = j * A + k, c = a + A, d = b + A; idx.push(a, b, c, b, d, c); }
  // a finer patch for the volcano
  const M = 150, off = pos.length / 3, W = RAINIER.r * 1.0;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = RAINIER.x + (i / M - 0.5) * 2 * W, z = RAINIER.z + (j / M - 0.5) * 2 * W; pos.push(x, H(x, z) + 3, z); }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = off + j * (M + 1) + i; idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  m.defines = { ...m.defines, BB_DRY: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gCol: { value: tex.col }, tNoise: { value: noiseTexture() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform mediump sampler2DArray gCol; uniform sampler2D tNoise;')
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 N0 = normalize( vWN );
        vec4 a = texture2D( tNoise, vW.xz * 0.0011 ), b = texture2D( tNoise, vW.xz * 0.006 ), c = texture2D( tNoise, vec2( vW.x + vW.z, vW.y * 2.0 ) * 0.004 );
        vec3 rock = texture( gCol, vec3( ( vW.xz + vW.yy ) * 0.008, 3.0 ) ).rgb * ( 0.6 + 0.7 * c.r );
        vec3 woods = mix( vec3( 0.022, 0.038, 0.022 ), vec3( 0.045, 0.062, 0.030 ), b.b ) * ( 0.7 + 0.6 * a.r );
        float sl = N0.y + ( b.r - 0.5 ) * 0.25;
        float tree = smoothstep( 330.0, 210.0, vW.y + ( a.g - 0.5 ) * 130.0 ) * smoothstep( 0.45, 0.66, sl );
        vec3 alb = mix( rock, woods, tree );
        float snow = smoothstep( 300.0, 430.0, vW.y + ( a.r - 0.5 ) * 170.0 + ( b.g - 0.5 ) * 80.0 ) * smoothstep( 0.34, 0.58, sl + ( vW.y - 500.0 ) * 0.0004 );
        alb = mix( alb, vec3( 0.80, 0.84, 0.90 ), snow );
        diffuseColor.rgb = alb;`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
