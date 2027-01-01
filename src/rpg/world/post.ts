import * as THREE from 'three';
import type { Quality } from '../core/types';

export interface Grade { tint: THREE.Color; shadow: THREE.Color; sat: number; con: number; exposure: number; vignette: number; bloom: number }
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const DEPTH = /* glsl */ `
uniform sampler2D tDepth; uniform vec2 nf; uniform vec2 proj;
float lin( float d ) { return nf.x * nf.y / ( nf.y - d * ( nf.y - nf.x ) ); }
vec3 vpos( vec2 uv ) { float z = lin( texture2D( tDepth, uv ).x ); return vec3( ( uv * 2.0 - 1.0 ) * proj * z, z ); }
`;

/** Post stack: ambient occlusion, bloom, sun shafts, tone map and grade, anti-aliasing. */
export class Post {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private main!: THREE.WebGLRenderTarget;
  private ao: THREE.WebGLRenderTarget[] = [];
  private chain: THREE.WebGLRenderTarget[] = [];
  private shaft!: THREE.WebGLRenderTarget;
  private ldr: THREE.WebGLRenderTarget | null = null;
  private w = 0;
  private h = 0;
  private q: Quality = 'high';
  hurt = 0;
  low = 0;
  time = 0;
  readonly sun = { uv: new THREE.Vector2(), k: 0, col: new THREE.Color() };
  readonly grade: Grade = { tint: new THREE.Color(1, 1, 1), shadow: new THREE.Color(0, 0, 0), sat: 1.1, con: 1.05, exposure: 1, vignette: 0.25, bloom: 0.06 };
  private m: Record<string, THREE.ShaderMaterial>;
  constructor(private r: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mk = (fs: string, uniforms: Record<string, unknown>, extra: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...extra });
    const cam = () => ({ tDepth: null, nf: new THREE.Vector2(0.15, 2600), proj: new THREE.Vector2(1, 1) });
    this.m = {
      ao: mk(DEPTH + /* glsl */ `
        varying vec2 vUv; uniform vec2 px; uniform float steps;
        float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
        void main() {
          vec3 p = vpos( vUv );
          if ( p.z > 140.0 ) { gl_FragColor = vec4( 1.0, p.z, 0.0, 1.0 ); return; }
          vec3 a = vpos( vUv + vec2( px.x, 0.0 ) ) - p, b = p - vpos( vUv - vec2( px.x, 0.0 ) );
          vec3 c = vpos( vUv + vec2( 0.0, px.y ) ) - p, e = p - vpos( vUv - vec2( 0.0, px.y ) );
          vec3 n = normalize( cross( abs( a.z ) < abs( b.z ) ? a : b, abs( c.z ) < abs( e.z ) ? c : e ) );
          if ( n.z > 0.0 ) n = - n;
          float R = clamp( 0.55 + p.z * 0.03, 0.6, 2.2 );
          vec2 rad = R / ( p.z * proj );
          rad = min( rad * 0.5, vec2( 0.14 ) );
          float rot = ign( gl_FragCoord.xy ) * 6.2831853, jit = ign( gl_FragCoord.yx + 17.0 ), occ = 0.0;
          for ( float i = 0.0; i < 16.0; i ++ ) {
            if ( i >= steps ) break;
            float t = ( i + jit ) / steps; float an = rot + i * 2.3999632;
            vec3 s = vpos( vUv + vec2( cos( an ), sin( an ) ) * rad * ( 0.04 + t * t * 0.96 ) ) - p;
            float l2 = dot( s, s );
            occ += max( 0.0, dot( s, n ) / sqrt( l2 + 1e-4 ) - 0.12 - 0.0012 * p.z ) * smoothstep( R * R * 1.6, R * R * 0.2, l2 );
          }
          float v = clamp( 1.0 - occ / steps * 2.3, 0.0, 1.0 );
          gl_FragColor = vec4( mix( v, 1.0, smoothstep( 60.0, 140.0, p.z ) ), p.z, 0.0, 1.0 );
        }`, { ...cam(), px: new THREE.Vector2(), steps: 8 }),
      blur: mk(/* glsl */ `
        varying vec2 vUv; uniform sampler2D t; uniform vec2 dir;
        void main() {
          vec2 c = texture2D( t, vUv ).xy; float s = c.x, w = 1.0;
          for ( float i = -3.0; i <= 3.0; i ++ ) { if ( i == 0.0 ) continue; vec2 q = texture2D( t, vUv + dir * i ).xy; float k = exp( - i * i * 0.12 ) * max( 0.0, 1.0 - abs( q.y - c.y ) / ( 0.06 * c.y + 0.05 ) ); s += q.x * k; w += k; }
          gl_FragColor = vec4( s / w, c.y, 0.0, 1.0 );
        }`, { t: null, dir: new THREE.Vector2() }),
      down: mk(/* glsl */ `
        varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
        vec3 s( vec2 o ) { vec3 c = min( texture2D( t, vUv + o * px ).rgb, vec3( 24.0 ) ); return first > 0.5 ? c / ( 1.0 + dot( c, vec3( 0.3, 0.5, 0.2 ) ) * 0.25 ) : c; }
        void main() {
          vec3 c = s( vec2( 0.0 ) ) * 0.25 + ( s( vec2( -1.0, -1.0 ) ) + s( vec2( 1.0, -1.0 ) ) + s( vec2( -1.0, 1.0 ) ) + s( vec2( 1.0, 1.0 ) ) ) * 0.125
            + ( s( vec2( -2.0, 0.0 ) ) + s( vec2( 2.0, 0.0 ) ) + s( vec2( 0.0, -2.0 ) ) + s( vec2( 0.0, 2.0 ) ) ) * 0.0625;
          gl_FragColor = vec4( max( c, vec3( 0.0 ) ), 1.0 );
        }`, { t: null, px: new THREE.Vector2(), first: 0 }),
      up: mk(/* glsl */ `
        varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
        void main() {
          vec3 c = texture2D( t, vUv ).rgb * 0.25;
          c += ( texture2D( t, vUv + vec2( px.x, 0.0 ) ).rgb + texture2D( t, vUv - vec2( px.x, 0.0 ) ).rgb + texture2D( t, vUv + vec2( 0.0, px.y ) ).rgb + texture2D( t, vUv - vec2( 0.0, px.y ) ).rgb ) * 0.125;
          c += ( texture2D( t, vUv + px ).rgb + texture2D( t, vUv - px ).rgb + texture2D( t, vUv + vec2( px.x, - px.y ) ).rgb + texture2D( t, vUv + vec2( - px.x, px.y ) ).rgb ) * 0.0625;
          gl_FragColor = vec4( c * k, 1.0 );
        }`, { t: null, px: new THREE.Vector2(), k: 1 }, { blending: THREE.AdditiveBlending, transparent: true }),
      shaft: mk(DEPTH + /* glsl */ `
        varying vec2 vUv; uniform vec2 sunUv; uniform float aspect;
        float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
        void main() {
          vec2 d = ( sunUv - vUv ) / 20.0; vec2 p = vUv + d * ign( gl_FragCoord.xy ); float s = 0.0, w = 1.0;
          for ( int i = 0; i < 20; i ++ ) {
            vec2 o = ( p - sunUv ) * vec2( aspect, 1.0 );
            float in01 = step( 0.0, p.x ) * step( p.x, 1.0 ) * step( 0.0, p.y ) * step( p.y, 1.0 );
            s += step( 0.99999, texture2D( tDepth, p ).x ) * smoothstep( 0.5, 0.0, length( o ) ) * w * in01; w *= 0.955; p += d;
          }
          gl_FragColor = vec4( vec3( s / 20.0 ), 1.0 );
        }`, { ...cam(), sunUv: new THREE.Vector2(), aspect: 1.7 }),
      out: mk(/* glsl */ `
        varying vec2 vUv; uniform sampler2D tCol; uniform sampler2D tAo; uniform sampler2D tBloom; uniform sampler2D tShaft; uniform vec2 px;
        uniform float useAo; uniform float bloom; uniform float shaftK; uniform vec3 shaftCol; uniform float exposure; uniform vec3 tint; uniform vec3 shadow; uniform float sat; uniform float con; uniform float vig;
        uniform float hurt; uniform float low; uniform float time; uniform float luma; uniform float aspect;
        #include <tonemapping_pars_fragment>
        float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
        void main() {
          vec3 c = texture2D( tCol, vUv ).rgb;
          // restrained sharpening keeps foliage crisp after the resolve
          vec3 b4 = ( texture2D( tCol, vUv + vec2( px.x, 0.0 ) ).rgb + texture2D( tCol, vUv - vec2( px.x, 0.0 ) ).rgb + texture2D( tCol, vUv + vec2( 0.0, px.y ) ).rgb + texture2D( tCol, vUv - vec2( 0.0, px.y ) ).rgb ) * 0.25;
          vec3 mx = max( c, b4 );
          c = max( c + ( c - b4 ) * 0.22 / ( 1.0 + mx ), vec3( 0.0 ) );
          if ( useAo > 0.5 ) { float ao = texture2D( tAo, vUv ).x; float l = dot( c, vec3( 0.3, 0.5, 0.2 ) ); c *= mix( vec3( ao ), vec3( 1.0 ), clamp( l * 0.45, 0.0, 0.65 ) ) + vec3( 0.03, 0.012, 0.0 ) * ( 1.0 - ao ); }
          c = mix( c, texture2D( tBloom, vUv ).rgb, bloom );
          c += shaftCol * texture2D( tShaft, vUv ).r * shaftK;
          vec2 q = vUv - 0.5; float r2 = dot( q * vec2( 1.0, 0.85 ), q * vec2( 1.0, 0.85 ) );
          c *= tint * exposure * ( 1.0 - vig * smoothstep( 0.08, 0.62, r2 ) );
          c = AgXToneMapping( c );
          c = pow( c, vec3( 1.0 / 2.2 ) );
          float g = dot( c, vec3( 0.2627, 0.678, 0.0593 ) );
          c = max( mix( vec3( g ), c, sat * ( 1.0 - 0.62 * low ) ), vec3( 0.0 ) );
          c = clamp( c, 0.0, 1.0 );
          vec3 sc = c * c * ( 3.0 - 2.0 * c );
          c = mix( c, sc, con );
          c += shadow * ( 1.0 - g ) * ( 1.0 - g );
          float edge = smoothstep( 0.10, 0.55, r2 + 0.02 * sin( time * 5.0 ) * low );
          c = mix( c, vec3( 0.42, 0.03, 0.02 ), clamp( edge * ( hurt * 0.75 + low * ( 0.30 + 0.08 * sin( time * 5.0 ) ) ), 0.0, 0.8 ) );
          float n = ign( gl_FragCoord.xy + fract( time * 7.13 ) * 113.0 ) - 0.5;
          c += n * ( 0.016 * ( 1.0 - g * 0.7 ) + 0.004 );
          gl_FragColor = vec4( c, luma > 0.5 ? g : 1.0 );
        }`, { tCol: null, tAo: null, tBloom: null, tShaft: null, px: new THREE.Vector2(), useAo: 0, bloom: 0, shaftK: 0, shaftCol: new THREE.Color(), exposure: 1, tint: new THREE.Color(), shadow: new THREE.Color(), sat: 1, con: 0.2, vig: 0.2, hurt: 0, low: 0, time: 0, luma: 0, aspect: 1, toneMappingExposure: 1 }, { toneMapped: false }),
      fxaa: mk(/* glsl */ `
        varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
        void main() {
          float nw = texture2D( t, vUv + vec2( -1.0, -1.0 ) * px ).a, ne = texture2D( t, vUv + vec2( 1.0, -1.0 ) * px ).a, sw = texture2D( t, vUv + vec2( -1.0, 1.0 ) * px ).a, se = texture2D( t, vUv + px ).a;
          vec4 m = texture2D( t, vUv ); float lo = min( m.a, min( min( nw, ne ), min( sw, se ) ) ), hi = max( m.a, max( max( nw, ne ), max( sw, se ) ) );
          vec2 d = vec2( - ( ( nw + ne ) - ( sw + se ) ), ( nw + sw ) - ( ne + se ) );
          float rd = max( ( nw + ne + sw + se ) * 0.03125, 0.0078125 );
          d = clamp( d / ( min( abs( d.x ), abs( d.y ) ) + rd ), -8.0, 8.0 ) * px;
          vec4 a = 0.5 * ( texture2D( t, vUv + d * ( 1.0 / 3.0 - 0.5 ) ) + texture2D( t, vUv + d * ( 2.0 / 3.0 - 0.5 ) ) );
          vec4 b = a * 0.5 + 0.25 * ( texture2D( t, vUv - d * 0.5 ) + texture2D( t, vUv + d * 0.5 ) );
          gl_FragColor = vec4( ( b.a < lo || b.a > hi ) ? a.rgb : b.rgb, 1.0 );
        }`, { t: null, px: new THREE.Vector2() }),
      over: mk('varying vec2 vUv; uniform float k; void main(){ vec2 q = vUv - 0.5; gl_FragColor = vec4( 0.55, 0.04, 0.03, smoothstep( 0.08, 0.5, dot( q, q ) ) * k ); }', { k: 0 }, { transparent: true }),
    };
  }
  setQuality(q: Quality): void { this.q = q; this.w = 0; }
  private free() {
    this.main?.depthTexture?.dispose();
    for (const t of [this.main, this.shaft, this.ldr, ...this.ao, ...this.chain]) t?.dispose();
    this.ao = []; this.chain = []; this.ldr = null;
  }
  resize(w: number, h: number): void {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.free();
    const half = (x: number) => Math.max(1, x >> 1);
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
    const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q === 'high' || this.q === 'ultra' ? 4 : 0, depthTexture: depth, generateMipmaps: false });
    for (let i = 0; i < 2; i++) this.ao.push(new THREE.WebGLRenderTarget(half(w), half(h), hdr));
    let a = half(w), b = half(h);
    for (let i = 0; i < 6 && b > 4; i++) { this.chain.push(new THREE.WebGLRenderTarget(a, b, hdr)); a = half(a); b = half(b); }
    this.shaft = new THREE.WebGLRenderTarget(half(half(w)), half(half(h)), { ...hdr, type: THREE.UnsignedByteType });
    if (this.q === 'medium') this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  }
  private pass(name: string, to: THREE.WebGLRenderTarget | null, set: Record<string, unknown>) {
    const m = this.m[name];
    for (const k in set) m.uniforms[k].value = set[k];
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }
  private px = new THREE.Vector2();
  private cp = { nf: new THREE.Vector2(), proj: new THREE.Vector2() };
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera): void {
    const r = this.r, { w, h, px, grade } = this;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(scene, cam);
    const info = r.info.autoReset;
    r.info.autoReset = false;
    const auto = r.autoClear;
    r.autoClear = false;
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / cam.zoom;
    this.cp.nf.set(cam.near, cam.far);
    this.cp.proj.set(t * cam.aspect, t);
    const d = { tDepth: this.main.depthTexture, nf: this.cp.nf, proj: this.cp.proj };
    const fancy = this.q === 'high' || this.q === 'ultra';
    if (fancy) {
      this.pass('ao', this.ao[0], { ...d, px: px.set(1 / w, 1 / h), steps: this.q === 'ultra' ? 14 : 9 });
      this.pass('blur', this.ao[1], { t: this.ao[0].texture, dir: px.set(2 / w, 0) });
      this.pass('blur', this.ao[0], { t: this.ao[1].texture, dir: px.set(0, 2 / h) });
    }
    let src = this.main;
    for (const c of this.chain) { this.pass('down', c, { t: src.texture, px: px.set(1 / src.width, 1 / src.height), first: src === this.main ? 1 : 0 }); src = c; }
    for (let i = this.chain.length - 1; i > 0; i--) { const s = this.chain[i], o = this.chain[i - 1]; this.pass('up', o, { t: s.texture, px: px.set(1 / s.width, 1 / s.height), k: 0.85 }); }
    const shafts = fancy && this.sun.k > 0.01;
    if (shafts) this.pass('shaft', this.shaft, { ...d, sunUv: this.sun.uv, aspect: cam.aspect });
    this.pass('out', this.ldr, {
      tCol: this.main.texture, tAo: this.ao[0].texture, useAo: fancy ? 1 : 0, tBloom: this.chain[0].texture, bloom: grade.bloom / 3, tShaft: this.shaft.texture, shaftK: shafts ? this.sun.k : 0, shaftCol: this.sun.col,
      px: px.set(1 / w, 1 / h), exposure: grade.exposure, tint: grade.tint, shadow: grade.shadow, sat: grade.sat, con: grade.con, vig: grade.vignette, hurt: this.hurt, low: this.low, time: this.time, luma: this.ldr ? 1 : 0,
    });
    if (this.ldr) this.pass('fxaa', null, { t: this.ldr.texture, px: px.set(1 / w, 1 / h) });
    r.autoClear = auto;
    r.info.autoReset = info;
    r.setRenderTarget(null);
  }
  /** Damage vignette straight onto the canvas, for the quality level without a post stack. */
  overlay(): void {
    const k = Math.max(this.hurt * 0.8, this.low * 0.35);
    if (k < 0.01) return;
    const auto = this.r.autoClear;
    this.r.autoClear = false;
    this.pass('over', null, { k });
    this.r.autoClear = auto;
  }
  dispose(): void { this.free(); for (const k in this.m) this.m[k].dispose(); this.quad.geometry.dispose(); }
}
