import * as THREE from 'three';
import type { ActorView, Ctx } from '../../core/types';
import { aimed, pool } from '../kinds';
import { leap, melee, pick, rand, wait, type Foe, type KindDef, type Script } from '../foe';
import * as P from '../props';
import { ADD, beam, bossDown, dazed, drop, munch, near, plan, ringSpots, shockwave, tempo } from './common';

/* Allen's backup: cream sweeps and streams, the Mega Dollop, flaming robots, belly slams and snack breaks. */

type Puddle = { x: number; z: number; r: number; until: number };
const puddles = new WeakMap<Foe, Puddle[]>();

/** Lay slippery cream. */
function puddle(f: Foe, p: THREE.Vector3, r: number, life = 12) {
  f.host.hazards.add({ kind: 'cream', pos: p, r, life, src: f, hit: f.hit(0.04, 'cold', { stagger: 0, kb: 0, status: 0.15, kind: 'hazard' }) });
  puddles.get(f)?.push({ x: p.x, z: p.z, r, until: f.ctx.time + life });
}
/** While you stand in cream your momentum carries on: ice skating with extra calories. */
function* slip(f: Foe): Script {
  const list = puddles.get(f)!, last = new THREE.Vector3(), p = f.ctx.player;
  for (;;) {
    for (let i = list.length - 1; i >= 0; i--) if (f.ctx.time > list[i].until) list.splice(i, 1);
    if (p.alive && p.pos.y - f.ctx.physics.floorAt(p.pos.x, p.pos.z, p.pos.y + 0.3).y < 0.3 && list.some((q) => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < q.r)) {
      const k = Math.exp(-2.2 * f.dt);
      p.vel.x = p.vel.x * (1 - k) + last.x * k; p.vel.z = p.vel.z * (1 - k) + last.z * k;
    }
    last.copy(p.vel);
    yield;
  }
}
const nozzle = (f: Foe) => f.at(f.radius + 0.5, f.height * 0.5);
const spray = (f: Foe, yaw: number, reach: number) => {
  const q = f.radius + 0.5 + rand(1, reach);
  f.ctx.vfx.burst(new THREE.Vector3(f.pos.x + Math.sin(yaw) * q, f.pos.y + 0.9, f.pos.z + Math.cos(yaw) * q), { count: 4, color: 0xfff4e0, speed: 2.5, size: 0.22, life: 0.45, gravity: 5 });
};
function* robots(f: Foe, n: number): Script {
  f.halt(); f.view.play('summon'); f.sfx('roar');
  f.say(pick(['Warm up the bots, boys.', 'Kingger is not the only one with robots.', 'These ones are on FIRE. Literally.']), 2.4);
  yield* wait(f, 0.9 * tempo(f), () => f.face(5));
  for (let i = 0; i < n && f.target; i++) {
    const side = i % 2 ? 1 : -1;
    f.shoot(f.at(0.2, f.height + 0.4, side * (1 + (i % 3) * 0.4)), aimed(f, 14), 13, f.hit(0.55, 'heat', { stagger: 18, status: 0.35 }), { mesh: pool(f, 'robot', P.shotRobot), homing: 1.6, blast: 2, life: 4, radius: 0.35, spread: side * rand(0.2, 0.6), trail: 0.14 });
    f.sfx('throw');
    yield* wait(f, 0.28);
  }
}
const brain = plan({
  near: 3.2, speed: 4, gap: [0.8, 1.5],
  *intro(f) {
    puddles.set(f, []); f.bg(slip(f)); f.cds = { dollop: 9, snack: 22, robots: 7, slam: 5 };
    f.view.play('taunt'); f.say(f.mem.duo ? 'Did somebody say… DINNER?' : pick(['Did somebody say… DINNER?', 'You walked into MY creamery. Hold still, I need to frost you.']), 3.5); f.sfx('roar');
    yield* wait(f, 1.6, () => f.face(4));
    if (!f.mem.duo) f.ctx.ui.subtitle('Kingger', 'Cream on the floor means zero friction. Statistically, you will fall on your snout. Jump over it or stay off it.', 5);
  },
  *phase(f, p) {
    f.say(p === 2 ? pick(['NOW I\'m mad.', 'You curdled my cream. You will PAY.']) : 'No more Mr. Nice Dairy.', 3);
    f.view.play('taunt'); f.sfx('roar'); f.ctx.vfx.ring(f.pos.clone(), 8, 0xfff4e0, 0.6); f.bg(shockwave(f, 16, 14, 0.5, 0xfff4e0));
    yield* wait(f, 1.1);
    if (p === 3) { f.mem.rage = 1; f.shout('EXTRA WHIPPED!', '#fff4e0'); for (const q of ringSpots(f, 6, f.arena!.r * 0.45, 4)) f.bg(drop(f, q, 2.4, 1.4, 0.6, 'cold', pool(f, 'mega' + q.x, P.shotDollop), { color: 0xfff0d0, land: (at) => puddle(f, at, 2.6) })); }
    yield* robots(f, 3 + p);
  },
  moves: [
    { id: 'bonk', min: 0, max: 3.4, cd: 2, token: 'free', weight: 3, *run(f) {
      yield* melee(f, { anim: 'atk2H_slice', wind: 0.75 * tempo(f), r: 3.4, arc: 2.4, mult: 0.9, type: 'blunt', stagger: 30, kb: 9, lunge: 1.2 });
      if (f.mem.phase > 1) yield* melee(f, { anim: 'punch', wind: 0.55 * tempo(f), r: 3, arc: 1.5, mult: 0.8, type: 'blunt', lunge: 2.2, kb: 10, recover: 0.6 });
    } },
    { id: 'sweep', min: 0, max: 10, cd: 7, token: 'free', weight: 2.2, *run(f) {
      const k = tempo(f), dir = Math.random() < 0.5 ? 1 : -1; f.halt(); f.view.play('aim2H', { loop: true }); f.shout('SPRAY SWEEP', '#fff4e0');
      yield* wait(f, 0.5 * k, () => f.face(8));
      const mid = f.yaw;
      f.tele({ kind: 'cone', pos: f.pos, radius: 10, yaw: mid, arc: 2.8 }, 0.9 * k, 0xfff0d0);
      yield* wait(f, 0.9 * k);
      f.sfx('splat'); const seen = new Set<number>(); let n = 0;
      for (let t = 0; t < 1.1; t += f.dt) {
        f.yaw = mid + dir * (-1.4 + 2.8 * (t / 1.1));
        if ((n -= f.dt) <= 0) { n = 0.06; f.slash(10, 0.45, f.hit(0.7, 'cold', { stagger: 22, kb: 8, status: 0.5, kind: 'ranged' }), { once: seen }); }
        spray(f, f.yaw, 8.5); spray(f, f.yaw, 8.5);
        yield;
      }
      if (f.mem.phase > 1) for (const a of [-0.9, 0, 0.9]) puddle(f, new THREE.Vector3(f.pos.x + Math.sin(mid + a) * 6, f.pos.y, f.pos.z + Math.cos(mid + a) * 6), 1.8, 9);
      yield* wait(f, 0.7);
    } },
    { id: 'stream', min: 4, max: 24, cd: 9, token: 'free', weight: 2, *run(f) {
      const k = tempo(f), b = beam(f.ctx, 0xfff4e0, 0.5, 0.92); f.halt(); f.view.play('aim2H', { loop: true });
      try {
        yield* wait(f, 0.55 * k, () => f.face(6));
        f.tele({ kind: 'line', pos: f.pos, radius: 1.1, length: 18, yaw: f.yaw }, 0.7 * k, 0xfff0d0); yield* wait(f, 0.7 * k);
        f.sfx('splat'); let n = 0;
        for (let t = 0; t < 1.9; t += f.dt) {
          f.face(0.8);
          const from = nozzle(f), w = 0.45 + Math.sin(t * 30) * 0.08; b.set(from, f.yaw, 17, w);
          spray(f, f.yaw, 16);
          if ((n -= f.dt) <= 0) { const t2 = f.target; if (t2 && onStream(f, from, t2.pos, t2.radius)) { f.strike(t2, f.hit(0.28, 'cold', { stagger: 6, kb: 4, status: 0.4, kind: 'ranged' })); n = 0.22; } }
          yield;
        }
      } finally { b.remove(); }
      yield* wait(f, 0.8);
    } },
    { id: 'dollop', min: 4, max: 34, cd: 15, token: 'free', weight: 1.8, *run(f) {
      const k = tempo(f), mesh = P.shotDollop(); f.halt(); f.view.play('castLong', { loop: true }); f.shout('MEGA DOLLOP', '#fff4e0'); f.say(pick(['Extra cream? Extra cream.', 'Hold still, I need to frost you.']), 2.4);
      f.ctx.scene.add(mesh);
      if (!f.mem.dollopTip) { f.mem.dollopTip = 1; f.ctx.ui.subtitle('Kingger', 'He is charging. Hit him hard enough while he charges and the whole dessert collapses.', 4); }
      const h0 = f.hp;
      try {
        for (let t = 0; t < 2.2 * k; t += f.dt) {
          f.face(3); f.at(0.4, f.height + 1.1, 0, mesh.position); mesh.scale.setScalar(0.3 + (t / (2.2 * k)) * 2); mesh.rotation.y += f.dt * 2;
          if (h0 - f.hp > f.maxHp * 0.045) { mesh.removeFromParent(); f.ctx.vfx.burst(f.at(0, f.height), { count: 40, color: 0xfff4e0, speed: 7, size: 0.3, life: 0.8, gravity: 12 }); puddle(f, f.pos.clone(), 3, 8); yield* dazed(f, 3.2, 'DESSERT COLLAPSE', 1.35); return; }
          yield;
        }
      } finally { mesh.removeFromParent(); }
      f.swing('throw', 0.35); yield* wait(f, 0.35);
      const to = near(f, 0.5, 0.6);
      f.bg(drop(f, to, 4.6, 1.0, 1.7, 'cold', pool(f, 'mega', P.shotDollop), { color: 0xfff0d0, spin: 2, land: (at) => { puddle(f, at, 4.2, 14); f.ctx.vfx.shake(0.7, 0.4); for (let i = 0; i < 4; i++) puddle(f, new THREE.Vector3(at.x + Math.sin(i * 1.57) * 5, at.y, at.z + Math.cos(i * 1.57) * 5), 1.6, 10); } }));
      yield* wait(f, 1.6);
    } },
    { id: 'robots', min: 5, max: 40, cd: 14, token: 'free', weight: 1.5, *run(f) { yield* robots(f, 2 + f.mem.phase); yield* wait(f, 0.6); } },
    { id: 'slam', min: 3.5, max: 20, cd: 10, token: 'free', weight: 1.6, *run(f) {
      const k = tempo(f); f.halt(); f.view.play('crouch', { loop: true }); f.shout('BELLY SLAM', '#9fd8ff');
      const to = near(f, 0, 0.4); f.tele({ kind: 'circle', pos: to, radius: 4.4 }, 1.6 * k); yield* wait(f, 0.75 * k, () => f.face(8)); f.sfx('jump'); f.view.play('crouch'); yield* leap(f, to, 0.85 * k, 7);
      f.view.play('crouch'); f.slash(4.4, 7, f.hit(1.4, 'blunt', { stagger: 55, kb: 13 })); f.sfx('slam'); f.ctx.vfx.shake(0.8, 0.5); f.ctx.vfx.dust(f.pos.clone(), 24); f.bg(shockwave(f, 15, 13, 0.7));
      yield* dazed(f, 1.5, 'OOF', 1.2);
    } },
    { id: 'snack', min: 0, max: 60, cd: 30, token: 'free', weight: 1.6, when: (f) => f.hp < f.maxHp * 0.75, *run(f) {
      const pie = P.platter(); f.view.attach('handL', pie);
      if (!f.mem.snackTip) { f.mem.snackTip = 1; f.ctx.ui.subtitle('Rickley', "Fella's havin' a picnic! Wallop 'im 'fore he finishes!", 3); }
      try { yield* munch(f, 4, 0.018, ['Hang on. Snack break.', 'Is that… a pie?', 'All this spraying makes me hungry.'], 'Mmm. Dairy.'); } finally { pie.removeFromParent(); }
    } },
  ],
});
function onStream(f: Foe, from: THREE.Vector3, p: THREE.Vector3, r: number) {
  const dx = p.x - from.x, dz = p.z - from.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw), a = dx * s + dz * c;
  return a > -1 && a < 17 && Math.abs(dx * c - dz * s) < 0.6 + r && p.y - f.pos.y < 2;
}
export const boss_earwhen: KindDef = {
  name: 'Earwhen', faction: 'kitchen', hc: 'flesh', hp: 4600, armor: 110, dmg: 20, poise: 240, mass: 0.95, walk: 1.8, run: 4, range: 3.2, sight: 99, cone: 7, hearing: 99, scale: 2, stance: 'combat2H',
  view: (c: Ctx): ActorView => { const v = c.chars.create('earwhen'); v.attach('handR', P.creamCannon()); return v; },
  moves: [], brain,
  onDie: (f) => {
    for (const o of f.host.list) if (o !== f && o.tag === ADD && !o.isBoss) o.despawn();
    if (f.mem.duo) { f.say('My… cream… has… curdled…', 3); f.ctx.vfx.burst(f.at(0, 2), { count: 30, color: 0xfff4e0, speed: 6, size: 0.25, life: 0.8, gravity: 9 }); }
    else bossDown(f, pick(['My… cream… has… curdled… for good…', "I'll be back. Extra whipped."]), 'EARWHEN HAS CURDLED');
  },
};
