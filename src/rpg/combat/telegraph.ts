import * as THREE from 'three';
import type { Ctx } from '../core/types';

export interface TelegraphShape { kind: 'circle' | 'cone' | 'line'; pos: THREE.Vector3; radius: number; yaw?: number; arc?: number; length?: number }
const NA = 40, NR = 5;
interface Tel { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number; done?: () => void; live: boolean; out: number; gen: number }

/** Warning decals laid over the ground that fill up until the attack lands. */
export class Telegraphs {
  private pool: Tel[] = [];
  private ctx!: Ctx;
  private index!: THREE.BufferAttribute;
  init(ctx: Ctx) {
    this.ctx = ctx;
    const idx: number[] = [];
    for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) {
      const i = r * (NA + 1) + a;
      idx.push(i, i + NA + 1, i + 1, i + 1, i + NA + 1, i + NA + 2);
    }
    this.index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  }
  private make(): Tel {
    const g = new THREE.BufferGeometry();
    const n = (NA + 1) * (NR + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setIndex(this.index);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { c: { value: new THREE.Color() }, f: { value: 0 }, a: { value: 1 }, k: { value: 0 }, s: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      // u.x: 0..1 across (angle or width), u.y: 0..1 outwards (radius or length)
      fragmentShader: `varying vec2 u; uniform vec3 c; uniform float f,a,k; uniform vec2 s;
        void main(){
          float edge = smoothstep(s.y, 0.0, (1.0-u.y));
          float side = k>0.5 ? smoothstep(s.x, 0.0, min(u.x,1.0-u.x)*(k>1.5?1.0:max(u.y,0.15))) : 0.0;
          float rim = max(edge, side);
          float fill = smoothstep(f+0.015, f-0.015, u.y);
          float front = smoothstep(0.05,0.0,abs(u.y-f));
          float al = 0.16 + fill*0.26 + front*0.45 + rim*0.75;
          gl_FragColor = vec4(mix(c, vec3(1.0,0.93,0.8), front*0.35), clamp(al,0.0,0.92)*a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.visible = false;
    this.ctx.scene.add(mesh);
    const t: Tel = { mesh, t: 0, dur: 1, live: false, out: 0, gen: 0 };
    this.pool.push(t);
    return t;
  }
  warm() { if (!this.pool.length) for (let i = 0; i < 4; i++) this.make(); }
  add(s: TelegraphShape, seconds: number, color: number, onDone?: () => void): () => void {
    const t = this.pool.find((p) => !p.live) ?? this.make();
    const g = t.mesh.geometry;
    const pos = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    const yaw = s.yaw ?? 0;
    const arc = s.kind === 'circle' ? Math.PI * 2 : s.arc ?? Math.PI / 2;
    const len = s.length ?? 8;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let r = 0, i = 0; r <= NR; r++) for (let a = 0; a <= NA; a++, i++) {
      const u = a / NA, v = r / NR;
      let x: number, z: number;
      if (s.kind === 'line') {
        const w = (u - 0.5) * 2 * s.radius;
        x = s.pos.x + fx * v * len + fz * w;
        z = s.pos.z + fz * v * len - fx * w;
      } else {
        const an = yaw + (u - 0.5) * arc;
        x = s.pos.x + Math.sin(an) * v * s.radius;
        z = s.pos.z + Math.cos(an) * v * s.radius;
      }
      pos.setXYZ(i, x, this.ctx.physics.floorAt(x, z, s.pos.y + 0.8).y + 0.07, z);
      uv.setXY(i, u, v);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    const un = t.mesh.material.uniforms;
    (un.c.value as THREE.Color).set(color);
    un.k.value = s.kind === 'circle' ? 0 : s.kind === 'cone' ? 1 : 2;
    (un.s.value as THREE.Vector2).set(s.kind === 'line' ? 0.14 / (2 * s.radius) : 0.14 / (arc * s.radius), 0.14 / (s.kind === 'line' ? len : s.radius));
    t.t = 0;
    t.out = 0;
    t.dur = Math.max(0.01, seconds);
    t.done = onDone;
    t.live = t.mesh.visible = true;
    const gen = ++t.gen;
    return () => { if (t.live && t.gen === gen) { t.done = undefined; t.t = t.dur; } };
  }
  update(dt: number) {
    for (const t of this.pool) {
      if (!t.live) continue;
      t.t += dt;
      const un = t.mesh.material.uniforms;
      if (t.t < t.dur) {
        un.f.value = t.t / t.dur;
        un.a.value = Math.min(1, t.t * 8);
        continue;
      }
      if (t.out === 0) { const d = t.done; t.done = undefined; un.f.value = 1; t.out = 1e-4; d?.(); }
      t.out += dt;
      un.a.value = Math.max(0, 1 - t.out / 0.18);
      if (t.out > 0.18) t.live = t.mesh.visible = false;
    }
  }
}
