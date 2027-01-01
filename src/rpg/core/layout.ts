/** The map: region centres, flat pads, roads, water and named anchors. The single source of truth for "where is it". */
import type { RegionId } from './types';

export const WORLD_HALF = 800;
export interface RegionDef { id: RegionId; name: string; sub: string; x: number; z: number; r: number; /** recommended level range */ lv: [number, number] }
export const REGIONS: RegionDef[] = [
  { id: 'farm', name: 'Borpse Bry Farm', sub: 'Home of the three Borpse Bry Sisters', x: 0, z: 0, r: 115, lv: [1, 4] },
  { id: 'folkvalley', name: 'Folk Valley', sub: 'Slopwood Forest · mind the path', x: -420, z: -60, r: 200, lv: [3, 9] },
  { id: 'troutlake', name: 'Trout Lake', sub: 'The Upstream Dojo', x: -320, z: 375, r: 150, lv: [5, 11] },
  { id: 'arcade', name: 'Smash Battles Strip', sub: 'The mall that lag forgot', x: 140, z: 470, r: 140, lv: [9, 15] },
  { id: 'gened', name: 'Gen Ed Campus', sub: 'Office hours: never', x: 480, z: -380, r: 145, lv: [13, 20] },
  { id: 'kebab', name: 'Kebab Kingdom', sub: 'Long live the Kebab King', x: 40, z: -520, r: 190, lv: [16, 25] },
  { id: 'puyallup', name: 'Puyallup', sub: 'Apple country · Hwang territory', x: 490, z: 130, r: 220, lv: [24, 34] },
  { id: 'backrooms', name: 'The Backrooms', sub: 'You noclipped. Do not run.', x: 3000, z: 3000, r: 110, lv: [18, 30] },
];

/** Terrain is levelled to `h` inside r and blends out over `f` metres. */
export const PADS: { x: number; z: number; r: number; f: number; h: number }[] = [
  { x: 0, z: 0, r: 85, f: 50, h: 12 },
  { x: -330, z: -50, r: 22, f: 20, h: 20 },   // Herb's camp
  { x: -560, z: -80, r: 20, f: 20, h: 26 },   // Guppy's End
  { x: -420, z: -190, r: 18, f: 18, h: 30 },  // Mushroom ring / Deepwood
  { x: -245, z: 345, r: 26, f: 24, h: 9 },    // dojo
  { x: 150, z: 475, r: 82, f: 40, h: 10 },    // strip mall + car park
  { x: 480, z: -380, r: 85, f: 45, h: 22 },   // campus
  { x: 40, z: -520, r: 160, f: 60, h: 30 },   // kingdom plateau
  { x: 420, z: 115, r: 62, f: 45, h: 16 },    // downtown Puyallup
  { x: 455, z: 235, r: 48, f: 35, h: 15 },    // fairground
  { x: 560, z: 50, r: 60, f: 40, h: 19 },     // orchard + cider mill
  { x: 635, z: 175, r: 58, f: 40, h: 24 },    // Hwang Manor + boss court
];

/** Polylines [x,z]. */
export const ROADS: { w: number; kind: 'dirt' | 'asphalt' | 'sand'; pts: [number, number][] }[] = [
  { w: 7, kind: 'dirt', pts: [[-85, -20], [-150, -36], [-215, -44], [-280, -52], [-330, -50]] },
  { w: 4, kind: 'dirt', pts: [[-330, -50], [-390, -70], [-430, -60], [-480, -75], [-530, -70], [-560, -80]] },
  { w: 4, kind: 'dirt', pts: [[-390, -70], [-405, -130], [-420, -190]] },
  { w: 6, kind: 'dirt', pts: [[-60, 60], [-110, 130], [-150, 220], [-190, 300], [-245, 345]] },
  { w: 8, kind: 'asphalt', pts: [[0, 85], [25, 180], [60, 290], [110, 390], [140, 430]] },
  { w: 8, kind: 'asphalt', pts: [[85, 10], [170, 30], [260, 70], [340, 105], [420, 115]] },
  { w: 8, kind: 'asphalt', pts: [[420, 115], [500, 100], [570, 120], [610, 160], [635, 175]] },
  { w: 6, kind: 'asphalt', pts: [[420, 115], [440, 170], [455, 235]] },
  { w: 6, kind: 'dirt', pts: [[500, 100], [540, 70], [560, 50]] },
  { w: 7, kind: 'sand', pts: [[0, -85], [10, -170], [25, -260], [40, -350], [40, -410]] },
  { w: 6, kind: 'asphalt', pts: [[420, 115], [440, 0], [465, -140], [475, -250], [480, -310]] },
  { w: 6, kind: 'sand', pts: [[200, -500], [280, -470], [360, -420], [410, -390]] },
  { w: 5, kind: 'dirt', pts: [[-190, 300], [-60, 360], [40, 420], [90, 455]] },
];

/** Trout Lake, and the river that feeds it: [x, z, surface height]. */
export const LAKE = { x: -335, z: 385, r: 72, level: 7.5 };
export const RIVER: { w: number; pts: [number, number, number][] } = {
  w: 13,
  pts: [[-250, -800, 30], [-235, -600, 25], [-250, -420, 21], [-225, -260, 17], [-215, -120, 13], [-210, -44, 11], [-225, 60, 10], [-240, 170, 9], [-280, 270, 8], [-310, 330, 7.5]],
};

export interface Anchor { x: number; z: number; yaw: number; region: RegionId }
const a = (region: RegionId, x: number, z: number, yaw = 0): Anchor => ({ region, x, z, yaw });
const PI = Math.PI;
/**
 * Named spots. Region builders put the right scenery at each; quests, NPCs and enemies refer to them by name.
 * Keep a ~2.5 m clear circle around character anchors.
 */
export const ANCHORS = {
  // ── farm ──
  start: a('farm', 0, 16, PI),
  rickley: a('farm', -14, -10, 0.5),
  kingger: a('farm', 27, 14, -PI / 2),
  kinggerLab: a('farm', 34, 14, -PI / 2),
  farmhouse: a('farm', 16, -30, 0),
  barn: a('farm', -36, -34, 0.4),
  bountyBoard: a('farm', -6, -10, 0),
  dinnerBell: a('farm', 4, -8, 0),
  garden: a('farm', -42, 10, PI / 2),
  trainingYard: a('farm', 36, 46, PI),
  farmGateS: a('farm', 0, 80, 0),
  farmGateE: a('farm', 80, 8, PI / 2),
  farmGateN: a('farm', 0, -80, PI),
  farmGateW: a('farm', -80, -18, -PI / 2),
  mudPit: a('farm', 18, 34, 0),
  hogPen: a('farm', -34, 42, 0),
  shrine_farm: a('farm', 8, 6, 0),
  // ── Folk Valley ──
  herb: a('folkvalley', -330, -50, PI / 2),
  shrine_folkvalley: a('folkvalley', -318, -40, 0),
  guppyEnd: a('folkvalley', -560, -80, PI / 2),
  deepwood: a('folkvalley', -420, -190, 0),
  oldCamp: a('folkvalley', -480, 20, 0),
  hollowStump: a('folkvalley', -400, 60, 0),
  evilwitch: a('folkvalley', -428, -200, 0.4),
  // ── Trout Lake ──
  trout: a('troutlake', -268, 362, PI / 2),
  dojo: a('troutlake', -240, 340, 0),
  shrine_troutlake: a('troutlake', -236, 362, 0),
  lakeShrineIsle: a('troutlake', -345, 395, 0),
  // ── Arcade strip ──
  charig: a('arcade', 140, 452, 0),
  arcadeDoor: a('arcade', 140, 440, 0),
  arcadeArena: a('arcade', 172, 500, 0),
  noodleBar: a('arcade', 95, 470, PI / 2),
  shrine_arcade: a('arcade', 118, 480, 0),
  // ── Gen Ed ──
  kioff: a('gened', 470, -368, 0.3),
  campusQuad: a('gened', 480, -380, 0),
  backroomsPortal: a('gened', 505, -412, 0),
  lectureHall: a('gened', 440, -410, PI / 2),
  shrine_gened: a('gened', 480, -340, 0),
  // ── Backrooms (interior, flat floor at y=0) ──
  backroomsEntry: a('backrooms', 3000, 3050, PI),
  backroomsExit: a('backrooms', 2952, 2950, 0),
  backroomsCore: a('backrooms', 3000, 2950, 0),
  // ── Kebab Kingdom (walls x -90..170, z -630..-410; south gate) ──
  kebabGate: a('kebab', 40, -410, 0),
  kebabOutpost: a('kebab', 30, -370, 0),
  shrine_kebab: a('kebab', 58, -385, 0),
  kebabPlaza: a('kebab', 40, -470, 0),
  falafelphil: a('kebab', 12, -462, PI / 2),
  spiceQuarter: a('kebab', -50, -490, 0),
  babaganoush: a('kebab', -56, -505, 0.5),
  tandoorFoundry: a('kebab', 130, -490, -PI / 2),
  barracks: a('kebab', 120, -560, -PI / 2),
  shawarma: a('kebab', -66, -588, PI / 2),
  resistance: a('kebab', -72, -592, PI / 2),
  tzatziki: a('kebab', 92, -446, -PI / 2),
  sauceWell: a('kebab', -10, -545, 0),
  palaceSteps: a('kebab', 40, -545, 0),
  kebabThrone: a('kebab', 40, -585, 0),
  kebabArena: a('kebab', 40, -572, 0),
  // ── Puyallup ──
  mayorapple: a('puyallup', 408, 122, PI / 2),
  shrine_puyallup: a('puyallup', 385, 110, 0),
  grannysmith: a('puyallup', 545, 62, 0.8),
  ciderpete: a('puyallup', 578, 38, -PI / 2),
  ciderMill: a('puyallup', 586, 36, -PI / 2),
  orchard: a('puyallup', 548, 30, 0),
  fairground: a('puyallup', 455, 235, 0),
  ferrisWheel: a('puyallup', 470, 262, PI),
  hwangGate: a('puyallup', 598, 150, -PI / 2),
  hwangManor: a('puyallup', 672, 190, -PI / 2),
  hwangCourt: a('puyallup', 632, 176, -PI / 2),
  earwhenCreamery: a('puyallup', 610, 222, PI),
} satisfies Record<string, Anchor>;
export type AnchorId = keyof typeof ANCHORS;
/** Boss/event arenas: keep the circle free of obstacles taller than knee height. */
export const ARENAS = {
  hwangCourt: { x: 632, z: 176, r: 32 },
  kebabArena: { x: 40, z: -566, r: 27 },
  guppyEnd: { x: -560, z: -80, r: 17 },
  arcadeArena: { x: 172, z: 500, r: 24 },
  backroomsCore: { x: 3000, z: 2950, r: 18 },
  farmYard: { x: 0, z: 10, r: 26 },
} as const;
/** Ambient enemy camps. */
export const CAMPS: { id: string; region: RegionId; x: number; z: number; r: number; kinds: string[]; n: number }[] = [
  { id: 'farm_s', region: 'farm', x: 50, z: 130, r: 14, kinds: ['grillbot'], n: 3 },
  { id: 'farm_w', region: 'farm', x: -135, z: 30, r: 16, kinds: ['grillbot', 'mushling'], n: 4 },
  { id: 'farm_n', region: 'wilds', x: 50, z: -190, r: 16, kinds: ['grillbot', 'spitter'], n: 4 },
  { id: 'fv_1', region: 'folkvalley', x: -400, z: 30, r: 18, kinds: ['mushling', 'boar'], n: 5 },
  { id: 'fv_2', region: 'folkvalley', x: -480, z: 20, r: 16, kinds: ['skewerhound', 'grillbot'], n: 4 },
  { id: 'fv_3', region: 'folkvalley', x: -450, z: -150, r: 18, kinds: ['mushling', 'guppyling'], n: 5 },
  { id: 'fv_4', region: 'folkvalley', x: -520, z: -140, r: 18, kinds: ['guppyling', 'boar'], n: 4 },
  { id: 'tl_1', region: 'troutlake', x: -390, z: 290, r: 16, kinds: ['guppyling', 'boar'], n: 4 },
  { id: 'tl_2', region: 'troutlake', x: -250, z: 450, r: 16, kinds: ['spitter', 'skewerhound'], n: 4 },
  { id: 'mid_1', region: 'wilds', x: -40, z: 300, r: 18, kinds: ['skewerhound', 'bomber'], n: 4 },
  { id: 'ar_1', region: 'arcade', x: 205, z: 455, r: 16, kinds: ['glitchFighter'], n: 4 },
  { id: 'ar_2', region: 'arcade', x: 90, z: 530, r: 18, kinds: ['glitchFighter', 'glitchTurret'], n: 5 },
  { id: 'ge_1', region: 'gened', x: 440, z: -410, r: 16, kinds: ['nullMesh', 'glitchTurret'], n: 4 },
  { id: 'ge_2', region: 'gened', x: 540, z: -350, r: 18, kinds: ['nullMesh', 'tenderizer'], n: 4 },
  { id: 'mid_2', region: 'wilds', x: 250, z: -120, r: 20, kinds: ['tenderizer', 'skewerhound', 'spitter'], n: 5 },
  { id: 'kk_out', region: 'kebab', x: 110, z: -350, r: 18, kinds: ['kebabGuard', 'kebabArcher'], n: 4 },
  { id: 'pu_1', region: 'puyallup', x: 530, z: -10, r: 20, kinds: ['rottenApple', 'codlingDrone'], n: 6 },
  { id: 'pu_2', region: 'puyallup', x: 610, z: 70, r: 20, kinds: ['rottenApple', 'scarecrow'], n: 5 },
  { id: 'pu_3', region: 'puyallup', x: 500, z: 290, r: 20, kinds: ['bomber', 'tenderizer', 'grillbot'], n: 5 },
  { id: 'pu_4', region: 'puyallup', x: 340, z: 190, r: 20, kinds: ['codlingDrone', 'scarecrow'], n: 5 },
];
