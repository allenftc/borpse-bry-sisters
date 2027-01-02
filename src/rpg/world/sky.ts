import * as THREE from 'three';
import { ATMOS_GLSL } from './atmosphere';
import { FOG_GLSL, G } from './globals';
import { noiseTexture } from './noise';

/** Radiance of the sky for a sun of irradiance 1, scaled to game units. */
export const SKY_GAIN = 15;

const LUT_W = 128, LUT_H = 64;
const MAP = /* glsl */ `
// azimuth from the sun 0..pi, elevation squeezed towards the horizon
vec2 skyUv( vec3 d, vec3 s ) {
  vec2 a = normalize( d.xz + 1e-5 ), b = normalize( s.xz + 1e-5 );
  float az = acos( clamp( dot( a, b ), -1.0, 1.0 ) ) / 3.14159265;
  return vec2( ( az * ${LUT_W - 1}.0 + 0.5 ) / ${LUT_W}.0, ( sqrt( clamp( asin( clamp( d.y, 0.0, 1.0 ) ) / 1.5707963, 0.0, 1.0 ) ) * ${LUT_H - 1}.0 + 0.5 ) / ${LUT_H}.0 );
}
`;

/** Sky dome: atmosphere lookup, sun, moon, stars, two cloud layers, and a ground colour for reflections. */
export class Sky {
  readonly mesh: THREE.Mesh;
  /** Separate scene for baking the environment map. */
  private envScene = new THREE.Scene();
  private lut = new THREE.WebGLRenderTarget(LUT_W, LUT_H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
  private lutMat: THREE.ShaderMaterial;
  private lutScene = new THREE.Scene();
  private lutCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private pmrem: THREE.PMREMGenerator;
  private env: THREE.WebGLRenderTarget | null = null;
  private lastY = 9;
  readonly u = {
    lut: { value: null as THREE.Texture | null }, noise: { value: noiseTexture() as THREE.Texture },
    sun: { value: new THREE.Vector3(0, 1, 0) }, moon: { value: new THREE.Vector3(0, -1, 0) },
    sunCol: { value: new THREE.Color() }, cloudLit: { value: new THREE.Color() }, cloudDark: { value: new THREE.Color() },
    night: { value: 0 }, cover: { value: 0.4 }, time: { value: 0 }, ground: { value: new THREE.Color(0.1, 0.1, 0.08) },
    bake: { value: 0 }, gain: { value: SKY_GAIN }, grey: { value: 0 }, other: { value: 0 },
  };
  constructor(private r: THREE.WebGLRenderer) {
    const quad = new THREE.PlaneGeometry(2, 2);
    this.lutMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { sun: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: ATMOS_GLSL + `varying vec2 vUv; uniform vec3 sun;
        void main(){
          float az = ( vUv.x * ${LUT_W}.0 - 0.5 ) / ${LUT_W - 1}.0 * 3.14159265, e = ( vUv.y * ${LUT_H}.0 - 0.5 ) / ${LUT_H - 1}.0;
          float el = e * e * 1.5707963;
          vec3 d = vec3( cos( az ) * cos( el ), sin( el ), sin( az ) * cos( el ) );
          vec3 s = vec3( sqrt( max( 0.0, 1.0 - sun.y * sun.y ) ), sun.y, 0.0 );
          gl_FragColor = vec4( atmosphere( d, s ), 1.0 );
        }`,
    });
    this.lutScene.add(new THREE.Mesh(quad, this.lutMat));
    this.lut.texture.wrapS = this.lut.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.u.lut.value = this.lut.texture;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
      uniforms: { ...this.u, ...G } as Record<string, THREE.IUniform>,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: FOG_GLSL + MAP + /* glsl */ `
        varying vec3 vDir; uniform sampler2D lut; uniform sampler2D noise; uniform vec3 sun; uniform vec3 moon; uniform vec3 sunCol; uniform vec3 cloudLit; uniform vec3 cloudDark; uniform vec3 ground;
        uniform float night; uniform float cover; uniform float time; uniform float bake; uniform float gain; uniform float grey; uniform float other;
        float hash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
        float fbmC( vec2 p ) {
          float a = texture2D( noise, p ).r, b = texture2D( noise, p * 2.7 + 0.31 ).g, c = texture2D( noise, p * 7.3 + vec2( time * 0.0006, 0.0 ) ).b;
          return a * 0.62 + b * 0.27 + c * 0.13;
        }
        void main() {
          vec3 d = normalize( vDir );
          vec3 up = vec3( d.x, max( d.y, 0.0 ), d.z );
          vec3 col = texture2D( lut, skyUv( normalize( up ), sun ) ).rgb * gain;
          col = mix( col, vec3( dot( col, vec3( 0.3, 0.5, 0.2 ) ) ) * 1.05, grey * 0.85 );
          float e = max( d.y, 0.0 );
          vec3 nightSky = mix( vec3( 0.020, 0.030, 0.055 ), vec3( 0.006, 0.011, 0.030 ), smoothstep( 0.0, 0.7, e ) ) * ( 1.0 - 0.5 * grey );
          col += nightSky * night;
          // stars
          if ( bake < 0.5 && night > 0.01 && d.y > 0.0 ) {
            vec3 q = d * 210.0, c = floor( q ); float h = hash( c );
            vec3 o = vec3( hash( c + 7.1 ), hash( c + 3.7 ), hash( c + 11.3 ) ) * 0.6 + 0.2;
            float s = smoothstep( 0.20, 0.0, length( fract( q ) - o ) ) * step( 0.985, h );
            float band = texture2D( noise, d.xz * 0.5 + d.y * 0.3 ).r * smoothstep( 0.45, 0.0, abs( dot( d, normalize( vec3( 0.5, 0.35, -0.79 ) ) ) ) );
            col += ( s * ( 0.35 + 1.8 * pow( hash( c + 1.3 ), 4.0 ) ) * mix( vec3( 1.0, 0.85, 0.7 ), vec3( 0.75, 0.85, 1.0 ), h * 60.0 - 59.1 ) + band * band * vec3( 0.022, 0.022, 0.032 ) ) * night * smoothstep( 0.02, 0.25, d.y ) * ( 1.0 - grey );
          }
          float sd = dot( d, sun ), md = dot( d, moon );
          if ( bake < 0.5 ) {
            float disc = smoothstep( 0.99988, 0.99993, sd );
            col += sunCol * ( disc * 60.0 + pow( max( sd, 0.0 ), 900.0 ) * 1.6 + pow( max( sd, 0.0 ), 90.0 ) * 0.10 ) * ( 1.0 - grey );
            if ( md > 0.9990 && night > 0.0 ) {
              vec3 mx = normalize( cross( moon, vec3( 0.0, 1.0, 0.0 ) ) ), my = cross( mx, moon );
              vec2 mp = vec2( dot( d, mx ), dot( d, my ) ) / 0.0262;
              float r = length( mp );
              float mz = sqrt( max( 0.0, 1.0 - r * r ) );
              float lit = smoothstep( -0.1, 0.35, dot( vec3( mp, mz ), normalize( vec3( 0.55, 0.25, 0.8 ) ) ) );
              float mare = 0.62 + 0.5 * texture2D( noise, mp * 0.11 + 0.4 ).r;
              col = mix( col, vec3( 1.0, 0.97, 0.88 ) * mare * lit * 1.5 + 0.01, smoothstep( 1.0, 0.94, r ) * night * ( 1.0 - grey ) );
            }
            col += vec3( 0.10, 0.12, 0.16 ) * pow( max( md, 0.0 ), 300.0 ) * night * ( 1.0 - grey );
          }
          // the other universe: a second, bitten moon, and ceiling panels very far up
          if ( other > 0.01 && bake < 0.5 && d.y > 0.0 ) {
            vec3 w2 = normalize( vec3( -0.42, 0.52, -0.74 ) );
            vec3 mx = normalize( cross( w2, vec3( 0.0, 1.0, 0.0 ) ) ), my = cross( mx, w2 );
            vec2 mp = vec2( dot( d, mx ), dot( d, my ) ) / 0.085;
            if ( dot( d, w2 ) > 0.9 ) {
              float r = length( mp ), mz = sqrt( max( 0.0, 1.0 - r * r ) );
              float bite = min( min( length( mp - vec2( 0.86, 0.62 ) ) - 0.44, length( mp - vec2( 1.02, 0.12 ) ) - 0.36 ), length( mp - vec2( 0.42, 1.0 ) ) - 0.34 );
              float lit2 = 0.45 + 0.75 * max( 0.0, dot( vec3( mp, mz ), normalize( vec3( -0.5, 0.5, 0.7 ) ) ) );
              float mare = 0.66 + 0.5 * texture2D( noise, mp * 0.14 + 0.2 ).r;
              float m2 = smoothstep( 1.0, 0.97, r ) * smoothstep( 0.0, 0.03, bite );
              col = mix( col, vec3( 1.0, 0.86, 0.60 ) * mare * lit2 * mix( 0.9, 0.55, night ), m2 * 0.86 * other );
            }
            if ( d.y > 0.35 ) {
              vec2 c2 = d.xz / d.y * 9.0, f2 = abs( fract( c2 ) - 0.5 ); float h2 = hash( vec3( floor( c2 ), 3.0 ) );
              float pane = smoothstep( 0.36, 0.33, f2.x ) * smoothstep( 0.2, 0.17, f2.y ) * step( 0.55, h2 );
              col += vec3( 1.0, 0.88, 0.5 ) * pane * ( 0.10 + 0.12 * night ) * smoothstep( 0.35, 0.8, d.y ) * other * ( h2 > 0.93 ? step( 0.4, fract( time * 1.7 + h2 * 9.0 ) ) : 1.0 );
            }
          }
          // clouds
          if ( d.y > 0.01 ) {
            vec2 w = vec2( 0.8, 0.6 ) * time;
            vec2 p = d.xz / ( d.y + 0.10 );
            vec2 ci = p * vec2( 0.05, 0.11 ) + w * 0.00015; ci += texture2D( noise, ci * 0.5 ).ra * 0.12;
            float cirrus = smoothstep( 0.42, 0.95, texture2D( noise, ci ).r * 0.7 + texture2D( noise, ci * vec2( 3.1, 5.7 ) ).b * 0.35 ) * smoothstep( 0.05, 0.4, d.y );
            col = mix( col, cloudLit * 0.9, cirrus * 0.38 * ( 1.0 - grey ) );
            vec2 q = p * 0.085 + w * 0.0005;
            float n = fbmC( q );
            float th = mix( 0.72, 0.30, cover );
            float dn = smoothstep( th, th + 0.20, n );
            if ( dn > 0.003 ) {
              vec2 sdv = normalize( sun.xz + 1e-4 ) * 0.014;
              float n2 = fbmC( q + sdv * ( sun.y > -0.05 ? 1.0 : -1.0 ) );
              float lit = clamp( 0.58 + ( n - n2 ) * 4.2 - ( dn - 0.5 ) * 0.38, 0.0, 1.0 );
              float rim = pow( max( sd, 0.0 ), 10.0 ) * ( 1.0 - dn ) * 1.6;
              vec3 cc = mix( cloudDark, cloudLit, lit ) + sunCol * rim * 0.45;
              float fade = smoothstep( 0.015, 0.22, d.y );
              col = mix( col, cc, dn * fade * 0.96 );
            }
          }
          // the last degrees melt into the fog so terrain edges never show
          vec3 f = bbFogColor( normalize( vec3( d.x, clamp( d.y, 0.0, 1.0 ), d.z ) ) );
          float tau = 1.0 - exp( - min( ( bbFogA.x * 2.0 / bbFogA.y * 0.05 + bbFogB.x * 3.0 ) * 900.0 / ( 1.0 + e * 26.0 ), 9.0 ) );
          col = mix( col, f, max( tau * bbFogA.w * smoothstep( 0.45, 0.0, e ), smoothstep( 0.055, 0.0, d.y ) ) );
          if ( bake > 0.5 ) col = mix( min( col, vec3( 6.0 ) ), ground, smoothstep( 0.02, -0.12, d.y ) );
          gl_FragColor = vec4( col, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const geo = new THREE.SphereGeometry(10, 32, 24);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 900; // after opaques: only fills what is left
    const m2 = new THREE.Mesh(geo, this.mat);
    m2.frustumCulled = false;
    this.envScene.add(m2);
    this.pmrem = new THREE.PMREMGenerator(r);
  }
  /** Re-render the lookup when the sun has moved. */
  updateLut(): void {
    if (Math.abs(this.u.sun.value.y - this.lastY) < 0.0008) return;
    this.lastY = this.u.sun.value.y;
    (this.lutMat.uniforms.sun.value as THREE.Vector3).copy(this.u.sun.value);
    const old = this.r.getRenderTarget();
    this.r.setRenderTarget(this.lut);
    this.r.render(this.lutScene, this.lutCam);
    this.r.setRenderTarget(old);
  }
  bakeEnv(): THREE.Texture {
    this.u.bake.value = 1;
    const sm = this.r.shadowMap.autoUpdate;
    this.r.shadowMap.autoUpdate = false;
    const next = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100);
    this.r.shadowMap.autoUpdate = sm;
    this.u.bake.value = 0;
    this.env?.dispose();
    this.env = next;
    return next.texture;
  }
  /** Environment made of a few glowing ceiling panels, for the Backrooms. */
  bakeIndoor(): THREE.Texture {
    const s = new THREE.Scene();
    const box = new THREE.Mesh(new THREE.BoxGeometry(20, 6, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.34, 0.30, 0.15), side: THREE.BackSide, fog: false }));
    s.add(box);
    const panel = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.7, 3.4), side: THREE.DoubleSide, fog: false });
    const pg = new THREE.PlaneGeometry(1.6, 1.6).rotateX(Math.PI / 2);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const m = new THREE.Mesh(pg, panel); m.position.set(i * 4, 2.9, j * 4); s.add(m); }
    const rt = this.pmrem.fromScene(s, 0.03, 0.1, 50);
    s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    return rt.texture;
  }
  dispose(): void { this.env?.dispose(); this.lut.dispose(); this.mat.dispose(); this.lutMat.dispose(); this.pmrem.dispose(); }
}
