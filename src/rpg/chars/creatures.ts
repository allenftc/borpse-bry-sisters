import type { ActorView, EnemyKind } from '../core/types';
import { boar, hog, pathguppy, trout } from './creatures/animals';
import { bomber, grillbot, skewerhound, spitter, tenderizer } from './creatures/brigade';
import { witchHen } from './creatures/hen';
import type { Blueprint } from './creatures/kit';
import { glitchFighter, glitchTurret, hallCrawler, nullMesh } from './creatures/glitch';
import { theodore } from './creatures/theodore';
import { CreatureView, type Species } from './creatures/view';
import { codlingDrone, guppyling, mushling, rottenApple, scarecrow, tandoorGolem } from './creatures/wild';

const cache = new Map<Species, (Blueprint | undefined)[]>();
function make(sp: Species, variant: number, o?: { scale?: number; seed?: number }): CreatureView {
  let l = cache.get(sp);
  if (!l) cache.set(sp, (l = []));
  const n = sp.variants ?? 1;
  const k = ((variant % n) + n) % n;
  return new CreatureView(sp, (l[k] ??= sp.build(k)), o);
}
export { CreatureView };
/**
 * The non-human cast. Seeds for 'hog': 0 Herb (lantern, satchel), 1-4 rebel hogs with red bandanas,
 * 5-6 plain farm hogs, 666 evilwitchwhoisachicken. Trout's origin is the water surface.
 */
export function createCreature(id: 'trout' | 'pathguppy' | 'hog' | 'theodore', o: { scale?: number; lod?: boolean; seed?: number } = {}): ActorView {
  const seed = o.seed ?? (id === 'hog' ? 5 : 0);
  if (id === 'trout') return make(trout, 0, { ...o, seed });
  if (id === 'theodore') return make(theodore, 0, { ...o, seed });
  if (id === 'pathguppy') return make(pathguppy, 0, { ...o, seed });
  if (seed === 666) return make(witchHen, 0, { ...o, seed });
  return make(hog, seed, { ...o, seed });
}
const SPECIES: Partial<Record<EnemyKind, Species>> = {
  boar, grillbot, spitter, skewerhound, tenderizer, bomber, tandoorGolem, rottenApple, codlingDrone, scarecrow, mushling, guppyling,
  glitchFighter, glitchTurret, nullMesh, hallCrawler,
};
export function createEnemyView(kind: EnemyKind, o: { seed?: number; scale?: number } = {}): CreatureView {
  const sp = SPECIES[kind] ?? boar;
  return make(sp, o.seed ?? 0, o);
}
/** One of every creature in every variation: their bodies are sculpted on first use, which takes long enough to feel. */
export function* everyCreature(): Generator<CreatureView> {
  for (const sp of new Set([trout, pathguppy, witchHen, theodore, hog, ...Object.values(SPECIES)])) for (let k = 0; k < (sp.variants ?? 1); k++) yield make(sp, k, { seed: k });
}
