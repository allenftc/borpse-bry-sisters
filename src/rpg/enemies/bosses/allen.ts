import type { ActorView, Combatant, Ctx } from '../../core/types';
import { aimed, pool } from '../kinds';
import { leap, melee, pick, rand, wait, type Foe, type KindDef, type Script } from '../foe';
import { makeTarget } from '../obj';
import * as P from '../props';
import { ADD, bossDown, dazed, drop, near, plan, ringSpots, shell, shockwave, tempo } from './common';

/* The classic fight: swipes, slams, chopsticks, wok, dash, spin, rain, snacks, Sauce Shield, and a phone call. */

type Jar = Combatant & { remove(): void };
const carts = new WeakMap<Foe, Jar[]>(), jars = new WeakMap<Foe, Jar[]>();
const dropMesh = () => { const m = P.shotMeatball(); m.scale.setScalar(2.4); return m; };

function setCarts(f: Foe) {
  const l: Jar[] = [];
  carts.set(f, l);
  for (const p of ringSpots(f, 3, f.arena!.r * 0.78)) {
    const mesh = P.snackCart(); mesh.rotation.y = Math.random() * 6;
    const c = makeTarget(f.ctx, { name: 'Snack Cart', mesh, pos: p, r: 0.95, h: 1.3, hp: f.maxHp * 0.022, level: f.level, faction: 'kitchen', hc: 'produce', onDeath: () => { l.splice(l.indexOf(c), 1); f.ctx.vfx.burst(p.clone().setY(p.y + 1), { count: 26, color: 0xd89a52, speed: 6, size: 0.16, life: 0.8, gravity: 13 }); f.ctx.audio.sfx('crash', { pos: p }); if (Math.random() < 0.6) f.say(pick(['Hey! I was EATING that!', 'Do you MIND?', 'Rude. So rude.']), 2.4); } });
    l.push(c);
  }
  f.finals.push(() => { for (const c of [...l]) c.remove(); l.length = 0; });
}
function* rain(f: Foe, n: number, gap: number, mult = 0.75): Script {
  for (let i = 0; i < n; i++) {
    f.bg(drop(f, near(f, i % 2 ? 4 : 0.4, 0.5), 2.3, 1.15 * tempo(f), mult, 'heat', dropMesh(), { color: 0xff5a20, land: (p) => { if (f.alive && Math.random() < 0.5) f.host.hazards.add({ kind: 'chili', pos: p, r: 1.7, life: 5, src: f, hit: f.hit(0.1, 'heat', { stagger: 0, kb: 0, status: 0.2, kind: 'hazard' }) }); } }));
    yield* wait(f, gap);
  }
}
function summon(f: Foe, n: number) {
  const kinds = f.level < 8 ? ['grillbot'] as const : f.mem.phase > 2 ? ['grillbot', 'bomber', 'skewerhound'] as const : ['grillbot', 'bomber', 'grillbot'] as const;
  const have = f.host.list.filter((o) => o.alive && o.tag === ADD).length;
  ringSpots(f, Math.max(0, Math.min(n, 3 - have)), f.arena!.r * 0.7).forEach((p, i) => { const a = f.host.spawn(kinds[i % kinds.length], p, { level: f.level, tag: ADD, alerted: true, leash: 99 }); a.maxHp *= 0.6; a.hp = a.maxHp; a.power *= 0.6; f.ctx.vfx.ring(p, 1.6, 0xff8a3a, 0.5); });
}
/** Invincible and hovering until every glowing jar is smashed. */
function* sauceShield(f: Foe, n: number): Script {
  const c = f.ctx, l: Jar[] = [], sh = shell(f, 0xff8a2a, f.height * 0.72);
  jars.set(f, l);
  f.invulnerable = true; f.armored = true; f.halt();
  f.view.play('castLong', { loop: true }); f.sfx('roar'); c.vfx.shake(0.5, 0.5); c.vfx.ring(f.pos.clone(), 9, 0xff9a2e, 0.6);
  f.slash(6, 7, f.hit(0.1, 'blunt', { stagger: 30, kb: 14 }));
  for (const p of ringSpots(f, n, Math.min(13, f.arena!.r * 0.6), 3)) {
    const j = makeTarget(c, { name: 'Sauce Jar', mesh: P.sauceJar(), pos: p, r: 0.55, h: 1.25, hp: f.maxHp * 0.014, level: f.level, faction: 'kitchen', hc: 'armor', onDeath: () => {
      l.splice(l.indexOf(j), 1); const q = p.clone().setY(p.y + 0.8); c.vfx.explosion(q, 2, 0xff7a24); c.vfx.bolt(q, f.at(0, f.height * 0.6), 0xffb347); c.audio.sfx('shatter', { pos: p }); c.vfx.text(q, l.length ? `JAR SMASHED · ${l.length} LEFT` : 'LAST JAR!', '#ffd24d'); } });
    l.push(j);
  }
  c.ui.banner('SAUCE SHIELD', `Smash all ${n} glowing jars`, 'danger');
  if (!f.mem.shieldTip) { f.mem.shieldTip = 1; c.ui.subtitle('Kingger', 'His shield is powered by those glowing sauce jars! Smash every one before he finishes marinating!', 5); } else f.say(pick(["You can't tenderize what's still marinating!", 'Sauce shield! Good luck, bacon.', 'I am UNTOUCHABLE. And delicious.']), 3);
  const life = 26; let t = 0, r = 1.5, b = 0, ok = false;
  const y0 = f.pos.y; f.noGravity = true; f.vel.set(0, 0, 0);
  try {
    while (t < life && l.length) {
      t += f.dt; sh.update(f.dt); f.face(3); f.vel.set(0, 0, 0);
      f.pos.y = y0 + Math.min(1.2, t * 1.5) + Math.sin(t * 2.4) * 0.18;
      if ((r -= f.dt) <= 0) { r = 1.7 * tempo(f); f.bg(rain(f, 1 + (f.mem.phase > 2 ? 1 : 0), 0.3)); }
      if ((b -= f.dt) <= 0) { b = 0.5; for (const j of l) c.vfx.bolt(j.pos.clone().setY(j.pos.y + 1.1), f.at(0, f.height * 0.55), 0xff9a3a); }
      c.ui.bar('marinade', { label: 'Marinating', value: t, max: life, color: '#ff8a2a' });
      yield;
    }
    ok = l.length === 0;
  } finally {
    sh.remove(); c.ui.bar('marinade', null); for (const j of [...l]) j.remove(); l.length = 0;
    f.invulnerable = false; f.noGravity = false; f.pos.y = y0;
  }
  if (ok) {
    c.ui.banner('SHIELD SHATTERED', 'He is wide open: unload!', 'quest'); c.vfx.explosion(f.at(0, 2), 4, 0xffc84a); c.hitStop(0.14); f.sfx('shatter');
    f.say(pick(['My marinade! That took HOURS!', 'Not the chili oil!', 'You broke my sauce… you MONSTER.']), 3);
    yield* dazed(f, 4.5, 'EXPOSED', 1.35);
  } else {
    f.cx.heal(f, f.maxHp * 0.1); f.shout('+ WELL FED', '#8be28b'); f.say(pick(['Mmm. Perfectly marinated.', 'Sauce absorbed. I feel DELICIOUS.']), 3); f.bg(shockwave(f, 20, 17, 0.9)); f.sfx('slam'); yield* wait(f, 1);
  }
}
const brain = plan({
  near: 2.6, speed: 5.2, gap: [0.55, 1.2],
  *intro(f) {
    setCarts(f); f.cds = { snack: 20, rain: 9, spin: 14, guard: 8, call: 14, dash: 5 };
    f.view.play('taunt'); f.say(pick(['Do I smell… pork belly? Grillbots, light the coals!', 'You again. Good. I skipped breakfast. And second breakfast.', "Kenji! You're just in time. To be lunch."]), 4); f.sfx('roar'); yield* wait(f, 1.8, () => f.face(4));
  },
  *phase(f, p) {
    f.say(p === 2 ? pick(['Fine. FINE. I was SAVING this sauce!', 'This is taking too long. I have a reservation. With YOU.']) : 'No. NO! I am NOT trying the tofu!', 3.5);
    yield* sauceShield(f, p === 2 ? 3 : 4);
    if (p === 3) {
      f.mem.rage = 1; f.shout('HANGRY!', '#ff4a2a'); f.sfx('roar'); f.view.play('taunt'); f.view.tint(0xff3a1a, 0.25); f.ctx.vfx.ring(f.pos.clone(), 7, 0xff4a1a, 0.6); yield* wait(f, 1);
      if (f.mem.court) f.bg(phone(f));
    } else summon(f, 2);
  },
  moves: [
    { id: 'swipe', min: 0, max: 4, cd: 1.6, token: 'free', weight: 4, *run(f) {
      const k = tempo(f); yield* melee(f, { anim: 'atk2H_slice', wind: 0.62 * k, r: 3.4, arc: 2.3, mult: 0.85, type: 'pierce', lunge: 1.6, recover: 0, track: 6 }); yield* melee(f, { anim: 'atk2H_slice', wind: 0.5 * k, r: 3.4, arc: 2.3, mult: 0.85, type: 'pierce', lunge: 1.8, recover: f.mem.phase > 1 ? 0 : 0.6, track: 6 });
      if (f.mem.phase > 1) yield* melee(f, { anim: 'atk2H_stab', wind: 0.7 * k, r: 5, arc: 0.7, mult: 1.25, type: 'pierce', lunge: 2.6, stagger: 40, kb: 10, recover: 0.8 });
    } },
    { id: 'slam', min: 4, max: 20, cd: 6, token: 'free', weight: 2, *run(f) {
      for (let i = 0, n = f.mem.rage ? 2 : 1; i < n; i++) { const k = tempo(f); f.halt(); f.view.play('crouch', { loop: true }); const to = near(f, 0, 0.45); f.tele({ kind: 'circle', pos: to, radius: 3.6 }, 1.35 * k); yield* wait(f, 0.55 * k, () => f.face(8)); f.sfx('jump'); f.view.play('atk1H_jumpChop', { speed: 0.9 }); yield* leap(f, to, 0.8 * k, 6); f.slash(3.6, 7, f.hit(1.35, 'blunt', { stagger: 50, kb: 11 })); f.sfx('slam'); f.ctx.vfx.shake(0.6, 0.4); f.ctx.vfx.dust(f.pos.clone(), 20); f.bg(shockwave(f, 14, 15, 0.75)); yield* wait(f, 0.35); }
      yield* wait(f, 0.8);
    } },
    { id: 'chopsticks', min: 5.5, max: 30, cd: 4.5, token: 'free', weight: 2, *run(f) {
      const vol = f.mem.phase + 1, n = 1 + f.mem.phase * 2; f.halt();
      for (let v = 0; v < vol; v++) { const w = (v ? 0.38 : 0.65) * tempo(f); f.swing('throw', w); yield* wait(f, w, () => f.face(8)); for (let i = 0; i < n; i++) f.shoot(f.at(1, f.height * 0.6), aimed(f, 26), 26, f.hit(0.5, 'pierce', { stagger: 10 }), { mesh: pool(f, 'chop', P.shotChopstick), spread: (i - (n - 1) / 2) * 0.16 }); f.sfx('throw'); }
      yield* wait(f, 0.45);
    } },
    { id: 'dash', min: 6, max: 28, cd: 9, token: 'free', weight: 1.6, *run(f) {
      const k = tempo(f); f.halt(); f.view.play('combatIdle2H', { loop: true }); f.sfx('roar'); f.shout('CHARGE!', '#ff7a4a'); let y = 0; yield* wait(f, 0.55 * k, () => f.face(8)); y = f.yawTo(f.lead(0.25)); f.yaw = y; f.tele({ kind: 'line', pos: f.pos, radius: 1.7, length: 26, yaw: y }, 0.42 * k); yield* wait(f, 0.42 * k);
      f.armored = true; f.accel = 30; f.view.stop(); const seen = new Set<number>(), last = f.pos.clone(); let t = 0, crash = false;
      try { while (t < 1.15) { f.go(y, 27); f.slash(1.6, 2.6, f.hit(1.3, 'blunt', { stagger: 55, kb: 15 }), { fwd: 0.9, once: seen }); f.ctx.vfx.dust(f.pos.clone(), 2); last.copy(f.pos); yield; t += f.dt; if (t > 0.18 && f.dt > 0 && Math.hypot(f.pos.x - last.x, f.pos.z - last.z) < 27 * f.dt * 0.35) { crash = true; break; } } } finally { f.accel = 9; f.armored = false; }
      f.halt();
      if (crash) { f.sfx('slam'); f.ctx.vfx.shake(0.8, 0.5); f.ctx.vfx.explosion(f.at(1, 1.5), 2, 0xffd23f); f.cx.deal(f, { damage: { true: f.maxHp * 0.02 }, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, dir: f.fwd().negate(), point: f.at(1, 1.5), source: null, kind: 'hazard' }); yield* dazed(f, 2.8, 'CRASH!', 1.3); } else yield* wait(f, 0.9);
    } },
    { id: 'guard', min: 0, max: 8, cd: 12, token: 'free', weight: 1.4, *run(f) {
      f.view.attach('handL', P.wokShield()); f.mem.guard = 110 + f.level * 3; f.shout('WOK GUARD!', '#a8d8ff'); f.sfx('clang'); f.view.play('block', { loop: true });
      if (!f.mem.guardTip) { f.mem.guardTip = 1; f.ctx.ui.subtitle('Rickley', "He's hidin' behind that wok! Roll round behind him, or crack it with somethin' heavy!", 4.5); }
      try { yield* wait(f, 3, () => { f.face(1.4); f.go(f.yaw, 1.2); }); } finally { f.mem.guard = 0; f.view.attach('handL', P.chopsticks()); }
      if (f.mem.cracked) { f.mem.cracked = 0; yield* dazed(f, 2.6, 'WOK CRACKED', 1.3); return; }
      yield* melee(f, { anim: 'punch', wind: 0.4 * tempo(f), r: 3, arc: 1.8, mult: 0.9, type: 'blunt', stagger: 45, kb: 13, lunge: 2.4 });
    } },
    { id: 'spin', min: 0, max: 12, cd: 17, token: 'free', weight: 1.3, when: (f) => f.mem.phase > 1, *run(f) {
      f.halt(); f.view.play('atk2H_spin', { speed: 0.5 }); f.shout('SIZZLE SPIN!', '#ff7a4a'); f.sfx('roar'); f.tele({ kind: 'circle', pos: f.pos, radius: 4 }, 0.9 * tempo(f)); yield* wait(f, 0.9 * tempo(f), () => f.face(5));
      if (!f.mem.spinTip) { f.mem.spinTip = 1; f.ctx.ui.subtitle('Kingger', "Do NOT touch him while he spins. Keep your distance and he'll get dizzy.", 4); }
      f.invulnerable = true; f.view.play('atk2H_spinLoop', { loop: true, speed: 1.8 }); let n = 0, e = 0;
      try { yield* wait(f, 3, () => { const y = f.target ? f.yawTo(f.target.pos) : f.yaw; f.turn(y, 2.4); f.go(f.yaw, 7.4); if ((n -= f.dt) <= 0) { n = 0.4; f.sfx('swing'); f.slash(3.3, 7, f.hit(0.7, 'slash', { stagger: 30, kb: 12 })); } if ((e -= f.dt) <= 0) { e = 0.06; f.ctx.vfx.burst(f.at(rand(-1.6, 1.6), rand(0.5, 2.6), rand(-1.6, 1.6)), { count: 3, color: 0xff8a2e, speed: 7, size: 0.1, life: 0.35 }); } }); } finally { f.invulnerable = false; f.view.stop(); }
      yield* dazed(f, 2.2, 'DIZZY!', 1.25);
    } },
    { id: 'rain', min: 3, max: 40, cd: 13, token: 'free', *run(f) { f.halt(); f.view.play('castRaise', { speed: 0.7 }); f.shout('SOY SAUCE RAIN!', '#ff7a4a'); f.sfx('roar'); yield* wait(f, 0.5); f.bg(rain(f, 5 + f.mem.phase * 2, 0.3)); yield* wait(f, 1.1); } },
    { id: 'call', min: 0, max: 40, cd: 24, token: 'free', when: (f) => f.host.list.filter((o) => o.alive && o.tag === ADD).length < 2, *run(f) { f.halt(); f.view.play('summon'); f.say(pick(['Kitchen brigade, ORDER UP!', 'Sous-chefs, tenderize that pork!', 'Turn up the heat! Not a single hog leaves!', 'Bring the skewers, the sauce, AND the mallet!']), 2.8); yield* wait(f, 0.8); summon(f, 1 + f.mem.phase); yield* wait(f, 0.5); } },
    { id: 'snack', min: 2, max: 60, cd: 26, token: 'free', weight: 2, when: (f) => f.hp < f.maxHp * 0.9 && !!carts.get(f)?.length, *run(f) {
      const l = carts.get(f)!, c = l.reduce((a, b) => (b.pos.distanceTo(f.pos) < a.pos.distanceTo(f.pos) ? b : a));
      f.say(pick(["Ooh, a snack cart! Don't mind if I do.", 'Snack break. Come to papa.', 'Fighting on an empty stomach? Never.']), 2.6); let t = 0;
      while (c.alive && t < 6 && Math.hypot(c.pos.x - f.pos.x, c.pos.z - f.pos.z) > f.radius + 1.35) { f.turn(f.yawTo(c.pos), 8); f.go(f.probe(f.yawTo(c.pos), 1), 7.5); yield; t += f.dt; }
      f.halt(); if (!c.alive) return;
      f.ctx.ui.subtitle('Rickley', pick(["He's in the snacks! Stop 'im, Kenji!", 'Hit him now, while his mouth is full!']), 2.5); f.view.play('eat', { loop: true }); const h0 = f.hp; let ate = 0, n = 0; f.armored = true;
      while (ate < 5 && c.alive) { f.turn(f.yawTo(c.pos), 8); ate += f.dt; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.016 * f.dt); f.mem.eaten = (f.mem.eaten ?? 0) + f.maxHp * 0.016 * f.dt; if ((n -= f.dt) <= 0) { n = 0.35; f.sfx('chomp'); f.ctx.vfx.burst(f.at(1, f.height * 0.8), { count: 5, color: 0xd89a52, speed: 3, size: 0.1, life: 0.5, gravity: 10 }); } if (h0 + f.maxHp * 0.016 * ate - f.hp > f.maxHp * 0.03) { f.armored = false; f.view.stop(); f.shout('INTERRUPTED', '#ffe08a'); f.say(pick(['I am TRYING to EAT!', '*cough* …wrong pipe…']), 2.2); yield* dazed(f, 2, 'CHOKING', 1.2); return; } yield; }
      f.view.stop(); if (c.alive) { c.remove(); l.splice(l.indexOf(c), 1); f.say(pick(['*BURP* …needs salt.', 'Delicious. Now for the protein.', 'A fine side dish. Where is my main?']), 2.5); }
    } },
  ],
});
/** Phase three in Puyallup: backup arrives. */
function* phone(f: Foe): Script {
  yield* wait(f, 2);
  f.say("*dials* Earwhen? It's me. Bring the cream cannon. The BIG one.", 3.2); yield* wait(f, 3.6);
  f.ctx.ui.subtitle('Earwhen', 'Did somebody say… DINNER?', 3); f.ctx.audio.sfx('roar', { pos: f.pos }); yield* wait(f, 1.4);
  const p = near(f, 9, 0), e = f.host.spawn('boss_earwhen', p, { level: f.level, tag: ADD, leash: 999 });
  e.maxHp *= 0.45; e.hp = e.maxHp; e.power *= 0.8; e.arena = f.arena; e.mem.duo = 1; e.pos.y += 14; e.grounded = false; f.ctx.ui.banner('EARWHEN JOINS THE TABLE', 'Dinner for two', 'boss'); f.ctx.audio.music('earwhen');
  f.cx.telegraph({ kind: 'circle', pos: p, radius: 4 }, 1);
  yield* wait(f, 6); f.ctx.ui.subtitle('Kingger', 'The tickling is coming… The tickling of Earwhen!!!', 3.4);
  while (e.alive) yield;
  yield* wait(f, 1.5); if (f.alive) f.say('EARWHEN! …Fine. I will eat you MYSELF!', 3);
}
/** The lunch bell. Whatever he is doing, he stops and looks at the door. */
export function ring(e: unknown): void {
  const f = e as Foe;
  f.invulnerable = false; f.noGravity = false;
  if (f.hp < f.maxHp * 0.36) f.mem.rung = 1;
  f.start((function* (): Script {
    f.view.stop(); f.say(pick(['…Is it twelve?', 'Was that the bell? Are they… is somebody coming?', "I'll just wait a minute. They're only late."]), 4);
    f.ctx.ui.banner("TWELVE O'CLOCK", 'He has stopped to look at the door', 'quest');
    yield* dazed(f, 6.5, 'WAITING…', 1.6);
  })(), 'bell');
}
export const boss_allen: KindDef = {
  name: 'Allen B. Hwang', faction: 'kitchen', hc: 'flesh', hp: 5200, armor: 90, dmg: 12, poise: 210, mass: 0.93, walk: 2, run: 5.2, range: 2.6, sight: 99, cone: 7, hearing: 99, scale: 1.9, stance: 'combat2H',
  view: (c: Ctx): ActorView => { const v = c.chars.create('allen'); v.attach('handR', P.giantFork()); v.attach('handL', P.chopsticks()); return v; },
  moves: [], brain,
  preHit(f, h) {
    if (f.mem.guard > 0 && h.kind !== 'status' && h.kind !== 'hazard') {
      const fr = -(h.dir.x * Math.sin(f.yaw) + h.dir.z * Math.cos(f.yaw));
      if (fr > 0.2) { f.mem.guard -= h.stagger; f.sfx('clang'); f.ctx.vfx.burst(f.at(1.2, 1.8), { count: 8, color: 0xffe0a0, speed: 6, size: 0.07, life: 0.3 }); if (f.mem.guard <= 0) { f.mem.cracked = 1; f.start((function* () { f.view.attach('handL', P.chopsticks()); f.mem.cracked = 0; yield* dazed(f, 2.6, 'WOK CRACKED', 1.3); })(), 'cracked'); } const d: typeof h.damage = {}; for (const k in h.damage) d[k as 'blunt'] = h.damage[k as 'blunt']! * 0.1; return { ...h, damage: d, stagger: 0, knockback: 0 }; }
    }
    return h;
  },
  onDie: (f) => bossDown(f, pick(["Fine… FINE! I'll… I'll try the tofu.", 'I need… a nap. And a menu.']), 'ALLEN IS FULL OF REGRET'),
};
