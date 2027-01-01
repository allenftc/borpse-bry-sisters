import { rng, type City } from './b';
import { tent } from './districts';
import { brazier, C, hayCart, potCluster, print, rug, signBoard, wheel, dualBanner } from './pieces';
import { lampPost } from './streets';

/** The road up to the gate: outpost, caravan camp, palms and a sign about camels. */
export function buildOutside(c: City) {
  const r = rng(55), w = c.ctx.world, PI = Math.PI;
  const g = (x: number, z: number) => w.heightAt(x, z) - 30;
  const on = (x: number, z: number, yaw: number, fn: () => void) => c.at(x, g(x, z), z, yaw, fn);
  on(18, -377, 0.9, () => tent(c, 0, 0, 3.3, C.orange, C.cream)); on(62, -366, -0.9, () => tent(c, 0, 0, 3.6, C.red, C.cream)); on(72, -376, -1.3, () => tent(c, 0, 0, 2.8, C.teal, C.cream)); on(10, -364, 1.2, () => tent(c, 0, 0, 2.6, 0xd9a02c, 0x8c2f1c));
  on(64.5, -374.5, 0, () => { rug(c, 'c_red', 0, 0.03, 0, 2); c.put('tableLow', 0, 0, 0, { s: 0.8 }); c.put('teapot', 0, 0.34, 0); for (let i = 0; i < 3; i++) c.put('cushion', Math.sin(i * 2.1 + 1) * 1.2, 0, Math.cos(i * 2.1 + 1) * 1.2, { col: [C.red, C.teal, C.orange][i], yaw: i }); });
  on(29, -363.5, 0, () => brazier(c, 0, 0, 0, 1)); on(67.5, -370, 0, () => brazier(c, 0, 0, 0, 1));
  on(20, -369, -1.9, () => hayCart(c, 0, 0, 0));
  // toll hut and barrier at the outpost
  on(26.5, -373.5, PI / 2, () => {
    c.box('sandstone', 0, 0, -1.2, 4.4, 3.4, 3.2, C.stone, { ao: 0.7, solid: true }); c.box('sandstone', 0, 3.4, -1.2, 4.8, 0.3, 3.6, C.trim, { bottom: true });
    c.box('plain', 0, 1, 0.42, 1.8, 1.2, 0.06, 0x24170f); c.box('wood', 0, 0.9, 0.6, 2.2, 0.1, 0.5, C.wood, { bottom: true }); signBoard(c, 's_toll', 0, 2.4, 0.46, 2.6); c.layer('king', () => print(c, 'p_hungry', -1.6, 0.9, 0.45, 0.8));
    c.lathe('glaze', 0, 3.7, -1.2, [[3, 0], [0, 1.9]], 4, 0xc9601c, { sharp: true }); c.put('kebab', 0, 5.2, -1.2, { s: 1.4 });
  });
  on(35, -373.5, 0, () => { c.cyl('wood', 0, 0, 0, 0.14, 0.12, 1.5, 7, C.woodDark, { solid: true }); c.rod('wood', [0, 1.3, 0], [-1, 6.6, 0], 0.09, C.cream, 6); for (let i = 0; i < 5; i++) c.rod('plain', [-0.1 - i * 0.18, 1.8 + i * 0.95, 0], [-0.19 - i * 0.18, 2.25 + i * 0.95, 0], 0.105, C.orange, 6); });
  for (const s of [-1, 1]) on(40 + s * 7.6, -396, 0, () => { c.rod('wood', [0, 0, 0], [0, 7, 0], 0.11, C.woodDark, 6); dualBanner(c, 0, 6.8, 0.15, 1.9, 0, 'b_king', 0.5); c.put('kebab', 0, 6.6, 0, { s: 1.5 }); c.solidCyl(0, 0, 0.2, 0, 7); });
  for (const s of [-1, 1]) on(40 + s * 6.6, -384, 0, () => lampPost(c, 0, 0, s < 0));
  const post = (x: number, z: number, yaw: number, id: string, wd: number) => on(x, z, yaw, () => { for (const s of [-1, 1]) c.rod('wood', [s * wd * 0.42, 0, 0], [s * wd * 0.42, 1.7, 0], 0.07, C.woodDark, 5); signBoard(c, id, 0, 1.7, 0, wd, 0, true); c.solid(0, 0, wd, 0.25, 0, 2.3); });
  post(50.5, -353, -0.25, 's_road', 3); post(13, -385, 0.6, 's_camel', 3);
  // the camel paddock: fence, trough, no camels
  on(4, -392, 0, () => { for (let i = 0; i < 4; i++) c.at(0, 0, 0, (i * PI) / 2, () => { if (i === 0) return; for (let k = 0; k < 5; k++) c.rod('wood', [-6 + k * 3, 0, 6], [-6 + k * 3, 1.3, 6], 0.08, C.woodDark, 5); for (const y of [0.55, 1.1]) c.rod('wood', [-6, y, 6], [6, y, 6], 0.055, C.wood, 5); c.solid(0, 6, 12, 0.2, 0, 1.3, 0, true); }); c.box('wood', 2, 0, -3, 2.8, 0.55, 0.8, C.wood, { solid: true }); c.box('plain', 2, 0.5, -3, 2.5, 0.06, 0.55, 0x3f7f8a); c.put('hay', -3, 0, -2, { s: 0.8 }); });
  // a caravan that gave up
  on(78, -388, 0.7, () => { c.box('wood', 0, 0.75, 0, 2.4, 0.14, 4.2, C.wood, { bottom: true }); for (const s of [-1, 1]) { c.box('wood', s * 1.18, 0.89, 0, 0.08, 0.7, 4.2, C.woodDark); for (const z of [-1.3, 1.3]) c.at(s * 1.35, 0.7, z, PI / 2, () => wheel(c, 0.7)); } c.solid(0, 0, 2.6, 4.3, 0, 1.7); for (let i = 0; i < 6; i++) c.put(i % 2 ? 'sack' : 'crate', -0.5 + (i % 2), 0.9, -1.5 + i * 0.6, { yaw: i }); c.cloth([-1.3, 2.5, 2.1], [1.3, 2.5, 2.1], [1.3, 2.5, -2.1], [-1.3, 2.5, -2.1], -0.5, C.cream, 0xe3cfa0, 4, 5); for (const s of [-1, 1]) for (const z of [-2, 2]) c.rod('wood', [s * 1.2, 0.9, z], [s * 1.3, 2.5, z], 0.05, C.wood); });
  for (const [x, z] of [[15, -382], [70, -381], [24, -358], [56, -361]]) on(x, z, 0, () => potCluster(c, 0, 0, r, 4));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = -398 + i * 11, x = 40 + s * (10.5 + (i % 3)) - Math.max(0, z + 350) * 0.1; if (Math.hypot(x - 58, z + 385) > 5 && Math.hypot(x - 27, z + 373) > 5 && Math.hypot(x - 20, z + 369) > 4.5 && Math.hypot(x - 18, z + 377) > 5) w.placeTree('kebab', 'palm', x, z, r.range(0.85, 1.15), i * 2 + s); }
  for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = r.range(180, 205); const x = 40 + Math.sin(a) * d, z = -520 + Math.cos(a) * d; if (Math.abs(x - 40) > 20 || z < -520) w.placeTree('kebab', 'palm', x, z, r.range(0.9, 1.2), a); }
}
