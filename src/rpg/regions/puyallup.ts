import type { Ctx } from '../core/types';
import { Builder, buildShrine } from './kit/build';
import { Fires } from './b/common';
import { buildManor } from './b/manor';
import { defineThings } from './b/things';

/** Apple country: downtown, the fair, the orchards, the creamery and Hwang Manor with its boss court. */
export function buildPuyallup(ctx: Ctx): void {
  const b = new Builder(ctx, 'puyallup');
  const fires = new Fires(b);
  defineThings(b);
  buildShrine(b, ctx, 'shrine_puyallup');
  buildManor(b, ctx, fires);
  b.finish();
  fires.finish(ctx, 'puyallup');
}
