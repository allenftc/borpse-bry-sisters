/**
 * Mod registry. `stats` are per rank and rank 0 already counts one step, so a 5-rank mod at 0.15 ends at +90%.
 * Negative drain = an aura (suit) or stance (melee): it ADDS capacity instead of using it.
 */
import type { GearSlot, ModDef, Polarity, Rarity, StatId } from '../core/types';

type S = Partial<Record<StatId, number>>;
const T: Record<string, Polarity> = { t: 'tusk', r: 'trotter', s: 'snout', c: 'curl' };
const R: Record<string, Rarity> = { c: 'common', u: 'uncommon', r: 'rare', l: 'legendary' };
/** k = polarity letter + rarity letter, e.g. 'tr' tusk rare. */
const m = (slot: GearSlot | 'any', id: string, name: string, icon: string, k: string, drain: number, maxRank: number, stats: S, desc: string, x: { special?: string; set?: string } = {}): ModDef =>
  ({ id, name, desc, slot, rarity: R[k[1]], polarity: T[k[0]], icon, drain, maxRank, stats, ...x });

const LIST: ModDef[] = [
  /* ── suit ── */
  m('suit', 'hearty_trough', 'Hearty Trough', '❤️', 'rc', 4, 5, { health: 0.12 }, 'Three meals a day. Four if nobody is counting.'),
  m('suit', 'extra_marinade', 'Extra Marinade', '🍯', 'rc', 4, 5, { shield: 0.14 }, 'Soak overnight for best results.'),
  m('suit', 'crackling_hide', 'Crackling Hide', '🛡️', 'rc', 4, 5, { armor: 0.18 }, 'Crisp on the outside. Surprisingly so.'),
  m('suit', 'deep_reserves', 'Deep Reserves', '🔋', 'sc', 4, 5, { energy: 0.1 }, 'Somewhere under the onesie there is a second wind.'),
  m('suit', 'quick_trotters', 'Quick Trotters', '👟', 'sc', 4, 5, { speed: 0.035 }, 'Kingger greased them. He did not ask.'),
  m('suit', 'big_lungs', 'Big Lungs', '🫁', 'sc', 2, 4, { stamina: 0.14 }, 'Good for running. Better for squealing.'),
  m('suit', 'concentrated_stock', 'Concentrated Stock', '💪', 'cu', 5, 5, { abilityStrength: 0.055 }, 'Reduce by half, simmer, scream.'),
  m('suit', 'slow_cooker', 'Slow Cooker', '⏳', 'cu', 5, 5, { abilityDuration: 0.055 }, 'Low and slow. Mostly slow.'),
  m('suit', 'wide_grill', 'Wide Grill', '📡', 'cu', 5, 5, { abilityRange: 0.055 }, 'More surface area, more problems for everyone nearby.'),
  m('suit', 'lean_cut', 'Lean Cut', '✂️', 'cu', 5, 5, { abilityEfficiency: 0.05 }, 'Trim the fat off every ability. Keep the other fat.'),
  m('suit', 'blind_hunger', 'Blind Hunger', '😤', 'cr', 8, 5, { abilityStrength: 0.165, abilityEfficiency: -0.09 }, 'Stronger abilities, terrible portion control.'),
  m('suit', 'overstretched_dough', 'Overstretched Dough', '🫓', 'cr', 8, 5, { abilityRange: 0.15, abilityStrength: -0.08 }, 'Reaches the whole table. Thin in the middle.'),
  m('suit', 'fleeting_crumb', 'Fleeting Crumb', '🍪', 'cr', 8, 5, { abilityEfficiency: 0.1, abilityDuration: -0.08 }, 'Cheap, quick, gone.'),
  m('suit', 'narrow_trough', 'Narrow-Minded Trough', '🪣', 'cr', 8, 5, { abilityDuration: 0.165, abilityRange: -0.1 }, 'One pig, one trough, one thought.'),
  m('suit', 'prime_vigor', 'Prime Vigour', '💗', 'rr', 7, 5, { health: 0.09, shield: 0.09 }, 'A balanced breakfast, worn as armour.'),
  m('suit', 'blubber_plating', 'Blubber Plating', '🐷', 'rr', 8, 5, { health: 0.1, armor: 0.14, speed: -0.01 }, 'Structural. Load-bearing. Proud.'),
  m('suit', 'rolling_pork', 'Rolling Pork', '🌀', 'su', 5, 4, { dodge: 0.1, stamina: 0.05 }, 'Longer dodge windows. It is all in the shoulders.'),
  m('suit', 'truffle_sense', 'Truffle Sense', '👃', 'su', 4, 5, { lootLuck: 0.08 }, 'Herb teaches a class. The class is just sniffing.'),
  m('suit', 'note_taker', 'Note Taker', '📒', 'su', 4, 5, { xpGain: 0.04 }, 'Write down what hit you. Learn. Get hit by something new.'),
  m('suit', 'last_bacon', 'Saved My Bacon', '🥓', 'rl', 10, 3, { health: 0.04 }, 'A hit that would knock you out leaves you on 25% health and untouchable for a moment. Recharges in 120s, faster per rank.', { special: 'lastBacon' }),
  m('suit', 'launch_pad', 'Trampoline Trotters', '🚀', 'sr', 7, 3, { speed: 0.01 }, 'Bullet jumps blast everything under you, and your next 5 seconds of attacks hit 10% harder per rank.', { special: 'launchPad' }),
  m('suit', 'gravy_slide', 'Gravy Slide', '🛝', 'su', 6, 3, { stamina: 0.05 }, 'Sliding leaves a trail of gravy that chills and slows whoever steps in it.', { special: 'gravySlide' }),
  m('suit', 'perfect_roast', 'Perfect Roast', '🍖', 'cr', 7, 3, { dodge: 0.04 }, 'After a perfect dodge or parry: attack speed, fire rate and movement up 10% per rank for 6 seconds.', { special: 'perfectRoast' }),
  m('suit', 'energy_pork', 'Energy Rind', '🔌', 'cr', 7, 3, {}, 'Critical hits have a chance to give back 2 energy per rank.', { special: 'energyPork' }),
  m('suit', 'butcher_apron', "Butcher's Apron", '🥩', 'tr', 6, 3, { armor: 0.1, damage: 0.03 }, 'It says KISS THE COOK. The word KISS has been crossed out.', { set: 'butcher' }),
  m('suit', 'harvest_basket', 'Harvest Basket', '🧺', 'ru', 5, 3, { health: 0.06, lootLuck: 0.05 }, 'Rickley wove it. It holds exactly one Kenji.', { set: 'harvest' }),
  m('suit', 'storm_wool', 'Storm Wool', '🧶', 'su', 5, 3, { shield: 0.08, shock: 0.03 }, 'Rub it on a balloon. Rub the balloon on Allen.', { set: 'storm' }),
  m('suit', 'royal_mantle', 'Royal Mantle', '🧣', 'cr', 7, 3, { abilityStrength: 0.05, shield: 0.06 }, 'Was a curtain in the palace. Arguably still is.', { set: 'royal' }),
  /* ── auras (suit slot 9) ── */
  m('suit', 'aura_tenderize', 'Aura: Tenderise', '🔨', 'tu', -3, 5, { blunt: 0.03, slash: 0.03, pierce: 0.03 }, 'You radiate the idea of a mallet.'),
  m('suit', 'aura_steel_snout', 'Aura: Steel Snout', '🐽', 'rc', -4, 5, { armor: 0.07 }, 'Stand near it. Feel safer. Feel judged.'),
  m('suit', 'aura_siphon', 'Aura: Energy Siphon', '🌊', 'su', -3, 5, {}, 'Energy trickles back: 0.15 a second per rank.', { special: 'auraSiphon' }),
  m('suit', 'aura_regen', 'Aura: Warm Milk', '🥛', 'sc', -3, 5, {}, 'Health trickles back: 0.15% a second per rank.', { special: 'auraRegen' }),
  m('suit', 'aura_scavenger', 'Aura: Bin Raider', '🗑️', 'cc', -3, 5, { magazine: 0.02 }, 'Kills have a much better chance of dropping ammo.', { special: 'auraScavenger' }),
  m('suit', 'aura_dread', 'Aura: Dinner Dread', '😱', 'tr', -2, 5, {}, 'Enemies lose 4% of their armour per rank while near you.', { special: 'auraDread' }),
  /* ── melee ── */
  m('melee', 'heavy_hoof', 'Heavy Hoof', '🐾', 'tc', 4, 5, { damage: 0.2 }, 'Put your back into it. And your front.'),
  m('melee', 'pointy_end', 'The Pointy End', '📌', 'tc', 3, 5, { pierce: 0.15 }, "Kingger labelled it. There's an arrow."),
  m('melee', 'tenderising', 'Tenderising Edge', '🔨', 'tc', 3, 5, { blunt: 0.15 }, 'Recommended by four out of five butchers.'),
  m('melee', 'carving_lesson', 'Carving Lesson', '🔪', 'tc', 3, 5, { slash: 0.15 }, 'Against the grain. Always against the grain.'),
  m('melee', 'chili_rub', 'Chili Rub', '🌶️', 'cc', 5, 5, { heat: 0.15 }, 'Wash your trotters afterwards. Please.'),
  m('melee', 'freezer_burn', 'Freezer Burn', '🧊', 'cc', 5, 5, { cold: 0.15 }, 'From the back of the freezer, behind the peas.'),
  m('melee', 'static_bristles', 'Static Bristles', '⚡', 'cc', 5, 5, { shock: 0.15 }, 'Shuffle on a carpet for eleven minutes.'),
  m('melee', 'dodgy_prawn', 'Dodgy Prawn', '🦐', 'cc', 5, 5, { toxin: 0.15 }, 'It smelled fine on Tuesday.'),
  m('melee', 'sizzling_plate', 'Sizzling Plate', '🍳', 'cr', 7, 3, { heat: 0.15, statusChance: 0.15 }, 'Caution: the plate is hot. That is the point of the plate.'),
  m('melee', 'brain_freeze', 'Brain Freeze', '🍧', 'cr', 7, 3, { cold: 0.15, statusChance: 0.15 }, 'Too much, too fast, straight to the forehead.'),
  m('melee', 'fork_in_socket', 'Fork in the Socket', '🔌', 'cr', 7, 3, { shock: 0.15, statusChance: 0.15 }, 'Kingger says never. Kingger has done it nine times.'),
  m('melee', 'unrefrigerated', 'Left Out Overnight', '🤢', 'cr', 7, 3, { toxin: 0.15, statusChance: 0.15 }, 'The mayonnaise remembers.'),
  m('melee', 'sharp_tusks', 'Sharp Tusks', '🎯', 'tc', 4, 5, { critChance: 0.18 }, 'Filed nightly, by lantern, humming.'),
  m('melee', 'prime_cut', 'Prime Cut', '🥩', 'tu', 5, 5, { critMult: 0.12 }, 'Aged thirty-one days, applied in one second.'),
  m('melee', 'seasoned_pro', 'Seasoned Pro', '🧂', 'cu', 4, 5, { statusChance: 0.13 }, 'Salt from a great height.'),
  m('melee', 'lingering_taste', 'Lingering Aftertaste', '👅', 'cu', 4, 5, { statusDuration: 0.12 }, 'Statuses last longer. So do regrets.'),
  m('melee', 'quick_whisk', 'Quick Whisk', '🥢', 'sc', 4, 5, { attackSpeed: 0.06 }, 'Stiff peaks in under ten seconds.'),
  m('melee', 'long_reach', 'Boarding-House Reach', '📏', 'su', 4, 3, { reach: 0.14 }, "Across the table, past the salad, into somebody else's problem."),
  m('melee', 'keep_it_simmering', 'Keep It Simmering', '🔥', 'su', 4, 4, { comboDuration: 0.25 }, 'The combo counter holds longer before it goes off the boil.'),
  m('melee', 'big_swing', 'Big Swing', '🏏', 'tu', 5, 4, { heavyDamage: 0.16 }, 'Wind up. Wind up more. There.'),
  m('melee', 'slip_n_slice', 'Slip and Slice', '🛷', 'su', 4, 4, { slideCrit: 0.18 }, 'Slide attacks have a big extra chance to crit.'),
  m('melee', 'second_helping', 'Second Helping', '🍽️', 'rr', 6, 4, { lifesteal: 0.006 }, 'Heal for a sliver of the melee damage you deal.'),
  m('melee', 'hog_wild', 'Hog Wild', '🐗', 'tr', 8, 5, {}, 'Combo multiplier adds 7% crit chance per rank for each step.', { special: 'hogWild' }),
  m('melee', 'weeping_onions', 'Weeping Onions', '🧅', 'cr', 8, 5, {}, 'Combo multiplier adds 6% status chance per rank for each step.', { special: 'weepingOnions' }),
  m('melee', 'charcuterie_board', 'Charcuterie Board', '🧀', 'tl', 10, 4, {}, 'Melee damage +16% per rank for every different status on the target.', { special: 'charcuterie' }),
  m('melee', 'gravy_wave', 'Gravy Wave', '🌊', 'tr', 9, 3, {}, 'Heavy attacks throw a wave forwards for 30% of their damage per rank.', { special: 'gravyWave' }),
  m('melee', 'aftershock', 'Belly Aftershock', '🫨', 'tu', 6, 3, { blunt: 0.05 }, 'Ground slams hit again a moment later, wider, for 25% per rank.', { special: 'aftershock' }),
  m('melee', 'marinade_thief', 'Marinade Thief', '🫙', 'ru', 6, 3, {}, 'Melee hits restore 0.6% of your marinade per rank.', { special: 'marinadeThief' }),
  m('melee', 'butcher_block', "Butcher's Block", '🪵', 'tr', 6, 3, { damage: 0.12, critChance: 0.08 }, 'Deep knife marks. None of them are ours.', { set: 'butcher' }),
  m('melee', 'harvest_sickle', 'Harvest Home', '🌾', 'ru', 5, 3, { slash: 0.1, comboDuration: 0.15 }, 'Bring it all in before the rain. Or the Hwang fella.', { set: 'harvest' }),
  m('melee', 'storm_rod', 'Lightning Rod', '🌩️', 'cu', 6, 3, { shock: 0.14, attackSpeed: 0.03 }, 'Held up high, by someone else, ideally.', { set: 'storm' }),
  m('melee', 'royal_seal', 'Royal Seal', '⚜️', 'tr', 7, 3, { damage: 0.1, heat: 0.1 }, 'Stamped in hot fat. Legally binding.', { set: 'royal' }),
  /* ── stances ── */
  m('melee', 'stance_windmill', 'Stance: Windmill', '🌪️', 'tr', -4, 3, { attackSpeed: 0.02 }, "Every second swing is a full spin. Dizzy is a state of mind, and you're in it.", { special: 'stance:windmill' }),
  m('melee', 'stance_upstream', 'Stance: Upstream Kata', '🐟', 'sr', -4, 3, { critChance: 0.04 }, "Trout's own form. Thrusts that carry you forward and finish with a wave.", { special: 'stance:upstream' }),
  m('melee', 'stance_butcher', "Stance: Butcher's Rhythm", '🥁', 'tr', -4, 3, { heavyDamage: 0.03 }, 'Slow, slow, slower, and then the whole table jumps.', { special: 'stance:butcher' }),
  m('melee', 'stance_shuffle', 'Stance: Truffle Shuffle', '🕺', 'su', -4, 3, { dodge: 0.02 }, 'Jab, jab, hop back, belly. Small and mean and hard to hit.', { special: 'stance:shuffle' }),
  /* ── ranged ── */
  m('ranged', 'overloaded', 'Overloaded', '💪', 'tc', 4, 5, { damage: 0.2 }, 'If it fits, it ships. At great speed.'),
  m('ranged', 'split_kernel', 'Split Kernel', '🌽', 'tr', 7, 5, { multishot: 0.15 }, 'One in the chamber. Also, somehow, another one.'),
  m('ranged', 'fast_hands', 'Fast Trotters', '⏱️', 'sc', 4, 5, { fireRate: 0.08 }, 'You would be surprised what you can do without fingers.'),
  m('ranged', 'deep_pockets', 'Deep Pockets', '👖', 'sc', 3, 5, { magazine: 0.1 }, 'The onesie has one pocket. It is very deep.'),
  m('ranged', 'practised_reload', 'Practised Reload', '🔄', 'sc', 3, 5, { reload: 0.09 }, 'Shake, pour, slam. Never in that order.'),
  m('ranged', 'eagle_snout', 'Eagle Snout', '🎯', 'tu', 5, 5, { critChance: 0.2 }, 'Smell the weak spot.'),
  m('ranged', 'golden_ratio', 'Golden Brown Ratio', '📐', 'tu', 5, 5, { critMult: 0.15 }, 'Kingger has a formula. Kingger always has a formula.'),
  m('ranged', 'salt_shot', 'Salt Shot', '🧂', 'cu', 4, 5, { statusChance: 0.14 }, 'A pinch in every shot. A fistful in yours.'),
  m('ranged', 'skewer_through', 'Straight Through', '🍢', 'tu', 6, 3, { punch: 0.5 }, 'Shots pass through more bodies. Flat bonus.'),
  m('ranged', 'hot_sauce', 'Hot Sauce', '🌶️', 'cc', 5, 5, { heat: 0.15 }, 'The label is just a picture of a man crying.'),
  m('ranged', 'ice_pops', 'Ice Pops', '🧊', 'cc', 5, 5, { cold: 0.15 }, "Blue. Nobody knows what flavour blue is."),
  m('ranged', 'bad_wiring', 'Bad Wiring', '⚡', 'cc', 5, 5, { shock: 0.15 }, 'Installed by a professional. A professional inventor.'),
  m('ranged', 'mystery_sauce', 'Mystery Sauce', '🧪', 'cc', 5, 5, { toxin: 0.15 }, 'Best before: a smudge.'),
  m('ranged', 'flash_fry', 'Flash Fry', '🍟', 'cr', 7, 3, { heat: 0.15, statusChance: 0.15 }, 'In and out in nine seconds.'),
  m('ranged', 'snow_cone', 'Snow Cone', '🍧', 'cr', 7, 3, { cold: 0.15, statusChance: 0.15 }, 'For here or to go? To go. Very fast.'),
  m('ranged', 'overclocked_toaster', 'Overclocked Toaster', '🍞', 'cr', 7, 3, { shock: 0.15, statusChance: 0.15 }, 'Setting eleven.'),
  m('ranged', 'expired_milk', 'Expired Milk', '🥛', 'cr', 7, 3, { toxin: 0.15, statusChance: 0.15 }, 'Earwhen wept.'),
  m('ranged', 'popcorn', 'Popcorn Effect', '🍿', 'tl', 9, 3, {}, 'Headshot kills make the target burst, hitting everyone near for 20% of its health per rank.', { special: 'popcorn' }),
  m('ranged', 'ricochet', 'Trick Shot', '🎱', 'cr', 8, 3, {}, 'Hits skip on to another enemy within 9 m for 22% of the damage per rank.', { special: 'ricochet' }),
  m('ranged', 'first_bite', 'First Bite', '🦷', 'tu', 6, 3, {}, 'The first shot of a full magazine deals +40% damage per rank.', { special: 'firstBite' }),
  m('ranged', 'hot_potato', 'Hot Potato Reload', '🥔', 'cu', 6, 3, {}, 'Reloading an empty weapon lobs the old magazine, which explodes.', { special: 'hotPotato' }),
  m('ranged', 'hang_time', 'Hang Time', '🪂', 'su', 5, 3, {}, 'While gliding or airborne: ranged damage +15% per rank and no spread.', { special: 'hangTime' }),
  m('ranged', 'butcher_twine', "Butcher's Twine", '🧵', 'tr', 6, 3, { damage: 0.12, critMult: 0.08 }, 'Ties it all together. Mostly ties it up.', { set: 'butcher' }),
  m('ranged', 'harvest_seed', 'Seed Drill', '🌱', 'ru', 5, 3, { multishot: 0.08, reload: 0.06 }, 'Plant a few. In people.', { set: 'harvest' }),
  m('ranged', 'storm_cell', 'Storm Cell', '⛈️', 'cu', 6, 3, { shock: 0.14, fireRate: 0.04 }, 'A very small cloud, very angry about the size thing.', { set: 'storm' }),
  m('ranged', 'royal_decree', 'Royal Decree', '📜', 'tr', 7, 3, { damage: 0.1, statusDuration: 0.1 }, "'Everybody duck.' Signed, the King.", { set: 'royal' }),
  /* ── any weapon ── */
  m('any', 'whetstone', 'Whetstone', '🪨', 'tc', 3, 3, { damage: 0.1 }, 'Fits anything. Sharpens anything. Even the slingshot. Somehow.'),
  m('any', 'lucky_wishbone', 'Lucky Wishbone', '🦴', 'su', 4, 3, { critChance: 0.1, lootLuck: 0.04 }, 'You got the long end.'),
  m('any', 'secret_ingredient', 'Secret Ingredient', '🤫', 'cl', 10, 5, { damage: 0.1, critChance: 0.08, statusChance: 0.08 }, 'It is love. It is always love. And a lot of butter.'),
];

export const MODS: Record<string, ModDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));
export const isAura = (d: ModDef) => d.slot === 'suit' && d.drain < 0;
export const stanceOf = (d: ModDef) => (d.special?.startsWith('stance:') ? d.special.slice(7) : null);

export interface SetBonus { need: number; text: string; stats?: S; special?: string }
export const SETS: Record<string, { name: string; bonuses: SetBonus[] }> = {
  butcher: { name: "The Butcher's Order", bonuses: [
    { need: 2, text: '+20% critical damage', stats: { critMult: 0.2 } },
    { need: 3, text: 'Critical hits always leave Juice; +25% damage', stats: { damage: 0.25 }, special: 'setButcher' }] },
  harvest: { name: 'Harvest Festival', bonuses: [
    { need: 2, text: '+25% loot luck', stats: { lootLuck: 0.25 } },
    { need: 3, text: 'Kills heal 6% of your health over 3 seconds', special: 'setHarvest' }] },
  storm: { name: 'Storm in a Teacup', bonuses: [
    { need: 2, text: '+20% shock damage', stats: { shock: 0.2 } },
    { need: 3, text: 'Every 12th hit calls a lightning bolt', special: 'setStorm' }] },
  royal: { name: 'Crown Jewels', bonuses: [
    { need: 2, text: '+20% ability strength', stats: { abilityStrength: 0.2 } },
    { need: 3, text: 'Casting an ability fires three royal skewers', special: 'setRoyal' }] },
};

/** Stats that belong to the body; everything else belongs to weapons. */
export const SUIT_STATS = new Set<StatId>(['health', 'shield', 'armor', 'energy', 'stamina', 'speed', 'abilityStrength', 'abilityDuration', 'abilityRange', 'abilityEfficiency', 'lootLuck', 'xpGain', 'dodge']);
export const STAT_LABEL: Record<StatId, string> = {
  health: 'Health', shield: 'Marinade', armor: 'Armour', energy: 'Energy', stamina: 'Stamina', speed: 'Speed', abilityStrength: 'Ability Strength', abilityDuration: 'Ability Duration', abilityRange: 'Ability Range', abilityEfficiency: 'Ability Efficiency',
  damage: 'Damage', blunt: 'Blunt', pierce: 'Pierce', slash: 'Slash', heat: 'Heat', cold: 'Cold', shock: 'Shock', toxin: 'Toxin', critChance: 'Crit Chance', critMult: 'Crit Damage', statusChance: 'Status Chance', statusDuration: 'Status Duration',
  attackSpeed: 'Attack Speed', reach: 'Reach', comboDuration: 'Combo Duration', heavyDamage: 'Heavy Damage', slideCrit: 'Slide Crit Chance', fireRate: 'Fire Rate', magazine: 'Magazine', reload: 'Reload Speed', multishot: 'Multishot', punch: 'Punch-Through', lifesteal: 'Lifesteal', lootLuck: 'Loot Luck', xpGain: 'XP Gain', dodge: 'Dodge Window',
};
/** Lines such as "+45% Damage" for a mod at a rank. */
export function modText(d: ModDef, rank: number): string[] {
  const out: string[] = [];
  for (const k in d.stats) {
    const v = d.stats[k as StatId]! * (rank + 1);
    const s = v >= 0 ? '+' : '';
    out.push(k === 'punch' ? `${s}${+v.toFixed(1)} ${STAT_LABEL.punch}` : `${s}${+(v * 100).toFixed(1)}% ${STAT_LABEL[k as StatId]}`);
  }
  return out;
}
export const MOD_COUNT = LIST.length;
