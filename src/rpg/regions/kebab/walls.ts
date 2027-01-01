import { shade, rng, type City } from './b';
import { archRing, archWall, brazier, C, crest, dualBanner, kebabSpike, merlons, signBoard, skewerColumn, wallLamp, windowArch } from './pieces';

export const WALK = 8;
const H = WALK, T = 5;

/** Straight run of curtain wall. Local +z is outside, x runs from -L/2 to L/2. `gaps` are openings in the inner parapet. */
function run(c: City, L: number, gaps: [number, number][], seed: number) {
  const r = rng(seed), n = Math.round(L / 15), w = L / n;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + w * (i + 0.5), col = shade(C.stone, r.range(0.9, 1.04));
    c.box('sandstone', x, 0, 0, w, H, T, col, { ao: 0.72, skip: 'ewb' });
    c.box('sandstone', x, -5, 0.35, w, 7.6, T + 0.7, shade(col, 0.92), { ao: 0.8, skip: 'ewnb', taper: 0.0 });
    c.box('sandstone', x, 2.6, T / 2 + 0.35, w, 0.35, 0.72, shade(C.trim, 0.9), { skip: 'ewnb' });
    // buttress on the town side, blind arch outside
    c.box('sandstone', x - w / 2, 0, -T / 2 - 0.3, 1.5, H - 0.9, 0.6, shade(col, 0.94), { ao: 0.7, taper: 0.08 });
    c.at(x, 2.95, T / 2, 0, () => archRing(c, 'sandstone', 0, 0, 0, w * 0.5, 4.1, 2, 0.35, 0.16, shade(col, 1.06)));
    c.box('sandstone', x, 4.1, T / 2, 0.28, 1.9, 0.06, 0x2a1c12);
  }
  c.solid(0, 0, L, T, -4, H);
  c.box('sandstone', 0, H - 0.5, -T / 2 - 0.12, L, 0.3, 0.3, C.trim, { skip: 'ew', bottom: true });
  c.box('sandstone', 0, H - 0.55, T / 2 + 0.2, L, 0.55, 0.5, shade(C.trim, 0.95), { skip: 'ew', bottom: true });
  for (let i = 0, m = Math.round(L / 1.5); i < m; i++) c.box('sandstone', -L / 2 + (L * (i + 0.5)) / m, H - 1.1, T / 2 + 0.18, 0.5, 0.56, 0.36, shade(C.stone, 0.96), { bottom: true, skip: 'n' });
  // outer parapet and merlons
  c.box('sandstone', 0, H, T / 2 + 0.05, L, 0.95, 0.6, C.stone, { skip: 'ew' });
  merlons(c, -L / 2, T / 2 + 0.05, L / 2, T / 2 + 0.05, H + 0.95, 0.6, 1.05, 2.1, shade(C.stone, 1.03));
  c.solid(0, T / 2 + 0.05, L, 0.6, H, H + 1.9);
  // inner parapet with openings
  let a = -L / 2;
  for (const [g0, g1] of [...gaps, [L / 2, L / 2]]) {
    const l = g0 - a;
    if (l > 0.2) { c.box('sandstone', (a + g0) / 2, H, -T / 2 + 0.2, l, 0.8, 0.36, C.stone); c.box('sandstone', (a + g0) / 2, H + 0.8, -T / 2 + 0.2, l + 0.1, 0.12, 0.5, C.trim, { bottom: true }); c.solid((a + g0) / 2, -T / 2 + 0.2, l, 0.4, H, H + 0.92); }
    a = g1;
  }
}
/** Flight up the town side of a run, climbing towards +x (dir 1) or -x; returns the parapet gap. */
function flight(c: City, x: number, dir: 1 | -1): [number, number] {
  const len = 15, w = 2.4, z = -T / 2 - w / 2;
  c.stairs('sandstone', x - dir * (len / 2), z, w, len, 0, H, dir * Math.PI / 2, C.stone);
  c.box('sandstone', x + dir * 1.25, 0, z, 2.5, H, w, shade(C.stone, 0.96), { ao: 0.75, solid: true });
  c.box('sandstone', x + dir * 2.35, H, z, 0.3, 0.9, w, C.stone, { solid: true });
  c.box('sandstone', x + dir * 1.25, H, z - w / 2 + 0.15, 2.5, 0.9, 0.3, C.stone, { solid: true });
  for (let i = 0; i < 5; i++) { const k = (i + 0.5) / 5; c.box('sandstone', x - dir * len * (1 - k), H * k, z - w / 2 + 0.13, 0.26, 0.95, 0.26, C.trim); }
  c.rod('wood', [x - dir * len * 0.9, H * 0.1 + 0.92, z - w / 2 + 0.13], [x - dir * len * 0.1, H * 0.9 + 0.92, z - w / 2 + 0.13], 0.06, C.wood, 5);
  return dir > 0 ? [x + 0.1, x + 2.2] : [x - 2.2, x - 0.1];
}
export function tower(c: City, x: number, z: number, r: number, h: number, seed: number, spike: number, pieces = 5) {
  const R = rng(seed), col = shade(C.stone, R.range(0.94, 1.03));
  c.lathe('sandstone', x, -7, z, [[r + 1.3, 0], [r + 0.9, 7.2], [r + 0.35, 9.4], [r, 9.6], [r, h + 5.4]], 22, col, { ao: 0.75, uv: 1 });
  for (const y of [2.5, h - 3.4]) c.lathe('sandstone', x, y, z, [[r, 0], [r + 0.24, 0.06], [r + 0.24, 0.4], [r, 0.46]], 22, C.trim, { sharp: true });
  // glazed belt and corbelled crown
  c.lathe('mosaic', x, h - 2.9, z, [[r + 0.05, 0], [r + 0.05, 1.1]], 22, 0xffffff);
  c.lathe('sandstone', x, h - 1.6, z, [[r, 0], [r + 0.75, 1.1], [r + 0.75, 2.5], [r + 0.3, 2.5], [r + 0.3, 1.6], [0, 1.6]], 22, col, { sharp: true });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; c.at(x + Math.sin(a) * (r + 0.52), h + 0.9, z + Math.cos(a) * (r + 0.52), a, () => { c.box('sandstone', 0, 0, 0, r * 0.24, 0.75, 0.45, col); c.box('sandstone', 0, 0.75, 0, r * 0.24, 0.45, 0.45, col, { taper: 0.16 }); }); }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; c.at(x + Math.sin(a) * r, h - 2.5, z + Math.cos(a) * r, a, () => c.box('sandstone', 0, 0, 0.3, 0.34, 1.6, 0.6, shade(col, 0.9), { bottom: true, skip: 'n' })); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + seed; c.at(x + Math.sin(a) * (r - 0.02), h * 0.58, z + Math.cos(a) * (r - 0.02), a, () => windowArch(c, 0, 0, 0, 0.75, 1.9, C.trim, R, i % 2 ? 'glow' : 'lattice')); }
  // tiled cap, then lunch
  c.lathe('glaze', x, h, z, [[r * 0.8, 0], [r * 0.8, 0.9], [r * 0.62, 1.7], [r * 0.3, 2.9], [r * 0.12, 3.6], [0, 3.7]], 20, C.orange, { colAt: (a, t) => (t < 0.18 ? C.trim : Math.floor(a * 20) % 2 ? 0xc9601c : 0xf0dcae) });
  kebabSpike(c, x, h + 3.2, z, spike, R, pieces);
  c.solidCyl(x, z, r + 0.1, -6, h + 2);
  c.solidCyl(x, z, r * 0.8, h + 2, h + 7, true);
}

function gatehouse(c: City) {
  c.at(40, 0, 0, 0, () => {
    const zf = -406;
    archWall(c, 'sandstone', 0, 0, zf, 0, 17, 16.5, 4, 8, 8, 3.6, C.stone, { trim: C.trim });
    archWall(c, 'sandstone', 0, 0, -410.75, Math.PI, 22, WALK, 5.5, 8, 6.9, 3.2, shade(C.stone, 0.97), { trim: C.trim });
    c.quad('slab', [-11, WALK + 0.01, -408], [11, WALK + 0.01, -408], [11, WALK + 0.01, -413.5], [-11, WALK + 0.01, -413.5], [0, 0, 22, 5.5], 0xd8c39a);
    c.box('sandstone', 0, WALK, -413.3, 22, 0.8, 0.36, C.stone, { solid: true }); c.box('sandstone', 0, WALK + 0.8, -413.3, 22, 0.12, 0.5, C.trim, { bottom: true });
    for (const s of [-1, 1]) c.box('sandstone', s * 4.4, 0, -408.2, 0.8, 7.5, 0.8, C.trim);
    // alfiz panel of star tiles round the arch, with a cornice
    c.at(0, 0, zf + 2, 0, () => {
      const W = 15, Hh = 11.6;
      archRing(c, 'gold', 0, 0, 0.15, 8.8, 8.45, 3.9, 0.16, 0.1, C.gold);
      c.extrude('mosaic', [[-5.6, 5.4], [-4.9, 5.4], [-4.55, 6.3], [-3.4, 7.7], [-1.6, 8.75], [0, 9.2], [1.6, 8.75], [3.4, 7.7], [4.55, 6.3], [4.9, 5.4], [5.6, 5.4], [5.6, 10.4], [-5.6, 10.4]], null, 0, 0, 0, 0.1, 0xffffff);
      for (const s of [-1, 1]) { c.box('sandstone', s * 5.85, 0, 0.1, 0.5, 10.6, 0.3, C.trim); skewerColumn(c, s * 6.9, 0, 0.55, 10.4, 0.42, { surf: 'glaze', painted: true, seg: 12 }); }
      c.box('sandstone', 0, 10.5, 0.2, W, 0.5, 0.7, C.trim, { bottom: true });
      signBoard(c, 's_gate', 0, 11.3, 0.3, 8.6);
      c.box('sandstone', 0, Hh + 2.1, 0.2, W + 1, 0.5, 0.9, C.trim, { bottom: true });
      for (let i = 0; i < 9; i++) c.at(-6.4 + i * 1.6, Hh + 2.6, 0, 0, () => { c.box('plain', 0, 0, 0.02, 0.8, 1.35, 0.06, 0x24170f); archRing(c, 'sandstone', 0, 0, 0.02, 0.8, 1.5, 0.5, 0.12, 0.12, C.trim); });
      for (const s of [-1, 1]) { dualBanner(c, s * 6.95, 15.4 - 0.9, 1.2, 1.5, 0, 'b_kebab', 0.2, 4.2); }
    });
    c.solid(0, zf, 17, 4, 16, 18.5, 0, true);
    merlons(c, -8.4, zf + 1.7, 8.4, zf + 1.7, 16.5, 0.6, 1.5, 2.1, C.stone);
    merlons(c, -8.4, zf - 1.7, 8.4, zf - 1.7, 16.5, 0.6, 1.5, 2.1, C.stone);
    // the crossed skewers over the gate
    c.at(0, 21.2, zf, 0, () => { crest(c, 0, 0, 0, 2.5); c.at(0, 0, 0, Math.PI, () => crest(c, 0, 0, 0, 2.5)); });
    c.box('sandstone', 0, 16.5, zf, 4.4, 2.3, 1.2, C.trim, { taper: 0.25 });
    // portcullis, drawn up: every bar is a sharpened skewer
    for (let i = 0; i < 13; i++) { const x = -3.6 + i * 0.6; c.rod('metal', [x, 5.0, zf + 0.9], [x, 9, zf + 0.9], 0.055, 0x6a6258, 5); c.rod('metal', [x, 5.0, zf + 0.9], [x, 4.55, zf + 0.9], 0.07, 0xa09688, 5, 0.005); if (i % 2) c.ball('plain', x, 5.45, zf + 0.9, 0.17, i % 4 === 1 ? C.meat : C.tomato, 0.9, 7); }
    for (const y of [5.9, 6.7, 7.5]) c.box('metal', 0, y, zf + 0.9, 7.8, 0.1, 0.12, 0x5a534b, { bottom: true });
    for (const s of [-1, 1]) {
      c.at(s * 3.84, 0, -411.3, 0, () => { c.box('wood', 0, 0.1, 0, 0.2, 5.3, 3.7, C.woodDark); for (const y of [0.8, 2.6, 4.5]) c.box('metal', -s * 0.12, y, 0, 0.05, 0.22, 3.7, C.iron, { bottom: true }); for (let i = 0; i < 12; i++) c.ball('metal', -s * 0.16, 0.9 + Math.floor(i / 4) * 1.85, -1.4 + (i % 4) * 0.93, 0.08, 0x8f8272, 1, 5); });
      tower(c, s * 14, -401.6, 5.6, 19, s + 5, 2.1, 6);
      c.at(s * 14, 0, -401.6, 0, () => { dualBanner(c, 0, 14.6, 5.95, 3, 0, 'b_king', 0.3, 9); c.at(0, 2.5, 5.7, 0, () => wallLamp(c, -2.1, 1.4, -0.35, true)); });
      brazier(c, s * 7.9, 0, -401.2, 1.25, true);
    }
  });
}

export function buildWalls(c: City) {
  const P = Math.PI;
  // the west and east walls own the corners; gaps at both ends let the walk turn
  c.at(-29.25, 0, -410, 0, () => { const g = flight(c, 42.25, 1); run(c, 116.5, [[-58.25, -54.9], g], 1); });
  c.at(109.25, 0, -410, 0, () => { const g = flight(c, -42.25, -1); run(c, 116.5, [g, [54.9, 58.25]], 2); });
  c.at(40, 0, -630, P, () => { const a = flight(c, -80, -1), b = flight(c, 78, 1); run(c, 255, [[-127.5, -124.1], a, b, [124.1, 127.5]], 3); });
  c.at(-90, 0, -520, -P / 2, () => { const a = flight(c, 80, 1); run(c, 225, [[-112.5, -104.1], a, [104.1, 112.5]], 4); });
  c.at(170, 0, -520, P / 2, () => { const a = flight(c, -80, -1); run(c, 225, [[-112.5, -104.1], a, [104.1, 112.5]], 5); });
  // towers, standing proud of the walk so the ramparts stay clear
  let k = 10;
  for (const x of [-52, -14, 94, 132]) tower(c, x, -403.8, 4.4, 14, k++, 1.5);
  for (const x of [-52, -8, 88, 132]) tower(c, x, -636.2, 4.4, 14, k++, 1.5);
  for (const z of [-574, -520, -466]) { tower(c, -96.2, z, 4.4, 14, k++, 1.5); tower(c, 176.2, z, 4.4, 14, k++, 1.5); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = 40 + sx * 130, z = -520 + sz * 110;
    tower(c, x + sx * 5.4, z + sz * 5.4, 6, 18, k++, 2.1, 6);
    // look-out platform inside the corner
    const px = x - sx * 4.25, pz = z - sz * 4.25;
    c.box('sandstone', px, 0, pz, 3.5, WALK, 3.5, C.stone, { ao: 0.72, solid: true });
    c.box('sandstone', px - sx * 1.6, WALK, pz, 0.3, 0.95, 3.5, C.stone, { solid: true });
    c.box('sandstone', px, WALK, pz - sz * 1.6, 3.5, 0.95, 0.3, C.stone, { solid: true });
  }
  gatehouse(c);
}
