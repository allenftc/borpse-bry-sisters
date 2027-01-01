import * as THREE from 'three';
import type { Ctx, DamageType, VfxApi } from '../core/types';
import { TYPE_INFO } from './damage';
import { glyphAtlas, particleAtlas, TILE } from './vfxTextures';

/** Trauma (0..1): the camera reads it, squares it and decays it. */
export const shakeState = { trauma: 0, decay: 1.6 };

export interface Emit {
  tile?: number;
  count?: number;
  color?: number;
  /** Second colour mixed in per particle. */
  color2?: number;
  /** HDR gain for glowing things. */
  gain?: number;
  alpha?: number;
  /** Random speed range. */
  speed?: [number, number];
  dir?: THREE.Vector3;
  /** 0 = along dir, 1 = any direction. */
  spread?: number;
  size?: [number, number];
  grow?: number;
  life?: [number, number];
  gravity?: number;
  drag?: number;
  add?: boolean;
  stretch?: boolean;
  /** Spawn jitter radius. */
  area?: number;
  flat?: boolean;
}
export interface VfxX extends VfxApi {
  emit(p: THREE.Vector3, e: Emit): void;
  /** One-frame camera-facing line (tracers, beams). Call every frame. */
  streak(a: THREE.Vector3, b: THREE.Vector3, width: number, color: number, alpha: number): void;
  /** Fading line that stays for `life` seconds. */
  tracer(a: THREE.Vector3, b: THREE.Vector3, width: number, color: number, life?: number): void;
  light(p: THREE.Vector3, color: number, intensity: number, seconds: number, distance?: number): void;
}
const Q: Record<string, number> = { low: 0.4, medium: 0.7, high: 1, ultra: 1.3 };
const MAXP = 4096, MAXG = 700, MAXR = 40, MAXQ = 2200;
const col = new THREE.Color(), col2 = new THREE.Color();
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();

interface Trail { a: THREE.Vector3[]; b: THREE.Vector3[]; t: number[]; n: number; head: number; getA(o: THREE.Vector3): void; getB(o: THREE.Vector3): void; color: number; on: boolean }
interface Bolt { pts: THREE.Vector3[]; n: number; t: number; life: number; w: number; color: number; live: boolean }
interface Beam { p: THREE.Vector3; color: number; live: boolean; seed: number }
const TRAIL_N = 14, TRAIL_LIFE = 0.17;

class Vfx implements VfxX {
  readonly name = 'vfx';
  private ctx!: Ctx;
  private t = 0;
  private k = 1;
  private uTime = { value: 0 };
  private uLight = { value: new THREE.Color(1, 1, 1) };
  // particles
  private pg = new THREE.InstancedBufferGeometry();
  private attrs: THREE.InstancedBufferAttribute[] = [];
  private head = 0;
  private dirtyN = 0;
  private dirtyFrom = 0;
  // ribbons
  private rg = new THREE.BufferGeometry();
  private rPos = new Float32Array(MAXQ * 12);
  private rDir = new Float32Array(MAXQ * 12);
  private rDat = new Float32Array(MAXQ * 12);
  private rCol = new Float32Array(MAXQ * 16);
  private q = 0;
  private trails: Trail[] = [];
  private bolts: Bolt[] = [];
  private beams: Beam[] = [];
  // glyphs
  private gg = new THREE.InstancedBufferGeometry();
  private gAttrs: THREE.InstancedBufferAttribute[] = [];
  private gHead = 0;
  private adv!: Float32Array;
  // ground rings
  private sg = new THREE.InstancedBufferGeometry();
  private sAttrs: THREE.InstancedBufferAttribute[] = [];
  private sHead = 0;
  private lights: { l: THREE.PointLight; t: number; life: number; i: number }[] = [];

  init(ctx: Ctx) {
    this.ctx = ctx;
    this.k = Q[ctx.quality] ?? 1;
    const atlas = particleAtlas();
    const quad = (g: THREE.InstancedBufferGeometry) => {
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
    };
    const inst = (g: THREE.InstancedBufferGeometry, names: [string, number][], n: number) => names.map(([k, s]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    });
    const add = (g: THREE.BufferGeometry, m: THREE.ShaderMaterial, order: number) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.name = 'vfx';
      mesh.matrixAutoUpdate = false;
      ctx.scene.add(mesh);
    };
    const base = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide } as const;
    const out = `#include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * al, al * (1.0 - ad));`;

    quad(this.pg);
    this.attrs = inst(this.pg, [['iP', 3], ['iV', 3], ['iA', 4], ['iB', 4], ['iC', 4], ['iR', 2]], MAXP);
    this.attrs[2].array.fill(-1000);
    this.pg.instanceCount = MAXP;
    add(this.pg, new THREE.ShaderMaterial({
      ...base, uniforms: { map: { value: atlas }, time: this.uTime, lit: this.uLight },
      vertexShader: `attribute vec3 iP,iV; attribute vec4 iA,iB,iC; attribute vec2 iR; uniform float time; varying vec2 u; varying vec4 vC; varying float vAdd; varying float vNear;
        void main(){
          float t = time - iA.x, f = t / max(iA.y, 0.001);
          if (f < 0.0 || f >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
          float k = max(iB.y, 0.001);
          float e = (1.0 - exp(-k*t)) / k;
          vec3 p = iP + iV * e; p.y -= 0.5 * iB.x * t * t;
          float flags = iB.w; bool stretch = mod(flags, 2.0) > 0.5; vAdd = flags > 1.5 ? 1.0 : 0.0;
          float size = mix(iA.z, iA.w, sqrt(f));
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vec2 q = position.xy;
          if (stretch) {
            vec3 v = iV * exp(-k*t); v.y -= iB.x * t;
            vec3 vv = (viewMatrix * vec4(v, 0.0)).xyz;
            float sp = length(vv.xy);
            vec2 d = sp > 0.001 ? vv.xy / sp : vec2(0.0,1.0);
            float len = size * (1.0 + min(sp * 0.35, 7.0));
            mv.xy += d * q.y * len + vec2(-d.y, d.x) * q.x * size;
          } else {
            float a = iR.x + iR.y * t; float c = cos(a), s = sin(a);
            mv.xy += mat2(c, s, -s, c) * q * size;
          }
          float tile = iB.z;
          u = (vec2(mod(tile, 4.0), floor(tile / 4.0)) + (vec2(q.x, -q.y) * 0.5 + 0.5)) / 4.0;
          vC = iC;
          vC.a *= (vAdd > 0.5 ? 1.0 - f*f : min(1.0, f * 9.0) * pow(1.0 - f, 1.3));
          vNear = smoothstep(0.3, 1.6, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 lit; varying vec2 u; varying vec4 vC; varying float vAdd; varying float vNear;
        void main(){ vec2 s = texture2D(map, u).rg; float al = s.r * vC.a * vNear; if (al < 0.004) discard; float ad = vAdd;
          gl_FragColor = vec4(vC.rgb * mix(lit * s.g, vec3(1.0), ad), 1.0);\n${out} }`,
    }), 20);

    const dyn = (a: Float32Array, s: number) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); return b; };
    this.rg.setAttribute('position', dyn(this.rPos, 3));
    this.rg.setAttribute('aD', dyn(this.rDir, 3));
    this.rg.setAttribute('aW', dyn(this.rDat, 3));
    this.rg.setAttribute('aC', dyn(this.rCol, 4));
    const idx = new Uint16Array(MAXQ * 6);
    for (let i = 0; i < MAXQ; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    this.rg.setIndex(new THREE.BufferAttribute(idx, 1));
    add(this.rg, new THREE.ShaderMaterial({
      ...base, uniforms: {},
      // aW: signed half width, across -1..1, soft (1 = beam profile, 0 = blade trail)
      vertexShader: `attribute vec3 aD, aW; attribute vec4 aC; varying vec4 vC; varying vec2 vW;
        void main(){ vec3 p = position; if (aW.x != 0.0) { vec3 s = cross(aD, cameraPosition - p); float l = length(s); if (l > 1e-5) p += s / l * aW.x; }
          vC = aC; vW = aW.yz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec4 vC; varying vec2 vW;
        void main(){ float x = abs(vW.x); float core = vW.y > 0.5 ? smoothstep(1.0, 0.0, x) * smoothstep(1.0, 0.0, x) + smoothstep(0.35, 0.0, x) : mix(0.15, 1.0, pow(vW.x * 0.5 + 0.5, 1.6)) * smoothstep(1.0, 0.94, vW.x);
          float al = clamp(vC.a * core, 0.0, 1.0); float ad = 0.85; if (al < 0.003) discard; gl_FragColor = vec4(vC.rgb * (0.9 + core * 0.9), 1.0);\n${out} }`,
    }), 21);

    quad(this.sg);
    this.sAttrs = inst(this.sg, [['iP', 3], ['iA', 3], ['iC', 3]], MAXR);
    this.sAttrs[1].array.fill(-1000);
    this.sg.instanceCount = MAXR;
    add(this.sg, new THREE.ShaderMaterial({
      ...base, uniforms: { time: this.uTime },
      vertexShader: `attribute vec3 iP, iA, iC; uniform float time; varying vec2 u; varying float f; varying vec3 c;
        void main(){ f = (time - iA.x) / max(iA.y, 0.001); if (f < 0.0 || f >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; } u = position.xy; c = iC;
          float r = iA.z * (1.0 - pow(1.0 - f, 2.6)); gl_Position = projectionMatrix * viewMatrix * vec4(iP + vec3(position.x * r, 0.12, position.y * r), 1.0); }`,
      fragmentShader: `varying vec2 u; varying float f; varying vec3 c;
        void main(){ float r = length(u); float w = 0.05 + 0.3 * (1.0 - f); float al = smoothstep(1.0 - w, 0.97, r) * smoothstep(1.0, 0.97, r) * pow(1.0 - f, 1.4) * 0.8; if (al < 0.004) discard; float ad = 0.6;
          gl_FragColor = vec4(c * 1.3, 1.0);\n${out} }`,
    }), 19);

    const gl = glyphAtlas();
    this.adv = gl.adv;
    quad(this.gg);
    this.gAttrs = inst(this.gg, [['iP', 3], ['iA', 4], ['iB', 3], ['iC', 3]], MAXG);
    this.gAttrs[1].array.fill(-1000);
    this.gg.instanceCount = MAXG;
    const gm = new THREE.ShaderMaterial({
      ...base, depthTest: false, uniforms: { map: { value: gl.tex }, time: this.uTime },
      // iA: birth, life, size, drift; iB: x offset (em), glyph, pop
      vertexShader: `attribute vec3 iP, iB, iC; attribute vec4 iA; uniform float time; varying vec2 u; varying vec3 c; varying float a;
        void main(){ float t = time - iA.x, f = t / max(iA.y, 0.001); if (f < 0.0 || f >= 1.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
          vec4 mv = viewMatrix * vec4(iP, 1.0); float d = max(1.5, -mv.z);
          float s = iA.z * (0.11 + d * 0.026);
          s *= 1.0 + iB.z * exp(-t * 16.0) * cos(t * 22.0);
          s *= mix(1.0, 0.75, smoothstep(0.6, 1.0, f));
          float e = 1.0 - exp(-t * 4.0);
          mv.xy += vec2(iA.w * e, (0.25 + 0.75 * e) * (0.35 + d * 0.03) - t * t * 0.25) ;
          mv.xy += vec2(iB.x + position.x * 0.5, position.y * 0.5) * s;
          u = (vec2(mod(iB.y, 16.0), floor(iB.y / 16.0)) + vec2(position.x, -position.y) * 0.5 + 0.5) / vec2(16.0, 6.0);
          c = iC; a = 1.0 - smoothstep(0.65, 1.0, f); gl_Position = projectionMatrix * mv; gl_Position.z = -gl_Position.w * 0.99; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 c; varying float a;
        void main(){ vec2 s = texture2D(map, u).rg; float al = s.g * a; if (al < 0.01) discard; float ad = 0.0; gl_FragColor = vec4(c * smoothstep(0.35, 0.65, s.r), 1.0);\n${out} }`,
    });
    add(this.gg, gm, 50);

    const nl = ctx.quality === 'low' ? 0 : ctx.quality === 'medium' ? 1 : 2;
    for (let i = 0; i < nl; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 14, 1.8);
      l.position.set(0, -500, 0);
      ctx.scene.add(l);
      this.lights.push({ l, t: 1, life: 1, i: 0 });
    }
  }

  /* ── particles ── */
  emit(p: THREE.Vector3, e: Emit) {
    const n = Math.max(1, Math.round((e.count ?? 1) * this.k));
    const [aP, aV, aA, aB, aC, aR] = this.attrs;
    col.set(e.color ?? 0xffffff);
    const mix = e.color2 !== undefined;
    if (mix) col2.set(e.color2!);
    const g = e.gain ?? 1, spread = e.spread ?? 1, [s0, s1] = e.speed ?? [0, 1], [z0, z1] = e.size ?? [0.1, 0.1], [l0, l1] = e.life ?? [0.5, 0.5];
    if (this.dirtyN === 0) this.dirtyFrom = this.head;
    for (let j = 0; j < n; j++) {
      const i = this.head;
      this.head = (this.head + 1) % MAXP;
      this.dirtyN++;
      va.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      if (e.flat) va.y = 0;
      va.normalize();
      if (e.dir) va.multiplyScalar(spread).addScaledVector(e.dir, 1 - spread * 0.5).normalize();
      const sp = s0 + Math.random() * (s1 - s0), ar = (e.area ?? 0) * Math.cbrt(Math.random());
      vb.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).multiplyScalar(ar);
      aP.setXYZ(i, p.x + vb.x, p.y + vb.y, p.z + vb.z);
      aV.setXYZ(i, va.x * sp, va.y * sp, va.z * sp);
      const z = z0 + Math.random() * (z1 - z0);
      aA.setXYZW(i, this.t, l0 + Math.random() * (l1 - l0), z, z * (e.grow ?? 1));
      aB.setXYZW(i, e.gravity ?? 0, e.drag ?? 0, e.tile ?? 0, (e.stretch ? 1 : 0) + (e.add ? 2 : 0));
      const m = mix ? Math.random() : 0, v = e.add ? 1 : 0.85 + Math.random() * 0.3;
      aC.setXYZW(i, (col.r + (col2.r - col.r) * m) * g * v, (col.g + (col2.g - col.g) * m) * g * v, (col.b + (col2.b - col.b) * m) * g * v, e.alpha ?? 1);
      aR.setXY(i, Math.random() * 6.28, (Math.random() - 0.5) * 3);
    }
  }
  burst(p: THREE.Vector3, o: { count?: number; color?: number; speed?: number; size?: number; life?: number; gravity?: number; up?: number }) {
    const size = o.size ?? 0.15, sp = o.speed ?? 3, life = o.life ?? 0.6, big = size >= 0.5;
    this.emit(p, {
      tile: big ? TILE.smokeA + Math.floor(Math.random() * 3) : TILE.dot, count: o.count ?? 10, color: o.color ?? 0xffffff, speed: [sp * 0.35, sp], size: [size * 0.5, size], grow: big ? 2 : 0.3,
      life: [life * 0.6, life * 1.2], gravity: o.gravity ?? 6, drag: 1.2, dir: o.up ? vc.set(0, 1, 0) : undefined, spread: o.up ? 0.6 : 1, area: size * 0.6, alpha: big ? 0.35 : 1, gain: big ? 1 : 1.3,
    });
  }
  dust(p: THREE.Vector3, n = 6) {
    vc.set(p.x, p.y + 0.12, p.z);
    this.emit(vc, { tile: TILE.smokeA + Math.floor(Math.random() * 3), count: n, color: 0xa8977a, color2: 0x8a7a60, speed: [0.5, 2.2], size: [0.22, 0.5], grow: 2.6, life: [0.5, 1.1], drag: 3, gravity: -0.25, alpha: 0.3, flat: true, area: 0.2 });
  }
  private glow(p: THREE.Vector3, size: number, color: number, life: number, gain = 2) {
    this.emit(p, { tile: TILE.glow, color, size: [size, size], grow: 1.25, life: [life, life], add: true, gain, speed: [0, 0] });
  }
  hit(p: THREE.Vector3, type: DamageType, crit: number) {
    const c = TYPE_INFO[type].color, k = 1 + crit * 0.35;
    this.emit(p, { tile: TILE.flare, color: 0xfff0d8, color2: c, size: [0.34 * k, 0.45 * k], grow: 1.5, life: [0.07, 0.11], add: true, gain: 2.4, speed: [0, 0] });
    const sparks = (n: number, color: number, gain = 2.5) => this.emit(p, { tile: TILE.streak, count: n * k, color, color2: 0xfff2c8, size: [0.02, 0.035], speed: [3, 9], life: [0.14, 0.34], gravity: 12, drag: 2.5, add: true, stretch: true, gain });
    switch (type) {
      case 'slash':
        sparks(4, 0xffe0b8);
        // marinade, not anything else
        this.emit(p, { tile: TILE.splash, count: 5 * k, color: 0x9a5224, color2: 0xc98238, size: [0.03, 0.07], speed: [2, 5], life: [0.3, 0.6], gravity: 13, stretch: true });
        break;
      case 'blunt': case 'pierce': case 'true':
        sparks(type === 'pierce' ? 8 : 5, 0xffc880);
        this.emit(p, { tile: TILE.smokeB, count: 3, color: 0xc9bda6, size: [0.14, 0.26], grow: 2.2, speed: [0.5, 2], life: [0.25, 0.45], drag: 4, alpha: 0.35 });
        break;
      case 'heat': case 'blast':
        sparks(8, 0xff8a30, 3.5);
        this.emit(p, { tile: TILE.flame, count: 4 * k, color: 0xff7a22, color2: 0xffc050, size: [0.12, 0.28], grow: 1.5, speed: [0.4, 1.8], life: [0.2, 0.45], gravity: -4, add: true, gain: 2 });
        break;
      case 'cold':
        this.emit(p, { tile: TILE.shard, count: 7 * k, color: 0xd4efff, color2: 0x8fc8ee, size: [0.03, 0.08], speed: [2, 5], life: [0.35, 0.7], gravity: 11 });
        this.emit(p, { tile: TILE.smokeC, count: 2, color: 0xdcefff, size: [0.2, 0.35], grow: 2, speed: [0.2, 0.8], life: [0.5, 0.8], alpha: 0.3 });
        break;
      case 'shock': case 'magnetic':
        sparks(7, c, 3.5);
        this.emit(p, { tile: TILE.wisp, count: 2, color: c, size: [0.3, 0.55], life: [0.08, 0.16], add: true, gain: 2.2, speed: [0, 0.5] });
        break;
      case 'toxin': case 'corrosive': case 'viral':
        this.emit(p, { tile: TILE.splash, count: 7 * k, color: c, size: [0.03, 0.075], speed: [2, 5], life: [0.35, 0.7], gravity: 11, stretch: true });
        this.emit(p, { tile: TILE.bubble, count: 3, color: c, size: [0.05, 0.11], speed: [0.3, 1], life: [0.5, 0.9], gravity: -1 });
        break;
      case 'gas':
        this.emit(p, { tile: TILE.smokeA, count: 4, color: 0x8ca658, size: [0.25, 0.5], grow: 2, speed: [0.4, 1.3], life: [0.5, 1], drag: 2, alpha: 0.35 });
        break;
      case 'radiation':
        sparks(6, 0xffe070, 3);
        this.glow(p, 0.5, 0xffd860, 0.18, 1.2);
    }
    if (crit > 1) this.emit(p, { tile: TILE.streak, count: 10, color: crit > 2 ? 0xff5a30 : 0xffa040, size: [0.03, 0.05], speed: [6, 13], life: [0.15, 0.35], drag: 3, add: true, stretch: true, gain: 4 });
  }
  explosion(p: THREE.Vector3, r: number, color = 0xffa050) {
    const hot = col.set(color).getHSL({ h: 0, s: 0, l: 0 });
    const warm = hot.h < 0.17 || hot.h > 0.93;
    const core = warm ? 0xffb050 : color;
    this.emit(p, { tile: TILE.flare, color: 0xfff4de, size: [r * 0.9, r * 0.9], grow: 1.3, life: [0.1, 0.12], add: true, gain: 4, speed: [0, 0] });
    this.glow(p, r * 1.1, core, 0.28, 1.6);
    this.emit(p, { tile: TILE.flame, count: 10 + r * 3, color: core, color2: warm ? 0xff5a18 : color, size: [r * 0.16, r * 0.32], grow: 1.9, speed: [r * 0.6, r * 2.2], life: [0.22, 0.5], drag: 4, gravity: -3, add: true, gain: 1.8, area: r * 0.25 });
    this.emit(p, { tile: TILE.smokeA, count: 7 + r * 2, color: warm ? 0x4a423a : 0x77727a, color2: 0x8f8579, size: [r * 0.22, r * 0.4], grow: 2.4, speed: [r * 0.4, r * 1.3], life: [0.7, 1.5], drag: 3, gravity: -1, alpha: 0.42, area: r * 0.35 });
    this.emit(p, { tile: TILE.streak, count: 14 + r * 3, color: core, color2: 0xfff0c0, size: [0.03, 0.06], speed: [r * 2.5, r * 6], life: [0.25, 0.6], gravity: 14, drag: 2, add: true, stretch: true, gain: 4 });
    this.emit(p, { tile: TILE.clod, count: 8, color: 0x5a4a38, color2: 0x7a6a50, size: [0.05, 0.12], speed: [r * 1.2, r * 3], life: [0.5, 1], gravity: 16, drag: 0.6, dir: vc.set(0, 1, 0), spread: 0.8 });
    this.ring(p, r * 1.15, warm ? 0xffd9a8 : color, 0.4);
    this.light(p, core, 40 * r, 0.3, r * 5 + 4);
    const d = this.ctx.camera.position.distanceTo(p);
    this.shake(Math.min(0.55, 0.14 * r) * Math.max(0, 1 - d / 40), 0.5);
  }
  ring(p: THREE.Vector3, r: number, color: number, seconds = 0.5) {
    const i = this.sHead;
    this.sHead = (i + 1) % MAXR;
    col.set(color);
    this.sAttrs[0].setXYZ(i, p.x, p.y, p.z);
    this.sAttrs[1].setXYZ(i, this.t, seconds, r);
    this.sAttrs[2].setXYZ(i, col.r, col.g, col.b);
    for (const a of this.sAttrs) a.needsUpdate = true;
  }
  light(p: THREE.Vector3, color: number, intensity: number, seconds: number, distance = 14) {
    let best = this.lights[0];
    for (const l of this.lights) if (l.t / l.life > best.t / best.life) best = l;
    if (!best) return;
    best.l.position.set(p.x, p.y + 0.4, p.z);
    best.l.color.set(color);
    best.l.distance = distance;
    best.i = intensity;
    best.t = 0;
    best.life = seconds;
  }

  /* ── numbers and words ── */
  private word(p: THREE.Vector3, s: string, size: number, color: number, life: number, pop: number, drift: number) {
    let w = 0;
    for (let i = 0; i < s.length; i++) w += this.adv[s.charCodeAt(i) - 32] ?? 0.5;
    let x = -w / 2;
    col.set(color);
    const [aP, aA, aB, aC] = this.gAttrs;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i) - 32;
      if (c < 0 || c > 95) continue;
      const g = this.gHead;
      this.gHead = (g + 1) % MAXG;
      aP.setXYZ(g, p.x, p.y, p.z);
      aA.setXYZW(g, this.t, life, size, drift);
      aB.setXYZ(g, x + this.adv[c] / 2, c, pop);
      aC.setXYZ(g, col.r, col.g, col.b);
      x += this.adv[c];
    }
    for (const a of this.gAttrs) a.needsUpdate = true;
  }
  number(p: THREE.Vector3, amount: number, type: DamageType, crit: number) {
    const n = Math.round(amount);
    if (n <= 0) return;
    const s = n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e5 ? Math.round(n / 1e3) + 'K' : String(n);
    const color = crit >= 3 ? 0xff3a28 : crit === 2 ? 0xff8c1e : crit === 1 ? 0xffd83a : type === 'magnetic' ? 0xffc48a : mixWhite(TYPE_INFO[type].color);
    this.word(p, crit >= 3 ? s + '!!' : crit === 2 ? s + '!' : s, crit ? 1.35 + crit * 0.22 : 1, color, crit ? 1.05 : 0.8, crit ? 0.9 : 0.45, (Math.random() - 0.5) * 1.1);
  }
  text(p: THREE.Vector3, s: string, color = '#ffffff') {
    this.word(p, s.normalize('NFKD').replace(/[^\x20-\x7e]/g, ''), 1.05, new THREE.Color(color).getHex(), 1.2, 0.4, 0);
  }

  /* ── ribbons ── */
  private vert(k: number, x: number, y: number, z: number, d: THREE.Vector3, w: number, u: number, soft: number, a: number) {
    const i = k * 3, P = this.rPos, D = this.rDir, W = this.rDat;
    P[i] = x; P[i + 1] = y; P[i + 2] = z;
    D[i] = d.x; D[i + 1] = d.y; D[i + 2] = d.z;
    W[i] = w; W[i + 1] = u; W[i + 2] = soft;
    const c = k * 4;
    this.rCol[c] = col.r; this.rCol[c + 1] = col.g; this.rCol[c + 2] = col.b; this.rCol[c + 3] = a;
  }
  /** Camera-facing segment; colour comes from `col`. */
  private seg(a: THREE.Vector3, b: THREE.Vector3, wa: number, wb: number, aa: number, ab: number) {
    if (this.q >= MAXQ) return;
    const k = this.q++ * 4;
    vc.copy(b).sub(a).normalize();
    this.vert(k, a.x, a.y, a.z, vc, wa, -1, 1, aa);
    this.vert(k + 1, a.x, a.y, a.z, vc, -wa, 1, 1, aa);
    this.vert(k + 2, b.x, b.y, b.z, vc, wb, -1, 1, ab);
    this.vert(k + 3, b.x, b.y, b.z, vc, -wb, 1, 1, ab);
  }
  streak(a: THREE.Vector3, b: THREE.Vector3, width: number, color: number, alpha: number) {
    col.set(color);
    this.seg(a, b, width * 0.3, width, alpha * 0.1, alpha);
  }
  private boltSlot(n: number): Bolt {
    let s = this.bolts.find((x) => !x.live);
    if (!s) this.bolts.push((s = { pts: [], n: 0, t: 0, life: 0, w: 0, color: 0, live: false }));
    while (s.pts.length < n) s.pts.push(new THREE.Vector3());
    s.n = n;
    s.t = 0;
    s.live = true;
    return s;
  }
  bolt(a: THREE.Vector3, b: THREE.Vector3, color = 0xa9c4ff) {
    const len = a.distanceTo(b), n = Math.min(14, 4 + Math.ceil(len * 1.6));
    for (let k = 0; k < 2; k++) {
      const s = this.boltSlot(n);
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), j = (i === 0 || i === n - 1 ? 0 : 1) * Math.min(0.5, 0.06 + len * 0.055) * (1 + k * 0.7);
        s.pts[i].lerpVectors(a, b, f);
        s.pts[i].x += (Math.random() - 0.5) * 2 * j;
        s.pts[i].y += (Math.random() - 0.5) * 2 * j;
        s.pts[i].z += (Math.random() - 0.5) * 2 * j;
      }
      s.life = 0.13 + Math.random() * 0.08;
      s.w = k ? 0.022 : 0.055;
      s.color = color;
    }
    this.glow(b, 0.35, color, 0.12, 1.4);
  }
  tracer(a: THREE.Vector3, b: THREE.Vector3, width: number, color: number, life = 0.09) {
    const s = this.boltSlot(2);
    s.pts[0].copy(a);
    s.pts[1].copy(b);
    s.life = life;
    s.w = width;
    s.color = color;
  }
  trail(getA: (o: THREE.Vector3) => void, getB: (o: THREE.Vector3) => void, color: number): () => void {
    let t = this.trails.find((x) => !x.on && x.n === 0);
    if (!t) {
      t = { a: [], b: [], t: [], n: 0, head: 0, getA, getB, color, on: true };
      for (let i = 0; i < TRAIL_N; i++) { t.a.push(new THREE.Vector3()); t.b.push(new THREE.Vector3()); t.t.push(0); }
      this.trails.push(t);
    }
    const tr = t;
    tr.getA = getA; tr.getB = getB; tr.color = color; tr.on = true; tr.n = 0; tr.head = 0;
    return () => { if (tr.getA === getA) tr.on = false; };
  }
  beam(p: THREE.Vector3, color: number) {
    const b: Beam = { p: p.clone(), color, live: true, seed: Math.random() * 9 };
    this.beams.push(b);
    return { remove: () => { const i = this.beams.indexOf(b); if (i >= 0) this.beams.splice(i, 1); }, move: (q: THREE.Vector3) => { b.p.copy(q); } };
  }
  shake(amount: number, seconds = 0.5) {
    shakeState.trauma = Math.min(1, Math.max(shakeState.trauma, shakeState.trauma * 0.6 + amount));
    shakeState.decay = 1 / Math.max(0.15, seconds);
  }

  update(dt: number, ctx: Ctx) {
    this.q = 0;
    this.t += dt;
    this.uTime.value = this.t;
    const h = ctx.gfx.hour ?? 12;
    const day = THREE.MathUtils.smoothstep(h, 5, 7.5) * (1 - THREE.MathUtils.smoothstep(h, 18, 20.5));
    const inside = ctx.world.region === 'backrooms' ? 0.8 : day;
    this.uLight.value.setRGB(0.16 + inside * 0.94, 0.18 + inside * 0.9, 0.26 + inside * 0.8);
    for (const l of this.lights) {
      if (l.t >= l.life) continue;
      l.t += dt;
      l.l.intensity = l.i * Math.max(0, 1 - l.t / l.life) ** 2;
    }
  }
  lateUpdate(dt: number, ctx: Ctx) {
    if (this.dirtyN) {
      for (const a of this.attrs) {
        // ranges pile up until the renderer uploads them
        if (this.dirtyFrom + this.dirtyN <= MAXP) a.addUpdateRange(this.dirtyFrom * a.itemSize, this.dirtyN * a.itemSize);
        else a.addUpdateRange(0, MAXP * a.itemSize);
        a.needsUpdate = true;
      }
      this.dirtyN = 0;
    }
    for (const b of this.bolts) {
      if (!b.live) continue;
      b.t += dt;
      if (b.t >= b.life) { b.live = false; continue; }
      const f = 1 - b.t / b.life;
      col.set(b.color).multiplyScalar(2.2);
      for (let i = 0; i < b.n - 1; i++) this.seg(b.pts[i], b.pts[i + 1], b.w * f, b.w * f, f, f);
    }
    for (const t of this.trails) this.drawTrail(t, dt);
    const cam = ctx.camera.position;
    for (const b of this.beams) {
      const d = cam.distanceTo(b.p);
      if (d > 260) continue;
      const pulse = 0.85 + Math.sin(this.t * 2.4 + b.seed) * 0.15, w = 0.16 + d * 0.0025, hgt = 2.2 + Math.min(9, d * 0.12);
      col.set(b.color).multiplyScalar(1.4);
      va.copy(b.p);
      vb.copy(b.p).y += hgt;
      this.seg(va, vb, w, w * 0.35, 0.5 * pulse, 0);
      vb.copy(b.p).y += hgt * 0.45;
      this.seg(va, vb, w * 0.3, w * 0.12, 0.9 * pulse, 0);
    }
    this.rg.setDrawRange(0, this.q * 6);
    for (const k of ['position', 'aD', 'aW', 'aC']) {
      const a = this.rg.attributes[k] as THREE.BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.q * 4 * a.itemSize);
      a.needsUpdate = this.q > 0;
    }
  }
  private drawTrail(t: Trail, dt: number) {
    if (!t.on && t.n === 0) return;
    for (let i = 0; i < t.n; i++) t.t[(t.head - 1 - i + TRAIL_N * 2) % TRAIL_N] += dt;
    if (t.on && dt > 0) {
      t.getA(t.a[t.head]);
      t.getB(t.b[t.head]);
      t.t[t.head] = 0;
      t.head = (t.head + 1) % TRAIL_N;
      t.n = Math.min(TRAIL_N, t.n + 1);
    }
    const at = (i: number) => (t.head - 1 - Math.min(Math.max(i, 0), t.n - 1) + TRAIL_N * 2) % TRAIL_N;
    while (t.n > 0 && t.t[at(t.n - 1)] > TRAIL_LIFE) t.n--;
    if (t.n < 2) return;
    col.set(t.color).multiplyScalar(1.15);
    const SUB = 3;
    let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0, pa = 0;
    vc.set(0, 1, 0);
    for (let s = 0; s <= (t.n - 1) * SUB; s++) {
      const i = Math.floor(s / SUB), f = s / SUB - i;
      const i0 = at(i - 1), i1 = at(i), i2 = at(i + 1), i3 = at(i + 2);
      cr(t.a[i0], t.a[i1], t.a[i2], t.a[i3], f, va);
      cr(t.b[i0], t.b[i1], t.b[i2], t.b[i3], f, vb);
      const al = 0.62 * Math.max(0, 1 - (t.t[i1] + (t.t[i2] - t.t[i1]) * f) / TRAIL_LIFE);
      if (s > 0 && this.q < MAXQ) {
        const k = this.q++ * 4;
        this.vert(k, px, py, pz, vc, 0, -1, 0, pa);
        this.vert(k + 1, qx, qy, qz, vc, 0, 1, 0, pa);
        this.vert(k + 2, va.x, va.y, va.z, vc, 0, -1, 0, al);
        this.vert(k + 3, vb.x, vb.y, vb.z, vc, 0, 1, 0, al);
      }
      px = va.x; py = va.y; pz = va.z; qx = vb.x; qy = vb.y; qz = vb.z; pa = al;
    }
  }
}
function cr(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, o: THREE.Vector3) {
  const a = -0.5 * t + t * t - 0.5 * t ** 3, b = 1 - 2.5 * t * t + 1.5 * t ** 3, c = 0.5 * t + 2 * t * t - 1.5 * t ** 3, d = -0.5 * t * t + 0.5 * t ** 3;
  o.set(p0.x * a + p1.x * b + p2.x * c + p3.x * d, p0.y * a + p1.y * b + p2.y * c + p3.y * d, p0.z * a + p1.z * b + p2.z * c + p3.z * d);
}
const mw = new THREE.Color(), WHITE = new THREE.Color(0xffffff);
const mixWhite = (c: number) => mw.set(c).lerp(WHITE, 0.45).getHex();
export function createVfx(): VfxApi { return new Vfx(); }
