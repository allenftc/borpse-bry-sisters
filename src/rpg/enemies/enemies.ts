import { stub } from '../core/stub';
import type { EnemiesApi } from '../core/types';
export function createEnemies(): EnemiesApi { return stub<EnemiesApi>('enemies', { list: [], countTag: () => 0, levelAt: () => 1, worldTier: 0, ambient: true, boss: null }); }
