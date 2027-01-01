import { stub } from '../core/stub';
import type { VfxApi } from '../core/types';
export function createVfx(): VfxApi { return stub<VfxApi>('vfx', { trail: () => () => undefined, beam: () => ({ remove() {}, move() {} }) }); }
