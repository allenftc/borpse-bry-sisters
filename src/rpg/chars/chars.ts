import type { ActorView, CharId, CharsApi, Ctx } from '../core/types';
import { HumanActor, view } from './actor';
import { createCreature } from './creatures';
import { loadAnims, loadChar, loadShared, ready } from './data';
import { portraitOf } from './portrait';

export { HumanActor } from './actor';
export { ANIM_IMPACT } from './animInfo';

/** Body heights in metres, known before the files arrive. */
const HEIGHT: Partial<Record<CharId, number>> = {
  kenji: 1.15, rickley: 1.42, kingger: 1.64, allen: 1.32, kebabking: 1.32, charig: 1.62, kioff: 1.68, kian: 1.68, quincy: 1.74, earwhen: 2.25, guard: 1.8, guardArcher: 1.76, guardCaptain: 1.92, shawarma: 1.86,
  babaganoush: 1.58, falafelphil: 1.74, tzatziki: 1.7, mayorapple: 1.7, grannysmith: 1.56, ciderpete: 1.82, villagerM1: 1.78, villagerM2: 1.72, villagerF1: 1.66, villagerF2: 1.62, kebabM1: 1.76, kebabM2: 1.8, kebabF1: 1.64, kebabF2: 1.68,
};
/** Everyone in the first scenes; the rest load when first created. */
const PRELOAD = ['kenji', 'rickley', 'kingger'];
const isBeast = (id: CharId): id is 'trout' | 'pathguppy' | 'hog' | 'theodore' => id === 'trout' || id === 'pathguppy' || id === 'hog' || id === 'theodore';

/** Lifts (false) or restores (true) Charig's Smash Battles curse: tongue, stretched jaw, glowing eyes. */
export function setCursed(v: ActorView, on: boolean) { if (v instanceof HumanActor) v.curse = on ? 1 : 0; }

export function createChars(): CharsApi {
  let ctx: Ctx | null = null;
  const faces = new Map<CharId, string>();
  return {
    name: 'chars',
    async init(c) {
      ctx = c;
      view.cam = c.camera;
      await Promise.all([loadShared(), loadAnims(), ...PRELOAD.map(loadChar)]);
      // the other stars follow in the background
      for (const id of ['guard', 'allen', 'charig', 'kebabking']) loadChar(id).catch(() => undefined);
    },
    update() { view.lodScale = ctx?.quality === 'low' ? 0.5 : ctx?.quality === 'medium' ? 0.75 : ctx?.quality === 'ultra' ? 1.6 : 1; },
    create(id, o) {
      if (isBeast(id)) return createCreature(id, o);
      const a = new HumanActor(id, id, { ...o, height: HEIGHT[id] ?? 1.7 });
      return a;
    },
    portrait(id) {
      let p = faces.get(id);
      if (p) return p;
      if (isBeast(id) ? false : !ready.has(id)) { loadChar(id).catch(() => undefined); return ''; }
      const v = isBeast(id) ? createCreature(id) : new HumanActor(id, id, { height: HEIGHT[id] ?? 1.7 });
      p = ctx ? portraitOf(ctx.gfx.renderer, v, isBeast(id) ? null : ready.get(id)!) : '';
      v.dispose();
      if (p) faces.set(id, p);
      return p;
    },
  };
}
