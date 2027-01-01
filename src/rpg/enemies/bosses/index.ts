import type { EnemyKind } from '../../core/types';
import type { KindDef } from '../foe';
import { boss_allen } from './allen';
import { boss_earwhen } from './earwhen';
import { boss_glitchcharig } from './charig';
import { boss_kebabking } from './kebabking';
import { boss_pathguppy } from './pathguppy';
import { boss_wireframe } from './wireframe';

export const BOSSES: Partial<Record<EnemyKind, KindDef>> = { boss_allen, boss_earwhen, boss_kebabking, boss_pathguppy, boss_glitchcharig, boss_wireframe };
