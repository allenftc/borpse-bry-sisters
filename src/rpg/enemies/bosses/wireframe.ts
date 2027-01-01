import * as THREE from 'three';
import { WireframeView } from '../../chars/creatures/wireframe';
import { aimed, pool } from '../kinds';
import { melee, pick, rand, wait, type Foe, type KindDef, type Script } from '../foe';
import * as P from '../props';
import { beam, bossDown, dazed, near, onLine, plan, shockwave, tempo } from './common';

/* Kioff's untextured mistake: polygon lasers and a floor that de-rezzes. Each phase it sheds polygons and speeds up. */

const TILE = 4;
const pace = (f: Foe) => [1, 1, 0.82, 0.66][f.mem.phase] ?? 1;

/** Tiles blink, drop out of existence for a few seconds, then reload. */
function* derez(f: Foe, cells: [number, number][], warn: number, gone: number): Script {
  const A = f.arena!, y = f.ctx.physics.floorAt(f.pos.x, f.pos.z, f.pos.y + 1).y + 0.06;
  const geo = new THREE.PlaneGeometry(TILE * 0.94, TILE * 0.94).rotateX(-Math.PI / 2), edge = new THREE.EdgesGeometry(geo);
  const fill = new THREE.MeshBasicMaterial({ color: 0xff2fd0, transparent: true, opacity: 0.2, depthWrite: false }), line = new THREE.LineBasicMaterial({ color: 0xff2fd0, transparent: true });
  const g = new THREE.Group();
  for (const [i, j] of cells) { const m = new THREE.Mesh(geo, fill), l = new THREE.LineSegments(edge, line); m.position.set(A.x + i * TILE, y, A.z + j * TILE); l.position.copy(m.position); g.add(m, l); }
  f.ctx.scene.add(g);
  try {
    yield* wait(f, warn, (u) => { fill.opacity = 0.08 + u * 0.3 * (0.6 + 0.4 * Math.sin(u * 40)); });
    fill.color.set(0x000000); fill.opacity = 0.96; line.color.set(0x3fe8ff); f.sfx('zap');
    let tick = 0;
    for (let t = 0; t < gone; t += f.dt) {
      line.opacity = t > gone - 0.6 ? (gone - t) / 0.6 : 1; fill.opacity = 0.96 * Math.min(1, (gone - t) * 2);
      const p = f.ctx.player;
      if ((tick -= f.dt) <= 0 && p.alive && p.pos.y - y < 0.6 && cells.some(([i, j]) => Math.abs(p.pos.x - A.x - i * TILE) < TILE * 0.47 && Math.abs(p.pos.z - A.z - j * TILE) < TILE * 0.47)) { tick = 0.6; f.strike(p, f.hit(0.45, 'shock', { stagger: 20, kb: 0, status: 0.3, kind: 'hazard' })); p.vel.y = 9; }
      yield;
    }
  } finally { g.removeFromParent(); geo.dispose(); edge.dispose(); fill.dispose(); line.dispose(); }
}
function cellsFor(f: Foe, pattern: number): [number, number][] {
  const A = f.arena!, n = Math.floor((A.r - 1) / TILE), out: [number, number][] = [], t = near(f, 0, 0.3), ti = Math.round((t.x - A.x) / TILE), tj = Math.round((t.z - A.z) / TILE);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    if (Math.hypot(i, j) * TILE > A.r) continue;
    if (pattern === 0 ? (i + j) & 1 : pattern === 1 ? Math.abs(i - ti) < 1 || Math.abs(j - tj) < 1 : Math.max(Math.abs(i), Math.abs(j)) > 1) out.push([i, j]);
  }
  return out;
}
/** Lasers from the core, swinging slowly: jump them or walk with the gap. */
function* lasers(f: Foe, n: number): Script {
  const k = pace(f), len = 20, bs = Array.from({ length: n }, () => beam(f.ctx, 0xff2fd0, 0.18)), from = new THREE.Vector3();
  f.halt(); f.view.play('castRaise', { loop: true }); f.shout('POLY-LASER', '#ff2fd0'); f.sfx('zap');
  let a = f.yawTo(f.lead(0.3)) + (n > 1 ? Math.PI / n : 0.9);
  const dir = n > 1 ? (Math.random() < 0.5 ? 1 : -1) : -1;
  try {
    const low = () => from.copy(f.pos).setY(f.ctx.physics.floorAt(f.pos.x, f.pos.z, f.pos.y + 1).y + 0.6);
    for (let i = 0; i < n; i++) { const y = a + (i / n) * 6.283; f.tele({ kind: 'line', pos: f.pos, radius: 0.5, length: len, yaw: y }, 1.1 * k, 0xff2fd0); bs[i].set(low(), y, len, 0.04); }
    yield* wait(f, 1.1 * k);
    const cool = new Array<number>(n).fill(0), s = n > 1 ? 4 : 1.8;
    for (let t = 0; t < s; t += f.dt) {
      a += dir * f.dt * (n > 1 ? 0.65 : 1.15) / k;
      low();
      for (let i = 0; i < n; i++) {
        const y = a + (i / n) * 6.283, p = f.ctx.player; bs[i].set(from, y, len);
        if (p.alive && cool[i] < t && onLine(f, p, f.pos, y, len, 0.15)) { cool[i] = t + 0.8; f.strike(p, f.hit(0.75, 'shock', { stagger: 22, kb: 5, status: 0.3, kind: 'ranged' })); }
      }
      yield;
    }
  } finally { for (const b of bs) b.remove(); f.view.stop(); }
}
const brain = plan({
  near: 7, speed: 4, gap: [0.8, 1.5],
  *intro(f) {
    f.cds = { derez: 8, laser: 4, nova: 10 };
    f.view.play('taunt'); f.say('RENDER… ERROR. TEXTURE NOT FOUND. YOU. WILL. BE. DELETED.', 4); f.sfx('zap');
    yield* wait(f, 2.2, () => f.face(3));
    f.ctx.ui.subtitle('Kioff', "Okay, so, that's my test model. I never got round to shading it. It's upset.", 4);
  },
  *phase(f, p) {
    const v = f.view as WireframeView;
    f.say(p === 2 ? 'REDUCING… POLYGON COUNT. INCREASING… FRAME RATE.' : 'LOW. POLY. MODE.', 3);
    f.invulnerable = true;
    try {
      for (let i = 0; i < 10; i++) { v.setDetail(i & 1 ? 4 - p : 3 - p); f.ctx.vfx.burst(f.at(0, 2), { count: 8, color: i & 1 ? 0x3fe8ff : 0xff2fd0, speed: 7, size: 0.18, life: 0.5, gravity: 0 }); yield* wait(f, 0.1); }
    } finally { v.setDetail(3 - p); f.invulnerable = false; }
    f.bg(shockwave(f, 17, 15, 0.6, 0x3fe8ff));
    f.ctx.ui.subtitle('Kingger', p === 2 ? 'Fewer polygons, higher frame rate. It is about to get eighteen percent faster.' : 'It is basically a box now. A very angry, very fast box.', 4);
    f.bg(derez(f, cellsFor(f, 0), 1.8, 4));
    yield* wait(f, 1);
  },
  moves: [
    { id: 'swat', min: 0, max: 3, cd: 2.5, token: 'free', weight: 3, *run(f) { for (let i = 0; i < 2; i++) yield* melee(f, { anim: 'atk2H_slice', wind: (i ? 0.5 : 0.75) * pace(f), r: 3.2, arc: 2.6, mult: 0.8, type: 'slash', lunge: 1.2, recover: i ? 0.7 : 0 }); } },
    { id: 'laser', min: 2, max: 30, cd: 11, token: 'free', weight: 2.2, *run(f) { yield* lasers(f, f.mem.phase === 1 ? 1 : f.mem.phase + 1); yield* wait(f, 0.5); } },
    { id: 'shards', min: 4, max: 30, cd: 4, token: 'free', weight: 2, *run(f) {
      f.halt(); const n = 3 + f.mem.phase * 2;
      for (let v = 0; v < f.mem.phase + 1; v++) { const w = (v ? 0.35 : 0.65) * tempo(f) * pace(f); f.swing('throw', w); yield* wait(f, w, () => f.face(8)); for (let i = 0; i < n; i++) f.shoot(f.at(0.6, 1.5 * f.scale), aimed(f, 18), 18, f.hit(0.4, 'shock', { stagger: 10, status: 0.2 }), { mesh: pool(f, 'poly', P.shotPolygon), spread: (i - (n - 1) / 2) * 0.2 + (v & 1) * 0.1 }); f.sfx('zap'); }
      yield* wait(f, 0.5);
    } },
    { id: 'derez', min: 0, max: 40, cd: 13, token: 'free', weight: 1.6, *run(f) {
      f.halt(); f.view.play('summon'); f.shout('DE-REZ', '#ff2fd0');
      if (!f.mem.tileTip) { f.mem.tileTip = 1; f.ctx.ui.subtitle('Kingger', 'Blinking tiles are about to stop existing. Stand on the ones that are not blinking.', 4); }
      f.bg(derez(f, cellsFor(f, f.mem.phase === 1 ? 1 : pick([1, f.mem.phase === 3 ? 2 : 0])), 1.6 * pace(f), 2.8));
      yield* wait(f, 1.2);
    } },
    { id: 'nova', min: 0, max: 9, cd: 12, token: 'free', weight: 1.4, *run(f) {
      f.halt(); f.view.play('crouch', { loop: true }); f.shout('VERTEX NOVA', '#3fe8ff'); f.tele({ kind: 'circle', pos: f.pos, radius: 5 }, 1.1 * pace(f), 0x3fe8ff); yield* wait(f, 1.1 * pace(f));
      f.slash(5, 7, f.hit(1.2, 'shock', { stagger: 45, kb: 14 })); f.sfx('zap'); f.ctx.vfx.explosion(f.at(0, 1), 3.5, 0x3fe8ff); f.bg(shockwave(f, 15, 12 + f.mem.phase * 2, 0.6, 0xff2fd0));
      yield* dazed(f, 1.6, 'RECOMPILING', 1.35);
    } },
    { id: 'blink', min: 0, max: 40, cd: 8, token: 'free', when: (f) => f.mem.phase > 1, *run(f) { for (let i = 0; i < f.mem.phase - 1; i++) { f.view.setOpacity(0); yield* wait(f, 0.25); const q = near(f, 8, 0); q.x += rand(-2, 2); f.pos.copy(q); f.view.setOpacity(1); f.ctx.vfx.burst(f.at(0, 1.5), { count: 16, color: 0x3fe8ff, speed: 5, size: 0.14, life: 0.4, gravity: 0 }); f.sfx('zap'); yield* wait(f, 0.2); } } },
  ],
});
export const boss_wireframe: KindDef = {
  name: 'The Wireframe', faction: 'glitch', hc: 'armor', hp: 4200, armor: 80, dmg: 17, poise: 190, mass: 0.95, walk: 2, run: 4, range: 7, sight: 99, cone: 7, hearing: 99, scale: 1.8,
  view: () => new WireframeView(),
  moves: [], brain,
  onDie: (f) => bossDown(f, 'SEGMENTATION… FAULT…', 'DE-RENDERED'),
};
