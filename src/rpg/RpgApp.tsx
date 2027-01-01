import { useEffect, useRef, useState } from 'react';
import { startGame } from './Game';
import type { Ctx } from './core/types';
import { UiRoot } from './ui/UiRoot';

/** Shell for the open-world game: canvas, loading screen, then the UI on top. */
export default function RpgApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const begun = useRef(false);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [load, setLoad] = useState({ f: 0, label: 'Opening the gate' });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    startGame(canvas.current!, (f, label) => setLoad({ f, label })).then(setCtx, (e: unknown) => {
      console.error(e);
      setError(e instanceof Error ? e.message : String(e));
    });
  }, []);
  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white select-none">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full outline-none" tabIndex={0} />
      <UiRoot ctx={ctx} load={load} error={error} />
    </div>
  );
}
