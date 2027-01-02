/** Everybody with a name: where they stand, what they say, what they sell. */
import { G, flag, later, pick, questDone, questLive, type Say, type Who } from './core';
import type { NpcDef } from './npcs';
import { SHOPS } from './shops';

const say = (w: Who, ...l: string[]): Say => [w, pick(l)];
const hurt = () => G.ctx.player.hp < G.ctx.player.maxHp * 0.35;
const beaten = () => questDone('q9_feast');
/** The kingdom came home with everybody: the people of Kebab live at Crossroads now. */
const moved = () => questDone('q7b_paradox');
const free = () => flag('kebab.conquered') > 0;

export const PEOPLE: NpcDef[] = [
  /* ─────────── the farm: the three sisters, and nobody else ─────────── */
  {
    id: 'rickley', char: 'rickley', region: 'farm', at: 'rickley', anim: 'idle',
    hi: () => {
      if (G.event === 'raid') return say('rickley', "Talk later! He's in the DANG corn!");
      if (hurt()) return say('rickley', 'You look like somethin\' the barn cat declined. Sit a minute.', "Son, you're leakin' stuffin'. Shrine's right there.");
      if (beaten()) return say('rickley', "Mornin', Kenji. Quiet, ain't it? I hate it. Want somethin' to hit?", "Allen sent a thank-you card. It's got a bite out of it.");
      if (questDone('q7_king')) return say('rickley', "Your Majesty. That's the last time I'm sayin' it. Muck out the pen.");
      if (questDone('q4_upstream')) return say('rickley', "Nice belt. Hold your britches up, does it?", "Farm's still standin'. Mostly. Don't lean on the barn.");
      return say('rickley', "Kenji. Farm's countin' on ya. No pressure. Some pressure.", "Mornin'. Or whatever this is.", 'That Hwang fella ain\'t gone nowhere. Neither are we.');
    },
    barks: () => (G.s.raid.trampled ? ["Look at my garden. LOOK at it.", 'He stepped on every one. On PURPOSE.'] : ["Ain't nothin' wrong with that fence a fence couldn't fix.", 'Wheat stalk? Same one since spring. We\'re close.', 'I ain\'t squintin\'. This is just open.', "Cloud's shaped like a pork chop. Don't like it."]),
    topics: [
      { t: "Why 'the Borpse Bry Sisters'?", back: false, r: [
        ['rickley', "Sign was second-hand. Come with the frame. Three sisters had the place before us, name of Borpse Bry. Sold pies."],
        ['rickley', "Man at the county office says to change it I gotta fill out a form and prove I ain't a sister. Form's eleven pages. So."],
        ['kenji', 'We could repaint it.'],
        ['rickley', "With what paint, Kenji? With WHAT paint?"],
        ['rickley', "Anyhow. You, me, Kingger. Three of us, three of them. Somebody asks, you're a sister."],
      ] },
      { t: 'Tell me about Allen.', r: [
        ['rickley', "Allen B. Hwang. Moved up to Puyallup after we showed him the gate. Big house. Nothin' in the pantry, I bet, 'cause he don't keep food, he just has it."],
        ['rickley', "I had nineteen pigs, Kenji. He come by with a bib on, said he was 'just lookin''. Next mornin' I had one pig and a thank-you note."],
        ['kenji', 'What did the note say?'],
        ['rickley', "'Could use salt.'"],
      ] },
      { t: 'How are you holding up?', r: () => [
        ['rickley', questDone('q9_feast') ? "Sleepin' through the night. Turns out I snore. Kingger's got a graph." : "Me? I'm fine. I check the lock four times a night 'cause I like the walk."],
        ['rickley', "You did good comin' out alive, is all. That's all I'm gonna say about it and I've said it."],
      ] },
      { t: "What's B stand for?", if: () => questDone('q2_tusks'), r: [
        ['rickley', "In Allen B. Hwang? Folks figure 'Big'. I figure 'Brunch'."],
        ['rickley', "I asked him once. He said 'Bold of you', so maybe it's that."],
      ] },
    ],
    bye: 'Back to it.',
  },
  {
    id: 'kingger', char: 'kingger', region: 'farm', at: 'kingger', anim: 'work',
    hi: () => {
      if (G.event === 'raid') return say('kingger', 'Lab is in lockdown! Also outdoors! That is a design flaw!');
      if (beaten()) return say('kingger', 'Ah, test subject K. Peace has reduced my explosion rate by 41%. I am compensating.');
      if (hurt()) return say('kingger', 'You are at critical integrity. I recommend food. Or a smaller mouth on whoever did that.');
      return say('kingger', 'Ah, test subject K! I have prototypes.', 'Survival odds today: 71%. Yesterday they were 70%, so, you know. Skip.', 'Do not touch the coil. Or do. I need a data point.');
    },
    barks: ['62% is a majority. That is how percentages work.', 'If it hums, it is working. If it stops humming, run.', 'My glasses are not prescription. They are load-bearing.', 'Every great inventor lost their eyebrows. I have lost mine nine times.'],
    shop: SHOPS.kingger,
    topics: [
      { t: 'Open the workbench.', tag: 'Craft', do: () => openLater('craft') },
      { t: 'My gear and mods.', tag: 'Arsenal', do: () => openLater('arsenal') },
      { t: 'What is "the tickling of Earwhen"?', if: () => !questDone('q8_apple'), r: [
        ['kingger', 'We do not say that phrase on a weekday.'],
        ['kenji', "It's just tickling."],
        ['kingger', 'It was a class camping trip. Cabin nine. I was eleven. He said, and I quote, "coochie coo," and the laughing did not stop for FORTY MINUTES.'],
        ['kingger', 'I have run the simulation nine thousand times. In every one, I am still in cabin nine.'],
      ] },
      { t: 'So about Earwhen…', if: () => questDone('q8_apple'), r: [
        ['kingger', 'HE is ticklish. All these years. The data was right there. He only tickles first because he is afraid of being tickled second.'],
        ['kingger', 'I slept for eleven hours. I did not wake up once. I have filed the nightmare under "resolved, pending review".'],
      ] },
      { t: 'Were you a Gen Ed?', r: [
        ['kingger', 'Technically. In the war I was on the Gen Ed side with Kioff and Trout. You and Rickley threw a bin at me.'],
        ['kenji', 'Sorry about the bin.'],
        ['kingger', 'It was an excellent bin. I still have it. It is the lab\'s primary reactor.'],
      ] },
    ],
    bye: 'For science.',
  },

  /* ─────────── Folk Valley ─────────── */
  {
    id: 'herb', char: 'hog', region: 'folkvalley', at: 'herb', anim: 'idle', seed: 1,
    hi: () => (G.ctx.gfx.isNight() ? say('herb', 'Stay close to my lantern, Kenji. These woods get… weird at night.') : beaten() ? say('herb', 'Heard you fed him. All the songs got a last verse now. *sniff* Dusty in here.') : say('herb', '*sniff sniff* Kenji. You smell of farm, worry and a bit of corn.', "Oink. Sit. Don't sit there, that's a mushroom.")),
    barks: ['*sniff* …no. …*sniff*… no. …*sniff*… maybe.', 'A truffle is just a potato with secrets.', 'Lantern stays lit. That\'s the one rule. That\'s all the rules.', 'I can smell Tuesday.'],
    shop: SHOPS.herb,
    topics: [
      { t: 'Who are the hogs out here?', r: [
        ['herb', "Rebels. Rickley thinks Allen ate the lot of us. He ate *at* us. Came in with the bib on, and six of us went out the back of the barn so quick we took the back of the barn."],
        ['kenji', 'Does Rickley know?'],
        ['herb', "…We've been meanin' to write. It's been a while now and it'd be awkward."],
      ] },
      { t: 'What about the chicken?', r: [
        ['herb', "evilwitchwhoisachicken? She's with us. She says she was always with us. Nobody remembers her joinin'."],
        ['herb', "She's lovely. Don't eat the soup."],
      ] },
      { t: 'Is the valley haunted?', r: [
        ['herb', "Haunted's a strong word. There's a tall fella who ain't there when you look. There's a hog looks just like me with no lantern."],
        ['herb', "If I've got no lantern, Kenji, it ain't me. Don't talk to it. Don't follow the little lights. And *don't* say he looks like me, it goes to his head, and he can turn that right the way round."],
      ] },
    ],
    bye: 'Mind the path.',
  },
  { id: 'eric', char: 'hog', region: 'folkvalley', at: ['herb', -9, 7], anim: 'sit', seed: 2, name: 'Eric',
    hi: () => say('eric', "'Ullo. I'm Eric. I'm the normal one.", 'All right? Eric. We\'ve met. I\'m easy to forget, it\'s a strength.'),
    barks: ['Just Eric, me.', "I'm the lookout. Nothing yet.", 'I had a dream I was a spreadsheet. Lovely.'],
    topics: [{ t: "What's it like, being a rebel?", r: [['eric', "Damp, mostly. Farsight does the looking, Marin does the sea, horsemeat does the shouting. I do the bins."], ['eric', "Revolution's ninety percent bins."]] }] },
  { id: 'farsight', char: 'hog', region: 'folkvalley', at: ['herb', 8, 9], anim: 'idleB', seed: 3, name: 'Farsight',
    hi: () => (questDone('s_glasses') ? say('farsight', 'KENJI. I can see your whole face! It is… a lot of face!') : say('farsight', 'Halt! Who goes… Herb? Is that you, Herb? You have put on weight.', 'I see all! That is a fine horse, sir.')),
    barks: ['Movement! North! …It is a tree. It is still a tree.', 'These eyes have seen the curve of the world. Or a plate.'],
    topics: [{ t: 'How far can you see?', r: [['farsight', 'I once spotted Allen at four miles.'], ['kenji', 'Everyone can. He\'s Allen.'], ['farsight', 'I spotted him FIRST. …Of the people who were looking. …It was me and a goose.']] }] },
  { id: 'marin', char: 'hog', region: 'folkvalley', at: ['oldCamp', 9, 9], anim: 'idle', seed: 4, name: 'Marin',
    hi: () => say('marin', 'Ahoy. Mind the coral.', 'Hold your breath, son, we are forty fathoms down.'),
    barks: ['Tide\'s in.', 'That\'s no pinecone, lad. That\'s a mollusc.', 'You hear gulls? I hear gulls.'],
    topics: [{ t: "We're in a forest.", r: [['marin', 'That is what the sea WANTS you to think.'], ['marin', 'Blue above. Things drifting about. Everything wants to eat you. Tell me how that is not the sea.'], ['kenji', '…Huh.']] }] },
  { id: 'horse', char: 'hog', region: 'folkvalley', at: ['hollowStump', -5, 6], anim: 'idleB', seed: 5, name: 'emulsifiedhorsemeat',
    hi: () => say('horse', questDone('s_steve') ? 'Call me Steve. Legally. LEGALLY, Kenji.' : 'Before you ask: I was nine. It was a username. It stuck.'),
    barks: ['My own mother calls me "emulsified".', 'They read it out at the dentist. In FULL.'],
    topics: [{ t: 'Why not just change it?', r: [['horse', 'I lost the password. To my name.']] }] },
  {
    id: 'witch', char: 'chicken', region: 'folkvalley', at: 'evilwitch', yaw: 0.4, name: 'evilwitchwhoisachicken',
    hi: () => (questDone('s_cluck') ? say('witch', 'My best customer! My only customer! BAWK. What ails thee?') : say('witch', 'I foresaw thy coming. I also foresaw soup. BAWK.', 'Cluck, cluck, toil and— oh, a person. Ahem. WHO DISTURBS ME.')),
    barks: ['Eye of newt. Toe of newt. Honestly, mostly newt.', 'BAWK. That was a curse. Or a bawk. Time will tell.', 'I laid an egg yesterday and it was PROPHETIC.'],
    shop: SHOPS.witch,
    topics: [
      { t: 'Are you evil?', r: [['witch', 'It is in the name.'], ['kenji', 'So is "who is a chicken".'], ['witch', 'And was I LYING?'], ['witch', 'Evil is a brand. I do coughs, curses and small weddings.']] },
      { t: 'Read my fortune.', r: () => [['witch', pick(['Thou shalt meet a tall, hungry stranger. Thou shalt have met him already. It is Allen.', 'I see a great table. One chair. Then… many chairs. Bring a chair.', 'Beware a man in a crown with a familiar belly.', 'A door will open where no door was. Do not prop it open. Somebody propped it open.'])], ['witch', 'That will be one truffle. Or a worm. I am not proud.']] },
    ],
    bye: 'Cluck off. (Respectfully.)',
  },

  /* ─────────── Trout Lake ─────────── */
  {
    id: 'trout', char: 'trout', region: 'troutlake', at: 'trout', anim: 'idle',
    hi: () => (questDone('q4_upstream') ? say('trout', 'Black belt! Well. Wet belt. Same thing, heavier.', 'Flow like river water, hit like a cast-iron skillet. And how are you?') : say('trout', "Name's Trout. I'm a trout. Your footwork's sloppy, pig.", "Blub! Float like a lily pad, crack ribs like a river rock. Questions?")),
    barks: ["Again! From the hip! You've got hips, use 'em!", "I breathe water AND wisdom. Wisdom's drier.", 'A pond is a lake that gave up.'],
    shop: SHOPS.trout,
    topics: [
      { t: 'You were in the war?', r: [['trout', 'Gen Ed side. Hallway B. They underestimated me because I was in a bucket.'], ['trout', "First rule of Trout-Fu: always BE in the bucket."]] },
      { t: 'How does a trout… stand there?', r: [['trout', 'Discipline.'], ['kenji', 'And the breathing?'], ['trout', 'DISCIPLINE, pig.']] },
      { t: 'What do you think of Allen?', r: [['trout', "He came here once. Brought lemon. Brought BUTTER."], ['trout', "I folded him in half, he said 'thank you, chef', and he left. I've thought about it every day since."]] },
    ],
    bye: '*bows*',
  },

  /* ─────────── Smash Battles Strip ─────────── */
  {
    id: 'charig', char: 'charig', region: 'arcade', at: 'gameStore', anim: 'idle',
    hi: () => {
      if (beaten()) return say('charig', "Allen texts me now. It's all pictures of lunch. It's the best thing that's ever happened to me.");
      if (flag('charig.cured')) return say('charig', "Kenji! Eyes are still red, tongue's still… this. But it's MY tongue now. What's up?");
      return say('charig', "Kenji! Don't mind the eyes. Or the tongue. Or the phone. Hi!", 'Hey! Sorry, the phone wanted me to say "FIGHT ME", but I talked it down to "hey".');
    },
    barks: () => (flag('charig.cured') ? ['New personal best on making toast: 1:12.', 'I skip cutscenes in real life. Ask my therapist. Actually, skip it.'] : ['Lag. Sorry. Lag. Sorry. Lag.', "It's at 3%. It's BEEN at 3%.", 'Everyone says "just turn it off". It turned ME off. For a whole weekend.']),
    shop: SHOPS.charig,
    topics: [
      { t: 'You and Allen were friends?', r: [
        ['charig', "Best friends. Back in the lab. Roblox until three a.m., funny videos nobody else laughed at, chemistry that was only slightly on fire."],
        ['charig', 'He used to split everything down the middle, you know. Sandwich, crisps, one grape. He had a little knife for it.'],
        ['charig', "Then one day there were no halves. Just… Allen, chewing. I don't think he noticed. I did."],
      ] },
      { t: 'The tongue. Does it hurt?', r: [['charig', "Not at all! Terrible on ice cream vans, though. I've been asked to keep forty metres."]] },
      { t: 'What was the war even about?', r: [['charig', 'AL kids against Gen Eds. Me, you, Allen, Path Guppy and Rickley on one side. Kioff, Kingger and Trout on the other.'], ['charig', "We won. Then none of us could remember what it was about. I've looked it up. I think it was a parking space."]] },
    ],
    bye: 'GG.',
  },

  /* ─────────── Gen Ed ─────────── */
  {
    id: 'kioff', char: 'kioff', region: 'gened', at: 'kioff', anim: 'work',
    hi: () => (questDone('q6_office') ? say('kioff', 'Portal is closed. Mostly. Like 94% closed. Do you want to see my shaders?') : say('kioff', 'Shh. Rendering.', "Gen Ed for life. What do you need, and is it due tonight?", "If a hole opens near you, that's known. There's a ticket.")),
    barks: ['Frame 12 of 4,000,000.', "It's not a bug, it's under-documented.", 'I have slept. In 2019.', 'Nobody move. I dropped a vertex.'],
    shop: SHOPS.kioff,
    topics: [
      { t: 'How did you open a portal by accident?', r: [
        ['kioff', 'I was trying to get out of a group project. I made the wall transparent and left. But I left on the wrong side of the wall.'],
        ['kioff', 'Yellow rooms. Buzzing lights. Wet carpet. Nobody asking me for slides. Honestly? First hour was great.'],
      ] },
      { t: 'You threw Allen in there?', r: [['kioff', 'During the war. For a laugh. Four seconds.'], ['kenji', 'He says it was years.'], ['kioff', '…Time in there is sort of a suggestion. I do feel bad. I made him a card. It has very good lighting.']] },
      { t: 'Gen Ed or AL?', r: [['kioff', 'The war is over, man.'], ['kioff', '…Gen Ed.']] },
    ],
    bye: 'Close the door. No, the real door.',
  },

  {
    id: 'kian', char: 'kian', region: 'kebab', anim: 'hammer', if: () => flag('kebab.clipped') > 0,
    at: () => (flag('kian.home') ? ['backroomsPortal', 5.5, 5] : questLive('q7b_paradox') ? ['kebabPlaza', 5, 8] : ['kebabHole', 4, 5]),
    hi: () => (beaten() ? say('kian', 'Silav, Kenji! Allen came by. He brought lunch. He brought exactly enough.') : flag('kian.home') ? say('kian', 'Silav! Mind the paint. Kioff is holding the ladder. He has closed FOUR doors today, I am very proud.', 'Roj baş, Kenji. You have eaten? No, don\'t answer, I can see it. Sit.') : say('kian', 'Silav! Still in one piece. Still the same piece, even. Tea?', 'Roj baş! The door is holding. I am holding it.')),
    barks: () => (flag('kian.home') ? ['Measure twice, noclip once.', 'He calls it a shader. I call it PAINT.', 'Kioff! Close the DOOR!'] : ['A door needs somebody, or it is only a hole.', 'Two moons. You stop noticing. Then one of them burps.', 'The tea is still hot.']),
    topics: [
      { t: 'So you and Kioff are the same person?', r: () => (flag('kian.home') ? [['kian', 'We did the test. We both wrote down a number. He wrote 7. I wrote "why are we doing this, the wall is wet".'], ['kian', 'So: no. Same hands. Same bad knee. He ran away from his group project and I finished mine. That was the whole difference, and it was one afternoon.']] : [['kian', 'The same up to one afternoon. There was a group project. He walked through a wall. I stayed and did the slides.'], ['kenji', 'Were they good slides?'], ['kian', 'They were EXCELLENT slides.']]) },
      { t: 'Tell me about the mountains.', r: [['kian', 'In spring the whole village walks up with torches. From far away it looks like the mountain is wearing a necklace. That is Newroz.'], ['kian', 'My grandmother says no friends but the mountains. Then she invites forty people to dinner. So I think it is more a thing to say.'], ['kenji', "I'd like to see it."], ['kian', 'You are invited. You were invited when you sat down.']] },
      { t: 'Is that scarf from your grandmother?', r: [['kian', 'The jamana? My grandfather. He wore it to weddings, to work and to one very serious goat auction. I have washed it twice. It is still winning.']] },
      { t: 'What will you do after all this?', if: () => flag('kian.home') > 0, r: [['kian', 'Fix the wall. Then put a proper door in it, with a handle. People should be able to visit. Both ways.'], ['kian', 'And teach the other me to sleep. That one will take longer.']] },
    ],
    bye: 'Bi xatirê te, Kenji. Go well.',
  },

  /* ─────────── Kebab Kingdom ─────────── */
  {
    id: 'phil', char: 'falafelphil', region: 'kebab', at: () => (moved() ? ['marketStall', 0, -1.6] : 'falafelphil'), anim: 'work',
    hi: () => (moved() ? say('phil', 'Kenji! Look! A STALL! With a NUMBER! I am between the Mexican and the Korean and we have already shared three recipes and one lawsuit!', 'The banh mi lady cried at my falafel. Then I cried at her banh mi. It was a very productive Tuesday.') : free() ? say('phil', 'Citizen Kenji! Falafel is on the house. The house is on me. I own a HOUSE now!') : say('phil', 'Falafel! Fresh, round, politically neutral falafel! (Act natural.)', 'Welcome, traveller! I have no opinions! Try the falafel!')),
    barks: () => (free() ? ['Three pittas for a truffle, and you may complain about the government!', 'Free falafel for the free!'] : ["Chickpea's off today. CHICKPEA is OFF. …No? Nothing? Forget it.", 'Hail the King! (He can hear the word "lunch" through stone.)', 'A salad is a small revolution, my friend.']),
    shop: SHOPS.phil,
    topics: [
      { t: 'Why is the kebab king so… familiar?', if: () => !free(), r: [['phil', 'Familiar how?'], ['kenji', "He's Allen in a crown."], ['phil', 'Shhh! Everybody knows. Nobody KNOWS. His Majesty wrote a law about it. It is law number one. It just says "no he isn\'t".']] },
      { t: 'Why falafel?', r: [['phil', 'In this kingdom everything must turn on a skewer. The meat. The bread. The schoolchildren, once, by mistake, they loved it.'], ['phil', "But you cannot skewer falafel. It falls apart. It REFUSES. I saw that, as a boy, and I thought: I want to be that."]] },
      { t: 'How is the republic?', if: free, r: [['phil', 'We have had nine elections since you left. Everyone voted for lunch. Lunch is winning.']] },
    ],
    bye: 'Chickpeas be with you.',
  },
  {
    id: 'baba', char: 'babaganoush', region: 'kebab', at: () => (moved() ? ['marketChess', 6.4, 3] : 'babaganoush'), anim: 'idle',
    hi: () => (moved() ? say('baba', 'I have been losing at giant chess since Thursday. I have never been happier. Lift that horse for me.', 'The pieces are heavy. So is regret. But the pieces, you can push.') : free() ? say('baba', 'A wise man said: the crown is heavy. A wiser man sat down.') : say('baba', 'Sit, small one. The spice listens before it speaks.', 'I am Baba Ganoush. I have been smoked. I have been mashed. I am still here.')),
    barks: ['Cumin is the handshake of the spice world.', 'Three things cannot be hidden: the sun, the moon, and garlic.', 'I knew the last king. He was shorter, and a potato.'],
    shop: SHOPS.baba,
    topics: [
      { t: 'What is the Hundred-Spice Blend?', r: [['baba', 'Ninety-nine spices, ground by ninety-nine grandmothers, who never once agreed.'], ['kenji', 'And the hundredth?'], ['baba', 'The argument.']] },
      { t: 'How did the King come to power?', r: [['baba', 'There was a contest: who could eat the throne\'s weight in kebab. It was meant to be a bit of fun for the harvest.'], ['baba', 'He finished before the whistle. Then he ate the whistle. By sunset he was wearing curtains and asking about taxes.']] },
    ],
    bye: 'Go slowly. Everything good is slow-cooked.',
  },
  {
    id: 'tzatziki', char: 'tzatziki', region: 'kebab', at: () => (moved() ? ['marketTables', -6, 2] : 'tzatziki'), anim: 'idleB',
    hi: () => (G.ctx.quests.wanted > 0 ? say('tzatziki', "Oh, *you're* popular. Two streets of guards popular. I can make that go away.") : moved() ? say('tzatziki', 'A whole food court, darling. Seven kitchens, and every one of them thinks the others can\'t hear. I am going to LIVE here.', 'The bubble tea girl likes the drummer. The drummer likes the piano. It is the best thing I have ever seen.') : say('tzatziki', 'Cool as a cucumber, darling. What did you hear, and what is it worth?', 'I know who kissed whom, who owes whom, and who ate the ambassador\'s hat.')),
    barks: ['I never gossip. I *distribute*.', 'Nobody suspects a dip.', "The King's moustache? Painted on. You didn't hear it from me. You heard it *near* me."],
    shop: SHOPS.tzatziki,
    topics: [
      { t: 'Put a rumour about. Throw the guards off. (40 truffles)', tag: 'Service', if: () => G.ctx.quests.wanted > 0, do: () => {
        if (!G.ctx.arsenal.takeItem('truffle', 40)) { G.ctx.ui.toast('Not enough truffles', 'Rumours cost 40', '🍄'); return; }
        rumour.calm();
      }, r: [['tzatziki', 'Done. As of now the guards are looking for a seven-foot pig named Gerald. Poor Gerald.']] },
      { t: 'What do you have on the King?', if: () => !free(), r: [['tzatziki', 'He takes calls in the throne room. "Yes, Earwhen. No, Earwhen. I am at the OTHER house." Then he does a deep voice and says "I am the King."'], ['tzatziki', 'He also has a wash day. There is only ONE orange coat on that line, darling.']] },
    ],
    bye: 'Ta-ta. I never saw you.',
  },
  {
    id: 'shawarma', char: 'shawarma', region: 'kebab', at: () => (moved() ? ['marketDoor', 3.6, 2] : 'shawarma'), anim: 'idle',
    if: () => questLive('q7_king') || questDone('q7_king'),
    hi: () => (moved() ? say('shawarma', 'Mall security. They gave me a badge, a torch and a small car. Nobody has attacked the pretzels. I am at peace.', 'Commander. All quiet at the east doors. One child ran. I let him run.') : free() ? say('shawarma', 'Commander Kenji. The republic is at peace. I have taken up watercolours.') : say('shawarma', 'Password? …You are a pig in a shawl. That IS the password.', 'Keep your voice low and your garlic lower.')),
    barks: ['I was a captain of the guard. Then I read the menu.', 'Discipline! Silence! …Who is humming? That is a good tune, actually.'],
    shop: SHOPS.shawarma,
    topics: [{ t: 'Why did you leave the guard?', r: [['shawarma', 'Fifteen years I stood at that door. Never late. One day the King says to me: "Captain. Hypothetically. How would YOU taste?"'], ['shawarma', 'I left my spear. I took my hat. A man must have a hat.']] }],
    bye: 'Long live the chickpea.',
  },

  /* ─────────── Puyallup ─────────── */
  {
    id: 'mayor', char: 'mayorapple', region: 'puyallup', at: 'mayorapple', anim: 'wave',
    hi: () => (beaten() ? say('mayor', 'The hero of Puyallup! There is a parade in your honour. It was yesterday. You were a balloon.') : say('mayor', 'Welcome to beautiful Puyallup! Everything is fine! Please ignore the screaming, it is seasonal!', 'A visitor! Splendid! Wipe your trotters! Do you own property?')),
    barks: ['Puyallup: pronounced exactly how you think it isn\'t!', 'Re-elect me! There is no one else!', 'Nobody has EVER been eaten in this town! On the record!'],
    topics: [
      { t: 'How do you pronounce "Puyallup"?', r: [['mayor', 'Pew-AL-up.'], ['kenji', 'Pull-ya-lup.'], ['mayor', 'Pew. AL. Up.'], ['kenji', 'Poo-yal—'], ['mayor', 'SECURITY.']] },
      { t: 'Pay my property tax. (25 truffles)', tag: 'Service', if: () => flag('tax.paid') < 5, do: payTax, r: () => (flag('tax.short') ? [['mayor', 'Insufficient truffles! Being broke is ALSO taxable, but I am a reasonable apple.']] : TAX[flag('tax.paid') - 1]) },
      { t: 'What about Hwang?', if: () => !beaten(), r: [['mayor', 'Mr. Hwang is a valued resident! He sponsors the fair, the school, the fire brigade—'], ['kenji', 'He ate the fire engine.'], ['mayor', 'He sponsored it FIRST.'], ['mayor', '…Please help us. I am smiling because my face got stuck.']] },
    ],
    bye: 'Vote early!',
  },
  {
    id: 'granny', char: 'grannysmith', region: 'puyallup', at: 'grannysmith', anim: 'work',
    hi: () => say('granny', 'There you are, dear. You\'re thin. You\'re a pig and you\'re THIN. Sit.', 'Mind the trees, dear, they\'re in a mood.', 'Tart? That\'s not an offer, that\'s what they call me.'),
    barks: ['In my day apples knew their place.', 'I have buried three husbands and a tractor.', 'That Hwang boy never says please. He says "more".'],
    shop: SHOPS.granny,
    topics: [
      { t: 'What happened to the orchard?', r: [['granny', 'He threw his leftovers over my wall. Chili oil, mostly. Nine years of it. Now the windfalls have teeth.'], ['granny', 'I still prune them. You don\'t stop loving something because it bit the postman.']] },
      { t: 'You bake for Allen?', if: () => !beaten(), r: [['granny', 'A pie a day, or he comes down and helps himself to the roof.'], ['granny', 'He cried once, you know. Over a crumble. Then he asked for the dish and ate the dish.']] },
    ],
    bye: 'Take a coat, dear.',
  },
  {
    id: 'pete', char: 'ciderpete', region: 'puyallup', at: 'ciderpete', anim: 'hammer',
    hi: () => say('pete', 'Kenji, is it? I\'m Pete. That\'s the cider. Don\'t introduce yourself to it, it remembers.', "Hic— sorry. Hiccups. It's NON-alcoholic. *winks* No, that's a twitch. From the cider."),
    barks: ['Barrel nine is talking again.', 'Pressed it myself. It pressed back.', "Fizz is just apples clappin'."],
    shop: SHOPS.pete,
    topics: [{ t: "What's in barrel nine?", r: [['pete', "Nobody knows. It was here when I got the mill. I put an apple in once and it gave me change."]] }],
    bye: 'Mind the step. It moves.',
  },
  {
    id: 'theodore', char: 'theodore', region: 'puyallup', at: 'theodore', anim: 'idle',
    hi: () => (beaten() ? say('theodore', 'Hwang came in. Ordered one burger. Ate one burger. …I had to sit down.') : flag('silicone.taught') ? say('theodore', 'Oh. Hey. Did it set?', "You're still wearing it. Good. It doesn't really come off.") : say('theodore', '…Hey. Burger?', "Welcome to Theodore's. I'm Theodore. It's… yeah.")),
    barks: () => (flag('silicone.taught') ? ['You can pour anything. Ahh.', "I made a silicone spoon. To stir the silicone.", 'Somebody asked for fries. I poured them some fries.'] : ["That's not a burger. That's a mold of a burger. That one's a burger. I think.", '*chews*', 'Do not lean on the counter. The counter is new. The counter is always new.']),
    shop: SHOPS.theodore,
    topics: [
      { t: 'Why silicone?', r: [['theodore', "I'm a chipmunk. Nature gave me two cheeks and no plan. You can only carry what fits."], ['theodore', "Then one day I poured a cup of it over an acorn. Next morning I had the acorn, and a hole shaped like an acorn. And I thought: a hole shaped like a thing is every thing."], ['kenji', '…Huh.'], ['theodore', 'Yeah. I had to close early.']] },
      { t: 'What can you make out of it?', r: [['theodore', "Anything. Ahh. Spatula. Ladder. Other spatula. I made a door once and it just sort of let people in."], ['theodore', 'The fryer is silicone. The till is silicone. The health inspector left very happy and about forty percent lighter. I think I gave him back the wrong hat.']] },
      { t: 'Does Hwang eat here?', if: () => !beaten(), r: [['theodore', "Every Sunday. All of it. I started making the chairs out of silicone because he kept finishing the chairs."], ['theodore', "He chewed one for four hours. He said it was the best meal he'd had in years because it was still there after."], ['kenji', "That's… kind of sad."], ['theodore', 'Yeah. I gave it to him to take home.']] },
      { t: 'The guy on the bench outside.', if: () => !flag('quincy.in'), r: [['theodore', "Quincy. Comes every day, buys one burger, cuts it in three. Eats one piece."], ['theodore', "I don't ask. You could ask. Don't ask about the brother, though."], ['kenji', 'What about the brother?'], ['theodore', '*stops chewing* …']] },
    ],
    bye: 'Mm. Later.',
  },
  {
    id: 'quincy', char: 'quincy', region: 'puyallup', at: 'quincy', anim: 'sit', seat: 0.37,
    hi: () => (beaten() ? say('quincy', "Allen came to the bench. Sat on the end. Didn't say anything funny. That was the whole thing. It was good.") : flag('quincy.in') ? say('quincy', "Kenji. Still on. Say when.", "I've been practising what I'm gonna say to him. It's mostly quiet.") : say('quincy', "Seat's taken. …Both of 'em. It's a whole thing. Sit, I guess.", 'You lookin\' at the manor too? Everybody looks at the manor.')),
    barks: () => (flag('quincy.in') ? ["They were funny, you know. That was the worst of it.", 'One burger, three pieces. Habit.'] : ["That's three chairs up there on that porch. They never moved mine.", "Don't ask about my brother.", 'I used to know that laugh. Before it got so big.']),
    topics: [
      { t: 'You knew Allen and Earwhen?', r: [['quincy', "Three of us. Table four. Allen cut the lunch, Earwhen did the voices, I drove, when there was something to drive."], ['quincy', "You ever have friends where you laugh so hard you can't breathe, and then one day it's about you?"], ['quincy', "Not me, even. My brother. They wouldn't leave it alone."]] },
      { t: 'What did your brother do?', back: true, r: () => pick([
        [['quincy', '…No.'], ['kenji', 'Was it b—'], ['quincy', 'No.']],
        [['quincy', "You've got a kind face, so I'm going to pretend you asked about the weather."], ['quincy', "It's nice out."]],
        [['quincy', 'How tall are you?'], ['kenji', 'Uh. This tall?'], ['quincy', "Then you're too short to know."]],
        [['quincy', "There's three people alive who know the whole thing, and one of them is a dentist."], ['kenji', 'A DENTIST?'], ['quincy', "I've said too much."]],
      ] as Say[][]) },
      { t: 'Is your brother okay?', r: [['quincy', "He's good. He's real good, actually. He's got a boat now."], ['kenji', 'Is the boat part of—'], ['quincy', 'The boat is how we got past it.']] },
      { t: 'When did you walk away?', r: [['quincy', "Day four hundred and something. Allen had a hat made. Earwhen had the song. They did it at his BIRTHDAY."], ['quincy', "I put my tray down. Said, that's enough. They laughed, 'cause they thought it was a bit."], ['quincy', "I've been at this bench since. They never came down to see if it was a bit."]] },
      { t: 'Does he know you\'re out here?', if: () => flag('quincy.in') > 0 && !beaten(), r: [['quincy', 'Allen? He waved once. With a drumstick. I nearly waved back.']] },
    ],
    bye: 'Yeah. See you.',
  },
  // just visiting, after it all
  {
    id: 'allen', char: 'allen', region: 'puyallup', at: ['hwangManor', -9, 2], anim: 'eat', if: () => beaten() && !G.event,
    hi: () => say('allen', "Oh. It's you. I saved you half. …I counted. It's exactly half.", 'Char siu! I mean Kenji. Old habits. Do you want to fight or do you want soup?'),
    barks: ['Mm. Needs… no. No, it\'s fine. It\'s just fine as it is.', 'Seconds are a CHOICE now.'],
    topics: [
      { t: 'How was the tofu?', r: [['allen', 'Soft. Quiet. I hated it. I think about it every day.'], ['allen', 'Nobody tell Earwhen I said that. He\'d make it into a whip.']] },
      { t: 'Why do you still raid the farm?', r: [['allen', 'I get peckish! It\'s CARDIO. And Rickley gets so cross, it\'s like old times.'], ['allen', 'I ring ahead now. That bell you hear? That\'s me. I\'m being POLITE.']] },
      { t: 'And the Kebab King?', r: [['allen', 'Who? Never met him. Handsome, I heard.'], ['kenji', '…'], ['allen', '…He sends his regards.']] },
    ],
    bye: 'Bring a lemon next time.',
  },
];
/** Set by kebab.ts. */
export const rumour = { calm: () => undefined as void };
function openLater(m: 'craft' | 'arsenal') {
  later(0.05, () => G.ctx.ui.open(m));
}
function payTax() {
  if (!G.ctx.arsenal.takeItem('truffle', 25)) { G.s.flags['tax.short'] = 1; return; }
  G.s.flags['tax.short'] = 0;
  G.s.flags['tax.paid'] = flag('tax.paid') + 1;
  const n = flag('tax.paid');
  if (n === 5) { G.ctx.arsenal.addItem('apple', 20); G.ctx.arsenal.addItem('supercharger', 1); }
}
/** Somebody story-dependent: only there once he's been talked down. */
PEOPLE.push({
  id: 'guppy', char: 'pathguppy', region: 'folkvalley', at: 'guppyEnd', anim: 'idle', if: () => flag('guppy.calm') > 0 && G.event !== 'boss:boss_pathguppy',
  hi: () => say('guppy', 'MY path. …Our path. I am working on it.', "Boo. Sorry. Habit. I've got a badge now that says 'Path Liaison'."),
  barks: ['Keep left. KEEP LEFT.', 'A path is a promise made of dirt.', 'I jumped out at a squirrel today. We are both in counselling.'],
  topics: [
    { t: 'Why this path?', r: [['guppy', "After the war everyone went off to a farm. I went for a walk to think about it. This is where I stopped."], ['guppy', "Nobody came to get me. So I thought: fine. I'll guard it. And if anyone comes, I'll be SO scary that it won't matter why they didn't come sooner."], ['kenji', '…We came now.'], ['guppy', 'You did. *sniff* That\'s lake water. It\'s just lake water.']] },
    { t: 'Do you still scare people?', r: [['guppy', 'Weekends. By appointment. Herb tips me to do the tourists.']] },
  ],
  bye: 'Stay ON the path.',
});
const TAX: Say[][] = [
  [['mayor', 'Thank you! That covers your property.'], ['kenji', "I don't own any property."], ['mayor', 'Exactly! That is the LACK of property tax. It is higher.']],
  [['mayor', 'And this covers standing.'], ['kenji', 'Standing where?'], ['mayor', 'Oh, sitting is extra.']],
  [['mayor', 'This one is the tax tax.'], ['kenji', 'You taxed the tax.'], ['mayor', 'It was getting away with it!']],
  [['mayor', 'Snout frontage! Charged by the nostril! Two, is it? Lovely.']],
  [['mayor', 'Good gracious. Nobody has ever paid all five. I… I have to give you a refund. It is the law. I wrote it as a JOKE.'], ['mayor', 'Here. Twenty apples and something heavy I found in the fountain. Please tell no one.']],
];
