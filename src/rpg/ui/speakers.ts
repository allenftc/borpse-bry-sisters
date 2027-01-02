import type { CharId, Ctx } from '../core/types';
/** Name-plate colours, and char ids for portraits when a line only gives a name. */
const S: [RegExp, string, CharId | null][] = [
  [/rickley/i, '#8a5426', 'rickley'], [/kingger/i, '#2f7480', 'kingger'], [/kenji/i, '#c2677a', 'kenji'], [/kebab king|kebabking/i, '#a8741a', 'kebabking'], [/allen|hwang/i, '#c8541c', 'allen'],
  [/charig/i, '#3f7f3a', 'charig'], [/kioff/i, '#6a4a94', 'kioff'], [/^kian/i, '#3f7a3c', 'kian'], [/quincy/i, '#a2552c', 'quincy'], [/theodore/i, '#a5793f', 'theodore'], [/earwhen/i, '#3d86b8', 'earwhen'], [/path guppy|pathguppy/i, '#4d7a6a', 'pathguppy'], [/trout/i, '#557f95', 'trout'],
  [/herb|eric|farsight|marin|emulsified|hog/i, '#7a5a3a', 'hog'], [/shawarma/i, '#a5482c', 'shawarma'], [/ganoush/i, '#6b4b70', 'babaganoush'], [/falafel|phil/i, '#6f7f34', 'falafelphil'], [/tzatziki/i, '#4e8c84', 'tzatziki'],
  [/mayor/i, '#a63a2c', 'mayorapple'], [/granny/i, '#5f8a35', 'grannysmith'], [/cider|pete/i, '#a0662a', 'ciderpete'], [/guard|captain|archer/i, '#8c3d2a', 'guard'],
];
export const speakerColor = (who: string) => S.find((s) => s[0].test(who))?.[1] ?? '#7a5230';
export const speakerChar = (who: string) => S.find((s) => s[0].test(who))?.[2] ?? null;
export function portraitOf(c: Ctx | null, who: string, char?: CharId | null): string {
  const id = char ?? speakerChar(who);
  if (!c || !id) return '';
  try { return c.chars.portrait(id) || ''; } catch { return ''; }
}
