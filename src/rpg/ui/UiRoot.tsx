import type { Ctx } from '../core/types';
export function UiRoot({ ctx, load, error }: { ctx: Ctx | null; load: { f: number; label: string }; error: string | null }) {
  if (error) return <div className="absolute inset-0 grid place-items-center">{error}</div>;
  if (!ctx) return <div className="absolute inset-0 grid place-items-center">{load.label} {Math.round(load.f * 100)}%</div>;
  return <button className="absolute left-4 top-4 bg-black/50 px-3 py-1" onClick={() => { ctx.save.enabled = true; ctx.bus.emit('game:start', { fresh: !ctx.save.existed }); ctx.ui.close(); }}>Play</button>;
}
