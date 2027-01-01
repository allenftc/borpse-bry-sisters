import * as THREE from 'three';
import type { Ctx } from '../../core/types';
import { onTick } from '../kit/anim';
import { rng, Y, type City } from './b';
import { CHIMNEYS, RAIL } from './districts';

/** Things that move on their own: the skewer conveyor, chimney smoke, steam and embers. */
export function buildLife(c: City, group: THREE.Object3D, plain: THREE.Material) {
  const ctx: Ctx = c.ctx;
  // conveyor
  const geo = c.detached('plain', () => { c.rod('plain', [0, 0, 0], [0, -2.3, 0], 0.03, 0xd8c9a0, 4, 0.008); ([0x8a4722, 0xe8d6c6, 0x8a4722, 0x4f8a35, 0x8a4722, 0xc8371f, 0x8a4722]).forEach((k, i) => c.lathe('plain', 0, -0.62 - i * 0.22, 0, [[0, 0], [0.15, 0.04], [0.16, 0.15], [0, 0.2]], 7, k, { lobes: i % 2 ? 0 : 3, lobe: 0.12 })); });
  const seg = RAIL.map((a, i) => { const b = RAIL[(i + 1) % RAIL.length]; return { a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
  const total = seg.reduce((s, k) => s + k.l, 0), n = Math.floor(total / 2.1);
  const belt = new THREE.InstancedMesh(geo, plain, n);
  belt.name = 'kebab:conveyor'; belt.castShadow = true;
  belt.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const move = (t: number) => {
    for (let i = 0; i < n; i++) {
      let d = (i * (total / n) + t * 0.9) % total, k = 0;
      while (d > seg[k].l && k < seg.length - 1) d -= seg[k++].l;
      const s = seg[k], f = d / s.l;
      p.set(s.a[0] + (s.b[0] - s.a[0]) * f, Y + 4.7, s.a[1] + (s.b[1] - s.a[1]) * f);
      m.compose(p, q.setFromEuler(e.set(Math.sin(t * 2 + i * 1.7) * 0.09, t * 0.5 + i, Math.sin(t * 1.6 + i) * 0.07)), one);
      belt.setMatrixAt(i, m);
    }
    belt.instanceMatrix.needsUpdate = true;
  };
  move(0);
  belt.boundingSphere = new THREE.Sphere(new THREE.Vector3(132, Y + 4, -491), 32);
  group.add(belt);
  onTick(ctx, 'kebab', (_dt, t) => move(t), { x: 132, z: -490, r: 130 });

  // smoke and steam: camera-facing puffs driven in the vertex shader
  const src: { p: [number, number, number]; s: number; k: number; c: THREE.Color }[] = [];
  const R = rng(3);
  for (const [x, h, z] of CHIMNEYS) for (let i = 0; i < 9; i++) src.push({ p: [x, Y + h + 1, z], s: 2.6, k: i / 9, c: new THREE.Color(0x6f655c) });
  for (const [x, z, h] of [[-39, -580, 13], [-46.4, -566, 10.5], [-31, -594.5, 10.5]]) for (let i = 0; i < 5; i++) src.push({ p: [x, Y + h, z], s: 1.3, k: i / 5 + R() * 0.1, c: new THREE.Color(0xf1ece2) });
  for (let i = 0; i < 9; i++) src.push({ p: [40, Y + 51.5, -617.8], s: 3, k: i / 9, c: new THREE.Color(0xd8ccba) });
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('uv', plane.attributes.uv);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(src.flatMap((s) => [...s.p, s.k])), 4));
  g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(src.flatMap((s) => [s.c.r, s.c.g, s.c.b, s.s])), 4));
  g.instanceCount = src.length;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, lum: { value: 1 } },
    vertexShader: `attribute vec4 aPos, aCol; uniform float t; varying vec2 vU; varying vec3 vC; varying float vA;
      void main() { float k = fract(aPos.w + t * .055); float s = aCol.w * (.7 + k * 3.2);
        vec3 w = aPos.xyz + vec3(k * 9. + sin(k * 9. + aPos.w * 30.) * .8 * k, k * 17., k * 3.) * (aCol.w / 2.6);
        vec4 v = viewMatrix * vec4(w, 1.); float a = aPos.w * 40. + k * 1.5; mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
        v.xy += r * position.xy * s; gl_Position = projectionMatrix * v; vU = uv * 2. - 1.; vC = aCol.rgb; vA = smoothstep(0., .1, k) * pow(1. - k, 1.4); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vA; uniform float lum;
      void main() { float d = length(vU); float n = .75 + .25 * sin(vU.x * 5. + vA * 9.) * cos(vU.y * 6.); float a = smoothstep(1., .1, d) * n * vA * .42; if (a < .004) discard; gl_FragColor = vec4(vC * lum * (.85 + .2 * vU.y), a); }`,
  });
  const smoke = new THREE.Mesh(g, mat);
  smoke.name = 'kebab:smoke'; smoke.frustumCulled = false; smoke.renderOrder = 5;
  group.add(smoke);
  onTick(ctx, 'kebab', (_dt, t, night) => { mat.uniforms.t.value = t; mat.uniforms.lum.value = 1 - night * 0.86; });
}
