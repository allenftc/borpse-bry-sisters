import type { AnimName } from '../core/types';
import type { Kenji } from './player';

/** Thin layer over ActorView that fits one-shots into a given time. */
export class Anim {
  private natural = new Map<string, number>();
  private busyT = 0;
  /** A pose held on its last frame, until the move it belongs to is over. */
  private held = false;
  looping: AnimName | null = null;
  constructor(private p: Kenji) {}
  play(a: AnimName, seconds: number, layer: 'full' | 'upper' = 'full', hold = false) {
    const v = this.p.view;
    let n = this.natural.get(a);
    if (n === undefined) {
      n = v.play(a, { speed: 1, layer }) || 0.6;
      if (!Number.isFinite(n)) n = 1;
      this.natural.set(a, n);
    }
    v.play(a, { speed: n / Math.max(0.05, seconds), layer, hold, fade: Math.min(0.1, seconds * 0.25) });
    this.busyT = seconds;
    this.looping = null;
    this.held = hold;
  }
  loop(a: AnimName, layer: 'full' | 'upper' = 'full') {
    if (this.looping === a) return;
    this.looping = a;
    this.held = false;
    this.busyT = 0;
    this.p.view.play(a, { loop: true, layer, fade: 0.12 });
  }
  stop() { this.looping = null; this.held = false; this.busyT = 0; this.p.view.stop(0.14); }
  get busy() { return this.busyT > 0; }
  update(dt: number) {
    if (this.busyT > 0) this.busyT -= dt;
    const m = this.p.mode;
    if (this.held && this.busyT <= 0 && m !== 'slam' && m !== 'dead' && m !== 'cast') this.stop();
  }
}
