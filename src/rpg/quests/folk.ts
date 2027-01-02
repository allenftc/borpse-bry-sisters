/** Townsfolk: a few words each and somewhere to stroll. Nobody here lives on the farm. */
import type { CharId, RegionId } from '../core/types';
import { flag, questDone, type Pos } from './core';
import type { NpcDef } from './npcs';

const free = () => flag('kebab.conquered') > 0;
const fed = () => questDone('q9_feast');
const L = {
  kebab: () => (questDone('q7b_paradox') ? ['They have SEVEN kitchens here and no king!', 'I came through a wall and now I have a library card.', 'The sky only has one moon. It looks lonely.', 'Is the bus really every ten minutes? Really?'] : free() ? ['I voted twice! It was allowed once!', 'Falafel in the STREET. In DAYLIGHT.', 'The new government is mostly minutes.', 'I ate a salad and nobody arrested me.'] : ['Long live the King. (Is he listening?)', "I have never seen a falafel in my life.", 'Keep your eyes down and your sauce mild.', 'He took my lunch. As tax. Then as a hobby.']),
  town: () => (fed() ? ['He said "no thank you" at the bakery. The baker fainted.', 'Quiet at lunchtime. Unnatural.', "Is it safe to leave a sandwich out now?"] : ['Do NOT leave a sandwich out.', 'Manor lights are on. Kitchen ones.', 'My gutters are full of noodles.', 'Nice day. Nothing has eaten me.']),
  gamer: () => ['The high score is a phone. A PHONE.', 'I only main characters with no tongue.', 'Lag. Everything is lag. My life is lag.'],
  student: () => ['I am on my seventh extension.', 'The war? I was at lunch.', 'There is a wall in B block you should not lean on.'],
  pupil: () => ['The sensei made me hold a bucket for an hour.', 'Wax on. Gills off.', 'I can almost do the Falling Ham.'],
};
/** Somewhere else once the kingdom has come through the wall. */
const mv = (a: Pos, b: Pos) => () => (questDone('q7b_paradox') ? b : a);
const f = (id: string, char: CharId, region: RegionId, at: Pos | (() => Pos), barks: () => string[], name: string, roam = 6, seed = 1): NpcDef => ({ id, char, region, at, barks, name, roam, seed });

export const FOLK = (): NpcDef[] => [
  f('k1', 'kebabM1', 'kebab', mv(['kebabPlaza', -10, 8], ['marketTables', -3, 1]), L.kebab, 'Nervous Baker', 7, 11),
  f('k2', 'kebabF1', 'kebab', mv(['kebabPlaza', 12, -6], ['marketStage', -7, 2]), L.kebab, 'Pitta Seller', 5, 12),
  f('k3', 'kebabM2', 'kebab', ['kebabPlaza', 6, 14], L.kebab, 'Tax Payer', 9, 13),
  f('k4', 'kebabF2', 'kebab', mv(['spiceQuarter', 8, 6], ['marketChess', 1, 6]), L.kebab, 'Spice Weigher', 5, 14),
  f('k5', 'kebabM1', 'kebab', ['spiceQuarter', -10, -6], L.kebab, 'Onion Monger', 6, 15),
  f('k6', 'kebabF1', 'kebab', mv(['tzatziki', -6, 12], ['marketTables', 6, -6]), L.kebab, 'Carpet Haggler', 5, 16),
  f('k7', 'kebabM2', 'kebab', ['sauceWell', 10, 10], L.kebab, 'Well Keeper', 5, 17),
  f('p1', 'villagerM1', 'puyallup', ['mayorapple', 8, 8], L.town, 'Puyallup Man', 10, 21),
  f('p2', 'villagerF1', 'puyallup', ['mayorapple', -2, -14], L.town, 'Puyallup Woman', 9, 22),
  f('p3', 'villagerM2', 'puyallup', [440, 110], L.town, 'Sweeper', 12, 23),
  f('p4', 'villagerF2', 'puyallup', ['fairground', -12, 2], L.town, 'Ticket Seller', 5, 24),
  f('p5', 'villagerM1', 'puyallup', ['fairground', 8, -8], L.town, 'Balloon Man', 9, 25),
  f('p6', 'villagerF1', 'puyallup', [545, 20], L.town, 'Apple Picker', 10, 26),
  f('a1', 'villagerM2', 'arcade', ['arcadeDoor', -8, 10], L.gamer, 'Gamer', 6, 31),
  f('a2', 'villagerF2', 'arcade', ['noodleBar', 6, 6], L.gamer, 'Noodle Regular', 4, 32),
  f('g1', 'villagerF1', 'gened', ['campusQuad', 10, 10], L.student, 'Student', 12, 41),
  f('g2', 'villagerM1', 'gened', ['campusQuad', -12, -6], L.student, 'Older Student', 10, 42),
  f('g3', 'villagerF2', 'gened', ['lectureHall', 12, -6], L.student, 'Tutor', 5, 43),
  f('t1', 'villagerM2', 'troutlake', ['dojo', 8, 12], L.pupil, 'Dojo Pupil', 5, 51),
  f('t2', 'villagerF1', 'troutlake', ['dojo', -10, 6], L.pupil, 'Senior Pupil', 5, 52),
];
