import type { Ctx } from '../core/types';
import { buildArcade } from './arcade';
import { buildBackrooms } from './backrooms';
import { buildFarm } from './farm';
import { buildFolkValley } from './folkvalley';
import { buildForest } from './forest';
import { buildGenEd } from './gened';
import { buildKebab } from './kebab';
import { buildPuyallup } from './puyallup';
import { buildTroutLake } from './troutlake';

/** Builds every region's scenery and colliders. Terrain exists; vegetation is scattered afterwards. */
export async function buildRegions(ctx: Ctx): Promise<void> {
  const all: [string, (ctx: Ctx) => void | Promise<void>][] = [
    ['farm', buildFarm], ['folkvalley', buildFolkValley], ['troutlake', buildTroutLake], ['puyallup', buildPuyallup],
    ['kebab', buildKebab], ['arcade', buildArcade], ['gened', buildGenEd], ['backrooms', buildBackrooms],
  ];
  all.push(['forest', buildForest]);
  for (const [id, fn] of all) {
    try {
      await fn(ctx);
    } catch (e) {
      console.error(`[region ${id}] failed to build`, e);
    }
    await new Promise((r) => setTimeout(r, 0));
  }
}
