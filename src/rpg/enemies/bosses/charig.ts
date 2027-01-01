import * as THREE from 'three';
import type { ActorView, Combatant, Ctx } from '../../core/types';
import { melee, pick, rand, wait, type Foe, type KindDef, type Script } from '../foe';
import { makeTarget } from '../obj';
import { ADD, beam, bossDown, dazed, near, onLine, plan, reel, ringSpots, tempo } from './common';

/* The curse has his thumbs: dash-cancels, the tongue, lag teleports, clones and a controls-reversed zone. */

type Clone = Combatant & { remove(): void };
const GLITCH = [0xff2fd0, 0x3fe8ff];
const pixels = (f: Foe, p: THREE.Vector3, n = 20) => { for (const color of GLITCH) f.ctx.vfx.burst(p.clone().setY(p.y + 1.4), { count: n / 2, color, speed: 5, size: 0.16, life: 0.45, gravity: 0 }); };
function warp(f: Foe, to: THREE.Vector3) {
  pixels(f, f.pos); f.pos.set(to.x, f.ctx.physics.floorAt(to.x, to.z, to.y + 1.5).y, to.z); f.vel.set(0, 0, 0); pixels(f, f.pos); f.sfx('zap');
  if (f.target) f.yaw = f.yawTo(f.target.pos);
}
function* dashCancel(f: Foe, n: number): Script {
  const k = tempo(f);
  f.shout(n > 3 ? 'FRAME PERFECT' : 'DASH CANCEL', '#3fe8ff');
  for (let i = 0; i < n; i++) {
    const t = f.target; if (!t) return;
    const y = f.yawTo(f.lead(0.2)) + (i < n - 1 ? (i % 2 ? 0.7 : -0.7) : 0), w = (i ? 0.32 : 0.6) * k;
    f.halt(); f.yaw = y; f.view.play('crouch'); f.tele({ kind: 'line', pos: f.pos, radius: 1.1, length: 8, yaw: y }, w, 0xff2fd0); yield* wait(f, w);
    const seen = new Set<number>(); f.accel = 40; f.view.play('kick', { speed: 1.8 }); f.sfx('dash');
    try { for (let s = 0; s < 0.28; s += f.dt) { f.go(y, 30); f.slash(1.4, 7, f.hit(0.55, 'slash', { stagger: 18, kb: 5 }), { once: seen }); f.ctx.vfx.burst(f.at(0, 1), { count: 3, color: GLITCH[i % 2], speed: 1, size: 0.2, life: 0.3, gravity: 0 }); yield; } } finally { f.accel = 9; }
    f.halt();
  }
  yield* melee(f, { anim: 'atk1H_sliceH', wind: 0.4 * k, r: 3, arc: 3, mult: 1, type: 'slash', stagger: 34, kb: 9, recover: 0.7 });
}
/** A patch of bad netcode: your stick points the other way while you stand in it. */
function reverseZone(f: Foe, at: THREE.Vector3, r: number, life: number) {
  f.host.hazards.add({ kind: 'glitch', pos: at, r, life, src: f, hit: null });
  const input = f.ctx.input, x = at.x, z = at.z;
  f.bg((function* () {
    const proto = input.move;
    const flipped = function (this: typeof input) { const m = proto.call(this); return { x: -m.x, y: -m.y }; };
    let on = false;
    const set = (v: boolean) => { if (v === on) return; on = v; if (v) { input.move = flipped; f.ctx.vfx.text(f.ctx.player.pos.clone().setY(f.ctx.player.pos.y + 2.2), 'CONTROLS REVERSED', '#ff2fd0'); } else input.move = proto; };
    try { for (let t = 0; t < life; t += f.dt) { const p = f.ctx.player.pos; set(f.ctx.player.alive && Math.hypot(p.x - x, p.z - z) < r); yield; } } finally { set(false); }
  })());
}
function* clones(f: Foe): Script {
  const c = f.ctx, fakes: { t: Clone; view: ActorView }[] = [], spots = ringSpots(f, 2 + f.mem.phase, 9, 2), real = Math.floor(Math.random() * spots.length);
  f.halt(); f.shout('MIRROR MATCH', '#ff2fd0'); f.say("Okay, which one's me? No cheating. Well. No MORE cheating.", 3);
  pixels(f, f.pos, 30);
  spots.forEach((p, i) => {
    if (i === real) { warp(f, p); return; }
    const view = c.chars.create('charig'), mesh = new THREE.Group();
    view.root.scale.setScalar(f.view.root.scale.x); mesh.add(view.root);
    const t = makeTarget(c, { name: 'Charig?', mesh, pos: p, r: f.radius, h: f.height, hp: f.maxHp * 0.015, level: f.level, faction: 'glitch', hc: 'flesh', solid: false, onDeath: () => { pixels(f, p, 30); c.vfx.text(p.clone().setY(p.y + 3), 'JUST LAG', '#3fe8ff'); const k = fakes.findIndex((q) => q.t === t); if (k >= 0) { fakes[k].view.dispose(); fakes.splice(k, 1); } } });
    view.play('combatIdle', { loop: true }); pixels(f, p);
    fakes.push({ t, view });
  });
  if (!f.mem.cloneTip) { f.mem.cloneTip = 1; c.ui.subtitle('Kingger', 'Only one Charig drops frames. The real one sheds pixels. Hit that one.', 4); }
  try {
    const h0 = f.hp; let n = 0;
    for (let t = 0; t < 7 && fakes.length; t += f.dt) {
      f.face(5); f.view.play('combatIdle', { loop: true });
      if ((n -= f.dt) <= 0) { n = 0.25; pixels(f, f.pos, 6); }
      for (const q of fakes) { q.view.root.rotation.y = Math.atan2(c.player.pos.x - q.t.pos.x, c.player.pos.z - q.t.pos.z); q.view.update(f.dt); }
      if (h0 - f.hp > f.maxHp * 0.03) { f.say('Aw, you FOUND me. GG.', 2); yield* dazed(f, 2.6, 'FOUND OUT', 1.35); return; }
      yield;
    }
    // every copy still standing lunges at once
    for (const q of fakes) { f.tele({ kind: 'circle', pos: near(f, 2.5, 0.2), radius: 2 }, 0.9, 0xff2fd0); q.view.play('taunt'); }
    const marks = fakes.map(() => near(f, 2.5, 0.2));
    for (const m of marks) f.tele({ kind: 'circle', pos: m, radius: 2 }, 0.9, 0x3fe8ff);
    yield* wait(f, 0.9);
    for (const m of marks) { f.cx.explode(f, m, 2, f.hit(0.6, 'shock', { stagger: 20, kb: 6, status: 0.3, kind: 'hazard' }), 0.2); pixels(f, m); }
  } finally { for (const q of [...fakes]) { pixels(f, q.t.pos, 10); q.t.remove(); q.view.dispose(); } fakes.length = 0; }
}
function* tongue(f: Foe, grab: boolean): Script {
  const k = tempo(f), b = beam(f.ctx, 0xe86a86, 0.38, 1), len = grab ? 18 : 9;
  f.halt(); f.view.play('taunt', { speed: 0.7 }); f.shout(grab ? 'TONGUE GRAPPLE' : 'TONGUE WHIP', '#ff8aa8');
  let caught = false;
  try {
    yield* wait(f, 0.4 * k, () => f.face(8));
    const mid = f.yaw, dir = Math.random() < 0.5 ? 1 : -1;
    f.tele(grab ? { kind: 'line', pos: f.pos, radius: 0.9, length: len, yaw: mid } : { kind: 'cone', pos: f.pos, radius: len, yaw: mid, arc: 3 }, 0.7 * k, 0xff6a9a);
    yield* wait(f, 0.7 * k);
    f.sfx('swing'); const s = grab ? 0.35 : 0.45;
    for (let t = 0; t < s && !caught; t += f.dt) {
      const u = t / s, from = f.at(0.5, f.height * 0.72), p = f.ctx.player;
      const yaw = grab ? mid : mid + dir * (-1.5 + 3 * u), l = grab ? len * u : len * Math.min(1, u * 4);
      b.set(from, yaw, l);
      if (p.alive && onLine(f, p, f.pos, yaw, l, grab ? 0.6 : 0.9)) { caught = true; f.strike(p, f.hit(grab ? 0.4 : 1, grab ? 'blunt' : 'slash', { stagger: grab ? 16 : 36, kb: grab ? 0 : 10 })); if (grab) reel(f, 21); }
      yield;
    }
    for (let t = 0; t < 0.25; t += f.dt) { b.set(f.at(0.5, f.height * 0.72), f.yaw, (caught && grab ? f.dist() + 1 : len) * (1 - t / 0.25)); yield; }
  } finally { b.remove(); }
  if (grab && caught) yield* melee(f, { anim: 'headbutt', wind: 0.7 * k, r: 3, arc: 2.2, mult: 1.1, type: 'blunt', stagger: 40, kb: 12, recover: 0.6 });
  else yield* wait(f, grab ? 1.2 : 0.7);
}
const brain = plan({
  near: 2.8, speed: 6, gap: [0.5, 1.2],
  *intro(f) {
    f.cds = { clones: 16, zone: 10, lag: 8, grab: 6 };
    f.view.play('wave'); f.say("Hey! Great to see you! I can't stop my thumbs, so, sorry in advance.", 4); yield* wait(f, 2.2, () => f.face(5));
    f.view.play('taunt'); f.sfx('zap'); yield* wait(f, 0.8);
  },
  *phase(f, p) {
    f.say(p === 2 ? 'The phone says it wants a rematch. The phone is very insistent.' : 'Uh oh. It is going for the world record.', 3.4);
    f.sfx('zap'); pixels(f, f.pos, 40); f.ctx.vfx.ring(f.pos.clone(), 9, 0xff2fd0, 0.6); yield* wait(f, 0.8);
    if (p === 3) { f.mem.rage = 1; f.view.tint(0xff2fd0, 0.25); f.shout('OVERCLOCKED', '#ff2fd0'); }
    for (const q of ringSpots(f, p, f.arena!.r * 0.5, 5)) reverseZone(f, q, 4, 14);
    yield* clones(f);
  },
  moves: [
    { id: 'combo', min: 0, max: 3, cd: 2.4, token: 'free', weight: 3, *run(f) { for (let i = 0; i < 3; i++) yield* melee(f, { anim: i === 2 ? 'atk1H_jumpChop' : i ? 'atk1H_sliceD' : 'atk1H_sliceH', wind: (i === 2 ? 0.6 : i ? 0.28 : 0.52) * tempo(f), r: 2.8, arc: 2, mult: i === 2 ? 0.9 : 0.5, type: 'slash', lunge: 1.3, stagger: i === 2 ? 30 : 10, recover: i === 2 ? 0.6 : 0 }); } },
    { id: 'dash', min: 2, max: 22, cd: 7, token: 'free', weight: 2, *run(f) { yield* dashCancel(f, 2 + f.mem.phase); } },
    { id: 'whip', min: 0, max: 8, cd: 6, token: 'free', weight: 1.8, *run(f) { yield* tongue(f, false); } },
    { id: 'grab', min: 6, max: 18, cd: 9, token: 'free', weight: 2, *run(f) { yield* tongue(f, true); } },
    { id: 'lag', min: 0, max: 40, cd: 10, token: 'free', weight: 1.6, *run(f) {
      const home = f.pos.clone(); f.halt(); f.shout('LAG SPIKE', '#3fe8ff'); f.say(pick(['Sorry! Connection trouble!', 'Is it lagging for you too?']), 1.8);
      for (let i = 0; i < 2 + f.mem.phase; i++) { const to = near(f, 7, 0.3); f.tele({ kind: 'circle', pos: to, radius: 2.4 }, 0.55 * tempo(f), 0x3fe8ff); yield* wait(f, 0.55 * tempo(f)); warp(f, to); f.slash(2.4, 7, f.hit(0.75, 'shock', { stagger: 22, kb: 7, status: 0.3 })); f.view.play('crouch'); yield* wait(f, 0.18); }
      // rubber-band back to where the server thought he was
      if (Math.random() < 0.6) { f.shout('RUBBERBAND', '#3fe8ff'); warp(f, home); }
      yield* dazed(f, 1.4, 'BUFFERING…', 1.3);
    } },
    { id: 'clones', min: 0, max: 40, cd: 24, token: 'free', weight: 1.4, when: (f) => f.mem.phase > 1, *run(f) { yield* clones(f); } },
    { id: 'zone', min: 0, max: 40, cd: 15, token: 'free', weight: 1.3, *run(f) {
      f.halt(); f.view.play('cast', { loop: true, speed: 0.6 }); f.shout('INVERT Y-AXIS', '#ff2fd0');
      const to = near(f, 1, 0.5); f.tele({ kind: 'circle', pos: to, radius: 4.5 }, 0.9, 0xff2fd0); yield* wait(f, 0.9, () => f.face(6)); reverseZone(f, to, 4.5, 10);
      if (!f.mem.zoneTip) { f.mem.zoneTip = 1; f.ctx.ui.subtitle('Kingger', 'That purple patch reverses your controls. Either leave it, or walk backwards with confidence.', 4); }
      yield* wait(f, rand(0.3, 0.7));
    } },
  ],
});
export const boss_glitchcharig: KindDef = {
  name: 'Charig, Lag Incarnate', faction: 'glitch', hc: 'flesh', hp: 3800, armor: 60, dmg: 17, poise: 170, mass: 0.85, walk: 2.4, run: 6, range: 2.8, sight: 99, cone: 7, hearing: 99, scale: 1.5, stance: 'combat',
  view: (c: Ctx) => c.chars.create('charig'),
  moves: [], brain,
  onTick: (f) => { if (f.alerted && Math.random() < f.dt * 5) f.ctx.vfx.burst(f.at(rand(-0.4, 0.4), rand(0.4, f.height), rand(-0.4, 0.4)), { count: 2, color: pick(GLITCH), speed: 0.8, size: 0.13, life: 0.35, gravity: 0 }); },
  onDie: (f) => {
    // cured, not hurt: he stays on his feet
    for (const o of f.host.list) if (o !== f && o.tag === ADD) o.despawn();
    f.view.tint(0x000000, 0); f.view.play('cheer', { loop: true }); pixels(f, f.pos, 60);
    bossDown(f, 'Oh! My eyes stopped glowing. Thank you. My tongue and I are very grateful.', 'CURSE TAMED');
  },
};
