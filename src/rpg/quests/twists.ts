/** Modifiers for repeatable fights (bounties, the buffet, Backrooms floors): one line of rules each. */
import * as THREE from 'three';
import type { Enemy } from '../core/types';
import { G, rng } from './core';

export interface Twist { id: string; name: string; desc: string; icon: string; /** reward multiplier */ pay: number; elite?: boolean; level?: number; more?: number; tick?(dt: number, foes: readonly Enemy[]): void; kill?(e: Enemy): void; hurt?(foes: readonly Enemy[]): void }
const V = new THREE.Vector3();
let pulse = 0;
export const TWISTS: Twist[] = [
  { id: 'elite', name: "Chef's Selection", desc: 'Every enemy is an elite.', icon: '⭐', pay: 1.6, elite: true },
  { id: 'crowd', name: 'All You Can Eat', desc: 'Half as many again.', icon: '🍽️', pay: 1.35, more: 1.5 },
  { id: 'spicy', name: 'Extra Spicy', desc: 'Enemies are four levels higher.', icon: '🌶️', pay: 1.5, level: 4 },
  { id: 'popping', name: 'Popcorn Rules', desc: 'Enemies burst a moment after they fall. Keep moving.', icon: '🍿', pay: 1.3, kill(e) {
    const p = e.pos.clone();
    G.ctx.combat.telegraph({ kind: 'circle', pos: p, radius: 3.2 }, 0.9, 0xff8a30, () => {
      G.ctx.vfx.explosion(p, 3.2, 0xff8a30);
      const pl = G.ctx.player;
      if (pl.alive && V.copy(pl.pos).sub(p).length() < 3.4) G.ctx.combat.deal(pl, { damage: { heat: 12 + e.level * 4 }, critChance: 0, critMult: 1, statusChance: 0.2, stagger: 15, knockback: 5, dir: V.normalize().clone(), point: pl.pos.clone(), source: null, kind: 'hazard' });
    });
  } },
  { id: 'gravy', name: 'Second Wind', desc: 'Hit Kenji and every enemy heals a little.', icon: '🩹', pay: 1.3, hurt(f) { for (const e of f) if (e.alive) G.ctx.combat.heal(e, e.maxHp * 0.06); } },
  { id: 'famine', name: 'Empty Larder', desc: 'Your energy slowly drains.', icon: '🪫', pay: 1.3, tick(dt) { const p = G.ctx.player; p.energy = Math.max(0, p.energy - dt * 2.2); } },
  { id: 'heatwave', name: 'Kitchen Heat', desc: 'Every eight seconds the floor under you lights up.', icon: '♨️', pay: 1.35, tick(dt) {
    pulse += dt;
    if (pulse < 8) return;
    pulse = 0;
    const pl = G.ctx.player, p = pl.pos.clone();
    G.ctx.combat.telegraph({ kind: 'circle', pos: p, radius: 3 }, 1.1, 0xff4a20, () => {
      G.ctx.vfx.explosion(p, 3, 0xff4a20);
      if (pl.alive && V.copy(pl.pos).sub(p).length() < 3.2) G.ctx.combat.deal(pl, { damage: { heat: 20 + pl.playerLevel() * 5 }, critChance: 0, critMult: 1, statusChance: 0.4, stagger: 10, knockback: 3, dir: V.normalize().clone(), point: pl.pos.clone(), source: null, kind: 'hazard' });
    });
  } },
  { id: 'fog', name: 'Steamed Up', desc: 'You can barely see the plate in front of you.', icon: '🌫️', pay: 1.2 },
];
export const twist = (id: string): Twist | null => TWISTS.find((t) => t.id === id) ?? null;
/** A stable random pick for a seed. */
export const pickTwists = (seed: number, n: number): Twist[] => { const r = rng(seed), a = [...TWISTS]; const o: Twist[] = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(r() * a.length), 1)[0]); return o; };
