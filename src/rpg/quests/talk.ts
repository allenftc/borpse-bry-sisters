/** The words for bonds.ts: what people say to Kenji, to each other, on the radio, on the road and over supper. Plain data. */
import type { RegionId } from '../core/types';
import type { Pos, Say, Who } from './core';

export type Pal = 'charig' | 'trout' | 'kingger' | 'kioff' | 'kian' | 'quincy' | 'theodore';

/** One thing each to say about each chapter, once. `q` is the quest that has to be finished. */
export const NEWS: Partial<Record<Who, { q: string; t: string; r: Say[] }[]>> = {
  rickley: [
    { q: 'q3_path', t: 'Path Guppy says hello.', r: [['rickley', 'Guppy? OUR Guppy? From the war?'], ['rickley', "He used to hold doors for folks. That was his whole deal. Then one day nobody held one for him, I reckon."], ['rickley', "Tell him there's pie. He don't gotta come IN. I'll leave it by the path."]] },
    { q: 'q4_upstream', t: 'Trout gave me a belt.', r: [['rickley', "I seen Trout fold a vendin' machine in half once. Gen Ed had him in a bucket by the back stairs. I kicked the bucket. Worst day of my life."], ['kenji', "He says you've got good hips."], ['rickley', '…He said that?']] },
    { q: 'q5_lag', t: "Charig's himself again. Mostly.", r: [['rickley', "Good. That boy sat right there on that fence, him and Allen, sharin' one sandwich. Two kids, one sandwich, and they'd both act like they was full."], ['rickley', "I think about that more'n I'd like."]] },
    { q: 'q6_office', t: 'I went in the yellow rooms.', r: [['rickley', "Kingger told me. Then he told me the odds after, which, I said, Kingger, tell me that FIRST."], ['rickley', "You was gone eleven minutes. I had my boots on by nine."]] },
    { q: 'q7b_paradox', t: 'I saw us. At school.', r: [['rickley', 'Did I have hair?'], ['kenji', 'You had so much hair.'], ['rickley', 'Huh.'], ['rickley', "I was sat right there and I asked that kid for his crusts. He'd cut 'em off all neat for me. And I never once wondered who was packin' his lunch."]] },
    { q: 'q8_apple', t: 'Earwhen gave up.', r: [['rickley', "So that's the big fella sorted. Kingger's whistlin'. I hate it. Don't tell him to stop."], ['rickley', "Funny thing. You take away the cream and the robots and it's just Allen up there, in a big house, with one chair."]] },
    { q: 'q9_feast', t: "How's it feel, having the hogs back?", r: [['rickley', "Loud. They eat like wolves. Eric does the bins without bein' asked."], ['rickley', "I asked Herb why he never wrote. He said they was scared I'd be mad. I said I WAS mad. Then we stood there a bit."], ['rickley', "Allen rings the bell Thursdays. I set him a place. He brings his own napkin."]] },
  ],
  kingger: [
    { q: 'q3_path', t: 'Is Path Guppy dangerous?', r: [['kingger', 'Only to the nervous system. He once jumped out at me during an exam. I finished the exam. In the nurse\'s office.'], ['kingger', 'He shared his notes with me afterwards. They were all about doors.']] },
    { q: 'q5_lag', t: 'What was in the lab with Charig?', r: [['kingger', 'Three boys and a bunsen burner. Charig timed things, Allen tasted things, Quincy drove to the shop for more things.'], ['kenji', 'Who is Quincy?'], ['kingger', 'Ah. He stopped coming. There was an incident regarding his brother. I do not have clearance to discuss it. I ASKED for clearance. They laughed.']] },
    { q: 'q6_office', t: 'How can four seconds be years?', r: [['kingger', 'Time in there is not a river. It is a wet carpet. You do not flow along it, you just get heavier.'], ['kingger', 'I worked out the ratio. One second outside is about two years inside. I then sat down for a while.']] },
    { q: 'q7b_paradox', t: 'I changed the past. I think.', r: [['kingger', 'You did not change it. I checked. There was always a sandwich he could not explain. It is in my notes, aged eleven: "WHO IS FEEDING HIM?" Underlined twice.'], ['kenji', 'That was me?'], ['kingger', 'It was always you. Without that he would not have lasted to be angry. I am choosing to find this comforting.']] },
    { q: 'q8_apple', t: 'You left the desk.', r: [['kingger', 'I have been OUT, Kenji. There is a whole mall. Uncle\'s has a game about sheep. I won it and nobody tickled me.'], ['kingger', 'If you require a field scientist, I have packed a bag. It is mostly fire extinguishers.']] },
  ],
  charig: [
    { q: 'q5_lag', t: 'So you just live at Uncle\'s?', r: [['charig', "I don't LIVE here. I go home. I've gone home twice."], ['charig', "Uncle lets you play before you pay. I've been playing this one since March. We're in the tutorial."], ['kenji', 'Whose uncle is he?'], ['charig', "We've got a spreadsheet."]] },
    { q: 'q6_office', t: 'Kioff says he pushed Allen in.', r: [['charig', '…Yeah. I was there. Hallway B. I was nine metres away and I had the best reflexes in the school.'], ['charig', "I've replayed it. I've got the frames. I could have got there. I was laughing."], ['charig', "Don't tell Kioff I said that. He's got enough on."]] },
    { q: 'q7_king', t: 'He was the Kebab King, too.', r: [['charig', 'I KNOW. I knew when they said he outlawed halves. Who outlaws HALVES? Somebody who used to do them.'], ['charig', "He made a whole country where nobody had to share, and it had nine hundred people in it. He can't even be lonely properly."]] },
    { q: 'q7b_paradox', t: 'He kept a plate for you. Every day.', r: [['charig', '…'], ['charig', 'Every day?'], ['kenji', 'There was a second plate. He said you were just late.'], ['charig', "I eat at twelve. I've always eaten at twelve, I never knew why I can't eat at any other time, I just sit there and it's twelve and I…"], ['charig', "I'm going to need a minute. Actual minute. Not a speedrun one."]] },
    { q: 'q8_apple', t: 'We go to the manor soon.', r: [['charig', "I've got a Plan A through F. They're all 'say hi'. The letters are for how."], ['charig', "What if he doesn't want the other half any more, Kenji?"], ['kenji', 'Then we eat it in front of him.'], ['charig', '…That\'s Plan G. That\'s GOOD.']] },
    { q: 'q9_feast', t: 'How was lunch?', r: [['charig', "He came to UNCLE'S. He sat down. He ate one of the meeples but he said sorry BEFORE."], ['charig', "He still cuts everything in half. He's out of practice. One half had all the filling. He gave me that one."]] },
  ],
  kioff: [
    { q: 'q6_office', t: 'Are you sleeping?', r: [['kioff', "I closed my eyes on the bus and a man asked if I was all right. That's the closest I've got."], ['kioff', "It's the buzzing. When it stops, I can hear what I did."]] },
    { q: 'q7_king', t: 'The other side has another you.', r: [['kioff', 'Yeah, I saw him through the hole. He WAVED. Who waves? He looked like he\'d had breakfast.'], ['kioff', 'He finished the group project, didn\'t he. You can tell. He\'s got finished-the-group-project shoulders.']] },
    { q: 'q7b_paradox', t: 'What is it like, having Kian around?', r: [['kioff', "He fixed my chair. I didn't say it was broken. He just sat in it and made a noise."], ['kioff', "He asked what I did after I pushed Allen. I said I laughed for four seconds and then I went to lunch. He didn't say anything. He put the kettle on."], ['kioff', 'I think that was worse. I think it was also nice?']] },
    { q: 'q8_apple', t: 'Have you still got the card?', r: [['kioff', "It was four pages. Then two. Now there's one word and a picture of a door, open."], ['kioff', "The lighting took me nine hours. I know. I KNOW. But he was in the dark a long time."]] },
    { q: 'q9_feast', t: 'You said sorry.', r: [['kioff', "He looked at the card for ages. Then he ate it. Then he said 'thank you, I read it first'."], ['kioff', 'I slept. Nine hours. I dreamed about a beach and it was badly textured and I didn\'t fix it.']] },
  ],
  trout: [
    { q: 'q5_lag', t: 'You know Charig?', r: [['trout', 'The fast boy. Came to the dojo once. Did the whole syllabus in forty minutes, skipped the breathing.'], ['trout', 'I told him: one day you will need the breathing. He said "is it required for the ending?" …It is, pig. It is required for the ending.']] },
    { q: 'q7_king', t: 'I fought a king.', r: [['trout', 'Did you bow?'], ['kenji', 'I hit him with a skewer.'], ['trout', 'Did you bow AFTER?'], ['trout', 'We shall work on it.']] },
    { q: 'q7b_paradox', t: 'I saw you in the bucket.', r: [['trout', 'Hallway B! Magnificent! I saw YOU, pig. A short stranger with my own footwork, eleven years before I taught it to you.'], ['kenji', "You KNEW?"], ['trout', 'Why do you think I agreed to teach a pig? I had to teach you what I had already learned from you. Do not think about it near water.']] },
    { q: 'q8_apple', t: 'Any advice for Allen?', r: [['trout', 'He thanked me when I folded him. Nobody had touched him in years except to run away. Think about THAT.'], ['trout', 'Hit him until he stops. Then do not leave. The second part is the technique.']] },
    { q: 'q9_feast', t: 'Is the war over now?', r: [['trout', 'Gen Ed and AL had lunch at the same table. I was the centrepiece. I insisted on a large bowl and a sign that said NOT FOR EATING.'], ['trout', 'Allen read the sign out loud. Then he moved the lemon away from me. I have never been so moved by a lemon.']] },
  ],
  guppy: [
    { q: 'q5_lag', t: 'Rickley left you a pie.', r: [['guppy', "It had a note. 'You still hold doors?' I read it on the path. I had to stand off the path."], ['guppy', 'I have not been asked a question in so long that I jumped out at it.']] },
    { q: 'q7b_paradox', t: 'I saw you at school.', r: [['guppy', 'Was I… tall?'], ['kenji', 'You held the door for everyone. Then it swung shut and you were outside.'], ['guppy', '…Oh. Oh, THAT is what it is about.'], ['guppy', 'I thought it was about paths.']] },
    { q: 'q9_feast', t: "There's a seat for you at the farm.", r: [['guppy', 'I know. I walked up last night and I stood behind the hedge. Rickley said "I can see ya, Guppy, there\'s stew".'], ['guppy', 'I said boo. Very quietly. Then I had stew.']] },
  ],
  herb: [
    { q: 'q4_upstream', t: 'You should write to Rickley.', r: [['herb', "I've got the letter. Starts 'Dear Boss, we ain't dead'. Then I get stuck on the tone."], ['kenji', 'That seems like the main bit.'], ['herb', "It's the 'sorry for the barn' bit, Kenji. That's the sore bit."]] },
    { q: 'q7b_paradox', t: 'Allen was starving, Herb.', r: [['herb', "*sniff* …I know it. I smelled it on him, the night he come. Everybody else smelled the sauce. I smelled *empty*."], ['herb', "Didn't stop me runnin'. But I left the back gate open behind me. In case he wanted to run too."]] },
    { q: 'q9_feast', t: 'How was seeing Rickley again?', r: [['herb', "He counted us. Twice. Then he counted us while pretendin' to look at the sky."], ['herb', "He's kept all nineteen name-pegs in the barn. Dusted."]] },
  ],
  phil: [
    { q: 'q7b_paradox', t: 'How are you settling in?', r: [['phil', 'I have a stall. I have a neighbour who is Korean and a neighbour who is Mexican and a landlord who is a *spreadsheet*. I have never been so happy.'], ['phil', 'But at night I look up. One moon. In the kingdom when I closed, I would say goodnight to both.'], ['kenji', 'You could say it twice.'], ['phil', '…My friend. You are wasted on violence.']] },
    { q: 'q9_feast', t: 'Did the King ever say sorry?', r: [['phil', 'He came to my counter in a hat. I said: what hat. He said: no hat. He asked for one falafel. ONE.'], ['phil', 'I said, half price for former monarchs. He left a tip the size of a throne. Then he washed the plate.']] },
  ],
  baba: [
    { q: 'q7b_paradox', t: 'Who do you play chess with?', r: [['baba', 'Gerald. He works at the bookshop. He did not vote for the republic and now he takes my bishops.'], ['baba', 'Also Charig. He moves before I have moved. It is not legal but it is usually correct.']] },
    { q: 'q8_apple', t: 'Any wisdom before the end?', r: [['baba', 'A hungry man is not healed by food. I know this because I sold him food for nine years.'], ['baba', 'He is healed by somebody saying "sit". Then he can eat.']] },
  ],
  tzatziki: [
    { q: 'q7b_paradox', t: 'What do you hear at the mall?', r: [['tzatziki', 'EVERYTHING, darling. The curly one at the game shop checks the door every day at twelve. He thinks nobody sees.'], ['tzatziki', 'The one in the purple hood walked up to Uncle\'s window four times and left four times. The fifth time his twin pushed him in. Then they played for six hours.'], ['tzatziki', 'And nobody will tell me about Quincy\'s brother. ME. I offered a woman a car.']] },
    { q: 'q8_apple', t: "What's the word on the manor?", r: [['tzatziki', 'He sent the kitchen staff home. He is cooking himself. For one. He has laid the table four times and taken it up again.']] },
  ],
  shawarma: [
    { q: 'q7b_paradox', t: 'Mall security, then.', r: [['shawarma', 'Yesterday a child returned a lost shoe. I saluted. His mother took a photograph. I have it in my hat.']] },
    { q: 'q8_apple', t: 'Will you march on the manor?', r: [['shawarma', 'I stood at that man\'s door for fifteen years. If I go, I go to hold it open. Somebody should, on the way out.']] },
  ],
  kian: [
    { q: 'q7b_paradox', t: 'How is Kioff?', r: [['kian', 'He works until he falls over and then he works lying down. So I take the chair away. He cannot work without the chair. He has not noticed it is me.'], ['kian', 'He asked me, if I had been him, would I have pushed? I said: I do not know. That is why I am nice to you.']] },
    { q: 'q8_apple', t: 'Do you miss your side?', r: [['kian', 'My grandmother is on that side. She is ninety and she said: go, go, somebody must fix the door, and take a coat.'], ['kian', 'So I will fix it. Then she will come through it, and then God help your farm, she will reorganise everything.']] },
    { q: 'q9_feast', t: 'Is the door finished?', r: [['kian', 'It has a handle on both sides. Yesterday she came. She looked at the farm, at Rickley, at the pots. She said "hm".'], ['kian', 'Then she and Granny Smith talked for five hours. They do not have a language in common. I am frightened.']] },
  ],
  granny: [
    { q: 'q8_apple', t: 'Earwhen came to see you?', r: [['granny', 'Stood at the gate with his hat in his hands, dear. Big as a shed. Said, "Is summer school still on?"'], ['granny', 'I said it is now. He\'s doing the windfalls. He laughs at the ladybirds.']] },
    { q: 'q9_feast', t: 'Does Allen still get a pie?', r: [['granny', 'Every Sunday. He brings the dish back. WASHED. I had to sit on the step.']] },
  ],
  mayor: [{ q: 'q8_apple', t: 'You can stop smiling now.', r: [['mayor', 'Can I? CAN I?'], ['mayor', '*The corners come down a little. Something creaks.*'], ['mayor', 'Oh, that is LOVELY. That has been nine YEARS. Don\'t tell the voters.']] }],
  pete: [{ q: 'q8_apple', t: 'How is barrel nine?', r: [['pete', "Quiet since the creamery shut. Then last night it said 'well done'. Clear as you like."], ['pete', "I don't know if it meant you or the cider. I said thank you for both."]] }],
  quincy: [
    { q: 'q8_apple', t: 'Earwhen surrendered.', r: [['quincy', 'I heard the giggle from here. It was the old one. The not-at-anybody one.'], ['quincy', "He sent me a card. It says 'sorry about the song'. Inside he'd crossed out a joke. You could see him cross it out. …I kept it."]] },
    { q: 'q9_feast', t: 'So that\'s the three of you again?', r: [['quincy', "Table four. Sundays. He cut it in three. I said, you measured that. He said, I always measured it."], ['quincy', 'My brother came by on the boat. They shook hands. Nobody said anything. Best day of my life.'], ['kenji', 'So what DID he—'], ['quincy', 'And you were doing so well.']] },
  ],
  theodore: [
    { q: 'q8_apple', t: 'Earwhen wants his sealant back.', r: [['theodore', 'I told him he could have it back in any shape he wanted. He thought about it all day.'], ['theodore', "He picked a duck. It's a good duck."]] },
    { q: 'q9_feast', t: 'Busy?', r: [['theodore', "Everybody wants a chair. Like, one more chair. Rickley ordered eleven. I said they're silicone. He said are they CHAIRS."]] },
  ],
};

/** Who is out visiting whom, and when. First match wins; quests that need somebody always win over this. */
export const TRIPS: { id: string; from: number; to: number; at: Pos; q: string; not?: string; f?: string }[] = [
  // lunch, at twelve, at last
  { id: 'allen', from: 11.5, to: 14, at: ['marketTables', 1.6, 0.6], q: 'q9_feast' },
  { id: 'charig', from: 11.5, to: 14, at: ['marketTables', -0.2, 0.6], q: 'q9_feast' },
  // game night
  { id: 'kioff', from: 14, to: 20, at: ['gameStore', -1.6, 3.2], q: 'q7b_paradox' },
  { id: 'kian', from: 15, to: 20, at: ['gameStore', 0.6, 4.4], q: 'q7b_paradox', f: 'kian.home' },
  { id: 'kingger', from: 15, to: 18, at: ['gameStore', 2.2, 2.6], q: 'q8_apple' },
  { id: 'trout', from: 11, to: 14, at: ['marketStage', 4, 3], q: 'q6_office' },
  // round each other's houses
  { id: 'kingger', from: 9, to: 12, at: ['ciderMill', -9, 5], q: 'q9_feast' },
  { id: 'rickley', from: 10, to: 13, at: ['herb', 4, 5], q: 'q9_feast' },
  { id: 'herb', from: 14, to: 19, at: ['rickley', 3.4, 2], q: 'q9_feast' },
  { id: 'phil', from: 17, to: 21, at: ['supper', -4.4, 2], q: 'q7b_paradox' },
  { id: 'granny', from: 14, to: 18, at: ['supper', 4.6, 1.6], q: 'q8_apple' },
  { id: 'quincy', from: 12, to: 15, at: ['theodore', -3, 5.6], q: 'q8_apple', f: 'quincy.in' },
  { id: 'theodore', from: 16, to: 19, at: ['marketTables', -4, -3], q: 'q9_feast', f: 'theodore.in' },
  { id: 'baba', from: 16, to: 20, at: ['gameStore', 3.2, -3.6], q: 'q7b_paradox' },
  { id: 'guppy', from: 18, to: 22, at: ['supper', -7, 6], q: 'q9_feast' },
];

/** Things overheard when two people are near each other. */
export const CHATS: { a: string; b: string; q: string; not?: string; l: Say[] }[] = [
  { a: 'rickley', b: 'kingger', q: 'q1_bacon', l: [['kingger', 'Rickley, the fence is conducting.'], ['rickley', "It's a FENCE."], ['kingger', 'Not any more.']] },
  { a: 'herb', b: 'eric', q: 'q3_path', l: [['eric', 'Did you send it?'], ['herb', "Send what?"], ['eric', 'The letter.'], ['herb', "…Goin' to redo the ending."]] },
  { a: 'herb', b: 'farsight', q: 'q3_path', l: [['farsight', 'Somebody approaches! Short! Pink! Armed!'], ['herb', "That's Kenji."], ['farsight', 'I said somebody, did I not?']] },
  { a: 'phil', b: 'tzatziki', q: 'q7b_paradox', l: [['phil', 'The health inspector gave me an A!'], ['tzatziki', 'Darling, I know. I told him about his wife.'], ['phil', 'WHAT about his wife?'], ['tzatziki', 'That she loves falafel.']] },
  { a: 'phil', b: 'tzatziki', q: 'q8_apple', l: [['tzatziki', 'The King is laying the table again.'], ['phil', 'How many places?'], ['tzatziki', 'One. Then two. Then one.'], ['phil', '…I will send a falafel. Anonymously. With my name on it.']] },
  { a: 'charig', b: 'kioff', q: 'q7b_paradox', l: [['kioff', 'I roll to open the door.'], ['charig', "It's already open."], ['kioff', 'I roll to CLOSE the door.'], ['charig', "You know what, I'm giving you that one."]] },
  { a: 'charig', b: 'kioff', q: 'q8_apple', l: [['charig', "You'll be fine. You just say it."], ['kioff', "What if he doesn't want it?"], ['charig', "Then we'll both be stood there. That's still better than last time."]] },
  { a: 'kioff', b: 'kian', q: 'q7b_paradox', l: [['kian', 'Have you eaten?'], ['kioff', 'I had a crisp.'], ['kian', 'A crisp is not a noun you can have one of. Sit.']] },
  { a: 'kioff', b: 'kian', q: 'q8_apple', l: [['kioff', 'How do you get up in the MORNING?'], ['kian', 'I go to bed in the night.'], ['kioff', "No, but what's the trick?"]] },
  { a: 'kian', b: 'charig', q: 'q7b_paradox', l: [['charig', 'Your turn. You have nine sheep.'], ['kian', 'Nine? My uncle had four hundred. I will not trade one sheep for one brick. This game is an insult to sheep.']] },
  { a: 'kingger', b: 'charig', q: 'q8_apple', l: [['kingger', 'I have calculated every outcome of this board.'], ['charig', "You're losing."], ['kingger', 'I have calculated that as well.']] },
  { a: 'charig', b: 'baba', q: 'q7b_paradox', l: [['baba', 'In my country we say: the patient man eats the warm bread.'], ['charig', 'In mine we say any percent.']] },
  { a: 'trout', b: 'shawarma', q: 'q7b_paradox', l: [['shawarma', 'Sir, you cannot have a bucket in the food court.'], ['trout', 'I am IN the bucket.'], ['shawarma', '…That is a different form. Carry on.']] },
  { a: 'quincy', b: 'theodore', q: 'q7b_paradox', l: [['theodore', "Three pieces?"], ['quincy', 'Three pieces.'], ['theodore', "…You want me to sit in one of the—"], ['quincy', "I'd like that, yeah."]] },
  { a: 'quincy', b: 'theodore', q: 'q8_apple', l: [['quincy', 'You never asked about my brother.'], ['theodore', "I figured he'd come up."], ['quincy', "You're the only one in this town who hasn't made the face."], ['theodore', "I can't make the face. It's the cheeks."]] },
  { a: 'rickley', b: 'phil', q: 'q7b_paradox', l: [['phil', 'You cook with NO spice? None?'], ['rickley', "There's salt."], ['phil', 'Where?'], ['rickley', 'In the cupboard.']] },
  { a: 'rickley', b: 'granny', q: 'q8_apple', l: [['granny', 'When did you last wash that hat?'], ['rickley', "It rains."]] },
  { a: 'rickley', b: 'herb', q: 'q9_feast', l: [['herb', "We borrowed the back of the barn."], ['rickley', "I noticed."], ['herb', 'We can bring it back.'], ['rickley', "Leave it. Gives me a view of the gate."]] },
  { a: 'allen', b: 'charig', q: 'q9_feast', l: [['charig', "It's twelve."], ['allen', "It's twelve."], ['charig', "You want the half with the pickle?"], ['allen', "YOU have the half with the pickle. I've had… I've had a lot of pickle."]] },
  { a: 'allen', b: 'charig', q: 'q9_feast', l: [['allen', 'I can stop whenever I want. Watch.'], ['allen', '…'], ['charig', 'You stopped!'], ['allen', 'I stopped! …Was that long enough? Can I start?']] },
  { a: 'allen', b: 'phil', q: 'q9_feast', l: [['allen', "I'd like one falafel, please, sir whom I have never met."], ['phil', 'Of course, Your Maj— customer.']] },
];

/** A call, a while after each chapter: word gets round. */
export const CALLS: Record<string, Say[]> = {
  q2_tusks: [['kingger', '*crackle* Testing. Testing. Is this the radio or the toaster?'], ['rickley', "It's the toaster."], ['kingger', 'Then why can I hear you?']],
  q3_path: [['herb', '*crackle* This is Herb. Guppy came by the camp. He knocked. On a tree. Then he waited to be asked in.'], ['herb', '…We gave him the good log.']],
  q4_upstream: [['rickley', '*crackle* Trout just called the house.'], ['kingger', 'Trout has a PHONE?'], ['rickley', "He rung to say the pig's good. Then he breathed a while. Then he hung up."]],
  q5_lag: [['charig', "*crackle* Kenji! It's Charig! I'm at Uncle's! I'm always at Uncle's! Come and lose at something!"], ['charig', "Also the phone said 'four percent' in its sleep. I think that's good."]],
  q6_office: [['kioff', '*crackle* So I rang Charig. First time since school.'], ['charig', '*crackle* He read me a changelog.'], ['kioff', 'I was NERVOUS.']],
  q7b_paradox: [['charig', "*crackle* Um. Kenji? There's a falafel man in the food court and he's CRYING at a banh mi."], ['kian', '*crackle* Yes. Sorry. That is ours.'], ['rickley', "How many people you bring home this time, Kenji?"], ['kian', 'About nine hundred.'], ['rickley', '…I got soup.']],
  s_quincy: [['charig', "*crackle* Is it true? You got QUINCY? Quincy's coming?"], ['charig', "I never laughed at the song. I want that on record. I hummed it once. I didn't know what it was ABOUT."]],
  s_silicone: [['kingger', '*crackle* Kenji. Why is there a silicone KEY in my lock?'], ['theodore', '*crackle* You said you lost yours.'], ['kingger', 'I said that in my HOUSE. ALONE.'], ['theodore', '…Thin walls. I can fix those.']],
  q8_apple: [['quincy', "*crackle* Heard the big guy's down. Did he laugh?"], ['kingger', 'He laughed. At the end it was quite a nice laugh.'], ['quincy', '…Yeah. It used to be.']],
  q9_feast: [['allen', '*crackle* Hello? Is this the farm? It\'s Allen. I am ringing AHEAD.'], ['rickley', 'What time ya comin\'?'], ['allen', 'Is… twelve all right?'], ['rickley', "Twelve's fine, son."]],
};

/** What they say on the road with you, each once; `r` keeps it for a place. */
export const CHATTER: Record<Pal, { r?: RegionId; l: Say[] }[]> = {
  charig: [
    { r: 'farm', l: [['charig', 'I used to sit on that fence. Allen had the post, I had the rail. He said the post was comfier. It was not. He just said that so I\'d have the rail.']] },
    { r: 'gened', l: [['charig', "Hallway B's in that building. I still walk round it. Adds forty seconds."]] },
    { r: 'arcade', l: [['charig', "See the chess set? I've beaten it. Not a person. The set."]] },
    { r: 'puyallup', l: [['charig', "That's his house? It's so… there's so much of it. There's only one light on."]] },
    { r: 'folkvalley', l: [['charig', 'I speedran this forest once. Guppy jumped out. We both screamed. He said "good time, though".']] },
    { r: 'troutlake', l: [['charig', 'Trout says I skip the breathing. I breathe! I just do it all at the start.']] },
    { l: [['charig', "You walk a lot of sub-optimal lines, you know that?"], ['kenji', 'I like the trees.'], ['charig', '…Yeah, okay. They are good trees.']] },
    { l: [['charig', "I've never done co-op with a real person in the same place as me. You're very high resolution."]] },
  ],
  trout: [
    { r: 'troutlake', l: [['trout', 'Breathe that in. Well. YOU breathe that in.']] },
    { r: 'arcade', l: [['trout', 'There is a tank in the seafood place. I looked at them. They looked at me. I bowed. I will return at night.']] },
    { r: 'farm', l: [['trout', 'The mud pit is a pond that believes in itself.']] },
    { r: 'gened', l: [['trout', 'I was a mascot here. They kept me in the trophy case. I won more than the football team.']] },
    { l: [['trout', 'Walk from the hip, pig. You are walking from the snout.']] },
    { l: [['kenji', 'Do your feet hurt?'], ['trout', 'I do not have FEET. I have COMMITMENT.']] },
  ],
  kingger: [
    { r: 'farm', l: [['kingger', 'From outside the lab looks terribly unsafe. Who approved that?']] },
    { r: 'puyallup', l: [['kingger', 'We are near the creamery. My pulse is… normal. NORMAL, Kenji! Write it down!']] },
    { r: 'arcade', l: [['kingger', 'A shop that sells only dice. Small machines for producing doubt. Magnificent.']] },
    { r: 'folkvalley', l: [['kingger', 'These trees are entirely unpowered. What are they FOR?']] },
    { r: 'gened', l: [['kingger', 'My old locker! Somebody has written KING NERD on it. …It was me. I was early.']] },
    { l: [['kingger', 'The sky is higher than I remembered. Has it always been this… unsecured?']] },
  ],
  kioff: [
    { r: 'farm', l: [['kioff', "Everything here casts a real shadow. Do you know how EXPENSIVE that is?"]] },
    { r: 'gened', l: [['kioff', "That's my window. The one that's still on. I should turn that off. It's been on since Tuesday. Of March."]] },
    { r: 'arcade', l: [['kioff', "Kian got me to go in Uncle's. There were PEOPLE. One of them passed me a biscuit. I don't know the protocol."]] },
    { r: 'backrooms', l: [['kioff', "Don't look back. It moves when you don't look. …It moves when you DO look, it's just embarrassed about it."]] },
    { r: 'puyallup', l: [['kioff', "He's up there, isn't he. Four seconds. I can count to four and it still makes me feel sick."]] },
    { l: [['kioff', 'Is that what wind is? I had it set way too low.']] },
  ],
  kian: [
    { r: 'farm', l: [['kian', "Rickley has given me a shovel. He did not say why. I understood completely."]] },
    { r: 'gened', l: [['kian', 'On my side this is the same building, but somebody planted figs.']] },
    { r: 'troutlake', l: [['kian', 'Water, and then mountains behind. Now THIS is a place. Only the tea is missing. Wait. No. I have tea.']] },
    { r: 'puyallup', l: [['kian', 'So this is where the King lives when he is not a king. It is a very tall house for somebody so close to the ground.']] },
    { r: 'backrooms', l: [['kian', 'I have hung eleven doors in here. I come back and they are somewhere else. But they are still doors.']] },
    { l: [['kian', "You are quiet. That's fine. In my village we had a man who was quiet for two years. Then he said 'the roof is leaking', and it was."]] },
  ],
  quincy: [
    { r: 'puyallup', l: [['quincy', "I know every bench in this town. He's eaten six of them."]] },
    { r: 'farm', l: [['quincy', "So you're the ones who told Allen no. He talked about it for a month. I think he was impressed."]] },
    { r: 'gened', l: [['quincy', "Table four was by that window. Good light. You could see who was coming. You could see if they were laughing."]] },
    { r: 'arcade', l: [['quincy', 'My brother used to love this place. Before. …They asked him to stop.'], ['kenji', 'Stop WHAT?'], ['quincy', 'Oh look, pierogi.']] },
    { l: [['kenji', "Was it illegal?"], ['quincy', 'It is NOW.']] },
    { l: [['quincy', "You're all right, you know. You ask, and then you let it go. Then you ask again. But you let it go in between."]] },
  ],
  theodore: [
    { r: 'puyallup', l: [['theodore', "That lamp post's mine. Bump it. …See?"]] },
    { r: 'farm', l: [['theodore', 'You could do that fence in an afternoon. It would never rot. It would just sort of… hum.']] },
    { r: 'arcade', l: [['theodore', "Everyone here makes one thing really well. I respect that. I make every thing, medium."]] },
    { r: 'folkvalley', l: [['theodore', 'I grew up in a tree like that. It was nice. Then I made a silicone tree. Then I had two trees and no friends.']] },
    { l: [['theodore', '*chewing*'], ['kenji', 'What are you eating?'], ['theodore', '…I thought it was gum.']] },
    { l: [['theodore', "You ever think, like, we're all just poured into something?"], ['kenji', '…'], ['theodore', 'Ahh.']] },
  ],
};

/** One supper per chapter, in order. Whoever isn't a friend yet is left out, and so are their lines. At most six round the table. */
export const SUPPERS: { q: string; who: Who[]; l: Say[] }[] = [
  { q: 'q2_tusks', who: ['rickley', 'kingger'], l: [
    ['rickley', "So. Here we are. Nineteen places and three of us sat down."],
    ['kingger', 'I could build sixteen dinner guests.'], ['rickley', 'Please do not build dinner guests.'],
    ['kenji', 'Why do we still set all the places?'],
    ['rickley', "'Cause takin' 'em away'd be a thing I did on purpose."],
    ['kingger', '…I shall pass the potatoes.'], ['rickley', 'Yeah. Pass the potatoes.'],
  ] },
  { q: 'q4_upstream', who: ['rickley', 'trout', 'kingger'], l: [
    ['trout', 'Thank you for the basin.'], ['rickley', "It's the good basin."],
    ['kingger', 'Last time the four of us were in a room I had a bin on my head.'], ['rickley', 'I threw that bin.'], ['kingger', 'It was a beautiful throw.'],
    ['kenji', 'What was the war FOR?'],
    ['trout', 'Honour.'], ['rickley', "Parkin'."], ['kingger', 'I was told there would be cake.'],
    ['rickley', "Allen was on our side, you know. First one over the top every time. He'd bring sandwiches to the OTHER side after. Said it wasn't fair they missed lunch."],
    ['trout', '…I had forgotten the sandwiches.'],
  ] },
  { q: 'q5_lag', who: ['rickley', 'charig', 'kingger', 'trout'], l: [
    ['charig', "You guys eat at SEVEN? I can't— sorry. It's fine. I'll just have some water."], ['kingger', 'You do not eat in the evening?'],
    ['charig', 'I only really get hungry at twelve. It\'s a thing. Anyway! Rickley! Nice forks!'],
    ['rickley', "You and Allen used to sit on my fence with one sandwich."],
    ['charig', "He had this little knife. He'd line it up for ages. Tongue out. I'd say just RIP it, man, and he'd go, 'No. It's got to be fair.'"],
    ['kenji', 'What happened to him?'],
    ['charig', "I don't know. One day he went round a corner in Hallway B, and he came back four seconds later and he was… bigger. And he didn't look at me."],
    ['trout', 'Four seconds is a long time underwater.'], ['charig', '…Yeah.'],
  ] },
  { q: 'q6_office', who: ['rickley', 'charig', 'kioff', 'kingger'], l: [
    ['kioff', "Is it okay if I sit at the end? By the door. Not for any reason."],
    ['rickley', "It's outdoors, son. It's all door."],
    ['charig', 'You came! You actually came!'], ['kioff', "You said there'd be a charger."],
    ['kenji', 'Kioff. Tell them. What you told me.'],
    ['kioff', "…I pushed him in. Allen. In the war. The wall was soft and it was funny. I counted to four and he walked back out and I thought, ha. And then I saw his face."],
    ['charig', 'I was there. I laughed too.'],
    ['rickley', "I was eatin' his crusts."],
    ['kingger', '…I logged it as a door malfunction.'],
    ['rickley', "Well. That's all of us, then. Eat up. We can be sorry and eat, folks do it all the time."],
  ] },
  { q: 'q7b_paradox', who: ['rickley', 'charig', 'kioff', 'kian', 'kingger', 'phil'], l: [
    ['phil', 'I brought falafel! I brought nine hundred falafel! I did not know how many is a supper!'],
    ['kian', 'Thank you for having us. I fixed your gate on the way in.'], ['rickley', "There wasn't nothin' wrong with— …oh, that's smooth."],
    ['kenji', "I have to tell you something. I saw where he went. I was in there with him."],
    ['kenji', "It was eleven years. He had one tray. He cut it in half every day, and he put half on the other plate, and he waited till the bell."],
    ['charig', 'Whose plate?'],
    ['kenji', '…Yours.'],
    ['sign', 'Nobody says anything. Charig looks at his plate. He cuts his falafel in half, and puts one half on the edge.'],
    ['kioff', "I'll go first. When we get there. I'll say it first."],
    ['kian', 'Then I will stand behind you. I am you. It will look very convincing.'],
    ['rickley', "That bell you brought back. It still ring?"], ['kenji', 'It rings twelve.'], ['rickley', "Then you hang on to that. That might be the only thing that man still hears."],
  ] },
  { q: 'q8_apple', who: ['rickley', 'kingger', 'quincy', 'charig', 'theodore', 'kian'], l: [
    ['kingger', 'I walked here. Through a FIELD. Something touched my ankle and it was GRASS.'],
    ['theodore', 'I made everybody spoons.'], ['rickley', 'Why does mine bend?'], ['theodore', "It's relaxed."],
    ['charig', 'Quincy. Hi. I never— the song, I never—'], ['quincy', "You hummed it."], ['charig', 'I hummed it ONCE.'], ['quincy', "…It's all right. It's catchy. That's what was so bad about it."],
    ['kenji', 'So tomorrow, or whenever. The manor.'],
    ['rickley', "I hated that man for a long time. It was easy. It kept me warm."],
    ['kian', 'And now?'], ['rickley', "Now I gotta go up there and be annoyed at a hungry kid in a big coat. Ain't near as warm."],
    ['kingger', 'Survival odds: 62 per cent.'], ['rickley', "You always say that."], ['kingger', 'Yes.'],
    ['rickley', 'Get some sleep. All of ya. And somebody set one more place.'],
  ] },
  { q: 'q9_feast', who: ['rickley', 'herb', 'charig', 'allen', 'quincy', 'kioff'], l: [
    ['allen', "I brought a dish. It's… I made it. I didn't eat any. Well. I checked it."],
    ['rickley', "Sit down, Hwang. That's your chair. Theodore made it, it bends."],
    ['herb', 'Evenin\', Allen.'], ['allen', '…You were delicious. I mean. You LOOKED— I\'m sorry about the barn.'], ['herb', "*sniff* You don't smell empty no more."],
    ['kioff', 'Is it weird if I sit here?'], ['allen', "It's weird if you sit by the door. Come in."],
    ['quincy', "Who's cutting?"],
    ['sign', 'Everyone looks at Allen. He takes out a very small knife. He counts the plates. He counts them again.'],
    ['allen', "…There's seven of us. I've never done seven."], ['charig', "Take your time. It doesn't have to be fast."],
    ['rickley', 'Did Charig just say—'], ['charig', 'I KNOW what I said.'],
    ['sign', 'It takes him eleven minutes. Every piece is exactly the same.'],
    ['rickley', 'Borpse Bry Sisters. Heh. Gonna need a bigger sign.'],
  ] },
];
