import { stub } from '../core/stub';
import type { AudioApi } from '../core/types';
export function createAudio(): AudioApi { return stub<AudioApi>('audio', { getVolume: () => 1 }); }
