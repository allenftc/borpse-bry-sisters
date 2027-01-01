import { useEffect, useRef, useState } from 'react';
import type { Ctx, RegionId } from '../core/types';
import { REGIONS } from '../core/layout';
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
export interface Marker { kind: string; x: number; z: number; label: string; id?: string }
interface QuestsModule { shrines?(): unknown[]; travelTo?(id: string): unknown; markers?(): unknown[] }
// quests/index.ts is written by another track: look it up without a hard import so a missing export is not fatal
const mods = import.meta.glob(['../quests/index.ts', '../quests/index.tsx'], { eager: true }) as Record<string, QuestsModule>;
const Q: QuestsModule = Object.values(mods)[0] ?? {};
type Loose = Record<string, unknown> & { pos?: { x: number; z: number } };
const num = (v: unknown, d = 0) => (typeof v === 'number' ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
let mock: QuestsModule | null = null;
/** dev/ui.html only. */
export const mockQuestsModule = (m: QuestsModule) => { mock = m; };
export function shrines(): Shrine[] {
  try {
    return ((mock ?? Q).shrines?.() ?? []).map((v) => {
      const o = v as Loose;
      const id = str(o.id);
      return { id, name: str(o.name, str(o.title, regionName(id.replace('shrine_', '') as RegionId))), region: str(o.region, id.replace('shrine_', '')) as RegionId, x: num(o.x, o.pos?.x), z: num(o.z, o.pos?.z), found: o.found !== false && o.unlocked !== false };
    });
  } catch { return []; }
}
export function markers(): Marker[] {
  try {
    return ((mock ?? Q).markers?.() ?? []).map((v) => {
      const o = v as Loose;
      return { kind: str(o.kind, str(o.type, 'npc')), x: num(o.x, o.pos?.x), z: num(o.z, o.pos?.z), label: str(o.label, str(o.name, str(o.title))), id: str(o.id) };
    });
  } catch { return []; }
}
export const travelTo = (id: string) => (mock ?? Q).travelTo?.(id);
