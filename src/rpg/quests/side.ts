/** Thirty side quests, region by region. */
import type { RegionId } from '../core/types';
import { G, setFlag, xpFor, type Say, type Script, type Who } from './core';
import type { Obj, QuestDef, Reward, Stage } from './defs';
import { timing } from './minigames';

interface Side {
  id: string; title: string; giver: Who; region: RegionId; level: number; after: string; desc: string;
  offer: string[]; yes?: string; steps: (Obj | Obj[] | Stage)[]; ready: string[]; reward?: Reward; flags?: string[]; hint?: string; turnIn?: string;
}
const side = (d: Side): QuestDef => {
  const say = (l: string[]): Script => l.map((t): Say => (t.startsWith('*K ') ? ['kenji', t.slice(3)] : t.startsWith('*He holds') ? ['sign', t.slice(1, -1)] : [d.giver, t]));
  return {
    id: d.id, title: d.title, giver: d.giver, region: d.region, kind: 'side', level: d.level, desc: d.desc, req: d.after ? { done: [d.after] } : undefined,
    offer: say(d.offer), yes: d.yes, hint: d.hint, turnIn: d.turnIn,
    stages: d.steps.map((s): Stage => (Array.isArray(s) ? { o: s } : 'o' in s ? s : { o: [s] })),
    ready: say(d.ready),
    reward: { xp: xpFor(d.level, 1), truffles: 80 + d.level * 18, ...d.reward, flags: d.flags },
  };
};
const talk = (npc: string, text: string, lines: [Who, string][], take?: Record<string, number>): Obj => ({ t: 'talk', npc, text, s: lines, take });

export const SIDE: QuestDef[] = [
  /* ─────────── farm ─────────── */
  side({ id: 's_scarecrows', title: 'Straw Union', giver: 'rickley', region: 'farm', level: 3, after: 'q1_bacon', desc: 'Grillbots keep picking on the scarecrows. The scarecrows have no legal recourse.',
    offer: ["Them robots keep interrogatin' my scarecrows.", "Thing is, the scarecrows ain't talkin'. So they keep at it. Go rough 'em up."],
    steps: [{ t: 'kill', text: 'Chase the grillbots off the south fields', camps: [{ at: [50, 130], g: [['grillbot', 4]], r: 10, say: ['grillbot', 'TELL US WHERE THE PIG IS, STRAW MAN.'] }] },
      { t: 'use', text: 'Put the scarecrows back up', verb: 'Stand him up', hold: 1.2, prop: 'stump', spots: [[38, 118], [62, 138], [46, 146]], say: [['kenji', 'There you go, Gary.'], ['kenji', 'Chin up, Susan.']] }],
    ready: ["Gary's upright. That's more than I can say for Sunday.", 'Here. From the pin money.'], reward: { items: { slop: 30, potion: 2 } } }),
  side({ id: 's_goose', title: 'The Goose Sensor', giver: 'kingger', region: 'farm', level: 4, after: 'q2_tusks', desc: "Kingger's early-warning system has wandered off. It honks.",
    offer: ['My most reliable sensor has gone missing.', '*K The goose?', 'Sensor Unit G. Find three of its feathers, then the unit. It likes high grass and bad decisions.'],
    steps: [{ t: 'use', text: 'Follow the feathers', verb: 'Pick up the feather', prop: 'flower', search: true, spots: [['farmGateW', 14, 12], [-70, 30], [-96, -4]], say: [['kenji', 'Feather.'], ['kenji', 'Also a feather.'], ['kenji', 'This one is still warm. And angry.']] },
      { t: 'kill', text: 'Rescue Sensor Unit G from the mushlings', camps: [{ at: [-135, 30], g: [['mushling', 4], ['grillbot', 2]], r: 8, say: ['sign', 'Somewhere in there: a furious HONK.'] }] }],
    ready: ['He is back. He bit me. Calibration confirmed.'], reward: { items: { circuit: 3, energydrink: 2 } } }),
  side({ id: 's_corn', title: 'Maximum Pop', giver: 'kingger', region: 'farm', level: 6, after: 'q2_tusks', desc: 'Science requires a large amount of scrap and a short fuse.',
    offer: ['I am building a better corn cannon.', '*K What was wrong with the last one?', 'Insufficient corn velocity. Bring me scrap, then calibrate. Calibrating involves precise timing and standing well back.'],
    steps: [{ t: 'have', item: 'scrap', n: 10, text: 'Collect scrap from kitchen robots' }, talk('kingger', 'Hand the scrap to Kingger', [['kingger', 'Lovely. Scrap with provenance. Now the bench.']], { scrap: 10 }),
      { t: 'custom', n: 3, text: 'Calibrate the cannon on the bench', at: ['kingger', -4, 5], make: timing({ at: ['kingger', -4, 5], verb: 'Calibrate', steps: ['Charge', 'Aim', 'FIRE'], onHit: (i) => { if (i === 2) G.ctx.vfx.explosion(G.ctx.player.pos.clone().setY(G.ctx.player.pos.y + 4), 2, 0xffd84a); } }) }],
    ready: ['The west wall is intact. Disappointing. But instructive.'], reward: { mods: ['split_kernel'], items: { supercharger: 1 } } }),

  /* ─────────── Folk Valley ─────────── */
  side({ id: 's_bins', title: 'Revolutionary Bins', giver: 'eric', region: 'folkvalley', level: 6, after: 'q3_path', desc: 'The rebellion is ninety percent bins. Someone has been going through them.',
    offer: ["Somethin's been in the bins.", "Boars, I reckon. Big ones. If they get the good peelings, morale goes."],
    steps: [{ t: 'kill', text: 'See off the bin raiders', camps: [{ at: [-400, 30], g: [['boar', 3]], r: 10 }] }, { t: 'use', text: 'Stand the bins back up', verb: 'Right the bin', prop: 'barrel', spots: [['herb', -14, 12], ['herb', -17, 5], ['herb', -12, 15]] }],
    ready: ["Lovely bins. You've a gift.", "Don't tell Herb I cried."], reward: { items: { boarhide: 4, pie: 2 } } }),
  side({ id: 's_glasses', title: "Farsight's Other Eyes", giver: 'farsight', region: 'folkvalley', level: 7, after: 'q3_path', desc: 'The lookout has lost his spectacles and has not noticed which direction anything is.',
    offer: ['My seeing-glasses are gone.', '*K I thought you saw everything.', 'I see everything BLURRY. They are at the old camp, or the mushroom ring, or a third place which is a smudge.'],
    steps: [{ t: 'use', text: "Search for Farsight's glasses", verb: 'Check here', prop: 'glasses', n: 3, search: true, spots: [['oldCamp', -10, 8], ['deepwood', 10, 10], ['hollowStump', 10, -8]], say: [['kenji', 'Not these. These are a snail.'], ['kenji', 'One lens.'], ['kenji', 'Other lens. Lucky him.']] }],
    ready: ['*puts them on* …Kenji. There are TREES here.', 'Why did nobody say?'], reward: { mods: ['eagle_snout'] } }),
  side({ id: 's_coral', title: 'The Reef Restoration', giver: 'marin', region: 'folkvalley', level: 7, after: 'q3_path', desc: 'Marin needs his coral back. It is pinecones. It is still important.',
    offer: ['Poachers took me coral, lad.', '*K The pinecones.', 'The CORAL. Bring it back before the tide.'],
    steps: [{ t: 'use', text: 'Gather the coral', verb: 'Harvest the coral', prop: 'stump', spots: [['oldCamp', 20, -10], ['oldCamp', -18, -8], ['oldCamp', 6, 24], ['oldCamp', -14, 18]], guard: [['skewerhound', 2]] }],
    ready: ['Beautiful. Breathing again.', 'Here. Found it in a clam. Do not ask about the clam.'], reward: { items: { goldleaf: 1, guppyscale: 3 } } }),
  side({ id: 's_steve', title: 'Call Me Steve', giver: 'horse', region: 'folkvalley', level: 8, after: 'q3_path', desc: 'emulsifiedhorsemeat would like to change his name legally. This requires witnesses.',
    offer: ["I want it done proper. Witnesses. Three of 'em.", "Ask 'em nicely. I can't, I'll cry."],
    steps: [[talk('eric', 'Ask Eric to witness', [['eric', 'Steve? Yeah, go on. I can never spell the other one.']]), talk('herb', 'Ask Herb to witness', [['herb', "I've known him nine years. He's always been a Steve inside. *sniff*"]]), talk('witch', 'Ask the witch to witness', [['witch', 'I shall sign in blood. Beetroot blood. BAWK.']])],
      talk('horse', 'Tell him the good news', [['horse', 'All three? …Say it.'], ['kenji', 'Steve.'], ['horse', 'Give me a minute.']])],
    ready: ["It's official. Steve. Put it on a mug."], reward: { mods: ['prime_vigor'] } }),
  side({ id: 's_cluck', title: 'Soup of Ages', giver: 'witch', region: 'folkvalley', level: 8, after: 'q3_path', desc: 'A chicken requires ingredients for a soup. Nobody should ask what kind.',
    offer: ['My cauldron hungers. Caps of the red mushroom, and scale of guppy.', 'It is NOT chicken soup. I have standards.'],
    steps: [{ t: 'drop', kinds: ['mushling'], label: 'Wiggly cap', n: 5, chance: 0.6, text: 'Take caps from mushlings', at: 'deepwood' }, { t: 'drop', kinds: ['guppyling'], label: 'Fresh scale', n: 4, chance: 0.6, text: 'Take scales from guppylings', at: [-450, -150] },
      talk('witch', 'Bring them to the witch', [['witch', 'Into the pot! BAWK! ...Needs salt.']])],
    ready: ['A fine brew. Thou art my most trusted customer. Also my only.'], reward: { items: { chilioil: 3, potion: 4 }, mods: ['mystery_sauce'] } }),
  side({ id: 's_lantern', title: 'Oil for the Lantern', giver: 'herb', region: 'folkvalley', level: 9, after: 'q3_path', desc: "Herb's lantern is running low. The other hog, the one without a lantern, would love that.",
    offer: ["Lantern's sputterin'.", "Walk me to the hollow stump tonight. I keep oil there. And if you see me twice, pick the one holdin' somethin'."],
    steps: [{ t: 'escort', who: 'herb', text: 'Walk Herb to the hollow stump', path: ['herb', [-355, -20], [-372, 10], [-388, 38], ['hollowStump', 4, 3]], speed: 3.3, chat: [['herb', 'Do not look left.'], ['herb', 'I said do not.'], ['herb', "That's me. Not ME me."]], ambush: [{ i: 2, g: [['mushling', 3]] }] }],
    ready: ['Full to the brim. Light stays on. That is the whole of the law.'], reward: { items: { energydrink: 3, mushcap: 5 } } }),
  side({ id: 's_boo', title: 'Boo School', giver: 'guppy', region: 'folkvalley', level: 10, after: 'q4_upstream', desc: 'Path Guppy is retraining as a gentle scare. He needs a victim with good reflexes.',
    offer: ["I'm trying a new thing. Consensual jump-scares.", 'You dodge me. Then you tell me how it felt.'],
    steps: [{ t: 'do', ev: 'dodge', n: 6, text: 'Dodge near Path Guppy', at: 'guppyEnd', r: 24 }, { t: 'still', text: 'Stand still and be scared politely', at: ['guppyEnd', 6, 5], secs: 14, chat: [['guppy', 'I am behind you.'], ['guppy', '…still behind you.'], ['guppy', 'boo. Was that good? Be honest.']] }],
    ready: ['You screamed on the inside. I could tell. Thank you.'], reward: { mods: ['hang_time'] } }),

  /* ─────────── Trout Lake ─────────── */
  side({ id: 's_laps', title: 'Shore Patrol', giver: 'trout', region: 'troutlake', level: 10, after: 'q4_upstream', desc: 'Conditioning. The trout will not be doing any of it.',
    offer: ['You are soft, belt-wearer.', 'Run the shore. Beat my time. My time is imaginary and very good.'],
    steps: [{ t: 'race', text: 'Beat the shore run', verb: 'Start running', secs: 48, pts: [[-262, 352], [-258, 385], [-260, 412], [-278, 440], [-305, 458]], lose: ['trout', 'Slow! A barnacle passed you!'] }],
    ready: ['Acceptable. I will pretend I was not impressed.'], reward: { mods: ['quick_trotters'], items: { guppyscale: 4 } } }),
  side({ id: 's_lemon', title: 'Zest Threat', giver: 'trout', region: 'troutlake', level: 12, after: 'q4_upstream', desc: 'Somebody is leaving lemons around the dojo. This is a declaration of war.',
    offer: ['Lemons. Four of them. Placed with INTENT.', 'Remove them. Then remove whoever placed them.'],
    steps: [{ t: 'use', text: 'Confiscate the lemons', verb: 'Take the lemon, gently', prop: 'plate', spots: [['dojo', 16, -10], ['dojo', -16, -8], ['dojo', -6, 20], ['trout', 10, 14]] }, { t: 'kill', text: 'Confront the lemon squad', camps: [{ at: [-250, 450], g: [['spitter', 3], ['skewerhound', 3]], r: 10, say: ['sign', 'They are carrying butter.'] }] }],
    ready: ['The lake is safe. I will sleep with only one eye open. As usual. No eyelids.'], reward: { mods: ['stance_upstream'] } }),

  /* ─────────── Smash Battles Strip ─────────── */
  side({ id: 's_combo', title: 'Frame Data', giver: 'charig', region: 'arcade', level: 12, after: 'q5_lag', desc: 'Charig wants to see your combos. He brought a stopwatch.',
    offer: ["I've been studying your neutral game.", "Show me a fifteen hit string. Three times. I'll count. Loudly."],
    steps: [{ t: 'do', ev: 'combo', n: 3, text: 'Reach a 15-hit combo', at: 'arcadeArena', r: 80 }, { t: 'seq', text: 'Perform the tournament strings', at: 'arcadeArena', r: 30, seqs: ['LLLH', 'HDH', 'RRL'], names: ['Pork Chop Suey', 'The Rebound', 'Zone and Drop'] }],
    ready: ['Frame perfect! Mostly! I have notes! Seventeen pages!'], reward: { mods: ['stance_windmill'], items: { pixel: 8 } } }),
  side({ id: 's_noodles', title: 'Delivery for Player One', giver: 'charig', region: 'arcade', level: 13, after: 'q5_lag', desc: 'Noodles, hot, across the strip. The phone wants to know why you are not there yet.',
    offer: ["My order's at the noodle bar. I'd go, but, tongue.", "Don't get hit. It's in a thin bag."],
    steps: [{ t: 'race', text: 'Deliver the noodles unspilled', verb: 'Grab the noodles', secs: 48, hits: 1, pts: [['noodleBar', 0, 0], [110, 482], [122, 493], [126, 505], ['gameStore', -2, 0]], lose: ['charig', 'Soup everywhere! GG!'] }],
    ready: ['Still warm. You absolute speedrunner.'], reward: { mods: ['slip_n_slice'] } }),

  /* ─────────── Gen Ed ─────────── */
  side({ id: 's_slides', title: 'Group Project', giver: 'kioff', region: 'gened', level: 15, after: 'q6_office', desc: 'Kioff has one slide left and everybody else has vanished.',
    offer: ['Presentation is at nine.', '*K Which nine?', 'Yes. Find my slides. The meshes took them. They do not have a use for them. That is what hurts.'],
    steps: [{ t: 'drop', kinds: ['nullMesh', 'glitchTurret'], label: 'Slide', n: 5, chance: 0.55, text: 'Recover slides from campus glitches', at: 'campusQuad' }, { t: 'use', text: 'Present in the lecture hall', verb: 'Present your findings', hold: 4, prop: 'sign', spots: ['lectureHall'], guard: [['nullMesh', 2]], say: [['kenji', 'Slide one. Pigs. Any questions.']] }],
    ready: ['A. I got an A. You said one sentence. How.'], reward: { mods: ['note_taker'], items: { polygon: 10 } } }),
  side({ id: 's_vertex', title: 'The Dropped Vertex', giver: 'kioff', region: 'gened', level: 17, after: 'q6_office', desc: 'Somewhere on campus is a single point that holds up a building.',
    offer: ['Nobody move.', 'I dropped a vertex. If the library folds, that is on me.'],
    steps: [{ t: 'use', text: 'Find the vertex', verb: 'Is this it?', prop: 'truffle', search: true, n: 1, spots: [['campusQuad', -20, 24]], night: true, sfx: 'pickup' }, { t: 'kill', text: 'Defend the vertex', camps: [{ at: ['campusQuad', -20, 24], g: [['nullMesh', 3], ['glitchTurret', 2]], r: 7 }] }],
    ready: ['You held it in your trotters and it did not crash. Incredible.'], reward: { mods: ['wide_grill'], items: { supercharger: 1 } } }),

  /* ─────────── Kebab Kingdom ─────────── */
  side({ id: 's_posters', title: 'Art Criticism', giver: 'tzatziki', region: 'kebab', level: 19, after: 'q6_office', desc: 'Royal portraits everywhere. Tzatziki has a brush and an agent.',
    offer: ['His Majesty commissioned five portraits of himself.', 'Improve them, darling. Moustaches. Be generous. Do not be seen.'],
    steps: [{ t: 'use', text: 'Add moustaches to the royal portraits', verb: 'Draw a moustache', hold: 1.5, prop: 'poster', keep: true, quiet: true, spots: [['kebabPlaza', 14, 10], ['kebabPlaza', -16, -8], ['falafelphil', -8, -12], ['kebabPlaza', 6, -20], ['spiceQuarter', 10, 12]], say: [['kenji', 'Distinguished.'], ['kenji', 'Devastating.']] }],
    ready: ['The whole bazaar is weeping with laughter. Payment, and my silence. My silence costs extra; I waived it.'], reward: { mods: ['blind_hunger'], items: { spice: 5 } } }),
  side({ id: 's_chickpea', title: 'The Chickpea Run', giver: 'phil', region: 'kebab', level: 19, after: 'q6_office', desc: 'Falafel is illegal. Demand is tremendous.',
    offer: ['Three sacks of chickpeas, outside the walls, on a cart that did not make it.', 'Bring them in. If a guard asks, it is gravel.'],
    steps: [{ t: 'use', text: 'Recover the chickpea sacks', verb: 'Shoulder the sack', hold: 1.4, prop: 'sack', spots: [['kebabOutpost', -20, 8], ['kebabOutpost', 22, -6], ['shrine_kebab', 16, 14]], guard: [['skewerhound', 2]] }, talk('phil', 'Smuggle them to Phil', [['phil', 'Gravel! Wonderful gravel! Tonight the gravel will be deep-fried.']])],
    ready: ['You have fed a street. Take this, and a free one. The free one is also this.'], reward: { mods: ['energy_pork'], items: { pie: 4 } } }),
  side({ id: 's_cumin', title: 'The Hundredth Argument', giver: 'baba', region: 'kebab', level: 20, after: 'q6_office', desc: 'Two grandmothers are still not speaking. A blend hangs in the balance.',
    offer: ['Two grandmothers. One mortar. Nine years of silence.', 'Fetch spice from those who hoard it, and grind it with patience.'],
    steps: [{ t: 'drop', kinds: ['kebabGuard', 'kebabArcher', 'kebabCaptain', 'skewerhound'], label: 'Royal spice', n: 5, chance: 0.5, text: 'Take spice from royal troops', at: 'spiceQuarter' },
      { t: 'custom', n: 3, text: 'Grind the blend', at: ['babaganoush', 4, 3], make: timing({ at: ['babaganoush', 4, 3], verb: 'Take the pestle', steps: ['Crush', 'Fold', 'Settle'], zone: 0.18, speed: 0.7 }) }],
    ready: ['They are speaking again. Loudly. Both of them say you did it wrong.'], reward: { mods: ['chili_rub'], items: { spice: 8, chilicore: 3 } } }),
  side({ id: 's_deserters', title: 'Deserters Welcome', giver: 'shawarma', region: 'kebab', level: 21, after: 'q6_office', desc: 'Three of the Captain\'s old squad want out. Their sergeant disagrees.',
    offer: ['Three of my lads want to leave the guard.', 'Their sergeant has opinions. Have a word with his opinions.'],
    steps: [{ t: 'kill', text: 'Deal with the sergeant at the barracks', camps: [{ at: ['barracks', 4, 20], g: [['kebabCaptain', 1], ['kebabGuard', 3]], r: 8, say: ['captain', 'NOBODY RESIGNS! This is a KEBAB! Once you are on you STAY on!'] }] }],
    ready: ['They are out. One of them has taken up pottery.'], reward: { mods: ['butcher_apron'], items: { skewer: 15 } } }),

  /* ─────────── Puyallup ─────────── */
  side({ id: 's_pests', title: "Granny's Windfalls", giver: 'granny', region: 'puyallup', level: 25, after: 'q7_king', desc: 'The orchard is biting again.',
    offer: ['They are in a mood, dear.', 'Prune them. Firmly. Then pick me something that does not growl.'],
    steps: [{ t: 'kill', text: 'Prune the orchard', camps: [{ at: [530, -10], g: [['rottenApple', 6], ['codlingDrone', 3]], r: 12 }, { at: [610, 70], g: [['rottenApple', 4], ['scarecrow', 2]], r: 10 }] }, { t: 'have', item: 'apple', n: 6, text: 'Gather good apples' }, talk('granny', 'Give Granny six apples', [['granny', 'Crisp. Polite. That is how I raised them.']], { apple: 6 })],
    ready: ['Sit. Eat. You have earned the good one.'], reward: { items: { rareapple: 1, pie: 4 } } }),
  side({ id: 's_pie', title: 'Four and Twenty', giver: 'granny', region: 'puyallup', level: 26, after: 'q7_king', desc: 'Granny has arthritis and an order for one enormous pie.',
    offer: ['My wrists are gone, dear. Bake it for me.', 'The oven is a temperamental woman. Watch the needle.'],
    steps: [{ t: 'custom', n: 4, text: "Bake at Granny's oven", at: ['grannysmith', 5, 4], make: timing({ at: ['grannysmith', 5, 4], verb: 'Start the pie', steps: ['Core', 'Roll', 'Crimp', 'Pull it out'], zone: 0.2, speed: 0.7 }) }, { t: 'escort', who: 'granny', text: 'Walk Granny to the fairground', path: ['grannysmith', [520, 80], [505, 130], [480, 180], ['fairground', -6, -4]], speed: 2.6, chat: [['granny', 'Do not swing it.'], ['granny', 'In my day this was all apples. It is still all apples.']], ambush: [{ i: 2, g: [['rottenApple', 5]] }] }],
    ready: ['First prize. Nobody else was brave enough to enter.'], reward: { mods: ['harvest_basket'] } }),
  side({ id: 's_cider', title: 'Hold My Cider', giver: 'pete', region: 'puyallup', level: 26, after: 'q7_king', desc: "Barrel nine is ready. Somebody has to hold the lid.",
    offer: ["Barrel nine's doin' somethin'.", 'Hold the mill while I talk to it. Soothingly.'],
    steps: [{ t: 'defend', text: 'Guard barrel nine', at: ['ciderMill', -10, 6], secs: 80, hp: 100, label: 'Barrel nine', waves: [[['codlingDrone', 4]], [['rottenApple', 5]], [['bomber', 3], ['grillbot', 3]], [['scarecrow', 2], ['tenderizer', 1]]] }],
    ready: ["It's calm. It gave me change again.", "Here's the launcher I use on wasps. And relatives."], reward: { items: { cider: 8 }, mods: ['popcorn'] } }),
  side({ id: 's_slowpress', title: 'Press Gang', giver: 'pete', region: 'puyallup', level: 25, after: 'q7_king', desc: 'The press needs a rhythm. Pete has hiccups.',
    offer: ["Can't keep time. Hic. You press.", 'On the beat. The beat is wherever the needle says.'],
    steps: [{ t: 'custom', n: 5, text: 'Work the cider press', at: ['ciderMill', -6, -5], make: timing({ at: ['ciderMill', -6, -5], verb: 'Work the press', steps: ['Press', 'Press', 'Press harder', 'Strain', 'Bung it'], zone: 0.22, speed: 0.85 }) }],
    ready: ['Finest non-alcoholic thing ever to make a man fall over.'], reward: { items: { cider: 6, goldleaf: 2 } } }),
  side({ id: 's_fair', title: 'Fair Play', giver: 'mayor', region: 'puyallup', level: 27, after: 'q7_king', desc: 'The fair must go on. The fair is currently full of machines.',
    offer: ['The Puyallup Fair opens Saturday!', 'It is Saturday! There are robots in the teacups!'],
    steps: [{ t: 'kill', text: 'Clear the fairground', camps: [{ at: [500, 290], g: [['bomber', 3], ['grillbot', 4]], r: 12 }, { at: ['fairground', 10, 12], g: [['tenderizer', 2], ['spitter', 3]], r: 10 }] }, { t: 'custom', n: 3, text: 'Win the hammer stall', at: ['fairground', -8, 8], make: timing({ at: ['fairground', -8, 8], verb: 'Pick up the mallet', steps: ['Swing', 'Swing', 'SWING'], zone: 0.15, speed: 0.9 }) }],
    ready: ['The fair is saved! You have won a balloon! It is shaped like me!'], reward: { mods: ['big_swing'], items: { supercharger: 1 } } }),
  side({ id: 's_votes', title: 'Landslide', giver: 'mayor', region: 'puyallup', level: 25, after: 'q7_king', desc: 'Election day. The Mayor is running unopposed and still worried.',
    offer: ['The ballots blew away in the, ah, weather.', 'The weather was Earwhen sneezing. Fetch them, discreetly.'],
    steps: [{ t: 'use', text: 'Recover the ballot sheets', verb: 'Snatch the ballot', prop: 'page', spots: [['mayorapple', 16, 14], ['mayorapple', -12, 22], [440, 150], [400, 90], [452, 104]] }, [talk('granny', "Collect Granny's vote", [['granny', 'Put me down for the goose.']]), talk('pete', "Collect Pete's vote", [['pete', 'I vote hic.']])]],
    ready: ['A landslide! Two votes to goose, one to hic, and I am declaring victory.', '*K Congratulations.'], reward: { mods: ['truffle_sense'] } }),

  side({ id: 's_silicone', title: 'Anything, Ahh', giver: 'theodore', region: 'puyallup', level: 24, after: 'q7b_paradox', desc: "A chipmunk on Main Street can mold silicone into anything. He will teach you. He would just like you to fetch the silicone.",
    offer: ["You're the pig, right. The one with the teeth.", "*K Kenji.", 'I do burgers. And I do this.', '*He holds up a mint-green hammer. It wobbles. He taps the counter with it and the counter cracks.*', "It can be anything. Ahh. You just have to believe in the hole.", "I'm out of base, though. Earwhen's tanks are sealed with the good stuff, food grade. He gums up his own pipes with it. Three tubs. I'd go, but. *gestures at self*"],
    hint: "Three tubs off the creamery's pipes. Then we pour.",
    steps: [
      { t: 'use', text: "Peel the sealant off Earwhen's pipes", verb: 'Scrape it into the tub', hold: 2, prop: 'barrel', guard: [['grillbot', 2], ['bomber', 1]], spots: [['earwhenCreamery', -16, 4], ['earwhenCreamery', 16, 6], ['earwhenCreamery', 6, 20]], say: [['kenji', "It's stuck to my trotter. It's stuck to my OTHER trotter."], ['theodore', '*crackle* Is it warm? Warm is good. Warm means it likes you.'], ['theodore', "*crackle* That's three. Don't sneeze on the way back."]] },
      talk('theodore', 'Bring the tubs to Theodore', [['theodore', 'Oh, nice. Oh, that is nice. Look at it not moving.'], ['theodore', "Okay. So. Two parts. Part A and Part B. Alone they're just goo. Together they can't go back."], ['kenji', 'Like friends.'], ['theodore', '…I was going to say glue. But sure.'], ['theodore', "You're going to stand in the mold. Breathe in. No, like you're a teapot."]]),
      { t: 'custom', n: 4, text: 'Get molded', at: ['theodore', -2.6, 4.2], make: timing({ at: ['theodore', -2.6, 4.2], verb: 'Stand in the mold', steps: ['Mix', 'Pour', 'Do NOT touch it', 'Demold'], zone: 0.24, speed: 0.55, hit: 'splash', onHit: (i) => G.ctx.ui.subtitle('Theodore', ['Slow. Slower. You are not in a hurry. Silicone can smell a hurry.', 'Top of the head too. …You have a lot of head.', "You touched it. That's okay. Everybody touches it.", 'And… *schlorp* …there he is.'][i], 4) }) },
      { in: () => { G.ctx.arsenal.grantGear('suit_silicone'); G.ctx.arsenal.equip('suit', 'suit_silicone'); setFlag('silicone.taught'); G.ctx.ui.toast('The Mold Suit', 'You are wearing it. Your other suits are in the Arsenal', '🫠', 'legendary'); },
        say: [['theodore', "First one's the glob. Throw it at their feet. Then they live there."], ['theodore', "Second one's the good one. Whatever's in your hand? It's silicone now. Squash it. Pull it out as something else. Anything. Ahh."]],
        o: [{ t: 'do', ev: 'ability', n: 4, text: 'Try the abilities: glob, re-mold, mitt, pour' }, { t: 'kill', text: 'Stick some robots to Main Street', camps: [{ at: [428, 112], g: [['grillbot', 4], ['bomber', 1]], r: 8, say: ['grillbot', 'HALT. WHY ARE YOU WOBBLING.'] }] }] },
    ],
    ready: ["That one's still stuck out there. He's asking about his rights.", "Keep it. It's yours now. It's legally more you than me.", "I'm not really a fighting chipmunk. But if you're ever up at that manor and you need a floor to be sticky… I've got a van. It's silicone. It gets there."], reward: { items: { potion: 3, pie: 2 }, mods: ['gravy_slide'] }, flags: ['theodore.in'] }),
  side({ id: 's_quincy', title: 'Table Four', giver: 'quincy', region: 'puyallup', level: 25, after: 'q7b_paradox', desc: 'Quincy used to sit with Allen and Earwhen. They would not stop laughing about what his brother did. Nobody will say what his brother did.',
    offer: ["You're going up there. To the house.", '*K We have to.', "I left something at the creamery. Earwhen's locker. Three of us had the same tray, painted our names on it. I want mine back. I don't want to SEE him. I just want my tray.", "And do me a favour. People in this town are gonna hear you're asking for me, and they're gonna make a face. Don't ask them about it."],
    hint: 'The tray. That is all. Not the other thing.',
    steps: [
      [talk('pete', "Ask Cider Pete how to reach the lockers", [['kenji', "Quincy sent me. He wants his tray."], ['pete', "Quincy? Good lad. Shame about what his brother—"], ['pete', '*looks at barrel nine. barrel nine goes quiet.*'], ['kenji', 'What did his brother do?'], ['pete', "…Lockers are round the side. Third door. Mind how you go."]]),
        talk('mayor', 'Ask the Mayor if there is a key', [['mayor', 'Quincy! A wonderful citizen! His BROTHER, on the other h—'], ['mayor', '*The smile does not move. The Mayor backs slowly into a plant.*'], ['kenji', 'Is it bad?'], ['mayor', "It was in the PAPER! Both papers! We had to get a THIRD paper to apologise! Here is the key. We never spoke."]]),
        talk('granny', 'Ask Granny Smith, who knows everything', [['granny', "Quincy's brother? Oh, I know all about that, dear. Sit down."], ['granny', '…'], ['granny', "Do you know, I don't think I will."], ['kenji', "You told me about your hip for FORTY MINUTES."], ['granny', "That was a hip."]])],
      { t: 'use', text: "Get Quincy's tray out of the locker", verb: 'Open the locker', hold: 2, prop: 'crate', spots: [['earwhenCreamery', -18, 10]], guard: [['tenderizer', 1], ['bomber', 2]], say: [['kenji', "Three trays. ALLEN. EARWHEN. QUINCY. They kept his. They kept it CLEAN."]] },
      { t: 'defend', text: "Hwang's robots have brought the song. Keep them off Quincy", at: ['quincy', -5, -6], r: 22, secs: 60, hp: 100, label: 'Quincy', waves: [[['grillbot', 5]], [['skewerhound', 3], ['spitter', 2]], [['tenderizer', 1], ['grillbot', 4]]] },
      talk('quincy', 'Give Quincy his tray', [['quincy', "They had robots sing it. The whole song. With the clapping."], ['kenji', "I don't even know what it's ABOUT and I'm mad."], ['quincy', '*turns the tray over* …He drew the line on it. Look. Three pieces. He measured.'], ['quincy', 'He was eleven. He measured it so nobody got the small bit.'], ['quincy', "I had enough of them, Kenji. I did. I'd have enough again tomorrow."], ['quincy', "But nobody else is gonna walk up to that table and tell him it wasn't funny. So I'd better."]]),
    ],
    ready: ["When you go through that gate, I'm going through it. I throw a tray pretty good.", "*K So… your brother…", 'Kenji.', '*K Right. Sorry. Nice out.', "It is, isn't it."], reward: { mods: ['first_bite'], items: { supercharger: 1, pie: 3 } }, flags: ['quincy.in'] }),

  /* ─────────── after the feast ─────────── */
  side({ id: 's_seconds', title: 'Seconds, Please', giver: 'rickley', region: 'farm', level: 30, after: 'q9_feast', desc: "Allen has asked for the recipe. Rickley says he can have it when he's earned it.",
    offer: ['He wants seconds. Of the TOFU.', "Fine. But he pays in chores. And you're the chore inspector."],
    steps: [{ t: 'have', item: 'goldleaf', n: 3, text: 'Gather gold leaf for the garnish' }, { t: 'custom', n: 4, text: 'Cook the Tofu of Satisfaction again', at: ['farmhouse', 6, 9], make: timing({ at: ['farmhouse', 6, 9], verb: 'Start the sacred recipe', steps: ['Press', 'Pour', 'Season', 'Serve'], zone: 0.18, speed: 0.8 }) }, { t: 'defend', text: 'Keep Earwhen\'s catering off the plate', at: ['farmhouse', 6, 9], secs: 70, hp: 60, label: 'Dinner', waves: [[['grillbot', 5]], [['tenderizer', 2], ['bomber', 2]], [['tenderizer', 3], ['spitter', 3]]] }],
    ready: ["He cried. Then he washed up. WASHED UP, Kenji."], reward: { mods: ['royal_decree'], items: { polarizer: 1, supercharger: 1 } }, flags: ['seconds.served'] }),
];
