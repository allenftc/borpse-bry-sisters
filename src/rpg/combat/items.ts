/** Every stackable thing in the game. Gear and mods have their own registries. */
import type { Rarity } from '../core/types';

export interface ItemDef { name: string; desc: string; icon: string; rarity: Rarity; kind: 'currency' | 'material' | 'consumable' | 'key' }
const i = (kind: ItemDef['kind'], name: string, icon: string, rarity: Rarity, desc: string): ItemDef => ({ kind, name, icon, rarity, desc });

export const ITEMS: Record<string, ItemDef> = {
  truffle: i('currency', 'Truffle', '🍄', 'common', 'Legal tender in every valley that has a pig in it. Rickley keeps his in a boot.'),
  slop: i('currency', 'Slop', '🪣', 'common', 'Kingger calls it "adaptive polymer substrate". It is slop. Ranks up mods.'),
  scrap: i('material', 'Scrap', '🔩', 'common', 'Bits of Hwang-brand kitchen robot. Still slightly greasy.'),
  circuit: i('material', 'Circuit', '💾', 'uncommon', 'From the head of something that wanted to be a toaster.'),
  chilicore: i('material', 'Chili Core', '🌶️', 'rare', 'What makes a grillbot angry. Do not lick. Kingger has a chart about the licking.'),
  boarhide: i('material', 'Boar Hide', '🟫', 'common', 'Shed naturally. The boars are very relaxed about it.'),
  mushcap: i('material', 'Mushling Cap', '🍄‍🟫', 'common', 'Herb says this one is fine. Herb says that about all of them.'),
  guppyscale: i('material', 'Guppy Scale', '🐟', 'uncommon', 'Iridescent, waterproof and smells of territorial anxiety.'),
  pixel: i('material', 'Loose Pixel', '🟪', 'uncommon', 'Fell off a Smash Battles fighter. Warm to the touch.'),
  polygon: i('material', 'Spare Polygon', '🔺', 'uncommon', 'Kioff deletes thousands of these a day and feels nothing.'),
  almondwater: i('material', 'Almond Water', '🥛', 'rare', 'From the yellow rooms. Everyone agrees it is probably fine.'),
  skewer: i('material', 'Guard Skewer', '🍢', 'common', 'Royal issue. The guards are fined when they lose one.'),
  spice: i('material', 'Royal Spice', '🧂', 'uncommon', 'Cumin, sumac and a third thing nobody in the Spice Quarter will name.'),
  goldleaf: i('material', 'Gold Leaf', '🍂', 'rare', "The Kebab King puts it on everything. It doesn't taste of anything."),
  apple: i('material', 'Puyallup Apple', '🍎', 'common', 'Crisp. Did not attack you, which makes it one of the good ones.'),
  cider: i('material', 'Pressed Cider', '🍺', 'uncommon', "Cider Pete's. Non-alcoholic, he says, with a wink he can't stop doing."),
  cream: i('material', 'Curdled Cream', '🍦', 'uncommon', 'Four hundred PSI of dairy, now at rest.'),
  rareapple: i('material', 'Blushing Queen', '🍏', 'legendary', "One per tree, one tree per orchard. Granny Smith would rather you didn't."),
  charcoal: i('material', 'Binchotan Charcoal', '⚫', 'rare', 'Burns clean and very hot. Allen has strong opinions about it.'),
  supercharger: i('material', 'Supercharger', '🔋', 'rare', 'Kingger bolts this to your gear and its mod capacity doubles. The humming is normal.'),
  polarizer: i('material', 'Polarizer', '🧲', 'legendary', 'Re-aligns one mod slot. Resets the rank of the gear, and briefly of Kingger.'),
  potion: i('consumable', 'Trough Tonic', '🧪', 'common', "Restores 45% of your health. Charig's recipe, minus the phone."),
  energydrink: i('consumable', 'Hogwash Energy', '🥤', 'uncommon', 'Restores 75 energy. Tastes like a purple noise.'),
  pie: i('consumable', 'Farmhouse Pie', '🥧', 'uncommon', "Regenerates 5% health a second for 15 seconds. Rickley's crust. Don't ask about the filling."),
  chilioil: i('consumable', 'Chili Oil', '🌶️', 'rare', 'For 40 seconds your attacks carry +45% heat. So do your burps.'),
  tofu: i('consumable', 'Practice Tofu', '⬜', 'rare', 'Refills your marinade and lets it go 60% over the top for a while. Allen will not touch it.'),
  goldentruffle: i('key', 'Golden Truffle', '🌟', 'legendary', 'The one Herb has been smelling in his sleep for eleven years.'),
  dojobelt: i('key', 'Upstream Belt', '🥋', 'rare', 'Awarded by Trout to those who have been thoroughly slapped.'),
  cursedphone: i('key', 'Cursed Phone', '📱', 'legendary', '3% battery since 2009. Smash Battles is still running.'),
  tabletpen: i('key', "Kioff's Tablet Pen", '🖊️', 'rare', 'Pressure-sensitive. So is Kioff.'),
  kingdomdisguise: i('key', 'Kingdom Disguise', '🥸', 'rare', 'A fake moustache and a shawl. It works on guards, which says a lot about guards.'),
  kebabcrown: i('key', 'Kebab Crown', '👑', 'legendary', 'Slightly too big for anyone but Allen. Everyone pretends not to notice.'),
  creamvalve: i('key', 'Cream Valve', '🔧', 'rare', "The regulator from Earwhen's tank. Without it he has to whisk."),
  lunchbell: i('key', 'The Lunch Bell', '🔔', 'legendary', "It fell off a school wall eleven years ago. It still goes at twelve. Somebody always looks up."),
  silkentofu: i('key', 'Silken Tofu', '◻️', 'legendary', 'First of the three sacred ingredients. Wobbles in the presence of evil.'),
  sacredsoy: i('key', 'Sacred Soy', '🍶', 'legendary', 'Second of the three. Aged in a cave by someone who forgot about it.'),
  hundredspice: i('key', 'Hundred-Spice Blend', '🏺', 'legendary', 'Third of the three. There are ninety-nine spices and one secret.'),
};
export const CONSUMABLES = ['potion', 'energydrink', 'pie', 'chilioil', 'tofu'] as const;
/** Most you can carry of one thing; money and materials are practically unlimited. */
export const maxStack = (id: string) => (ITEMS[id]?.kind === 'consumable' ? 15 : 999999);
