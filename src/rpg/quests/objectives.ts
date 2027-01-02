/** Live objectives: each factory wires up props, spawns and listeners, and cleans up after itself. */
import * as THREE from 'three';
import { ARENAS } from '../core/layout';
import type { Enemy } from '../core/types';
import { bossCine } from './stage';
import { alive, endBoss, groupSize, spawnGroup, startBoss, type Group } from './bridge';
import { G, bark, cine, flag, frame, isFree, later, playerDist, radio, sfx, spot, wait, xz, type Say } from './core';
import type { BossObj, CustomObj, DefendObj, DoEvent, DoObj, DropObj, EscortObj, GotoObj, HaveObj, KillObj, Obj, RaceObj, SeqObj, StillObj, TalkObj, UseObj } from './defs';
import { restartStage, type Run } from './engine';
import { npcPos, puppet } from './npcs';
import { disposeOwn, gate, glint, groundRing, prop } from './props';

export interface ObjRt { /** Live wording, when the fixed text is not enough. */ text?(): string; update?(dt: number): void; pos?(): THREE.Vector3 | null; dispose(): void }

export function needOf(o: Obj): number {
  switch (o.t) {
    case 'kill': return o.n ?? o.camps?.reduce((a, c) => a + groupSize(c.g), 0) ?? 1;
    case 'use': return o.n ?? o.spots.length;
    case 'have': case 'drop': case 'do': return o.n;
    case 'custom': return o.n ?? 1;
    case 'seq': return o.seqs.length;
    case 'race': return o.pts.length - 1;
    case 'escort': return o.path.length - 1;
    default: return 1;
  }
}
const evs = new Set<(e: DoEvent) => void>();
/** Things without a bus event of their own (crafting, fishing, bounties…). */
export const note = (e: DoEvent) => { for (const f of [...evs]) f(e); };
export const onNote = (f: (e: DoEvent) => void) => { evs.add(f); return () => { evs.delete(f); }; };
export const resetNotes = () => evs.clear();

const regionTaunt = (w: Say | undefined) => { if (w) radio(w); };
const expand = (g: Group) => g.flatMap(([k, n]) => Array.from({ length: n }, () => k));

function goto(r: Run, o: GotoObj, i: number): ObjRt {
  const p = spot(o.at), R = o.r ?? 7;
  let nag = 0;
  return {
    pos: () => p,
    update(dt) {
      nag -= dt;
      if (playerDist(p) > R) return;
      if (o.night && !G.ctx.gfx.isNight()) { if (nag <= 0) { nag = 20; G.ctx.ui.toast('Come back after dark', 'Or rest at a shrine until night', '🌙'); } return; }
      if (o.quiet && G.ctx.quests.wanted > 0) { if (nag <= 0) { nag = 12; G.ctx.ui.toast('Lose the guards first', undefined, '👁'); } return; }
      r.add(i);
    },
    dispose: () => undefined,
  };
}

function kill(r: Run, o: KillObj, i: number): ObjRt {
  const camps = (o.camps ?? []).map((c, k) => ({ c, tag: `${r.tag(i)}:${k}`, key: `${r.s.stage}.${i}.${k}`, size: groupSize(c.g), p: spot(c.at, 1.2), up: false }));
  const d = r.s.d;
  const off = G.ctx.bus.on('enemy:killed', ({ enemy, byPlayer }) => {
    const c = camps.find((q) => q.tag === enemy.tag);
    if (c) { d[c.key] = Math.min(c.size, (d[c.key] ?? 0) + 1); r.add(i); return; }
    if (camps.length || !byPlayer) return;
    if (o.kinds && !o.kinds.includes(enemy.kind)) return;
    if (o.region && G.ctx.world.regionAt(enemy.pos.x, enemy.pos.z) !== o.region) return;
    r.add(i);
  });
  let t = 0;
  const tmp = new THREE.Vector3();
  return {
    pos() {
      for (const c of camps) {
        if ((d[c.key] ?? 0) >= c.size) continue;
        if (playerDist(c.p) > 45) return c.p;
        let best: Enemy | null = null, bd = 1e9;
        for (const e of G.ctx.enemies.list) if (e.tag === c.tag && e.alive && playerDist(e.pos) < bd) { bd = playerDist(e.pos); best = e; }
        return best ? tmp.copy(best.pos) : c.p;
      }
      return o.at ? spot(o.at) : null;
    },
    update(dt) {
      t -= dt;
      if (t > 0) return;
      t = 0.5;
      for (const c of camps) {
        const left = c.size - (d[c.key] ?? 0);
        if (left <= 0) continue;
        const dist = playerDist(c.p);
        if (dist < 58 && alive(c.tag) === 0) {
          const g = expand(c.c.g).slice(c.size - left).map((k) => [k, 1] as [typeof k, number]);
          spawnGroup(g, c.p, { tag: c.tag, level: r.level, elite: c.c.elite, r: c.c.r });
          if (!c.up) { c.up = true; regionTaunt(c.c.say); }
        } else if (dist > 170 && alive(c.tag)) G.ctx.enemies.clear(c.tag);
      }
    },
    dispose() { off(); for (const c of camps) G.ctx.enemies.clear(c.tag); },
  };
}

function use(r: Run, o: UseObj, i: number): ObjRt {
  const { ctx } = G;
  const live: { k: number; p: THREE.Vector3; g: THREE.Group; gl: THREE.Sprite; off: () => void }[] = [];
  const s = r.s;
  const drop = (v: (typeof live)[number], keepProp: boolean) => {
    v.off();
    v.gl.removeFromParent();
    if (!keepProp) v.g.removeFromParent();
    live.splice(live.indexOf(v), 1);
  };
  const kept: THREE.Group[] = [];
  o.spots.forEach((at, k) => {
    if (s.mask[i] & (1 << k)) return;
    const p = spot(at, 0.6);
    const g = prop(o.prop ?? 'none');
    g.position.copy(p);
    g.rotation.y = xz(at).yaw + (k * 1.7) % 6.28;
    if (o.scale) g.scale.setScalar(o.scale);
    const gl = glint(0xffd98a, 0.8);
    gl.position.set(p.x, p.y + 1.15, p.z);
    ctx.scene.add(g, gl);
    const ready = () => (!o.night || ctx.gfx.isNight());
    const off = ctx.interact.add({
      id: `${r.tag(i)}:${k}`, pos: p, radius: 2.6, hold: o.hold,
      prompt: () => (G.busy ? null : ready() ? o.verb : 'Too bright. Come back after dark'),
      onUse() {
        if (!ready()) return;
        if (o.quiet && ctx.quests.wanted > 0) { ctx.ui.toast('Not with guards on your tail', undefined, '👁'); return; }
        const v = live.find((q) => q.k === k);
        if (!v) return;
        drop(v, !!o.keep);
        if (o.keep) kept.push(g);
        s.mask[i] |= 1 << k;
        ctx.player.view?.play(o.hold ? 'work' : 'pickup', { layer: 'upper' });
        sfx(o.sfx ?? (o.item ? 'pickup' : 'use'), p);
        ctx.vfx.burst(gl.position, { count: 10, color: 0xffd98a, speed: 2, size: 0.07, life: 0.6, up: 2 });
        if (o.item) ctx.arsenal.addItem(o.item, 1);
        const line = o.say?.[Math.min(r.have(i), (o.say?.length ?? 1) - 1)];
        if (line && r.have(i) < (o.say?.length ?? 0)) radio(line);
        o.on?.(k);
        if (o.guard) spawnGroup(o.guard, p, { tag: r.tag(i) + 'g', level: r.level, alerted: true, r: 8 });
        r.add(i);
      },
    });
    live.push({ k, p, g, gl, off });
  });
  let t = 0;
  const fuzz = new THREE.Vector3();
  return {
    pos() {
      let best: THREE.Vector3 | null = null, bd = 1e9;
      for (const v of live) { const d = playerDist(v.p); if (d < bd) { bd = d; best = v.p; } }
      if (best && o.search && bd > 9) { const a = Math.sin(best.x * 3.1) * 6; return fuzz.set(best.x + a, best.y, best.z - a * 0.7); }
      return best;
    },
    update(dt) {
      t += dt;
      for (const v of live) {
        const d = playerDist(v.p);
        v.gl.visible = d < (o.search ? 22 : 60);
        v.gl.position.y = v.p.y + 1.15 + Math.sin(t * 2 + v.k) * 0.08;
        v.g.visible = d < 160;
        if (o.prop === 'bug') { v.g.rotation.y += dt * 2; v.g.scale.setScalar(0.9 + Math.random() * 0.2); }
      }
    },
    dispose() {
      for (const v of [...live]) drop(v, false);
      for (const g of kept) later(40, () => g.removeFromParent());
    },
  };
}

function have(r: Run, o: HaveObj, i: number): ObjRt {
  let t = 0;
  return {
    pos: () => (o.at ? spot(o.at) : null),
    update(dt) {
      t -= dt;
      if (t > 0) return;
      t = 0.3;
      const n = Math.min(o.n, G.ctx.arsenal.count(o.item));
      if (n > r.have(i)) r.add(i, n - r.have(i));
      else if (n < r.have(i)) r.s.have[i] = n;
    },
    dispose: () => undefined,
  };
}

function drops(r: Run, o: DropObj, i: number): ObjRt {
  let miss = 0;
  const off = G.ctx.bus.on('enemy:killed', ({ enemy }) => {
    if (!o.kinds.includes(enemy.kind) || playerDist(enemy.pos) > 60) return;
    if (Math.random() < o.chance || ++miss >= Math.ceil(1 / o.chance)) {
      miss = 0;
      G.ctx.vfx.text(enemy.pos, `+1 ${o.label}`, '#ffe08a');
      sfx('pickup', enemy.pos);
      r.add(i);
    }
  });
  return { pos: () => (o.at ? spot(o.at) : null), dispose: off };
}

/** Subscribes to every countable player action. */
export function onDo(f: (e: DoEvent) => void): () => void {
  const b = G.ctx.bus;
  const offs = [
    b.on('player:move', (e) => { if (e.kind === 'bulletJump') f('bulletJump'); else if (e.kind === 'slide') f('slide'); else if (e.kind === 'glide') f('glide'); }),
    b.on('player:dodge', (e) => { f('dodge'); if (e.perfect) f('perfect'); }),
    b.on('player:parry', () => f('parry')),
    b.on('player:attack', (e) => f(e.kind)),
    b.on('player:ability', () => f('ability')),
    b.on('mod:install', () => f('modInstall')),
    b.on('rest', () => f('rest')),
    b.on('combat:deal', (e) => { if (e.hit.source?.isPlayer && e.res.procs.length) f('status'); }),
    onNote(f),
  ];
  return () => offs.forEach((x) => x());
}
function doing(r: Run, o: DoObj, i: number): ObjRt {
  const p = o.at ? spot(o.at) : null;
  const off = onDo((e) => { if (e === o.ev && (!p || playerDist(p) < (o.r ?? 30))) r.add(i); });
  const off2 = o.clean ? G.ctx.bus.on('player:hit', () => { if (r.have(i) && !r.isDone(i)) { r.reset(i); G.ctx.ui.toast('Streak broken', 'Start the count again', '💢'); } }) : null;
  let was = 0;
  return {
    pos: () => p,
    update() {
      if (o.ev !== 'combo') return;
      const c = G.ctx.player.combo;
      if (c >= 15 && was < 15) r.add(i);
      was = c;
    },
    dispose() { off(); off2?.(); },
  };
}

function defend(r: Run, o: DefendObj, i: number): ObjRt {
  const { ctx } = G;
  const p = spot(o.at, 1.2), R = o.r ?? 20, tag = r.tag(i), id = `def:${r.def.id}`;
  let t = -1, hp = o.hp, wave = 0, away = 0, drainT = 0;
  const ring = groundRing(Math.min(R, 14), 0xffc24a);
  ring.position.copy(p).y += 0.06;
  ctx.scene.add(ring);
  const fail = (why: string) => {
    t = -1;
    ctx.enemies.clear(tag);
    ctx.ui.bar(id, null);
    ctx.ui.bar(id + 't', null);
    ctx.ui.banner('Failed', why, 'danger');
    sfx('fail');
    restartStage(r, i);
  };
  const off = ctx.bus.on('player:death', () => { if (t >= 0) fail('You were knocked out. Try again'); });
  return {
    pos: () => p,
    update(dt) {
      const d = playerDist(p);
      if (t < 0) { if (d < Math.min(R, 9) && !G.event && !G.busy) { t = 0; G.event = tag; sfx('alarm'); ctx.ui.toast('Hold the line', `${o.secs} seconds`, '🛡'); } return; }
      if (G.busy) return;
      t += dt;
      const due = Math.min(o.waves.length, Math.floor(t / (o.secs / o.waves.length)) + 1);
      if (wave < due) {
        // come from the side the player isn't on
        const a = Math.atan2(p.x - ctx.player.pos.x, p.z - ctx.player.pos.z) + (Math.random() - 0.5) * 2;
        const g = o.gates && xz(o.gates[wave % o.gates.length]);
        spawnGroup(o.waves[wave++], g ?? { x: p.x + Math.sin(a) * R, z: p.z + Math.cos(a) * R }, { tag, level: r.level, alerted: true, r: g ? 2.5 : 6, leash: 90 });
      }
      drainT -= dt;
      if (drainT <= 0) {
        drainT = 0.5;
        let n = 0;
        for (const e of ctx.enemies.list) if (e.tag === tag && e.alive && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 9) n++;
        hp -= Math.min(4, n) * 0.5;
        ctx.ui.bar(id, { label: o.label, value: Math.max(0, hp), max: o.hp, color: hp < o.hp * 0.35 ? '#e5483a' : '#8fc34a' });
        ctx.ui.bar(id + 't', { label: 'Hold out', value: t, max: o.secs, color: '#e8b23a' });
      }
      away = d > R * 2.2 ? away + dt : 0;
      if (hp <= 0) fail(`${o.label} fell`);
      else if (away > 10) fail('You left them to it');
      else if (t >= o.secs || (wave >= o.waves.length && t > o.secs * 0.5 && alive(tag) === 0)) r.add(i);
    },
    dispose() {
      off();
      disposeOwn(ring);
      ctx.enemies.clear(tag);
      ctx.ui.bar(id, null);
      ctx.ui.bar(id + 't', null);
      if (G.event === tag) G.event = '';
    },
  };
}

function race(r: Run, o: RaceObj, i: number): ObjRt {
  const { ctx } = G;
  const pts = o.pts.map((p) => spot(p, 1.3));
  const id = `race:${r.def.id}`;
  let t = -1, hits = 0;
  r.reset(i); // a race is run in one go
  const g = gate(0x59d0ff), g2 = gate(0x59d0ff);
  (g2.material as THREE.MeshStandardMaterial).opacity = 0.3;
  const place = () => {
    const k = r.have(i) + 1;
    for (const [m, q] of [[g, k], [g2, k + 1]] as const) {
      m.visible = t >= 0 && q < pts.length;
      if (!m.visible) continue;
      const a = pts[q], b = pts[q - 1];
      m.position.set(a.x, a.y + 1.7, a.z);
      m.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
    }
  };
  ctx.scene.add(g, g2);
  place();
  const fail = (why: string) => {
    if (t < 0) return;
    t = -1;
    ctx.ui.bar(id, null);
    ctx.ui.toast('Run failed', why, '⏱');
    sfx('fail');
    regionTaunt(o.lose);
    r.reset(i);
    place();
  };
  const offs = [
    ctx.interact.add({ id: `${r.tag(i)}:go`, pos: pts[0], radius: 3, prompt: () => (t >= 0 ? null : o.verb), onUse() { t = 0; hits = 0; r.reset(i); place(); sfx('raceStart'); ctx.ui.toast('GO!', `${o.secs} seconds`, '⏱'); } }),
    ctx.bus.on('player:death', () => fail('Knocked out')),
    ctx.bus.on('player:hit', () => { if (t >= 0 && o.hits !== undefined && ++hits > o.hits) fail('Too many spills'); }),
  ];
  return {
    pos: () => pts[t < 0 ? 0 : Math.min(pts.length - 1, r.have(i) + 1)],
    update(dt) {
      if (t < 0) return;
      t += dt;
      ctx.ui.bar(id, { label: `${Math.max(0, o.secs - t).toFixed(1)}s${o.hits !== undefined ? ` · spills ${hits}/${o.hits}` : ''}`, value: Math.max(0, o.secs - t), max: o.secs, color: o.secs - t < 8 ? '#e5483a' : '#59d0ff' });
      if (playerDist(pts[r.have(i) + 1]) < 3.6) { sfx('gate', ctx.player.pos); const last = r.have(i) + 1 >= pts.length - 1; r.add(i); if (!last) place(); return; }
      if (t > o.secs) fail('Out of time');
    },
    dispose() { offs.forEach((f) => f()); disposeOwn(g); disposeOwn(g2); ctx.ui.bar(id, null); },
  };
}

function escort(r: Run, o: EscortObj, i: number): ObjRt {
  const { ctx } = G;
  const pts = o.path.map((p) => spot(p, 0.8));
  const pup = puppet(o.who);
  const start = Math.min(r.have(i), pts.length - 1);
  pup.place(pts[start]);
  let on = false, chat = 0, chatT = 3, far = 0, stuck = 0;
  const tag = r.tag(i), sprung = new Set<number>();
  return {
    pos: () => (on ? pup.pos : pup.pos),
    update(dt) {
      const d = playerDist(pup.pos);
      if (!on) { if (d < 7) { on = true; sfx('tick'); } pup.idle(dt, true); return; }
      const k = r.have(i) + 1;
      if (k >= pts.length) return;
      if (alive(tag) > 0) { pup.scared(dt); return; }
      if (d > 20) { pup.idle(dt, true); far += dt; if (far > 14) { far = 0; bark(pup.who, pick3(['Hello? Keep up!', "I'm not walkin' this alone.", 'Is this a pace thing? Am I too fast?'])); } return; }
      far = 0;
      const was = pup.pos.distanceToSquared(pts[k]);
      pup.walk(pts[k], o.speed ?? 3.4, dt);
      stuck = pup.pos.distanceToSquared(pts[k]) < was - 1e-4 ? 0 : stuck + dt;
      if (stuck > 2.5) { stuck = 0; pup.place(pts[k]); }
      chatT -= dt;
      if (chatT <= 0 && o.chat && chat < o.chat.length) { radio(o.chat[chat++]); chatT = 9; }
      if (Math.hypot(pup.pos.x - pts[k].x, pup.pos.z - pts[k].z) < 1.4) {
        const am = o.ambush?.find((a) => a.i === k);
        r.add(i);
        if (am && !sprung.has(k) && k < pts.length - 1) { sprung.add(k); sfx('alarm'); spawnGroup(am.g, pup.pos, { tag, level: r.level, alerted: true, r: 11 }); }
      }
    },
    dispose() { ctx.enemies.clear(tag); pup.release(); },
  };
}
const pick3 = (a: string[]) => a[Math.floor(Math.random() * a.length)];

function boss(r: Run, o: BossObj, i: number): ObjRt {
  const { ctx } = G;
  const A = ARENAS[o.arena];
  const p = new THREE.Vector3(A.x, ctx.world.heightAt(A.x, A.z), A.z);
  let st: 'wait' | 'intro' | 'fight' | 'won' = 'wait', e: Enemy | null = null, taunt = 0, tauntT = 14, cool = 0, lost = 0;
  const key = `seen.${r.s.stage}`;
  const win = async () => {
    if (st !== 'fight') return;
    st = 'won';
    G.event = '';
    await wait(1.4);
    if (o.outro) {
      const down = e as (Enemy & { yaw?: number }) | null;
      // somebody has to be there to say the last words: the boss gets back up for them
      if (down) { down.view.root.visible = false; await bossCine(o.kind, o.arena, o.outro(), { pos: down.pos, yaw: down.yaw ?? 0 }); } else await cine(o.outro());
    }
    r.add(i);
  };
  const theirs = () => ctx.enemies.list.some((q) => q.echo && q.alive && q.kind === o.kind);
  const stop = () => {
    if (st !== 'fight') return;
    st = 'wait';
    cool = 3;
    G.event = '';
    endBoss();
    e = null;
  };
  const offs = [
    ctx.bus.on('boss:end', (q) => { if (q.kind === o.kind) { if (q.won) void win(); else if (st === 'fight') { st = 'wait'; cool = 4; G.event = ''; e = null; } } }),
    ctx.bus.on('enemy:killed', (q) => {
      if (e && q.enemy === e) void win();
      else if (q.enemy.echo && q.enemy.kind === o.kind && q.byPlayer && st !== 'won') { e = null; st = 'fight'; void win(); }
    }),
    // knocked out by the boss: wake at the edge of the arena, not a long walk away at some shrine
    ctx.bus.on('player:death', () => {
      const again = st === 'fight';
      // friends still swinging keep the boss in the ring
      if (again && ctx.coop?.near(A.x, A.z, A.r + 20)) { retry = true; return; }
      stop(); cool = 6;
      if (again) retry = true;
    }),
    ctx.bus.on('player:respawn', () => {
      if (!retry) return;
      retry = false;
      later(0.1, () => {
        const dx = door.x - A.x, dz = door.z - A.z, l = Math.hypot(dx, dz) || 1, k = Math.max(l, A.r * 0.9) / l;
        const x = A.x + dx * k, z = A.z + dz * k, free = isFree(x, z, 0.6);
        ctx.player.teleport(free ? x : door.x, free ? z : door.z, Math.atan2(A.x - door.x, A.z - door.z));
        cool = 5;
        ctx.ui.toast('Back on your trotters', 'Walk in when you are ready', '🐷');
      });
    }),
  ];
  let retry = false;
  const door = new THREE.Vector3(A.x, 0, A.z + A.r * 0.7);
  return {
    pos: () => (st === 'fight' && e ? e.pos : p),
    update(dt) {
      cool -= dt;
      const d = playerDist(p);
      if (st === 'wait' && theirs()) cool = Math.max(cool, 1);
      if (st === 'wait' && cool <= 0 && d < A.r * 0.85 && ctx.player.alive && !G.event && !G.busy && !ctx.enemies.boss) {
        st = 'intro';
        G.event = `boss:${o.kind}`;
        void (async () => {
          let mark: THREE.Vector3 | undefined;
          if (o.intro && !r.s.d[key]) { r.s.d[key] = 1; mark = await bossCine(o.kind, o.arena, o.intro()); }
          if ((st as string) !== 'intro') return;
          // a friend's game brought the boss out while we were talking: fight that one
          if (theirs()) { st = 'wait'; cool = 1; G.event = ''; return; }
          // enemies grow faster than Kenji does, so being ahead must not make the boss much bigger
          const lv = o.lv + Math.max(0, Math.min(2, ctx.player.playerLevel() - o.lv - 3));
          door.copy(ctx.player.pos);
          e = startBoss(o.kind, o.arena, lv, mark);
          st = 'fight';
        })();
      } else if (st === 'fight') {
        if (d > A.r + 55 && !retry && ctx.player.alive) { stop(); ctx.ui.toast('You left the fight', 'They will be waiting', '🏃'); return; }
        // the boss vanished without an event (despawned by something else)
        lost = e && !ctx.enemies.list.includes(e) && ctx.enemies.list.length >= 0 && !ctx.enemies.boss ? lost + dt : 0;
        if (lost > 6) { lost = 0; if (e && e.hp <= 0) void win(); else stop(); }
        tauntT -= dt;
        if (o.taunts && taunt < o.taunts.length && tauntT <= 0) { const [w, t] = o.taunts[taunt]; if (bark(w, t)) { taunt++; tauntT = 17; } }
      }
    },
    dispose() { offs.forEach((f) => f()); if (st === 'fight') stop(); if (G.event === `boss:${o.kind}`) G.event = ''; },
  };
}

function still(r: Run, o: StillObj, i: number): ObjRt {
  const { ctx } = G;
  const p = spot(o.at), R = o.r ?? 2.2, id = `still:${r.def.id}`;
  const ring = groundRing(R, 0x9fe8ff);
  ring.position.copy(p).y += 0.05;
  ctx.scene.add(ring);
  let t = 0, n = 0;
  const slip = () => { if (t > 1.5) { ctx.ui.toast('You moved', `${t.toFixed(0)} of ${o.secs} seconds`, '🧘'); sfx('fail'); } t = 0; n = 0; ctx.ui.bar(id, null); };
  const offs = [ctx.bus.on('player:attack', slip), ctx.bus.on('player:move', slip), ctx.bus.on('player:dodge', slip)];
  return {
    pos: () => p,
    update(dt) {
      if (playerDist(p) > R) { if (t) slip(); return; }
      const v = ctx.player.vel;
      if (Math.hypot(v.x, v.z) > 0.7) { if (t) slip(); return; }
      t += dt;
      ctx.ui.bar(id, { label: 'Do nothing', value: t, max: o.secs, color: '#9fe8ff' });
      if (n < o.chat.length && t > ((n + 0.35) / o.chat.length) * o.secs) { ctx.ui.subtitle(...sub(o.chat[n++])); }
      if (t >= o.secs) r.add(i);
    },
    dispose() { offs.forEach((f) => f()); disposeOwn(ring); ctx.ui.bar(id, null); },
  };
}
import { WHO } from './core';
const sub = (s: Say): [string, string, number] => [WHO[s[0]][0], s[1], 3.6];

const KEY: Partial<Record<DoEvent, string>> = { light: 'L', heavy: 'H', ranged: 'R', slam: 'S', slide: 'C', dodge: 'D' };
function seq(r: Run, o: SeqObj, i: number): ObjRt {
  const p = o.at ? spot(o.at) : null;
  let buf = '', gap = 0;
  const key = (c: string) => {
    if (p && playerDist(p) > (o.r ?? 16)) return;
    buf = (gap > 1.7 ? '' : buf) + c;
    gap = 0;
    const want = o.seqs[r.have(i)];
    if (buf.endsWith(want)) {
      buf = '';
      G.ctx.vfx.text(G.ctx.player.pos, o.names[r.have(i)], '#9fe8ff');
      G.ctx.ui.toast(o.names[r.have(i)], 'Clean form', '🥋', 'uncommon');
      r.add(i);
    }
  };
  const offs = [
    onDo((e) => { const c = KEY[e]; if (c) key(c); }),
    G.ctx.bus.on('player:move', (e) => { if (e.kind === 'jump' || e.kind === 'doubleJump') key('J'); }),
  ];
  return {
    pos: () => p, update(dt) { gap += dt; if (gap > 1.7) buf = ''; }, dispose: () => offs.forEach((f) => f()),
    /** The next form, spelled out in the player's own keys, with a tick on what has landed. */
    text() {
      const n = r.have(i), want = o.seqs[n];
      if (!want) return o.text;
      let got = 0;
      for (let k = want.length - 1; k > 0 && !got; k--) if (buf.endsWith(want.slice(0, k))) got = k;
      const inp = G.ctx.input, K: Record<string, string> = { L: inp.label('light'), H: inp.label('heavy'), D: inp.label('dodge'), J: inp.label('jump'), S: inp.label('heavy') + ' in the air', C: inp.label('slide') };
      return `${o.names[n].split(' (')[0]}: ${[...want].map((c, k) => (k < got ? '✓ ' : '') + (K[c] ?? c)).join(', then ')}`;
    },
  };
}

function custom(r: Run, o: CustomObj, i: number): ObjRt {
  const h = o.make({ ok: (n = 1) => r.add(i, n), reset: () => r.reset(i), have: () => r.have(i), level: r.level, tag: r.tag(i) });
  const v = new THREE.Vector3();
  return {
    pos() { const q = h.pos?.() ?? (o.at ? spot(o.at) : null); return q ? v.set(q.x, G.ctx.world.heightAt(q.x, q.z), q.z) : null; },
    update: (dt) => h.update?.(dt),
    dispose: () => h.clean?.(),
  };
}
const talk = (_r: Run, o: TalkObj): ObjRt => ({ pos: () => npcPos(o.npc), dispose: () => undefined });

export function makeObjective(r: Run, o: Obj, i: number): ObjRt {
  const rt = ((): ObjRt => {
    if (r.isDone(i)) return { dispose: () => undefined };
    switch (o.t) {
      case 'talk': return talk(r, o);
      case 'goto': return goto(r, o, i);
      case 'kill': return kill(r, o, i);
      case 'use': return use(r, o, i);
      case 'have': return have(r, o, i);
      case 'drop': return drops(r, o, i);
      case 'do': return doing(r, o, i);
      case 'defend': return defend(r, o, i);
      case 'race': return race(r, o, i);
      case 'escort': return escort(r, o, i);
      case 'boss': return boss(r, o, i);
      case 'still': return still(r, o, i);
      case 'seq': return seq(r, o, i);
      case 'custom': return custom(r, o, i);
    }
  })();
  // dispose at most once (finishing an objective and then the stage both call it)
  let gone = false;
  const d = rt.dispose;
  rt.dispose = () => { if (!gone) { gone = true; d(); } };
  return rt;
}
export { frame, flag };
