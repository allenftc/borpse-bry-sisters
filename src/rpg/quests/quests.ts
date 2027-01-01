import { stub } from '../core/stub';
import type { QuestsApi } from '../core/types';
export function createQuests(): QuestsApi { return stub<QuestsApi>('quests', { list: () => [], tracked: () => null, isDone: () => false, isActive: () => false, flag: () => 0, bounties: () => [], wanted: 0, suspicion: 0, lore: () => [], handbook: () => [] }); }
