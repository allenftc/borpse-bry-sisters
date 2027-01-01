import type { Ctx, InteractApi, Interactable } from './types';

/** "Press E" on things: picks the nearest usable thing in front of the player. */
export function createInteract(): InteractApi {
  const items = new Map<string, Interactable>();
  let hold = 0;
  let armed = true;
  const api: InteractApi = {
    name: 'interact',
    current: null,
    holdProgress: 0,
    add(i) {
      items.set(i.id, i);
      return () => { if (items.get(i.id) === i) items.delete(i.id); };
    },
    remove(id) { items.delete(id); },
    update(dt: number, ctx: Ctx) {
      const p = ctx.player;
      api.current = null;
      if (ctx.ui.menu !== 'none' || p.locked || !p.alive) { hold = 0; api.holdProgress = 0; return; }
      let best = Infinity;
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      for (const i of items.values()) {
        const dx = i.pos.x - p.pos.x, dz = i.pos.z - p.pos.z;
        if (Math.abs(i.pos.y - p.pos.y) > 4) continue;
        const d = Math.hypot(dx, dz);
        if (d > i.radius) continue;
        const score = d - (d > 0.01 ? ((dx * fx + dz * fz) / d) * 0.8 : 0.8);
        if (score < best && (typeof i.prompt === 'string' || i.prompt() !== null)) { best = score; api.current = i; }
      }
      const c = api.current as Interactable | null;
      if (!ctx.input.down('interact')) armed = true;
      if (!c) { hold = 0; api.holdProgress = 0; return; }
      const use = () => {
        armed = false;
        hold = 0;
        ctx.bus.emit('interact', { id: c.id });
        c.onUse(ctx);
      };
      if (c.hold) {
        hold = armed && ctx.input.down('interact') ? hold + dt : 0;
        if (hold >= c.hold) use();
      } else if (armed && ctx.input.pressed('interact')) use();
      api.holdProgress = c.hold ? Math.min(1, hold / c.hold) : 0;
    },
  };
  return api;
}
