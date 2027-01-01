// Kit catalogue on a flat plane. ?set=props|build|farm|folkvalley|troutlake
import * as THREE from 'three';
import { Physics } from '../src/rpg/core/physics';
import { Builder, buildShrine } from '../src/rpg/regions/kit/build';
import { ANCHORS } from '../src/rpg/core/layout';
import type { Ctx } from '../src/rpg/core/types';
import { createGfx } from '../src/rpg/world/gfx';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const url = new URLSearchParams(location.search);
const group = new THREE.Group();
const ctx: any = {
  time: 1, paused: false, timeScale: 1, quality: url.get('q') ?? 'high', hitStop() {}, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 2000), physics: new Physics(),
  bus: { on: () => () => {}, emit() {} }, player: { pos: new THREE.Vector3(), vel: new THREE.Vector3() },
  world: { heightAt: () => 0, regionGroup: () => group, clear() {}, placeTree() {}, region: 'farm', regionAt: () => 'farm', waterAt: () => null },
};
ctx.gfx = createGfx(canvas);
await ctx.gfx.init?.(ctx);
if (url.get('hour')) ctx.gfx.setHour(Number(url.get('hour')));
const set = url.get('set');
if (ctx.gfx.hour === undefined || !ctx.gfx.setMood || url.has('sun')) { ctx.gfx.hour = Number(url.get('hour') ?? 10); }
if (!ctx.scene.children.some((c: any) => c.isDirectionalLight && c.castShadow)) {
  ctx.gfx.hour = Number(url.get('hour') ?? 10);
  const r = ctx.gfx.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const night = ctx.gfx.hour < 6 || ctx.gfx.hour > 19;
  ctx.scene.traverse((o: any) => { if (o.isLight && !o.isPointLight) o.intensity *= night ? 0.06 : 0.45; });
  if (night) ctx.scene.background = new THREE.Color(0x0b1220);
  const s = new THREE.DirectionalLight(night ? 0x8fa8d8 : 0xfff0d8, night ? 0.25 : 3); s.castShadow = true; s.shadow.mapSize.set(4096, 4096); const c = s.shadow.camera as THREE.OrthographicCamera; c.left = c.bottom = -75; c.right = c.top = 75; c.far = 400; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.05;
  const [cx, cz] = (url.get('c') ?? '0,0').split(',').map(Number); s.position.set(cx + 70, 130, cz + 60); s.target.position.set(cx, 10, cz); ctx.scene.add(s, s.target); ctx.sun = s;
}
if (set) {
  const F = await import('../src/rpg/world/field'); F.buildField();
  ctx.world.heightAt = F.heightAt; ctx.physics.heightAt = F.heightAt; ctx.world.waterAt = F.waterLevelAt; ctx.world.clear = F.addClear;
  const { REGIONS } = await import('../src/rpg/core/layout'); const R = REGIONS.find((r) => r.id === set)!;
  const S = R.r * 2 + 60, N = Math.min(420, Math.round(S)), g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2).translate(R.x, 0, R.z), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const trees: any[] = [];
  ctx.world.placeTree = (_r: string, k: string, x: number, z: number, s = 1) => trees.push([k, x, z, s]);
  const mod: any = await import(/* @vite-ignore */ `../src/rpg/regions/${set}.ts`);
  const t0 = performance.now(); mod[Object.keys(mod).find((k) => k.startsWith('build'))!](ctx); console.info('built', Math.round(performance.now() - t0), 'ms');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, F.heightAt(x, z)); c.setHex(0x5d7436).lerp(new THREE.Color(0x9a7c5a), F.surfAt(0, x, z)).lerp(new THREE.Color(0x555558), F.surfAt(1, x, z)).lerp(new THREE.Color(0xc8ab78), F.surfAt(2, x, z)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const ter = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); ter.receiveShadow = true; ctx.scene.add(ter);
  const wp: number[] = []; for (let x = R.x - R.r - 20; x < R.x + R.r + 20; x += 2) for (let z = R.z - R.r - 20; z < R.z + R.r + 20; z += 2) { const w = F.waterLevelAt(x, z); if (w !== null) wp.push(x, w, z, x, w, z + 2, x + 2, w, z, x + 2, w, z, x, w, z + 2, x + 2, w, z + 2); }
  const wg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.computeVertexNormals(); ctx.scene.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x2f5560, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.85 })));
  for (const [k, x, z, s] of trees) { const y = F.heightAt(x, z), H = k === 'bush' ? 0 : 3 * s, r = (k === 'bush' ? 0.9 : k === 'dead' ? 0.2 : 2.3) * s; const t = new THREE.Group(); t.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.25 * s, H + 0.1, 7).translate(0, H / 2, 0), new THREE.MeshStandardMaterial({ color: 0x6b513c }))); t.add(new THREE.Mesh(k === 'conifer' ? new THREE.ConeGeometry(r, 9 * s, 9).translate(0, H + 3 * s, 0) : new THREE.IcosahedronGeometry(r, 1).translate(0, H + r * 0.5, 0), new THREE.MeshStandardMaterial({ color: k === 'maple' ? 0xa86a2a : 0x456a2c, flatShading: true }))); t.position.set(x, y, z); t.traverse((o) => { o.castShadow = true; }); ctx.scene.add(t); }
  ctx.scene.add(group);
  // walk test: try(x,z,y) → simulate a walk between points, returns where it got stuck
  ctx.walk = (pts: number[][], r = 0.4, h = 1.3, y0?: number) => { const pos = new THREE.Vector3(pts[0][0], y0 ?? F.heightAt(pts[0][0], pts[0][1]) + 0.3, pts[0][1]), vel = new THREE.Vector3(); let gr = false; const out: string[] = []; for (const q of pts.slice(1)) { let n = 0; for (; n < 900; n++) { const dx = q[0] - pos.x, dz = q[1] - pos.z, d = Math.hypot(dx, dz); if (d < 0.25) break; vel.x = (dx / d) * 5; vel.z = (dz / d) * 5; vel.y = gr ? -0.5 : vel.y - 24 / 30; gr = ctx.physics.move(pos, vel, r, h, 1 / 30, gr).grounded; } out.push(`${n < 900 ? 'ok' : 'STUCK'} ${pos.x.toFixed(1)},${pos.y.toFixed(2)},${pos.z.toFixed(1)}`); if (n >= 900) break; } return out; };
} else demo();
function demo() {
const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f7a55, roughness: 1 }));
floor.receiveShadow = true;
ctx.scene.add(floor, group);
const b = new Builder(ctx as Ctx, 'farm');
const names = 'barrel barrelOpen crate crateOpen sack sackOpen basket appleBasket bucket milkcan jar bottle book books scrolls trunk pot potTall urn hay hayRound hayLoose pumpkin cabbage cornstalk lettuce carrotRow wheat trough wheelbarrow handcart woodpile log stump scarecrowPost dummy target shovel pitchfork rake hoe axe broom hammer anvil sawhorse ladder wheel tyre gear coilRope net bench table tableRound stool chair bed shelf rug stove candle lantern cushion plate mug pan painting teapot lanternPost lampPost stoneLantern rock rockFlat boulder mushroom mushroomGlow mushroomRed fern reeds flowers tuft lily campfire tent bedroll mailbox grave buoy rod rowboat'.split(' ');
names.forEach((n, i) => b.prop(n, (i % 12) * 2.6 - 14, 0, -Math.floor(i / 12) * 2.8, { yaw: 0.4 }));
b.at(0, 20, 0, () => {
  b.room({ w: 8, d: 6, h: 2.9, mat: 'paint', tint: 0xf2efe6, inner: 'plaster', gable: 2, ridge: 'x', front: [{ kind: 'door', w: 1.1, h: 2.2, tint: 0x35526b, ajar: 1.2 }, { kind: 'window', at: 2.4, w: 1, h: 1.3, y: 0.9, shutters: 0x35526b, box: true }, { kind: 'window', at: -2.4, w: 1, h: 1.3, y: 0.9, arch: true }] });
  b.gableRoof({ y: 2.9, w: 8, d: 6, h: 2, tint: 0xa0a0a8 });
  b.awning(0, 2.7, 3.15, 2.4, 1.2, 0.5, { poles: true });
  b.stairs('planks', 5.5, 0, 2, 1.4, 1.6, 2.4, { rails: 'wood' });
});
b.at(14, 20, 0, () => { b.hipRoof({ y: 3, w: 6, d: 5, h: 2.6, over: 1.1, ridge: 2.5, curve: 1.6, lift: 0.5, tint: 0x8fa0a8 }); for (const x of [-2.8, 2.8]) for (const z of [-2.3, 2.3]) b.cyl('wood', x, 0, z, 0.14, 3.1, { tint: 0x8a4a34 }); b.local(0, 0, 2.3, 0, () => b.shojiPanel(1.2, 2.3)); });
b.at(-12, 20, 0, () => { b.arch('sandstone', 0, 0, 0, 3, 4, 0.6, 0.8); b.fence([[-5, 3], [-2, 3]], { style: 'rail' }); b.fence([[-1, 3], [3, 3]], { style: 'picket', h: 0.95 }); b.fence([[4, 3], [6, 3]], { style: 'board' }); b.fence([[6, 3], [9, 3]], { style: 'rope' }); b.bunting([-4, 4, 1], [4, 4, 1]); b.stringLights([-4, 3.4, 2], [4, 3.4, 2]); b.flag(-4, 4, 0, 1.6, 0.9, 0xb03030, { stripe: 0xf0d070, yaw: 3.1 }); b.sign({ x: 5, y: 1, z: 1, w: 1.6, h: 0.9, text: 'NO TRESPASSING', sub: '— Path Guppy', posts: true }); });
const A = ANCHORS as any;
A.shrine_farm = { ...A.shrine_farm, x: -24, z: 20 };
buildShrine(b, ctx as Ctx, 'shrine_farm');
b.finish();
}
ctx.ready = true;
ctx.step = (s: number) => { ctx.time += s; ctx.gfx.update?.(s, ctx); ctx.gfx.lateUpdate?.(s, ctx); ctx.gfx.render(0.016); ctx.info = ctx.gfx.renderer.info.render; };
ctx.gfx.resize();
(window as any).__game = ctx;
(window as any).__ready = true;
