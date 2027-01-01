import type { Kenji } from '../player';
export interface Ability {
  id: string; name: string; icon: string; cost: number; cd: number; desc: string;
  /** Buff id that means it's running; casting again ends it. */
  toggle?: string;
  /** False = nothing happened, don't charge for it. */
  cast(k: Kenji): boolean | void;
}
