/** A wave fight anywhere: raids, buffet, uprisings and Backrooms floors all run on this. */
import type { Enemy } from '../core/types';
import { alive, spawnGroup, type Group } from './bridge';
import { G } from './core';
import type { Twist } from './twists';

export interface WaveOpts {
  tag: string; at: { x: number; z: number }; r: number; level: number;
  wave(n: number): Group; waves: number; twists?: Twist[];
  /** Seconds between a cleared wave and the next. */
  gap?: number;
  /** Next wave comes after this long even if some are left. */
  press?: number;
  onWave?(n: number): void;
  onClear?(n: number): void;
  /** won = every wave beaten */
  onEnd(won: boolean): void;
  /** Player further away than this for 12 s ends it. */
  leave?: number;
}
export class Waves {
  n = 0;
  done = false;
  private t = 1.2;
  private on = false;
  private since = 0;
  private away = 0;
  private offs: (() => void)[];
  constructor(readonly o: WaveOpts) {
    const b = G.ctx.bus;
    this.offs = [
      b.on('enemy:killed', ({ enemy }) => { if (enemy.tag === o.tag) for (const t of o.twists ?? []) t.kill?.(enemy); }),
      b.on('player:hit', () => { for (const t of o.twists ?? []) t.hurt?.(this.foes()); }),
      b.on('player:death', () => this.end(false)),
    ];
    if (o.twists?.some((t) => t.id === 'fog')) G.ctx.gfx.setWeather('fog');
  }
  foes(): Enemy[] { return G.ctx.enemies.list.filter((e) => e.tag === this.o.tag); }
  left() { return alive(this.o.tag); }
  end(won: boolean) {
    if (this.done) return;
    this.done = true;
    for (const f of this.offs) f();
    G.ctx.enemies.clear(this.o.tag);
    if (this.o.twists?.some((t) => t.id === 'fog')) G.ctx.gfx.setWeather('clear');
    this.o.onEnd(won);
  }
  update(dt: number) {
    if (this.done || G.busy) return;
    const { o } = this, p = G.ctx.player.pos;
    for (const t of o.twists ?? []) t.tick?.(dt, this.foes());
    this.away = Math.hypot(p.x - o.at.x, p.z - o.at.z) > (o.leave ?? 120) ? this.away + dt : 0;
    if (this.away > 12) { this.end(false); return; }
    if (this.on) {
      this.since += dt;
      if (this.left() === 0 || (o.press && this.since > o.press)) {
        this.on = false;
        o.onClear?.(this.n);
        if (this.done) return;
        if (this.n >= o.waves) { if (this.left() === 0) this.end(true); else this.on = true; return; }
        this.t = this.left() ? 0.5 : o.gap ?? 4;
      }
      return;
    }
    this.t -= dt;
    if (this.t > 0) return;
    this.n++;
    this.on = true;
    this.since = 0;
    const more = (o.twists ?? []).reduce((a, t) => a * (t.more ?? 1), 1), up = (o.twists ?? []).reduce((a, t) => a + (t.level ?? 0), 0);
    const g: Group = o.wave(this.n).map(([k, c]) => [k, Math.max(1, Math.round(c * more))] as const);
    const sides = Math.min(3, 1 + Math.floor(this.n / 2));
    const a0 = Math.random() * 6.28;
    g.forEach((part, i) => {
      const a = a0 + ((i % sides) / sides) * 6.28;
      spawnGroup([part], { x: o.at.x + Math.sin(a) * o.r, z: o.at.z + Math.cos(a) * o.r }, { tag: o.tag, level: o.level + up, alerted: true, elite: o.twists?.some((t) => t.elite), r: 5, leash: 200 });
    });
    o.onWave?.(this.n);
  }
}
