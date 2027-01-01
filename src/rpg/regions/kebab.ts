import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { Builder } from './kit/build';
import { buildShrine } from './kit/shrine';
import { City } from './kebab/b';
import { buildDistricts } from './kebab/districts';
import { buildHouses } from './kebab/houses';
import { buildLife } from './kebab/life';
import { buildOutside } from './kebab/outside';
import { buildPalace } from './kebab/palace';
import { defineProps } from './kebab/pieces';
import { buildStreets } from './kebab/streets';
import { surfaces } from './kebab/surf';
import { buildWalls } from './kebab/walls';

let king: THREE.Group | null = null, free: THREE.Group | null = null;
/** Swap the city's dressing: the King's orange for the sisters' red, lanterns lit, statues under dust sheets. */
export function setKingdomConquered(on: boolean): void {
  if (king) king.visible = !on;
  if (free) free.visible = on;
}

/** Kebab Kingdom: walls, streets, bazaar, palace and everything in between. See `kebab/` for the districts. */
export function buildKebab(ctx: Ctx): void {
  const group = ctx.world.regionGroup('kebab');
  ctx.world.clear(40, -520, 176);
  const mats = surfaces(ctx), c = new City(ctx);
  king = new THREE.Group(); king.name = 'kebab:king';
  free = new THREE.Group(); free.name = 'kebab:free';
  group.add(king, free);
  defineProps(c);
  buildWalls(c);
  buildHouses(c);
  buildStreets(c);
  buildPalace(c, group, mats);
  buildDistricts(c);
  buildOutside(c);
  buildLife(c, group, mats.plain);
  const s = c.finish(group, mats, { king, free });
  if (import.meta.env?.DEV) console.info(`[kebab] ${s.meshes} meshes, ${s.inst} props, ${Math.round(s.tris / 1000)}k triangles`);
  setKingdomConquered(false);
  ctx.bus.on('flag:set', (e) => { if (e.key === 'kebab.conquered') setKingdomConquered(!!e.value); });
  ctx.bus.on('game:start', () => setKingdomConquered(!!ctx.quests?.flag?.('kebab.conquered')));
}
