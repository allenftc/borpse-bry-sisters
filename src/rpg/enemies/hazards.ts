import * as THREE from 'three';
import { flameMesh, noiseTexture } from '../chars/creatures/surface';
import type { CombatX } from '../combat/combat';
import type { Combatant, Ctx, HitInfo } from '../core/types';

type Kind = 'fire' | 'chili' | 'cream' | 'garlic' | 'spore' | 'glitch' | 'acid';
export interface HazardSpec { kind: Kind; pos: THREE.Vector3; r: number; life: number; src: Combatant; hit: Omit<HitInfo, 'dir' | 'point' | 'source'> | null; /** seconds between ticks */ every?: number; onTouch?(c: Combatant): void; grow?: number }
interface Zone { live: boolean; s: HazardSpec; t: number; tick: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; fire: THREE.Mesh | null; x: number; y: number; z: number }
const LOOK: Record<Kind, { c: number; c2: number; wet: number }> = {
  fire: { c: 0x1a0d08, c2: 0xff6a1a, wet: 0 }, chili: { c: 0x8f1408, c2: 0xff5a1a, wet: 1 }, cream: { c: 0xfff6e6, c2: 0xffffff, wet: 1 }, garlic: { c: 0xf1ecd2, c2: 0xd6e0a0, wet: 1 },
  spore: { c: 0x6b5a86, c2: 0xb694e0, wet: 0 }, glitch: { c: 0x2a0b4a, c2: 0xff2fd0, wet: 0 }, acid: { c: 0x6a8a1a, c2: 0xc8f04a, wet: 1 },
};
/** Puddles, fires and other bad places to stand. Pooled decals draped on the ground. */
export class Hazards {
  zones: Zone[] = [];
  constructor(private ctx: Ctx, private cx: CombatX) {}
  add(s: HazardSpec, ghost = false): () => void {
    if (!ghost) this.ctx.coop?.hooks?.zone(s);
    let z = this.zones.find((q) => !q.live);
    if (!z) { if (this.zones.length > 60) z = this.zones[0]; else this.zones.push((z = this.make(s))); }
    const g = z.mesh.geometry, p = g.attributes.position as THREE.BufferAttribute, N = 20;
    z.live = true; z.s = { ...s }; z.t = 0; z.tick = 0.25; z.x = s.pos.x; z.z = s.pos.z; z.y = this.ctx.physics.floorAt(s.pos.x, s.pos.z, s.pos.y + 0.8).y;
    for (let r = 0; r < 4; r++) for (let a = 0; a <= N; a++) { const an = (a / N) * Math.PI * 2, q = (r / 3) * s.r * 1.15, x = z.x + Math.sin(an) * q, zz = z.z + Math.cos(an) * q; p.setXYZ(r * (N + 1) + a, x, this.ctx.physics.floorAt(x, zz, z.y + 0.6).y + 0.05, zz); }
    p.needsUpdate = true; g.computeBoundingSphere();
    const L = LOOK[s.kind], u = z.mesh.material.uniforms;
    (u.c.value as THREE.Color).set(L.c); (u.c2.value as THREE.Color).set(L.c2); u.w.value = L.wet; u.s.value = (z.x * 0.37 + z.z * 0.61) % 1; u.f.value = s.kind === 'fire' ? 1 : s.kind === 'glitch' ? 2 : 0;
    z.mesh.visible = true;
    if (s.kind === 'fire') {
      if (!z.fire) { z.fire = flameMesh([[0, 0, 0, 0.9, 1.0], [0.5, 0, 0.3, 0.6, 0.7], [-0.45, 0, 0.35, 0.65, 0.8], [0.1, 0, -0.5, 0.7, 0.75]]); this.ctx.scene.add(z.fire); }
      z.fire.position.set(z.x, z.y, z.z); z.fire.scale.setScalar(Math.max(0.5, s.r * 0.8)); z.fire.visible = true;
    } else if (z.fire) z.fire.visible = false;
    const me = z, gen = z.s;
    return () => { if (me.live && me.s === gen) me.t = Math.max(me.t, me.s.life - 0.3); };
  }
  warm(src: Combatant) {
    if (this.zones.length) return;
    const z = this.make({ kind: 'fire', pos: new THREE.Vector3(), r: 1, life: 0, src, hit: null });
    z.mesh.visible = false;
    this.zones.push(z);
  }
  private make(s: HazardSpec): Zone {
    const N = 20, idx: number[] = [], uv: number[] = [];
    for (let r = 0; r < 4; r++) for (let a = 0; a <= N; a++) { const an = (a / N) * Math.PI * 2; uv.push(Math.sin(an) * (r / 3) * 1.15, Math.cos(an) * (r / 3) * 1.15); if (r < 3 && a < N) { const i = r * (N + 1) + a; idx.push(i, i + N + 1, i + 1, i + 1, i + N + 1, i + N + 2); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * (N + 1) * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { c: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, a: { value: 1 }, w: { value: 0 }, s: { value: 0 }, f: { value: 0 }, t: { value: 0 }, uNoise: { value: noiseTexture() } },
      vertexShader: 'varying vec2 u; varying vec3 p; void main(){ u=uv; vec4 m=modelMatrix*vec4(position,1.); p=cameraPosition-m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }',
      fragmentShader: `varying vec2 u; varying vec3 p; uniform vec3 c,c2; uniform float a,w,s,f,t; uniform sampler2D uNoise;
void main(){ vec4 n=texture2D(uNoise,u*.35+s), m=texture2D(uNoise,u*.9-s+t*.02); float r=length(u)+(n.r-.5)*.55; float al=smoothstep(1.,.86,r);
vec3 col=mix(c,c2,smoothstep(.45,.8,m.r)*.5*(1.-w*.6)); float h=(n.r*.7+m.r*.3); vec3 N=normalize(vec3(-dFdx(h)*9.,1.,-dFdy(h)*9.)+vec3(0.,0.,(1.-smoothstep(.7,1.,r))*.0)); vec3 V=normalize(p); vec3 H=normalize(V+normalize(vec3(.5,.8,.4))); float sp=pow(max(dot(N,H),0.),60.)*w; float edge=smoothstep(.62,.95,r)*w; col=col*(1.-edge*.35)*(.55+.5*h)+sp*.9;
if(f>.5&&f<1.5){ float e=smoothstep(.5,.9,m.a+.25*sin(t*3.+n.r*9.)); col=mix(c,c2*1.8,(1.-smoothstep(.0,.35,m.a))*.9); al*=.85; }
if(f>1.5){ vec2 q=floor(u*9.); float k=fract(sin(dot(q+floor(t*8.),vec2(12.9,78.2)))*43758.5); col=mix(c,c2,step(.6,k))*(.6+k); al=step(length(q/9.),.95)*.75; }
gl_FragColor=vec4(col,al*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = 3;
    this.ctx.scene.add(mesh);
    return { live: false, s, t: 0, tick: 0, mesh, fire: null, x: 0, y: 0, z: 0 };
  }
  update(dt: number) {
    for (const z of this.zones) {
      if (!z.live) continue;
      z.t += dt;
      const left = z.s.life - z.t, u = z.mesh.material.uniforms;
      if (left <= 0) { z.live = false; z.mesh.visible = false; if (z.fire) z.fire.visible = false; continue; }
      u.a.value = Math.min(1, z.t * 5, left * 2); u.t.value = this.ctx.time;
      if (z.fire && z.s.kind === 'fire') z.fire.scale.setScalar(Math.max(0.5, z.s.r * 0.8) * Math.min(1, z.t * 4, left * 1.5));
      if ((z.tick -= dt) > 0) continue;
      z.tick = z.s.every ?? 0.5;
      for (const c of this.cx.combatants) {
        if (!c.alive || c === z.s.src || !this.cx.isHostile(z.s.src, c)) continue;
        const dx = c.pos.x - z.x, dz = c.pos.z - z.z;
        if (dx * dx + dz * dz > (z.s.r + c.radius * 0.4) ** 2 || c.pos.y > z.y + 0.7 || c.pos.y < z.y - 1.5) continue;
        if (z.s.hit) this.cx.deal(c, { ...z.s.hit, dir: new THREE.Vector3(0, 1, 0), point: new THREE.Vector3(c.pos.x, c.pos.y + 0.3, c.pos.z), source: z.s.src.alive ? z.s.src : null });
        z.s.onTouch?.(c);
      }
    }
  }
  clear(src?: Combatant) { for (const z of this.zones) if (z.live && (!src || z.s.src === src)) z.t = Math.max(z.t, z.s.life - 0.3); }
}
