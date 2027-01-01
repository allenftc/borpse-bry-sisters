/** What Kingger can build, what it costs, and which main quest unlocks it. */
export interface Recipe { id: string; out: string; n: number; kind: 'gear' | 'item' | 'mod'; cost: Record<string, number>; quest?: string; flag?: string; locked?: string }
const r = (out: string, kind: Recipe['kind'], cost: Record<string, number>, quest = '', locked = '', n = 1): Recipe => ({ id: 'craft_' + out, out, n, kind, cost, quest: quest || undefined, locked: locked || undefined });

export const QUEST_NAMES: Record<string, string> = {
  q1_bacon: 'Bacon at Dawn', q2_tusks: 'Tusks Out', q3_path: 'The Path', q4_upstream: 'Upstream', q5_lag: 'Lag Spike', q6_office: 'Office Hours', q7_king: 'Long Live the King', q8_apple: 'Apple Country', q9_feast: 'The Grand Feast',
};
export const RECIPES: Recipe[] = [
  /* weapons */
  r('pitchfork', 'gear', { truffle: 150, scrap: 12, boarhide: 2 }, 'q1_bacon'),
  r('corncannon', 'gear', { truffle: 250, scrap: 18, circuit: 3 }, 'q2_tusks'),
  r('rollingpin', 'gear', { truffle: 220, scrap: 10, boarhide: 6 }, 'q2_tusks'),
  r('zapper', 'gear', { truffle: 450, circuit: 10, mushcap: 8, scrap: 20 }, 'q3_path'),
  r('troutblades', 'gear', { truffle: 500, guppyscale: 14, scrap: 15 }, 'q4_upstream'),
  r('chopstickbow', 'gear', { truffle: 800, boarhide: 12, pixel: 10, chilicore: 2 }, 'q5_lag'),
  r('tenderizer', 'gear', { truffle: 1200, scrap: 60, chilicore: 5, polygon: 12 }, 'q6_office'),
  r('royalskewer', 'gear', { truffle: 1600, skewer: 30, spice: 20, goldleaf: 6 }, 'q7_king'),
  r('applelauncher', 'gear', { truffle: 2000, apple: 40, cider: 15, circuit: 15 }, 'q8_apple'),
  r('creamcannon', 'gear', { truffle: 2200, cream: 25, almondwater: 5, circuit: 15 }, 'q8_apple'),
  r('greatfork', 'gear', { truffle: 4000, charcoal: 15, goldleaf: 15, rareapple: 3 }, 'q9_feast'),
  /* suits */
  r('suit_tesla', 'gear', { truffle: 600, circuit: 14, scrap: 30, chilicore: 2 }, 'q2_tusks'),
  r('suit_rivermonk', 'gear', { truffle: 900, guppyscale: 20, mushcap: 15, boarhide: 10 }, 'q4_upstream'),
  r('suit_speedrunner', 'gear', { truffle: 1200, pixel: 25, circuit: 12, guppyscale: 8 }, 'q5_lag'),
  r('suit_wireframe', 'gear', { truffle: 1800, polygon: 40, almondwater: 6, pixel: 15 }, 'q6_office'),
  r('suit_kebabking', 'gear', { truffle: 2600, goldleaf: 14, spice: 30, skewer: 40 }, 'q7_king'),
  /* consumables */
  r('potion', 'item', { mushcap: 3, truffle: 15 }, '', '', 2),
  r('energydrink', 'item', { circuit: 1, mushcap: 2, truffle: 25 }, 'q2_tusks', '', 2),
  r('pie', 'item', { apple: 3, truffle: 25 }, 'q1_bacon', '', 2),
  r('chilioil', 'item', { chilicore: 1, spice: 2, truffle: 40 }, 'q3_path', '', 2),
  r('tofu', 'item', { cream: 2, almondwater: 1, truffle: 60 }, 'q6_office', '', 2),
  /* upgrades and bulk */
  r('slop', 'item', { scrap: 8 }, '', '', 20),
  r('supercharger', 'item', { truffle: 800, circuit: 8, chilicore: 4 }, 'q3_path'),
  r('polarizer', 'item', { truffle: 1500, pixel: 10, polygon: 10, goldleaf: 3 }, 'q6_office'),
  r('charcoal', 'item', { chilicore: 2, scrap: 15, truffle: 100 }, 'q7_king'),
  /* mods: guaranteed ways to the build-makers */
  r('first_bite', 'mod', { truffle: 200, boarhide: 6 }, 'q2_tusks'),
  r('gravy_slide', 'mod', { truffle: 250, mushcap: 12 }, 'q3_path'),
  r('launch_pad', 'mod', { truffle: 400, guppyscale: 10, chilicore: 1 }, 'q4_upstream'),
  r('hog_wild', 'mod', { truffle: 900, pixel: 15, boarhide: 15 }, 'q5_lag'),
  r('weeping_onions', 'mod', { truffle: 900, polygon: 15, mushcap: 20 }, 'q6_office'),
  r('blind_hunger', 'mod', { truffle: 1000, spice: 15, goldleaf: 2 }, 'q7_king'),
  r('last_bacon', 'mod', { truffle: 2000, rareapple: 1, cider: 12 }, 'q8_apple'),
  r('secret_ingredient', 'mod', { truffle: 5000, rareapple: 3, charcoal: 10, goldleaf: 10 }, 'q9_feast'),
];
