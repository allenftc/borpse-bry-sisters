import * as THREE from 'three';

/**
 * One PBR "uber" material for every creature, robot and prop. Vertex data picks the surface (steel, wood, hide,
 * scales, burlap…) and a tiling noise texture supplies grain, scratches, grime and bump, so a whole enemy is a
 * single draw call and everything shares one shader program.
 */
export const K = {
  PAINT: 0, STEEL: 1, IRON: 2, WOOD: 3, CLOTH: 4, SKIN: 5, FUR: 6, SCALES: 7, BURLAP: 8, CLAY: 9, APPLE: 10, COPPER: 11,
  MEAT: 12, COAL: 13, GLOSS: 14, CHECKER: 15, GLITCH: 16, STRAW: 17, FIN: 18, SCREEN: 19, PAPER: 20, GLOW: 21,
} as const;
export interface Surf { k: number; c: number; r: number; m: number; /** glow */ g: number }
const mk = (k: number, r: number, m = 0) => (c: number, rough = r, g = 0): Surf => ({ k, c, r: rough, m, g });
export const S = {
  paint: mk(K.PAINT, 0.45), steel: mk(K.STEEL, 0.32, 1), iron: mk(K.IRON, 0.6, 0.85), wood: mk(K.WOOD, 0.7), cloth: mk(K.CLOTH, 0.92), skin: mk(K.SKIN, 0.55),
  fur: mk(K.FUR, 0.8), scales: mk(K.SCALES, 0.3), burlap: mk(K.BURLAP, 0.97), clay: mk(K.CLAY, 0.9), apple: mk(K.APPLE, 0.34), copper: mk(K.COPPER, 0.3, 1),
  meat: mk(K.MEAT, 0.4), coal: (g = 2): Surf => ({ k: K.COAL, c: 0x1a1210, r: 0.95, m: 0, g }), gloss: mk(K.GLOSS, 0.12), checker: mk(K.CHECKER, 0.9),
  glitch: (c: number, g = 1): Surf => ({ k: K.GLITCH, c, r: 0.5, m: 0, g }), straw: mk(K.STRAW, 0.85), fin: mk(K.FIN, 0.38), screen: (c: number, g = 1.6): Surf => ({ k: K.SCREEN, c, r: 0.2, m: 0, g }),
  paper: mk(K.PAPER, 0.9), glow: (c: number, g = 3): Surf => ({ k: K.GLOW, c, r: 0.4, m: 0, g }),
};

/* ── shared noise: R fbm, G fine grain, B streaks along V, A cell edges ── */
let noiseTex: THREE.DataTexture | null = null;
/** Slopes of the noise channels (R,G) and (B,A): per-pixel bump without screen-space blockiness. */
const gradTex: THREE.DataTexture[] = [];
export function noiseTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const N = 256;
  let s = 1234567;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const layer = (cx: number, cy: number) => {
    const g = new Float32Array(cx * cy);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    const o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) {
      const fy = (y / N) * cy, y0 = Math.floor(fy), ty = fy - y0, wy = ty * ty * (3 - 2 * ty), a = (y0 % cy) * cx, b = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * cx, x0 = Math.floor(fx), tx = fx - x0, wx = tx * tx * (3 - 2 * tx), p = x0 % cx, q = (x0 + 1) % cx;
        o[y * N + x] = (g[a + p] * (1 - wx) + g[a + q] * wx) * (1 - wy) + (g[b + p] * (1 - wx) + g[b + q] * wx) * wy;
      }
    }
    return o;
  };
  const sum = (ls: [Float32Array, number][]) => {
    const o = new Float32Array(N * N);
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < o.length; i++) { let v = 0; for (const [l, w] of ls) v += l[i] * w; o[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo);
    return o;
  };
  const R = sum([[layer(4, 4), 1], [layer(8, 8), 0.55], [layer(16, 16), 0.3], [layer(32, 32), 0.17], [layer(64, 64), 0.1]]);
  const G = sum([[layer(64, 64), 0.7], [layer(128, 128), 1], [layer(256, 256), 0.6]]);
  const B = sum([[layer(128, 3), 1], [layer(64, 2), 0.7], [layer(256, 6), 0.7], [layer(24, 2), 0.5]]);
  const pts: [number, number][] = [];
  const C = 10;
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + rnd() * 0.7) / C, (j + 0.15 + rnd() * 0.7) / C]);
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, ci = Math.floor(u * C), cj = Math.floor(v * C);
      let d1 = 9, d2 = 9;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const ii = ci + i, jj = cj + j, p = pts[((jj + C) % C) * C + ((ii + C) % C)];
          const px = p[0] + Math.floor(ii / C), py = p[1] + Math.floor(jj / C), q = Math.hypot(u - px, v - py) * C;
          if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q;
        }
      const i = (y * N + x), o = i * 4;
      d[o] = R[i] * 255; d[o + 1] = G[i] * 255; d[o + 2] = B[i] * 255; d[o + 3] = Math.min(1, (d2 - d1) * 1.6) * 255;
    }
  const H = THREE.DataUtils.toHalfFloat, at = (x: number, y: number, c: number) => d[(((y + N) % N) * N + ((x + N) % N)) * 4 + c] / 255;
  for (const c of [0, 2]) {
    const q = new Uint16Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let e = 0; e < 2; e++) {
      const o = (y * N + x) * 4 + e * 2;
      q[o] = H((at(x + 1, y, c + e) - at(x - 1, y, c + e)) * N * 0.5); q[o + 1] = H((at(x, y + 1, c + e) - at(x, y - 1, c + e)) * N * 0.5);
    }
    const t = new THREE.DataTexture(q, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    gradTex.push(t);
  }
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.anisotropy = 4;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

const FRAG_HEAD = /* glsl */ `
varying vec3 vQ; varying vec3 vQN; varying vec4 vSf;
uniform sampler2D uNoise; uniform float uTime, uHeat, uGlitch, uCold; uniform vec4 uFlash, uTint;
uniform sampler2D uG1, uG2; float sfR, sfM, sfHS; vec3 sfE; vec4 sfH; vec2 sfG; bool sfSwap; float sfRay;
vec3 sfW;
vec4 tri(vec3 p){ return texture2D(uNoise,p.zy)*sfW.x+texture2D(uNoise,p.xz)*sfW.y+texture2D(uNoise,p.xy)*sfW.z; }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
vec2 sfUV(vec3 p){ return sfW.x>sfW.y&&sfW.x>sfW.z ? p.zy : (sfW.y>sfW.z ? p.xz : p.xy); }
void surface(inout vec3 c){
  int k=int(vSf.x+.5); sfR=vSf.y; sfM=vSf.z; sfE=vec3(0.); sfH=vec4(0.); sfG=vec2(0.); sfSwap=false; sfRay=0.; sfHS=.004; float glow=vSf.w;
  vec3 an=abs(vQN); an=pow(an,vec3(6.)); sfW=an/(an.x+an.y+an.z+1e-4);
  vec3 q=vQ;
  vec4 n=tri(q*.55), f=tri(q*2.3);
  float gr=n.r*.65+f.r*.35;
  if(k==0){ // enamel paint: grime in the lows, chips to primer
    float chip=smoothstep(.70,.74,f.r*.6+n.g*.4); c*=mix(.72,1.08,gr); c=mix(c,vec3(.16,.15,.15),chip*.75); sfR=mix(sfR,.85,chip)+(.5-f.g)*.12+smoothstep(.55,.8,n.r)*.2; sfH=vec4(.6,.35,0.,0.); sfHS=.0016;
  }else if(k==1){ // brushed steel: scratches, smudges, heat stains
    float st=f.b; float sm=smoothstep(.35,.8,n.r); c*=.72+.32*st+.1*f.g; sfR=clamp(sfR+(st-.5)*.28+sm*.22,.08,1.); float ru=smoothstep(.72,.9,n.r*.7+f.g*.35); c=mix(c,vec3(.27,.13,.06),ru*.65); sfM*=1.-ru*.7; sfR+=ru*.3; sfH=vec4(ru*.8,0.,.35,0.); sfHS=.0012;
  }else if(k==2){ // cast iron: pitted, sooty
    float p=f.g; c*=.6+.55*gr; sfR=clamp(sfR+(p-.5)*.35,.2,1.); float ru=smoothstep(.62,.85,n.r); c=mix(c,vec3(.22,.11,.06),ru*.5); sfM*=1.-ru*.6; sfH=vec4(.9,.5,0.,0.); sfHS=.0028;
  }else if(k==3){ // wood grain along local Y
    vec2 u=sfW.y>.6?vec2(length(q.xz)*5.,.3):vec2((sfW.x>sfW.z?q.z:q.x),q.y*.12); float g1=texture2D(uNoise,u*1.1+n.rg*.05).b; float g2=texture2D(uNoise,u*3.7).b; float g0=g1*.6+g2*.4; c*=mix(.5,1.22,g0)*mix(.78,1.05,n.r); sfR=clamp(sfR+(.5-g0)*.3,.25,1.); sfH=vec4(.3,.1,1.,0.); sfHS=.0035;
  }else if(k==4){ // woven cloth with soft folds
    vec2 u=sfUV(q)*260.; float w=sin(u.x)*sin(u.y); float fw=clamp(1.-fwidth(u.x)*.35,0.,1.); c*=(.86+.14*w*fw)*mix(.74,1.1,gr); sfR=.92; sfH=vec4(1.,0.,0.,0.); sfHS=.011; sfG=vec2(cos(u.x)*sin(u.y),sin(u.x)*cos(u.y))*fw*12.;
  }else if(k==5){ // skin / rubber: mottling and pores
    c*=mix(vec3(.80,.72,.72),vec3(1.08),gr); sfR=clamp(sfR+(f.g-.5)*.3,.15,1.); sfH=vec4(1.,.22,0.,.4); sfHS=.0032;
  }else if(k==6){ // short hide hair along local axis
    float h1=tri(vec3(q.x,q.y,q.z*.25)*vec3(3.4,3.4,3.4)).g; float h2=texture2D(uNoise,vec2(q.z*.9+q.y*1.1,q.x*2.+q.y*6.)*1.2).b; float hh=h1*.45+h2*.55; c*=mix(.55,1.3,hh)*mix(.7,1.1,n.r); sfR=.82; sfH=vec4(.3,.25,1.,0.); sfSwap=true; sfHS=.006;
  }else if(k==7){ // fish scales: overlapping arcs, silver glint, iridescence
    float fq=mix(36.,15.,vSf.z); vec2 u=(sfW.y>.6?q.xz:vec2(sfW.z>.5?q.x:q.z,q.y))*fq; float row=floor(u.y); u.x+=mod(row,2.)*.5; vec2 g=fract(u)-vec2(.5,0.); float d=length(g*vec2(1.,.8)); float a=clamp(1.3-fwidth(u.y)*1.1,0.,1.); float e=smoothstep(.62,.48,d); float id=h13(vec3(floor(u),3.)); c*=mix(1.,mix(.66,1.12,e)*(.88+.24*id),a); sfR=clamp(sfR+(id-.5)*.16*a+(.5-e)*.12*a,.1,1.); sfG=-vec2(g.x*1.5,(g.y-.35)*1.1+.35)*a*fq; sfHS=.11/fq;
    vec3 V=normalize(vViewPosition); float nv=clamp(dot(normalize(vNormal),V),0.,1.); float ph=nv*5.+id*1.2+n.r*3.; c+= (0.5+.5*cos(ph+vec3(0.,2.1,4.2)))*.16*pow(1.-nv*.7,2.)*(.2+c); sfM=.0; sfR=max(sfR,.3);
    if(glow>0.){ vec2 su=vec2(q.z,q.y)*17.+f.rg*.5; vec2 ci=floor(su); vec2 ce=vec2(h13(vec3(ci,1.)),h13(vec3(ci,5.)))*.6+.2; float sr=.13+.15*h13(vec3(ci,9.)); float sp=smoothstep(sr+.05,sr-.05,length(fract(su)-ce))*step(h13(vec3(ci,17.)),glow*.72); c=mix(c,vec3(.018,.02,.012),sp*.92); }
  }else if(k==8){ // burlap
    vec2 u=sfUV(q)*120.; float fw=clamp(1.4-fwidth(u.x)*.45,0.,1.); float a=abs(sin(u.x))*.5+abs(sin(u.y))*.5; float w=mix(.6,a,fw); c*=mix(.48,1.18,w)*mix(.66,1.12,gr); sfR=.97; sfH=vec4(1.,.15,0.,0.); sfG=vec2(cos(u.x)*sign(sin(u.x)),cos(u.y)*sign(sin(u.y)))*fw*22.; sfHS=.009;
  }else if(k==9){ // clay / stone with hairline cracks (glow → light in the cracks)
    float cr=1.-smoothstep(.0,.10,n.a+f.g*.05); c*=mix(.62,1.18,gr)*(.9+.2*f.g); c=mix(c,c*.28,cr); sfR=clamp(.82+f.g*.2,0.,1.); sfH=vec4(1.2,.22,0.,.5); sfHS=.009; if(glow>0.){ float pul=.7+.3*sin(uTime*2.3+n.r*9.); sfE=mix(vec3(1.,.16,.02),vec3(1.,.62,.15),cr)*cr*glow*pul*uHeat; }
  }else if(k==10){ // apple skin: streaks and lenticels
    float st=texture2D(uNoise,vec2(atan(q.x,q.z)*.9,q.y*.12)).b; float le=smoothstep(.80,.9,f.g); c*=mix(.72,1.16,st)*mix(.85,1.08,n.r); c=mix(c,vec3(.85,.72,.42),le*.45); sfR=clamp(sfR+(f.r-.5)*.25,.15,1.); sfH=vec4(.6,.1,0.,0.); sfHS=.005;
  }else if(k==11){ // copper: polish marks, patina
    float pa=smoothstep(.60,.82,n.r*.75+f.r*.25); c*=.75+.3*f.b; c=mix(c,vec3(.16,.34,.28),pa*.55); sfM*=1.-pa*.6; sfR=clamp(sfR+(f.b-.5)*.22+pa*.45,.1,1.); sfH=vec4(.3,0.,.15,.5); sfHS=.0024;
  }else if(k==12){ // grilled meat: fibres, char, fat glisten
    float ch=smoothstep(.5,.78,f.r*.55+n.r*.5); float fi=tri(q*vec3(7.,2.,7.)).b; c*=mix(.62,1.25,fi); c=mix(c,vec3(.045,.022,.014),ch*.85); sfR=mix(sfR*.7,.8,ch)+(fi-.5)*.2; sfH=vec4(1.4,.2,.5,.3); sfHS=.008;
  }else if(k==13){ // glowing coals
    float t=uTime*.25; float a=tri(q*1.9+vec3(0.,t*.06,t*.03)).r; float e=f.a; float heat=smoothstep(.32,.85,a*.75+(1.-e)*.45+.12*sin(uTime*1.7+n.r*12.)); c=mix(vec3(.10,.085,.08),vec3(.38,.34,.32),smoothstep(.5,.9,f.g)*.5); sfE=mix(vec3(1.,.09,.008),vec3(1.,.55,.12),heat*heat)*heat*glow*uHeat; sfR=.95; sfH=vec4(.8,.2,0.,1.); sfHS=.018;
  }else if(k==14){ // glossy plastic / glaze / eye
    c*=.92+.12*n.r; sfR=clamp(sfR+smoothstep(.6,.9,n.r)*.18+(f.g-.5)*.05,.04,1.); sfH=vec4(.25,0.,0.,0.); sfHS=.0015;
  }else if(k==15){ // missing texture
    vec2 u=sfUV(q)*5.; vec2 g=step(.5,fract(u)); float ck=abs(g.x-g.y); vec2 ln=abs(fract(u*2.+.5)-.5); float l=1.-smoothstep(0.,fwidth(u.x)*2.5+.02,min(ln.x,ln.y)); c=mix(c,vec3(.035,.03,.045),ck); sfE=vec3(.25,1.,.85)*l*.55*(glow+.2)*(.6+.4*sin(uTime*3.+q.y*6.)); sfR=.9;
  }else if(k==16){ // arcade sprite: big pixels, scanlines, flicker
    vec3 px=floor(q*17.); float id=h13(px+floor(uTime*7.)*.13); float fl=step(.93,h13(px+floor(uTime*13.))); float sc=.78+.22*sin(gl_FragCoord.y*1.6); c*=mix(.35,1.25,id)*sc; vec3 V=normalize(vViewPosition); vec3 N=normalize(vNormal); float rim=pow(1.-clamp(dot(N,V),0.,1.),2.2); vec3 sp=N.x>0.?vec3(1.,.05,.35):vec3(.0,.85,1.); sfE=sp*rim*1.9*glow+c*.45*glow+vec3(fl)*.8*glow; sfR=.6;
  }else if(k==17){ c*=mix(.55,1.3,f.b)*mix(.8,1.1,n.r); sfH=vec4(0.,0.,1.,0.); sfHS=.004;
  }else if(k==18){ // membrane with rays along local Y
    float ray=.5+.5*sin(vQ.x*190.+n.r*3.); float a=clamp(1.3-fwidth(vQ.x*190.)*.4,0.,1.); ray=mix(.5,ray,a); c*=mix(.62,1.2,ray)*mix(.8,1.15,n.r); sfE=c*.10; sfH=vec4(.4,0.,0.,0.); sfG=vec2(0.); sfHS=.003; sfRay=cos(vQ.x*190.+n.r*3.)*a*.22;
  }else if(k==19){ // CRT
    vec2 u=q.xy*26.; vec2 id=floor(u); float on=step(.55,h13(vec3(id,floor(uTime*3.)))); float face=step(length((q.xy-vec2(-.13,.06))*vec2(1.,.7)),.055)+step(length((q.xy-vec2(.13,.06))*vec2(1.,.7)),.055)+step(abs(q.y+.11+.03*sin(q.x*30.+uTime*9.)),.018)*step(abs(q.x),.17); face=clamp(face,0.,1.); float sl=.7+.3*sin(q.y*380.); vec3 bgc=c*(.25+.2*on); sfE=(mix(bgc,vec3(1.,.95,.6),face))*sl*glow; c*=.05; sfR=.12;
  }else if(k==20){ c*=mix(.66,1.08,gr); vec2 u=q.xy*9.; float da=step(.47,abs(fract(u.x)-.5))*.0+smoothstep(.1,.0,abs(fract(u.x+.25*floor(mod(u.y,2.)))-.5))*.35; c=mix(c,c*vec3(.72,.66,.4),da); float stn=smoothstep(.58,.8,n.r); c=mix(c,vec3(.17,.14,.06),stn*.5); sfH=vec4(1.,.2,0.,0.); sfHS=.008;
  }else if(k==21){ sfE=c*glow*(.85+.15*sin(uTime*9.+q.y*20.))*uHeat; c*=.3; }
  if(uCold>0.){ float ic=uCold*smoothstep(.25,.75,n.a+f.r*.5); c=mix(c,vec3(.62,.82,.95),ic*.8); sfR=mix(sfR,.14,ic); sfM*=1.-ic; sfE*=1.-uCold; sfH=mix(sfH,vec4(.5,0.,0.,1.5),ic); sfHS=mix(sfHS,.007,ic); }
  c=mix(c,uTint.rgb*(.25+dot(c,vec3(.33))),uTint.a*.45);
}
vec3 bumpN(vec3 N){
  int ax=sfW.x>sfW.y&&sfW.x>sfW.z?0:(sfW.y>sfW.z?1:2); vec2 uv=(ax==0?vQ.zy:ax==1?vQ.xz:vQ.xy)*2.3; if(sfSwap) uv=uv.yx;
  vec4 a=texture2D(uG1,uv), b=texture2D(uG2,uv); vec2 g=(a.xy*sfH.x+a.zw*sfH.y+b.xy*sfH.z+b.zw*sfH.w)*2.3; if(sfSwap) g=g.yx; g+=sfG;
  vec3 G=ax==0?vec3(0.,g.y,g.x):ax==1?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.); G.x+=sfRay*190.;
  float fade=clamp(1.5-length(vViewPosition)*.03,0.,1.)*sfHS; float hx=dot(G,dFdx(vQ))*fade, hy=dot(G,dFdy(vQ))*fade;
  vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); float lim=length(sx)*1.1; hx=clamp(hx,-lim,lim); lim=length(sy)*1.1; hy=clamp(hy,-lim,lim);
  vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1); vec3 q=sign(det)*(hx*r1+hy*r2); return normalize(abs(det)*N-q);
}
`;

export interface SurfUniforms { uTime: { value: number }; uHeat: { value: number }; uGlitch: { value: number }; uCold: { value: number }; uFlash: { value: THREE.Vector4 }; uTint: { value: THREE.Vector4 } }
export type SurfMaterial = THREE.MeshStandardMaterial & { u: SurfUniforms };

const sharedTime = { value: 0 };
/** Advance the shader clock (any view update does this; cheap). */
export function tickSurfaces(t: number) { sharedTime.value = t; }

export function surfaceMaterial(o: { side?: THREE.Side; transparent?: boolean; opacity?: number } = {}): SurfMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: o.side ?? THREE.DoubleSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 }) as SurfMaterial;
  m.shadowSide = THREE.FrontSide;
  const u: SurfUniforms = { uTime: sharedTime, uHeat: { value: 1 }, uGlitch: { value: 0 }, uCold: { value: 0 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) } };
  m.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uNoise: { value: noiseTexture() }, uG1: { value: gradTex[0] }, uG2: { value: gradTex[1] } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aQ; attribute vec3 aQN; attribute vec4 aSf; varying vec3 vQ; varying vec3 vQN; varying vec4 vSf; uniform float uGlitch, uTime;
float hv(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vQ=aQ; vQN=aQN; vSf=aSf;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
if(uGlitch>0.){ float sl=floor(transformed.y*9.); float t=floor(uTime*11.); float o=step(.72,hv(vec2(sl,t)))*(hv(vec2(t,sl))-.5)*uGlitch; mvPosition.x+=o; gl_Position=projectionMatrix*mvPosition; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>')
      .replace('void main() {', `${FRAG_HEAD}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nsurface(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sfR,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(sfM,0.,1.);')
      .replace('#include <normal_fragment_maps>', 'normal = bumpN(normal);')
      .replace('#include <emissivemap_fragment>', `float rimF=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5);
totalEmissiveRadiance += sfE + uTint.rgb*uTint.a*(.10+rimF*1.1) + uFlash.rgb*uFlash.a*(.55+rimF);`);
  };
  m.customProgramCacheKey = () => 'bbs-surface-1';
  return m;
}

/* ── flames: camera-facing additive tongues driven by the same noise ── */
let flameMat: THREE.ShaderMaterial | null = null;
export function flameMaterial(): THREE.ShaderMaterial {
  return (flameMat ??= new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, uNoise: { value: noiseTexture() } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float aSeed; varying vec2 vUv; varying float vS; void main(){ vUv=uv; vS=aSeed; vec3 o=(modelMatrix*vec4(position.xyz-vec3((uv.x-.5)*normal.x,0.,0.),1.)).xyz; vec3 toC=cameraPosition-o; vec3 r=normalize(vec3(toC.z,0.,-toC.x)); float sc=length(modelMatrix[0].xyz); o+=r*(uv.x-.5)*normal.x*sc; gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vS; uniform float uTime; uniform sampler2D uNoise;
void main(){ vec2 u=vUv; float t=uTime*1.25+vS*7.; float n=texture2D(uNoise,vec2(u.x*.42+vS,u.y*.36-t*.5)).r*.62+texture2D(uNoise,vec2(u.x*.9-vS,u.y*.8-t*.95)).r*.38; float x=(u.x-.5)*2.+ (n-.5)*.9*u.y; float w=mix(.78,.04,pow(u.y,.8))*smoothstep(0.,.12,u.y+.05); float a=smoothstep(w,w*.15,abs(x))*smoothstep(1.,.35,u.y+ (1.-n)*.55); a*=smoothstep(0.,.06,u.y); vec3 c=mix(vec3(1.,.14,.015),vec3(1.,.72,.25),smoothstep(.25,.95,a)); gl_FragColor=vec4(c*a*2.4,a); 
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  }));
}
/** A tuft of fire: [x, y, z, width, height] tongues in one mesh. */
export function flameMesh(tongues: [number, number, number, number, number][]): THREE.Mesh {
  const n = tongues.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), sd = new Float32Array(n * 4), idx: number[] = [];
  tongues.forEach(([x, y, z, w, h], i) => {
    for (let k = 0; k < 4; k++) {
      const u = k & 1, v = k >> 1;
      pos.set([x + (u - 0.5) * w, y + v * h, z], (i * 4 + k) * 3);
      nor.set([w, 0, 0], (i * 4 + k) * 3);
      uv.set([u, v], (i * 4 + k) * 2);
      sd[i * 4 + k] = (i * 0.37) % 1;
    }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, flameMaterial());
  m.castShadow = false;
  m.name = 'flame';
  return m;
}
