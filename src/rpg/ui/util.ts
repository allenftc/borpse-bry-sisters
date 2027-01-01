import { useEffect, useRef, useState } from 'react';
import type { Ctx, RegionId } from '../core/types';
import { REGIONS } from '../core/layout';
import * as Q from '../quests';
import { pushBack } from './store';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const regionName = (id: RegionId) => REGIONS.find((r) => r.id === id)?.name ?? 'The Wilds';
export const sfx = (c: Ctx | null, n: string, volume = 1) => { c?.audio.sfx(n, { volume }); };

/** Re-render when arsenal/quest state moves; cheap poll because those systems only bump counters. */
export function usePoll(read: () => unknown, ms = 200) {
  const [, kick] = useState(0);
  const last = useRef<unknown>(undefined);
  const r = useRef(read);
  r.current = read;
  useEffect(() => {
    last.current = r.current();
    const t = setInterval(() => {
      const v = r.current();
      if (v !== last.current) { last.current = v; kick((n) => n + 1); }
    }, ms);
    return () => clearInterval(t);
  }, [ms]);
  return () => { kick((n) => n + 1); };
}
export function useBack(fn: () => boolean) {
  const r = useRef(fn);
  r.current = fn;
  useEffect(() => pushBack(() => r.current()), []);
}

export interface Shrine { id: string; name: string; region: RegionId; x: number; z: number; found: boolean }
export interface Marker { kind: string; x: number; z: number; label: string; id: string; tracked: boolean }
export function shrines(): Shrine[] {
  try { return Q.shrines().map((s) => ({ id: s.id, name: s.name, region: s.region, x: s.pos.x, z: s.pos.z, found: s.found })); } catch { return []; }
}
export function markers(): Marker[] {
  try { return Q.markers().map((m) => ({ kind: m.kind, x: m.pos.x, z: m.pos.z, label: m.label, id: m.id, tracked: !!m.tracked })); } catch { return []; }
}
