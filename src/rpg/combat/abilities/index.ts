/** 7 suits × 4 abilities. Order is the key order 1-4; the fourth is the big one. */
import * as THREE from 'three';
import type { Combatant, DamageMap, Enemy } from '../../core/types';
import type { Kenji } from '../player';
import { GEAR } from '../gear';
import { silicone } from '../weapons';
import { aimSpot, around, blast, chest, dash, facing, ground, pulse, status, strike } from './kit';
import type { Ability } from './types';

export type { Ability } from './types';

const a = (id: string, name: string, icon: string, cost: number, cd: number, desc: string, cast: Ability['cast'], toggle?: string): Ability => ({ id, name, icon, cost, cd, desc, cast, toggle });
const up = new THREE.Vector3(0, 1, 0);

/* ───────── The Classic Onesie: a tough, direct brawler ───────── */
const tuskCharge = (k: Kenji) => {
  const d = facing(k), seen = new Set<number>(), len = 12 * k.range();
  k.anim.play('headbutt', 0.5);
  k.ctx.audio.sfx('squeal', { pos: k.pos });
  dash(k, d, len, 0.42, () => {
    k.vfx.dust(k.pos, 3);
    for (const c of around(k, 2.1)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      strike(k, c, { blunt: 40, pierce: 35 }, { stagger: 60, kb: 11, status: 0.4 });
      k.melee.addCombo(2);
      k.ctx.hitStop(0.05, 0.08);
    }
  }, () => k.vfx.ring(k.pos, 2.5, 0xffe2b0, 0.35));
};
const warSqueal = (k: Kenji) => k.channel('castRaise', 0.6, () => {
  const r = 9 * k.range();
  k.vfx.ring(k.pos, r, 0xffb0b8, 0.55);
  k.vfx.ring(k.pos, r * 0.6, 0xffe0e0, 0.35);
  k.vfx.shake(0.35, 0.4);
  k.ctx.audio.sfx('squeal', { pos: k.pos, volume: 1 });
  for (const c of around(k, r)) {
    strike(k, c, { blunt: 16 }, { stagger: 45, kb: 5, status: 0 });
    status(k, c, 'pierce', 3);
    k.combat.stun(c, 2.2 * k.duration());
    k.vfx.text(chest(c).setY(c.pos.y + c.height + 0.2), '!?', '#ffd0d0');
  }
}, 0.35);
const mudBath = (k: Kenji) => {
  const dur = 14 * k.duration(), s = k.strength();
  k.channel('cast', 0.5, () => {
    k.buffs.add('mudbath', 'Mud Bath', '🟤', dur, { armor: 1.2 * s, taken: -Math.min(0.5, 0.25 * s), regen: 0.015 * s });
    k.vfx.emit(k.chest(new THREE.Vector3()), { tile: 6, count: 40, color: 0x6a4526, color2: 0x8a6238, size: [0.08, 0.2], speed: [2, 6], life: [0.4, 0.9], gravity: 14, dir: up, spread: 0.8 });
    k.vfx.ring(k.pos, 2.4, 0x7a5230, 0.6);
    k.ctx.audio.sfx('splash', { pos: k.pos });
    let n = 0;
    k.tasks.run(() => {
      if (!k.buffs.has('mudbath')) return false;
      if (n++ % 12 === 0) k.vfx.emit(k.chest(new THREE.Vector3()), { tile: 5, count: 2, color: 0x5a3a20, size: [0.04, 0.08], speed: [0.2, 0.8], life: [0.4, 0.7], gravity: 8, area: 0.5 });
      return true;
    });
  }, 0.4);
};
const bellyMeteor = (k: Kenji) => {
  const to = aimSpot(k, 14 * k.range()), from = k.pos.clone(), r = 7 * k.range(), T = 0.85;
  k.combat.telegraph({ kind: 'circle', pos: to, radius: r }, T, 0xffa040);
  k.enter('cast', T + 0.3);
  k.shielded(T + 0.6);
  k.anim.play('atk1H_jumpChop', T + 0.2, 'full', true);
  k.ctx.audio.sfx('bulletJump');
  k.tasks.run((_, t) => {
    const f = Math.min(1, t / T);
    k.pos.lerpVectors(from, to, f);
    k.pos.y += Math.sin(f * Math.PI) * 6.5;
    k.vel.set(0, 0, 0);
    if (f < 1) return true;
    k.pos.y = to.y + 0.05;
    k.enter('cast', 0.34);
    k.anim.play('jumpLand', 0.34);
    blast(k, k.pos.clone(), r, { blunt: 190, heat: 60 }, { stagger: 100, kb: 12, status: 0.6 });
    k.vfx.explosion(k.pos.clone(), r * 0.65, 0xffb060);
    k.vfx.ring(k.pos, r * 1.15, 0xffe0b0, 0.6);
    k.vfx.dust(k.pos, 34);
    k.vfx.shake(0.75, 0.6);
    k.ctx.hitStop(0.18, 0.1);
    k.ctx.audio.sfx('slam', { pos: k.pos, volume: 1 });
    k.melee.addCombo(6);
    return false;
  });
};

/* ───────── Kingger Mk. IV: area control with wire ───────── */
const arcBolt = (k: Kenji) => {
  let from = k.gear.point('muzzle', new THREE.Vector3());
  let c: Combatant | null = k.rig.target ?? k.rig.best(k.ctx, 0.5, 26 * k.range()) ?? k.nearest(10 * k.range());
  if (!c) return false;
  k.channel('cast', 0.35, () => {
    const seen = new Set<number>();
    from = k.chest(new THREE.Vector3()).addScaledVector(facing(k), 0.5);
    for (let i = 0; i < 6 && c; i++) {
      const hit: Combatant = c, to = chest(hit);
      seen.add(hit.id);
      k.vfx.bolt(from, to, 0xa9c4ff);
      k.vfx.light(to, 0xa9c4ff, 18, 0.15);
      strike(k, hit, { shock: 62 * (1 - i * 0.08) }, { stagger: 35, kb: 2, status: 0.6 });
      from = to;
      c = null;
      let bd = 9 * k.range();
      for (const o of k.combat.combatants) {
        if (!o.alive || seen.has(o.id) || !k.combat.isHostile(k, o)) continue;
        const d = o.pos.distanceTo(hit.pos);
        if (d < bd) { bd = d; c = o; }
      }
    }
    k.ctx.audio.sfx('thunder', { pos: k.pos, volume: 0.6 });
  }, 0.4);
};
const coilTurret = (k: Kenji) => {
  const at = aimSpot(k, 10);
  k.channel('summon', 0.55, () => {
    const g = new THREE.Group(), gfx = k.ctx.gfx;
    const cu = gfx.mat('copper', { metalness: 0.9, roughness: 0.35 }), dk = gfx.mat('metal', { color: 0x3a3d44, metalness: 0.8 });
    const geos: THREE.BufferGeometry[] = [];
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; g.add(m); geos.push(geo); return m; };
    add(new THREE.CylinderGeometry(0.34, 0.42, 0.18, 12), dk, 0.09);
    add(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), dk, 0.8);
    for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.22 - i * 0.012, 0.035, 6, 16), cu, 0.5 + i * 0.14).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.17, 14, 10), cu, 1.55);
    g.position.copy(at);
    k.ctx.scene.add(g);
    const top = at.clone().setY(at.y + 1.55), r = 11 * k.range();
    const gone = () => { g.removeFromParent(); for (const x of geos) x.dispose(); };
    let frame = 0;
    const stop = pulse(k, 14 * k.duration(), 0.55, () => {
      const list = around(k, r, at).sort((x, y) => x.pos.distanceToSquared(at) - y.pos.distanceToSquared(at)).slice(0, 2);
      for (const c of list) {
        const to = chest(c);
        if (!k.ctx.physics.los(top, to)) continue;
        k.vfx.bolt(top, to, 0xa9c4ff);
        k.vfx.light(top, 0x9db8ff, 12, 0.12);
        strike(k, c, { shock: 17 }, { stagger: 8, kb: 0, status: 0.3 });
        if (frame++ % 3 === 0) k.ctx.audio.sfx('zap', { pos: at, volume: 0.35 });
      }
    }, () => { gone(); k.vfx.burst(top, { count: 20, color: 0xa9c4ff, speed: 5, size: 0.08, life: 0.5, gravity: 6 }); });
    coils.push(() => { stop(); gone(); });
    while (coils.length > 2) coils.shift()!();
    k.vfx.ring(at, 2, 0xa9c4ff, 0.4);
    k.ctx.audio.sfx('craft', { pos: at });
  }, 0.5);
};
/** Standing coils, oldest first: only two at once, and they go when Kenji does. */
const coils: (() => void)[] = [];
export const clearSummons = () => { for (const c of coils.splice(0)) c(); };
const staticShell = (k: Kenji) => {
  const dur = 14 * k.duration();
  k.channel('castRaise', 0.5, () => {
    k.shield = Math.max(k.shield, k.maxShield * Math.min(2.5, 1 + 0.6 * k.strength()));
    k.buffs.add('staticShell', 'Static Shell', '🫧', dur, { shock: 0.35 * k.strength() });
    k.vfx.ring(k.pos, 3, 0xa9c4ff, 0.5);
    k.ctx.audio.sfx('shock', { pos: k.pos });
    pulse(k, dur, 0.7, () => {
      if (!k.buffs.has('staticShell')) return;
      const c0 = k.chest(new THREE.Vector3());
      const o = new THREE.Vector3().randomDirection().multiplyScalar(1.1).add(c0);
      k.vfx.bolt(c0, o, 0xc0d4ff);
      for (const c of around(k, 3.8 * k.range())) {
        k.vfx.bolt(c0, chest(c), 0xa9c4ff);
        strike(k, c, { shock: 14 }, { stagger: 14, kb: 1.5, status: 0.25 });
      }
    });
  }, 0.4);
};
const thunderdome = (k: Kenji) => k.channel('castLong', 0.9, () => {
  const at = k.pos.clone(), r = 13 * k.range();
  k.combat.telegraph({ kind: 'circle', pos: at, radius: r }, 0.5, 0x88a8ff);
  k.vfx.ring(at, r, 0xa9c4ff, 0.8);
  k.ctx.audio.sfx('thunder', { pos: at, volume: 1 });
  pulse(k, 4.2 * k.duration(), 0.3, (i) => {
    const list = around(k, r, at);
    const c = list.length ? list[i % list.length] : null;
    const p = c ? chest(c) : ground(k, at.clone().add(new THREE.Vector3((Math.random() - 0.5) * r * 1.6, 0, (Math.random() - 0.5) * r * 1.6)));
    k.vfx.bolt(p.clone().setY(p.y + 13), p, 0xbfd0ff);
    k.vfx.light(p, 0xa9c4ff, 40, 0.2, 14);
    k.vfx.burst(p, { count: 10, color: 0xcfe0ff, speed: 5, size: 0.07, life: 0.35, gravity: 8 });
    blast(k, p, 3.4, { shock: 75 }, { stagger: 45, kb: 2, status: 0.5 });
    k.vfx.shake(0.18, 0.2);
    if (i % 2 === 0) k.ctx.audio.sfx('thunder', { pos: p, volume: 0.45, pitch: 0.9 + Math.random() * 0.3 });
  });
}, 0.5);

/* ───────── River Monk Gi: counters and flow ───────── */
const waterPalm = (k: Kenji) => k.channel('punch', 0.4, () => {
  const d = facing(k), from = k.chest(new THREE.Vector3());
  k.ctx.audio.sfx('splash', { pos: k.pos });
  k.vfx.emit(from.clone().addScaledVector(d, 0.6), { tile: 6, count: 60, color: 0xbfe6ff, color2: 0xffffff, size: [0.08, 0.22], speed: [9, 20], life: [0.25, 0.55], dir: d, spread: 0.35, stretch: true, drag: 2.5 });
  for (const c of k.combat.query(k, k.pos, 10 * k.range(), d, THREE.MathUtils.degToRad(75))) {
    strike(k, c, { cold: 45, blunt: 12 }, { stagger: 65, kb: 15, status: 0.6 });
    status(k, c, 'cold', 2);
  }
}, 0.35);
const stillWater = (k: Kenji) => {
  const dur = 5 * k.duration();
  k.autoParry = dur;
  k.buffs.add('stillWater', 'Still Water', '💧', dur, { energyRegen: 0.5 }, 1, () => { k.autoParry = 0; });
  k.anim.play('block', 0.4, 'upper');
  k.vfx.ring(k.pos, 2.2, 0x9fdcff, 0.6);
  k.ctx.audio.sfx('freeze', { pos: k.pos, volume: 0.5 });
  k.tasks.run(() => {
    if (!k.buffs.has('stillWater')) { k.autoParry = 0; if (!k.melee.blocking && !k.melee.busy && k.mode === 'move') k.anim.stop(); return false; }
    if (Math.random() < 0.3) k.vfx.emit(k.chest(new THREE.Vector3()), { tile: 11, count: 1, color: 0xcfeeff, size: [0.05, 0.1], speed: [0.2, 0.6], life: [0.5, 1], gravity: -1.5, area: 0.8, alpha: 0.6 });
    return true;
  });
};
const koiStep = (k: Kenji) => {
  const t = k.rig.target ?? k.rig.best(k.ctx, 0.5, 18 * k.range()) ?? k.nearest(8 * k.range());
  const before = k.chest(new THREE.Vector3());
  if (t) {
    const d = new THREE.Vector3(t.pos.x - k.pos.x, 0, t.pos.z - k.pos.z).normalize();
    k.teleport(t.pos.x - d.x * (t.radius + 0.9), t.pos.z - d.z * (t.radius + 0.9), Math.atan2(d.x, d.z));
  } else {
    const d = facing(k), n = Math.max(1, k.ctx.physics.raycast(before, d, 9) - 0.6);
    k.teleport(k.pos.x + d.x * n, k.pos.z + d.z * n, k.camYaw);
  }
  k.shielded(0.5);
  k.vfx.streak(before, k.chest(new THREE.Vector3()), 0.25, 0x9fdcff, 0.9);
  k.vfx.tracer(before, k.chest(new THREE.Vector3()), 0.18, 0x9fdcff, 0.3);
  k.anim.play('atkDual_slice', 0.35);
  k.ctx.audio.sfx('dodge', { pos: k.pos });
  pulse(k, 0.3, 0.15, () => {
    for (const c of around(k, 3)) { strike(k, c, { slash: 38, cold: 16 }, { stagger: 30, kb: 2, status: 0.5 }); k.melee.addCombo(1); }
    k.vfx.ring(k.pos, 3, 0xcfeeff, 0.3);
  });
};
const torrent = (k: Kenji) => {
  const at = aimSpot(k, 18), r = 8 * k.range();
  k.channel('castLong', 0.7, () => {
    k.combat.telegraph({ kind: 'circle', pos: at, radius: r }, 3, 0x4ab0e8);
    k.ctx.audio.sfx('splash', { pos: at, volume: 1 });
    pulse(k, 3, 0.25, (i) => {
      for (let j = 0; j < 14; j++) {
        const ang = i * 0.7 + (j / 14) * Math.PI * 2, rr = r * (1 - ((j * 3 + i) % 14) / 18);
        const p = new THREE.Vector3(at.x + Math.cos(ang) * rr, at.y + 0.3 + (1 - rr / r) * 1.6, at.z + Math.sin(ang) * rr);
        k.vfx.emit(p, { tile: 6, count: 2, color: 0xbfe6ff, size: [0.1, 0.22], speed: [2, 5], life: [0.25, 0.45], dir: new THREE.Vector3(-Math.sin(ang), 0.35, Math.cos(ang)), spread: 0.15, stretch: true, alpha: 0.85 });
      }
      for (const c of around(k, r, at)) {
        if (!c.isBoss) {
          const dx = at.x - c.pos.x, dz = at.z - c.pos.z, d = Math.hypot(dx, dz);
          if (d > 1.2) { c.vel.x += (dx / d) * 5 - (dz / d) * 2; c.vel.z += (dz / d) * 5 + (dx / d) * 2; c.pos.x += (dx / d) * 0.7; c.pos.z += (dz / d) * 0.7; }
        }
        if (i % 2 === 0) strike(k, c, { cold: 20 }, { stagger: 20, kb: 0, status: 0.5, tags: ['ability', 'quiet'] });
      }
    }, () => {
      blast(k, at, r, { cold: 90, blunt: 60 }, { stagger: 90, kb: 11, status: 0.8 });
      k.vfx.explosion(at, r * 0.55, 0x9fdcff);
      k.vfx.shake(0.4, 0.4);
    });
  }, 0.5);
};

/* ───────── Any% Tracksuit: speed ───────── */
const skip = (k: Kenji) => {
  const stick = k.wish.lengthSq() > 0.1 ? k.wish.clone().setY(0).normalize() : facing(k);
  const from = k.chest(new THREE.Vector3()), seen = new Set<number>();
  const n = Math.max(0.5, k.ctx.physics.raycast(from, stick, 10 * k.range()) - 0.6);
  for (let i = 0; i <= n; i += 1.5) {
    const p = new THREE.Vector3(k.pos.x + stick.x * i, k.pos.y, k.pos.z + stick.z * i);
    for (const c of around(k, 2, p)) if (!seen.has(c.id)) { seen.add(c.id); strike(k, c, { blunt: 24, slash: 16 }, { stagger: 35, kb: 3 }); k.melee.addCombo(1); }
  }
  k.vel.set(stick.x * 8, Math.max(0, k.vel.y), stick.z * 8);
  k.pos.x += stick.x * n;
  k.pos.z += stick.z * n;
  k.pos.y = Math.max(k.pos.y, k.ctx.physics.floorAt(k.pos.x, k.pos.z, k.pos.y + 1.2).y);
  k.shielded(0.35);
  const to = k.chest(new THREE.Vector3());
  k.vfx.tracer(from, to, 0.35, 0x8affc0, 0.25);
  for (let i = 0; i < 4; i++) k.vfx.emit(from.clone().lerp(to, i / 4), { tile: 0, count: 5, color: 0x8affc0, size: [0.06, 0.12], speed: [0.2, 1], life: [0.2, 0.5], add: true, gain: 1.6, area: 0.4 });
  k.ctx.audio.sfx('glitch', { pos: k.pos, volume: 0.6 });
};
const framePerfect = (k: Kenji) => {
  const s = k.strength(), dur = 10 * k.duration();
  k.buffs.add('framePerfect', 'Frame Perfect', '⏱️', dur, { speed: 0.3 * s, attackSpeed: 0.35 * s, fireRate: 0.35 * s, crit: 0.1 * s });
  k.vfx.ring(k.pos, 2.5, 0x8affc0, 0.45);
  k.ctx.audio.sfx('supercharge', { pos: k.pos, volume: 0.6 });
  let t = 0;
  k.tasks.run((dt) => {
    if (!k.buffs.has('framePerfect')) return false;
    if ((t += dt) > 0.07 && Math.hypot(k.vel.x, k.vel.z) > 3) { t = 0; k.vfx.emit(k.chest(new THREE.Vector3()), { tile: 0, count: 2, color: 0x8affc0, size: [0.08, 0.16], life: [0.2, 0.35], add: true, gain: 1.4, area: 0.3 }); }
    return true;
  });
};
const lagSpike = (k: Kenji) => k.channel('cast', 0.4, () => {
  const r = 11 * k.range();
  k.vfx.ring(k.pos, r, 0xb070ff, 0.5);
  k.ctx.audio.sfx('glitch', { pos: k.pos, volume: 1 });
  k.ctx.hitStop(0.2, 0.15);
  for (const c of around(k, r)) {
    strike(k, c, { shock: 20 }, { stagger: 20, kb: 0, status: 0 });
    const s = k.combat.stun(c, 4 * k.duration());
    c.vel.set(0, 0, 0);
    k.vfx.text(chest(c).setY(c.pos.y + c.height + 0.2), 'LAG', '#d0a0ff');
    pulse(k, s, 0.4, () => { if (c.alive) k.vfx.emit(chest(c), { tile: 8, count: 4, color: 0xb070ff, color2: 0x60ffd0, size: [0.05, 0.12], speed: [0.1, 0.5], life: [0.25, 0.4], area: c.radius }); });
  }
}, 0.4);
const anyPercent = (k: Kenji) => {
  const r = 16 * k.range();
  if (!around(k, r).length) return false;
  const start = k.pos.clone(), seen = new Map<number, number>(), n = 10;
  k.shielded(n * 0.13 + 0.8);
  k.enter('cast', n * 0.13 + 0.2);
  k.ctx.audio.sfx('glitch', { pos: k.pos });
  pulse(k, n * 0.13, 0.13, () => {
    // least-visited first, nearest breaking ties
    const list = around(k, r, start).sort((x, y) => (seen.get(x.id) ?? 0) - (seen.get(y.id) ?? 0) || x.pos.distanceToSquared(k.pos) - y.pos.distanceToSquared(k.pos));
    const c = list[0];
    if (!c || !k.alive || (seen.get(c.id) ?? 0) >= 5) return;
    seen.set(c.id, (seen.get(c.id) ?? 0) + 1);
    const from = k.chest(new THREE.Vector3()), ang = Math.random() * Math.PI * 2;
    k.pos.set(c.pos.x + Math.sin(ang) * (c.radius + 0.8), c.pos.y + 0.05, c.pos.z + Math.cos(ang) * (c.radius + 0.8));
    k.yaw = ang + Math.PI;
    k.turnTo(k.yaw, true);
    k.anim.play(Math.random() < 0.5 ? 'atkDual_slice' : 'atkDual_chop', 0.16);
    k.vfx.tracer(from, chest(c), 0.14, 0x8affc0, 0.35);
    strike(k, c, { slash: 70, pierce: 25 }, { stagger: 45, kb: 1, status: 0.5, crit: 0.4 });
    k.ctx.audio.sfx('slash', { pos: c.pos, pitch: 1 + Math.random() * 0.4 });
    k.melee.addCombo(1);
  }, () => { k.enter('move'); k.vfx.ring(k.pos, 3, 0x8affc0, 0.4); });
};

/* ───────── The Wireframe: trickery ───────── */
const polySpikes = (k: Kenji) => k.channel('atk1H_chop', 0.45, () => {
  const d = facing(k), len = 16 * k.range(), seen = new Set<number>(), start = k.pos.clone();
  const geo = new THREE.TetrahedronGeometry(0.5).scale(0.7, 2.2, 0.7), mat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, wireframe: true });
  const made: THREE.Mesh[] = [];
  k.ctx.audio.sfx('glitch', { pos: k.pos });
  pulse(k, 0.5, 0.05, (i) => {
    const p = ground(k, start.clone().addScaledVector(d, 1.5 + (i / 10) * len));
    for (const off of [-0.6, 0.6]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(p.x + d.z * off, p.y + 0.6, p.z - d.x * off);
      m.rotation.set(Math.random() * 0.4, Math.random() * 3, off * 0.4);
      k.ctx.scene.add(m);
      made.push(m);
    }
    k.vfx.burst(p, { count: 6, color: 0x9fe8ff, speed: 3, size: 0.07, life: 0.4, gravity: 8, up: 1 });
    for (const c of around(k, 2.2, p)) if (!seen.has(c.id)) {
      seen.add(c.id);
      strike(k, c, { pierce: 60, cold: 14 }, { stagger: 70, kb: 3, status: 0.6 });
      if (!c.isBoss) c.vel.y = 7;
    }
  });
  k.tasks.after(1.4, () => { for (const m of made) m.removeFromParent(); geo.dispose(); mat.dispose(); });
}, 0.45);
const cloak = (k: Kenji) => {
  const dur = 10 * k.duration();
  k.invisible = true;
  k.buffs.add('cloak', 'Cloaked', '👻', dur, { melee: 1.5 * k.strength(), ranged: 0.75 * k.strength(), speed: 0.2, crit: 0.25 }, 1, () => {
    k.invisible = false;
    k.view.setOpacity?.(1);
    k.vfx.ring(k.pos, 1.6, 0x9fe8ff, 0.3);
  });
  k.vfx.emit(k.chest(new THREE.Vector3()), { tile: 8, count: 30, color: 0x9fe8ff, size: [0.05, 0.12], speed: [1, 3], life: [0.3, 0.7], add: true, gain: 1.5, area: 0.5 });
  k.ctx.audio.sfx('glitch', { pos: k.pos, volume: 0.5 });
  let t = 0, grace = 0.2;
  const off = k.ctx.bus.on('combat:deal', (e) => {
    // one good ambush, then the render catches up
    if (e.hit.source === k && e.hit.kind !== 'ability' && e.hit.kind !== 'status' && grace <= 0) k.tasks.after(0.15, () => k.buffs.remove('cloak'));
  });
  k.tasks.run((dt) => {
    grace -= dt;
    if (!k.buffs.has('cloak')) { off(); k.invisible = false; return false; }
    if ((t -= dt) <= 0) {
      t = 0.5;
      for (const c of k.combat.combatants) {
        const e = c as Enemy & { calm?(): void };
        if (e !== (k as Combatant) && !e.isBoss && e.alerted && e.pos.distanceTo(k.pos) > 3) e.calm?.();
      }
    }
    return true;
  });
};
const corrupt = (k: Kenji) => k.channel('castRaise', 0.55, () => {
  const r = 10 * k.range();
  k.vfx.ring(k.pos, r, 0xffe27a, 0.6);
  k.ctx.audio.sfx('glitch', { pos: k.pos, volume: 0.9 });
  for (const c of around(k, r)) {
    strike(k, c, { cold: 10, shock: 10 }, { stagger: 30, kb: 1, status: 0 });
    status(k, c, 'radiation', Math.round(2 * k.duration()));
    status(k, c, 'magnetic', 3);
    k.vfx.emit(chest(c), { tile: 8, count: 14, color: 0xffe27a, color2: 0x9fe8ff, size: [0.05, 0.12], speed: [1, 3], life: [0.4, 0.8], area: c.radius });
  }
}, 0.4);
const deleteKey = (k: Kenji) => {
  const r = 11 * k.range();
  if (!around(k, r).length) return false;
  k.channel('castLong', 1, () => {
    const marked = around(k, r);
    k.vfx.ring(k.pos, r, 0xff5070, 0.6);
    k.ctx.audio.sfx('charge', { pos: k.pos });
    for (const c of marked) {
      k.combat.telegraph({ kind: 'circle', pos: c.pos, radius: c.radius + 0.4 }, 1.1, 0xff3060);
      k.combat.stun(c, 1.3);
      k.vfx.text(chest(c).setY(c.pos.y + c.height + 0.3), 'DEL', '#ff7090');
    }
    k.tasks.after(1.1, () => {
      k.ctx.hitStop(0.22, 0.1);
      k.vfx.shake(0.5, 0.4);
      k.ctx.audio.sfx('glitch', { pos: k.pos, volume: 1 });
      for (const c of marked) {
        if (!c.alive) continue;
        const p = chest(c);
        k.vfx.emit(p, { tile: 8, count: 34, color: 0x9fe8ff, color2: 0xff5070, size: [0.08, 0.2], speed: [2, 8], life: [0.5, 1], gravity: 6, area: c.radius });
        k.vfx.light(p, 0xff5070, 24, 0.25);
        const cut = c.maxHp * Math.min(0.5, (c.isBoss ? 0.05 : 0.22) * k.strength());
        k.combat.deal(c, { damage: { true: cut + k.power({ true: 90 }).true! }, critChance: 0, critMult: 1, statusChance: 0, stagger: 90, knockback: 2, dir: up.clone(), point: p, source: k, kind: 'ability', tags: ['ability'] });
      }
    });
  }, 0.4);
};

/* ───────── Royal Regalia: the King's bag of tricks ───────── */
const volley = (k: Kenji) => k.channel('throw', 0.4, () => {
  const from = k.chest(new THREE.Vector3()).addScaledVector(facing(k), 0.5);
  const aim = k.ranged.aimPoint(40).clone().sub(from).normalize();
  k.ctx.audio.sfx('throw', { pos: k.pos });
  for (let i = -3; i <= 3; i++) {
    const v = aim.clone().applyAxisAngle(up, i * 0.09 * Math.min(1.5, k.range())).multiplyScalar(36);
    k.combat.projectile({ from: from.clone(), vel: v, gravity: 3, life: 1.6, pierce: 2, source: k, mesh: k.gear.shot('skewer'), trail: 0.06, hit: { damage: k.power({ pierce: 30, heat: 12 }), critChance: 0.2, critMult: 2.2, statusChance: 0.3, stagger: 22, knockback: 3, kind: 'ability', tags: ['ability'] } });
  }
}, 0.35);
const decree = (k: Kenji) => k.channel('castRaise', 0.7, () => {
  const r = 11 * k.range();
  k.vfx.ring(k.pos, r, 0xffd060, 0.7);
  k.vfx.text(k.chest(new THREE.Vector3()).setY(k.pos.y + 2), 'KNEEL', '#ffd860');
  k.ctx.audio.sfx('horn', { pos: k.pos, volume: 0.8 });
  for (const c of around(k, r)) {
    strike(k, c, { blunt: 25 }, { stagger: 90, kb: 0, status: 0 });
    status(k, c, 'corrosive', Math.round(4 * k.strength()));
    k.combat.stun(c, 3 * k.duration());
    c.vel.set(0, -2, 0);
    if (!c.isBoss) c.view?.play('knockdown');
    k.vfx.emit(chest(c).setY(c.pos.y + c.height + 0.3), { tile: 7, count: 3, color: 0xffd060, size: [0.1, 0.2], speed: [0.2, 0.6], life: [0.4, 0.7], add: true, gain: 2 });
  }
}, 0.45);
const royalFeast = (k: Kenji) => k.channel('cast', 0.6, () => {
  const s = k.strength();
  k.combat.heal(k, k.maxHp * Math.min(0.7, 0.3 * s));
  k.shield = k.maxShield;
  k.buffs.add('royalFeast', 'Royal Feast', '🍗', 14 * k.duration(), { damage: 0.3 * s, status: 0.1 * s });
  k.vfx.ring(k.pos, 3.5, 0xffb040, 0.6);
  k.vfx.emit(k.chest(new THREE.Vector3()), { tile: 7, count: 30, color: 0xffc860, color2: 0xfff0c0, size: [0.06, 0.16], speed: [1, 3.5], life: [0.6, 1.2], gravity: -2.5, add: true, gain: 1.8, area: 0.6 });
  k.ctx.audio.sfx('heal', { pos: k.pos });
}, 0.5);
const spitRoast = (k: Kenji) => k.channel('castLong', 0.8, () => {
  const r = 8 * k.range(), dur = 7 * k.duration();
  k.buffs.add('spitRoast', 'Spit Roast', '🔥', dur, { heat: 0.25 * k.strength(), taken: -0.15 });
  k.ctx.audio.sfx('fire', { pos: k.pos, volume: 1 });
  pulse(k, dur, 0.1, (i) => {
    // a rotisserie of flame that follows the King
    for (let j = 0; j < 4; j++) {
      const ang = i * 0.17 + (j / 4) * Math.PI * 2, p = new THREE.Vector3(k.pos.x + Math.cos(ang) * r * 0.75, k.pos.y + 0.1, k.pos.z + Math.sin(ang) * r * 0.75);
      ground(k, p);
      k.vfx.emit(p, { tile: 0, count: 3, color: 0xff7a20, color2: 0xffc040, size: [0.18, 0.4], speed: [1.5, 4], life: [0.3, 0.6], gravity: -6, add: true, gain: 1.6, dir: up, spread: 0.2 });
    }
    if (i % 5) return;
    for (const c of around(k, r)) strike(k, c, { heat: 30 }, { stagger: 16, kb: 1, status: 0.45, tags: ['ability', 'quiet'] });
    if (i % 10 === 0) { k.vfx.ring(k.pos, r, 0xff8a30, 0.45); k.ctx.audio.sfx('fire', { pos: k.pos, volume: 0.35 }); }
  });
}, 0.5);

/* ───────── The Mold Suit: whatever you need, poured ───────── */
const blobGeo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
/** A puddle with lumps in it that grabs whoever is standing there, sets, and peels off when the time is up. */
function splat(k: Kenji, at: THREE.Vector3, r: number, sec: number, who: Combatant[]) {
  const g = new THREE.Group(), m = silicone(k.ctx.gfx);
  const lump = (x: number, z: number, s: number, h: number) => { const o = new THREE.Mesh(blobGeo, m); o.position.set(x, 0.01, z); o.scale.set(s, h, s * (0.8 + Math.random() * 0.4)); o.rotation.y = Math.random() * 6; o.receiveShadow = true; g.add(o); };
  lump(0, 0, r * 0.72, 0.1);
  for (let i = 0; i < 9; i++) { const q = (i / 9) * 6.28 + Math.random() * 0.5, d = r * (0.55 + Math.random() * 0.4); lump(Math.cos(q) * d, Math.sin(q) * d, r * (0.1 + Math.random() * 0.2), 0.05 + Math.random() * 0.07); }
  g.position.copy(at);
  k.ctx.scene.add(g);
  // a boot of silicone round everybody's feet
  const boots = who.map((c) => { const o = new THREE.Mesh(blobGeo, m); o.position.copy(c.pos); o.scale.set(c.radius * 1.45, Math.min(0.75, c.height * 0.3), c.radius * 1.45); k.ctx.scene.add(o); return { o, c }; });
  let t = 0;
  k.tasks.run((dt) => {
    t += dt;
    const grow = Math.min(1, t / 0.18), pop = grow < 1 ? 1 + Math.sin(grow * 3.1) * 0.25 : 1, out = Math.max(0, Math.min(1, (sec - t) / 0.35));
    g.scale.set(grow * pop, out, grow * pop);
    for (const b of boots) { const on = b.c.alive && k.combat.isStuck(b.c); b.o.visible = on; if (on) b.o.position.set(b.c.pos.x, b.c.pos.y, b.c.pos.z); }
    if (t < sec) return true;
    for (const o of [g, ...boots.map((b) => b.o)]) o.removeFromParent();
    return false;
  });
}
const glue = (k: Kenji, at: THREE.Vector3, r: number, sec: number, damage: DamageMap, stagger: number) => {
  const l = around(k, r, at);
  for (const c of l) { strike(k, c, damage, { stagger, kb: 0, status: 0.2 }); k.combat.stick(c, sec); k.vfx.text(chest(c).setY(c.pos.y + c.height + 0.2), 'STUCK', '#8ff0dc'); }
  splat(k, at, r, sec, l);
  k.vfx.emit(at.clone().setY(at.y + 0.3), { tile: 6, count: 26, color: 0x5fd0bd, color2: 0xa8f0e0, size: [0.08, 0.2], speed: [2, 6], life: [0.3, 0.6], gravity: 14, dir: up, spread: 0.8 });
  k.ctx.audio.sfx('splash', { pos: at, volume: 0.8, pitch: 0.7 });
};
const glob = (k: Kenji) => k.channel('throw', 0.42, () => {
  const to = aimSpot(k, 24 * k.range()), from = k.chest(new THREE.Vector3()).addScaledVector(facing(k), 0.5), T = Math.max(0.16, from.distanceTo(to) / 34);
  const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), silicone(k.ctx.gfx));
  k.ctx.scene.add(o);
  k.ctx.audio.sfx('throw', { pos: k.pos });
  k.tasks.run((_, t) => {
    const f = Math.min(1, t / T);
    o.position.lerpVectors(from, to, f); o.position.y += Math.sin(f * Math.PI) * 1.3;
    const w = Math.sin(t * 40) * 0.2; o.scale.set(1 + w, 1 - w, 1 + w * 0.5);
    if (f < 1) return true;
    o.removeFromParent(); o.geometry.dispose();
    glue(k, to, 2.9 * k.range(), 5 * k.duration(), { blunt: 34 }, 30);
    return false;
  });
}, 0.4);
/** Squash what you are holding and pull it out as something else. Never interrupts a fight: the combo carries on and the first swing counts. */
const remold = (k: Kenji) => {
  const id = k.ars.remold(), p = k.gear.point('base', new THREE.Vector3());
  if (k.weaponMode === 'ranged') k.setMode('melee');
  k.critNext = 4;
  k.melee.addCombo(1);
  k.anim.play('atkDual_slice', 0.3, 'upper');
  k.vfx.ring(k.pos, 2.6 * k.range(), 0x8ff0dc, 0.3);
  k.vfx.emit(p, { tile: 6, count: 22, color: 0x5fd0bd, color2: 0xa8f0e0, size: [0.06, 0.16], speed: [1, 4], life: [0.25, 0.5], gravity: 9 });
  k.vfx.text(k.chest(new THREE.Vector3()).setY(k.pos.y + 1.8), GEAR[id].name.toUpperCase(), '#8ff0dc');
  k.ctx.audio.sfx('splash', { pos: k.pos, volume: 0.5, pitch: 1.5 });
  for (const c of around(k, 2.6 * k.range())) strike(k, c, { blunt: 26 }, { stagger: 24, kb: 3, status: 0.2 });
};
/** An oven mitt on a very long arm. */
const longMitt = (k: Kenji) => {
  const c = k.rig.target ?? k.rig.best(k.ctx, 0.5, 20 * k.range()) ?? k.nearest(10 * k.range());
  if (!c) return false;
  k.channel('punch', 0.55, () => {
    const from = k.chest(new THREE.Vector3()).addScaledVector(facing(k), 0.3), m = silicone(k.ctx.gfx);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1, 12).translate(0, 0.5, 0), m), mitt = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14).scale(0.8, 1.15, 0.5), m), thumb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10).scale(0.8, 1.4, 0.8), m);
    thumb.position.set(0.3, -0.05, 0); thumb.rotation.z = -0.6; mitt.add(palm, thumb);
    k.ctx.scene.add(arm, mitt);
    k.ctx.audio.sfx('throw', { pos: k.pos, pitch: 0.7 });
    let hit = false;
    const at = new THREE.Vector3(), d = new THREE.Vector3(), goal = c.pos.clone();
    k.tasks.run((dt, t) => {
      const f = t < 0.16 ? t / 0.16 : Math.max(0, 1 - (t - 0.16) / 0.3);
      if (!hit) goal.copy(chest(c)); else if (!c.isBoss && c.alive) {
        // heavy things come slower; bosses are where you go to them
        d.set(k.pos.x - c.pos.x, 0, k.pos.z - c.pos.z);
        const l = d.length(), stop = c.radius + 1.3;
        if (l > stop) { const q = Math.min(l - stop, dt * 42); c.pos.addScaledVector(d.divideScalar(l), q); }
      }
      at.lerpVectors(from, goal, f);
      arm.position.copy(from); d.copy(at).sub(from); arm.scale.set(1, Math.max(0.01, d.length()), 1); arm.quaternion.setFromUnitVectors(up, d.normalize());
      mitt.position.copy(at); mitt.quaternion.copy(arm.quaternion);
      if (!hit && t >= 0.16) {
        hit = true;
        strike(k, c, { blunt: 70 }, { stagger: 70, kb: 0, status: 0.3 });
        k.combat.stun(c, 1.4 * k.duration());
        k.vfx.ring(chest(c), 1.2, 0x8ff0dc, 0.25);
        k.ctx.audio.sfx('slam', { pos: c.pos, volume: 0.5, pitch: 1.5 });
        k.ctx.hitStop(0.06, 0.1);
        if (c.isBoss) { const q = new THREE.Vector3(c.pos.x - k.pos.x, 0, c.pos.z - k.pos.z), l = q.length(); dash(k, q.normalize(), Math.max(0, l - c.radius - 1.6), 0.26); }
      }
      if (t < 0.46) return true;
      arm.removeFromParent(); mitt.removeFromParent(); arm.geometry.dispose(); palm.geometry.dispose(); thumb.geometry.dispose();
      return false;
    });
  }, 0.3);
};
/** Fill the mold: a wave of it, everybody set solid to the knees, then crack the lot. */
const fullPour = (k: Kenji) => k.channel('castLong', 0.85, () => {
  const at = k.pos.clone(), r = 10 * k.range(), sec = 5 * k.duration();
  k.combat.telegraph({ kind: 'circle', pos: at, radius: r }, 0.5, 0x5fd0bd);
  k.vfx.ring(at, r, 0x8ff0dc, 0.7);
  glue(k, at, r, sec, { blunt: 60 }, 60);
  k.vfx.shake(0.35, 0.4);
  k.tasks.after(Math.min(2.4, sec * 0.6), () => {
    const l = around(k, r, at).filter((c) => k.combat.isStuck(c));
    for (const c of l) { strike(k, c, { blunt: 190, blast: 40 }, { stagger: 90, kb: 1, status: 0.5 }); k.vfx.burst(chest(c), { count: 18, color: 0x5fd0bd, speed: 6, size: 0.12, life: 0.5, gravity: 12 }); k.melee.addCombo(1); }
    if (l.length) { k.ctx.audio.sfx('slam', { pos: at, volume: 1 }); k.vfx.shake(0.5, 0.4); k.ctx.hitStop(0.1, 0.1); }
  });
}, 0.5);

export const ABILITIES: Record<string, Ability[]> = {
  suit_classic: [
    a('tusk_charge', 'Tusk Charge', '🐗', 25, 3, 'Rush forwards, flattening everyone in the way.', tuskCharge),
    a('war_squeal', 'War Squeal', '📢', 35, 8, 'Stun and deflate every enemy that can hear it.', warSqueal),
    a('mud_bath', 'Mud Bath', '🟤', 40, 14, 'A thick coat: much more armour, less damage taken, slow healing.', mudBath),
    a('belly_meteor', 'Belly Meteor', '☄️', 75, 18, 'Leap to the crosshair and land on it with everything you have.', bellyMeteor),
  ],
  suit_tesla: [
    a('arc_bolt', 'Arc Bolt', '⚡', 25, 2, 'Lightning that hops through up to six enemies.', arcBolt),
    a('coil_turret', 'Coil Turret', '🗼', 40, 6, 'Plant a coil that zaps the two nearest enemies. Two at most.', coilTurret),
    a('static_shell', 'Static Shell', '🫧', 35, 12, 'Overfill your marinade and shock anyone who comes close.', staticShell),
    a('thunderdome', 'Thunderdome', '⛈️', 85, 24, 'A private storm over everything nearby.', thunderdome),
  ],
  suit_rivermonk: [
    a('water_palm', 'Water Palm', '🌊', 20, 3, 'A wall of river that throws enemies back and chills them.', waterPalm),
    a('still_water', 'Still Water', '💧', 35, 14, 'Parry everything that comes at you without trying.', stillWater),
    a('koi_step', 'Koi Step', '🐟', 30, 4, 'Appear beside your target and cut twice.', koiStep),
    a('upstream_torrent', 'Upstream Torrent', '🌀', 80, 22, 'A whirlpool that drags enemies together, then breaks.', torrent),
  ],
  suit_speedrunner: [
    a('skip', 'Sequence Skip', '⏩', 18, 1.2, 'Blink forwards through whatever is there, cutting it.', skip),
    a('frame_perfect', 'Frame Perfect', '⏱️', 30, 12, 'Move, swing and shoot much faster.', framePerfect),
    a('lag_spike', 'Lag Spike', '📶', 45, 14, 'Freeze every nearby enemy mid-frame.', lagSpike),
    a('any_percent', 'Any%', '🏁', 80, 20, 'Ten cuts on ten targets in a second and a bit.', anyPercent),
  ],
  suit_wireframe: [
    a('polygon_spikes', 'Polygon Spikes', '🔺', 28, 3, 'A row of untextured spikes erupts forwards and launches.', polySpikes),
    a('cloak', 'Unrendered', '👻', 35, 14, 'Vanish. Your first strike out of hiding hits far harder.', cloak, 'cloak'),
    a('corrupt_mesh', 'Corrupt Mesh', '☢️', 45, 14, 'Enemies forget whose side they are on and lose their marinade.', corrupt),
    a('delete_key', 'Delete Key', '⌫', 90, 25, 'Mark everyone near, then remove a large piece of each.', deleteKey),
  ],
  suit_kebabking: [
    a('skewer_volley', 'Skewer Volley', '🍢', 25, 2.5, 'A fan of burning skewers that go straight through.', volley),
    a('royal_decree', 'Royal Decree', '📜', 35, 12, '"Kneel." They do, and their armour dissolves.', decree),
    a('royal_feast', 'Royal Feast', '🍗', 45, 16, 'Heal, refill your marinade and hit harder.', royalFeast),
    a('spit_roast', 'Spit Roast', '🔥', 85, 24, 'A rotisserie of fire circles you, roasting everything it reaches.', spitRoast),
  ],
  suit_silicone: [
    a('silicone_glob', 'Silicone Glob', '🫠', 22, 2, 'Throw a glob that splats and sticks everyone in it to the ground.', glob),
    a('remold', 'Re-Mold', '🔄', 8, 0.5, 'Squash your weapon and pull it out as the next one. Any melee weapon there is, owned or not.', remold),
    a('long_mitt', 'The Long Mitt', '🧤', 30, 5, 'Reach out with an oven mitt, grab somebody and bring them here.', longMitt),
    a('full_pour', 'Full Pour', '🫗', 80, 22, 'Flood the floor, set everybody solid, then crack the mold.', fullPour),
  ],
};
export const abilitiesOf = (suit: string): Ability[] => ABILITIES[suit] ?? [];
