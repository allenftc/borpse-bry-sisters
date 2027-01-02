import * as THREE from 'three';
import { createCreature } from '../../chars/creatures';
import type { Ctx, GfxApi } from '../../core/types';
import type { GfxExtra } from '../../world/gfx';
import { melee, pick, rand, wait, type Foe, type KindDef, type Script } from '../foe';
import * as P from '../props';
import { ADD, beam, bossDown, dazed, near, onLine, plan, reel, ringSpots, tempo } from './common';

/* It is HIS path: fog ambushes, the lantern charge, a fishing hook, guppylings, and a dramatic exit that never sticks. */

/** Soft fog banks around the arena, for something to jump out of. */
function fog(f: Foe) {
  const N = 64, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x / N - 0.5, y / N - 0.5) * 2, i = (y * N + x) * 4; px[i] = 205; px[i + 1] = 218; px[i + 2] = 215; px[i + 3] = Math.max(0, 1 - d) ** 1.6 * 120; }
  const tex = new THREE.DataTexture(px, N, N); tex.needsUpdate = true; tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }), g = new THREE.Group(), A = f.arena!;
  for (let i = 0; i < 22; i++) { const s = new THREE.Sprite(mat), a = i * 2.4, r = A.r * (0.45 + (i % 5) * 0.15); s.position.set(A.x + Math.sin(a) * r, f.pos.y + 1.2 + (i % 3) * 0.5, A.z + Math.cos(a) * r); s.scale.set(9 + (i % 4) * 2, 4 + (i % 3), 1); g.add(s); }
  f.ctx.scene.add(g);
  f.finals.push(() => { g.removeFromParent(); mat.dispose(); tex.dispose(); });
  f.bg((function* () { for (;;) { mat.opacity = Math.min(f.mem.phase > 2 ? 1 : 0.75, mat.opacity + f.dt * 0.4); for (let i = 0; i < g.children.length; i++) g.children[i].position.x += Math.sin(f.ctx.time * 0.3 + i) * f.dt * 0.5; yield; } })());
}
function* vanish(f: Foe, s: number): Script {
  f.invulnerable = true; f.ghostWalk = true; f.sfx('splat');
  for (let t = 0; t < s; t += f.dt) { f.view.setOpacity(1 - t / s); yield; }
  f.view.setOpacity(0); f.view.root.visible = false;
}
function appear(f: Foe) { f.view.root.visible = true; f.view.setOpacity(1); f.invulnerable = false; f.ghostWalk = false; f.ctx.vfx.burst(f.at(0, 1), { count: 22, color: 0xbcd8d0, speed: 4, size: 0.25, life: 0.6 }); }
function* ambush(f: Foe, times: number): Script {
  const k = tempo(f);
  try {
    for (let i = 0; i < times; i++) {
      f.halt(); yield* vanish(f, 0.35);
      yield* wait(f, rand(0.6, 1.2) * k);
      const t = f.target; if (!t) return;
      const a = t.yaw + Math.PI + rand(-1, 1), A = f.arena!;
      let x = t.pos.x + Math.sin(a) * 3, z = t.pos.z + Math.cos(a) * 3;
      const d = Math.hypot(x - A.x, z - A.z); if (d > A.r - 1.5) { x = A.x + ((x - A.x) / d) * (A.r - 1.5); z = A.z + ((z - A.z) / d) * (A.r - 1.5); }
      f.pos.set(x, f.ctx.physics.floorAt(x, z, t.pos.y + 1.5).y, z); f.vel.set(0, 0, 0); f.yaw = f.yawTo(t.pos);
      appear(f); f.say(pick(['Boo.', 'Heh heh heh…', 'Stay off my path…']), 1.6); f.sfx('scream');
      yield* melee(f, { anim: 'atk2H_slice', wind: 0.55 * k, r: 3, arc: 2.4, mult: 0.9, type: 'slash', stagger: 30, kb: 7, recover: i === times - 1 ? 0.9 : 0.1, track: 3 });
    }
  } finally { f.view.root.visible = true; f.invulnerable = false; f.ghostWalk = false; f.view.setOpacity(1); }
}
function guppies(f: Foe, n: number) {
  const have = f.host.list.filter((o) => o.alive && o.tag === ADD).length;
  for (const p of ringSpots(f, Math.max(0, Math.min(n, 5 - have)), 7, 3)) { const a = f.host.spawn('guppyling', p, { level: f.level, tag: ADD, alerted: true, leash: 99 }); a.maxHp *= 0.7; a.hp = a.maxHp; f.ctx.vfx.ring(p, 1.2, 0x7ad0c0, 0.4); }
}
const brain = plan({
  near: 2.6, speed: 5, gap: [0.6, 1.3], marks: [0.65, 0.3],
  *intro(f) {
    fog(f); f.cds = { ambush: 6, hook: 5, guppy: 12 };
    f.view.play('taunt'); f.say('You are on MY path. My path. My truffles!', 3.6); f.sfx('scream'); yield* wait(f, 2, () => f.face(5));
  },
  *phase(f, p) {
    f.say(pick(["This is MY path! …I'll be back!", 'You saw nothing!', 'Gah! Not the snout!']), 2.8); f.shout('FLEES!', '#bcd8d0');
    try {
      yield* vanish(f, 0.8);
      guppies(f, p + 1);
      f.ctx.ui.subtitle('Kingger', 'He ran. Probability he comes back: one hundred percent. Deal with the small ones first.', 4);
      for (let t = 0; t < 9 && (t < 3 || f.host.list.some((o) => o.alive && o.tag === ADD)); t += f.dt) yield;
      if (p === 3) f.mem.rage = 1;
      const q = near(f, 5, 0); f.pos.copy(q); appear(f); f.say(p === 3 ? 'I PACKED A BIGGER LANTERN!' : 'Did you miss me? On MY path?', 2.4);
    } finally { f.view.root.visible = true; f.invulnerable = false; f.ghostWalk = false; f.view.setOpacity(1); }
    yield* ambush(f, p - 1);
  },
  moves: [
    { id: 'slap', min: 0, max: 3, cd: 2, token: 'free', weight: 3, *run(f) {
      yield* melee(f, { anim: 'atk1H_sliceH', wind: 0.55 * tempo(f), r: 2.8, arc: 2.2, mult: 0.75, type: 'blunt', lunge: 1.2, recover: 0.1 });
      yield* melee(f, { anim: 'headbutt', wind: 0.6 * tempo(f), r: 2.8, arc: 1.4, mult: 1, type: 'blunt', stagger: 32, kb: 9, lunge: 2, recover: 0.6 });
    } },
    { id: 'ambush', min: 0, max: 40, cd: 13, token: 'free', weight: 2, *run(f) { yield* ambush(f, f.mem.phase); } },
    { id: 'lantern', min: 5, max: 26, cd: 8, token: 'free', weight: 2, *run(f) {
      const k = tempo(f), glow = (f.ctx.gfx as GfxApi & GfxExtra).addGlow(f.pos.x, f.pos.y, f.pos.z, 0xffb84a, 0, 9, false); f.halt(); f.view.play('castRaise', { loop: true }); f.shout('LANTERN CHARGE', '#ffcc66');
      try {
        yield* wait(f, 0.6 * k, (u) => { f.face(8); glow.intensity = u * 40; f.at(0.6, f.height * 0.9, 0, glow.pos); });
        const y = f.yawTo(f.lead(0.3)); f.yaw = y; f.tele({ kind: 'line', pos: f.pos, radius: 1.5, length: 19, yaw: y }, 0.5 * k, 0xffb84a); yield* wait(f, 0.5 * k);
        const seen = new Set<number>(); f.accel = 30;
        for (let t = 0; t < 0.8; t += f.dt) { f.go(y, 23); f.slash(1.5, 2.6, f.hit(1.2, 'heat', { stagger: 45, kb: 12, status: 0.5 }), { fwd: 0.8, once: seen }); f.at(0.8, f.height * 0.9, 0, glow.pos); f.ctx.vfx.burst(glow.pos, { count: 2, color: 0xffb84a, speed: 2, size: 0.14, life: 0.4 }); yield; }
      } finally { f.accel = 9; glow.remove(); }
      f.halt(); yield* wait(f, 0.8);
    } },
    { id: 'hook', min: 5, max: 20, cd: 9, token: 'free', weight: 2, *run(f) {
      const k = tempo(f), line = beam(f.ctx, 0xe8f4f0, 0.05), hook = P.shotSkewer(); f.halt(); f.view.play('throw', { speed: 0.5 }); f.shout('GONE FISHIN\'', '#bcd8d0');
      f.ctx.scene.add(hook); hook.visible = false;
      let caught = false;
      try {
        yield* wait(f, 0.4 * k, () => f.face(8));
        f.tele({ kind: 'line', pos: f.pos, radius: 0.9, length: 19, yaw: f.yaw }, 0.65 * k, 0x7ad0c0); yield* wait(f, 0.65 * k);
        f.sfx('throw'); const from = f.at(0.5, 1.3);
        for (let len = 0; len < 19 && !caught; len += f.dt * 55) {
          line.set(from, f.yaw, len); hook.visible = true; hook.position.copy(from).addScaledVector(f.fwd(), len); hook.rotation.y = f.yaw;
          const p = f.ctx.player; if (p.alive && onLine(f, p, f.pos, f.yaw, len, 0.7)) { caught = true; f.strike(p, f.hit(0.4, 'pierce', { stagger: 16, kb: 0 })); }
          yield;
        }
        if (caught) { f.say('Got one! It is a BIG one!', 2); reel(f, 20); }
      } finally { line.remove(); hook.removeFromParent(); }
      if (caught) yield* melee(f, { anim: 'headbutt', wind: 0.75 * k, r: 3.2, arc: 2, mult: 1.15, type: 'blunt', stagger: 40, kb: 12, recover: 0.5 });
      else yield* dazed(f, 1.6, 'TANGLED', 1.25);
    } },
    { id: 'guppy', min: 0, max: 40, cd: 20, token: 'free', when: (f) => f.host.list.filter((o) => o.alive && o.tag === ADD).length < 2, *run(f) { f.halt(); f.view.play('summon'); f.say('Children! Defend the path!', 2.4); yield* wait(f, 0.9); guppies(f, 1 + f.mem.phase); } },
  ],
});
export const boss_pathguppy: KindDef = {
  name: 'Path Guppy', faction: 'wild', hc: 'flesh', hp: 3200, armor: 50, dmg: 16, poise: 150, mass: 0.85, walk: 2, run: 5, range: 2.6, sight: 99, cone: 7, hearing: 99, scale: 1.5, stance: 'combat',
  view: (_c: Ctx) => createCreature('pathguppy'),
  moves: [], brain,
  onDie: (f) => bossDown(f, 'And stay off my path! …Please.', 'THE PATH IS OPEN'),
};
