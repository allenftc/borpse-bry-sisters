import * as THREE from 'three';
import { ANCHORS, ARENAS } from '../core/layout';
import type { Ctx } from '../core/types';
import { onTick, windTime } from './kit/anim';
import { Builder, glow } from './kit/build';
import { CEIL, CELL, HALLS, Maze, OX, OZ } from './b/maze';
import { B, Endless, Geo, buildGeos, rooms, type Fitting } from './b/endless';
import { blob, CHROME, PI, rng, screen, TAU } from './b/common';
import { defineThings } from './b/things';
import { label } from './b/art';

const TALL = 10;
/** What the far end of every corridor fades into. */
const MURK: [number, number, number] = [0.05, 0.041, 0.016];

function texture(ctx: Ctx, px: number, metres: number, draw: (c: CanvasRenderingContext2D, n: number) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = px;
  draw(el.getContext('2d')!, px);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres);
  t.anisotropy = Math.min(8, ctx.gfx.renderer.capabilities.getMaxAnisotropy());
  return t;
}
/** Standard material whose own light is the baked fluorescent glow; real lights still add on top. */
function baked(map: THREE.Texture | null, rough: number, gain: number, bump = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, roughness: rough, vertexColors: true, color: 0xb0b0b0, envMapIntensity: 0.22, bumpMap: bump ? map : null, bumpScale: bump });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBt = windTime;
    sh.vertexShader = 'attribute vec3 bake; varying vec3 vBake;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBake = bake;');
    sh.fragmentShader = 'uniform float uBt; varying vec3 vBake;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
      { float q = uBt * 9. + vBake.z * 40.; float f = step(-.25, sin(q) * sin(q * .37 + 1.3) + sin(q * .113) * .7) * (.85 + .15 * sin(q * 7.));
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .955, .78) * (vBake.x + vBake.y * f) * ${gain.toFixed(2)}; }`)
      .replace('#include <opaque_fragment>', `{ float far = smoothstep(30., 66., length(vViewPosition)); outgoingLight = mix(outgoingLight, vec3(${MURK.map((v) => v.toFixed(4)).join(',')}), far); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'backrooms' + gain;
  return m;
}

/** You noclipped. Endless yellow rooms around (3000, 3000), floor at y = 0. */
export function buildBackrooms(ctx: Ctx): void {
  const maze = new Maze(), group = ctx.world.regionGroup('backrooms'), ph = ctx.physics;
  const E = ANCHORS.backroomsEntry, X = ANCHORS.backroomsExit, K = ARENAS.backroomsCore;
  if (!maze.connected(E.x, E.z - 2, K.x + 1, K.z + 1) || !maze.connected(K.x + 1, K.z + 1, X.x, X.z + 2)) console.error('[backrooms] maze not connected');
  const r = rng(4711);
  const speck = (c: CanvasRenderingContext2D, n: number, k: number, cols: string[], s: number) => { for (let i = 0; i < k; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(r() * n, r() * n, s * (0.5 + r()), s * (0.5 + r())); } };
  const paper = texture(ctx, 512, 1, (c, n) => {
    c.fillStyle = '#d6bd66'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++) { const x = (i + 0.5) * (n / 8); c.fillStyle = i % 2 ? 'rgba(150,118,40,.16)' : 'rgba(255,240,170,.13)'; c.fillRect(x - n / 16, 0, n / 8, n); }
    c.strokeStyle = 'rgba(128,98,34,.42)'; c.lineWidth = 2.2;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = (i + 0.5) * 64, y = (j + (i % 2) * 0.5) * 64; for (const s of [0, 7, 14]) { c.beginPath(); c.moveTo(x - 15 + s * 0.6, y + 20 - s); c.lineTo(x, y + 4 - s); c.lineTo(x + 15 - s * 0.6, y + 20 - s); c.stroke(); } }
    speck(c, n, 5200, ['rgba(90,64,16,.07)', 'rgba(255,246,200,.07)'], 3);
    c.fillStyle = 'rgba(110,82,26,.18)'; for (const x of [0, n / 2]) c.fillRect(x, 0, 1.5, n);
  });
  const rug = texture(ctx, 512, 1.4, (c, n) => { c.fillStyle = '#a58d4e'; c.fillRect(0, 0, n, n); speck(c, n, 26000, ['rgba(70,52,20,.3)', 'rgba(216,192,120,.26)', 'rgba(120,98,48,.3)', 'rgba(48,40,20,.16)'], 3.2); });
  const tiles = texture(ctx, 512, 1.2, (c, n) => {
    c.fillStyle = '#cfc59c'; c.fillRect(0, 0, n, n); speck(c, n, 5200, ['rgba(70,60,34,.34)', 'rgba(255,252,226,.2)', 'rgba(110,98,60,.24)'], 3);
    for (const k of [0, n / 2]) for (const v of [true, false]) { c.fillStyle = '#e6dfc0'; if (v) c.fillRect(k - 5, 0, 10, n); else c.fillRect(0, k - 5, n, 10); c.fillStyle = 'rgba(60,50,20,.5)'; for (const o of [-6, 5]) if (v) c.fillRect(k + o, 0, 1.5, n); else c.fillRect(0, k + o, n, 1.5); }
  });
  const mats = [baked(paper, 0.72, 1, 1.2), baked(rug, 0.96, 1.15, 2.5), baked(tiles, 0.9, 1.05, 1.5), baked(null, 0.4, 1)];
  const all = (rooms.now = new Endless(ctx, group, maze, mats));
  all.buildFixed();
  // beyond the lights there is only murk
  const murk = new THREE.Mesh(new THREE.SphereGeometry(78, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(...MURK), side: THREE.BackSide, fog: false }));
  murk.name = 'backrooms:murk'; murk.frustumCulled = false; murk.renderOrder = -5;
  group.add(murk);
  // ceilings keep the camera in
  const cx0 = OX + 16 * CELL, cx1 = OX + 24 * CELL, cz0 = OZ + 6 * CELL, cz1 = OZ + 14 * CELL;
  const lid = (x0: number, z0: number, x1: number, z1: number, y: number) => ph.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y, y + 0.5);
  lid(cx0, cz0, cx1, cz1, TALL);
  // the core sits inside larger blocks: roof the rest of those
  for (const [x0, z0, x1, z1] of coreRim()) lid(x0, z0, x1, z1, CEIL);
  for (const [x, z, hx, hz] of [[cx0, (cz0 + cz1) / 2, 0.2, 20], [cx1, (cz0 + cz1) / 2, 0.2, 20], [(cx0 + cx1) / 2, cz0, 20, 0.2], [(cx0 + cx1) / 2, cz1, 20, 0.2]]) ph.addBox(x, z, hx, hz, 0, CEIL, TALL + 0.5);

  /* ───────── the Wireframe's core ───────── */
  const voidMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uT: windTime },
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; varying vec3 vW; varying vec3 vN;
      float ln(float v){ float d=abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-min(d,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec3 a=abs(vN); vec2 p=a.y>.5?vW.xz:a.x>.5?vW.zy:vW.xy; vec2 o=vec2(a.y>.5?3000.:0.); vec2 q=p;
        float fine=max(ln(q.x*2.),ln(q.y*2.)), big=max(ln(q.x*.5),ln(q.y*.5)); float di=ln((q.x+q.y)*.5);
        float R=length(vW.xz-vec2(3000.,2950.)); float pulse=smoothstep(.9,1.,sin(R*.45-uT*2.2)); float cell=h(floor(q*.5)+floor(uT*.7));
        vec3 c=vec3(.006,.009,.016)+vec3(.05,.75,1.)*(fine*.035+big*.5+di*.16); c+=vec3(.05,.6,1.)*pulse*(big*1.6+.02);
        if(a.y>.5&&vW.y<1.){ c+=vec3(1.,.15,.75)*(smoothstep(.12,.0,abs(R-17.8))*1.6+smoothstep(.07,.0,abs(R-9.))*.9); }
        c+=step(.965,cell)*vec3(1.,.1,.7)*.22; if(a.y<.5) c+=vec3(1.,.82,.35)*smoothstep(4.6,3.,vW.y)*.16*(1.-big);
        gl_FragColor=vec4(c*1.25,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const shell = new Geo(), none: [number, number, number] = [0, 0, 0];
  const plane = (p: number[][], n: number[]) => { const q = p.map((v) => shell.vert(v[0], v[1], v[2], n[0], n[1], n[2], 0, 0, 1, none)); shell.quad(q[0], q[1], q[2], q[3]); };
  plane([[cx0, 0.01, cz0], [cx0, 0.01, cz1], [cx1, 0.01, cz1], [cx1, 0.01, cz0]], [0, 1, 0]); plane([[cx0, TALL, cz0], [cx1, TALL, cz0], [cx1, TALL, cz1], [cx0, TALL, cz1]], [0, -1, 0]);
  const e = 0.12;
  plane([[cx0 + e, CEIL, cz1], [cx0 + e, CEIL, cz0], [cx0 + e, TALL, cz0], [cx0 + e, TALL, cz1]], [1, 0, 0]); plane([[cx1 - e, CEIL, cz0], [cx1 - e, CEIL, cz1], [cx1 - e, TALL, cz1], [cx1 - e, TALL, cz0]], [-1, 0, 0]);
  plane([[cx0, CEIL, cz0 + e], [cx1, CEIL, cz0 + e], [cx1, TALL, cz0 + e], [cx0, TALL, cz0 + e]], [0, 0, 1]); plane([[cx1, CEIL, cz1 - e], [cx0, CEIL, cz1 - e], [cx0, TALL, cz1 - e], [cx1, TALL, cz1 - e]], [0, 0, -1]);
  const core = new THREE.Mesh(buildGeos([shell]), voidMat);
  core.name = 'backrooms:core';
  group.add(core);
  const wires: THREE.LineSegments[] = [];
  const wire = (g: THREE.BufferGeometry, x: number, y: number, z: number, color: number, k = 1.6) => { const m = new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })); m.position.set(x, y, z); group.add(m); wires.push(m); g.dispose(); return m; };
  const heart = wire(new THREE.IcosahedronGeometry(2.1, 1), K.x, 7, K.z, 0x38d8ff, 2.4), inner = wire(new THREE.OctahedronGeometry(1.1), K.x, 7, K.z, 0xff3fb0, 2.4);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; wire([new THREE.BoxGeometry(1, 1, 1), new THREE.TorusGeometry(0.7, 0.25, 6, 10), new THREE.ConeGeometry(0.7, 1.3, 5), new THREE.SphereGeometry(0.7, 8, 6)][i % 4], K.x + Math.sin(a) * 13, 5.6 + (i % 3) * 0.9, K.z + Math.cos(a) * 13, i % 2 ? 0x38d8ff : 0xffd34a, 1.3); }
  onTick(ctx, 'backrooms', (dt, t) => { wires.forEach((w, i) => { w.rotation.y += dt * (i % 2 ? 0.5 : -0.35); w.rotation.x += dt * 0.2; }); heart.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2)); inner.scale.setScalar(1 + 0.12 * Math.sin(t * 4.4)); }, { x: K.x, z: K.z, r: 60 });
  onTick(ctx, 'backrooms', () => { const p = ctx.camera.position; murk.position.set(p.x, 1.5, p.z); core.visible = Math.hypot(p.x - K.x, p.z - K.z) < 90; for (const w of wires) w.visible = core.visible; });

  /* ───────── furniture of a place nobody furnished ───────── */
  const b = new Builder(ctx, 'backrooms');
  defineThings(b);
  const at = (x: number, z: number, yaw: number, fn: () => void) => b.at(x, z, yaw, fn, 0);
  b.define('rack', () => {
    b.box('plain', 0, 0, 0, 0.8, 2.3, 0.9, { tint: 0x17191c, bevel: 0.02 });
    for (let i = 0; i < 9; i++) { b.box('metal', 0, 0.12 + i * 0.235, 0.455, 0.7, 0.2, 0.02, { tint: 0x2f3337, bevel: 0.005 }); for (let k = 0; k < 7; k++) b.box(glow(ctx, k % 3 ? 0x39e0ff : 0xff3fb0, 3.5, 3.5, 0x101010), -0.3 + k * 0.045, 0.2 + i * 0.235, 0.468, 0.018, 0.018, 0.006, { bevel: 0 }); }
  }, { w: 0.8, h: 2.3, d: 0.9 });
  for (let i = 0; i < 24; i++) { const side = Math.floor(i / 6), q = (i % 6) - 2.5, o = Math.sign(q) * 8 + q * 3.1; if (Math.abs(o) < 5.2) continue; const [x, z, y] = side === 0 ? [o, -19, 0] : side === 1 ? [o, 19, PI] : side === 2 ? [-19, o, PI / 2] : [19, o, -PI / 2]; at(K.x + x, K.z + z, y, () => b.prop('rack', 0, 0, 0)); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) at(K.x + sx * 17.3, K.z + sz * 17.3, Math.atan2(-sx, -sz), () => { b.box('plain', 0, 0, 0, 1.6, 0.9, 0.7, { tint: 0x1b1d21, solid: true }); screen(b, 0, 1.42, 0.05, 1.3, 0.95, sx + sz * 2 + 20, { rx: -0.1 }); b.box('plain', 0, 0.9, -0.05, 1.45, 1.05, 0.12, { tint: 0x111214, rx: -0.1 }); for (let i = 0; i < 4; i++) b.tube('plain', [[-0.5 + i * 0.3, 0.5, -0.3], [-0.7 + i * 0.4, 0.05, -0.9], [-1 + i * 0.6, 0.04, -1.6]], 0.03, { tint: 0x0d0e10, smooth: 8 }); });
  b.light(K.x, 6.2, K.z, { color: 0x4fd6ff, intensity: 70, dist: 26, always: true });

  b.define('vending', () => {
    b.box('plain', 0, 0, 0, 0.95, 1.95, 0.8, { tint: 0xd8cfae, bevel: 0.03 }); b.box('plain', -0.12, 0.62, 0.395, 0.62, 1.16, 0.03, { tint: 0x14181a });
    for (let y = 0; y < 5; y++) { b.box('metal', -0.12, 0.66 + y * 0.22, 0.38, 0.6, 0.012, 0.08, { tint: 0xa0a4a6, bevel: 0 }); for (let x = 0; x < 6; x++) { b.cyl('ceramic', -0.365 + x * 0.098, 0.672 + y * 0.22, 0.415, 0.033, 0.13, { tint: 0xf3ecd8, seg: 8 }); b.cyl('ceramic', -0.365 + x * 0.098, 0.8 + y * 0.22, 0.415, 0.018, 0.025, { tint: 0xc8782a, seg: 8 }); } }
    b.box(glow(ctx, 0xfff2c4, 2.2, 2.2), -0.12, 1.73, 0.4, 0.62, 0.03, 0.03, { bevel: 0 }); b.box('plain', 0.33, 1.15, 0.41, 0.16, 0.34, 0.02, { tint: 0x2a2d2f }); b.box('plain', -0.12, 0.2, 0.41, 0.6, 0.24, 0.02, { tint: 0x1b1d1e });
    b.box(glow(ctx, 0x7fe06a, 2, 2), 0.33, 1.4, 0.425, 0.1, 0.035, 0.01, { bevel: 0 });
  }, { w: 0.95, h: 1.95, d: 0.8 });
  const vending = (x: number, z: number, yaw: number) => at(x, z, yaw, () => { b.prop('vending', 0, 0, 0); b.sign({ x: 0, y: 1.72, z: 0.4, w: 0.88, h: 0.16, res: 360, text: 'ALMOND WATER', bg: '#7a4a1c', fg: '#fff3d0', board: false, lit: true }); });
  const door = (x: number, z: number, yaw: number, tint: number, o: { lie?: boolean; sign?: string } = {}, loose = false) => (loose ? (f: () => void) => f() : (f: () => void) => at(x, z, yaw, f))(() => {
    for (const s of [-1, 1]) b.box('paint', s * 0.53, 0, 0, 0.1, 2.15, 0.16, { tint: 0xe8ddb4 }); b.box('paint', 0, 2.1, 0, 1.16, 0.1, 0.16, { tint: 0xe8ddb4 }); b.box('paint', 0, 0.01, 0, 0.95, 2.08, 0.05, { tint, grain: 'y' });
    for (const y of [0.25, 1.2]) for (const s of [-1, 1]) for (const f of [-1, 1]) b.box('paint', s * 0.21, y, f * 0.03, 0.3, 0.72, 0.015, { tint }); for (const s of [-1, 1]) b.ball(CHROME, 0.38, 1, s * 0.07, 0.035, { tint: 0xd8b25a });
    if (!loose) b.solidBox(0, 0, 0, 1.16, 2.2, 0.16);
    if (o.sign) b.sign({ x: 0, y: 1.5, z: 0.035, w: 0.5, h: 0.2, res: 400, text: o.sign, bg: '#efe6c4', fg: '#4a3a18', board: false });
  });
  // the way out
  at(X.x, X.z - 3.4, 0, () => {
    b.box('plain', 0, 0, -0.2, 2.1, 2.75, 0.3, { tint: 0xd8cfae, solid: true }); b.box('paint', 0, 0.02, 0, 1.3, 2.15, 0.08, { tint: 0x2f6a46, grain: 'y' }); for (const s of [-1, 1]) b.box('metal', s * 0.72, 0, 0, 0.12, 2.25, 0.16, { tint: 0xb8b8b0 }); b.box('metal', 0, 2.17, 0, 1.56, 0.12, 0.16, { tint: 0xb8b8b0 });
    b.box(CHROME, 0, 0.95, 0.09, 1.1, 0.07, 0.07, { tint: 0xd0d4d6 }); b.box(glow(ctx, 0xfffbe0, 3, 3), 0, 0.005, 0.1, 1.25, 0.02, 0.05, { bevel: 0 });
    b.sign({ x: 0, y: 2.34, z: 0.06, w: 0.95, h: 0.34, res: 300, text: 'EXIT', bg: '#0d4a24', fg: '#9dffb4', board: 'plain', lit: true });
    b.light(0, 2.2, 1.2, { color: 0x6dffa0, intensity: 14, dist: 9, always: true }); decalMat(b, 0, 1.4, 1.2, 0.8);
  });
  // party room
  const P = HALLS.find((h) => h.id === 'party')!, px = OX + ((P.i0 + P.i1 + 1) / 2) * CELL, pz = OZ + ((P.j0 + P.j1 + 1) / 2) * CELL;
  at(px, pz, 0, () => {
    b.prop('table', 0, 0, 0, { scale: [1.5, 1, 1.1] }); b.sheet('cloth', 20, 1, (u, v) => [(u - 0.5) * 2.5, 0.785 - v * 0.3, -0.49 - v * 0.01 * Math.sin(u * 60)], { tint: 0xe8d8d8, back: true }); b.sheet('cloth', 20, 1, (u, v) => [(u - 0.5) * 2.5, 0.485 + v * 0.3, 0.49 + 0.01 * Math.sin(u * 60)], { tint: 0xe8d8d8, back: true });
    b.cyl('ceramic', 0, 0.78, 0, 0.26, 0.2, { tint: 0xf6ead2 }); b.cyl('ceramic', 0, 0.98, 0, 0.17, 0.14, { tint: 0xf0b8c0 }); b.ball(glow(ctx, 0xffa63d, 9, 9, 0xffe0a0), 0, 1.24, 0, 0.02, { sy: 2 }); b.cyl('ceramic', 0, 1.12, 0, 0.012, 0.1, { tint: 0xffffff });
    for (let i = 0; i < 8; i++) b.local((i % 4) * 0.62 - 0.93, 0, i < 4 ? -1 : 1, i < 4 ? 0 : PI, () => { b.prop('chair', 0, 0, 0); b.cyl('fabric', 0, 0.5, 0, 0.001, 0.001); }); for (let i = 0; i < 8; i++) { b.prop('plate', (i % 4) * 0.62 - 0.93, 0.785, i < 4 ? -0.34 : 0.34); b.cyl('plain', (i % 4) * 0.62 - 0.8, 0.785, i < 4 ? -0.3 : 0.3, 0.07, 0.2, { r2: 0, tint: [0xd8443a, 0x3f7fc0, 0xe8b830][i % 3], seg: 10 }); }
    b.bunting([-9.6, 2.75, -9.6], [9.6, 2.75, 9.6], 0.6); b.bunting([9.6, 2.75, -9.6], [-9.6, 2.75, 9.6], 0.6);
    b.sign({ x: 0, y: 1.55, z: -9.84, w: 5, h: 0.8, text: 'HAPPY BIRTHDAY _______', sub: 'we have been expecting you since 1998', bg: '#efe2b8', fg: '#b03a2e', board: false });
    b.light(0, 2.2, 0, { color: 0xffb060, intensity: 20, dist: 11, flicker: 0.6, always: true });
    // one balloon that never quite sinks
    const bal = b.moving(3.2, 0, -2.4, 0, () => { b.ball({ id: 'plain', roughness: 0.18, metalness: 0 }, 0, 1.75, 0, 0.19, { sy: 1.18, tint: 0xd02a22, seg: 20 }); b.cyl('plain', 0, 1.5, 0, 0.03, 0.03, { r2: 0.01, tint: 0xd02a22 }); b.tube('plain', [[0, 1.5, 0], [0.04, 1, 0.02], [-0.03, 0.5, 0], [0.02, 0.05, 0.03]], 0.004, { tint: 0xf0f0f0, smooth: 12, seg: 4 }); });
    b.tick((_d, t) => { bal.position.set(Math.sin(t * 0.21) * 1.2, 0.12 + Math.sin(t * 0.7) * 0.09, Math.cos(t * 0.17) * 1.1); bal.rotation.z = Math.sin(t * 0.9) * 0.05; }, 40);
  });
  // flooded room
  const F = HALLS.find((h) => h.id === 'flood')!, fx = OX + ((F.i0 + F.i1 + 1) / 2) * CELL, fz = OZ + ((F.j0 + F.j1 + 1) / 2) * CELL, fw = (F.i1 - F.i0 + 1) * CELL, fd = (F.j1 - F.j0 + 1) * CELL;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(fw + 1, fd + 1, 48, 40).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3a1c, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.72, envMapIntensity: 1.6 }));
  water.material.onBeforeCompile = (sh) => { sh.uniforms.uWt = windTime; sh.fragmentShader = 'uniform float uWt;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec3 p = -vViewPosition; vec2 q = vec2(p.x + p.z, p.y * 3. - p.z); normal = normalize(normal + .035 * vec3(sin(q.x*5.+uWt*1.4)+sin(q.y*7.-uWt), 0., cos(q.y*6.+uWt*1.1)+cos(q.x*8.-uWt*1.7))); }'); };
  water.position.set(fx, 0.14, fz); water.receiveShadow = true; water.name = 'backrooms:water';
  group.add(water);
  at(fx, fz, 0, () => {
    b.prop('chair', -3, 0.02, 2, { rz: 1.5, yaw: 0.6 }); b.prop('chair', 4.4, 0.05, -3.1, { rx: -1.4 }); b.prop('bucket', 1.5, 0.05, 0.5); b.prop('rowboat', -7, 0.05, -4, { yaw: 1.2 }); b.prop('cone', 8, 0, 6); b.prop('cone', 9, 0, 5);
    b.ball({ id: 'plain', roughness: 0.3 }, 6.2, 0.2, 3, 0.16, { tint: 0xf0c020 }); b.ball({ id: 'plain', roughness: 0.3 }, 6.3, 0.38, 3.02, 0.09, { tint: 0xf0c020 }); b.cyl('plain', 6.42, 0.35, 3.03, 0.03, 0.06, { rz: -1.5, r2: 0.01, tint: 0xe8702a });
    b.tube('rust', [[-12, 2.8, -6], [0, 2.8, -6], [0, 2.8, 8], [12, 2.8, 8]], 0.07, { tint: 0x9a7a5a }); for (let i = 0; i < 5; i++) b.cyl('plain', -2 + i * 0.02, 0.2 + i * 0.5, -6, 0.006, 0.42, { tint: 0xa8b0a0, seg: 4 });
    b.sign({ x: -fw / 2 + 0.16, y: 1.4, z: 2, yaw: PI / 2, w: 0.9, h: 0.5, text: 'NO LIFEGUARD\nNO LIFE', bg: '#efe6c4', fg: '#7a2c1c' });
  });
  // the chair room: a great many chairs, facing one chair
  const C = HALLS.find((h) => h.id === 'chairs')!, qx = OX + ((C.i0 + C.i1 + 1) / 2) * CELL, qz = OZ + ((C.j0 + C.j1 + 1) / 2) * CELL;
  at(qx, qz, 0, () => { b.prop('chair', 0, 0, -6, { tint: 0xd05a3a }); for (let i = 0; i < 7; i++) for (let k = 0; k < 6; k++) b.prop('chair', -6 + i * 2, 0, -1 + k * 1.5, { yaw: PI + b.rnd(-0.1, 0.1), solid: 'soft' }); });
  // the office
  const O = HALLS.find((h) => h.id === 'office')!, ox = OX + ((O.i0 + O.i1 + 1) / 2) * CELL, oz = OZ + ((O.j0 + O.j1 + 1) / 2) * CELL;
  b.define('cubicle', () => {
    b.box('fabric', 0, 0, -1.1, 2.3, 1.45, 0.07, { tint: 0x9a9468 }); b.box('fabric', -1.12, 0, -0.1, 0.07, 1.45, 2, { tint: 0x9a9468 }); b.box('metal', 0, 1.45, -1.1, 2.34, 0.04, 0.09, { tint: 0xb8b4a4 }); b.box('plain', 0, 0.72, -0.7, 2.1, 0.04, 0.72, { tint: 0xcabf98 }); for (const x of [-1, 1]) b.box('metal', x * 0.98, 0, -0.7, 0.05, 0.72, 0.66, { tint: 0x8a877c });
    b.box('plain', 0.1, 0.76, -0.85, 0.44, 0.05, 0.36, { tint: 0xc8c0a0 }); b.box('plain', 0.1, 0.82, -0.86, 0.44, 0.38, 0.38, { tint: 0xc8c0a0, bevel: 0.04 }); b.box('plain', 0.1, 0.76, -0.5, 0.44, 0.025, 0.15, { tint: 0xbdb594 });
    b.box('plain', -0.7, 0.76, -0.75, 0.24, 0.12, 0.3, { tint: 0xf2eede }); b.prop('mug', 0.6, 0.76, -0.6);
  }, null);
  at(ox, oz, 0, () => { for (let i = 0; i < 12; i++) { const x = (i % 4) * 5 - 7.5, z = Math.floor(i / 4) * 5 - 5; b.local(x, 0, z, 0, () => { b.prop('cubicle', 0, 0, 0); b.solidBox(0, 0, -0.75, 2.3, 1.45, 0.75); b.solidBox(-1.12, 0, -0.1, 0.1, 1.45, 2); screen(b, 0.1, 1.02, -0.665, 0.34, 0.26, i === 5 ? 21 : 40 + i); if (i % 3) b.prop('chair', 0.1, 0, 0.1, { yaw: PI + b.rnd(-0.7, 0.7), solid: 'soft' }); }); } b.sign({ x: 0, y: 1.9, z: -oz + OZ + O.j0 * CELL + 0.16, w: 4.5, h: 0.55, text: 'DAYS SINCE LAST EXIT: 9,731', bg: '#efe6c4', fg: '#5a4418', board: false }); });

  vending(E.x + 9.4, E.z - 4, -PI / 2);
  // oddities of ordinary rooms: made once out of sight, copied into the endless part as it builds itself
  const fits: (Omit<Fitting, 'make'> & { g: THREE.Group })[] = [];
  const fit = (w: number, d: number, h: number, wall: boolean, rate: number, fn: () => void, solid = true) => { const g = b.moving(E.x, -60, E.z, 0, fn); fits.push({ w, d, h, wall, rate, solid, g }); };
  const paper2 = (t: string, x: number, y: number, z: number, w = 0.62, h = 0.46) => b.sign({ x, y, z, w, h, res: 320, rz: b.rnd(-0.06, 0.06), text: t, bg: '#f2ecd6', fg: '#3c3216', font: '"Comic Sans MS", "Segoe Print", cursive', board: false });
  fit(0.95, 0.8, 1.95, true, 0.8, () => { b.prop('vending', 0, 0, 0); b.sign({ x: 0, y: 1.72, z: 0.4, w: 0.88, h: 0.16, res: 360, text: 'ALMOND WATER', bg: '#7a4a1c', fg: '#fff3d0', board: false, lit: true }); });
  fit(0.5, 0.5, 0.9, false, 2, () => b.prop('chair', 0, 0, 0));
  fit(0.5, 0.9, 0.5, false, 1, () => b.prop('chair', 0, 0.02, 0, { rx: -1.5 }));
  fit(0.55, 0.55, 1.9, false, 0.7, () => { b.prop('chair', 0, 0, 0); b.prop('chair', 0.03, 0.47, 0.02, { yaw: 0.5 }); b.prop('chair', -0.02, 0.94, 0, { yaw: 1.3 }); });
  for (const t of ['DO NOT\nRUN', 'ROOM 2\n← → ↑ ↓', 'THE HUM\nIS NORMAL', 'KIOFF WAS HERE\n(by accident)', 'WET CARPET\nAPPROX. ALWAYS', 'A.B.H. ate\nthe doughnut', 'You are here.\nSorry.', 'IT HEARS\nWASD', 'THIS WALL WAS\nNOT HERE\nBEFORE', 'DON\'T LOOK\nBACK. IT MOVES\nIF YOU DO', 'IF YOU READ\nTHIS TWICE\nIT MOVED YOU', 'DAY 2,211\nSTILL NO\nSANDWICH']) fit(0.6, 0.02, 2, true, 0.45, () => paper2(t, 0, 1.35, 0.02), false);
  [0x8a5a34, 0x6f6a48, 0x4f6a78].forEach((tint, i) => fit(1.16, 0.06, 2.2, true, 0.6, () => {
    b.box('paint', 0, 0, 0.02, 0.95, 2.08, 0.05, { tint, grain: 'y' }); for (const q of [-1, 1]) b.box('paint', q * 0.53, 0, 0.03, 0.1, 2.15, 0.1, { tint: 0xe8ddb4 }); b.box('paint', 0, 2.1, 0.03, 1.16, 0.1, 0.1, { tint: 0xe8ddb4 }); b.ball(CHROME, i === 1 ? 0 : 0.38, i === 1 ? 1.8 : 1, 0.08, 0.035, { tint: 0xd8b25a });
    b.sign({ x: 0, y: 1.5, z: 0.055, w: 0.5, h: 0.16, res: 400, text: ['STAFF ONLY', 'NOT A DOOR', 'PULL (LOL)'][i], bg: '#efe6c4', fg: '#4a3a18', board: false });
  }, false));
  for (const [tint, t] of [[0x8a5a34, 'ALLEN'], [0xb03a2e, 'MAYBE'], [0x4f6a78, 'NO'], [0xe8ddb4, 'DOOR']] as [number, string][]) fit(1.16, 0.16, 2.2, false, 0.4, () => door(0, 0, 0, tint, { sign: t }, true));
  for (const n of [1, 2, 3]) fit(0.48 * n, 0.62, 1.32, true, 0.6, () => { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.48; b.box('metal', x, 0, 0, 0.46, 1.32, 0.6, { tint: 0x8c8a6c, bevel: 0.01 }); for (let y = 0; y < 4; y++) { b.box('metal', x, 0.04 + y * 0.32, 0.31, 0.42, 0.3, 0.015, { tint: 0x9c9a7a }); b.box(CHROME, x, 0.22 + y * 0.32, 0.33, 0.12, 0.02, 0.02, { tint: 0xc8c8c0 }); } } });
  for (const i of [1, 4, 7]) fit(1, 1, 0.1, false, 0.7, () => blob(b, { id: 'plain', roughness: 0.12 }, 0, 0.004, 0, 0.8 + (i % 3) * 0.4, 0.006, 0x4a3f20, i), false);
  fit(0.8, 1.1, 1, false, 0.3, () => b.prop('trolley', 0, 0, 0));
  fit(0.6, 0.9, 2.9, false, 0.35, () => { b.prop('ladder', 0, 0, 0, { rx: -0.12 }); b.box('plain', 0, 2.985, -0.3, 1.1, 0.01, 1.1, { tint: 0x080806 }); });
  fit(2.3, 1.2, 1.45, false, 0.35, () => b.prop('cubicle', 0, 0, 0.5));
  // four walls' worth of nothing: a window on to more wallpaper
  fit(1.3, 0.05, 2, true, 0.4, () => { b.box(glow(ctx, 0xfff3c8, 1.1, 1.1, 0xf8e8b0), 0, 1, 0.01, 1.2, 0.9, 0.02, { bevel: 0 }); for (const x of [-0.6, 0, 0.6]) b.box('paint', x, 0.96, 0.03, 0.06, 0.98, 0.05, { tint: 0xe8ddb4 }); for (const y of [0.95, 1.9]) b.box('paint', 0, y, 0.03, 1.3, 0.06, 0.07, { tint: 0xe8ddb4 }); }, false);
  b.finish();
  for (const f of fits) f.g.parent!.visible = false;
  all.fittings = fits.map(({ g, ...f }) => ({ ...f, make: () => { const c = g.clone(); return c; } }));
  void label;
}
/** The parts of the core's blocks that are ordinary corridor. */
function coreRim(): [number, number, number, number][] {
  const c = HALLS[0], x0 = OX + c.i0 * CELL, x1 = OX + (c.i1 + 1) * CELL, z0 = OZ + c.j0 * CELL, z1 = OZ + (c.j1 + 1) * CELL, S = B * CELL;
  return [[x0, OZ + Math.floor((z0 - OZ) / S) * S, x1, z0], [x0, z1, x1, OZ + Math.ceil((z1 - OZ) / S) * S]];
}
/** Worn mat in front of a door. */
function decalMat(b: Builder, x: number, z: number, w: number, d: number) { b.box('carpet', x, 0, z, w, 0.02, d, { tint: 0x6a6a58 }); }
