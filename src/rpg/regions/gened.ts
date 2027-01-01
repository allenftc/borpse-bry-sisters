import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { Builder, buildShrine, glow, type Opening } from './kit/build';
import { PI, TAU, drape, painted } from './b/common';
import { defineThings } from './b/things';
import { plant } from './forest';

const F = 0.07, PAVE = { id: 'concrete', repeat: 0.5 } as const, BRICK = 0xd8a890, TRIM = 0xe6ded0;

/** Gen Ed Campus: quad, library, lecture hall, a wing the game forgot to finish rendering and Kioff's portal. */
export function buildGenEd(ctx: Ctx): void {
  const b = new Builder(ctx, 'gened');
  defineThings(b);
  buildShrine(b, ctx, 'shrine_gened');
  quad(b, ctx);
  library(b, ctx);
  lectureHall(b, ctx);
  glitchWing(b, ctx);
  portal(b, ctx);
  gate(b, ctx);
  b.finish();
}

/** Tall arched-window bays along a face, with stone sills and pilasters between. */
function bays(n: number, span: number): Opening[] {
  return Array.from({ length: n }, (_, i) => ({ kind: 'window' as const, at: -span / 2 + (span / n) * (i + 0.5), w: Math.min(1.7, span / n - 1), h: 3.2, y: 1.2, arch: true, panes: [2, 4] as [number, number] }));
}

function quad(b: Builder, ctx: Ctx) {
  ctx.world.clear(480, -380, 56);
  b.at(0, 0, 0, () => {
    const walk = (pts: [number, number][], w: number) => drape(b, PAVE, pts, w, 0.07, { tint: 0xd0cabc });
    walk([[480, -312], [480, -345], [480, -380], [480, -416]], 4.4);
    walk([[440, -410], [452, -396], [480, -380], [505, -380], [522, -384]], 3.4);
    walk([[412, -390], [440, -382], [480, -380]], 3.4);
    walk([[480, -380], [505, -398], [505, -409]], 3);
    walk(Array.from({ length: 25 }, (_, i): [number, number] => [480 + Math.sin((i / 24) * TAU) * 13, -383 + Math.cos((i / 24) * TAU) * 13]), 2.6);
  }, 0);
  // the fountain of knowledge (dry since the war)
  b.at(480, -391, 0, () => {
    b.lathe('stone', 0, -0.2, 0, [[3.4, 0], [3.5, 0.65], [3.75, 0.72], [3.75, 0.86], [3.1, 0.86], [3.05, 0.3], [0, 0.3]], { tint: TRIM, seg: 32 });
    b.solidCyl(0, -0.2, 0, 3.7, 0.9);
    b.cyl({ id: 'plain', roughness: 0.05, metalness: 0.4 }, 0, 0.3, 0, 3.08, 0.25, { tint: 0x2a6a7a, seg: 32 });
    b.lathe('stone', 0, 0.3, 0, [[0.6, 0], [0.35, 0.5], [0.28, 1.5], [1.2, 1.8], [1.3, 2.0], [0.25, 1.95], [0.18, 2.7], [0.6, 2.9], [0.65, 3.0], [0, 3.0]], { tint: TRIM, seg: 20 });
    // a giant pencil, mightier than several things
    b.cyl('paint', 0, 3.2, 0, 0.22, 2, { tint: 0xe8b830, seg: 6 }); b.cyl('wood', 0, 5.2, 0, 0.22, 0.5, { r2: 0.03, seg: 6, tint: 0xd8b482 }); b.cyl('ceramic', 0, 2.95, 0, 0.23, 0.25, { tint: 0xe88a90, seg: 12 });
    const drop = glow(ctx, 0x9fe8ff, 2, 0.6, 0xd8f4ff);
    b.noShadow(() => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.tube(drop, [[Math.sin(a) * 1.2, 2.3, Math.cos(a) * 1.2], [Math.sin(a) * 1.9, 1.8, Math.cos(a) * 1.9], [Math.sin(a) * 2.2, 0.55, Math.cos(a) * 2.2]], 0.025, { smooth: 10 }); } });
    b.light(0, 1.4, 0, { color: 0x80d8ff, intensity: 18, dist: 12 });
    b.sign({ x: 0, y: 0.45, z: 3.8, w: 2.6, h: 0.5, text: 'GENERAL EDUCATION', sub: 'a little of everything, none of it finished', board: 'stone', bg: '#e6ded0', fg: '#3a2a20' });
  });
  b.at(0, 0, 0, () => {
    const g = (x: number, z: number) => b.gy(x, z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + PI / 8, x = 480 + Math.sin(a) * 15.6, z = -383 + Math.cos(a) * 15.6;
      if (i % 2) b.prop('parkBench', x, g(x, z), z, { yaw: a + PI });
      else { b.prop('streetLamp', x, g(x, z), z); b.light(x, g(x, z) + 4, z, { color: 0xffd9a0, intensity: 20, dist: 14 }); }
    }
    for (const [x, z] of [[462, -358], [500, -362], [462, -404], [458, -344], [502, -342], [524, -364], [430, -376]]) plant(ctx, b.pick(['maple', 'oak', 'autumnMaple']), x, z, b.rnd(0.85, 1.1));
    for (const [x, z] of [[474, -360], [486, -360], [474, -340], [486, -340]]) b.prop('planter', x, g(x, z), z, { yaw: PI / 2 });
    b.prop('bikeRack', 466, g(466, -350), -350); b.prop('bike', 465.5, g(465.5, -350), -350.3, { yaw: PI / 2 });
    b.prop('trash', 484, g(484, -368), -368); b.prop('trash', 470, g(470, -374), -374);
    // Kioff's outdoor workstation
    b.prop('table', 466.6, g(466.6, -367), -367, { yaw: 1.9 }); b.prop('book', 466.6, g(466.6, -367) + 0.77, -366.6); b.prop('mug', 466.5, g(466.6, -367) + 0.77, -367.4, { tint: 0x7a4aa8 });
    for (let i = 0; i < 16; i++) b.box('paint', 472 + b.rnd(-14, 18), g(478, -372) + 0.1, -372 + b.rnd(-14, 14), 0.3, 0.005, 0.21, { yaw: b.rnd(0, 3), tint: 0xf4f0e4 });
  }, 0);
  // covered walk from the quad to the library
  b.at(480, -404, 0, () => {
    for (const x of [-3, 3]) for (let z = -8; z <= 4; z += 3) { b.cyl('stone', x, -0.2, z, 0.2, 3.4, { tint: TRIM, seg: 12 }); b.box('stone', x, 3.15, z, 0.55, 0.2, 0.55, { tint: TRIM }); b.solidCyl(x, 0, z, 0.22, 3.2); }
    for (const x of [-3, 3]) b.box('stone', x, 3.35, -2, 0.4, 0.35, 13, { tint: TRIM });
    b.gableRoof({ y: 3.7, w: 6.6, d: 13, h: 1.4, ridge: 'z', over: 0.4, mat: 'roofTile', tint: 0x8a5a48 });
    for (const z of [-5, 1]) { b.prop('lantern', 0, 2.9, z, { scale: 1.6, solid: false }); b.light(0, 3, z, { color: 0xffd9a0, intensity: 12, dist: 9 }); }
  });
}

function library(b: Builder, ctx: Ctx) {
  ctx.world.clear(478, -427, 22);
  b.at(478, -425, 0, () => {
    const W = 30, D = 13, H = 7;
    b.box('stone', 0, -0.5, 0, W + 0.6, 0.57, D + 0.6, { solid: true, tint: TRIM });
    b.room({ y: F, w: W, d: D, h: H, mat: 'brickRed', tint: BRICK, inner: 'plaster', front: [{ kind: 'open', w: 3.4, h: 4, arch: true }, ...bays(4, 11).map((o) => ({ ...o, at: o.at! - 8.4 })), ...bays(4, 11).map((o) => ({ ...o, at: o.at! + 8.4 }))], left: bays(3, 11), right: bays(3, 11) });
    b.box('stone', 0, H, 0, W + 0.7, 0.45, D + 0.7, { tint: TRIM });
    b.hipRoof({ y: H + 0.45, w: W, d: D, h: 3.2, over: 0.6, mat: 'shingle', tint: 0x5a6670, ridge: 18 });
    for (const x of [-4.4, -2.6, 2.6, 4.4]) { b.cyl('marble', x, F, D / 2 + 2, 0.34, 5.6, { r2: 0.28, seg: 16 }); b.solidCyl(x, 0, D / 2 + 2, 0.36, 5.4); }
    b.box('stone', 0, 5.65, D / 2 + 1.2, 10.4, 0.6, 2.4, { tint: TRIM });
    b.poly('stone', [[-5.2, 6.25, D / 2 + 2.3], [5.2, 6.25, D / 2 + 2.3], [0, 8, D / 2 + 2.3]], { tint: TRIM });
    b.sign({ x: 0, y: 5.95, z: D / 2 + 2.45, w: 7, h: 0.5, text: 'THE LIBRARY', sub: 'quiet please. the wireframes can hear', board: false, bg: '#e6ded0', fg: '#3a2a20' });
    b.box('carpet', 0, F, 0, W - 0.8, 0.015, D - 0.8, { tint: 0x5a3030 });
    // stacks and reading tables
    for (const x of [-12, -8.6, -5.2, 5.2, 8.6, 12]) {
      b.box('wood', x, F, -2.6, 0.55, 3, 6, { tint: 0x6a4a34, solid: true });
      b.near(35, () => { for (const y of [0.35, 1.05, 1.75, 2.45]) for (const s of [-1, 1]) for (let z = -5.3; z < 0.2; z += 0.16) b.box('paint', x + s * 0.29, F + y, z, 0.05, b.rnd(0.35, 0.55), 0.12, { tint: b.pick([0x8c2f22, 0x2a4a6a, 0x4a6a3a, 0xc9a050, 0x5a3a5a]) }); });
    }
    for (const x of [-7, 7]) { b.prop('table', x, F, 3.2); b.prop('chair', x - 0.5, F, 2.4); b.prop('chair', x + 0.5, F, 4, { yaw: PI }); b.prop('books', x, F + 0.76, 3.2); b.prop('candle', x + 0.4, F + 0.76, 3.1); }
    b.box('wood', 0, F, -4.6, 4, 1.1, 0.8, { tint: 0x6a4a34, solid: true }); b.prop('scrolls', -1, F + 1.1, -4.6); b.prop('book', 1, F + 1.1, -4.6);
    b.sign({ x: 0, y: 3.4, z: -D / 2 + 0.2, w: 5, h: 1.4, text: 'AL vs GEN ED', sub: 'WE REMEMBER (roughly, and from our side)', bg: '#1c2a4a', fg: '#f1e4c0' });
    for (const x of [-9, 0, 9]) { b.ball(glow(ctx, 0xffe0b0, 5, 2), x, 5.4, 0, 0.22); b.cyl('metal', x, 5.5, 0, 0.015, 1.5); b.light(x, 5, 0, { color: 0xffe0b0, intensity: 26, dist: 13, always: true }); }
  });
}

function lectureHall(b: Builder, ctx: Ctx) {
  ctx.world.clear(428, -410, 14);
  b.at(429, -410, PI / 2, () => {
    const W = 18, D = 12, H = 6;
    b.box('stone', 0, -0.5, 0, W + 0.6, 0.57, D + 0.6, { solid: true, tint: TRIM });
    b.room({ y: F, w: W, d: D, h: H, mat: 'brickRed', tint: BRICK, inner: 'plaster', front: [{ kind: 'open', w: 2.6, h: 3.4, arch: true }, { kind: 'window', at: -5.4, w: 1.6, h: 3, y: 1.2, arch: true, panes: [2, 4] }, { kind: 'window', at: 5.4, w: 1.6, h: 3, y: 1.2, arch: true, panes: [2, 4] }], left: bays(2, 9), right: bays(2, 9), gable: 3, ridge: 'x' });
    b.gableRoof({ y: H + F, w: W, d: D, h: 3, ridge: 'x', over: 0.6, mat: 'shingle', tint: 0x5a6670 });
    b.sign({ x: 0, y: 4.4, z: D / 2 + 0.22, w: 5.4, h: 0.8, text: 'LECTURE HALL B', sub: 'Office hours: never', board: 'wood', lit: true });
    for (let r = 0; r < 3; r++) for (const x of [-5, -2.4, 2.4, 5]) { b.box('wood', x, F, 2.2 - r * 1.8, 2.2, 0.78, 0.5, { tint: 0x8a6444, solid: true }); b.prop('bench', x, F, 2.9 - r * 1.8, { yaw: PI, scale: 0.85 }); }
    b.box('paint', 0, F + 1.4, -5.75, 7, 2.6, 0.08, { tint: 0x2a4a3a });
    b.sign({ x: 0, y: F + 2.7, z: -5.68, w: 6.6, h: 2.2, text: 'TODAY: MAY A MAN EAT THE EXPERIMENT?', sub: 'answer: no. (underlined 40 times)', board: false, bg: '#2a4a3a', fg: '#e8ece4' });
    b.prop('table', 3.6, F, -4.4); b.prop('plate', 3.6, F + 0.77, -4.4);
    for (const x of [-4, 4]) b.light(x, 4.4, -1, { color: 0xffe0b0, intensity: 24, dist: 12, always: true });
  });
}

/** East wing: solid brick at one end, missing textures in the middle, bare wireframe by the far end. */
function glitchWing(b: Builder, ctx: Ctx) {
  ctx.world.clear(528, -385, 16);
  const checker = painted(ctx, 64, 1, (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = (i + (i >> 1)) % 2 ? '#0a000a' : '#ff10e0'; c.fillRect((i % 2) * 32, (i >> 1) * 32, 32, 32); } }, { emissive: 0x2a0024 });
  const wire = glow(ctx, 0x40ffb0, 4, 1.6, 0x104030);
  b.at(528, -385, -PI / 2, () => {
    const D = 9, H = 5.5;
    b.box('stone', -6.5, -0.5, 0, 11.4, 0.57, D + 0.4, { solid: true, tint: TRIM });
    b.room({ x: -6.5, y: F, w: 11, d: D, h: H, mat: 'brickRed', tint: BRICK, inner: 'plaster', front: [{ kind: 'open', w: 1.8, h: 3, at: -1 }, { kind: 'window', at: 2.8, w: 1.5, h: 2.6, y: 1.2, panes: [2, 3] }], right: null });
    b.gableRoof({ x: -6.5, y: H + F, w: 11, d: D, h: 2.2, ridge: 'x', over: 0.4, mat: 'shingle', tint: 0x5a6670 });
    // missing-texture blocks, coming loose
    for (let i = 0; i < 46; i++) { const x = -1 + b.rnd(0, 5), y = Math.floor(b.rnd(0, 7)) * 0.75, s = 0.75; if (y > 6 - x * 0.7) continue; b.box(checker, Math.round(x / s) * s, F + y, (b.rnd() < 0.5 ? 1 : -1) * D / 2 + b.rnd(-0.1, 0.1), s, s, 0.35, { vary: 0, solid: y < 1 }); }
    for (let i = 0; i < 14; i++) b.box(checker, b.rnd(1, 9), b.rnd(6.2, 10), b.rnd(-4, 4), 0.35, 0.35, 0.35, { yaw: b.rnd(0, 3), rx: b.rnd(0, 3), vary: 0 });
    // the unfinished end: edges only
    const e = 0.07;
    for (const x of [3, 6, 9]) {
      for (const z of [-D / 2, D / 2]) { b.box(wire, x, F, z, e, H, e); b.solidBox(x, 0, z, 0.15, H, 0.15); }
      for (const y of [F, 2.8, H]) b.box(wire, x, y, 0, e, e, D);
      b.tube(wire, [[x, H, -D / 2], [x, H + 2.2, 0], [x, H, D / 2]], 0.035);
    }
    for (const y of [F, 2.8, H]) for (const z of [-D / 2, D / 2]) b.box(wire, 5.4, y, z, 7.4, e, e);
    b.tube(wire, [[-1, H + 2.2, 0], [9, H + 2.2, 0]], 0.035);
    for (let x = 3; x < 9; x += 3) for (const z of [-D / 2, D / 2]) { b.tube(wire, [[x, F, z], [x + 3, 2.8, z]], 0.018); b.tube(wire, [[x + 3, 2.8, z], [x, H, z]], 0.018); }
    b.sign({ x: -7.5, y: 4.4, z: D / 2 + 0.22, w: 3.8, h: 0.9, text: 'EAST WING', sub: 'rendering… 61% (since the incident)', board: 'wood' });
    b.prop('cone', 1, F, D / 2 + 1.6); b.prop('cone', 5, F, D / 2 + 1.6); b.prop('cone', 9, F, D / 2 + 1.6);
    b.light(5, 3, 2, { color: 0x40ffb0, intensity: 20, dist: 13 }); b.light(0, 2, 5.5, { color: 0xff40e0, intensity: 12, dist: 10 });
  });
}

function portal(b: Builder, ctx: Ctx) {
  b.at(505, -412, 0, () => {
    const time = { value: 0 };
    const face = new THREE.ShaderMaterial({
      uniforms: { t: time }, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t; varying vec2 u;
void main(){
  vec2 p=(u-.5)*vec2(1.6,2.9); float r=length(p), a=atan(p.y,p.x);
  float s=sin(r*14.-t*3.+a*3.)*.5+.5, w=sin(a*5.+t*1.3-r*6.)*.5+.5;
  vec3 c=mix(vec3(.55,.46,.12),vec3(1.,.9,.42),s*w);
  c=mix(c,vec3(.12,.08,.02),smoothstep(.5,0.,r));
  vec2 e=abs(u-.5)*2.; c+=vec3(1.,.85,.4)*pow(max(e.x,e.y),8.)*1.5;
  gl_FragColor=vec4(c*1.4,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    b.noShadow(() => b.geo(face, new THREE.PlaneGeometry(1.6, 2.9), 0, 1.6, 0, { vary: 0 }));
    for (const s of [-1, 1]) b.box('planks', s * 0.92, 0, 0, 0.24, 3.2, 0.34, { tint: 0xc8b458, solid: true });
    b.box('planks', 0, 3.1, 0, 2.08, 0.26, 0.34, { tint: 0xc8b458 });
    b.box('carpet', 0, 0.02, 0.9, 2, 0.03, 1.4, { tint: 0xb09a48 });
    b.tick((dt) => { time.value += dt; });
    b.light(0, 1.8, 1.4, { color: 0xffe070, intensity: 22, dist: 12, always: true });
    b.sign({ x: 2.6, y: 1.2, z: 1.4, yaw: -0.5, w: 1.6, h: 0.75, text: 'DO NOT NOCLIP', sub: '— Kioff (who did)', bg: '#f1c84b', fg: '#1c1a14', posts: true });
    const cube = glow(ctx, 0xffe070, 3, 1);
    b.noShadow(() => { for (let i = 0; i < 16; i++) { const a = b.rnd(0, TAU), r = b.rnd(1.6, 3.4); b.box(cube, Math.cos(a) * r, b.rnd(0.4, 4), Math.sin(a) * r * 0.5 - 1, 0.1, 0.1, 0.1, { yaw: a, rx: a }); } });
  });
}

function gate(b: Builder, ctx: Ctx) {
  ctx.world.clear(480, -318, 12);
  b.at(480, -318, 0, () => {
    for (const s of [-1, 1]) {
      b.box('brickRed', s * 5, -0.4, 0, 1.4, 4.8, 1.4, { tint: BRICK, solid: true });
      b.box('stone', s * 5, 4.4, 0, 1.7, 0.35, 1.7, { tint: TRIM });
      b.ball(glow(ctx, 0xffe0b0, 5, 0.6), s * 5, 5.05, 0, 0.35);
      b.light(s * 5, 5, 0.8, { color: 0xffd9a0, intensity: 18, dist: 13 });
      for (let i = 1; i < 16; i++) { const x = s * (5.6 + i * 0.5); b.cyl('metal', x, b.gy(x, 0) - 0.2, 0, 0.035, 2, { tint: 0x22262c }); }
      for (const y of [0.4, 1.5]) b.box('metal', s * 9.5, y, 0, 7.8, 0.07, 0.07, { tint: 0x22262c });
      b.solidBox(s * 9.5, 0, 0, 8, 1.8, 0.2);
    }
    b.arch('metal', 0, 2.2, 0, 8.4, 4.4, 0.18, 0.2, { tint: 0x22262c, solid: false });
    b.sign({ x: 0, y: 5.3, z: 0, w: 6, h: 0.9, text: 'GEN ED CAMPUS', sub: 'elective survival', bg: '#1c2a4a', fg: '#f1e4c0', double: true, lit: true });
  });
}
