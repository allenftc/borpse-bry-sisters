import type { Ctx } from '../core/types';
import { buildArcade } from './arcade';
import { buildBackrooms } from './backrooms';
import { buildFarm } from './farm';
import { buildFolkValley } from './folkvalley';
import { buildGenEd } from './gened';
import { buildI5 } from './i5';
import { buildKebab } from './kebab';
import { buildPuyallup } from './puyallup';
import { buildTroutLake } from './troutlake';
import { buildWar } from './war';

/** Builds every region's scenery and colliders. Terrain exists; the world scatters vegetation afterwards. */
export async function buildRegions(ctx: Ctx): Promise<void> {
  const all: [string, (ctx: Ctx) => void | Promise<void>][] = [
    ['farm', buildFarm], ['folkvalley', buildFolkValley], ['troutlake', buildTroutLake], ['puyallup', buildPuyallup],
    ['kebab', buildKebab], ['arcade', buildArcade], ['gened', buildGenEd], ['backrooms', buildBackrooms], ['i5', buildI5], ['war', buildWar],
  ];
  for (const [id, fn] of all) {
    try {
      await fn(ctx);
    } catch (e) {
      console.error(`[region ${id}] failed to build`, e);
    }
    await new Promise((r) => setTimeout(r, 0));
  }
}
