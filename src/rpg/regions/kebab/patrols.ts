/**
 * Where people go in Kebab Kingdom. Pure data (world x/z), in step with the scenery next door and checked by
 * walking a body along every route. Ground is y = 30; rampart walks ('roof') are at y = 38.
 */
export type P2 = [number, number];
/** Routes loop: the last point connects to the first by a clear straight line. */
export const PATROLS: { id: string; kind: 'guard' | 'archer' | 'captain'; pts: P2[]; y?: 'roof' }[] = [
  { id: 'avenue', kind: 'guard', pts: [[37, -418], [37, -450], [24, -463], [21, -478], [30, -495], [50, -495], [59, -478], [55, -462], [43, -450], [43, -418]] },
  { id: 'plaza', kind: 'captain', pts: [[40, -466], [30, -472], [30, -488], [40, -495], [50, -488], [50, -472]] },
  { id: 'bazaar', kind: 'guard', pts: [[61, -446], [83, -446], [86.5, -440.5], [92, -439], [98, -440.5], [101, -446], [117, -446], [101, -446], [98, -451.5], [92, -453], [86.5, -451.5], [83, -446]] },
  { id: 'market', kind: 'captain', pts: [[67, -475], [92, -475], [92, -455], [92, -475], [103, -475], [103, -527.5], [83.5, -527.5], [83.5, -475]] },
  { id: 'spice', kind: 'guard', pts: [[10, -475], [-46, -475], [-46, -496], [-57, -496], [-57, -475], [-78, -475], [-57, -475]] },
  { id: 'tailors', kind: 'guard', pts: [[28, -445.5], [-22.5, -445.5], [-22.5, -474.5], [-52.5, -474.5], [-52.5, -445.5], [-22.5, -445.5]] },
  { id: 'dyers', kind: 'guard', pts: [[15, -527.5], [-38.5, -527.5], [-38.5, -510.5], [14, -510.5]] },
  { id: 'well', kind: 'guard', pts: [[-3, -527.5], [-54.5, -527.5], [-54.5, -554.5], [-22, -554.5], [-18, -541], [-3, -541]] },
  { id: 'westwall', kind: 'guard', pts: [[-82.5, -417.5], [30, -417.5], [-82.5, -417.5], [-82.5, -527.5]] },
  { id: 'foundry', kind: 'guard', pts: [[111, -478], [111, -502], [136, -502], [136, -478]] },
  { id: 'barracks', kind: 'captain', pts: [[102, -546], [102, -578], [136, -578], [136, -546]] },
  { id: 'palace', kind: 'captain', pts: [[84, -598], [84, -527.5], [65, -527.5], [65, -510], [16, -510], [65, -510], [65, -527.5], [84, -527.5]] },
  { id: 'eastwall', kind: 'guard', pts: [[162.5, -417.5], [162.5, -527.5], [162.5, -606], [162.5, -527.5]] },
  { id: 'rampartSW', kind: 'archer', y: 'roof', pts: [[26, -410.4], [-89.6, -410.4], [-89.6, -520], [-89.6, -410.4]] },
  { id: 'rampartSE', kind: 'archer', y: 'roof', pts: [[54, -410.4], [169.6, -410.4], [169.6, -520], [169.6, -410.4]] },
  { id: 'rampartN', kind: 'archer', y: 'roof', pts: [[-89.6, -540], [-89.6, -629.6], [169.6, -629.6], [169.6, -540], [169.6, -629.6], [-89.6, -629.6]] },
  { id: 'outpost', kind: 'guard', pts: [[24, -380], [48, -380], [48, -362], [24, -362]] },
];

/** Standing sentries (facing `yaw`). */
export const GUARD_POSTS: { x: number; z: number; yaw: number; kind: 'guard' | 'archer' | 'captain'; label: string }[] = [
  { x: 34.2, z: -402.6, yaw: 0, kind: 'guard', label: 'south gate, left' },
  { x: 45.8, z: -402.6, yaw: 0, kind: 'guard', label: 'south gate, right' },
  { x: 24, z: -512.5, yaw: 0, kind: 'guard', label: 'palace forecourt, left' },
  { x: 56, z: -512.5, yaw: 0, kind: 'guard', label: 'palace forecourt, right' },
  { x: 92.5, z: -555, yaw: -Math.PI / 2, kind: 'guard', label: 'barracks gate' },
  { x: 105.2, z: -496.5, yaw: -Math.PI / 2, kind: 'guard', label: 'foundry yard' },
];

/** The Kebab King's daily promenade: palace door, arena, plaza, bazaar, and home for second lunch. */
export const KING_WALK: P2[] = [
  [40, -605], [21, -605], [21, -589], [30, -572], [40, -560], [40, -545], [40, -508], [40, -496], [52, -486], [52, -466], [54, -449.5], [61, -446],
  [83, -446], [86.5, -451.5], [92, -454], [92, -475], [67, -475], [54, -490], [40, -500], [40, -545], [50, -572], [59, -589], [59, -605],
];

/** Places that break line of sight: step inside the circle. All of them are built. */
export const HIDE_SPOTS: { x: number; z: number; r: number; label: string; kind: 'hay' | 'barrels' | 'curtain' | 'hedge' | 'coal' }[] = [
  { x: 29, z: -455, r: 1.7, label: 'Hay cart', kind: 'hay' },
  { x: 57.5, z: -454.5, r: 1.5, label: 'Garlic sauce barrels', kind: 'barrels' },
  { x: -14.5, z: -483, r: 1.6, label: 'Curtained alley', kind: 'curtain' },
  { x: -42.3, z: -505.5, r: 1.7, label: 'Hay cart', kind: 'hay' },
  { x: -85.8, z: -498, r: 1.5, label: 'Hot sauce barrels', kind: 'barrels' },
  { x: -59.9, z: -590, r: 1.5, label: 'Somebody\'s curtain', kind: 'curtain' },
  { x: -19.5, z: -551, r: 1.5, label: 'Empty sauce barrels', kind: 'barrels' },
  { x: 72, z: -434, r: 1.6, label: 'Carpet seller\'s curtain', kind: 'curtain' },
  { x: 150, z: -427, r: 1.7, label: 'Hay cart', kind: 'hay' },
  { x: 112, z: -517, r: 1.6, label: 'Coal bunker', kind: 'coal' },
  { x: 98, z: -539.5, r: 1.5, label: 'Marinade barrels', kind: 'barrels' },
  { x: -18, z: -608, r: 1.7, label: 'Royal shrubbery', kind: 'hedge' },
  { x: 99, z: -611, r: 1.7, label: 'Royal shrubbery', kind: 'hedge' },
  { x: 17, z: -500.5, r: 1.5, label: 'Ceremonial sauce barrels', kind: 'barrels' },
  { x: 20, z: -369, r: 1.7, label: 'Hay cart', kind: 'hay' },
];

type Anim = 'idle' | 'idleB' | 'talk' | 'work' | 'sit' | 'hammer' | 'interact' | 'cheer' | 'wave' | 'eat' | 'sneak';
const PI = Math.PI;
/** Townsfolk: where they stand and what they are doing. `sit` spots have a seat 0.45 m high right there. */
export const CIVILIANS: { x: number; z: number; yaw: number; anim: Anim }[] = [
  { x: 46.2, z: -429, yaw: -PI / 2, anim: 'talk' }, { x: 46.5, z: -424, yaw: PI / 2, anim: 'idle' },
  { x: 32, z: -466, yaw: 2.2, anim: 'talk' }, { x: 33.6, z: -467.4, yaw: -0.9, anim: 'idleB' },
  { x: 47.6, z: -480, yaw: -PI / 2, anim: 'sit' }, { x: 40, z: -487.6, yaw: 0, anim: 'sit' },
  { x: 66.5, z: -443.4, yaw: PI, anim: 'work' }, { x: 77.5, z: -448.6, yaw: 0, anim: 'talk' }, { x: 78.5, z: -443.4, yaw: PI, anim: 'interact' },
  { x: 106, z: -448.6, yaw: 0, anim: 'work' }, { x: 111, z: -443.4, yaw: PI, anim: 'talk' }, { x: 92, z: -462, yaw: 0.4, anim: 'idle' },
  { x: -49, z: -484, yaw: -2.4, anim: 'talk' }, { x: -43.2, z: -492, yaw: -PI / 2, anim: 'work' }, { x: -59.4, z: -487, yaw: PI / 2, anim: 'sit' },
  { x: -26, z: -473.2, yaw: 0, anim: 'idleB' }, { x: 2, z: -473.4, yaw: 0.3, anim: 'talk' }, { x: -7, z: -549.5, yaw: PI / 2, anim: 'interact' },
  { x: -27, z: -529.6, yaw: PI, anim: 'idle' }, { x: 146, z: -478, yaw: PI / 2, anim: 'work' }, { x: 146, z: -490, yaw: PI / 2, anim: 'hammer' },
  { x: 146, z: -502, yaw: PI / 2, anim: 'work' }, { x: 138, z: -438, yaw: -0.6, anim: 'sit' }, { x: 131, z: -432, yaw: 1.2, anim: 'eat' },
  { x: -30, z: -607, yaw: PI, anim: 'work' }, { x: 27, z: -365, yaw: 0.8, anim: 'talk' }, { x: 64, z: -372, yaw: -2.2, anim: 'eat' },
];

/** Good places for a chest. `y` is set when it is not on the ground. */
export const CHEST_SPOTS: { x: number; y?: number; z: number; label: string }[] = [
  { x: -60, y: 36.2, z: -424, label: 'Spice Quarter roof, over the gap with no bridge' },
  { x: -30.5, y: 37.6, z: -506, label: 'Dyers\' roof' },
  { x: -77, y: 37, z: -534, label: 'Behind the wind tower' },
  { x: 10, y: 37, z: -422.5, label: 'Gatehouse Row roof' },
  { x: 72, z: -423, label: 'End of the carpet arcade' },
  { x: 156.5, z: -518, label: 'Behind the third tandoor' },
  { x: -48, z: -622, label: 'Palace garden pavilion' },
  { x: -9, y: 35, z: -604, label: 'West end of the palace terrace' },
  { x: 165.6, y: 38, z: -625.6, label: 'North-east tower' },
  { x: -85.6, y: 38, z: -414.4, label: 'South-west tower' },
  { x: 152, z: -616, label: 'Behind the barracks' },
  { x: 156, z: -452, label: 'Caravanserai stable' },
];

/** Mouths of the alleys and stairs that lead off the guarded streets, for hints and AI ("they went that way"). */
export const ALLEY_ENTRANCES: { x: number; z: number; yaw: number; label: string }[] = [
  { x: 32, z: -445.5, yaw: -PI / 2, label: 'Tailors\' Alley' },
  { x: -22, z: -431.6, yaw: PI / 2, label: 'Roof stairs, Tailors\' Alley' },
  { x: -22.5, z: -471, yaw: 0, label: 'Spice Street south, east alley' },
  { x: -52.5, z: -471, yaw: 0, label: 'Spice Street south, west alley' },
  { x: -14.5, z: -479, yaw: PI, label: 'Curtained alley' },
  { x: -38.5, z: -525, yaw: 0, label: 'Dyers\' Alley' },
  { x: -54.5, z: -531, yaw: PI, label: 'The lane nobody talks about' },
  { x: 83.5, z: -480, yaw: PI, label: 'Skewer Lane' },
  { x: 72, z: -441, yaw: 0, label: 'Carpet arcade' },
];
