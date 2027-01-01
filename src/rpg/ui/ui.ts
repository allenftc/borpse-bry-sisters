import { stub } from '../core/stub';
import type { Ctx, UiApi } from '../core/types';
export function createUi(): UiApi {
  let c: Ctx;
  const api: UiApi = stub<UiApi>('ui', { menu: 'none', init(ctx) { c = ctx; }, open(m) { api.menu = m; c.paused = m !== 'none'; }, close() { api.menu = 'none'; c.paused = false; }, dialogue: async () => undefined, fade: async () => undefined });
  return api;
}
