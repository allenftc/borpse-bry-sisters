import * as THREE from 'three';
import { createEnemyView } from '../chars/creatures';
import type { ActorView, CharId, Ctx, EnemyKind } from '../core/types';
import { leap, melee, pick, rand, wait, type Foe, type KindDef, type Script } from './foe';
import * as P from './props';

const own = (kind: EnemyKind) => (_c: Ctx, seed: number): ActorView => createEnemyView(kind, { seed });
const person = (id: CharId, dress: (v: ActorView) => void) => (c: Ctx, seed: number): ActorView => { const v = c.chars.create(id, { seed, lod: true }); dress(v); return v; };
const V = () => new THREE.Vector3();
const chest = (f: Foe) => { const t = f.target!; return new THREE.Vector3(t.pos.x, t.pos.y + t.height * 0.55, t.pos.z); };
/** Aim point with some lead. */
const aimed = (f: Foe, speed: number, k = 0.7) => { const t = f.target; if (!t) return f.at(8, 1); const d = f.pos.distanceTo(t.pos); return f.lead((d / speed) * k).setY(t.pos.y + t.height * 0.55); };
const pool = (f: Foe, key: string, make: () => THREE.Object3D) => f.cx.projectiles?.mesh?.('foe:' + key, make) ?? make();
const boltShot = (o: { id: string; anim: Parameters<Foe['swing']>[0]; wind: number; speed: number; mult: number; type: Parameters<Foe['hit']>[1]; mesh: () => THREE.Object3D; n?: number; gap?: number; fan?: number; sfx?: string; up?: number; fwd?: number; status?: number; homing?: number; layer?: 'upper' }) => function* (f: Foe): Script {
  f.halt();
  for (let i = 0; i < (o.n ?? 1); i++) {
    f.swing(o.anim, i ? o.gap ?? 0.35 : o.wind, { layer: o.layer });
    if (!i) f.sfx('charge', { volume: 0.5 });
    yield* wait(f, i ? o.gap ?? 0.35 : o.wind, () => f.face(8));
    if (!f.target) return;
    const from = f.at(o.fwd ?? f.radius + 0.3, f.height * (o.up ?? 0.65)), fan = o.fan ?? 0, m = fan ? 3 : 1;
    for (let q = 0; q < m; q++) f.shoot(from, aimed(f, o.speed), o.speed, f.hit(o.mult, o.type, { stagger: 8, kb: 2, status: o.status }), { mesh: pool(f, o.id, o.mesh), spread: (q - (m - 1) / 2) * fan + rand(-0.02, 0.02), homing: o.homing });
    f.sfx(o.sfx ?? 'throw');
  }
  yield* wait(f, 0.45);
};

/* ── kitchen brigade ── */
const grillbot: KindDef = {
  name: 'Grillbot', faction: 'kitchen', hc: 'machine', hp: 55, armor: 20, dmg: 8, poise: 14, mass: 0.15, walk: 1.4, run: 4.6, view: own('grillbot'), seeds: 3, range: 1.6, sight: 24, cone: 2.2, hearing: 9, cry: 'clang',
  moves: [
    { id: 'chomp', min: 0, max: 2.6, cd: 1.8, token: 'melee', weight: 3, run: (f) => melee(f, { anim: 'atk1H_chop', wind: 0.55, r: 1.9, arc: 1.5, mult: 1, type: 'pierce', mix: { pierce: 0.7, heat: 0.3 }, lunge: 1.6, sfx: 'clang' }) },
    { id: 'embers', min: 3.5, max: 15, cd: 5.5, token: 'ranged', los: true, *run(f) {
      f.halt(); f.swing('throw', 0.8); f.sfx('sizzle'); const spots = [f.lead(0.8), f.lead(0.4).add(new THREE.Vector3(rand(-2, 2), 0, rand(-2, 2))), f.lead(1.1).add(new THREE.Vector3(rand(-3, 3), 0, rand(-3, 3)))];
      for (const s of spots) f.tele({ kind: 'circle', pos: s, radius: 1.3 }, 1.55, 0xff7a20);
      yield* wait(f, 0.8, () => f.face(6));
      for (const s of spots) f.lob(f.at(0.1, f.height * 0.8), s, 0.75, f.hit(0.55, 'heat', { stagger: 6, kb: 2, status: 0.35 }), { blast: 1.3, mesh: pool(f, 'ember', P.shotEmber) });
      f.sfx('throw'); yield* wait(f, 0.7);
    } },
    { id: 'whirl', min: 0, max: 3, cd: 8, token: 'melee', weight: 0.9, *run(f) {
      f.halt(); f.view.play('taunt'); f.tele({ kind: 'circle', pos: f.pos, radius: 2.3 }, 0.7); yield* wait(f, 0.7);
      f.view.play('atk2H_spinLoop', { loop: true }); let n = 0.0;
      yield* wait(f, 1.3, () => { f.face(3); f.go(f.yaw, 4.2); if ((n -= f.dt) <= 0) { n = 0.42; f.sfx('swing'); f.slash(1.9, 7, f.hit(0.5, 'blunt', { stagger: 8 })); } });
      f.view.stop(); f.halt(); yield* wait(f, 0.8);
    } },
  ],
};
const spitter: KindDef = {
  name: 'Sriracha Spitter', faction: 'kitchen', hc: 'machine', hp: 48, armor: 5, dmg: 8, poise: 12, mass: 0.12, walk: 1.3, run: 4, view: own('spitter'), range: 9.5, kite: 5.5, sight: 30, cone: 2.2, hearing: 9, cry: 'pop',
  moves: [
    { id: 'glob', min: 4, max: 20, cd: 2.6, token: 'ranged', los: true, weight: 2, *run(f) {
      f.halt(); f.swing('throw', 0.7); yield* wait(f, 0.45, () => f.face(8));
      const to = f.lead(0.7); f.tele({ kind: 'circle', pos: to, radius: 1.5 }, 1.1, 0xff4a1a);
      yield* wait(f, 0.25);
      const src = f; f.lob(f.at(0.5, f.height * 0.95), to, 0.85, f.hit(1, 'heat', { stagger: 10, status: 0.3 }), { blast: 1.5, mesh: pool(f, 'chili', P.shotChili), onLand: (p) => src.host.hazards.add({ kind: 'chili', pos: p, r: 1.6, life: 4.5, src, hit: src.hit(0.2, 'heat', { stagger: 0, kb: 0, status: 0.3, kind: 'hazard' }) }) });
      f.sfx('squirt'); yield* wait(f, 0.55);
    } },
    { id: 'rapid', min: 3, max: 13, cd: 7, token: 'ranged', los: true, run: boltShot({ id: 'chili2', anim: 'shoot1H', wind: 0.75, gap: 0.2, n: 4, speed: 17, mult: 0.42, type: 'heat', mesh: () => { const m = P.shotChili(); m.scale.setScalar(0.55); return m; }, sfx: 'squirt', up: 0.9 }) },
    { id: 'slam', min: 0, max: 1.8, cd: 4, token: 'melee', run: (f) => melee(f, { anim: 'headbutt', wind: 0.6, r: 1.8, arc: 7, mult: 0.9, type: 'blunt', kb: 8, color: 0xff4a1a }) },
  ],
};
const skewerhound: KindDef = {
  name: 'Skewer Hound', faction: 'kitchen', hc: 'machine', hp: 62, armor: 15, dmg: 10, poise: 14, mass: 0.18, walk: 1.8, run: 8, view: own('skewerhound'), range: 4.5, sight: 30, cone: 2.4, hearing: 14, cry: 'growl',
  moves: [
    { id: 'lance', min: 3, max: 13, cd: 4.2, token: 'melee', weight: 2, *run(f) {
      f.halt(); f.swing('atk2H_stab', 0.85); f.sfx('growl'); let off: (() => void) | null = null;
      yield* wait(f, 0.85, (u) => { if (u < 0.6) f.face(7); else if (!off) off = f.tele({ kind: 'line', pos: f.pos, radius: 0.9, length: 11, yaw: f.yaw }, 0.34); });
      f.sfx('dash'); f.armored = true; const seen = new Set<number>(); f.accel = 30;
      try { yield* wait(f, 0.5, () => { f.go(f.yaw, 21); f.slash(1.3, 2.4, f.hit(1.25, 'pierce', { stagger: 26, kb: 7 }), { fwd: 0.9, once: seen }); }); } finally { f.accel = 9; }
      f.halt(); f.armored = false; yield* wait(f, seen.size ? 0.5 : 1.0);
    } },
    { id: 'bite', min: 0, max: 2.2, cd: 1.5, token: 'melee', weight: 2, run: (f) => melee(f, { anim: 'headbutt', wind: 0.42, r: 1.7, arc: 1.3, mult: 0.8, type: 'slash', lunge: 1.4, recover: 0.25 }) },
    { id: 'hop', min: 0, max: 3.5, cd: 5, token: 'free', weight: 0.7, *run(f) { const s = pick([-1, 1]); f.view.play(s > 0 ? 'dodgeL' : 'dodgeR'); f.accel = 20; const y = f.yaw + Math.PI / 2 * s + 0.5 * s; try { yield* wait(f, 0.35, () => f.go(y, 11)); } finally { f.accel = 9; } f.halt(); yield* wait(f, 0.15); } },
  ],
};
const tenderizer: KindDef = {
  name: 'Tenderizer', faction: 'kitchen', hc: 'armor', hp: 260, armor: 90, dmg: 20, poise: 70, mass: 0.7, walk: 1.3, run: 3.5, view: own('tenderizer'), range: 2.3, sight: 24, cone: 2, hearing: 10, stance: 'combat2H', cry: 'roar',
  moves: [
    { id: 'smash', min: 0, max: 3.4, cd: 3, token: 'melee', weight: 2, run: (f) => melee(f, { anim: 'atk2H_chop', wind: 1.05, r: 2.1, arc: 1.2, mult: 1.35, type: 'blunt', stagger: 45, kb: 9, lunge: 1.2, recover: 0.9, armored: true, sfx: 'slam', fx: (q) => { q.ctx.vfx.ring(q.at(2), 2.6, 0xffb36a, 0.4); q.ctx.vfx.dust(q.at(2), 12); q.ctx.vfx.shake(0.3, 0.25); } }) },
    { id: 'sweep', min: 0, max: 3, cd: 5, token: 'melee', run: (f) => melee(f, { anim: 'atk2H_slice', wind: 0.9, r: 3.1, arc: 3.6, mult: 1, type: 'blunt', stagger: 30, kb: 12, recover: 0.7, armored: true }) },
    { id: 'quake', min: 4, max: 11, cd: 8, token: 'melee', *run(f) {
      f.halt(); f.armored = true; f.swing('atk2H_chop', 1.1); f.sfx('roar'); const len = 11; f.tele({ kind: 'line', pos: f.pos, radius: 1.5, length: len, yaw: f.yaw }, 1.1);
      yield* wait(f, 1.1); f.sfx('slam'); f.ctx.vfx.shake(0.35, 0.3); const seen = new Set<number>(), y = f.yaw, o = f.pos.clone();
      for (let i = 1; i <= 6; i++) { const p = new THREE.Vector3(o.x + Math.sin(y) * i * 1.8, o.y, o.z + Math.cos(y) * i * 1.8); p.y = f.ctx.physics.floorAt(p.x, p.z, o.y + 1).y; f.ctx.vfx.dust(p, 8); f.ctx.vfx.burst(p, { count: 10, color: 0x8a6a48, speed: 6, size: 0.16, life: 0.6, gravity: 16, up: 2 }); for (const t of f.cx.query(f, p, 1.5)) if (!seen.has(t.id) && t.pos.y < p.y + 0.8) { seen.add(t.id); f.strike(t, f.hit(1, 'blunt', { stagger: 35, kb: 8 })); } yield* wait(f, 0.07); }
      yield* wait(f, 0.9);
    } },
    { id: 'stomp', min: 0, max: 2.2, cd: 6, token: 'melee', weight: 0.7, run: (f) => melee(f, { anim: 'kick', wind: 0.6, r: 2.4, arc: 7, mult: 0.7, type: 'blunt', stagger: 20, kb: 10, armored: true, sfx: 'slam' }) },
  ],
};

const boom = (f: Foe, r: number, mult: number) => { f.cx.explode(f, f.at(0, 0.5), r, f.hit(mult, 'heat', { mix: { heat: 0.5, blunt: 0.5 }, stagger: 40, kb: 10, status: 0.4, kind: 'hazard' }), 0.5); f.sfx('explosion'); f.ctx.vfx.shake(0.4, 0.3); };
const bomber: KindDef = {
  name: 'Kettle Bomber', faction: 'kitchen', hc: 'machine', hp: 42, armor: 10, dmg: 15, poise: 10, mass: 0.1, walk: 1.6, run: 6.6, view: own('bomber'), range: 1, sight: 26, cone: 2.4, hearing: 12, cry: 'hiss',
  moves: [
    { id: 'fuse', min: 0, max: 2.6, cd: 2, token: 'free', weight: 2, *run(f) {
      f.armored = true; f.view.play('castLong', { loop: true }); f.sfx('hiss'); f.shout('TSSSS!', '#ff6a3a'); f.tele({ kind: 'circle', pos: f.pos, radius: 3.4 }, 1.25);
      yield* wait(f, 1.25, (u) => { if (u < 0.35) { f.face(4); f.go(f.yaw, 2.5); } else f.halt(); });
      boom(f, 3.4, 1.5); f.hp = 0;
      // going off counts as a defeat, so quests and loot still work
      f.invulnerable = false; f.cx.deal(f, { damage: { true: 1e6 }, critChance: 0, critMult: 1, statusChance: 0, stagger: 0, knockback: 0, dir: V().set(0, 1, 0), point: f.at(0, 0.5), source: null, kind: 'hazard', tags: ['quiet', 'selfdestruct'] });
    } },
    { id: 'lid', min: 5, max: 14, cd: 5, token: 'ranged', los: true, *run(f) { f.halt(); f.swing('throw', 0.7); yield* wait(f, 0.45, () => f.face(8)); const to = f.lead(0.6); f.tele({ kind: 'circle', pos: to, radius: 1.7 }, 1.05); yield* wait(f, 0.25); f.lob(f.at(0.3, 1.2), to, 0.8, f.hit(0.7, 'heat', { mix: { heat: 0.6, blunt: 0.4 }, stagger: 16, status: 0.3 }), { blast: 1.7, mesh: pool(f, 'meatball', P.shotMeatball) }); f.sfx('throw'); yield* wait(f, 0.6); } },
  ],
  onDie: (f) => { if (f.moveId === '' && f.react !== 'down') f.host.hazards.add({ kind: 'fire', pos: f.pos, r: 1.3, life: 3, src: f, hit: f.hit(0.15, 'heat', { stagger: 0, kb: 0, kind: 'hazard' }) }); },
};

/* ── kingdom of kebab ── */
const guardHit = { mix: { pierce: 0.8, heat: 0.2 } } as const;
const kebabGuard: KindDef = {
  name: 'Kebab Guard', faction: 'kebab', hc: 'flesh', hp: 92, armor: 45, dmg: 18, poise: 26, mass: 0.25, walk: 1.5, run: 5, range: 2.4, sight: 24, cone: 1.9, hearing: 8, guard: true, stance: 'combat', cry: 'guardAlert', seeds: 4,
  view: person('guard', (v) => { v.attach('handR', P.kebabSpear()); v.attach('handL', P.platter()); }),
  preHit(f, h) { // raised platter stops frontal hits until it is broken
    if (f.mem.block > 0 && h.kind !== 'status' && h.kind !== 'hazard') { const fr = -(h.dir.x * Math.sin(f.yaw) + h.dir.z * Math.cos(f.yaw)); if (fr > 0.3) { f.mem.block -= h.stagger; f.sfx('block'); f.ctx.vfx.burst(f.at(0.6, 1.1), { count: 6, color: 0xffe0a0, speed: 5, size: 0.06, life: 0.3 }); if (f.mem.block <= 0) { f.shout('GUARD BROKEN', '#ffe08a'); f.reactTo('stagger', 1.3); } const d: typeof h.damage = {}; for (const k in h.damage) d[k as 'blunt'] = h.damage[k as 'blunt']! * 0.15; return { ...h, damage: d, stagger: 0, knockback: h.knockback * 0.3 }; } }
    return h;
  },
  moves: [
    { id: 'stab', min: 0.5, max: 3.6, cd: 2.2, token: 'melee', weight: 3, run: (f) => melee(f, { anim: 'atk1H_stab', wind: 0.62, r: 3.1, arc: 0.7, mult: 1, type: 'pierce', ...guardHit, lunge: 1.5, stagger: 18 }) },
    { id: 'combo', min: 0, max: 2.4, cd: 4.5, token: 'melee', weight: 1.5, *run(f) { yield* melee(f, { anim: 'atk1H_sliceH', wind: 0.5, r: 2.6, arc: 2.2, mult: 0.75, type: 'slash', lunge: 0.8, recover: 0 }); yield* melee(f, { anim: 'atk1H_stab', wind: 0.42, r: 3, arc: 0.8, mult: 1, type: 'pierce', ...guardHit, lunge: 1.6, recover: 0.5 }); } },
    { id: 'shield', min: 1, max: 6, cd: 9, token: 'free', *run(f) { f.mem.block = 45 + f.level; f.view.play('block', { loop: true, layer: 'upper' }); try { yield* wait(f, rand(1.8, 2.8), () => { f.face(2.2); f.go(f.yaw, 1.4); }); } finally { f.mem.block = 0; f.view.stop(); } yield* melee(f, { anim: 'punch', wind: 0.35, r: 1.9, arc: 1.4, mult: 0.6, type: 'blunt', lunge: 2, stagger: 30, kb: 9 }); } },
    { id: 'hurl', min: 7, max: 18, cd: 8, token: 'ranged', los: true, run: boltShot({ id: 'skewer', anim: 'throw', wind: 0.8, speed: 21, mult: 0.9, type: 'pierce', mesh: P.shotSkewer }) },
  ],
};
const kebabArcher: KindDef = {
  name: 'Skewer Archer', faction: 'kebab', hc: 'flesh', hp: 66, armor: 20, dmg: 13, poise: 18, mass: 0.15, walk: 1.5, run: 4.8, range: 14, kite: 7, sight: 36, cone: 1.7, hearing: 8, guard: true, stance: 'aim', cry: 'guardAlert', seeds: 4,
  view: person('guardArcher', (v) => v.attach('handL', P.skewerBow())),
  moves: [
    { id: 'arrow', min: 3, max: 32, cd: 2.4, token: 'ranged', los: true, weight: 3, *run(f) { f.halt(); f.view.play('bowDraw', { layer: 'upper' }); f.sfx('bowDraw'); yield* wait(f, 0.75, () => f.face(8)); if (!f.target) return; f.view.play('bowRelease', { layer: 'upper' }); f.shoot(f.at(0.6, 1.45), aimed(f, 30, 0.8), 30, f.hit(1, 'pierce', { stagger: 12, mix: { pierce: 0.85, heat: 0.15 } }), { mesh: pool(f, 'skewer', P.shotSkewer) }); f.sfx('bow'); yield* wait(f, 0.5); } },
    { id: 'volley', min: 5, max: 28, cd: 10, token: 'ranged', los: true, *run(f) {
      f.halt(); f.view.play('bowDraw', { layer: 'upper', speed: 0.8 }); const at = f.lead(0.6); const spots = Array.from({ length: 5 }, (_, i) => new THREE.Vector3(at.x + (i ? rand(-3.2, 3.2) : 0), at.y, at.z + (i ? rand(-3.2, 3.2) : 0)));
      for (const s of spots) f.tele({ kind: 'circle', pos: s, radius: 1.1 }, 1.7, 0xffb02e); yield* wait(f, 0.8, () => f.face(6)); f.view.play('bowRelease', { layer: 'upper' }); f.sfx('bow');
      for (const s of spots) { const fl = 0.9 + rand(0, 0.15); f.lob(f.at(0.5, 1.7), s, fl, f.hit(0.7, 'pierce', { stagger: 12 }), { blast: 1.1, mesh: pool(f, 'skewer', P.shotSkewer) }); } yield* wait(f, 0.8);
    } },
    { id: 'kick', min: 0, max: 1.8, cd: 4, token: 'melee', run: (f) => melee(f, { anim: 'kick', wind: 0.42, r: 1.8, arc: 1.4, mult: 0.6, type: 'blunt', stagger: 26, kb: 11 }) },
  ],
};
const kebabCaptain: KindDef = {
  name: 'Skewer Captain', faction: 'kebab', hc: 'flesh', hp: 210, armor: 80, dmg: 21, poise: 55, mass: 0.4, walk: 1.6, run: 5.4, range: 2, sight: 28, cone: 2.1, hearing: 10, guard: true, stance: 'combat', cry: 'guardAlert', seeds: 3, scale: 1.06,
  view: person('guardCaptain', (v) => { v.attach('handR', P.kebabSabre()); v.attach('handL', P.platter()); }),
  moves: [
    { id: 'horn', min: 4, max: 40, cd: 26, token: 'free', weight: 6, when: (f) => (f.mem.horn ?? 0) < 2 && f.host.list.filter((o) => o.alive && o.alerted && o.def.guard && o.pos.distanceTo(f.pos) < 30).length < 4, *run(f) {
      f.halt(); f.view.play('castLong', { loop: true }); f.shout('CALLING GUARDS', '#ff7a4a'); f.sfx('horn'); yield* wait(f, 1.7, () => f.face(3)); f.mem.horn = (f.mem.horn ?? 0) + 1; f.view.stop();
      for (let i = 0; i < 2; i++) { let p = f.at(-12, 0.5, i ? 3 : -3); if (!f.ctx.physics.los(f.at(0, 1.2), p.clone().setY(p.y + 1))) p = f.at(-3, 0.3, i ? 2 : -2); const g = f.host.spawn(i ? 'kebabArcher' : 'kebabGuard', p, { level: f.level, tag: f.tag, alerted: true }); g.mem.reinforcement = 1; }
      f.ctx.ui.subtitle('Skewer Captain', pick(['Intruder! Bring the long skewers!', 'To me! He smells of bacon!', 'In the name of the King: lunch!']));
    } },
    { id: 'combo', min: 0, max: 2.6, cd: 3, token: 'melee', weight: 3, *run(f) { yield* melee(f, { anim: 'atk1H_sliceD', wind: 0.52, r: 2.4, arc: 2, mult: 0.8, type: 'slash', lunge: 1.2, recover: 0 }); yield* melee(f, { anim: 'atk1H_sliceH', wind: 0.4, r: 2.4, arc: 2.4, mult: 0.8, type: 'slash', lunge: 1.2, recover: 0 }); yield* melee(f, { anim: 'atk1H_chop', wind: 0.65, r: 2.6, arc: 1.3, mult: 1.4, type: 'slash', lunge: 1.8, stagger: 35, kb: 8, recover: 0.7, armored: true }); } },
    { id: 'pounce', min: 5, max: 12, cd: 7, token: 'melee', *run(f) { const to = f.lead(0.5); f.halt(); f.tele({ kind: 'circle', pos: to, radius: 2.4 }, 1.05); f.view.play('crouch', { loop: true }); yield* wait(f, 0.45, () => f.face(8)); f.swing('atk1H_jumpChop', 0.58); yield* leap(f, to, 0.6, 2.6); f.slash(2.4, 7, f.hit(1.2, 'slash', { stagger: 35, kb: 8 })); f.sfx('slam'); f.ctx.vfx.ring(f.pos.clone(), 2.6, 0xffc070, 0.35); yield* wait(f, 0.8); } },
    { id: 'bash', min: 0, max: 2, cd: 6, token: 'melee', run: (f) => melee(f, { anim: 'punch', wind: 0.4, r: 1.9, arc: 1.5, mult: 0.6, type: 'blunt', stagger: 40, kb: 12, lunge: 1.8 }) },
  ],
};
const tandoorGolem: KindDef = {
  name: 'Tandoor Golem', faction: 'kebab', hc: 'armor', hp: 420, armor: 130, dmg: 24, poise: 95, mass: 0.88, walk: 1.1, run: 2.8, view: own('tandoorGolem'), range: 2.8, sight: 26, cone: 2.2, hearing: 12, stance: 'combat2H', cry: 'roar',
  moves: [
    { id: 'pound', min: 0, max: 3.6, cd: 3.2, token: 'melee', weight: 2, run: (f) => melee(f, { anim: 'atk2H_chop', wind: 1.1, r: 3, arc: 1.6, mult: 1.2, type: 'blunt', stagger: 50, kb: 9, recover: 0.9, armored: true, sfx: 'slam', fx: (q) => { q.ctx.vfx.ring(q.at(2), 3.4, 0xff8a3a, 0.45); q.ctx.vfx.dust(q.at(2), 14); q.ctx.vfx.shake(0.4, 0.3); } }) },
    { id: 'breath', min: 1, max: 8, cd: 7, token: 'melee', *run(f) {
      f.halt(); f.armored = true; f.view.play('castLong', { loop: true }); f.sfx('roar'); f.tele({ kind: 'cone', pos: f.at(0.6), radius: 8.5, yaw: f.yaw, arc: 0.9 }, 0.95, 0xff6a1a); yield* wait(f, 0.95); f.sfx('flame'); let n = 0;
      yield* wait(f, 1.7, () => { f.face(0.5); if ((n -= f.dt) > 0) return; n = 0.2; f.slash(8.5, 0.85, f.hit(0.26, 'heat', { stagger: 5, kb: 1.5, status: 0.35 })); for (let i = 1; i < 6; i++) f.ctx.vfx.burst(f.at(1 + i * 1.3, 1.6 - i * 0.15, rand(-0.25, 0.25) * i), { count: 3, color: 0xff7a24, speed: 2.5, size: 0.35 + i * 0.08, life: 0.45, gravity: -3 }); });
      f.view.stop(); yield* wait(f, 1);
    } },
    { id: 'naan', min: 6, max: 22, cd: 6, token: 'ranged', los: true, *run(f) { f.halt(); const ts = [0, 1, 2].map((i) => f.lead(0.5 + i * 0.4).add(new THREE.Vector3(rand(-1.5, 1.5) * i, 0, rand(-1.5, 1.5) * i))); f.swing('throw', 0.9); for (const t of ts) f.tele({ kind: 'circle', pos: t, radius: 2 }, 1.9, 0xff8a3a); yield* wait(f, 0.9, () => f.face(3)); for (const t of ts) { const s = f; f.lob(f.at(1, f.height * 0.8), t, 1, f.hit(0.7, 'heat', { mix: { heat: 0.5, blunt: 0.5 }, stagger: 20, status: 0.4 }), { blast: 2, mesh: pool(f, 'ember2', () => { const m = P.shotEmber(); m.scale.setScalar(2.6); return m; }), onLand: (p) => s.host.hazards.add({ kind: 'fire', pos: p, r: 1.7, life: 4, src: s, hit: s.hit(0.12, 'heat', { stagger: 0, kb: 0, status: 0.25, kind: 'hazard' }) }) }); } f.sfx('throw'); yield* wait(f, 0.8); } },
  ],
};

/* ── orchard ── */
const rottenApple: KindDef = {
  name: 'Rotten Apple', faction: 'orchard', hc: 'produce', hp: 58, armor: 0, dmg: 9, poise: 15, mass: 0.2, walk: 1.5, run: 5.5, view: own('rottenApple'), seeds: 3, range: 2.5, sight: 22, cone: 3, hearing: 9, cry: 'squelch',
  moves: [
    { id: 'roll', min: 3, max: 13, cd: 4, token: 'melee', weight: 2, *run(f) { f.halt(); f.view.play('taunt', { speed: 1.5 }); f.tele({ kind: 'line', pos: f.pos, radius: 0.9, length: 12, yaw: f.yawTo(f.lead(0.5)) }, 0.75, 0xa8c23a); const y = f.yawTo(f.lead(0.5)); yield* wait(f, 0.75, () => f.turn(y, 9)); f.view.play('atk2H_spinLoop', { loop: true }); const seen = new Set<number>(); f.accel = 20; try { yield* wait(f, 0.95, () => { f.go(f.yaw, 13); f.slash(1, 7, f.hit(1.1, 'blunt', { stagger: 24, kb: 9 }), { once: seen }); }); } finally { f.accel = 9; f.view.stop(); } f.halt(); yield* wait(f, 0.9); } },
    { id: 'bite', min: 0, max: 2.2, cd: 1.7, token: 'melee', weight: 2, run: (f) => melee(f, { anim: 'headbutt', wind: 0.5, r: 1.8, arc: 1.4, mult: 1, type: 'pierce', mix: { pierce: 0.6, toxin: 0.4 }, lunge: 1.5, status: 0.25, sfx: 'chomp' }) },
    { id: 'seeds', min: 4, max: 14, cd: 6, token: 'ranged', los: true, run: boltShot({ id: 'seed', anim: 'throw', wind: 0.6, speed: 19, mult: 0.4, type: 'toxin', mesh: () => { const m = P.shotApple(); m.scale.setScalar(0.5); return m; }, n: 3, gap: 0.2, sfx: 'spit', status: 0.25 }) },
  ],
  onDie: (f) => { f.ctx.vfx.burst(f.at(0, 0.6), { count: 30, color: 0xb0843a, speed: 6, size: 0.16, life: 0.7, gravity: 14 }); f.host.hazards.add({ kind: 'acid', pos: f.pos, r: 1.5, life: 4, src: f, hit: f.hit(0.18, 'toxin', { stagger: 0, kb: 0, status: 0.3, kind: 'hazard' }) }); f.sfx('splat'); },
};
const codlingDrone: KindDef = {
  name: 'Codling Drone', faction: 'orchard', hc: 'machine', hp: 40, armor: 0, dmg: 8, poise: 9, mass: 0.05, walk: 2.5, run: 6.5, view: own('codlingDrone'), range: 7, kite: 3.5, sight: 30, cone: 3.4, hearing: 12, fly: 2.3, cry: 'buzz',
  moves: [
    { id: 'dive', min: 2, max: 12, cd: 4, token: 'melee', weight: 1.6, *run(f) { f.halt(); f.view.play('taunt', { speed: 1.4 }); f.sfx('buzz'); yield* wait(f, 0.6, () => { f.face(9); f.hover = 3.2; }); const to = f.lead(0.35), seen = new Set<number>(); f.tele({ kind: 'circle', pos: to, radius: 1.3 }, 0.5); yield* wait(f, 0.15); f.view.play('atk1H_stab'); f.accel = 20; try { const y = f.yawTo(to); yield* wait(f, 0.6, (u) => { f.hover = u < 0.6 ? 0.5 : 1.6; f.go(y, 15); f.slash(1.1, 7, f.hit(1.1, 'pierce', { stagger: 16 }), { once: seen }); }); } finally { f.accel = 9; } f.hover = 2.3; yield* wait(f, 0.6); } },
    { id: 'zap', min: 3, max: 16, cd: 3, token: 'ranged', los: true, weight: 2, run: boltShot({ id: 'pixel', anim: 'shoot1H', wind: 0.55, speed: 20, mult: 0.55, type: 'toxin', mesh: P.shotSpore, n: 2, gap: 0.3, sfx: 'zap', up: 0.3, status: 0.2 }) },
    { id: 'dust', min: 0, max: 8, cd: 11, token: 'free', *run(f) { f.view.play('castRaise'); const s = f; yield* wait(f, 0.5, () => f.face()); for (let i = 0; i < 3; i++) { const p = f.lead(0.3 * i); s.host.hazards.add({ kind: 'spore', pos: p, r: 1.8, life: 5, src: s, hit: s.hit(0.2, 'gas', { stagger: 0, kb: 0, status: 0.2, kind: 'hazard' }) }); yield* wait(f, 0.3, () => { f.face(); f.go(f.yaw + 1.5, 5); }); } } },
  ],
};
const scarecrow: KindDef = {
  name: 'Scarecrow', faction: 'orchard', hc: 'produce', hp: 115, armor: 10, dmg: 13, poise: 30, mass: 0.2, walk: 1.2, run: 4.6, view: own('scarecrow'), seeds: 2, range: 2, sight: 20, cone: 2, hearing: 7, cry: 'creak',
  moves: [
    { id: 'rake', min: 0, max: 3, cd: 2.6, token: 'melee', weight: 3, *run(f) { yield* melee(f, { anim: 'atk2H_slice', wind: 0.65, r: 2.6, arc: 2.4, mult: 0.9, type: 'slash', lunge: 1, recover: 0 }); if (Math.random() < 0.6) yield* melee(f, { anim: 'atk2H_chop', wind: 0.55, r: 2.9, arc: 1, mult: 1.2, type: 'slash', lunge: 1.6, stagger: 26, recover: 0.6 }); } },
    { id: 'fright', min: 0, max: 6, cd: 12, token: 'free', *run(f) { f.halt(); f.view.play('castRaise', { speed: 0.9 }); f.tele({ kind: 'circle', pos: f.pos, radius: 5.5 }, 0.9, 0x9a6ad0); f.sfx('creak'); yield* wait(f, 0.9); f.sfx('scream'); f.ctx.vfx.ring(f.pos.clone(), 5.5, 0xb08ae0, 0.5); f.slash(5.5, 7, f.hit(0.6, 'cold', { stagger: 30, kb: 9, status: 1 })); yield* wait(f, 0.8); } },
    { id: 'crows', min: 6, max: 20, cd: 7, token: 'ranged', los: true, run: boltShot({ id: 'straw', anim: 'throw', wind: 0.7, speed: 15, mult: 0.45, type: 'slash', mesh: P.shotFeather, fan: 0.22, n: 2, gap: 0.45, homing: 1.2 }) },
    { id: 'vanish', min: 3, max: 14, cd: 13, token: 'free', weight: 0.8, *run(f) { f.halt(); f.ctx.vfx.burst(f.at(0, 1.2), { count: 26, color: 0xcaa24a, speed: 3.5, size: 0.14, life: 0.9, gravity: 3 }); f.view.setOpacity(0); f.invulnerable = true; try { yield* wait(f, 0.55); const t = f.target; if (t) { const b = t.yaw + Math.PI, x = t.pos.x + Math.sin(b) * 2.6, z = t.pos.z + Math.cos(b) * 2.6, fl = f.ctx.physics.floorAt(x, z, t.pos.y + 1); if (Math.abs(fl.y - t.pos.y) < 1.5) f.pos.set(x, fl.y, z); f.yaw = f.yawTo(t.pos); } } finally { f.invulnerable = false; f.view.setOpacity(1); } f.ctx.vfx.burst(f.at(0, 1.2), { count: 18, color: 0xcaa24a, speed: 2.5, size: 0.14, life: 0.7, gravity: 3 }); yield* melee(f, { anim: 'atk2H_chop', wind: 0.6, r: 2.6, arc: 1.4, mult: 1.1, type: 'slash', lunge: 1 }); } },
  ],
};

/* ── wild things ── */
const mushling: KindDef = {
  name: 'Mushling', faction: 'wild', hc: 'produce', hp: 42, armor: 0, dmg: 7, poise: 10, mass: 0.08, walk: 1.2, run: 4.4, view: own('mushling'), seeds: 3, range: 2, sight: 17, cone: 2.6, hearing: 8, cry: 'squeak',
  moves: [
    { id: 'bonk', min: 0, max: 2.4, cd: 2, token: 'melee', weight: 2, *run(f) { const to = f.lead(0.25); f.halt(); f.swing('headbutt', 0.5); f.tele({ kind: 'circle', pos: to, radius: 1.1 }, 0.8); yield* wait(f, 0.45, () => f.face(8)); yield* leap(f, to, 0.35, 1.1); f.slash(1.2, 7, f.hit(1, 'blunt', { stagger: 14, kb: 5 })); f.sfx('bonk'); yield* wait(f, 0.55); } },
    { id: 'spores', min: 2, max: 12, cd: 5.5, token: 'ranged', los: true, *run(f) { f.halt(); f.swing('cast', 0.7); const to = f.lead(0.5), s = f; f.tele({ kind: 'circle', pos: to, radius: 1.7 }, 1.45, 0xb090e0); yield* wait(f, 0.7, () => f.face()); f.lob(f.at(0.2, 1), to, 0.75, f.hit(0.5, 'toxin', { stagger: 4, status: 0.4 }), { blast: 1.6, mesh: pool(f, 'spore', P.shotSpore), onLand: (p) => s.host.hazards.add({ kind: 'spore', pos: p, r: 1.7, life: 4, src: s, hit: s.hit(0.22, 'toxin', { stagger: 0, kb: 0, status: 0.25, kind: 'hazard' }) }) }); f.sfx('puff'); yield* wait(f, 0.5); } },
    { id: 'burrow', min: 0, max: 5, cd: 10, token: 'free', weight: 0.7, when: (f) => f.hp < f.maxHp * 0.6, *run(f) { f.halt(); f.view.play('crouch', { loop: true }); f.invulnerable = true; try { yield* wait(f, 0.5); const a = rand(0, 6.28), p = f.at(0).add(new THREE.Vector3(Math.sin(a) * 5, 0, Math.cos(a) * 5)); f.ctx.vfx.dust(f.pos.clone(), 10); if (f.ctx.physics.los(f.at(0, 0.6), p.clone().setY(p.y + 0.6))) { f.pos.x = p.x; f.pos.z = p.z; f.pos.y = f.ctx.physics.floorAt(p.x, p.z, p.y + 1).y; } f.ctx.vfx.dust(f.pos.clone(), 10); } finally { f.invulnerable = false; f.view.stop(); } } },
  ],
  onDie: (f) => f.ctx.vfx.burst(f.at(0, 0.5), { count: 18, color: 0xc6a8e8, speed: 2, size: 0.35, life: 1.1, gravity: -0.6 }),
};
const boar: KindDef = {
  name: 'Wild Boar', faction: 'wild', hc: 'flesh', hp: 105, armor: 20, dmg: 12, poise: 30, mass: 0.35, walk: 1.5, run: 6.8, view: own('boar'), range: 5, sight: 20, cone: 2.4, hearing: 12, cry: 'boar',
  moves: [
    { id: 'charge', min: 4, max: 17, cd: 4.5, token: 'melee', weight: 2, *run(f) {
      f.halt(); f.view.play('taunt'); f.sfx('boar'); yield* wait(f, 0.75, () => f.face(6)); const y = f.yawTo(f.lead(0.35)); f.yaw = y; f.tele({ kind: 'line', pos: f.pos, radius: 1, length: 15, yaw: y }, 0.3); yield* wait(f, 0.28); f.armored = true; f.accel = 14; const seen = new Set<number>(), last = f.pos.clone(); let hitWall = false;
      try { let t = 0; while (t < 1.25) { f.face(0.7); f.go(f.yaw, 14.5); f.slash(1, 2.6, f.hit(1.35, 'pierce', { stagger: 36, kb: 12 }), { fwd: 0.7, once: seen }); yield; t += f.dt; if (t > 0.3 && f.dt > 0 && last.distanceTo(f.pos) < 14.5 * f.dt * 0.25) { hitWall = true; break; } last.copy(f.pos); } } finally { f.accel = 9; f.armored = false; }
      f.halt(); if (hitWall) { f.sfx('slam'); f.ctx.vfx.shake(0.25, 0.2); f.shout('BONK', '#ffe08a'); f.reactTo('stagger', 1.8); } else yield* wait(f, 0.7);
    } },
    { id: 'gore', min: 0, max: 2.3, cd: 1.9, token: 'melee', weight: 2, run: (f) => melee(f, { anim: 'headbutt', wind: 0.48, r: 1.8, arc: 1.7, mult: 1, type: 'pierce', lunge: 1.2, kb: 7, stagger: 22 }) },
    { id: 'stomp', min: 0, max: 2.5, cd: 6, token: 'melee', run: (f) => melee(f, { anim: 'atk2H_chop', wind: 0.75, r: 2.4, arc: 7, mult: 0.8, type: 'blunt', stagger: 25, kb: 7, sfx: 'slam', fx: (q) => q.ctx.vfx.dust(q.at(0.5), 12) }) },
  ],
};
const guppyling: KindDef = {
  name: 'Guppyling', faction: 'wild', hc: 'flesh', hp: 46, armor: 0, dmg: 8, poise: 11, mass: 0.1, walk: 1.5, run: 5.6, view: own('guppyling'), seeds: 2, range: 2.5, sight: 19, cone: 2.6, hearing: 11, water: true, cry: 'gurgle',
  moves: [
    { id: 'leapbite', min: 1.5, max: 6.5, cd: 3, token: 'melee', weight: 2, *run(f) { f.halt(); f.view.play('taunt', { speed: 2 }); yield* wait(f, 0.4, () => f.face(8)); const to = f.lead(0.4); f.tele({ kind: 'circle', pos: to, radius: 1.2 }, 0.5); f.swing('headbutt', 0.45); yield* leap(f, to, 0.48, 1.5); f.slash(1.3, 7, f.hit(1.05, 'pierce', { stagger: 14 })); f.sfx('chomp'); yield* wait(f, 0.55); } },
    { id: 'claw', min: 0, max: 1.9, cd: 1.5, token: 'melee', weight: 2, *run(f) { yield* melee(f, { anim: 'atk1H_sliceH', wind: 0.4, r: 1.5, arc: 1.8, mult: 0.65, type: 'slash', recover: 0 }); yield* melee(f, { anim: 'atk1H_sliceD', wind: 0.3, r: 1.5, arc: 1.8, mult: 0.65, type: 'slash', recover: 0.25 }); } },
    { id: 'spit', min: 4, max: 13, cd: 5, token: 'ranged', los: true, run: boltShot({ id: 'bubble', anim: 'throw', wind: 0.6, speed: 15, mult: 0.6, type: 'cold', mesh: () => { const m = P.shotCream(); return m; }, sfx: 'spit', status: 0.35 }) },
  ],
};

/* ── glitches ── */
const glitchFighter: KindDef = {
  name: 'Glitch Fighter', faction: 'glitch', hc: 'digital', hp: 84, armor: 0, dmg: 11, poise: 22, mass: 0.15, walk: 2, run: 6.4, view: own('glitchFighter'), seeds: 4, range: 2, sight: 24, cone: 2.4, hearing: 10, ghost: true, cry: 'glitch',
  moves: [
    { id: 'combo', min: 0, max: 2, cd: 2.4, token: 'melee', weight: 3, *run(f) { yield* melee(f, { anim: 'punch', wind: 0.34, r: 1.6, arc: 1.5, mult: 0.45, type: 'blunt', recover: 0, lunge: 0.6, stagger: 8 }); yield* melee(f, { anim: 'punch', wind: 0.24, r: 1.6, arc: 1.5, mult: 0.45, type: 'blunt', recover: 0, lunge: 0.6, stagger: 8, quiet: true }); yield* melee(f, { anim: 'kick', wind: 0.45, r: 2, arc: 1.6, mult: 1, type: 'blunt', lunge: 1.2, stagger: 26, kb: 11, recover: 0.5 }); } },
    { id: 'blink', min: 3, max: 15, cd: 6, token: 'melee', weight: 1.4, *run(f) { f.halt(); f.sfx('glitch'); f.view.play('crouch', { loop: true }); yield* wait(f, 0.35, () => f.face(9)); const t = f.target; if (!t) return; f.ctx.vfx.burst(f.at(0, 1), { count: 16, color: 0xff3fd8, speed: 3, size: 0.12, life: 0.4, gravity: 0 }); const a = f.yawTo(t.pos) + rand(-0.9, 0.9), x = t.pos.x - Math.sin(a) * 1.7, z = t.pos.z - Math.cos(a) * 1.7, g = f.ctx.physics.floorAt(x, z, t.pos.y + 0.6).y; if (Math.abs(g - t.pos.y) < 1.2) f.pos.set(x, g, z); f.yaw = f.yawTo(t.pos); f.ctx.vfx.burst(f.at(0, 1), { count: 16, color: 0x3fe8ff, speed: 3, size: 0.12, life: 0.4, gravity: 0 }); yield* melee(f, { anim: 'kick', wind: 0.5, r: 2, arc: 2, mult: 1, type: 'blunt', mix: { blunt: 0.7, shock: 0.3 }, stagger: 24, kb: 9 }); } },
    { id: 'hadou', min: 4, max: 17, cd: 4.5, token: 'ranged', los: true, run: boltShot({ id: 'pixel', anim: 'cast', wind: 0.6, speed: 14, mult: 0.9, type: 'magnetic', mesh: P.shotPixel, sfx: 'laser', homing: 0.8, status: 0.3 }) },
  ],
};
const glitchTurret: KindDef = {
  name: 'Angry Cabinet', faction: 'glitch', hc: 'machine', hp: 140, armor: 40, dmg: 10, poise: 45, mass: 0.6, walk: 0.9, run: 2.2, view: own('glitchTurret'), seeds: 3, range: 12, kite: 4, sight: 32, cone: 3, hearing: 10, cry: 'coin',
  moves: [
    { id: 'burst', min: 2, max: 26, cd: 3, token: 'ranged', los: true, weight: 2, run: boltShot({ id: 'pixel', anim: 'shoot2H', wind: 0.8, gap: 0.14, n: 6, speed: 21, mult: 0.32, type: 'shock', mesh: P.shotPixel, sfx: 'laser', up: 0.55, status: 0.1 }) },
    { id: 'beam', min: 4, max: 22, cd: 9, token: 'ranged', los: true, *run(f) { f.halt(); const y0 = f.yawTo(f.lead(0.2)) - 0.5; f.view.play('castLong', { loop: true }); f.sfx('charge'); f.tele({ kind: 'cone', pos: f.at(0.5), radius: 16, yaw: y0 + 0.5, arc: 1.15 }, 1, 0xff3fd8); yield* wait(f, 1, () => f.turn(y0, 6)); let n = 0; f.sfx('laser'); yield* wait(f, 1.1, (u) => { f.yaw = y0 + u * 1.05; const a = f.at(0.7, f.height * 0.55), b = f.at(16, 0.5); f.ctx.vfx.bolt(a, b, 0xff3fd8); if ((n -= f.dt) <= 0) { n = 0.1; f.slash(16, 0.16, f.hit(0.55, 'shock', { stagger: 14 })); } }); f.view.stop(); yield* wait(f, 0.8); } },
    { id: 'hop', min: 0, max: 3, cd: 5, token: 'melee', run: (f) => melee(f, { anim: 'headbutt', wind: 0.75, r: 2.6, arc: 7, mult: 1.3, type: 'blunt', stagger: 30, kb: 11, sfx: 'slam', fx: (q) => q.ctx.vfx.dust(q.pos.clone(), 10) }) },
  ],
};
const nullMesh: KindDef = {
  name: 'Null Mesh', faction: 'glitch', hc: 'digital', hp: 120, armor: 0, dmg: 13, poise: 34, mass: 0.3, walk: 1.2, run: 4.4, view: own('nullMesh'), seeds: 2, range: 2.2, sight: 22, cone: 2.6, hearing: 9, ghost: true, cry: 'glitch',
  moves: [
    { id: 'slam', min: 0, max: 2.8, cd: 2.6, token: 'melee', weight: 2, run: (f) => melee(f, { anim: 'atk2H_chop', wind: 0.75, r: 2.4, arc: 1.8, mult: 1.1, type: 'blunt', stagger: 26, kb: 7, lunge: 1.2, recover: 0.5 }) },
    { id: 'stretch', min: 3, max: 9, cd: 4.5, token: 'melee', weight: 1.5, *run(f) { f.halt(); f.swing('atk2H_stab', 0.8); f.tele({ kind: 'line', pos: f.pos, radius: 0.7, length: 9, yaw: f.yaw }, 0.8, 0xff3fd8); yield* wait(f, 0.8); f.sfx('glitch'); f.slash(9, 0.18, f.hit(1.1, 'pierce', { stagger: 22, mix: { pierce: 0.6, radiation: 0.4 } })); yield* wait(f, 0.7); } },
    { id: 'clip', min: 4, max: 16, cd: 8, token: 'free', *run(f) { f.halt(); f.view.play('crouch', { loop: true }); f.invulnerable = true; f.sfx('glitch'); try { yield* wait(f, 0.6, (u) => f.view.setOpacity(1 - u)); const to = f.lead(0.6); f.tele({ kind: 'circle', pos: to, radius: 2 }, 0.9, 0xff3fd8); yield* wait(f, 0.75); f.pos.set(to.x, f.ctx.physics.floorAt(to.x, to.z, to.y + 1).y, to.z); } finally { f.invulnerable = false; f.view.setOpacity(1); f.view.stop(); } f.view.play('castRaise'); f.slash(2, 7, f.hit(1, 'blunt', { stagger: 30, kb: 9 })); f.ctx.vfx.ring(f.pos.clone(), 2, 0xff3fd8, 0.3); yield* wait(f, 0.8); } },
  ],
};
const hallCrawler: KindDef = {
  name: 'Hall Crawler', faction: 'glitch', hc: 'digital', hp: 170, armor: 15, dmg: 16, poise: 40, mass: 0.3, walk: 1, run: 7.2, view: own('hallCrawler'), range: 1.8, sight: 18, cone: 2.4, hearing: 20, ghost: true, cry: 'scream',
  moves: [
    { id: 'rush', min: 4, max: 22, cd: 7, token: 'melee', *run(f) { f.halt(); f.view.play('taunt'); f.sfx('scream'); yield* wait(f, 0.9, () => f.face(5)); let t = 0; while (t < 2.2 && f.dist() > 1.2) { f.face(4); f.go(f.probe(f.yaw, 2), 10.5); yield; t += f.dt; } yield* melee(f, { anim: 'headbutt', wind: 0.45, r: 2.4, arc: 1.6, mult: 1.2, type: 'slash', stagger: 32, kb: 6 }); } },
    { id: 'claws', min: 0, max: 2.8, cd: 2.2, token: 'melee', weight: 2, *run(f) { for (let i = 0; i < 3; i++) yield* melee(f, { anim: i % 2 ? 'atk1H_sliceD' : 'atk1H_sliceH', wind: i ? 0.34 : 0.55, r: 2.5, arc: 2, mult: 0.6, type: 'slash', lunge: 0.9, recover: i === 2 ? 0.6 : 0 }); } },
    { id: 'cables', min: 3, max: 12, cd: 8, token: 'ranged', los: true, *run(f) { f.halt(); f.view.play('castRaise'); const ps = [0, 0.5, 1].map((s) => f.lead(s)); for (const p of ps) f.tele({ kind: 'circle', pos: p, radius: 1.5 }, 1, 0xe8d060); yield* wait(f, 1); for (const p of ps) { f.ctx.vfx.bolt(p.clone().setY(p.y + 4), p, 0xffe87a); f.cx.explode(f, p, 1.5, f.hit(0.8, 'shock', { stagger: 16, status: 0.5, tags: ['quiet'] }), 0.2); } f.sfx('zap'); yield* wait(f, 0.6); } },
  ],
};

/* ── the AL / Gen Ed war: eleven-year-olds and lunch ── */
const tray = (v: ActorView) => { v.attach('handR', P.platter()); };
const KIDS: CharId[] = ['villagerM1', 'villagerF1', 'villagerM2', 'villagerF2'];
const kid = (c: Ctx, seed: number): ActorView => { const v = c.chars.create(KIDS[seed % 4], { seed, lod: true, scale: 0.8 }); tray(v); return v; };
const pudding = () => { const m = P.shotDollop(); m.scale.setScalar(0.34); return m; };
const lunchLad: KindDef = {
  name: 'Gen Ed Tray-Swinger', faction: 'glitch', hc: 'flesh', hp: 70, armor: 10, dmg: 12, poise: 18, mass: 0.15, walk: 1.8, run: 5.8, range: 1.9, sight: 40, cone: 3, hearing: 20, stance: 'combat', cry: 'hm', seeds: 4, view: kid,
  moves: [
    { id: 'tray', min: 0, max: 2.6, cd: 1.8, token: 'melee', weight: 3, run: (f) => melee(f, { anim: 'atk1H_sliceH', wind: 0.55, r: 2.2, arc: 1.8, mult: 1, type: 'blunt', lunge: 1.5, stagger: 16, recover: 0.4, sfx: 'clang' }) },
    { id: 'shove', min: 0, max: 2, cd: 6, token: 'melee', run: (f) => melee(f, { anim: 'punch', wind: 0.4, r: 1.7, arc: 1.4, mult: 0.5, type: 'blunt', lunge: 2.2, stagger: 26, kb: 9 }) },
    { id: 'jelly', min: 5, max: 15, cd: 7, token: 'ranged', los: true, run: boltShot({ id: 'pud', anim: 'throw', wind: 0.7, speed: 15, mult: 0.6, type: 'blunt', mesh: pudding, sfx: 'splat' }) },
  ],
};
const lunchLobber: KindDef = {
  name: 'Gen Ed Pudding Artillery', faction: 'glitch', hc: 'flesh', hp: 52, armor: 0, dmg: 12, poise: 14, mass: 0.12, walk: 1.6, run: 4.8, range: 12, kite: 6, sight: 40, cone: 3, hearing: 20, cry: 'hm', seeds: 4, view: kid,
  moves: [
    { id: 'pudding', min: 3, max: 26, cd: 2.6, token: 'ranged', los: true, weight: 3, run: boltShot({ id: 'pud', anim: 'throw', wind: 0.75, speed: 17, mult: 0.8, type: 'blunt', mesh: pudding, sfx: 'splat' }) },
    { id: 'salvo', min: 5, max: 22, cd: 9, token: 'ranged', los: true, *run(f) { f.halt(); f.swing('throw', 0.9); f.shout('FOOD FIGHT!', '#ffd24d'); const at = f.lead(0.6); for (let i = 0; i < 3; i++) { const s = new THREE.Vector3(at.x + (i ? rand(-2.6, 2.6) : 0), at.y, at.z + (i ? rand(-2.6, 2.6) : 0)); f.tele({ kind: 'circle', pos: s, radius: 1.2 }, 1.5); f.lob(f.at(0.4, 1.3), s, 1.5, f.hit(0.7, 'blunt', { stagger: 12 }), { blast: 1.2, mesh: pool(f, 'pud', pudding) }); } yield* wait(f, 1.2); } },
  ],
};
export const KINDS: Partial<Record<EnemyKind, KindDef>> = { lunchLad, lunchLobber, grillbot, spitter, skewerhound, tenderizer, bomber, kebabGuard, kebabArcher, kebabCaptain, tandoorGolem, rottenApple, codlingDrone, scarecrow, mushling, boar, guppyling, glitchFighter, glitchTurret, nullMesh, hallCrawler };
export { aimed, chest, pool };
