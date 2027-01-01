import * as THREE from 'three';
import type { Ctx, RegionId } from '../../core/types';
import { onTick, windTime } from '../kit/anim';
import { glow, type Builder, type Mat, type V3 } from '../kit/build';

/** Helpers shared by Puyallup, the Smash Battles Strip, the campus and the Backrooms. */
export const PI = Math.PI;
export const TAU = PI * 2;
export const DARKGLASS: Mat = { id: 'plain', roughness: 0.07, metalness: 0.75 };
export const GLOSS: Mat = { id: 'plain', roughness: 0.22, metalness: 0.25 };
export const CHROME: Mat = { id: 'plain', roughness: 0.16, metalness: 1 };

/** Ribbon that follows the ground along a polyline in the current frame (roads, paths, painted lines). */
export function drape(b: Builder, mat: Mat, pts: [number, number][], w: number, lift: number, o: { tint?: number; smooth?: number; cross?: number } = {}) {
  let P = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  if (o.smooth) P = new THREE.SplineCurve(P).getPoints(o.smooth);
  const nx = o.cross ?? Math.max(1, Math.round(w / 2.5));
  const len = P.reduce((s, p, i) => (i ? s + p.distanceTo(P[i - 1]) : 0), 0);
  const n = Math.max(P.length - 1, Math.round(len / 2.5));
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const at = (t: number) => {
    const d = t * len;
    let i = 1;
    while (i < P.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    return { p: P[i - 1].clone().lerp(P[i], f), i };
  };
  const dirAt = (i: number) => P[i].clone().sub(P[i - 1]).normalize();
  b.sheet(mat, nx, n, (u, v) => {
    const { p, i } = at(v);
    const d = dirAt(i);
    // mitre at the corners
    const q = at(Math.min(1, v + 0.4 / len)).i, r = at(Math.max(0, v - 0.4 / len)).i;
    d.add(dirAt(q)).add(dirAt(r)).normalize();
    const x = p.x - d.y * (u - 0.5) * w, z = p.y + d.x * (u - 0.5) * w;
    return [x, b.gy(x, z) + lift, z];
  }, { tint: o.tint, vary: 0.02 });
}

/** Flat painted rectangle on the ground (lines, stains). Not solid. */
export function decal(b: Builder, x: number, z: number, w: number, d: number, y: number, tint: number, yaw = 0, mat: Mat = { id: 'plain', roughness: 0.9 }) {
  b.local(x, y, z, yaw, () => b.poly(mat, [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]], { tint, vary: 0.1 }));
}
/** Irregular puddle or stain. */
export function blob(b: Builder, mat: Mat, x: number, y: number, z: number, r: number, h: number, tint: number, seed = 0) {
  const n = 26, rad = (a: number) => r * (1 + 0.16 * Math.sin(a * 2 + seed) + 0.12 * Math.sin(a * 3 + seed * 2.3) + 0.07 * Math.sin(a * 7 + seed * 5));
  b.sheet(mat, n, 4, (u, v) => { const a = -u * TAU, k = 1 - v; return [x + Math.sin(a) * rad(a) * k, y + h * (1 - Math.pow(k, 4)), z + Math.cos(a) * rad(a) * k]; }, { tint, vary: 0.02 });
}

/* ───────── repeated moving things ───────── */
export type Poser = (i: number, m: THREE.Matrix4) => void;
/** Build an object once, draw it n times with its own matrix (world space). Call the returned binder after b.finish(). */
export function instancer(b: Builder, n: number, fn: () => void): () => { pose(p: Poser): void; meshes: THREE.InstancedMesh[] } {
  const g = b.moving(0, 0, 0, 0, fn);
  return () => {
    const meshes: THREE.InstancedMesh[] = [];
    for (const c of [...g.children]) {
      const m = c as THREE.Mesh, im = new THREE.InstancedMesh(m.geometry, m.material, n);
      im.frustumCulled = false;
      im.castShadow = m.castShadow;
      im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      meshes.push(im);
      b.group.add(im);
    }
    (g.parent ?? g).removeFromParent();
    const mt = new THREE.Matrix4();
    return {
      meshes,
      pose(p) {
        for (let i = 0; i < n; i++) { p(i, mt); for (const im of meshes) im.setMatrixAt(i, mt); }
        for (const im of meshes) im.instanceMatrix.needsUpdate = true;
      },
    };
  };
}

/* ───────── fire ───────── */
const fireVert = /* glsl */ `
attribute vec4 spot; attribute float seed; uniform float uT; varying vec2 vUv; varying float vSeed;
void main(){ vUv=uv; vSeed=seed;
  vec3 p=(modelMatrix*vec4(spot.xyz,1.)).xyz; vec3 v=cameraPosition-p; vec2 d=normalize(v.xz+1e-5);
  vec3 side=vec3(d.y,0.,-d.x); float w=spot.w;
  p+=side*position.x*w + vec3(0.,(position.y+.5)*w*1.7,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const fireFrag = /* glsl */ `
uniform float uT; varying vec2 vUv; varying float vSeed;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 u=vUv; float t=uT*1.6+vSeed*17.;
  float q=n(vec2(u.x*4.,u.y*3.-t*1.7))*.6+n(vec2(u.x*9.,u.y*6.-t*3.1))*.4;
  float x=(u.x-.5)*2.+(q-.5)*.9*u.y;
  float body=1.-abs(x)*(1.25+u.y*1.9)-max(0.,u.y-.1)*.55;
  float f=smoothstep(.05,.75,body+(q-.5)*.95*(.35+u.y));
  f*=smoothstep(0.,.07,u.y)*smoothstep(1.,.7,u.y);
  vec3 c=mix(vec3(1.,.13,.01),vec3(1.,.55,.08),smoothstep(.1,.6,f)); c=mix(c,vec3(1.,.9,.5),smoothstep(.6,1.,f));
  gl_FragColor=vec4(c*3.2*f,f);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Camera-facing animated flames, all in one draw call. */
export class Fires {
  private at: number[] = [];
  constructor(private b: Builder) {}
  /** World-sized flame of width w at a frame-local point. */
  add(x: number, y: number, z: number, w: number) { const p = this.b.world(x, y, z); this.at.push(p.x, p.y, p.z, w); }
  finish(ctx: Ctx, region: RegionId) {
    const n = this.at.length / 4;
    if (!n) return;
    const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(this.at), 4));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => (i * 0.618) % 1)), 1));
    g.instanceCount = n;
    const box = new THREE.Box3();
    for (let i = 0; i < n; i++) box.expandByPoint(new THREE.Vector3(this.at[i * 4], this.at[i * 4 + 1], this.at[i * 4 + 2]));
    g.boundingSphere = box.expandByScalar(3).getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: windTime }, vertexShader: fireVert, fragmentShader: fireFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.name = `${region}:fire`;
    m.renderOrder = 5;
    ctx.world.regionGroup(region).add(m);
  }
}

/* ───────── neon ───────── */
const neons = new WeakMap<Ctx, Map<string, THREE.MeshStandardMaterial>>();
/** Neon tube colour. `flicker` 0 steady … 1 dying. Glows by day too, blazes at night. */
export function neon(ctx: Ctx, region: RegionId, color: number, flicker = 0): THREE.Material {
  if (!flicker) return glow(ctx, color, 7, 1.6);
  let m = neons.get(ctx);
  if (!m) neons.set(ctx, (m = new Map()));
  const k = `${region}${color}|${flicker}`;
  let e = m.get(k);
  if (!e) {
    m.set(k, (e = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: 2, roughness: 0.5 })));
    const mat = e, seed = m.size * 3.3;
    onTick(ctx, region, (_dt, t, n) => {
      const a = Math.sin(t * 23 + seed) * Math.sin(t * 7.1 + seed * 2) + Math.sin(t * 1.3 + seed);
      mat.emissiveIntensity = (1.6 + n * 5.4) * (a > 1.35 - flicker * 1.5 ? 0.12 : 1);
    });
  }
  return e;
}
/** Glass tube bent through points a little in front of a wall. */
export function neonTube(b: Builder, m: THREE.Material, pts: V3[], r = 0.022, smooth = 0) {
  b.noShadow(() => b.tube(m, pts, r, { seg: 5, smooth }));
}

/** Text in neon: a transparent self-lit sheet with tube-like lettering. */
export function neonText(b: Builder, text: string, x: number, y: number, z: number, h: number, color: string, o: { yaw?: number; font?: string; flicker?: number; rz?: number } = {}) {
  const el = document.createElement('canvas'), c = el.getContext('2d')!, px = 128;
  const font = `${px * 0.72}px ${o.font ?? '"Brush Script MT", "Segoe Script", cursive'}`;
  c.font = font;
  const wpx = Math.ceil(c.measureText(text).width + px * 0.5);
  el.width = wpx; el.height = px;
  c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.shadowColor = color; c.strokeStyle = color; c.shadowBlur = 16; c.lineWidth = 9; c.globalAlpha = 0.55;
  c.strokeText(text, wpx / 2, px / 2);
  c.globalAlpha = 1; c.shadowBlur = 5; c.lineWidth = 5; c.strokeText(text, wpx / 2, px / 2);
  c.shadowBlur = 0; c.lineWidth = 1.8; c.strokeStyle = '#fff'; c.strokeText(text, wpx / 2, px / 2);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const seed = x * 7 + z, fl = o.flicker ?? 0;
  b.tick((_dt, tt, n) => {
    const a = Math.sin(tt * 19 + seed) * Math.sin(tt * 6.1 + seed * 2) + Math.sin(tt * 1.1 + seed);
    m.color.setScalar((1.1 + n * 2.6) * (fl && a > 1.35 - fl * 1.5 ? 0.1 : 1));
  });
  b.noShadow(() => b.geo(m, new THREE.PlaneGeometry((h * wpx) / px, h), x, y, z, { yaw: o.yaw, rz: o.rz }));
}

/* ───────── arcade and lab screens ───────── */
const screenFrag = /* glsl */ `
uniform float uT; uniform float uGlitch; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float box(vec2 p,vec2 c,vec2 s){ vec2 d=abs(p-c)-s; return step(max(d.x,d.y),0.); }
void main(){
  float id=floor(vUv.x+.001), row=floor(vUv.y+.001); vec2 u=fract(vUv); id+=row*16.;
  float T=uT+id*7.3; float s=h(vec2(id,3.)); float kind=floor(h(vec2(id,9.))*6.);
  float g=step(.93,h(vec2(floor(T*3.),id)))*uGlitch;
  u.x=fract(u.x+g*(h(vec2(floor(u.y*14.),floor(T*20.)))-.5)*.5);
  vec2 p=(floor(u*vec2(64.,48.))+.5)/vec2(64.,48.); vec3 c=vec3(.01,.01,.03);
  vec3 a=.5+.5*cos(6.283*(s+vec3(0.,.33,.67))), b2=.5+.5*cos(6.283*(s+.45+vec3(0.,.33,.67)));
  if(kind<2.){ // duel
    c=mix(a*.35,b2*.18,p.y); c+=step(p.y,.2)*vec3(.16,.1,.05);
    c+=step(.25,sin(p.x*26.+s*9.)*.1+p.y)*step(p.y,.42)*a*.12;
    float x1=.3+.13*sin(T*1.7), x2=.7+.13*sin(T*1.3+2.); float j1=max(0.,sin(T*3.))*.16, j2=max(0.,sin(T*2.3+1.))*.2;
    vec3 f1=vec3(1.,.5,.1), f2=vec3(1.,.95,.85);
    c=mix(c,f1,box(p,vec2(x1,.31+j1),vec2(.045,.1))); c=mix(c,vec3(.95,.75,.6),box(p,vec2(x1,.45+j1),vec2(.035,.04)));
    c=mix(c,f2,box(p,vec2(x2,.29+j2),vec2(.05,.08))); c=mix(c,vec3(1.,.6,.6),box(p,vec2(x2,.41+j2),vec2(.04,.045)));
    float punch=step(.6,sin(T*5.)); c=mix(c,f1,punch*box(p,vec2(x1+.07,.34+j1),vec2(.05,.015)));
    c=mix(c,vec3(1.,1.,.4),punch*step(abs(x1-x2),.2)*step(length((p-vec2((x1+x2)*.5,.35))*vec2(1.3,1.)),.07));
    c=mix(c,vec3(.1,1.,.3),box(p,vec2(.25,.92),vec2(.2*(.55+.45*sin(T*.2)),.025))); c=mix(c,vec3(1.,.2,.2),box(p,vec2(.75,.92),vec2(.2*(.5+.5*cos(T*.17)),.025)));
  } else if(kind<3.){ // rows of things marching
    vec2 q=p*vec2(9.,7.)+vec2(sin(floor(T*2.)*.7)*.6,floor(mod(T*.3,3.))*.2); vec2 f=fract(q);
    float m=step(3.,q.y)*box(f,vec2(.5),vec2(.3,.26))*step(.35,h(floor(q*1.)+floor(f*6.)*.13+s)); c+=m*mix(a,b2,fract(floor(q.y)*.5))*1.2;
    c=mix(c,vec3(.3,1.,.4),box(p,vec2(.5+.35*sin(T*.9),.1),vec2(.05,.025))); c+=step(.985,h(vec2(p.x,floor(p.y*48.-T*20.))))*vec3(1.);
  } else if(kind<4.){ // road
    float hz=.55; float d=max(.001,hz-p.y); float z=.12/d; float cx=.5+sin(z*.5+T*.6)*.12*z*.25; float w=.42*d/hz+.02; float rr=abs(p.x-cx);
    c=p.y>hz?mix(vec3(1.,.45,.3),vec3(.25,.08,.4),(p.y-hz)*2.2):mix(vec3(.05,.35,.12),vec3(.08,.45,.16),step(.5,fract(z*2.+T*4.)));
    if(p.y<hz){ c=mix(c,vec3(.16),step(rr,w)); c=mix(c,vec3(1.),step(rr,.012*d*6.)*step(.5,fract(z*2.+T*4.))); c=mix(c,mix(vec3(.9,.1,.1),vec3(1.),step(.5,fract(z*4.+T*8.))),step(w,rr)*step(rr,w*1.12)); }
    c=mix(c,vec3(1.,.75,.1),box(p,vec2(.5+.12*sin(T),.12),vec2(.07,.05)));
  } else if(kind<5.){ // maze chomper
    vec2 f=fract(p*vec2(8.,6.)); c=vec3(.0,.02,.12)+step(.82,max(f.x,f.y))*vec3(.1,.25,1.)*step(.4,h(floor(p*vec2(8.,6.))+s)); c+=step(length(f-.5),.08)*vec3(1.,.9,.6);
    vec2 o=vec2(fract(T*.13),(floor(fract(T*.13*.2)*5.)+.5)/6.); float an=abs(atan(p.y-o.y,p.x-o.x)); c=mix(c,vec3(1.,.85,.1),step(length((p-o)*vec2(1.3,1.)),.07)*step(.5*abs(sin(T*9.)),an));
  } else { // lost signal
    float q=h(p+floor(T*18.)); c=vec3(q)*.5+step(.97,h(vec2(floor(p.y*18.),floor(T*7.))))*a; c=mix(c,vec3(.02,.05,.9),step(.6,s)*.85); c=mix(c,vec3(1.),step(.6,s)*box(p,vec2(.35,.7),vec2(.2,.03))); }
  c+=g*vec3(.7,.0,.6)*h(vec2(floor(u.y*9.),floor(T*9.)));
  c*=.82+.18*sin(vUv.y*48.*6.283); vec2 e=fract(vUv)*2.-1.; c*=1.-.35*dot(e*e,e*e);
  gl_FragColor=vec4(c*1.9+.012,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const screens = new WeakMap<Ctx, THREE.ShaderMaterial>();
/** Curved CRT showing one of many procedural attract loops; `id` picks it. Faces +Z at the frame point. */
export function screen(b: Builder, x: number, y: number, z: number, w: number, h: number, id: number, o: { yaw?: number; rx?: number } = {}) {
  let m = screens.get(b.ctx);
  if (!m) screens.set(b.ctx, (m = new THREE.ShaderMaterial({ uniforms: { uT: windTime, uGlitch: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: screenFrag })));
  const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, (id % 16) + 0.004 + u.getX(i) * 0.992, Math.floor(id / 16) + 0.004 + u.getY(i) * 0.992);
  b.noShadow(() => b.geo(m, g, x, y, z, o));
}

/** Own texture from a canvas, as a standard material (UVs in metres, `size` = metres per tile). */
export function painted(ctx: Ctx, px: number, size: number | null, draw: (c: CanvasRenderingContext2D, n: number) => void, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const el = document.createElement('canvas');
  el.width = el.height = px;
  draw(el.getContext('2d')!, px);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (size) t.repeat.set(1 / size, 1 / size);
  t.anisotropy = Math.min(8, ctx.gfx.renderer.capabilities.getMaxAnisotropy());
  return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.8, ...o });
}
/** Cylinder wall with a picture wrapped round it once (tanks, cans). */
export function wrapCyl(b: Builder, m: THREE.Material, x: number, y: number, z: number, r: number, h: number) {
  b.geo(m, new THREE.CylinderGeometry(r, r, h, 36, 1, true), x, y + h / 2, z, { vary: 0 });
}
export function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
