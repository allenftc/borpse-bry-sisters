import type { Ctx } from '../../core/types';
import { Screen } from '../Common';
export const Journal = ({ c }: { c: Ctx }) => <Screen c={c} menu="journal"><div /></Screen>;
export const Handbook = ({ c }: { c: Ctx }) => <Screen c={c} menu="handbook"><div /></Screen>;
export const Bounties = ({ c }: { c: Ctx }) => <Screen c={c} menu="bounties"><div /></Screen>;
