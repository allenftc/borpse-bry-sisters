import * as THREE from 'three';
import type { ActorView, Ctx } from '../../core/types';
import { melee, pick, rand, wait, type Foe, type KindDef, type Script } from '../foe';
import * as P from '../props';
import { ADD, beam, bossDown, dazed, drop, near, onLine, plan, ringSpots, shockwave, tempo } from './common';

/* His Majesty, who is nobody you know: lances, the doner dance, royal guards, skewer rain and garlic sauce. */

function guards(f: Foe, n: number) {
  const have = f.host.list.filter((o) => o.alive && o.tag === ADD).length;
  ringSpots(f, Math.max(0, Math.min(n, 3 - have)), f.arena!.r * 0.8).forEach((p, i) => {
    const a = f.host.spawn(i === 2 ? 'kebabArcher' : 'kebabGuard', p, { level: f.level, tag: ADD, alerted: true, leash: 99 });
    a.maxHp *= 0.6; a.hp = a.maxHp; a.power *= 0.6; f.ctx.vfx.ring(p, 1.6, 0xffc84a, 0.5);
  });
}
/** Marked floor tiles, then falling skewers. */
function* tiles(f: Foe, waves: number): Script {
  const A = f.arena!;
  for (let w = 0; w < waves; w++) {
    const t = near(f, 0, 0.3), g = 3.6, cx = Math.round((t.x - A.x) / g), cz = Math.round((t.z - A.z) / g);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if ((i + j + w) & 1) continue;
      const x = A.x + (cx + i) * g, z = A.z + (cz + j) * g;
      if (Math.hypot(x - A.x, z - A.z) > A.r - 1) continue;
      const m = P.shotSkewer(); m.rotation.x = Math.PI / 2; m.scale.setScalar(2.6);
      const holder = new THREE.Group(); holder.add(m);
      f.bg(drop(f, new THREE.Vector3(x, f.pos.y, z), 1.7, 1.25 * tempo(f), 0.8, 'pierce', holder, { color: 0xffc23a, spin: 0 }));
    }
    f.sfx('throw');
    yield* wait(f, 1.35 * tempo(f));
  }
}
function garlic(f: Foe, p: THREE.Vector3, r: number) {
  f.host.hazards.add({ kind: 'garlic', pos: p, r, life: 14, src: f, hit: f.hit(0.12, 'toxin', { stagger: 0, kb: 0, status: 0.25, kind: 'hazard' }), onTouch: (c) => { if (c.isPlayer) { const v = c.vel; v.x *= 0.5; v.z *= 0.5; } }, every: 0.35 });
}
/** Rotating spit blades: jump them, or stand between them. */
function* donerDance(f: Foe): Script {
  const n = 1 + f.mem.phase, len = 13, blades = Array.from({ length: n }, () => beam(f.ctx, 0xff9a3a, 0.24));
  const spit = f.at(0, 0.75), k = tempo(f);
  f.halt(); f.view.play('atk2H_spin', { speed: 0.5 }); f.shout('DONER DANCE!', '#ffc84a'); f.sfx('roar');
  let a = f.yaw;
  try {
    for (let i = 0; i < n; i++) f.tele({ kind: 'line', pos: f.pos, radius: 0.5, length: len, yaw: a + (i / n) * 6.283 }, 1.1 * k, 0xffc23a);
    for (let i = 0; i < n; i++) blades[i].set(spit, a + (i / n) * 6.283, len, 0.06);
    yield* wait(f, 1.1 * k);
    if (!f.mem.danceTip) { f.mem.danceTip = 1; f.ctx.ui.subtitle('Kingger', 'Rotating blades at shin height. Jump them. I calculated a one hundred and four percent success rate.', 4.5); }
    f.view.play('atk2H_spinLoop', { loop: true, speed: 1.4 });
    const dir = Math.random() < 0.5 ? 1 : -1, cool = new Map<number, number>();
    for (let t = 0; t < 4.6; t += f.dt) {
      a += dir * f.dt * (0.7 + f.mem.phase * 0.18) * Math.min(1, t);
      f.yaw += dir * f.dt * 7;
      spit.y = f.pos.y + 0.6;
      for (let i = 0; i < n; i++) {
        const y = a + (i / n) * 6.283; blades[i].set(spit, y, len);
        const p = f.ctx.player;
        if (p.alive && (cool.get(i) ?? 0) < t && onLine(f, p, f.pos, y, len, 0.2)) { cool.set(i, t + 0.9); f.strike(p, f.hit(0.6, 'heat', { stagger: 24, kb: 7, status: 0.15 })); }
      }
      if (Math.random() < 0.4) f.ctx.vfx.burst(f.at(rand(-1, 1), rand(0.5, 2), rand(-1, 1)), { count: 2, color: 0xff8a2e, speed: 5, size: 0.1, life: 0.3 });
      yield;
    }
  } finally { for (const b of blades) b.remove(); f.view.stop(); }
  yield* dazed(f, 2, 'ROTISSERIE DIZZY', 1.25);
}
function* slipDisguise(f: Foe): Script {
  f.halt(); f.invulnerable = true; f.view.play('hitB', { speed: 0.4 }); f.shout('*crown slips*', '#ffe08a'); f.sfx('clang');
  f.ctx.vfx.burst(f.at(0, f.height + 0.2), { count: 20, color: 0xffd24d, speed: 4, size: 0.12, life: 0.8, gravity: 10 });
  try {
    yield* wait(f, 0.8);
    f.ctx.ui.subtitle('Rickley', 'ALLEN?!', 1.8); yield* wait(f, 1.8);
    f.say('…Who?', 2); yield* wait(f, 1.4);
    f.say('I am the Kebab King. I have never even HEARD of Puyallup. Guards, you saw NOTHING.', 3.6); yield* wait(f, 1);
  } finally { f.invulnerable = false; }
  yield* dazed(f, 2.4, 'ADJUSTING CROWN', 1.3);
}
const brain = plan({
  near: 3.4, speed: 4.6, gap: [0.6, 1.3],
  tick: (f) => (f.mem.phase >= 3 && !f.mem.slipped && f.hp < f.maxHp * 0.25 ? ((f.mem.slipped = 1), slipDisguise(f)) : null),
  *intro(f) {
    f.cds = { guard: 10, dance: 12, tiles: 7, garlic: 9 };
    f.view.play('taunt'); f.say(pick(['KNEEL before the Kebab King! A monarch you have certainly never met.', 'A hog in my throne room? Somebody fetch a skewer. A long one.']), 4); f.sfx('roar');
    yield* wait(f, 2.2, () => f.face(4));
    f.ctx.ui.subtitle('Rickley', 'That king fella looks mighty familiar. Cain\'t place it.', 3);
  },
  *phase(f, p) {
    f.say(p === 2 ? 'GUARDS! Your King requires assistance! And a napkin!' : 'Enough! By royal decree, you are now LUNCH!', 3.4);
    f.view.play('summon'); f.sfx('roar'); f.bg(shockwave(f, 18, 14, 0.6, 0xffc84a));
    yield* wait(f, 1);
    guards(f, p);
    if (p === 3) { f.mem.rage = 1; f.shout('ROYAL HUNGER', '#ff4a2a'); f.view.tint(0xffa020, 0.22); for (const q of ringSpots(f, 5, f.arena!.r * 0.6, 4)) garlic(f, q, 3); }
  },
  moves: [
    { id: 'lance', min: 0, max: 7, cd: 2.4, token: 'free', weight: 3, *run(f) {
      const k = tempo(f);
      for (let i = 0, n = 1 + f.mem.phase; i < n; i++) {
        const last = i === n - 1;
        // the line on the floor is the warning: it has to be up long enough to read and answer
        f.halt(); const after = f.swing('atk2H_stab', (i ? 0.62 : 0.9) * k);
        yield* wait(f, (i ? 0.16 : 0.35) * k, () => f.face(7));
        f.tele({ kind: 'line', pos: f.pos, radius: 0.9, length: last ? 9 : 6.5, yaw: f.yaw }, (i ? 0.46 : 0.55) * k, 0xffc23a);
        yield* wait(f, (i ? 0.46 : 0.55) * k, (u) => { if (u > 0.6) f.go(f.yaw, 5); });
        f.halt(); f.sfx('swing');
        const p = f.ctx.player;
        if (p.alive && onLine(f, p, f.pos, f.yaw, last ? 9 : 6.5, 0.9)) f.strike(p, f.hit(last ? 1 : 0.55, 'pierce', { stagger: last ? 42 : 16, kb: last ? 11 : 3 }));
        f.ctx.vfx.dust(f.at(4), 8);
        yield* wait(f, Math.min(after, 0.4) * 0.5);
      }
      yield* wait(f, 0.7);
    } },
    { id: 'cleave', min: 0, max: 3.5, cd: 5, token: 'free', weight: 1.5, *run(f) { yield* melee(f, { anim: 'atk2H_slice', wind: 0.75 * tempo(f), r: 4, arc: 3.4, mult: 1.1, type: 'slash', stagger: 38, kb: 11, recover: 0.8 }); } },
    { id: 'dance', min: 0, max: 20, cd: 19, token: 'free', weight: 1.8, *run(f) { yield* donerDance(f); } },
    { id: 'tiles', min: 3, max: 45, cd: 13, token: 'free', weight: 1.6, *run(f) { f.halt(); f.view.play('castRaise', { speed: 0.6 }); f.shout('SKEWER RAIN', '#ffc84a'); f.say(pick(['Rain, my skewers! RAIN!', 'The royal forecast: ninety percent chance of kebab.']), 2.6); yield* wait(f, 0.4); yield* tiles(f, f.mem.phase); yield* wait(f, 0.3); } },
    { id: 'garlic', min: 4, max: 30, cd: 12, token: 'free', weight: 1.4, *run(f) {
      f.halt(); f.view.play('cast', { loop: true, speed: 0.6 }); f.shout('GARLIC SAUCE', '#e8f0b0'); yield* wait(f, 0.6 * tempo(f), () => f.face(6));
      for (let i = 0; i < 2 + f.mem.phase; i++) {
        const to = i ? near(f, 6, 0.4) : near(f, 0, 0.8);
        f.tele({ kind: 'circle', pos: to, radius: 2.8 }, 0.8, 0xd6e0a0);
        f.bg((function* () { yield* wait(f, 0.8); garlic(f, to, 2.8); f.ctx.vfx.burst(to, { count: 18, color: 0xf1ecd2, speed: 5, size: 0.18, life: 0.6, gravity: 12 }); f.sfx('splat'); })());
        yield* wait(f, 0.18);
      }
      yield* wait(f, 0.9);
    } },
    { id: 'guard', min: 0, max: 60, cd: 26, token: 'free', weight: 1.4, when: (f) => f.host.list.filter((o) => o.alive && o.tag === ADD).length < 2, *run(f) { f.halt(); f.view.play('summon'); f.say(pick(['Guards! Skewer the intruder!', 'To me, my loyal meat-men!', 'I pay you in shawarma. EARN IT.']), 2.8); yield* wait(f, 0.9); guards(f, 1 + f.mem.phase); yield* wait(f, 0.4); } },
    { id: 'charge', min: 7, max: 30, cd: 11, token: 'free', weight: 1.2, *run(f) {
      const k = tempo(f); f.halt(); f.view.play('combatIdle2H', { loop: true }); f.shout('ROYAL JOUST', '#ffc84a'); yield* wait(f, 0.6 * k, () => f.face(8));
      const y = f.yawTo(f.lead(0.25)); f.yaw = y; f.tele({ kind: 'line', pos: f.pos, radius: 1.5, length: 20, yaw: y }, 0.55 * k); yield* wait(f, 0.55 * k);
      const seen = new Set<number>(); f.accel = 30;
      try { for (let t = 0; t < 0.85; t += f.dt) { f.go(y, 24); f.slash(1.7, 2.4, f.hit(1.25, 'pierce', { stagger: 50, kb: 14 }), { fwd: 1.2, once: seen }); f.ctx.vfx.dust(f.pos.clone(), 2); yield; } } finally { f.accel = 9; }
      f.halt(); yield* wait(f, 0.9);
    } },
  ],
});
export const boss_kebabking: KindDef = {
  name: 'The Kebab King', faction: 'kebab', hc: 'flesh', hp: 4800, armor: 100, dmg: 15, poise: 220, mass: 0.93, walk: 2, run: 4.6, range: 3.4, sight: 99, cone: 7, hearing: 99, scale: 1.85, stance: 'combat2H',
  view: (c: Ctx): ActorView => { const v = c.chars.create('kebabking'); v.attach('handR', P.royalSkewer()); return v; },
  moves: [], brain,
  onDie: (f) => bossDown(f, pick(['My kingdom… for a pita…', 'This never happened. Tell no one. Especially not yourself.']), 'THE KING IS SKEWERED'),
};
