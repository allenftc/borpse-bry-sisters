/** Kingger explains everything: one-time cards driven by events, the handbook, and "Kingger, explain...". */
import { ABILITIES } from '../combat/abilities';
import { G, flag, questDone, questLive, type Opt, type Say } from './core';
import { addTopics } from './npcs';

interface Entry { id: string; title: string; ask: string; keys?: string[]; /** the handbook page */ text: string; /** the short card */ card: string; /** unlocked once this is true, even without a card */ after?: () => boolean; talk: string[] }

const q = (id: string) => () => questDone(id) || questLive(id);
const E: Entry[] = [
  { id: 'move', title: 'Moving a Pig', ask: 'How do I move?', keys: ['W', 'A', 'S', 'D', 'Space', 'Caps'], after: () => true,
    card: 'WASD to walk, mouse to look, Space to jump twice. Caps Lock or right Shift to sprint.', text: 'WASD moves, the mouse looks, Space jumps and jumps again in mid-air. Right Shift or Caps Lock sprints, which spends stamina. Falling onto roofs is permitted. Falling onto Rickley is not.', talk: ['Four trotters, two of which you use. Push the keys. The pig goes.', 'Jump twice. The second jump has no physical basis. I have stopped asking.'] },
  { id: 'dodge', title: 'Dodging', ask: 'How do I dodge?', keys: ['Shift'], after: () => true,
    card: 'Shift dodges. Dodge at the last moment for a perfect dodge: time slows and you gain energy.', text: 'Shift dodges and briefly ignores most attacks. Dodge just as a hit lands for a Perfect Dodge: slow motion, free energy, three combo. Red ground shapes are attacks that have not happened yet. Leave them.', talk: ['Dodge at the LAST moment and time slows down. This is real. I timed it with a slower clock.', 'Red on the floor means somebody is about to use that floor.'] },
  { id: 'melee', title: 'Hitting Things', ask: 'How does melee work?', keys: ['LMB', 'V'], after: () => true,
    card: 'Left click for a light chain. Middle click or V for a heavy. Jump and heavy to slam. Slide and hit to slide-attack.', text: 'Light attacks chain. Heavy attacks (middle click or V) hit hard, stagger, and spend your combo. Heavy while airborne is a ground slam. Attacking out of a slide is a slide attack. Each weapon has a stance mod that changes its chain.', talk: ['Light, light, light, HEAVY. Also: jump, then heavy. Gravity does half the work and charges nothing.'] },
  { id: 'combo', title: 'The Combo Counter', ask: 'What is the combo number?', after: q('q2_tusks'),
    card: 'Keep hitting and the counter climbs: x2 after 6 hits, x3 after 14. A heavy attack spends it for one enormous hit.', text: 'Every melee hit adds to the combo counter. It steps up to x2 after 6 hits, x3 after 14, x4 after 24, and so on up to x12.\nLight hits do not get stronger, but they crit and set off statuses a little more often. Heavy attacks get 55% stronger for every step: x3 is about double damage, x12 is seven times.\nA heavy that connects spends most of the counter, and it drops to nothing if you stop hitting for a few seconds. So: lights to build it, one heavy to spend it. Each weapon\'s strings are under Moves and abilities.', talk: ['The number goes up. Then you spend it all on one enormous thump, like a lottery with better odds.'] },
  { id: 'moves', title: 'Where the Moves Are', ask: 'Where can I read about combos?', keys: ['Esc'], after: () => true,
    card: 'Every combo for your weapon, and what each ability really does, is in the Handbook under Moves and abilities. Open it from the pause menu.', text: 'The first tab of this handbook lists every string your weapon has, key by key, and what all four abilities of every suit do. It changes with the weapon and stance mod you have equipped.', talk: ['I wrote every move down. There are pictures of keys. Page one.'] },
  { id: 'block', title: 'Block and Parry', ask: 'Can I block?', keys: ['B'], after: q('q2_tusks'),
    card: 'Hold B to block. Press it just as a hit lands to parry: the attacker is left open for a finisher.', text: 'Hold B to block the front. Tap it just before impact to parry, which opens the attacker for a finisher worth several normal hits. Glowing or grabbing attacks cannot be blocked. Dodge those.', talk: ['Press block at the exact moment of impact. Too early is blocking. Too late is eating it.'] },
  { id: 'ranged', title: 'Ranged Weapons', ask: 'How do I shoot?', keys: ['F', 'RMB', 'LMB', 'R'], after: q('q2_tusks'),
    card: 'F swaps to your ranged weapon. Hold right click to aim, left click to fire, R to reload. Heads count double-ish.', text: 'F swaps between melee and ranged. Right click aims, left fires, R reloads. Headshots and weak points hit harder. Reserve ammo drops from enemies and refills at shrines.', talk: ['I built you a cannon that fires corn. Ask me why corn. Because we had corn.'] },
  { id: 'move2', title: 'Parkour for Pigs', ask: 'What is a bullet jump?', keys: ['C', 'Space'], after: q('q1_bacon'),
    card: 'C or X slides. Jump out of a slide to bullet jump. Hold Space while falling to glide.', text: 'Slide with C or X. Jump during a slide to bullet jump: a long, fast launch in the camera direction. Aim while airborne to hang. Hold jump as you fall to glide, ears out.', talk: ['Slide, then jump, while looking where you wish to be. You are now a projectile. Congratulations.'] },
  { id: 'energy', title: 'Abilities and Energy', ask: 'What are abilities?', keys: ['1', '2', '3', '4'], after: q('q2_tusks'),
    card: 'Your suit has four abilities on keys 1-4. They spend energy, which drops from enemies and perfect dodges.', text: 'Each suit grants four abilities on 1 to 4. They cost energy. Strength, Duration, Range and Efficiency mods change them, often trading one for another. Energy comes from drops, perfect dodges, energy drinks and shrines.', talk: ['The suit does things. Four things. Press the numbers. If nothing happens you are out of energy, or it is Tuesday.'] },
  { id: 'status', title: 'Elements and Status', ask: 'What are statuses?', after: q('q3_path'),
    card: 'Elemental damage can proc a status. Burn, freeze, shock, poison... watch the icons over their heads.', text: 'Heat burns and melts armour. Cold slows, then freezes. Shock arcs and stuns. Toxin ignores shields. Slash bleeds, blunt staggers, pierce weakens. More status chance, more procs.', talk: ['Set the apple on fire. The apple objects. The apple keeps objecting for six seconds. That is a status.'] },
  { id: 'combine', title: 'Combining Elements', ask: 'Can elements be combined?', after: q('q3_path'),
    card: 'Two element mods on one weapon fuse into a new element. Slot order decides the pair.', text: 'Heat + Cold = Blast. Shock + Toxin = Corrosive. Heat + Toxin = Gas. Cold + Shock = Magnetic. Heat + Shock = Radiation. Cold + Toxin = Viral. Slots are read in order, so you choose the pairs.', talk: ['Two elements enter, one leaves. It is chemistry. It is also how I lost the west wall.', 'Radiation makes them hit each other. I find that very restful to watch.'] },
  { id: 'classes', title: 'What Things Are Made Of', ask: 'Why do some enemies shrug hits off?', after: q('q3_path'),
    card: 'Flesh, machine, armour, produce, digital: each takes some damage types better than others.', text: 'Robots hate shock and blunt. Armour cracks to corrosive and heat. Produce hates heat and slash. Glitches hate magnetic and radiation. Flesh minds toxin and slash. Change your mods for where you are going.', talk: ['Do not bring a butter knife to a fridge. Bring electricity to a fridge.'] },
  { id: 'elite', title: 'Elites', ask: 'What are the fancy ones?', after: q('q3_path'),
    card: 'Gold-named elites have a special affix and much more health. They also drop much more.', text: 'Elites carry an affix: Extra Crispy, Frozen Dinner, Electrified, Juicy, Double Portion or Marinated. Each changes how they fight. They pay for the trouble with better loot and more experience.', talk: ['An elite is a normal enemy with an opinion about itself.'] },
  { id: 'heal', title: 'Staying Alive', ask: 'How do I heal?', keys: ['Q', 'E'], after: () => true,
    card: 'Q uses your quick item (trotter tonic and friends). Shrines heal you fully. Shields recharge if you stop being hit.', text: 'Q uses the quick slot: tonics heal, pies regenerate, chili oil adds heat, tofu shields. Truffle Shrines heal everything. Your shield refills on its own after a quiet moment. Health does not.', talk: ['Press Q before you are dead. After is considerably less effective.'] },
  { id: 'revive', title: 'Being Knocked Out', ask: 'What if I lose?', after: () => flag('tut.died') > 0,
    card: 'Knocked out? You get up at the nearest shrine you have found. Quests keep your progress.', text: 'A knockout sends you to the nearest found shrine. Quest progress is kept; defences, races and boss fights restart. Wanted in the Kingdom? You will wake up somewhere with bars.', talk: ['I had you down as dying more often, frankly. You are ahead of the model.'] },
  { id: 'shrine', title: 'Truffle Shrines', ask: 'What are shrines for?', keys: ['E', 'M'], after: q('q1_bacon'),
    card: 'Press E at a Truffle Shrine to light it: rest, change the time, and fast travel from the map.', text: 'Shrines heal, refill ammo and energy, let you wait for morning or night, and once lit can be travelled to from the map (M). You cannot travel during a fight, a raid, or while wanted. The shrine has standards.', talk: ['A shrine is a savepoint with manners. Touch every one you find.'] },
  { id: 'quests', title: 'Quests and Waypoints', ask: 'How do quests work?', keys: ['J', 'M'], after: () => true,
    card: 'J opens the journal. Track a quest there and follow its marker. "!" has work, "?" wants a report.', text: 'Rickley gives the main story. Others give side quests, marked "!". A "?" means hand it in. J is the journal, where you choose what to track; M is the map. Nothing is ever missed forever.', talk: ['Follow the diamond. The diamond has never lied to me. The goose has.'] },
  { id: 'mods', title: 'Mods and Capacity', ask: 'How do mods work?', keys: ['I'], after: q('q2_tusks'),
    card: 'Mods go in your gear from the arsenal (I or Tab). Each drains capacity. Matching polarity halves the cost.', text: 'Every weapon and suit has eight mod slots (suits add an aura, which gives capacity). Each mod drains capacity; a matching polarity symbol halves the drain, a mismatch raises it. Gear gains capacity as it ranks up.', talk: ['Slot, drain, capacity. It is a budget. Like Rickley has, but followed.'] },
  { id: 'rank', title: 'Ranking Mods', ask: 'How do I upgrade mods?', after: () => flag('tut.slop') > 0,
    card: 'Spend slop and truffles in the arsenal to rank up mods. Stronger, but hungrier for capacity.', text: 'Slop ranks mods up. Each rank adds one step of the stat and one point of drain. Duplicate mods can be dissolved back into slop.', talk: ['Feed the mod slop. It grows. Do not ask what is in slop; I have, and now I cannot stop knowing.'] },
  { id: 'gear', title: 'Gear Rank, Superchargers, Polarizers', ask: 'What is a supercharger?', after: () => flag('tut.gear') > 0,
    card: 'Using gear ranks it up to 30. A Supercharger doubles capacity. A Polarizer adds a polarity to a slot.', text: 'Gear earns rank (to 30) by being used, and rank is capacity. A Supercharger doubles a piece of gear\'s capacity. A Polarizer stamps a polarity on one slot. Three saved builds per item, so keep one for robots.', talk: ['Supercharger: double capacity. Warranty: none. Smell: significant.'] },
  { id: 'sets', title: 'Mod Sets', ask: 'What are mod sets?', after: () => questDone('q4_upstream'),
    card: 'Mods from the same set boost each other. Read the set name under the mod.', text: 'Some mods belong to a set and grant an extra bonus for each companion equipped. A matched pair often beats two stronger strangers.', talk: ['Mods with friends try harder. I have no friends-based mods. For me. Unrelated.'] },
  { id: 'craft', title: "Kingger's Lab", ask: 'What can you build?', after: q('q2_tusks'),
    card: 'Bring materials to Kingger to craft gear, mods and consumables. New recipes unlock as the story goes.', text: 'The workbench turns scrap, circuits and stranger things into gear, mods, superchargers and snacks. Recipes unlock with story progress. Missing an ingredient? The recipe says which.', talk: ['Bring me rubbish and I will return it as better rubbish.'] },
  { id: 'shops', title: 'Shops and Truffles', ask: 'Where do I spend truffles?', after: q('q3_path'),
    card: 'Truffles are money. Many people sell things, and mod shelves restock every half hour.', text: 'Truffles buy potions, materials, mods and gear. Each region has its own shelf; mods rotate every thirty minutes. Some traders want mushroom caps or boar hide instead.', talk: ['Truffles are currency, snack and collectible. Terrible for an economy.'] },
  { id: 'bounty', title: 'Bounties and Streaks', ask: 'How do bounties work?', after: q('q2_tusks'),
    card: 'The board by Rickley posts three contracts every half hour. Streaks pay more, and every third pays a mod.', text: 'Rickley\'s board rotates three contracts every half hour. Finish them in consecutive rotations to build a streak: up to double truffles, a mod every third, a supercharger every tenth.', talk: ['Repeat business. The economy of this valley is one pig doing errands.'] },
  { id: 'stealth', title: 'Being Unwanted', ask: 'How do I sneak?', keys: ['B', 'C'], after: () => questLive('q7_king') || questDone('q7_king') || flag('tut.wanted') > 0,
    card: 'Guards see in cones. The eye fills as they notice you. Stay behind things, and hide in hay, barrels or curtains.', text: 'Royal guards see forward, less at night, and not through walls. The suspicion meter fills while they can. Hay carts, barrels, curtains and shrubs hide a pig who stands still. A disguise helps until you do something piggish.', talk: ['Walk behind them. People famously do not have eyes there.', 'A disguise reduces detection by forty percent. The other sixty percent is the snout.'] },
  { id: 'wanted', title: 'Wanted Stars', ask: 'What do the stars mean?', after: () => flag('tut.wanted') > 0,
    card: 'Stars rise when you are seen or fight. Break line of sight, hide, and tear down posters to lose them.', text: 'Wanted runs one to five: more guards, then archers, captains and a golem. Break line of sight and stay hidden to cool down, one star at a time. Posters remove a star; Tzatziki can remove them all. Knocked out while wanted means jail.', talk: ['Five stars is very prestigious and you should avoid it entirely.'] },
  { id: 'raid', title: 'Farm Raids', ask: 'What if Allen raids the farm?', after: () => questDone('q2_tusks'),
    card: 'The bell means the kitchen is coming. Hold the yard: the farm has its own health bar.', text: 'Raids only happen while you are at the farm. The bell gives you a warning, then waves come for the pantry: stop them before the farm health runs out. Win for loot; lose and he takes truffles and tramples the garden. Walk away and they lose interest, and nothing is taken.', talk: ['My sensors give sixty seconds of warning. One of the sensors is a goose, so, fifty. They only ever come when you are home. I find that flattering on your behalf.'] },
  { id: 'boss', title: 'Bosses', ask: 'How do I beat a big one?', after: () => questDone('q2_tusks'),
    card: 'Bosses telegraph and change phase. Stagger them for a free hit. Leaving the arena resets the fight.', text: 'Bosses have phases. Their big attacks are marked on the ground or announced. Keep hitting to stagger them, then unload. Element choice matters. A lost boss can be rematched later for new loot.', talk: ['Watch the shoulders. Watch the floor. Do not watch the health bar, it only encourages it.'] },
  { id: 'friends', title: 'Friends, Company and Supper', ask: 'Does anybody here talk to each other?', after: () => questDone('q2_tusks'),
    card: 'After every chapter people have something new to say, and there is a supper at the long table. Friends will come along if you ask.', text: 'The prompt says "something new to say" when somebody has news. People visit each other at different hours, so look for them at Uncle\'s Games, the food court and the farm. Once you have helped Trout, Charig, Kioff, Kingger, Kian, Quincy or Theodore, you can ask them to come with you, one at a time: each fights in their own way. In the evening, sit down at the long table by the farmhouse. It is a new supper after each main chapter, and a full stomach lasts ten minutes.', talk: ['We talk constantly. Mostly about you.', 'Supper is at the long table, in the evening. If you ring early I will pretend I was not already sitting there.'] },
  { id: 'garden', title: 'The Truffle Garden', ask: 'Can I grow truffles?', keys: ['E'], after: () => questDone('q3_path'),
    card: 'Plant truffles in the beds west of the house. Water them and they ripen faster. Gold ones sometimes happen.', text: 'Six beds. Each costs 20 truffles of spawn and ripens in about six minutes, three if watered, paying several times over. Now and then one comes up gold. Raids you lose trample the lot.', talk: ['Agriculture: giving money to dirt and receiving slightly more money from dirt.'] },
  { id: 'pastimes', title: 'Pies and Fishing', ask: 'What else is there to do?', after: () => questDone('q4_upstream'),
    card: 'Bake pies at the farmhouse, fish at the dock by Trout Lake. Press E when the needle is in the green.', text: 'Baking at the farmhouse and fishing at Trout Lake are timing games: press E while the needle is in the sweet spot. Pies regenerate health. Fish pays in guppy scale and the occasional surprise.', talk: ['Relax, they said. So I timed it to the millisecond.'] },
  { id: 'secrets', title: 'Golden Truffles, Chests, Pages', ask: 'What are the shiny things?', after: () => flag('tut.gold') > 0,
    card: 'Thirty golden truffles, plus chests and lost pages, are hidden across the valley. Each pays.', text: 'Golden truffles hide behind things and on top of things: every fifth pays a big prize. Chests hold materials and mods. Lost pages tell the story of the war, the lab and one very long lunch.', talk: ['Thirty. I hid none of them. I counted them, which is worse.'] },
  { id: 'repeat', title: 'The Buffet, Rematches, World Tiers', ask: 'What is there after the story?', after: () => questDone('q5_lag'),
    card: 'Midnight Buffet (endless waves), boss rematches and Backrooms floors go on forever. World tiers after the feast.', text: 'Rickley runs the Midnight Buffet in the yard at night: endless waves, better loot the longer you last. Beaten bosses can be rematched at higher levels. The Backrooms go down for ever. After the Grand Feast, Rickley can turn the whole valley up: Medium Rare to Burnt.', talk: ['Peace is temporary. I have built several things to make sure of it.'] },
];

export const handbook = (): { id: string; title: string; text: string; unlocked: boolean }[] =>
  E.map((e) => ({ id: e.id, title: e.title, text: e.text, unlocked: G.s.book.includes(e.id) || !!e.after?.() }));

const queue: string[] = [];
let hold = 0, slow = 0;
const offs: (() => void)[] = [];
/** Show the card for a topic, once per save. */
export function teach(id: string) {
  if (G.s.tuts.includes(id) || queue.includes(id)) return;
  queue.push(id);
}
export function initTutorial() {
  for (const f of offs) f();
  offs.length = 0;
  queue.length = 0;
  hold = 4;
  const b = G.ctx.bus;
  const seen = (k: string) => { if (!flag(k)) G.s.flags[k] = 1; };
  offs.push(
    b.on('player:move', ({ kind }) => { teach(kind === 'dodge' ? 'dodge' : kind === 'slide' || kind === 'bulletJump' || kind === 'glide' ? 'move2' : 'move'); }),
    b.on('player:attack', ({ kind }) => { teach(kind === 'ranged' ? 'ranged' : 'melee'); if (kind !== 'ranged') teach('moves'); }),
    b.on('player:parry', () => teach('block')),
    b.on('player:ability', ({ id }) => {
      teach('energy');
      // the first time each ability is used, say what it just did
      const a = Object.values(ABILITIES).flat().find((x) => x.id === id);
      if (a && !flag('abil.' + id)) { G.s.flags['abil.' + id] = 1; G.ctx.ui.toast(a.name, a.desc, a.icon); }
    }),
    b.on('player:hit', () => { teach('dodge'); if (G.ctx.player.hp < G.ctx.player.maxHp * 0.6) teach('heal'); }),
    b.on('player:death', () => { seen('tut.died'); teach('revive'); }),
    b.on('combat:deal', ({ res, hit, target }) => {
      if (!hit.source?.isPlayer) return;
      if (res.procs.length) teach('status');
      if ((target as { elite?: boolean }).elite) teach('elite');
      if (G.ctx.player.combo >= 5) teach('combo');
    }),
    b.on('enemy:alert', ({ enemy }) => { if (enemy.elite) teach('elite'); if (enemy.healthClass === 'armor') teach('classes'); }),
    b.on('mod:gain', () => teach('mods')),
    b.on('mod:install', () => teach('combine')),
    b.on('gear:gain', () => { seen('tut.gear'); teach('gear'); }),
    b.on('item:gain', ({ id }) => { if (id === 'slop') { seen('tut.slop'); if (questDone('q2_tusks')) teach('rank'); } if (id === 'goldentruffle') { seen('tut.gold'); teach('secrets'); } if (id === 'pie' || id === 'potion') teach('heal'); if (id === 'scrap' && questLive('q2_tusks')) teach('craft'); }),
    b.on('shrine:found', () => teach('shrine')),
    b.on('wanted:change', ({ level }) => { if (level > 0) { seen('tut.wanted'); teach('wanted'); } }),
    b.on('region:enter', ({ region }) => { if (region === 'kebab' && !flag('kebab.conquered')) teach('stealth'); }),
    b.on('raid:start', () => teach('raid')),
    b.on('boss:start', () => teach('boss')),
    b.on('quest:done', ({ id }) => {
      const next: Record<string, string[]> = { q1_bacon: ['quests', 'shrine'], q2_tusks: ['bounty', 'raid'], q3_path: ['combine', 'shops', 'garden'], q4_upstream: ['pastimes', 'sets'], q5_lag: ['repeat'] };
      for (const t of next[id] ?? []) teach(t);
    }),
    b.on('quest:start', ({ id }) => { if (id === 'q1_bacon') teach('move'); }),
  );
  addTopics('kingger', 'explain', () => [{ t: 'Kingger, explain…', tag: 'Handbook', r: explain(0) }]);
}
/** Paged question list over every unlocked entry. */
function explain(page: number): () => [{ ask: Say; o: Opt[] }] {
  return () => {
    const open = E.filter((e) => G.s.book.includes(e.id) || e.after?.());
    const pages = Math.ceil(open.length / 5);
    const o: Opt[] = open.slice(page * 5, page * 5 + 5).map((e) => ({
      t: e.ask, do: () => { if (!G.s.book.includes(e.id)) G.s.book.push(e.id); },
      r: () => [...e.talk.map((l): Say => ['kingger', l]), ['kingger', e.card] as Say],
      back: true,
    }));
    if (pages > 1) o.push({ t: 'Something else…', tag: `${page + 1}/${pages}`, r: explain((page + 1) % pages) });
    o.push({ t: 'That is enough science.' });
    return [{ ask: ['kingger', 'Excellent. I have slides. Choose one.'], o }];
  };
}
export function updateTutorial(dt: number) {
  hold -= dt;
  slow -= dt;
  if (slow <= 0) {
    slow = 5;
    if (G.ctx.gfx.isNight() && questDone('q2_tusks')) teach('status');
    if (questLive('q2_tusks')) { teach('mods'); }
    if (G.ctx.player.combo >= 8) teach('combo');
  }
  if (hold > 0 || !queue.length || G.busy || G.ctx.ui.menu !== 'none' || G.ctx.enemies.boss) return;
  const e = E.find((x) => x.id === queue.shift());
  if (!e) return;
  G.s.tuts.push(e.id);
  if (!G.s.book.includes(e.id)) G.s.book.push(e.id);
  G.ctx.ui.tutorial(e.id, e.title, e.card, e.keys);
  hold = 14;
}
