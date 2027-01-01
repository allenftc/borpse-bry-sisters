import { useSyncExternalStore } from 'react';
import type { CharId, Ctx, DialogueLine, MenuId, Rarity, ShopItem } from '../core/types';

export type BannerStyle = 'area' | 'quest' | 'boss' | 'danger' | 'victory';
export interface Toast { id: number; title: string; sub?: string; icon?: string; rarity?: Rarity; n: number }
export interface Banner { id: number; title: string; sub?: string; style: BannerStyle }
export interface Sub { id: number; who: string; text: string; seconds: number }
export interface Tip { id: string; title: string; text: string; keys?: string[]; seconds: number; n: number }
export interface Dlg { id: number; lines: DialogueLine[]; idx: number }
export interface ShopData { title: string; who: CharId; items: ShopItem[] }
export interface UiState {
  ctx: Ctx | null;
  menu: MenuId;
  /** Payload given to open(), e.g. { from: 'pause' } or a gear id. */
  data: Record<string, unknown>;
  dlg: Dlg | null;
  toasts: Toast[];
  banner: Banner | null;
  sub: Sub | null;
  tip: Tip | null;
  cinematic: boolean;
  fade: { on: boolean; s: number };
  /** The browser wants a click before it hands the mouse back. */
  needClick: boolean;
  shop: ShopData | null;
  device: 'keyboard' | 'gamepad' | 'touch';
}
type Sel<T> = (s: UiState) => T;
class Store {
  s: UiState = {
    ctx: null, menu: 'none', data: {}, dlg: null, toasts: [], banner: null, sub: null, tip: null, cinematic: false, fade: { on: false, s: 0.5 }, needClick: false, shop: null, device: 'keyboard',
  };
  private subs = new Set<() => void>();
  set(p: Partial<UiState>) {
    this.s = { ...this.s, ...p };
    for (const f of [...this.subs]) f();
  }
  sub = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
}
export const store = new Store();
export const useUi = <T,>(sel: Sel<T>): T => useSyncExternalStore(store.sub, () => sel(store.s));

/** Screens that want first refusal on "back" (confirm boxes, key capture). Return true when handled. */
export const backStack: (() => boolean)[] = [];
export function pushBack(fn: () => boolean) {
  backStack.push(fn);
  return () => { const i = backStack.indexOf(fn); if (i >= 0) backStack.splice(i, 1); };
}
