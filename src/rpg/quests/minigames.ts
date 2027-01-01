/** Little timing games shared by cooking, fishing, fair stalls and sabotage. */
import { G, playerDist, sfx, spot, type Pos } from './core';
import type { CustomObj } from './defs';

/**
 * A needle sweeps back and forth; press interact while it is in the zone. One step per label.
 * `zone` is the width of the sweet spot (0..1), `speed` sweeps per second.
 */
export function timing(o: { at: Pos; verb: string; steps: readonly string[]; zone?: number; speed?: number; hit?: string; miss?: string; onHit?: (i: number) => void }): CustomObj['make'] {
  return (h) => {
    const { ctx } = G, p = spot(o.at), id = `mg:${h.tag}`;
    const zone = o.zone ?? 0.24, speed = o.speed ?? 0.55;
    let on = false, t = 0, mid = 0.6, block = 0;
    const pos = () => { const f = (t * speed) % 2; return f < 1 ? f : 2 - f; };
    const again = () => { mid = 0.3 + Math.random() * 0.5; };
    const off = ctx.interact.add({
      id, pos: p, radius: 3, prompt: () => (on ? `${o.steps[Math.min(o.steps.length - 1, h.have())]}!` : o.verb),
      onUse() {
        if (!on) { on = true; t = 0; block = 0.25; again(); return; }
        if (block > 0) return;
        block = 0.3;
        if (Math.abs(pos() - mid) <= zone / 2) {
          sfx(o.hit ?? 'success', p);
          ctx.vfx.burst(p.clone().setY(p.y + 1.2), { count: 14, color: 0xffe08a, speed: 3, size: 0.07, life: 0.6, up: 2 });
          ctx.vfx.text(p, pick(['Perfect', 'Lovely', 'Just so']), '#b6f07a');
          const i = h.have();
          again();
          h.ok();
          o.onHit?.(i);
        } else { sfx(o.miss ?? 'fail', p); ctx.vfx.text(p, pick(['Too soon', 'Too late', 'Nearly']), '#ff9a7a'); }
      },
    });
    return {
      pos: () => p,
      update(dt) {
        if (!on) return;
        t += dt; block -= dt;
        if (playerDist(p) > 7) { on = false; ctx.ui.bar(id, null); return; }
        const v = pos(), good = Math.abs(v - mid) <= zone / 2;
        ctx.ui.bar(id, { label: `${o.steps[Math.min(o.steps.length - 1, h.have())]} · ${good ? 'NOW' : 'wait for it'} (${Math.round((mid - zone / 2) * 100)}–${Math.round((mid + zone / 2) * 100)})`, value: v * 100, max: 100, color: good ? '#8fd14a' : '#d8a23a' });
      },
      clean() { off(); ctx.ui.bar(id, null); },
    };
  };
}
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
