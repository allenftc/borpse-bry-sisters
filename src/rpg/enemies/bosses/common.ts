import * as THREE from 'three';
import type { Combatant, Ctx, DamageType, Enemy, EnemyKind, Mood, RegionId } from '../../core/types';
import type { Enemies } from '../enemies';
import { wait, type Foe, type Move, type Script } from '../foe';

export type ArenaDef = { x: number; z: number; r: number };
export const MUSIC: Partial<Record<EnemyKind, Mood>> = { boss_earwhen: 'earwhen' };
export const REGION_MOOD: Partial<Record<RegionId, Mood>> = { farm: 'farm', folkvalley: 'forest', troutlake: 'lake', puyallup: 'puyallup', kebab: 'kebab', arcade: 'arcade', gened: 'gened', backrooms: 'backrooms', wilds: 'forest' };
export const TITLES: Partial<Record<EnemyKind, [string, string]>> = {
  boss_allen: ['ALLEN B. HWANG', 'Always hungry. Never tofu.'], boss_earwhen: ['EARWHEN', 'Did somebody say… dinner?'], boss_kebabking: ['THE KEBAB KING', 'Definitely not anybody you know'],
  boss_pathguppy: ['PATH GUPPY', 'It is HIS path'], boss_glitchcharig: ['CHARIG, LAG INCARNATE', 'Ping: 9999'], boss_wireframe: ['THE WIREFRAME', 'Untextured. Unlit. Unimpressed.'],
};
export const ADD = 'bossadd';

export function beginBoss(ctx: Ctx, kind: EnemyKind, A: ArenaDef, arenaId: string, level: number, mark?: THREE.Vector3): Enemy {
  const E = ctx.enemies as Enemies, p = ctx.player.pos;
  if (E.boss) finishBoss(ctx, false);
  E.clear('boss'); E.clear(ADD);
  // opposite side of the ring from the player
  let dx = A.x - p.x, dz = A.z - p.z;
  const l = Math.hypot(dx, dz) || 1, k = l < 2 ? 0 : Math.min(A.r * 0.45, 11);
  dx /= l; dz /= l;
  const at = mark?.clone() ?? new THREE.Vector3(A.x + dx * k, 0, A.z + dz * k);
  at.y = ctx.physics.floorAt(at.x, at.z, p.y + 1.5).y;
  const f = E.spawn(kind, at, { level, tag: 'boss', leash: 999 });
  f.arena = { x: A.x, z: A.z, r: A.r };
  f.yaw = f.yawTo(p);
  // already on stage in the scene before: no fading in
  if (mark) { f.fade = 1; f.view.setOpacity(1); }
  f.mem.court = arenaId === 'hwangCourt' ? 1 : 0;
  E.boss = f;
  engage(f);
  return f;
}
/** Announce a boss and put it on the bar. */
export function engage(f: Foe, quiet = false) {
  f.alerted = true; f.state = 'combat'; f.target = f.ctx.player; f.mem.phase ??= 1; f.mem.t0 = f.ctx.time;
  f.home.copy(f.pos);
  f.arena ??= { x: f.pos.x, z: f.pos.z, r: 24 };
  if (!quiet) {
    const t = TITLES[f.kind] ?? [f.name, ''];
    f.ctx.ui.banner(t[0], t[1], 'boss');
    f.ctx.audio.music(MUSIC[f.kind] ?? 'boss');
  }
  if (!quiet) f.ctx.bus.emit('boss:start', { enemy: f });
}
export function finishBoss(ctx: Ctx, won: boolean) {
  const E = ctx.enemies as Enemies, b = E.boss as Foe | null;
  if (!b) return;
  E.boss = null;
  for (const f of E.list) if (f.tag === ADD || (f.isBoss && f !== b && !f.echo)) { if (won && f.alive) { ctx.vfx.burst(f.at(0, 0.8), { count: 20, color: 0xffc070, speed: 5, size: 0.14, life: 0.6 }); } f.despawn(); }
  E.hazards.clear();
  ctx.audio.music(REGION_MOOD[ctx.world.region] ?? 'farm');
  ctx.bus.emit('boss:end', { kind: b.kind, won });
  if (!won) b.despawn();
}
/** Shared death: line, slow motion, prize confetti, `boss:end`. */
export function bossDown(f: Foe, line: string, title: string) {
  const c = f.ctx;
  c.hitStop(0.5, 0.15); c.vfx.shake(0.7, 0.6); c.vfx.explosion(f.at(0, f.height * 0.5), 3, 0xffe0a0); c.vfx.ring(f.pos.clone(), 9, 0xffe0a0, 0.8);
  f.say(line, 4);
  c.ui.banner(title, 'Victory tastes like truffles', 'victory');
  c.audio.sfx('bossDown', { pos: f.pos });
  if ((c.enemies as Enemies).boss === f) finishBoss(c, true);
}
/** Speed-up when enraged: multiply wind-ups by this. */
export const tempo = (f: Foe) => (f.mem.rage ? 0.8 : 1);
/** Move on to the next phase when health has dropped far enough. */
export function phaseUp(f: Foe, marks = [0.66, 0.33]): number {
  const p = f.mem.phase ?? 1;
  if (p - 1 < marks.length && f.hp / f.maxHp <= marks[p - 1]) { f.mem.phase = p + 1; f.ctx.bus.emit('boss:phase', { enemy: f, phase: p + 1 }); return p + 1; }
  return 0;
}
export function choose(f: Foe, moves: Move[]): Move | null {
  const d = f.dist(), ok = moves.filter((m) => (f.cds[m.id] ?? 0) <= 0 && d >= m.min && d <= m.max && m.id !== f.mem.last as unknown && (!m.when || m.when(f)));
  if (!ok.length) return null;
  let s = 0;
  for (const m of ok) s += m.weight ?? 1;
  let r = Math.random() * s;
  for (const m of ok) if ((r -= m.weight ?? 1) <= 0) return m;
  return ok[0];
}
export interface BossPlan {
  moves: Move[]; near: number; speed: number; gap: [number, number]; marks?: number[];
  intro(f: Foe): Script;
  phase(f: Foe, p: number): Script;
  /** Runs before each choice; return true to skip the choice. */
  tick?(f: Foe): Script | null;
}
/** The loop every boss runs: intro, phases, stalking between attacks. */
export function plan(o: BossPlan) {
  return function* (f: Foe): Script {
    if (!f.mem.phase) engage(f, f.tag === ADD);
    if (!f.mem.met) { f.mem.met = 1; yield* o.intro(f); }
    f.rest = Math.max(f.rest, 0.3);
    let side = Math.random() < 0.5 ? 1 : -1, sideT = 2;
    for (;;) {
      const p = phaseUp(f, o.marks);
      if (p) { f.armored = true; yield* o.phase(f, p); f.armored = false; continue; }
      const t = f.target;
      if (!t || !t.alive) { f.halt(); if (!f.mem.gloat) { f.mem.gloat = 1; f.view.play('cheer', { loop: true }); } yield; continue; }
      const extra = o.tick?.(f);
      if (extra) { yield* extra; continue; }
      if (f.rest <= 0) {
        const m = choose(f, o.moves);
        if (m) { f.cds[m.id] = m.cd * (f.mem.rage ? 0.75 : 1); f.moveId = m.id; f.view.stop(0.1); yield* m.run(f); f.halt(); f.armored = false; f.moveId = ''; f.rest = (o.gap[0] + Math.random() * (o.gap[1] - o.gap[0])) * tempo(f); continue; }
      }
      if ((sideT -= f.dt) < 0) { sideT = 1.5 + Math.random() * 2; if (Math.random() < 0.5) side *= -1; }
      const d = f.dist(), y = f.yawTo(t.pos), sp = o.speed * (f.mem.rage ? 1.2 : 1);
      f.face(6);
      if (d > o.near + 1) f.go(f.probe(y + side * 0.25, 2.5), d > 9 ? sp * 1.25 : sp);
      else if (d < o.near - 1.2) f.go(y + Math.PI + side * 0.7, sp * 0.45);
      else f.go(y + side * 1.5, sp * 0.4);
      yield;
    }
  };
}
const ringMaterial = (color: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 } }, vertexShader: 'varying float h; void main(){ h=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; uniform vec3 c; uniform float a; void main(){ float k=pow(1.-h,2.)*a; gl_FragColor=vec4(c*k*1.6,k); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
/** Expanding ground ring: jump it. */
export function* shockwave(f: Foe, r: number, speed: number, mult: number, color = 0xffa040, at?: THREE.Vector3, type: DamageType = 'blunt'): Script {
  const c = (at ?? f.pos).clone(), seen = new Set<number>();
  const g = new THREE.Mesh(RING, ringMaterial(color));
  g.position.copy(c); f.ctx.scene.add(g);
  try {
    for (let q = f.radius; q < r; q += speed * f.dt) {
      g.scale.set(q, 0.9, q); (g.material.uniforms.a as { value: number }).value = Math.min(1, (r - q) / 3);
      for (const t of f.cx.query(f, c, q + 0.6)) { if (seen.has(t.id)) continue; const d = Math.hypot(t.pos.x - c.x, t.pos.z - c.z); if (d > q - 1.1 && t.pos.y - f.ctx.physics.floorAt(t.pos.x, t.pos.z, t.pos.y).y < 0.55) { seen.add(t.id); f.strike(t, f.hit(mult, type, { stagger: 30, kb: 7 }), new THREE.Vector3(t.pos.x - c.x, 0, t.pos.z - c.z)); } }
      yield;
    }
  } finally { g.removeFromParent(); g.material.dispose(); }
}
const RING = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0);
/** Something falls on a marked spot. */
export function* drop(f: Foe, at: THREE.Vector3, r: number, s: number, mult: number, type: DamageType, mesh: THREE.Object3D, o: { color?: number; land?(p: THREE.Vector3): void; spin?: number; status?: number } = {}): Script {
  const p = at.clone(); p.y = f.ctx.physics.floorAt(p.x, p.z, p.y + 1.5).y;
  const off = f.cx.telegraph({ kind: 'circle', pos: p, radius: r }, s, o.color ?? 0xff6a2a);
  f.ctx.scene.add(mesh); mesh.visible = false;
  let done = false;
  try {
    for (let t = 0; t < s; t += f.dt) { const u = Math.max(0, (t - s * 0.35) / (s * 0.65)); mesh.visible = u > 0; mesh.position.set(p.x, p.y + 16 * (1 - u * u), p.z); mesh.rotation.y += f.dt * (o.spin ?? 4); yield; }
    done = true;
  } finally { mesh.removeFromParent(); if (!done) off(); }
  f.cx.explode(f, p, r, f.hit(mult, type, { stagger: 22, kb: 6, status: o.status ?? 0.3, tags: ['quiet'], kind: 'hazard' }), 0.3);
  f.ctx.vfx.ring(p, r, o.color ?? 0xff8a3a, 0.35); f.ctx.vfx.burst(p, { count: 14, color: o.color ?? 0xff8a3a, speed: 6, size: 0.14, life: 0.5, gravity: 14 }); f.ctx.audio.sfx('splat', { pos: p, volume: 0.6 });
  o.land?.(p);
}
/** Point inside the arena near the target. */
export function near(f: Foe, spread: number, lead = 0.4): THREE.Vector3 {
  const p = f.lead(lead), A = f.arena!;
  p.x += (Math.random() - 0.5) * 2 * spread; p.z += (Math.random() - 0.5) * 2 * spread;
  const d = Math.hypot(p.x - A.x, p.z - A.z), m = A.r - 1;
  if (d > m) { p.x = A.x + ((p.x - A.x) / d) * m; p.z = A.z + ((p.z - A.z) / d) * m; }
  return p;
}
export function ringSpots(f: Foe, n: number, r: number, jitter = 1): THREE.Vector3[] {
  const A = f.arena!, a0 = Math.random() * 6.28, rr = Math.min(r, A.r - 2.5);
  return Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * 6.28, q = rr + (Math.random() - 0.5) * jitter, x = A.x + Math.sin(a) * q, z = A.z + Math.cos(a) * q; return new THREE.Vector3(x, f.ctx.physics.floorAt(x, z, f.pos.y + 1).y, z); });
}
const shellMaterial = (color: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, a: { value: 0 } },
    vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 p; void main(){ p=position; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 n; varying vec3 v; varying vec3 p; uniform vec3 c; uniform float t,a; void main(){ float f=pow(1.-abs(dot(n,v)),2.2); float w=.5+.5*sin(p.y*14.+sin(p.x*9.+t*2.)*2.-t*5.); float w2=.5+.5*sin(p.x*17.+p.z*13.+t*3.); float k=(f*.95+.06+.16*w*w2)*a; gl_FragColor=vec4(c*k*1.5,k); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
/** See-through energy bubble; `update(t)` animates, `remove()` disposes. */
export function shell(f: Foe, color: number, r: number) {
  const m = shellMaterial(color);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), m);
  mesh.scale.setScalar(r); f.ctx.scene.add(mesh);
  return { mesh, update(dt: number) { m.uniforms.t.value += dt; m.uniforms.a.value = Math.min(1, m.uniforms.a.value + dt * 3); mesh.position.copy(f.pos).setY(f.pos.y + f.height * 0.5); }, remove() { mesh.removeFromParent(); mesh.geometry.dispose(); m.dispose(); } };
}
/** Stand there and take it: dizzy, broken or stuck. */
export function* dazed(f: Foe, s: number, word: string, exposed = 1.3): Script {
  f.halt(); f.armored = false; f.exposed = exposed; f.shout(word, '#ffe08a'); f.sfx('stun'); f.view.play('hitB', { speed: 0.6 });
  let n = 0;
  try { yield* wait(f, s, () => { if ((n -= f.dt) <= 0) { n = 0.35; f.ctx.vfx.burst(f.at(0, f.height * 1.05), { count: 3, color: 0xffe36a, speed: 1.4, size: 0.1, life: 0.6, gravity: 0 }); } }); } finally { f.exposed = 1; }
}

/** Glowing bar from `from` along `yaw`: a laser, a blade, a tongue. */
export function beam(ctx: Ctx, color: number, width = 0.22, opacity = 0.85) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(BAR, m);
  ctx.scene.add(mesh);
  return {
    mesh,
    set(from: THREE.Vector3, yaw: number, len: number, w = width) { mesh.visible = len > 0.05; mesh.position.copy(from); mesh.rotation.y = yaw; mesh.scale.set(w, w, Math.max(0.01, len)); },
    remove() { mesh.removeFromParent(); m.dispose(); },
  };
}
const BAR = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
/** Is `t` inside the strip of length `len` and half-width `w`? Jumping clears low strips. */
export function onLine(f: Foe, t: Combatant, from: THREE.Vector3, yaw: number, len: number, w: number): boolean {
  const dx = t.pos.x - from.x, dz = t.pos.z - from.z, s = Math.sin(yaw), c = Math.cos(yaw), along = dx * s + dz * c;
  if (along < 0 || along > len || Math.abs(dx * c - dz * s) > w + t.radius) return false;
  return t.pos.y - f.ctx.physics.floorAt(t.pos.x, t.pos.z, t.pos.y + 0.3).y < 0.9;
}
/** Yank the player towards the boss. */
export function reel(f: Foe, speed = 22) {
  const p = f.ctx.player, dx = f.pos.x - p.pos.x, dz = f.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1;
  p.vel.set((dx / l) * speed, 4, (dz / l) * speed);
}
/** A snack that heals until finished; hit him hard enough to interrupt it. */
export function* munch(f: Foe, s: number, rate: number, lines: string[], done: string): Script {
  f.halt(); f.say(lines[Math.floor(Math.random() * lines.length)], 2.6); f.view.play('eat', { loop: true });
  let n = 0, last = f.hp, lost = 0;
  for (let t = 0; t < s; t += f.dt) {
    lost += Math.max(0, last - f.hp);
    if (lost > f.maxHp * 0.035) { f.view.stop(); f.shout('INTERRUPTED', '#ffe08a'); yield* dazed(f, 2.2, 'CHOKING', 1.25); return; }
    f.hp = Math.min(f.maxHp, f.hp + f.maxHp * rate * f.dt); last = f.hp;
    if ((n -= f.dt) <= 0) { n = 0.35; f.sfx('chomp'); f.ctx.vfx.burst(f.at(1, f.height * 0.8), { count: 5, color: 0xd89a52, speed: 3, size: 0.1, life: 0.5, gravity: 10 }); }
    yield;
  }
  f.view.stop(); f.say(done, 2.4);
}

/** One of each boss effect, for the loading screen to compile. */
export const effectSamples = (): THREE.Mesh[] => [new THREE.Mesh(RING, ringMaterial(0xffffff)), new THREE.Mesh(RING, shellMaterial(0xffffff)), new THREE.Mesh(BAR, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }))];
