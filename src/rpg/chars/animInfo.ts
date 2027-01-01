import type { AnimName } from '../core/types';

/**
 * When an action lands, as a fraction (0..1) of its duration at any speed: hit frame for attacks, release for shots and throws,
 * grab for pick-ups. `play()` returns the duration, so the hit happens at `play(name) * ANIM_IMPACT[name]`.
 */
export const ANIM_IMPACT: Partial<Record<AnimName, number>> = {
  atk1H_chop: 0.42, atk1H_sliceD: 0.4, atk1H_sliceH: 0.42, atk1H_stab: 0.4, atk1H_jumpChop: 0.55,
  atk2H_chop: 0.48, atk2H_slice: 0.45, atk2H_spin: 0.45, atk2H_spinLoop: 0.5, atk2H_stab: 0.45,
  atkDual_chop: 0.45, atkDual_slice: 0.42, atkDual_stab: 0.45, punch: 0.4, kick: 0.45, headbutt: 0.45,
  shoot1H: 0.1, shoot2H: 0.1, bowRelease: 0.1, throw: 0.45, cast: 0.45, castLong: 0.6, castRaise: 0.5, summon: 0.6,
  jumpLand: 0.15, interact: 0.45, pickup: 0.45, use: 0.5, eat: 0.5, hammer: 0.5, dig: 0.5,
};
