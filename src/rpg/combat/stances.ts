/** Move sets. Times are seconds at attack speed 1; the hit lands at the animation's own impact point. */
import type { AnimName } from '../core/types';

export interface Swing {
  a: AnimName;
  /** Duration. */
  t: number;
  /** Damage multiplier. */
  m: number;
  /** Arc in degrees. */
  arc: number;
  /** Reach multiplier. */
  r?: number;
  /** Forward lunge in metres. */
  l?: number;
  /** Stagger multiplier. */
  s?: number;
  k?: number;
  /** Extra hits spread over the swing (spins). */
  hits?: number;
  /** Sends a wave forwards on impact. */
  wave?: boolean;
  /** Shakes the ground in a radius. */
  quake?: number;
  /** Forced status on hit. */
  proc?: 'slash' | 'blunt' | 'pierce' | 'cold' | 'heat';
  /** Steps back afterwards. */
  hop?: number;
}
export interface MoveSet {
  twoHand: boolean;
  neutral: Swing[];
  /** Holding forward. */
  forward: Swing[];
  air: Swing;
  slide: Swing;
  /** First light after a dodge. */
  dodge: Swing;
  heavy: Swing;
  heavyForward: Swing;
  trail: number;
  sfx: 'light' | 'blunt' | 'big';
}
const S = (a: AnimName, t: number, m: number, arc: number, x: Partial<Swing> = {}): Swing => ({ a, t, m, arc, ...x });

const DUAL: MoveSet = {
  twoHand: false, trail: 0xfff0d8, sfx: 'light',
  neutral: [S('atkDual_slice', 0.46, 1, 110, { l: 0.9 }), S('atk1H_sliceD', 0.42, 1, 110, { l: 0.7 }), S('atkDual_chop', 0.5, 1.25, 90, { l: 1 }), S('headbutt', 0.5, 1.5, 70, { l: 1.3, s: 2, proc: 'blunt' }), S('atk2H_spin', 0.72, 1, 360, { hits: 2, s: 1.3, k: 3, proc: 'slash' })],
  forward: [S('atkDual_stab', 0.46, 1.2, 60, { l: 2.2, r: 1.15 }), S('atk1H_stab', 0.4, 1, 60, { l: 1.6, r: 1.15 }), S('kick', 0.5, 1.4, 70, { l: 1.4, s: 2, k: 4 }), S('atkDual_chop', 0.62, 2, 100, { l: 1.8, s: 2, proc: 'pierce' })],
  air: S('atk1H_jumpChop', 0.5, 1.3, 130, { r: 1.1 }), slide: S('atk2H_spin', 0.5, 1.6, 360, { r: 1.15 }), dodge: S('atkDual_stab', 0.4, 1.7, 80, { l: 3, r: 1.2, s: 1.6 }),
  heavy: S('atkDual_chop', 0.85, 2.6, 120, { l: 1.4, s: 4, k: 4 }), heavyForward: S('headbutt', 0.9, 2.9, 80, { l: 4, s: 5, k: 8, proc: 'blunt' }),
};
const POLE: MoveSet = {
  twoHand: true, trail: 0xe8ecf0, sfx: 'light',
  neutral: [S('atk2H_stab', 0.52, 1, 45, { l: 1 }), S('atk2H_slice', 0.56, 1, 130, { l: 0.6, r: 0.95 }), S('atk2H_stab', 0.46, 1.1, 45, { l: 1.2 }), S('atk2H_spin', 0.8, 0.95, 360, { hits: 2, k: 3 }), S('atk2H_chop', 0.75, 1.9, 80, { l: 1.2, s: 2.2, proc: 'pierce' })],
  forward: [S('atk2H_stab', 0.5, 1.2, 40, { l: 2.6, r: 1.1 }), S('atk2H_stab', 0.4, 1, 40, { l: 1.4, r: 1.1 }), S('atk2H_stab', 0.4, 1, 40, { l: 1.4, r: 1.1 }), S('atk2H_slice', 0.68, 2, 150, { l: 1.6, s: 2, k: 5 })],
  air: S('atk1H_jumpChop', 0.55, 1.4, 110), slide: S('atk2H_slice', 0.5, 1.7, 200, { r: 1.1 }), dodge: S('atk2H_stab', 0.44, 1.9, 50, { l: 3.4, r: 1.15, proc: 'pierce' }),
  heavy: S('atk2H_spin', 0.95, 2.5, 360, { s: 4, k: 6, r: 1.1 }), heavyForward: S('atk2H_stab', 0.95, 3.2, 45, { l: 4.5, s: 5, k: 7, r: 1.2, proc: 'pierce' }),
};
const CLUB: MoveSet = {
  twoHand: false, trail: 0xf0dcb8, sfx: 'blunt',
  neutral: [S('atk1H_chop', 0.5, 1, 100, { l: 0.9 }), S('atk1H_sliceH', 0.48, 1, 130, { l: 0.8 }), S('atk1H_sliceD', 0.46, 1.1, 110, { l: 0.8 }), S('atk1H_chop', 0.7, 1.9, 110, { l: 1.2, quake: 2.6, s: 2, proc: 'blunt' })],
  forward: [S('atk1H_sliceH', 0.5, 1.1, 120, { l: 2 }), S('punch', 0.36, 0.8, 70, { l: 1.2 }), S('atk1H_chop', 0.5, 1.3, 90, { l: 1.4 }), S('atk2H_spin', 0.75, 1, 360, { hits: 2, k: 5, proc: 'blunt' })],
  air: S('atk1H_jumpChop', 0.5, 1.5, 120), slide: S('atk1H_sliceH', 0.48, 1.7, 220), dodge: S('atk1H_stab', 0.42, 1.7, 80, { l: 3, s: 2.5, proc: 'blunt' }),
  heavy: S('atk1H_chop', 0.95, 2.7, 110, { l: 1.4, s: 5, k: 6, quake: 3 }), heavyForward: S('atk1H_sliceH', 0.95, 3, 150, { l: 3.6, s: 5, k: 10 }),
};
const TWIN: MoveSet = {
  twoHand: false, trail: 0xc8ecff, sfx: 'light',
  neutral: [S('atkDual_slice', 0.44, 1, 120, { l: 0.8 }), S('atk1H_sliceH', 0.38, 0.9, 120, { l: 0.7 }), S('atk1H_sliceD', 0.38, 0.9, 120, { l: 0.7 }), S('atkDual_slice', 0.44, 1.2, 130, { l: 1 }), S('atk2H_spin', 0.8, 0.8, 360, { hits: 3, proc: 'cold' })],
  forward: [S('atkDual_stab', 0.42, 1.1, 70, { l: 2.6 }), S('atkDual_chop', 0.44, 1.1, 90, { l: 1.3 }), S('kick', 0.44, 1.2, 80, { l: 1.4, k: 3, s: 2 }), S('atkDual_slice', 0.6, 1.9, 140, { l: 1.6, wave: true })],
  air: S('atkDual_chop', 0.48, 1.3, 130), slide: S('atk2H_spin', 0.46, 1.6, 360), dodge: S('atkDual_slice', 0.36, 1.6, 150, { l: 3.2, proc: 'cold' }),
  heavy: S('atk2H_spin', 0.85, 1.2, 360, { hits: 3, s: 3, k: 3, r: 1.1 }), heavyForward: S('atkDual_stab', 0.8, 2.8, 70, { l: 5, s: 4, k: 5 }),
};
const GREAT: MoveSet = {
  twoHand: true, trail: 0xffd8b0, sfx: 'big',
  neutral: [S('atk2H_slice', 0.66, 1, 150, { l: 1.1 }), S('atk2H_slice', 0.62, 1, 150, { l: 1 }), S('atk2H_chop', 0.74, 1.5, 90, { l: 1.3, quake: 2.4 }), S('atk2H_spin', 0.95, 1.1, 360, { hits: 2, k: 6, s: 1.5 })],
  forward: [S('atk2H_stab', 0.64, 1.2, 50, { l: 3, r: 1.1 }), S('atk2H_slice', 0.62, 1.1, 150, { l: 1.6 }), S('atk2H_chop', 0.85, 2.2, 90, { l: 2.2, quake: 3.2, s: 2, proc: 'pierce' })],
  air: S('atk1H_jumpChop', 0.6, 1.6, 130), slide: S('atk2H_spin', 0.55, 1.6, 360), dodge: S('atk2H_slice', 0.52, 1.7, 170, { l: 2.8 }),
  heavy: S('atk2H_chop', 1.1, 3, 110, { l: 1.5, s: 4, k: 8, quake: 4 }), heavyForward: S('atk2H_stab', 1.1, 3.4, 50, { l: 5, s: 5, k: 10, r: 1.15 }),
};
const HAMMER: MoveSet = { ...GREAT, trail: 0xe8e0d0, sfx: 'big',
  neutral: [S('atk2H_chop', 0.72, 1, 100, { l: 1, quake: 2.2 }), S('atk2H_slice', 0.68, 1, 160, { l: 1.1, k: 5 }), S('atk2H_chop', 0.9, 1.9, 110, { l: 1.4, quake: 4, s: 1.8, proc: 'blunt' })],
  forward: [S('atk2H_slice', 0.7, 1.15, 160, { l: 2.4, k: 6 }), S('atk2H_spin', 1, 0.95, 360, { hits: 2, k: 7 }), S('atk2H_chop', 0.95, 2.3, 100, { l: 2, quake: 4.5, s: 2 })],
  heavy: S('atk2H_chop', 1.15, 3.1, 120, { l: 1.6, s: 5, k: 9, quake: 5.5, proc: 'blunt' }) };
const RAPIER: MoveSet = {
  twoHand: false, trail: 0xffc27a, sfx: 'light',
  neutral: [S('atk1H_stab', 0.42, 1, 50, { l: 1.1 }), S('atk1H_stab', 0.36, 0.9, 50, { l: 0.9 }), S('atk1H_sliceD', 0.42, 1.1, 120, { l: 0.8 }), S('atk1H_stab', 0.34, 1, 50, { l: 1 }), S('atk1H_stab', 0.6, 2.1, 55, { l: 2.4, r: 1.2, s: 2, proc: 'pierce' })],
  forward: [S('atk1H_stab', 0.42, 1.2, 45, { l: 3, r: 1.15 }), S('atk1H_sliceH', 0.42, 1, 130, { l: 1.2 }), S('atk1H_stab', 0.34, 1, 45, { l: 1.2 }), S('atk1H_stab', 0.58, 2.2, 50, { l: 3.4, r: 1.25, proc: 'heat' })],
  air: S('atk1H_stab', 0.46, 1.5, 80), slide: S('atk1H_sliceH', 0.44, 1.7, 200), dodge: S('atk1H_stab', 0.36, 2, 55, { l: 4, r: 1.15, proc: 'pierce' }),
  heavy: S('atk1H_stab', 0.85, 2.9, 50, { l: 3, s: 4, k: 5, r: 1.3 }), heavyForward: S('atk1H_stab', 0.9, 3.3, 45, { l: 6, s: 4, k: 6, r: 1.25, proc: 'heat' }),
};
export const MOVES: Record<string, MoveSet> = { tusks: DUAL, pitchfork: POLE, rollingpin: CLUB, troutblades: TWIN, greatfork: GREAT, tenderizer: HAMMER, royalskewer: RAPIER };

/** Stance mods replace the light strings of any weapon. */
export const STANCES: Record<string, (two: boolean) => { neutral: Swing[]; forward: Swing[] }> = {
  windmill: (two) => ({
    neutral: [S(two ? 'atk2H_slice' : 'atk1H_sliceH', 0.5, 1, 140, { l: 0.8 }), S('atk2H_spin', 0.66, 0.85, 360, { hits: 2 }), S(two ? 'atk2H_slice' : 'atk1H_sliceD', 0.48, 1.1, 140, { l: 0.8 }), S('atk2H_spin', 0.95, 0.85, 360, { hits: 4, k: 2, proc: 'slash' })],
    forward: [S('atk2H_spin', 0.6, 0.85, 360, { hits: 2, l: 2.4 }), S('atk2H_spin', 0.56, 0.85, 360, { hits: 2, l: 2 }), S('atk2H_spin', 0.9, 0.95, 360, { hits: 3, l: 2.6, k: 5 })],
  }),
  upstream: (two) => {
    const stab: AnimName = two ? 'atk2H_stab' : 'atk1H_stab';
    return {
      neutral: [S(stab, 0.42, 1, 60, { l: 1.6 }), S('kick', 0.44, 1.1, 80, { l: 1, s: 2 }), S(two ? 'atk2H_slice' : 'atk1H_sliceD', 0.46, 1.1, 130, { l: 1 }), S(stab, 0.6, 1.9, 70, { l: 2, wave: true, proc: 'cold' })],
      forward: [S(stab, 0.42, 1.2, 50, { l: 3.4 }), S(stab, 0.38, 1, 50, { l: 2.2 }), S('kick', 0.52, 1.6, 80, { l: 2.4, s: 2.5, k: 7, wave: true })],
    };
  },
  butcher: (two) => {
    const chop: AnimName = two ? 'atk2H_chop' : 'atk1H_chop';
    return {
      neutral: [S(chop, 0.68, 1.45, 90, { l: 1.1, s: 1.5 }), S(chop, 0.66, 1.5, 90, { l: 1, s: 1.5 }), S(chop, 0.95, 3.1, 120, { l: 1.4, s: 3, quake: 4, proc: 'slash' })],
      forward: [S(chop, 0.7, 1.6, 90, { l: 2.6, s: 1.5 }), S(chop, 1, 3.2, 110, { l: 2.6, s: 3, quake: 4.5, proc: 'slash' })],
    };
  },
  shuffle: () => ({
    neutral: [S('punch', 0.32, 0.75, 80, { l: 0.9 }), S('punch', 0.3, 0.75, 80, { l: 0.7 }), S('kick', 0.42, 1.2, 90, { l: 0.6, hop: 2.2, s: 2 }), S('headbutt', 0.5, 2, 90, { l: 3.2, s: 2.5, k: 5, proc: 'blunt' })],
    forward: [S('headbutt', 0.44, 1.3, 80, { l: 2.8, s: 2 }), S('punch', 0.3, 0.8, 80, { l: 0.8 }), S('kick', 0.5, 1.8, 90, { l: 1.4, k: 6, hop: 2, s: 2.5 })],
  }),
};
/** Combo hits needed for each multiplier step, ×2…×12. */
export const COMBO_STEPS = [6, 14, 24, 36, 50, 66, 84, 104, 126, 150, 180];
export function comboMult(n: number): number {
  let m = 1;
  for (const s of COMBO_STEPS) if (n >= s) m++;
  return m;
}
