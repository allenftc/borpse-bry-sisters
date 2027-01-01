/** Kebab Kingdom's guards, the King's promenade, suspicion, the wanted level, hiding and jail. Before the conquest only. */
import * as THREE from 'three';
import type { ActorView, Enemy, EnemyKind } from '../core/types';
import { GUARD_POSTS, HIDE_SPOTS, KING_WALK, PATROLS, type P2 } from '../regions/kebab/patrols';
import { setPassive, setPatrol, spawnGroup, type Group } from './bridge';
import { G, bark, flag, later, pick, playerDist, questDone, questLive, sfx, spot, stageOf } from './core';
import { rumour } from './people';
import { glint, prop } from './props';

const KK = { x: 40, z: -520 };
export const wantedState = { level: 0, suspicion: 0, hidden: false, unseen: 0, jailed: false };
const W = wantedState;
interface Sentry { key: string; e: Enemy; kind: 'guard' | 'archer' | 'captain' }
let sentries: Sentry[] = [], scanT = 0, waveT = 0, heat = 0, sweepT = 0, coolT = 0, hinted = false;
let view: ActorView | null = null, seg = 0, pauseT = 0, called = 0, gone = 0, barkT = 12, kingSaw = 0;
const kp = new THREE.Vector3();
let kyaw = 0, kOn = false;
const conquered = () => flag('kebab.conquered') > 0;
const KIND: Record<Sentry['kind'], EnemyKind> = { guard: 'kebabGuard', archer: 'kebabArcher', captain: 'kebabCaptain' };
const level = () => Math.max(16, Math.min(24, (G.ctx.player.playerLevel() || 1) + 1));
/** Peaceful and not yet conquered: guards walk, the King strolls. */
const onDuty = () => !conquered() && !G.event.startsWith('boss') && !G.event.startsWith('q:') && Math.hypot(G.ctx.player.pos.x - KK.x, G.ctx.player.pos.z - KK.z) < 210;

export const king = {
  /** Where the King is strolling, or null when he is indoors. */
  pos: (): THREE.Vector3 | null => (kOn ? kp : null),
  /** A quest needs him out now. */
  summon() { called = 6; },
};

export function setWanted(n: number, why?: string) {
  n = THREE.MathUtils.clamp(n, 0, 5);
  if (n === W.level) return;
  const up = n > W.level;
  W.level = n;
  W.unseen = 0;
  coolT = 0;
  heat = 0;
  G.ctx.bus.emit('wanted:change', { level: n });
  if (n === 0) {
    W.suspicion = 0;
    G.ctx.ui.toast(why ?? 'You lost them', 'The guards go back to guarding', '🕊️');
    G.ctx.enemies.clear('kk:hunt');
    for (const s of sentries) { setPassive(s.e, true); s.e.alerted = false; }
    sfx('wantedClear');
  } else {
    if (up) { waveT = Math.min(waveT, 3); sfx('wantedUp'); G.ctx.ui.banner('★'.repeat(n) + '☆'.repeat(5 - n), why ?? 'WANTED', 'danger'); }
    // only a rising alarm rouses them: a star falling must not wake the guards beside a hiding pig
    if (up && !W.hidden) for (const s of sentries) if (playerDist(s.e.pos) < 45) { setPassive(s.e, false); s.e.alerted = true; }
  }
}
rumour.calm = () => later(0.1, () => setWanted(0, 'Poor Gerald'));

const A = new THREE.Vector3(), B = new THREE.Vector3();
/** 0..1 how well an observer sees Kenji now. */
function sees(pos: THREE.Vector3, yaw: number, range: number, eye: number): number {
  const { player: p, gfx } = G.ctx;
  if (W.hidden || !p.alive) return 0;
  const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z, d = Math.hypot(dx, dz);
  let r = range;
  if (gfx.isNight()) r *= 0.7;
  if (p.sneaking) r *= 0.55;
  if (G.ctx.arsenal.count('kingdomdisguise') > 0 && W.level === 0) r *= 0.6;
  if (d > r || Math.abs(p.pos.y - pos.y) > 14) return 0;
  const a = Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw));
  if (Math.abs(a) > 1.05 && d > 2.2) return 0;
  A.set(pos.x, pos.y + eye, pos.z);
  B.set(p.pos.x, p.pos.y + (p.sneaking ? 0.7 : 1.1), p.pos.z);
  return G.ctx.physics.los(A, B) ? 0.25 + 0.75 * (1 - d / r) : 0;
}
function spotted(by: 'guard' | 'king') {
  const boss = by === 'king';
  W.suspicion = 1;
  if (boss) {
    kingSaw = 20;
    G.ctx.ui.subtitle('The Kebab King', pick(["YOU! The little char siu! GUARDS! SKEWER HIM! And somebody bring a PLATE!", 'PORK! There is PORK in my STREET! GUARDS!', 'I have never met that pig before in my LIFE! GET him!']), 5);
    sfx('kingShout', kp);
    view?.play('taunt');
    G.ctx.vfx.shake(0.3, 0.4);
    setWanted(Math.max(3, Math.min(5, W.level + 1)), 'THE KING HAS SEEN YOU');
  } else {
    G.ctx.ui.subtitle('Kebab Guard', pick(['Halt! That moustache is crooked!', "Oi! You're not on the menu! …Wait. You ARE on the menu!", 'Pig! There is a PIG! In a KEBAB kingdom!', "Stop right there, small sir! …Small HAM!"]), 3.5);
    if (W.level === 0) setWanted(1, 'SPOTTED');
  }
}

/* ───────── sentries ───────── */
const V3 = (p: P2, y?: number) => new THREE.Vector3(p[0], y ?? G.ctx.world.heightAt(p[0], p[1]), p[1]);
function manage() {
  const p = G.ctx.player.pos, { enemies } = G.ctx;
  for (let i = sentries.length - 1; i >= 0; i--) {
    const s = sentries[i];
    if (!s.e.alive || !enemies.list.includes(s.e)) { sentries.splice(i, 1); if (!s.e.alive) fallen.set(s.key, G.s.play + 240); continue; }
    if (Math.hypot(s.e.pos.x - p.x, s.e.pos.z - p.z) > 125) { s.e.despawn(); sentries.splice(i, 1); }
  }
  let made = 0;
  const add = (key: string, kind: Sentry['kind'], at: THREE.Vector3, yaw: number | null, route: THREE.Vector3[] | null) => {
    if (made >= 2 || sentries.length >= 18 || sentries.some((s) => s.key === key) || (fallen.get(key) ?? 0) > G.s.play) return;
    const d = Math.hypot(at.x - p.x, at.z - p.z);
    if (d > 100 || (d < 22 && G.started)) return;
    const e = enemies.spawn(KIND[kind], at, { level: level(), tag: 'kk:guard', leash: 70 }) as Enemy | undefined;
    if (!e) return;
    made++;
    if (yaw !== null) e.yaw = yaw;
    setPassive(e, W.level === 0 || W.hidden);
    if (route) setPatrol(e, route, 1.6);
    sentries.push({ key, e, kind });
  };
  for (const r of PATROLS) {
    const y = r.y === 'roof' ? 38 : undefined, pts = r.pts.map((q) => V3(q, y));
    // start each walk at the point nearest the player that is still out of sight
    let k = 0, bd = 1e9;
    pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 24 && d < bd) { bd = d; k = i; } });
    add(r.id, r.kind, pts[k], null, [...pts.slice(k), ...pts.slice(0, k)]);
  }
  GUARD_POSTS.forEach((g, i) => add(`post${i}`, g.kind, V3([g.x, g.z]), g.yaw, null));
}
const fallen = new Map<string, number>();
const HUNT: Group[] = [
  [['kebabGuard', 2]], [['kebabGuard', 2], ['kebabArcher', 1]], [['kebabGuard', 3], ['kebabArcher', 2]], [['kebabCaptain', 1], ['kebabGuard', 2], ['kebabArcher', 2]], [['tandoorGolem', 1], ['kebabCaptain', 1], ['kebabArcher', 2]],
];

/* ───────── the promenade ───────── */
function walkKing(dt: number, duty: boolean) {
  const h = G.ctx.gfx.hour;
  called -= dt;
  gone -= dt;
  kingSaw -= dt;
  const want = duty && gone <= 0 && questLive('q7_king') === questLive('q7_king') && (called > 0 || (h > 10.5 && h < 14.5) || (h > 17 && h < 20.5)) && stageOf('q7_king') < 9;
  if (!want || Math.hypot(G.ctx.player.pos.x - KK.x, G.ctx.player.pos.z - KK.z) > 190) { if (kOn) { kOn = false; if (view) view.root.visible = false; } return; }
  if (!kOn) {
    kOn = true;
    // start somewhere out of the player's sight
    seg = KING_WALK.findIndex((q) => Math.hypot(q[0] - G.ctx.player.pos.x, q[1] - G.ctx.player.pos.z) > 32);
    if (seg < 0) seg = 0;
    kp.copy(V3(KING_WALK[seg]));
    if (!view) { view = G.ctx.chars.create('kebabking', { lod: true }); G.ctx.scene.add(view.root); }
    view.root.visible = true;
  }
  const t = KING_WALK[(seg + 1) % KING_WALK.length];
  const dx = t[0] - kp.x, dz = t[1] - kp.z, d = Math.hypot(dx, dz);
  pauseT -= dt;
  const speed = pauseT > 0 || kingSaw > 15 ? 0 : 1.7;
  if (d < 0.5) { seg = (seg + 1) % KING_WALK.length; if (Math.random() < 0.3) { pauseT = 4; view!.play(pick(['eat', 'taunt', 'talk'] as const)); } }
  else if (speed) { kp.x += (dx / d) * speed * dt; kp.z += (dz / d) * speed * dt; const a = Math.atan2(dx, dz); kyaw += Math.atan2(Math.sin(a - kyaw), Math.cos(a - kyaw)) * Math.min(1, dt * 4); }
  if (kingSaw > 15) kyaw = Math.atan2(G.ctx.player.pos.x - kp.x, G.ctx.player.pos.z - kp.z);
  kp.y = G.ctx.physics.floorAt(kp.x, kp.z, G.ctx.world.heightAt(kp.x, kp.z) + 1.5).y;
  view!.root.position.copy(kp);
  view!.root.rotation.y = kyaw;
  view!.locomotion({ vx: 0, vz: speed, grounded: true });
  view!.update(dt);
  barkT -= dt;
  if (barkT <= 0) { barkT = 15 + Math.random() * 10; if (playerDist(kp) < 26 && W.level === 0) bark('king', pick(['Good people! Look upon me! Not at my FACE.', 'You there. That kebab. Is it… finished with?', 'I do so love a walk between lunches.', "No pictures! It's the LIGHT. I look like someone else in the light.", 'Who put a falafel in my kingdom? It is ROUND. I am WATCHING it.'])); }
}

/* ───────── hiding, posters, jail ───────── */
const offs: (() => void)[] = [];
const POSTERS: P2[] = [[30, -449], [66, -449], [-20, -478], [-60, -478], [96, -470], [20, -508]];
const posterT = new Map<number, number>();
let posters: { g: THREE.Group; p: THREE.Vector3; i: number }[] = [];
let cell: { p: THREE.Vector3; g: THREE.Group; off: () => void } | null = null, taken = false;
function jail() {
  const p = spot(['barracks', -6, 14], 2.4);
  W.jailed = true;
  const fine = Math.min(400, Math.floor(G.ctx.arsenal.count('truffle') * 0.08));
  if (fine > 0) G.ctx.arsenal.takeItem('truffle', fine);
  G.ctx.player.teleport(p.x, p.z, 0);
  const g = prop('cage');
  g.scale.setScalar(2);
  g.position.copy(p);
  G.ctx.scene.add(g);
  G.ctx.ui.banner('Thrown in the barracks', fine ? `They fined you ${fine} truffles for "resisting seasoning"` : 'They searched you for truffles and felt bad', 'danger');
  later(3, () => bark('guard', pick(["Don't try anything. I lost the key, so you can't steal it.", 'The King says you are to be marinated by morning.'])));
  const off = G.ctx.interact.add({ id: 'kk:lock', pos: p, radius: 4, hold: 3, prompt: 'Pick the lock with a skewer', onUse() {
    off();
    sfx('unlock', p);
    g.removeFromParent();
    cell = null;
    W.jailed = false;
    G.ctx.ui.toast('Out of the cell', 'Now out of the barracks. Quietly', '🔓');
    if (!flag('kebab.jailbreak')) { G.s.flags['kebab.jailbreak'] = 1; G.ctx.player.addXp(300); }
  } });
  cell = { p, g, off };
}

export function initKebab() {
  resetKebab();
  const b = G.ctx.bus;
  offs.push(
    b.on('player:death', () => { taken = W.level > 0; if (taken) { G.ctx.enemies.clear('kk:hunt'); W.level = 0; W.suspicion = 0; b.emit('wanted:change', { level: 0 }); } }),
    b.on('player:respawn', () => { if (taken && !conquered()) later(0.1, jail); taken = false; }),
    b.on('enemy:killed', ({ enemy }) => {
      if (enemy.tag !== 'kk:guard' && enemy.tag !== 'kk:hunt') return;
      if (W.level === 0) { if (sentries.some((s) => s.e !== enemy && s.e.alive && playerDist(s.e.pos) < 18)) setWanted(1, 'YOU HIT A GUARD'); return; }
      if (++heat >= 3 + W.level) setWanted(Math.min(5, W.level + 1), 'THEY ARE SENDING MORE');
    }),
    b.on('combat:deal', ({ target, hit }) => { if (W.level === 0 && hit.source?.isPlayer && (target as Enemy).tag === 'kk:guard') setWanted(1, 'YOU HIT A GUARD'); }),
    b.on('player:attack', () => {
      if (!kOn || playerDist(kp) > 5.5 || conquered()) return;
      // he can't be fought on the street: he runs for it
      G.ctx.ui.subtitle('The Kebab King', pick(['You would strike a KING? On his LUNCH WALK?!', 'Not the cape! NOT THE CAPE! GUAAARDS!']), 4);
      G.ctx.vfx.burst(kp.clone().setY(kp.y + 1), { count: 40, color: 0xe8c060, speed: 5, size: 0.16, life: 1, up: 3 });
      sfx('poof', kp);
      kOn = false;
      if (view) view.root.visible = false;
      gone = 180;
      setWanted(5, 'YOU HIT THE KING');
    }),
    b.on('flag:set', ({ key }) => { if (key === 'kebab.conquered') { for (const s of sentries) s.e.despawn(); sentries = []; G.ctx.enemies.clear('kk:hunt'); if (W.level) setWanted(0, 'The kingdom is free'); for (const q of posters) q.g.removeFromParent(); posters = []; } }),
  );
  if (!conquered()) POSTERS.forEach((q, i) => {
    const p = spot(q, 0.6), g = prop('poster'), gl = glint(0xff9a6a, 0.6);
    g.position.copy(p);
    gl.position.set(0, 2.3, 0.2);
    g.add(gl);
    g.visible = false;
    G.ctx.scene.add(g);
    posters.push({ g, p, i });
    offs.push(G.ctx.interact.add({ id: `kk:poster${i}`, pos: p, radius: 2.6, hold: 0.8, prompt: () => (W.level > 0 && g.visible ? 'Tear down your wanted poster' : null), onUse() {
      g.visible = false;
      posterT.set(i, G.s.play + 200);
      sfx('page', p);
      bark('kenji', pick(["That's not even my good side.", 'They gave me a MOUSTACHE.', '"Serves four"?!']));
      setWanted(W.level - 1, 'One poster fewer');
    } }));
  });
}
export function resetKebab() {
  for (const f of offs) f();
  offs.length = 0;
  for (const q of posters) q.g.removeFromParent();
  posters = [];
  cell?.off();
  cell?.g.removeFromParent();
  cell = null;
  view?.root.removeFromParent();
  view?.dispose();
  view = null;
  kOn = false;
  sentries = [];
  fallen.clear();
  Object.assign(W, { level: 0, suspicion: 0, hidden: false, unseen: 0, jailed: false });
  hinted = false;
}

export function updateKebab(dt: number) {
  const { player: p, enemies } = G.ctx;
  if (cell) {
    const dx = p.pos.x - cell.p.x, dz = p.pos.z - cell.p.z, d = Math.hypot(dx, dz);
    if (d > 1.5) { p.pos.x = cell.p.x + (dx / d) * 1.5; p.pos.z = cell.p.z + (dz / d) * 1.5; }
  }
  const duty = onDuty();
  walkKing(dt, duty);
  if (!duty) {
    if (sentries.length) { for (const s of sentries) s.e.despawn(); sentries = []; }
    if (W.level) { coolT += dt; if (coolT > 6) setWanted(0, 'They gave up at the city limits'); }
    W.suspicion = Math.max(0, W.suspicion - dt * 0.4);
    return;
  }
  sweepT -= dt;
  if (sweepT <= 0) { sweepT = 0.8; manage(); for (const q of posters) q.g.visible = W.level > 0 && (posterT.get(q.i) ?? 0) < G.s.play && playerDist(q.p) < 90; }
  // hide spots: stand in one and stay still
  const still = Math.hypot(p.vel.x, p.vel.z) < 1.2;
  const hs = HIDE_SPOTS.find((h) => Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < h.r + 0.5);
  const was = W.hidden;
  W.hidden = !!hs && still;
  // nobody can chase what they can't see; breaking cover sets them off again
  if (W.level && W.hidden !== was) for (const e of [...enemies.list]) if (e.alive && (e.tag === 'kk:hunt' || e.tag === 'kk:guard')) {
    // hunters on top of the hiding place run straight past it, so they can't shove him out
    if (W.hidden && e.tag === 'kk:hunt' && playerDist(e.pos) < 7) e.despawn(); else setPassive(e, W.hidden);
  }
  if (W.hidden && !was) { sfx('rustle'); if (!hinted) { hinted = true; G.ctx.ui.toast('Hidden', `${hs!.label}. Keep still and nobody can see you`, '🧺'); } }
  scanT -= dt;
  if (scanT <= 0) {
    const h = 0.16;
    scanT = h;
    let best = 0, kingSees = 0;
    for (const s of sentries) {
      if (!s.e.alive) continue;
      best = Math.max(best, sees(s.e.pos, s.e.yaw, s.kind === 'archer' ? 25 : s.kind === 'captain' ? 21 : 18, 1.6));
    }
    if (W.level) for (const e of enemies.list) if (e.tag === 'kk:hunt' && e.alive) best = Math.max(best, sees(e.pos, e.yaw, 26, 1.6));
    if (kOn) kingSees = sees(kp, kyaw, 24, 1.75);
    const v = Math.max(best, kingSees);
    if (W.level === 0) {
      W.suspicion = THREE.MathUtils.clamp(W.suspicion + (v > 0 ? v * h * 0.95 : -h * 0.3), 0, 1);
      if (W.suspicion >= 1) spotted(kingSees > best ? 'king' : 'guard');
    } else {
      if (v > 0) { W.unseen = 0; coolT = 0; W.suspicion = 1; if (kingSees > 0.2 && kingSaw <= 0) spotted('king'); }
      else { W.unseen += h; W.suspicion = Math.max(0, 1 - W.unseen / (7 + W.level * 2)); }
      if (W.unseen > 7 + W.level * 2) { coolT += h; if (coolT > 5) setWanted(W.level - 1, W.level > 1 ? 'They are losing your trail' : undefined); }
    }
  }
  if (W.level > 0) {
    waveT -= dt;
    const n = enemies.countTag('kk:hunt');
    if (waveT <= 0 && n < 3 + W.level * 2 && W.unseen < 6 && !W.hidden) {
      waveT = 17 - W.level * 1.5;
      // from round a corner, never on top of you
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * 6.28, x = p.pos.x + Math.sin(a) * 32, z = p.pos.z + Math.cos(a) * 32;
        if (Math.abs(x - 40) > 122 || z < -622 || z > -360) continue;
        const at = spot([Math.round(x), Math.round(z)], 0.9);
        if (k < 7 && G.ctx.physics.los(A.copy(at).setY(at.y + 1.5), B.copy(p.pos).setY(p.pos.y + 1.2))) continue;
        spawnGroup(HUNT[W.level - 1], at, { tag: 'kk:hunt', level: level(), alerted: true, r: 4, leash: 160 });
        break;
      }
    }
  }
}
export const kingBeaten = () => questDone('q7_king');
