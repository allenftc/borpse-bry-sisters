// Kit catalogue on a flat plane. ?set=props|build|farm|folkvalley|troutlake
import * as THREE from 'three';
import { Physics } from '../src/rpg/core/physics';
import { Builder, buildShrine } from '../src/rpg/regions/kit/build';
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
const A = (await import('../src/rpg/core/layout')).ANCHORS as any;
A.shrine_farm = { ...A.shrine_farm, x: -24, z: 20 };
buildShrine(b, ctx as Ctx, 'shrine_farm');
b.finish();
ctx.ready = true;
ctx.step = (s: number) => { ctx.time += s; ctx.gfx.update?.(s, ctx); ctx.gfx.lateUpdate?.(s, ctx); ctx.gfx.render(0.016); };
ctx.gfx.resize();
(window as any).__game = ctx;
(window as any).__ready = true;
