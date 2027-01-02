/** Plain-words explanations of every attack string and ability, for the handbook. Strings are read from the real move sets. */
import type { AnimName } from '../core/types';
import type { Action } from '../core/input';
import { TROUT_FU } from './troutfu';
import { COMBO_STEPS, MOVES, STANCES, type Swing } from './stances';

const NAME: Partial<Record<AnimName, string>> = {
  punch: 'Punch', kick: 'Kick', headbutt: 'Headbutt', atkDual_slice: 'Double slice', atkDual_chop: 'Double chop', atkDual_stab: 'Double stab',
  atk1H_sliceD: 'Slice', atk1H_sliceH: 'Wide slice', atk1H_chop: 'Chop', atk1H_stab: 'Stab', atk1H_jumpChop: 'Leaping chop',
  atk2H_stab: 'Thrust', atk2H_slice: 'Sweep', atk2H_chop: 'Overhead', atk2H_spin: 'Spin',
};
const PROC = { slash: 'bleeds', blunt: 'wobbles them', pierce: 'weakens them', cold: 'chills', heat: 'burns' } as const;
export interface Hit { key: Action; name: string; dmg: string; notes: string[] }
export interface Line { id: string; name: string; how: string; /** pressed or held before the hits */ lead: Action[]; hits: Hit[] }

const hit = (key: Action, s: Swing): Hit => {
  const notes: string[] = [];
  if (s.arc >= 360) notes.push('all round you');
  if (s.quake) notes.push('shakes the ground');
  if (s.wave) notes.push('sends out a wave');
  if (s.proc) notes.push(PROC[s.proc]);
  if ((s.k ?? 0) >= 6) notes.push('knocks back');
  if ((s.s ?? 1) >= 2.5) notes.push('staggers');
  if (s.hop) notes.push('hops back');
  return { key, name: NAME[s.a] ?? 'Hit', dmg: `${s.hits ? s.hits + '×' : ''}${Math.round(s.m * 100)}%`, notes };
};
export function combosOf(weapon: string, stance: string | null): Line[] {
  const m = MOVES[weapon] ?? MOVES.tusks, st = (stance && STANCES[stance]?.(m.twoHand)) || m;
  const all = (l: Swing[]) => l.map((s) => hit('light', s));
  return [
    { id: 'neutral', name: 'Standing string', how: 'Keep clicking without walking forwards. The last hit is the big one.', lead: [], hits: all(st.neutral) },
    { id: 'forward', name: 'Chasing string', how: 'Hold forwards while you click. Each hit carries you further in.', lead: ['forward'], hits: all(st.forward) },
    { id: 'heavy', name: 'Heavy', how: 'Slow, staggers, and cashes in the combo counter.', lead: [], hits: [hit('heavy', m.heavy)] },
    { id: 'heavyF', name: 'Charging heavy', how: 'Hold forwards first. Covers a lot of ground.', lead: ['forward'], hits: [hit('heavy', m.heavyForward)] },
    { id: 'dodge', name: 'Dodge strike', how: 'Click straight after a dodge, within half a second.', lead: ['dodge'], hits: [hit('light', m.dodge)] },
    { id: 'slide', name: 'Slide attack', how: 'Click while sliding. Extra chance to crit.', lead: ['slide'], hits: [hit('light', m.slide)] },
    { id: 'air', name: 'Air attack', how: 'Click in the air. The first two swings hold you up a little, then you come down. Once Trout teaches you the Belly Flop, that replaces this.', lead: ['jump'], hits: [hit('light', m.air)] },
    { id: 'slam', name: 'Ground slam', how: 'Heavy in the air, from a full jump up. The higher you start, the harder it lands.', lead: ['jump'], hits: [{ key: 'heavy', name: 'Slam', dmg: '', notes: ['all round you', 'shakes the ground'] }] },
  ];
}
/** The five Trout-Fu moves as lines for the handbook. */
export const fuLines = (known: Partial<Record<string, number>>): (Line & { level: number })[] => TROUT_FU.map((f) => {
  const level = known[f.id] ?? 0;
  return { id: f.id, name: level > 1 ? f.master : f.name, how: `${f.how} ${f.does}${level > 1 ? ' ' + f.level2 : ''}`, lead: f.keys.slice(0, -1), hits: [{ key: f.keys[f.keys.length - 1], name: f.name, dmg: '', notes: [] }], level };
});
/** What a heavy attack is worth at each counter step. */
export const comboTable = () => COMBO_STEPS.map((n, i) => ({ hits: n, step: i + 2, heavy: 1 + (i + 1) * 0.55 }));

/** What each ability really does. Figures are for an unmodded suit: strength, range and duration mods change them. */
export const ABILITY_GUIDE: Record<string, { does: string; use: string }> = {
  tusk_charge: { does: 'You dash 12 metres head first. Everyone you run through takes solid damage, is staggered and thrown aside. Each one adds 2 to your combo.', use: 'Getting into a fight, or out of a circle of enemies.' },
  war_squeal: { does: 'A scream that reaches 9 metres all round. It stuns for 2.2 seconds and leaves enemies deflated: they deal 30% less damage and are easier to crit.', use: 'When you are surrounded. Hit them while they are stunned.' },
  mud_bath: { does: 'For 14 seconds you have more than double the armour, take 25% less damage and heal 1.5% of your health every second.', use: 'Just before something big hits you, or to heal in a long fight.' },
  belly_meteor: { does: 'You leap up to 14 metres to where you are looking and land on it. Huge damage and fire in a 7 metre circle. Nothing can hurt you in the air.', use: 'Look at the middle of a crowd, or at a stunned boss. Adds 6 to your combo.' },
  arc_bolt: { does: 'Lightning strikes the enemy you are looking at, then jumps on to up to five more nearby.', use: 'Loose groups, and robots, which hate shock. Needs somebody to aim at.' },
  coil_turret: { does: 'Plants a coil that zaps the two nearest enemies within 11 metres, about twice a second, for 14 seconds. You can have two standing.', use: 'Put it down first, then fight next to it.' },
  static_shell: { does: 'Fills your shield to 160% and shocks anyone within 4 metres for 14 seconds. Your own hits gain shock damage too.', use: 'Before wading in with a melee weapon.' },
  thunderdome: { does: 'A storm 13 metres wide each way, where you stood when you cast it. Lightning hits somebody inside about three times a second for 4 seconds.', use: 'Big waves. The storm stays put, so keep them in it.' },
  water_palm: { does: 'A blast of river in front of you, 10 metres long. It throws enemies back and chills them, which slows them down.', use: 'Making room, or pushing people off ledges.' },
  still_water: { does: 'For 5 seconds every attack that can be parried is parried for you, which leaves the attacker open. Energy comes back faster too.', use: 'Cast it as they swing, then click on whoever is left open for a finisher.' },
  koi_step: { does: 'You appear next to your target, up to 18 metres away, and cut everyone within 3 metres twice. Nothing can hurt you for half a second.', use: 'Reaching archers and turrets. With no target it is a 9 metre blink.' },
  upstream_torrent: { does: 'A whirlpool where you are looking drags everyone within 8 metres into the middle for 3 seconds, then bursts for heavy cold damage.', use: 'Gather a crowd, then slam it. Bosses take the damage but are not dragged.' },
  skip: { does: 'A 10 metre blink the way you are moving. It cuts whatever you pass through. Nothing can hurt you for a third of a second.', use: 'Cheap and quick. Use it like a second dodge.' },
  frame_perfect: { does: 'For 10 seconds you move 30% faster, swing and shoot 35% faster, and have 10% more crit chance.', use: 'Start of a boss fight, or to push the combo counter up quickly.' },
  lag_spike: { does: 'Freezes every enemy within 11 metres for 4 seconds. Bosses shake it off much sooner.', use: 'Emergencies. Also free hits.' },
  any_percent: { does: 'You flash between enemies within 16 metres and land ten cuts in just over a second. Nothing can hurt you while it runs.', use: 'Either ten targets once or one target five times: five cuts is the most anyone takes.' },
  polygon_spikes: { does: 'A 16 metre line of spikes bursts out of the ground in front of you, staggering enemies and throwing them in the air.', use: 'Corridors and queues.' },
  cloak: { does: 'You are invisible for up to 10 seconds and enemies lose track of you. Your first hit does about two and a half times the melee damage, then the cloak drops.', use: 'Cast it, walk behind something important, use a heavy attack. Press again to drop it early.' },
  corrupt_mesh: { does: 'Enemies within 10 metres start hitting each other and their shields take far more damage.', use: 'Mixed crowds. Let them do the work.' },
  delete_key: { does: 'Marks and freezes everyone within 11 metres. A second later each loses 22% of their full health, 5% for bosses, whatever their armour.', use: 'The tougher the enemy, the more it takes off.' },
  skewer_volley: { does: 'Throws seven burning skewers in a fan. Each goes through two enemies and keeps going.', use: 'Close up, several skewers hit the same target.' },
  royal_decree: { does: 'Everyone within 11 metres is stunned for 3 seconds and their armour starts to dissolve.', use: 'Armoured guards. Follow it with your hardest hit.' },
  royal_feast: { does: 'Heals 30% of your health, fills your shield, and you do 30% more damage for 14 seconds.', use: 'Half way through a fight, when you need the health and the damage.' },
  spit_roast: { does: 'A ring of fire follows you for 7 seconds, burning everyone within 8 metres twice a second. Your hits gain fire damage and you take 15% less.', use: 'Stay close to people.' },
  silicone_glob: { does: 'A glob lands up to 24 metres away and spreads 3 metres. Everyone in it is stuck to the floor for 5 seconds: they can still swing, but not walk, jump or fly. Bosses pull free in under 2.', use: 'Stick them, step back out of reach, and do what you like. Flying things come down and stay down.' },
  remold: { does: 'Your melee weapon becomes the next of the seven, whether you own it or not, with its own moves and combos. It keeps your mods and rank. Your combo carries on, and the next hit is a critical.', use: 'In the middle of a string: quick blades to build the combo, then the Tenderizer to cash it in.' },
  long_mitt: { does: 'Grabs the enemy you are looking at, up to 20 metres off, hurts it, stuns it for 1.4 seconds and drags it to you. Bosses are too heavy, so you go to them.', use: 'Archers, turrets, anything hiding at the back.' },
  full_pour: { does: 'Floods 10 metres all round. Everyone in it is stuck for 5 seconds, and two and a half seconds later the mold cracks for heavy damage.', use: 'When they are all round you. Hit the stuck ones while it sets: you do 20% more to them.' },
};
