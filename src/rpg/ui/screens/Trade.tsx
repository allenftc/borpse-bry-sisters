import type { Ctx } from '../../core/types';
import { Screen } from '../Common';
export const CraftScreen = ({ c }: { c: Ctx }) => <Screen c={c} menu="craft"><div /></Screen>;
export const ShopScreen = ({ c }: { c: Ctx }) => <Screen c={c} menu="shop"><div /></Screen>;
