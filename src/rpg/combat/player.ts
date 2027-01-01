import * as THREE from 'three';
import { ANCHORS } from '../core/layout';
import { stub } from '../core/stub';
import type { ActorView, PlayerApi } from '../core/types';
export function createPlayer(): PlayerApi {
  let grounded = false;
  const p: PlayerApi = stub<PlayerApi>('Kenji', {
    id: 1, faction: 'pig', level: 1, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, radius: 0.4, height: 1.4, hp: 100, maxHp: 100, shield: 50, maxShield: 50, armor: 10,
    healthClass: 'flesh', alive: true, invulnerable: false, statuses: [], isPlayer: true, isBoss: false, stamina: 100, maxStamina: 100, energy: 50, maxEnergy: 100, xp: 0, combo: 0, comboMult: 1, comboTime: 0,
    camYaw: Math.PI, camPitch: -0.2, aiming: false, locked: false, sneaking: false, weaponMode: 'melee', ammo: 0, mag: 0, reserve: 0, reloading: false, quick: null,
    abilityStates: () => [], playerLevel: () => 1,
    init(ctx) { p.view = ctx.chars.create('kenji') as ActorView; ctx.scene.add(p.view.root); p.teleport(ANCHORS.start.x, ANCHORS.start.z, ANCHORS.start.yaw); ctx.combat.register(p); },
    teleport(x, z, yaw = 0) { const c = window.__ctxHeight ?? (() => 12); p.pos.set(x, c(x, z) + 0.1, z); p.yaw = p.camYaw = yaw; },
    update(dt, ctx) {
      window.__ctxHeight = (x, z) => ctx.physics.heightAt(x, z);
      ctx.input.blocked = ctx.ui.menu !== 'none'; ctx.input.wantLock = ctx.ui.menu === 'none';
      p.camYaw -= ctx.input.lookX * 0.0025; p.camPitch = THREE.MathUtils.clamp(p.camPitch - ctx.input.lookY * 0.0025, -1.3, 1.2);
      const m = ctx.input.move(); const s = 7;
      const fx = Math.sin(p.camYaw), fz = Math.cos(p.camYaw);
      p.vel.x = (fx * m.y - fz * m.x) * s; p.vel.z = (fz * m.y + fx * m.x) * s;
      if (m.x || m.y) p.yaw = Math.atan2(p.vel.x, p.vel.z);
      if (grounded && ctx.input.pressed('jump')) { p.vel.y = 9; grounded = false; }
      p.vel.y -= 24 * dt;
      grounded = ctx.physics.move(p.pos, p.vel, p.radius, p.height, dt, grounded).grounded;
      p.view.root.position.copy(p.pos); p.view.root.rotation.y = p.yaw;
      const d = new THREE.Vector3(Math.sin(p.camYaw) * Math.cos(p.camPitch), Math.sin(p.camPitch), Math.cos(p.camYaw) * Math.cos(p.camPitch));
      const t = p.pos.clone().add(new THREE.Vector3(0, 1.5, 0)); const back = d.clone().negate();
      const l = Math.max(0.5, ctx.physics.raycast(t, back, 5) - 0.2);
      ctx.camera.position.copy(t).addScaledVector(back, l); ctx.camera.lookAt(t.add(d));
    },
  });
  return p;
}
declare global { interface Window { __ctxHeight?: (x: number, z: number) => number } }
