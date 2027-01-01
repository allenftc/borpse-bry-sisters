// One region on a bare terrain: ?region=puyallup|arcade|gened|backrooms &hour=
import * as THREE from 'three';
import { ANCHORS, ARENAS, PADS, ROADS } from '../src/rpg/core/layout';
import { Physics } from '../src/rpg/core/physics';
import { createGfx } from '../src/rpg/world/gfx';
import { buildArcade } from '../src/rpg/regions/arcade';
import { buildBackrooms } from '../src/rpg/regions/backrooms';
import { buildGenEd } from '../src/rpg/regions/gened';
import { buildPuyallup } from '../src/rpg/regions/puyallup';

const url = new URLSearchParams(location.search), id = url.get('region') ?? 'puyallup';
const group = new THREE.Group();
const h = (x: number, z: number) => {
  if (x > 2000) return 0;
  let y = 12 + Math.sin(x * 0.01) * 6 + Math.cos(z * 0.012) * 6;
  for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); y += (p.h - y) * (1 - THREE.MathUtils.smoothstep(d, p.r, p.r + p.f)); }
  return y;
};
const trees: [number, number][] = [];
const ctx: any = {
  time: 1, paused: false, timeScale: 1, quality: url.get('q') ?? 'high', hitStop() {}, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2600), physics: new Physics(),
  bus: { on: () => () => {}, emit() {} }, player: { pos: new THREE.Vector3(1e5, 0, 0), vel: new THREE.Vector3() },
  world: { heightAt: h, regionGroup: () => group, clear() {}, placeTree: (_r: string, _k: string, x: number, z: number) => trees.push([x, z]), region: id, regionAt: () => id, waterAt: () => null, ground: (x: number, z: number) => new THREE.Vector3(x, h(x, z), z) },
};
ctx.physics.heightAt = h;
ctx.gfx = createGfx(document.getElementById('c') as HTMLCanvasElement);
await ctx.gfx.init?.(ctx);
ctx.gfx.setMood?.(id);
if (url.get('hour')) { ctx.gfx.setHour(Number(url.get('hour'))); ctx.gfx.hour = Number(url.get('hour')); }
if (id !== 'backrooms') {
  const g = new THREE.PlaneGeometry(500, 500, 250, 250).rotateX(-Math.PI / 2), c = { puyallup: [500, 130], arcade: [150, 475], gened: [480, -380] }[id]!;
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + c[0], z = p.getZ(i) + c[1];
    let road = 99;
    for (const r of ROADS) for (let k = 1; k < r.pts.length; k++) { const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], dx = bx - ax, dz = bz - az, t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); road = Math.min(road, Math.hypot(x - ax - dx * t, z - az - dz * t) - r.w / 2); }
    p.setXYZ(i, x, h(x, z), z);
    col.set(road < 0 ? [0.12, 0.12, 0.12] : [0.13, 0.2, 0.07], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const f = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  f.receiveShadow = true;
  ctx.scene.add(f);
}
ctx.scene.add(group);
const t0 = performance.now();
({ puyallup: buildPuyallup, arcade: buildArcade, gened: buildGenEd, backrooms: buildBackrooms } as any)[id](ctx);
console.info(`[${id}] built in ${(performance.now() - t0).toFixed(0)}ms`);
if (trees.length) {
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 2).translate(0, 2.7, 0), new THREE.MeshStandardMaterial({ color: 0x3f6b2a }), trees.length), q = new THREE.Matrix4();
  trees.forEach(([x, z], i) => m.setMatrixAt(i, q.makeTranslation(x, h(x, z), z)));
  m.castShadow = true;
  ctx.scene.add(m);
}
ctx.ready = true;
ctx.step = (s: number) => { ctx.time += s; ctx.gfx.update?.(s, ctx); ctx.gfx.lateUpdate?.(s, ctx); ctx.camera.updateMatrixWorld(); };
/** camera + several frames so distance culling settles */
ctx.look = (a: number[]) => { ctx.camera.position.set(a[0], a[1], a[2]); ctx.camera.lookAt(a[3], a[4], a[5]); ctx.camera.updateMatrixWorld(); for (let i = 0; i < 5; i++) { ctx.time += 0.1; ctx.gfx.update?.(0.1, ctx); ctx.gfx.lateUpdate?.(0.1, ctx); ctx.gfx.render(0.1); } return ctx.report(); };
/** draw calls, triangles, and colliders that stick into anchors or arenas */
ctx.report = () => {
  ctx.gfx.renderer.info.autoReset = false; ctx.gfx.renderer.info.reset(); ctx.gfx.renderer.render(ctx.scene, ctx.camera);
  const { calls, triangles: tris } = ctx.gfx.renderer.info.render, bad: string[] = [];
  const test = (n: string, x: number, z: number, r: number) => { const y = h(x, z); for (const c of ctx.physics.near(x, z, r)) { const dx = x - c.x, dz = z - c.z; const d = c.kind === 'cyl' ? Math.hypot(dx, dz) - c.r : Math.hypot(Math.max(0, Math.abs(dx * c.cos - dz * c.sin) - c.hx), Math.max(0, Math.abs(dx * c.sin + dz * c.cos) - c.hz)); if (d < r && c.y1 > y + 0.5 && c.y0 < y + 2) bad.push(`${n}:${c.kind}@${c.x.toFixed(0)},${c.z.toFixed(0)} d${d.toFixed(1)}`); } };
  for (const [n, a] of Object.entries(ANCHORS)) if (a.region === id) test(n, a.x, a.z, 2.2);
  for (const [n, a] of Object.entries(ARENAS)) if (Math.abs(a.x - group.children.length * 0 - a.x) < 1 && ctx.world.regionAt() === id) test(n, a.x, a.z, a.r);
  ctx.gfx.render(0.016);
  return { calls, tris, meshes: group.children.length, bad: [...new Set(bad)].slice(0, 20) };
};
/** walk a body from a to b; returns where it ends */
ctx.walk = (ax: number, az: number, bx: number, bz: number, y?: number) => {
  const p = new THREE.Vector3(ax, y ?? h(ax, az) + 0.3, az), v = new THREE.Vector3(); let g = true;
  for (let i = 0; i < 1800; i++) { const dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz); if (d < 0.4) return 'ok'; v.x = (dx / d) * 5; v.z = (dz / d) * 5; v.y -= 20 / 60; g = ctx.physics.move(p, v, 0.38, 1.15, 1 / 60, g).grounded; }
  return `stuck ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
};
ctx.gfx.resize();
(window as any).__game = ctx;
(window as any).__ready = true;
