/** The nine main quests, all from Rickley. */
import * as THREE from 'three';
import { ANCHORS } from '../core/layout';
import { alliesOn } from './allies';
import { enterBackrooms, leaveBackrooms } from './backrooms';
import { G, actor, cine, flag, later, questDone, setFlag, sfx, sitOn, xpFor, type Shot } from './core';
import type { QuestDef } from './defs';
import { king } from './kebab';
import { PARADOX, WAY_IN } from './paradox';
import { start } from './engine';
import { timing } from './minigames';

const PI = Math.PI;
const give = (id: string, n = 1) => () => { G.ctx.arsenal.addItem(id, n); };
const mod = (id: string) => () => { G.ctx.arsenal.addMod(id); };
/** Move the clock on without the player waiting for it. */
const dusk = async () => { await G.ctx.ui.fade(true, 0.6); G.ctx.gfx.setHour(21); await G.ctx.ui.fade(false, 0.8); };

/** The story so far, for a brand-new game. */
export async function opening(): Promise<void> {
  const { gfx } = G.ctx;
  gfx.setHour(6.3);
  const allen = actor('allen', ['farmGateS', 0, 34], PI, 'walk');
  const bot = actor('allen', ['farmGateS', 0, 6], PI, 'taunt');
  bot.root.visible = false;
  let t = 0;
  const up = allen.update.bind(allen);
  allen.update = (dt) => { t += dt; if (t < 14) allen.root.position.z -= dt * 1.5; up(dt); };
  G.ctx.ui.toast('The Borpse Bry Sisters', 'Space skips · E next line', '🐷');
  await cine([
    { at: 'start', yaw: PI, from: [26, 17, -62], to: [14, 11, -40], look: [0, 2, 10], sec: 5.5, say: ['rickley', 'There used to be nineteen pigs on this farm.'] },
    { at: 'farmGateS', yaw: 0, from: [3.4, 1.1, 1], to: [2.2, 1.5, 3], look: [0, 1.3, 30], sec: 6.5, say: ['rickley', 'Then a fella came through that gate with a bib, a bottomless appetite and absolutely no manners.'] },
    { at: 'farmGateS', yaw: 0, from: [-1.6, 1.3, 8], to: [-1, 1.5, 6.5], look: [0, 1.5, 24], sec: 4, say: ['allen', "Just looking. Don't mind me. Is that one spoken for?"] },
    { at: 'hogPen', yaw: 0.6, from: [5, 2.2, 7], to: [3.4, 1.7, 5], look: [0, 0.4, 0], sec: 4.2, say: ['rickley', 'Next mornin\' there was one pig. And a note. Note said "could use salt".'] },
    { at: 'start', yaw: PI, from: [1.1, 0.9, 3.4], to: [0.6, 1.1, 2.5], look: [0, 0.95, 0], sec: 4.2, say: ['rickley', "That one's Kenji. He's family."] },
    { at: 'kingger', from: [1.5, 1.7, 3.2], to: [1.0, 1.65, 2.6], look: [0, 1.5, 0], sec: 5, say: ['kingger', 'Movement at the south gate. My sensors are very reliable. One of them is a goose.'] },
    { at: 'start', yaw: PI, from: [-1.6, 2.1, -3.8], to: [-1.1, 1.9, -3.2], look: [0, 1.2, 6], sec: 4.4, say: ['rickley', "KENJI! Up! They're doin' it at DAWN now! Who raids at DAWN?"] },
  ], [allen, bot]);
}

const allenShot = (from: [number, number, number], to: [number, number, number], say: Shot['say'], o: Partial<Shot> = {}): Shot => ({ at: 'farmGateS', yaw: PI, from, to, look: [0, 1.6, 0], sec: 3, say, ...o });

export const MAIN: QuestDef[] = [
  /* ═════════════════ 1 ═════════════════ */
  {
    id: 'q1_bacon', title: 'Bacon at Dawn', giver: 'rickley', region: 'farm', kind: 'main', level: 1,
    desc: "Allen's kitchen robots have turned up at the farm before breakfast. Rickley would like them not to have breakfast.",
    offer: [['rickley', "Kenji. Good, you're vertical. There's robots at the south gate and they brought CHARCOAL."]],
    hint: "Robots, then Kingger, then whatever's left. Simple day.",
    stages: [
      { o: [{ t: 'talk', npc: 'rickley', text: 'Talk to Rickley by the board', s: [
        ['rickley', "There he is. Listen. Three of them Hwang cookin' robots just set up by the south gate. They got tongs."],
        ['rickley', "I asked 'em polite to leave. One of 'em gave me a ticket. I'm number four, Kenji."],
        { ask: ['rickley', "So go on down there and un-cook 'em."], o: [
          { t: 'What if they cook me?', r: [['rickley', "Then you'll be cooked. So don't."]] },
          { t: 'Number four out of what?', r: [['rickley', "That's what WORRIES me."]] },
          { t: '(crack trotters)', r: [['rickley', "That's the sound of a boy who ate his slop."]] },
        ] },
      ] }] },
      { say: [['rickley', "South gate! Follow the smell of somebody else's barbecue!"]],
        o: [{ t: 'kill', text: 'Scrap the grillbots at the south gate', camps: [{ at: ['farmGateS', 0, 10], g: [['grillbot', 3]], r: 5, say: ['grillbot', 'PLEASE STAND STILL. YOU ARE NUMBER ONE.'] }] }] },
      { say: [['kingger', 'They have set fire to three hay bales! Hay is mostly fire already! It just needs encouragement!']],
        o: [{ t: 'use', text: 'Stamp out the burning hay', verb: 'Stamp it out', hold: 1.4, prop: 'fire', sfx: 'fizzle', spots: [['mudPit', -6, 6], ['hogPen', 9, 6], ['dinnerBell', 8, 24]], say: [['kenji', 'Ow. Ow. Warm. Ow.'], ['rickley', "That was the good hay! That was the SUNDAY hay!"], ['kingger', 'All fires out. Kenji is 4% crispier.']] }] },
      { o: [{ t: 'talk', npc: 'kingger', text: 'See Kingger at the lab', s: [
        ['kingger', 'Test subject K! You are alive. I had you at 58%.'],
        ['kingger', 'Those were scouts. Scouts come before a brigade, and a brigade comes before gravy. You need a crash course and we have about four minutes.'],
        { ask: ['kingger', 'What do you know about fighting?'], o: [
          { t: 'Hit them until they stop.', r: [['kingger', 'Correct! That is the whole of chapter one. Chapters two to nineteen are about not being hit back.']] },
          { t: 'Nothing. I am a pig.', r: [['kingger', 'You are a pig with two hundred pounds of forward momentum. Newton would weep.']] },
        ] },
        ['kingger', 'Training yard, south-east corner. Jump about. Hit the dummy. Shoot the dummy. Apologise to nobody.'],
      ] }] },
      { say: [['kingger', 'Dodge through things, not away from them. Away is where the second one is standing.']],
        o: [
          { t: 'do', ev: 'dodge', n: 2, text: 'Dodge', at: 'trainingYard', r: 40 },
          { t: 'do', ev: 'bulletJump', n: 1, text: 'Bullet jump (slide, then jump)', at: 'trainingYard', r: 40 },
          { t: 'do', ev: 'heavy', n: 2, text: 'Land the trotter: heavy attacks', at: 'trainingYard', r: 40 },
          { t: 'do', ev: 'ranged', n: 3, text: 'Fire your ranged weapon', at: 'trainingYard', r: 40 },
        ] },
      { o: [{ t: 'talk', npc: 'kingger', text: 'Report to Kingger', s: [
        ['kingger', 'Adequate! That is my highest grade. My mother got "adequate".'],
        ['kingger', "Now, the second wave appears to be heading for— oh. Oh no. Rickley left a PIE on the windowsill."],
        ['kenji', 'What kind?'],
        ['kingger', 'KENJI.'],
      ] }] },
      { say: [['rickley', 'They can have the barn! They can have the FIELDS! They ain\'t havin\' that PIE!']],
        o: [{ t: 'defend', text: 'Protect the pie at the farmhouse', at: ['farmhouse', 0, 9], r: 20, secs: 70, hp: 50, label: 'Pie', waves: [[['grillbot', 2]], [['grillbot', 2], ['spitter', 1]], [['grillbot', 3], ['spitter', 1]]] }] },
      { say: [['kingger', 'Large signal, north gate. It is wearing a bow tie. I do not like that it is wearing a bow tie.']],
        o: [{ t: 'kill', text: 'Send back the Head Waiter at the north gate', camps: [{ at: ['farmGateN', 0, -6], g: [['tenderizer', 1], ['grillbot', 2]], elite: false, r: 5, say: ['grillbot', 'HEAD WAITER UNIT: GOOD MORNING. ARE WE READY TO ORDER.'] }] }] },
      { o: [{ t: 'use', text: "Read what the Head Waiter's printer spat out", verb: 'Tear off the receipt', prop: 'page', spots: [['farmGateN', 2, 0]], sfx: 'page', say: [['kenji', '"One pig. Medium rare. Table for one. Signed, A.B.H." …He put me on a RECEIPT.']] }] },
    ],
    ready: [
      ['rickley', 'Lemme see. …"One pig. Medium rare."'],
      ['rickley', "'Table for one.' Huh."],
      ['rickley', "That ain't a raid, Kenji. That's an ORDER. He's put an order in for ya. Like a… like a BAGUETTE."],
      ['kingger', 'Statistically, the follow-up visit is when they bring the sides.'],
      ['rickley', "Then we get ready. Here. Been in the barn since my granddad. He used it on hay and one tax man."],
      ['rickley', 'Come see me when you catch your breath. We got work to do.'],
    ],
    reward: { xp: xpFor(1, 1.6), truffles: 120, gear: ['pitchfork'], items: { potion: 3, slop: 30 } },
  },

  /* ═════════════════ 2 ═════════════════ */
  {
    id: 'q2_tusks', title: 'Tusks Out', giver: 'rickley', region: 'farm', kind: 'main', level: 3, req: { done: ['q1_bacon'] },
    desc: 'If Allen has placed an order, the farm had better be out of stock. Kingger has gear mods. Rickley has a list of robots and a price per robot.',
    offer: [
      ['rickley', "Here's how I see it. He's got robots, a mansion and a fork the size of a canoe. We got a pig, a goose and Kingger."],
      ['rickley', "So we make the pig better. No offence to the goose."],
      ['rickley', 'Kingger\'s been buildin\' little gizmos to bolt on ya. Then I want you to go find wherever them robots is comin\' from and turn it off. Hard.'],
    ],
    yes: 'Bolt away.', hint: "Kingger's gizmos first. Then the field kitchen up north. Then come see me 'bout money.",
    stages: [
      { o: [{ t: 'talk', npc: 'kingger', text: 'Get fitted by Kingger', s: [
        ['kingger', 'Behold: MODS. Small, powerful and only slightly damp. Each one slots into your gear and does something excellent.'],
        ['kingger', 'Every mod drains capacity. Your gear has a limit. Exceed it and, well, you cannot. I installed a polite refusal.'],
        ['kenji', 'What did you install before that?'],
        ['kingger', 'A crater.'],
        mod('heavy_hoof'),
        ['kingger', 'This is Heavy Hoof. Open your arsenal, pick your tusks, put it in a slot. Then bring me scrap. Robots are full of it, in both senses.'],
      ] }] },
      { o: [{ t: 'do', ev: 'modInstall', n: 1, text: 'Install a mod in your arsenal' }, { t: 'have', item: 'scrap', n: 6, text: 'Collect scrap from kitchen robots' }] },
      { o: [{ t: 'talk', npc: 'kingger', text: 'Show Kingger the scrap', s: [
        ['kingger', 'Ooh. Ooh! Look at this hinge. This is from a pancake unit.'],
        ['kingger', 'It has a return address. "Field Kitchen Seven, two hundred paces north". Allen has been cooking on our DOORSTEP.'],
        ['kingger', 'There will be three stoves. If you overfill the grease traps they will… I believe the technical term is "whoomph".'],
      ] }] },
      { say: [['kingger', 'Two hundred paces north. I measured with Rickley. He takes very small paces when he is cross.']],
        o: [
          { t: 'kill', text: 'Clear Field Kitchen Seven', camps: [{ at: [50, -190], g: [['grillbot', 3], ['spitter', 2]], r: 12, say: ['grillbot', 'KITCHEN IS CLOSED TO THE PUBLIC. AND TO PORK. PORK ENTERS VIA THE HATCH.'] }] },
          { t: 'use', text: 'Overfill the stoves', verb: 'Overfill the grease trap', hold: 2, prop: 'stove', sfx: 'explosion', spots: [[44, -184], [58, -186], [50, -199]], on: (i) => { const p = [[44, -184], [58, -186], [50, -199]][i]; later(0.3, () => G.ctx.vfx.explosion(G.ctx.world.ground(p[0], p[1]), 4, 0xff7a20)); }, say: [['kenji', 'Whoomph.'], ['kenji', 'WHOOMPH.'], ['kingger', 'I felt that one in the LAB! Magnificent!']] },
        ] },
      { o: [{ t: 'use', text: 'Search the catering crate', verb: 'Open the catering crate', hold: 1, prop: 'crate', spots: [[53, -193]], sfx: 'page', say: [['kenji', '"Grand Feast. Course one: the last pig. Course two: everything else. Dessert: TBC." He hasn\'t even picked a DESSERT.']] }] },
      { o: [{ t: 'talk', npc: 'rickley', text: 'Take the menu to Rickley', s: [
        ['rickley', '"Everything else"? That\'s where I KEEP everything!'],
        ['rickley', "Right. Well. If you're gonna be out there bustin' robots regardless, you might as well get paid. See that board?"],
        ['rickley', "Folks all over the valley pin their troubles on it. You fix the trouble, I give you the truffles, I keep a small percentage for the pin."],
        ['rickley', "Take one. Any one. I'll still be here, squintin'."],
      ] }] },
      { o: [{ t: 'do', ev: 'bounty', n: 1, text: 'Complete a bounty from the board', at: 'bountyBoard', r: 1e6 }] },
      { in: async () => {
        const a = actor('allen', ['farmGateS', 0, 4], PI, 'idle');
        sfx('bell');
        await cine([
          { at: 'rickley', from: [1.2, 1.7, 2.6], look: [0, 1.6, 0], sec: 3, say: ['rickley', "Somebody's leanin' on the bell. Kenji, did you order anythin'?"] },
          allenShot([5, 0.5, 9], [3, 0.6, 6], ['allen', 'Hello. I had a reservation. Table for one. Medium rare.'], { sec: 4.5 }),
          allenShot([-1.2, 1.7, 2.6], [-0.9, 1.75, 2.1], ['allen', 'There he is. Look at him. Crispy outside, tender inside. Does he come with rice?'], { fov: 34 }),
          { at: 'rickley', from: [-1.1, 1.6, 2.1], look: [0, 1.6, 0], sec: 3.4, say: ['rickley', "We're CLOSED, Allen."] },
          allenShot([1.4, 1.5, 2.4], [1.0, 1.6, 1.9], ['allen', "Then I'll wait. I brought… *snaps fingers* …starters."], { fov: 36, on: () => a.play('taunt') }),
        ], [a]);
      },
        o: [{ t: 'defend', text: "Hold the yard against Allen's starters", at: 'dinnerBell', r: 26, secs: 90, hp: 90, label: 'Farmyard', waves: [[['grillbot', 4]], [['grillbot', 2], ['spitter', 2]], [['skewerhound', 3]], [['tenderizer', 1], ['grillbot', 3]]] }] },
      { in: async () => {
        const a = actor('allen', ['farmGateS', 0, 2], PI, 'eat');
        await cine([
          allenShot([2, 1.2, 4], [1.5, 1.4, 3.2], ['allen', '*chewing* Mm? Oh, you won. I had the mailbox.'], { sec: 3.6 }),
          allenShot([-1.3, 1.6, 2.2], [-1, 1.7, 1.9], ['allen', 'It was fine. It was a little… "Dear Sir or Madam".'], { fov: 36 }),
          allenShot([0, 1.9, 7], [0, 2.4, 11], ['allen', "I'm in Puyallup. Big house. You can't miss it, I have been eating the ones around it. Come by, little char siu. Bring a lemon."], { sec: 5.5 }),
        ], [a]);
      }, o: [] },
    ],
    ready: [
      ['rickley', "He ate the mailbox. He ate the FLAG on the mailbox."],
      ['rickley', "I seen you fight, Kenji, and you're good. But I watched him while you did it. He weren't even lookin'. He was lookin' at the silo like it was a breadstick."],
      ['rickley', "You can't just hit a fella like that. He don't get tired. He gets PECKISH."],
      ['kingger', 'My models agree. Force alone: 11%. However! My night microphones picked up something in Folk Valley. A hog. Singing. About "a meal to fill the one who can\'t be filled".'],
      ['rickley', 'A hog? Out there? …Ain\'t no hogs left, Kingger.'],
      ['kingger', 'The microphone is very sure. That one is not a goose.'],
    ],
    reward: { xp: xpFor(3, 1.8), truffles: 200, gear: ['corncannon'], mods: ['hearty_trough'], items: { slop: 60 } },
  },

  /* ═════════════════ 3 ═════════════════ */
  {
    id: 'q3_path', title: 'The Path', giver: 'rickley', region: 'folkvalley', kind: 'main', level: 5, req: { done: ['q2_tusks'] },
    desc: 'Something in Folk Valley is singing about a meal that could fill Allen Hwang. Something else in Folk Valley would like you to keep off its path.',
    offer: [
      ['rickley', "West gate, over the river, into the trees. Find whatever's singin' and get the recipe."],
      ['rickley', "And Kenji, them woods ain't right. There's a fella lives on the path. Don't ask me what kinda fella. Nobody's ever stayed for the second look."],
    ],
    yes: 'Trees. Singing. Fella.', hint: "West gate, over the river. Follow the lantern, not the other lights.",
    stages: [
      { o: [{ t: 'goto', text: 'Follow the road west into Folk Valley', at: 'herb', r: 22 }] },
      { say: [['herb', '♪ …there once was a belly no banquet could fill… ♪']],
        o: [{ t: 'talk', npc: 'herb', text: 'Talk to the singing hog', s: [
          ['herb', '♪ …no banquet could— ♪ AAAH! Oh. A pig. Small. Smells like Rickley\'s place.'],
          ['kenji', "You're a hog."],
          ['herb', "I'm *Herb*. Truffles, lanterns, light folklore. You've come about the song. They always come about the song. Well. You're the first. But I've practised sayin' it."],
          ['herb', 'It\'s the Ballad of the Tofu of Satisfaction. One meal, made right, that\'d fill a body no matter how hungry. Three sacred ingredients. Ancient.'],
          { ask: ['herb', "Trouble is, it's long, and we each learned one bit."], o: [
            { t: 'Who is "we"?', r: [['herb', 'The boys. Eric by the fire. Farsight, on lookout, lookin\' out the wrong way. Marin\'s at the old camp, he thinks it\'s a reef. And emulsifiedhorsemeat\'s by the hollow stump. That\'s his name. Don\'t.']] },
            { t: 'You split a SONG?', r: [['herb', 'For security! If one of us got caught they\'d only get a quarter of a tune!']] },
          ] },
          ['herb', 'Get the lines off the lads and I\'ll string it together.'],
        ] }] },
      { o: [
        { t: 'talk', npc: 'eric', text: "Get Eric's line", s: [['eric', "The song? Oh, sure. I'm the opener. Ahem."], ['eric', '♪ There once was a belly no banquet could fill, it ate up the valley and started the hill. ♪'], ['eric', "That's it. That's me done for the year."]] },
        { t: 'talk', npc: 'farsight', text: "Get Farsight's line", s: [['farsight', 'HALT. Oh, a talking shrub. Good evening.'], ['kenji', 'I need your bit of the song.'], ['farsight', '♪ So press ye the silk where the still waters sleep— ♪ It is about a lake. I can see that lake from here!'], ['kenji', "That's a puddle."], ['farsight', 'It is a VERY still puddle.']] },
        { t: 'talk', npc: 'marin', text: "Get Marin's line", s: [['marin', 'Shh. You\'ll wake the eels.'], ['marin', '♪ And draw ye the black from the yellow and deep— ♪ Sea shanty, that. About squid, I reckon.'], ['kenji', 'Yellow and deep?'], ['marin', 'Never did meet a yellow squid. Gives you chills.']] },
        { t: 'talk', npc: 'horse', text: "Get emulsifiedhorsemeat's line", s: [['horse', "If I sing it, will you call me something else?"], ['kenji', 'Like what?'], ['horse', '…Steve?'], ['kenji', 'Please, Steve.'], ['horse', '*sniff* ♪ And spice by the hundred, from under a crown! ♪ Nobody has ever said please to me. Or Steve.']] },
      ] },
      { o: [{ t: 'talk', npc: 'herb', text: 'Bring the lines back to Herb', s: [
        ['herb', "♪ Silk from still waters, black from the yellow, spice from a crown… ♪ That's the lot! That's the whole shoppin' list!"],
        ['herb', "And then there's the last line. Nobody's got the last line. I always just hum it. It goes '♪ and then hmm-hm *sit down* ♪'."],
        ['kenji', '"Sit down"?'],
        ['herb', "I assume you'd be sat down for a meal. Didn't seem worth writin'."],
        ['herb', "There's more, though. There's a box at the end of the path. The fella guards it. I've smelled it: old bread, old paper, and *him*. Hwang. From when he was small."],
        ['herb', "We can't go near in the dark without a proper flame. Ask the witch, up in the Deepwood. She's a chicken. Be normal about it."],
      ] }] },
      { o: [{ t: 'talk', npc: 'witch', text: 'Visit evilwitchwhoisachicken in the Deepwood', s: [
        ['witch', 'BAWK! WHO DARES— oh it is thee. I saw thee in the soup. Thou wast shorter in the soup.'],
        ['kenji', 'Herb needs a lantern flame that works on the path fella.'],
        ['witch', 'True-Flame! Simple! Four red caps from the ring, and something must be DEFEATED nearby, it gives the broth body.'],
        ['witch', "The mushrooms here walk about. That is… let us say that is not my fault. Let us say that FIRST."],
      ] }] },
      { o: [
        { t: 'use', text: 'Pick red caps in the Deepwood', verb: 'Pick the red cap', prop: 'mushroom', search: true, spots: [['deepwood', 14, 9], ['deepwood', -16, 12], ['deepwood', 11, -17], ['deepwood', -9, -19]], say: [['kenji', "It said 'ow'. Very quietly."]] },
        { t: 'kill', text: 'Defeat mushlings near the ring', camps: [{ at: ['deepwood', 24, 20], g: [['mushling', 5]], r: 7 }] },
      ] },
      { o: [{ t: 'talk', npc: 'witch', text: 'Take the caps to the witch', s: [
        ['witch', 'In they go. Plop. Plop. Plop. Cluck thrice. One of us must cluck thrice. I shall do it. Cluck. Cluck. …Thou do the last one.'],
        ['kenji', '…cluck.'],
        ['witch', 'It did not need the clucks. I just like thee. HERE. True-Flame. It shows a thing as it is. Do not look in a mirror with it, thou art not ready.'],
        give('potion', 2),
      ] }] },
      { in: dusk, say: [['herb', "Took your time, it's gone dark. Right. Got the flame? Then stay close, and if I scream, that's just me screamin'."]],
        o: [{ t: 'escort', who: 'herb', text: 'Walk the path with Herb', speed: 3.3, path: ['herb', [-360, -60], [-390, -70], [-412, -65], [-432, -61], [-456, -68], [-480, -75], [-505, -72], [-530, -70]],
          chat: [['herb', 'See them little lights? No you don\'t.'], ['herb', "Somebody's been rakin' this. Who rakes a path in a forest?"], ['herb', '*sniff* Lake water. Waders. And… lonely? Can you smell lonely? I can smell lonely.'], ['herb', "I'll wait here. Somebody's got to hold the… the being here."]],
          ambush: [{ i: 3, g: [['mushling', 3]] }, { i: 6, g: [['guppyling', 3]] }] }] },
      { say: [['guppy', '…my path… my path… my path…']],
        o: [{ t: 'boss', kind: 'boss_pathguppy', arena: 'guppyEnd', lv: 6, text: 'Face whatever lives at the end of the path',
          intro: () => [
            { at: 'guppyEnd', from: [0, 2.2, 15], to: [0, 1.5, 7], look: [0, 1.2, 0], sec: 4.5, say: ['kenji', 'Hello? We just want to look at a box.'] },
            { at: 'guppyEnd', from: [0.2, 1.5, 1.6], to: [0, 1.55, 1.1], look: [0, 1.5, 0], sec: 1.6, fov: 70, say: ['guppy', 'STAY OFF MY PATH!!'], on: () => { sfx('scream'); G.ctx.vfx.shake(0.8, 0.6); } },
          ],
          taunts: [['guppy', 'I RAKED this!'], ['guppy', 'Nobody walks here! Nobody walks here WITH ANYBODY!'], ['guppy', 'You brought a FRIEND? You brought a friend to MY path?!']] }] },
      { in: () => setFlag('guppy.calm'),
        o: [{ t: 'talk', npc: 'guppy', text: 'Talk to Path Guppy', s: [
          ['guppy', "Ow. All right. ALL RIGHT. You can… *sniff* …you can be on the path."],
          ['kenji', 'Do I know you?'],
          ['guppy', 'AL side. Hallway A. I sat behind you for three YEARS, Kenji. I was the one in the waders.'],
          ['guppy', 'After the war you all went and started a farm. I had directions. I got a bit lost. Then I got a lot proud.'],
          { ask: ['guppy', 'The box? It\'s Allen\'s. From the lab.'], o: [
            { t: 'Why are you guarding it?', r: [['guppy', "Because it's the only thing he ever had that he didn't eat. I figured that had to mean something."]] },
            { t: "What's in it?", r: [['guppy', "It's a lunchbox. I've never opened it. It's not my lunch."]] },
          ] },
          ['sign', 'Inside: two compartments. One says ALLEN. The other says CHARIG. Both are empty, and very, very clean. Under the lid, half a torn page: "TOFU OF SATISFACTION, v2. Full recipe on C\'s phone."'],
          ['guppy', 'Two compartments. Huh. I always thought it was just a big one.'],
        ] }] },
    ],
    ready: [
      ['rickley', 'A lunchbox. With two sides.'],
      ['rickley', "…Well I don't like that. I don't like that at all. I was all set to just hate the fella."],
      ['kingger', 'Three ingredients, then. "Silk from still waters": Trout Lake. "Black from the yellow": unknown, unpleasant. "Spice from under a crown": oh dear.'],
      ['rickley', "One at a time. There's a fish down at that lake I owe an apology. We called him 'bait' through the whole war."],
      ['rickley', "And Kenji. That hog. With the lantern. Did he… he look well?"],
      ['kenji', 'He looked well.'],
      ['rickley', "Good. That's good. Dust in my eye. Git."],
    ],
    reward: { xp: xpFor(5, 1.9), truffles: 300, mods: ['chili_rub', 'quick_trotters'], items: { supercharger: 1, slop: 90, potion: 3 } },
  },

  /* ═════════════════ 4 ═════════════════ */
  {
    id: 'q4_upstream', title: 'Upstream', giver: 'rickley', region: 'troutlake', kind: 'main', level: 8, req: { done: ['q3_path'] },
    desc: 'The first ingredient rests on the isle in Trout Lake. Only a belt-holder may row out, and the belts belong to a trout.',
    offer: [
      ['rickley', 'South-west road, down to the water. Feller you want is called Trout. Don\'t stare. He\'s a trout.'],
      ['rickley', "He was Gen Ed. Took out four of us in Hallway B from inside a bucket. So be respectful, and don't say 'bait'."],
    ],
    hint: "Be respectful. Do what the fish says. Don't say 'bait'.",
    stages: [
      { o: [{ t: 'talk', npc: 'trout', text: 'Find Trout at the Upstream Dojo', s: [
        ['trout', "So. Rickley's pig. Your footwork came round that corner two seconds before you did."],
        ['trout', "You want the Silken Tofu. It's been pressed out on that isle for a hundred years by nothing but the weight of the lake's patience."],
        ['kenji', "It's for Allen."],
        ['trout', 'The lemon man? *long pause* Interesting.'],
        ['trout', "Only a black belt rows out. Three trials. Fist, Foot and Nothing."],
        ['kenji', "What's 'Nothing'?"],
        ['trout', 'Everyone asks that. Everyone fails that.'],
      ] }] },
      { say: [['trout', 'Trial of the Fist! Show me the three forms, on the sand by the dojo. One move straight after the other. Dawdle and you start the form again.']],
        o: [{ t: 'seq', text: 'Perform the three forms at the dojo', at: 'dojo', r: 24, seqs: ['LLH', 'LDL', 'JS'], names: ['The Falling Ham (light, light, heavy)', 'The Slippery Customer (light, dodge, light)', 'Belly of the Beast (jump, then slam)'] }] },
      { say: [['trout', 'Trial of the Foot! Round the shore. The current does not wait and neither does my lunch.']],
        o: [{ t: 'race', text: 'Run the shore before the current', verb: 'Start the shore run', secs: 62, lose: ['trout', 'The river got there first! It always does! AGAIN!'], pts: [[-262, 352], [-258, 385], [-260, 412], [-278, 440], [-305, 458], [-278, 440], [-260, 412], [-258, 385], [-262, 352]] }] },
      { say: [['trout', 'Trial of Nothing. Stand in the ring. Do… nothing. That is the trial.']],
        o: [{ t: 'still', text: 'Do nothing', at: ['trout', 6, -3], r: 2.4, secs: 26, chat: [
          ['trout', 'Good. Empty the mind. In your case, tip it slightly.'], ['trout', "Your nose itches. …It didn't until I said it."], ['trout', 'There is a wasp. There is definitely a wasp.'], ['trout', 'Rickley once lasted nine seconds. He said the lake was "lookin\' at him".'], ['trout', "…I'm going to eat a sandwich. Right here. Where you can smell it. Mmm. Crusts."], ['trout', '…Huh. Nobody\'s ever got this far. I don\'t have any more material.']] }] },
      { o: [{ t: 'talk', npc: 'trout', text: 'Hear the verdict', s: [
        ['trout', "Fist: adequate. Foot: damp. Nothing: *exquisite*. I have never seen anyone do less."],
        ['trout', 'Kneel for your b— wait. Do you smell that?'],
        ['kenji', 'Lemon.'],
        ['trout', 'Lemon. And BUTTER. It\'s the Fish Course. He said he\'d send someone. ON YOUR FEET, PIG!'],
      ] }] },
      { o: [{ t: 'defend', text: 'Defend the dojo from the Fish Course', at: 'dojo', r: 24, secs: 85, hp: 80, label: 'Dojo', waves: [[['skewerhound', 3], ['grillbot', 1]], [['spitter', 3]], [['skewerhound', 3], ['bomber', 1]], [['tenderizer', 1], ['spitter', 2]]] }] },
      { say: [['trout', "That's the sous-chef by the reeds! Big hammer, tiny hat! Nobody sous-chefs ME!"]],
        o: [{ t: 'kill', text: 'Fold the Sous-Chef de Poisson', camps: [{ at: [-262, 412], g: [['tenderizer', 1]], elite: true, r: 4 }, { at: [-264, 420], g: [['spitter', 2]], r: 5 }] }] },
      { o: [{ t: 'talk', npc: 'trout', text: 'Receive your belt', s: [
        ['trout', "You stood for a fish. Nobody's stood for a fish since… well. I don't have knees, so I'll just say it. Thank you."],
        give('dojobelt'),
        ['trout', 'The Upstream Belt. It means: you may be slapped, but you will be slapped as an EQUAL.'],
        ['trout', "Row out. Take the tofu. And listen: it wobbles near wickedness. Don't be offended. It wobbled at me for a year, I'd been rude to a heron."],
      ] }] },
      { o: [{ t: 'goto', text: 'Cross to the shrine isle', at: 'lakeShrineIsle', r: 11 }] },
      { o: [{ t: 'use', text: 'Lift the Silken Tofu from its plinth', verb: 'Lift the Silken Tofu', hold: 2.5, prop: 'tofu', item: 'silkentofu', guard: [['guppyling', 5]], spots: ['lakeShrineIsle'], sfx: 'sacred', say: [['kenji', "It's… cold. It's looking at me. It doesn't have eyes and it's LOOKING at me."]] }] },
      { say: [['kenji', "It's wobbling. Something's coming."]], o: [{ t: 'kill', text: 'Hold off the tofu-worshippers', camps: [{ at: ['lakeShrineIsle', 2, 2], g: [['guppyling', 4]], r: 7, say: ['sign', 'They bow to the tofu. Then they look at you holding the tofu.'] }] }] },
    ],
    ready: [
      ['rickley', "So that's it. That's a hundred years of patience, huh."],
      ['rickley', "…It's wobblin' at me, Kenji. Why's it wobblin' at me."],
      ['kingger', 'You said "bait" under your breath when he walked in.'],
      ['rickley', "I said WAIT. …I said bait."],
      ['rickley', "One down. That torn recipe said the rest was on somebody's phone. There's only one fella I know still has a phone from back then. Trouble is, the phone's got him, too."],
    ],
    reward: { xp: xpFor(8, 1.9), truffles: 420, gear: ['troutblades'], mods: ['stance_upstream'], items: { slop: 120, tofu: 2 } },
  },

  /* ═════════════════ 5 ═════════════════ */
  {
    id: 'q5_lag', title: 'Lag Spike', giver: 'rickley', region: 'arcade', kind: 'main', level: 11, req: { done: ['q4_upstream'] },
    desc: "Charig was Allen's best friend, once. The full recipe is in his notes app. The notes app is in the cursed phone. The cursed phone is at 3%.",
    offer: [
      ['rickley', "Charig. Good kid. Curly hair. Used to come by with Allen, back before Allen… y'know. Before."],
      ['rickley', "He's down at Crossroads. The mall, due south. There's a game store in the front corner of the food court, Uncle's. He don't work there. He's just never not there. Folks say things FREEZE down there, though. Birds just stop. Then they're somewhere else."],
      ['kingger', 'That is lag. I have treated lag. Do not let it treat you.'],
    ],
    hint: "Crossroads mall, due south. Uncle's Games, by the food court. If a bird stops in the air, walk round it.",
    stages: [
      { o: [{ t: 'talk', npc: 'charig', text: "Find Charig at Uncle's Games, in the market hall", s: [
        ['charig', 'Kenji! Oh man! It is SO good to s'],
        ['sign', 'Charig stops. Completely. The dice he just threw stop too, in the air, on a six.'],
        ['charig', 's'], ['charig', 'see you! Sorry. Did I lag? How long was I out?'],
        { ask: ['charig', "It's been happening more. The phone's been leaking."], o: [
          { t: 'Like four seconds.', r: [['charig', 'Oh, good. Last week was a Tuesday. All of it.']] },
          { t: 'What happened to your EYES?', r: [['charig', "Smash Battles! Ranked. I beat the last boss and the phone said CONTINUE? and I said yes. I should've read the terms."]] },
        ] },
        ['kenji', 'We need the tofu recipe.'],
        ['charig', "You found the… he kept the LUNCHBOX? Okay. Okay. It's in my notes. But the phone won't open anything until the signal's clean. There are three routers round the strip, they've gone… bitey. Turn them off and on again."],
      ] }] },
      { o: [{ t: 'use', text: 'Turn the routers off and on again', verb: 'Turn it off. Count to ten. Turn it on', hold: 3, prop: 'router', guard: [['glitchFighter', 2], ['glitchTurret', 1]], sfx: 'reboot', spots: [[196, 470], [92, 512], [176, 440]], say: [['kenji', 'One. Two. Skip a few. Ten.'], ['charig', 'I can feel my LEFT LEG again! Keep going!'], ['charig', "Three bars! I've got three bars! I've got a hundred and nine missed calls! They're all from ME!"]] }] },
      { o: [{ t: 'talk', npc: 'charig', text: 'Check the phone with Charig', s: [
        ['charig', "Okay so good news, it turned on. Bad news, it's turned on and it's annoyed."],
        ['phone', 'INSERT CARTRIDGE. INSERT CARTRIDGE. INSERT CARTRIDGE.'],
        ['kenji', "It's a phone. Where do you insert a—"],
        ['phone', 'INSERT. CARTRIDGE.'],
        ['charig', "Three of them, the old tournament set. I hid them so I'd stop playing. Then I speedran finding them. Then I hid them from THAT guy. One's by the noodle bar, one's out in the car park, one's round the back."],
      ] }] },
      { o: [{ t: 'use', text: 'Find the tournament cartridges, and blow on them', verb: 'Pick it up and blow on it', hold: 1.2, prop: 'cartridge', search: true, sfx: 'blow', spots: [['noodleBar', -9, 7], [150, 512], [118, 428]], say: [['kenji', '*fffff* Dust from 1996. Tastes like summer.'], ['kenji', '*fffff*'], ['charig', "That's all three! You don't even have to blow on them! It does nothing! It's just respect!"]] }] },
      { say: [['phone', 'CHALLENGER APPROACHING. BEST OF THREE. NO ITEMS. FINAL DESTINATION: LUNCH.']],
        o: [{ t: 'defend', text: 'Win the Smash Battles tournament', at: 'arcadeArena', r: 22, secs: 95, hp: 100, label: 'Lives', waves: [[['glitchFighter', 3]], [['glitchFighter', 3], ['glitchTurret', 1]], [['glitchFighter', 4], ['glitchTurret', 2]]] }] },
      { say: [['charig', 'You did it! You actually— Kenji. Kenji, it says CONTINUE. I\'m not touching it. My THUMB is touching it. Kenji that\'s not my thumb!!']],
        o: [{ t: 'boss', kind: 'boss_glitchcharig', arena: 'arcadeArena', lv: 12, text: 'Beat the curse out of the phone (not out of Charig)',
          intro: () => [
            { at: 'arcadeArena', from: [3, 1.2, 8], to: [1.6, 1.4, 4.4], look: [0, 1.5, 0], sec: 3.6, say: ['charig', "Hit the phone! If you've got to hit me, hit me NICELY!"] },
            { at: 'arcadeArena', from: [-0.8, 1.5, 2], to: [-0.5, 1.6, 1.5], look: [0, 1.6, 0], sec: 3, fov: 62, say: ['phone', 'PLAYER ONE HAS LEFT. I AM PLAYER ONE NOW.'], on: () => { sfx('glitch'); G.ctx.vfx.shake(0.4, 0.5); } },
          ],
          taunts: [['phone', 'YOUR PING IS SHAMEFUL.'], ['charig', "Sorry! Sorry! That one was me! I've always wanted to do that one!"], ['phone', 'THREE PERCENT. I HAVE BEEN AT THREE PERCENT FOR FIFTEEN YEARS. DO YOU KNOW WHAT THAT DOES TO A PHONE?']] }] },
      { in: () => setFlag('charig.cured'),
        o: [{ t: 'talk', npc: 'charig', text: 'See if Charig is all right', s: [
          ['charig', "Ow. Hi. It's me. Just me. It's so QUIET in here."],
          ['kenji', 'Your tongue is still…'],
          ['charig', "Yeah. That's just mine now. I looked it up once, curses leave a deposit."],
          ['phone', '…four percent.'],
          ['charig', 'FOUR PERCENT! Okay. Notes. "Groceries". "Passwords". "Apology to Mum, draft 9". Here. "Tofu of Satisfaction. By Allen and Charig, age eleven."'],
          ['charig', '"One: silken tofu. Two: soy that never runs out. Three: a hundred spices. Four…" Number four\'s a photo. It won\'t load. It just says *image unavailable*.'],
          { ask: ['charig', "We made it up at lunch. We were going to fix hunger. ALL of it. Then he got hungrier and I got a phone."], o: [
            { t: 'Do you miss him?', r: [['charig', "He used to cut grapes in half, Kenji. One grape. I don't know what you do with somebody like that except miss them."]] },
            { t: "What's the fourth ingredient?", r: [['charig', "I honestly can't remember. It was obvious at the time. I think we didn't even write it down, we just took a picture."]] },
          ] },
          give('cursedphone'),
          ['charig', "Take it with you. It's tame. It likes you. Never say yes to an update."],
          ['charig', "Oh, and 'soy that never runs out'? Ask Kioff. Him and that group project fridge."],
        ] }] },
    ],
    ready: [
      ['rickley', 'They were ELEVEN?'],
      ['rickley', "Two kids make up a recipe to fix hungry, and one of 'em turns into the hungriest man alive. That's near enough to make a fella sit down."],
      ['kingger', 'Step four, "image unavailable". I do not like an unknown variable. I once had an unknown variable and it was bees.'],
      ['rickley', "We'll burn that bridge when we get to it. Kioff's next. Up at that campus. Wear sleeves. It's all corners."],
    ],
    reward: { xp: xpFor(11, 1.9), truffles: 560, gear: ['suit_speedrunner'], mods: ['sharp_tusks', 'split_kernel'], items: { slop: 150, energydrink: 4 } },
  },

  /* ═════════════════ 6 ═════════════════ */
  {
    id: 'q6_office', title: 'Office Hours', giver: 'rickley', region: 'gened', kind: 'main', level: 14, req: { done: ['q5_lag'] },
    desc: "Kioff's group project fridge contains a bottle of soy sauce with no bottom. Kioff's group project fridge is also in another dimension.",
    offer: [
      ['rickley', "Campus is way up north-east. Kioff's the one in the purple hood who ain't slept."],
      ['rickley', "He's the one opened that hole in the wall with the yellow rooms. By accident. You know how hard it is to do THAT by accident? I can't hang a shelf on purpose."],
    ],
    hint: 'Kioff. Purple hood. Get the soy, get out, and if a room looks the same as the last one, keep walkin\'.',
    stages: [
      { o: [{ t: 'talk', npc: 'kioff', text: 'Interrupt Kioff', s: [
        ['kioff', 'Shh. Forty seconds left on this render.'],
        ['sign', 'You wait forty seconds. The bar says forty seconds.'],
        ['kioff', 'Okay it lies. What?'],
        ['kenji', 'Soy sauce that never runs out.'],
        ['kioff', "Oh, the fridge. Yeah. Group project, second year. We were meant to do a poster. I did the poster. And the model. And the fridge. Then I noclipped out of the meeting and the fridge came with me."],
        ['kioff', "I can open the door, but the department locked it behind Form 11-B. Needs three professors to sign. They're about. They just haven't got… textures. Or faces. Or, as of last week, patience."],
      ] }] },
      { say: [['kioff', 'They only sign if they lose an argument. So. Win the argument.']],
        o: [{ t: 'kill', text: 'Win an argument with three professors', camps: [
          { at: ['lectureHall', 12, 8], g: [['nullMesh', 1], ['glitchTurret', 1]], elite: true, r: 4, say: ['sign', 'PROFESSOR [NULL]: "I do not see a raised hand."'] },
          { at: ['campusQuad', 24, 22], g: [['nullMesh', 1], ['nullMesh', 1]], elite: true, r: 5, say: ['sign', 'PROFESSOR UNDEFINED: "This was all in the syllabus."'] },
          { at: [528, -352], g: [['nullMesh', 1], ['tenderizer', 1]], elite: true, r: 5, say: ['sign', 'PROFESSOR MISSING_TEXTURE: "I\'ll allow it. I shan\'t enjoy it."'] },
        ] }] },
      { o: [{ t: 'talk', npc: 'kioff', text: 'File Form 11-B', s: [
        ['kioff', 'You got all three. One of them signed in a colour I can\'t see.'],
        ['kioff', "Okay. The portal drifts, so I need the frame pinned in place. Three anchor points, hold each one till it clicks. Stuff WILL come out. Just, y'know. Put it back in."],
        give('tabletpen'),
        ['kioff', "Take my pen. If you get lost in there, draw a door. It won't work. But it's calming."],
      ] }] },
      { o: [{ t: 'use', text: 'Pin the portal frame', verb: 'Hold until it clicks', hold: 3, prop: 'lever', keep: true, guard: [['nullMesh', 2]], sfx: 'reboot', spots: [['backroomsPortal', -8, 5], ['backroomsPortal', 8, 5], ['backroomsPortal', 0, 10]], say: [['kioff', "That's X."], ['kioff', "That's Y. Please do not ask about Z."], ['kioff', "It's stable! It's humming in B flat! That's the good one!"]] }] },
      { o: [{ t: 'use', text: 'Step through the wall', verb: 'Walk into the wall. On purpose', hold: 1, prop: 'none', spots: ['backroomsPortal'], on: () => { setFlag('backrooms.open'); void enterBackrooms(); } }] },
      { say: [['kenji', 'Yellow. Everything is yellow. The carpet is… we won\'t talk about the carpet.'], ['kioff', "*crackle* Kenji? Good, the pen has signal. Look for almond water. If it's in a bottle it's fine. If it's in a puddle, no."]],
        o: [
          { t: 'use', text: 'Find almond water', verb: 'Take the almond water', prop: 'bottle', search: true, item: 'almondwater', spots: [[2977.5, 3032.5], [3032.5, 3012.5], [2962.5, 2987.5], [3027.5, 2972.5]], say: [['kenji', "It tastes like the word 'almond'."], ['kioff', 'Somebody left those out. In a row. Like they wanted somebody to find them.'], ['kenji', "There's a note on this one. 'In case anyone else is hungry.'"]] },
          { t: 'use', text: 'Read the marks on the wall', verb: 'Read the marks', hold: 1, prop: 'page', spots: [[2987.5, 3002.5]], sfx: 'page', say: [['kenji', "'Day 1. They threw me in as a joke. Very funny. Lunch is at twelve, they'll come at twelve.' …It's Allen's writing."]] },
        ] },
      { say: [['kenji', '"Day 40. Twelve o\'clock came. I saved half." "Day 900. I saved half." "Day 4,015. I ate the other half."'], ['kioff', '…It was four SECONDS, Kenji. I counted. On our side it was four seconds.'], ['kioff', "I didn't know. I swear I didn't know."]],
        o: [
          { t: 'kill', text: 'Deal with what has been following you', camps: [{ at: [2992.5, 2977.5], g: [['hallCrawler', 3]], r: 6, say: ['sign', 'The buzzing stops. That\'s worse.'] }] },
          { t: 'goto', text: 'Find the break room at the core', at: 'backroomsCore', r: 12 },
        ] },
      { o: [{ t: 'use', text: 'Open the group project fridge', verb: 'Open the fridge', hold: 2, prop: 'crate', item: 'sacredsoy', spots: [['backroomsCore', 0, -5]], sfx: 'sacred', say: [['kenji', "'ALLEN'S. DO NOT TOUCH. (Charig can touch.)' …I'm going to touch it. Sorry, Allen."]] }] },
      { say: [['kioff', 'Uh. Kenji? The room just asked me for your student ID.']],
        o: [{ t: 'boss', kind: 'boss_wireframe', arena: 'backroomsCore', lv: 16, text: 'Defeat the Wireframe',
          intro: () => [
            { at: 'backroomsCore', from: [6, 3, 12], to: [3, 2, 8], look: [0, 2.4, 0], sec: 4, say: ['wireframe', 'GROUP MEMBER FIVE. YOU ARE LATE. THE PROJECT IS DUE.'] },
            { at: 'backroomsCore', from: [-1, 1.2, 4], to: [0.5, 1, 3.4], look: [0, 3, 0], sec: 3.4, say: ['kioff', "Oh my god. It's the group project. It FINISHED ITSELF."] },
          ],
          taunts: [['wireframe', 'I DID ALL THE SLIDES.'], ['wireframe', 'YOU SAID YOU WOULD DO THE CONCLUSION.'], ['kioff', 'I feel really seen by this, and I hate it.']] }] },
      { say: [['kioff', 'Out! Out out out! There\'s a green sign, far corner! It\'s the only green thing in there!']],
        o: [{ t: 'use', text: 'Get out through the exit', verb: 'Noclip out', hold: 1, prop: 'none', spots: ['backroomsExit'], guard: [['hallCrawler', 2]], on: () => void leaveBackrooms() }] },
      { o: [{ t: 'talk', npc: 'kioff', text: 'Show Kioff the soy', s: [
        ['kioff', "That's it. That's the bottle. Same level as the day I lost it."],
        ['kioff', "Kenji, he was in there eleven years. I did that. I did it for a BIT."],
        { ask: ['kioff', 'What do I even say to somebody about that?'], o: [
          { t: 'Sorry?', r: [['kioff', "…Yeah. Yeah, that's shorter than the card I made. The card has volumetrics."]] },
          { t: 'Save it for when he can hear it.', r: [['kioff', "So we've got to get him full first. Okay. I'm in. Gen Ed's in."]] },
        ] },
      ] }] },
    ],
    ready: [
      ['rickley', 'Eleven years. Eatin\' half.'],
      ['rickley', "I'm gonna be honest with you, Kenji, it was a lot easier when he was just a big mouth in a bow tie."],
      ['rickley', "Don't mean he gets to eat YOU. Just means I'm gonna feel complicated about it."],
      ['kingger', 'Two ingredients. The last is the Hundred-Spice Blend, in the vault of the Kebab King. A mysterious monarch nobody has ever connected with anyone.'],
      ['rickley', "Kingger. It's Allen in a hat."],
      ['kingger', 'WHAT.'],
    ],
    reward: { xp: xpFor(14, 1.9), truffles: 750, gear: ['suit_wireframe'], mods: ['weeping_onions'], items: { slop: 200, polarizer: 1 } },
  },

  /* ═════════════════ 7 ═════════════════ */
  {
    id: 'q7_king', title: 'Long Live the King', giver: 'rickley', region: 'kebab', kind: 'main', level: 18, req: { done: ['q6_office'] },
    desc: 'The Hundred-Spice Blend is under the Kebab King\'s throne. The Kebab King is under a crown. Under the crown is somebody everybody has agreed not to recognise.',
    offer: [
      ['rickley', "Kebab Kingdom. I looked all over for it. Drove clear to Yakima. Ain't no such road."],
      ['kingger', 'Because it is not in this universe. I have triangulated the smell. It is coming from behind the yellow rooms.'],
      ['rickley', "So you got to go back IN there, get all the way through, and fall out the other side. Ask the purple hood fella. He did it, he can explain it."],
      ['rickley', "He's king over there. Got guards, got a throne, got a law says you can't say who he is. If he spots you, it won't be robots. It'll be fellas with skewers."],
      ['kingger', 'Keep low, keep behind things, and keep out of his line of sight. If you are seen: run, turn corners, get in some hay.'],
      ['rickley', 'Find a fella sells falafel. Anybody sells falafel in a kebab town has got opinions.'],
    ],
    yes: 'Long live the chickpea.', hint: 'Kioff first, then clean through them yellow rooms. Once you\'re in: keep low, find the falafel man. If them guards get after ya, break their line of sight and get in some hay.',
    stages: [
      ...WAY_IN(),
      { o: [{ t: 'goto', text: 'Reach the gate of Kebab Kingdom', at: 'kebabOutpost', r: 26 }] },
      { say: [['kenji', 'Guards on the gate. Guards on the WALL. Guards on lunch.'], ['kingger', 'Watch where they are looking. Sneak, and they need to be much closer to notice you.']],
        o: [{ t: 'talk', npc: 'phil', text: 'Slip inside and find the falafel seller', s: [
          ['phil', "Falafel! Fresh falafel! …You have come about the falafel?"],
          ['kenji', "I've come about the King."],
          ['phil', "HA HA HA what a funny child, he has come about the CRISPY ones, yes, LEAN IN to see the crispy ones—"],
          ['phil', '*whispers* Are you insane? There is a guard by the melon. He has been looking at that melon for an hour. Nobody likes melon that much.'],
          ['phil', 'If you are against him, go to the house with the blue curtain, south-west corner. The password is nothing. Do not say "nothing". Say NOTHING.'],
        ] }] },
      { o: [{ t: 'goto', text: 'Get to the Resistance, unseen', at: 'resistance', r: 9, quiet: true }] },
      { o: [{ t: 'talk', npc: 'shawarma', text: 'Meet the Falafel Resistance', s: [
        ['shawarma', 'Password.'],
        ['kenji', '…'],
        ['shawarma', '…Correct. Captain Shawarma. Formerly of the royal guard. Currently of this cellar.'],
        ['shawarma', 'You want the vault. We want the throne. The King wants second lunch. At noon and at dusk he takes his promenade, and that is the only time the palace door is open.'],
        ['shawarma', 'But first we must make him weak in the three places a tyrant is strong: his prison, his ovens and his reputation.'],
        give('kingdomdisguise'),
        ['shawarma', 'Wear this. A shawl, and a moustache. It was my grandmother\'s. Both of them.'],
        ['kenji', 'Will it work?'],
        ['shawarma', 'They will need twice as long to be sure. They are not good at being sure.'],
      ] }] },
      { say: [['shawarma', 'Barracks: our people are in cages. Foundry: his tandoors must go cold. The old scholar Baba knows the vault. Any order you like, pig.']],
        o: [
          { t: 'use', text: 'Free the prisoners in the barracks yard', verb: 'Pick the lock', hold: 2.5, prop: 'cage', sfx: 'unlock', spots: [['barracks', -4, 8], ['barracks', 6, 14], ['barracks', 12, -8]], say: [['kebabM', 'Free! They locked me up for putting ketchup on it! It was MY kebab!'], ['kebabF', "I said 'he looks like a chef I know'. That's all I said!"], ['kebabM', 'I am in here for tax reasons. But THANK you!']] },
          { t: 'use', text: 'Put out the royal tandoors', verb: 'Block the flue with naan', hold: 2.5, prop: 'stove', sfx: 'fizzle', guard: [['kebabGuard', 2]], spots: [['tandoorFoundry', -6, -9], ['tandoorFoundry', -7, 2], ['tandoorFoundry', -5, 11]], say: [['kenji', 'That naan was load-bearing.'], ['kenji', 'Two cold ovens. One very warm pig.'], ['phil', 'The chimneys have stopped! People are looking UP! Nobody here has looked up in YEARS!']] },
          { t: 'talk', npc: 'baba', text: 'Ask Baba Ganoush about the vault', s: [
            ['baba', 'The Hundred-Spice lies beneath the throne. To lift the throne, the King must be standing. To make the King stand…'],
            ['kenji', 'Take away his food?'],
            ['baba', 'Small one. I was going to say "play the anthem". But yours is better.'],
            ['baba', 'Hear him first. Follow him on his walk. A man tells the truth when he thinks only his lunch is listening.'],
          ] },
        ] },
      { say: [['tzatziki', 'Psst. He is out for his walk, darling. Stay close, stay behind, and do NOT be seen. I want every word.']],
        o: [{ t: 'custom', n: 5, text: 'Tail the Kebab King without being seen', make: (h) => {
          const LINES = ['*on the phone* "Earwhen. Yes, it\'s me. Allen. I MEAN the King. The King, speaking. Hello."', '"No, I can\'t talk, I\'m at the OTHER house. The one with the crown."', '"Are the apples done? Good. What about the pig? No. NO. Nobody eats the pig until I get there."', '"…Do you ever just… eat, and it\'s like throwing a coat down a well?"', '"No. Me neither. Forget it. I am a KING. Bring the big whisk on Sunday."'];
          let t = 0, seen = 0;
          const at = ANCHORS.palaceSteps;
          return {
            pos: () => king.pos() ?? at,
            update(dt) {
              king.summon();
              const k = king.pos();
              const p = G.ctx.player.pos;
              // no king on the street (peace, or not loaded): listening at the palace will do
              const d = k ? Math.hypot(k.x - p.x, k.z - p.z) : Math.hypot(at.x - p.x, at.z - p.z);
              if (G.ctx.quests.wanted > 0) { t = 0; if (!seen) { seen = 1; G.ctx.ui.toast('He heard you', 'Lose the guards, then pick up his trail', '👑'); } return; }
              seen = 0;
              if (d > 30 || d < 3) { t = Math.max(0, t - dt); G.ctx.ui.bar('tail', null); return; }
              t += dt;
              G.ctx.ui.bar('tail', { label: 'Eavesdropping', value: t, max: 8, color: '#d8a23a' });
              if (t >= 8) { t = 0; G.ctx.ui.subtitle('The Kebab King', LINES[h.have()] ?? '…', 6); h.ok(); }
            },
            clean: () => G.ctx.ui.bar('tail', null),
          };
        } }] },
      { o: [{ t: 'talk', npc: 'tzatziki', text: 'Tell Tzatziki what you heard', s: [
        ['tzatziki', '"Like throwing a coat down a well"? Oh. Oh, that is much worse than gossip. That is just sad.'],
        ['tzatziki', "I could ruin him with that, darling. I won't. I'll ruin him with TOFU."],
        ['tzatziki', 'Every dish in the city gets its garlic from the Sauce Well. Put something wholesome in there and he will taste it in ONE bite. He cannot bear it. He will come down from that palace himself.'],
        give('tofu', 2),
      ] }] },
      { o: [{ t: 'use', text: 'Put tofu in the garlic fountain', verb: 'Add the tofu. Stir', hold: 3, prop: 'fountain', quiet: true, spots: [['sauceWell', 4, 4]], sfx: 'splash', say: [['kenji', 'It is… it is honestly improved.']] }] },
      { in: async () => {
        sfx('scream');
        await cine([
          { at: 'palaceSteps', from: [10, 3, 26], to: [6, 4, 20], look: [0, 6, -20], sec: 4.5, say: ['king', 'WHO. PUT. *VEGETABLES*. IN MY. GARLIC.'], on: () => G.ctx.vfx.shake(0.5, 1) },
          { at: 'falafelphil', from: [1.4, 1.7, 2.6], to: [1, 1.7, 2.1], look: [0, 1.6, 0], sec: 4, say: ['phil', "It's not a VEGETABLE, Your Majesty! It's a LEGUME! …PEOPLE OF KEBAB! CHICKPEA IS ON! CHICKPEA IS ON!"] },
        ]);
      },
        o: [{ t: 'defend', text: 'Hold the plaza with the uprising', at: 'kebabPlaza', r: 24, secs: 90, hp: 100, label: 'The people', waves: [[['kebabGuard', 4]], [['kebabGuard', 3], ['kebabArcher', 2]], [['kebabCaptain', 1], ['kebabGuard', 3]], [['tandoorGolem', 1], ['kebabGuard', 2]]] }] },
      { o: [{ t: 'boss', kind: 'boss_kebabking', arena: 'kebabArena', lv: 20, text: 'Dethrone the Kebab King',
        intro: () => [
          { at: 'kebabArena', from: [5, 1, 12], to: [3, 1.2, 8], look: [0, 2, 0], sec: 4, say: ['king', 'So. The little char siu. I have never met you before in my life.'] },
          { at: 'kebabArena', from: [-1.2, 1.8, 2.8], to: [-0.9, 1.9, 2.3], look: [0, 1.9, 0], sec: 3.2, fov: 36, say: ['kenji', 'Hi, Allen.'] },
          { at: 'kebabArena', from: [1.2, 1.7, 2.6], to: [0.9, 1.8, 2.1], look: [0, 1.9, 0], sec: 4.5, fov: 36, say: ['king', 'WHO? I don\'t know any Allens! I am a KING! I have a CAPE! Would an Allen have a CAPE?!'] },
        ],
        taunts: [['king', 'I went to a DIFFERENT school!'], ['phil', "He's Allen! I'll say it! HE'S ALLEN! Oh, that felt WONDERFUL!"], ['king', 'Law number one! LAW NUMBER ONE!']],
        outro: () => [
          { at: 'kebabArena', from: [3, 0.8, 5], to: [2.2, 0.9, 4], look: [0, 1.2, 0], sec: 4, say: ['king', "The King is… abdicating. He's going home. To a house you don't know about. In Puyallup."] },
          { at: 'kebabArena', from: [0, 3, 14], to: [0, 6, 22], look: [0, 2, 0], sec: 4, say: ['crowd', 'LONG LIVE THE CHICKPEA! LONG LIVE THE CHICKPEA!'] },
        ] }] },
      { in: () => setFlag('kebab.conquered'),
        o: [{ t: 'use', text: 'Look under the throne', verb: 'Lift the throne', hold: 3, prop: 'jar', item: 'hundredspice', spots: ['kebabThrone'], sfx: 'sacred', say: [['kenji', "'Hundred-Spice Blend. Do not inhale.' …Ninety-nine of these are cumin."]] }] },
      { o: [{ t: 'talk', npc: 'phil', text: 'Talk to Falafel Phil', s: [
        ['phil', 'They are dancing, Kenji! On the TABLES! We have never had tables! They were for HIM!'],
        give('kebabcrown'),
        { ask: ['phil', "They want to give you the crown. It is the law: he who knocks off the hat shall wear the hat. What do we tell them?"], o: [
          { t: 'No more kings. Everyone gets a vote.', r: [['phil', 'A republic! We will vote on EVERYTHING! We will vote on LUNCH! Oh, this is going to be so slow. I love it.'], () => { setFlag('kebab.gov', 1); }] },
          { t: "I'll be king. Just on weekends.", r: [['phil', 'A part-time king! Like a dentist! Long live the weekend!'], () => { setFlag('kebab.gov', 2); }] },
          { t: 'Put the crown on the falafel.', r: [['phil', "…On the… *tears up* On the FALAFEL. Forty years I have waited to hear a leader say that."], () => { setFlag('kebab.gov', 3); }] },
        ] },
        ['phil', 'Your share of the taxes will wait for you here. We did not agree on much, but we agreed on that.'],
      ] }] },
    ],
    turnIn: '', ready: [],
    reward: { xp: xpFor(18, 2), truffles: 1200, gear: ['royalskewer'], mods: ['royal_seal', 'royal_mantle'], items: { slop: 260, supercharger: 1, goldleaf: 4 }, flags: ['kebab.conquered'] },
    onDone: () => { if (!questDone('q9_feast')) later(5, () => start('q7b_paradox')); },
  },
  {
    id: 'q7b_paradox', title: "Twelve O'Clock", giver: 'rickley', region: 'kebab', kind: 'main', level: 20, req: { done: ['q7_king'], not: ['epilogue'] },
    desc: 'A king who was not allowed to be Allen was the only thing holding that universe up. Every clock in it has stopped at twelve, and it is falling back towards whatever happened then.',
    offer: [
      ['rickley', "Somethin's wrong over in kebab land. Phil got through on the radio. Says the roofs are floatin' off."],
      ['kingger', 'Every clock on his side stopped at twelve. Then every clock on MY side stopped at twelve. I do not own a clock. It was a potato. It stopped.'],
      ['rickley', 'You best get back through them yellow rooms. Fall out the bottom, same as before.'],
    ],
    yes: "I'll go.", hint: 'Through the wall at the campus, down through the core, and into that plaza. Every clock says twelve. Find out which twelve.',
    stages: PARADOX(),
    ready: [
      ['rickley', "You been gone four seconds."],
      ['kenji', 'I was in the cafeteria. We were all there. He cut a grape in half.'],
      ['rickley', '…I remember that grape.'],
      ['rickley', "We thought he'd gone home. We all just thought somebody else had him. Eleven years I been mad at that boy for eatin' my mailbox."],
      ['kingger', 'I have the numbers. He is not a stomach. He is a man sitting at a table. You cannot fill that with soy, silk or spice. It is a scheduling problem.'],
      ['kenji', "When the bell goes, he stops. That's how we reach him."],
      ['rickley', "Then we got silk, soy, spice and a bell. Now he's run home to Puyallup, and Earwhen's between us and that front door. We deal with the whipped cream. Then we serve lunch. On TIME."],
    ],
    reward: { xp: xpFor(20, 2), truffles: 1000, items: { slop: 260, supercharger: 1, goldleaf: 3 } },
  },

  /* ═════════════════ 8 ═════════════════ */
  {
    id: 'q8_apple', title: 'Apple Country', giver: 'rickley', region: 'puyallup', kind: 'main', level: 24, req: { done: ['q7b_paradox'] },
    desc: "Puyallup: apples, a fair, and a manor that has been getting bigger as the houses round it disappear. Earwhen's creamery guards the way in.",
    offer: [
      ['rickley', "Interstate 5. Truck's parked by the tunnel, end of the east road. I drive, you holler. Goes all the way to Puyallup. Say it with me. Pew-AL-up."],
      ['kenji', 'Poo—'],
      ['rickley', "Don't. They fine ya."],
      ['rickley', "Earwhen's got the creamery right up against Hwang's back wall. He's as big as a shed and he giggles. Kingger don't like to talk about it."],
      ['kingger', 'I am FINE. I am going to come with you on the RADIO. From UNDER something.'],
    ],
    hint: "See the mayor. Help the apple folk. Then it's Earwhen. Be nice to Kingger about it.",
    stages: [
      { o: [{ t: 'talk', npc: 'mayor', text: 'Present yourself to Mayor Apple', s: [
        ['mayor', 'Visitors! Wonderful! Everything here is FINE! That building was always half a building!'],
        ['kenji', "There's a bite out of the town hall."],
        ['mayor', 'Ventilation!'],
        ['sign', "The mayor's smile doesn't move. A tear goes round it."],
        ['mayor', '…He ate the library on Tuesday. He said he was "just browsing". Please. Granny Smith up at the orchard. She remembers when he was smaller. Please help us. HAVE A LOVELY STAY!'],
      ] }] },
      { o: [{ t: 'talk', npc: 'granny', text: 'Find Granny Smith in the orchard', s: [
        ['granny', "You're Rickley's. Wipe your feet. That's dirt you're standing on but wipe them anyway."],
        ['granny', "I've a pie due up at the manor by three or he eats a neighbour. A HOUSE, dear, not the neighbour. Usually."],
        ['granny', "But I can't get to my own trees. The windfalls have gone sour. Thin them out for me and I'll tell you how to get at that cream fellow."],
      ] }] },
      { o: [
        { t: 'kill', text: 'Thin out the rotten windfalls', camps: [{ at: ['orchard', -6, -14], g: [['rottenApple', 5]], r: 8, say: ['granny', 'Mind the big one, dear, he was a prize-winner!'] }, { at: [584, 84], g: [['rottenApple', 3], ['codlingDrone', 2]], r: 8 }, { at: [528, 12], g: [['scarecrow', 2]], r: 6 }] },
        { t: 'use', text: 'Save the good apples', verb: 'Pick the good ones', prop: 'sack', item: 'apple', spots: [['orchard', 12, 8], ['orchard', -14, 16], ['orchard', 20, -10]], say: [['kenji', "This one didn't bite me. This one's a good boy."]] },
      ] },
      { o: [{ t: 'talk', npc: 'granny', text: 'Bring Granny her apples', s: [
        ['granny', "Good lad. Now. That Earwhen. He came to my summer school when he was six. Sweet boy. Enormous. Laughed if you so much as waved at him."],
        ['kenji', 'Laughed?'],
        ['granny', 'Ticklish, dear. Most ticklish child in the county. He started tickling the others FIRST so nobody would get round to him.'],
        ['kingger', '*radio crackle* …I beg your PARDON?'],
        ['kingger', 'HE is ticklish? HE is? I have been under this desk for FOURTEEN YEARS.'],
        ['granny', "Who's that, dear?"],
        ['kingger', 'I need three feathers, large, dry. Kenji. We are building a weapon.'],
      ] }] },
      { say: [['kingger', 'The Feather Duster Protocol. I had it in a drawer marked NEVER. I have crossed out NEVER.']],
        o: [
          { t: 'use', text: 'Collect scarecrow-hat feathers', verb: 'Pluck the feather', prop: 'flower', spots: [[602, 84], [352, 182], [520, 286]], search: true, guard: [['scarecrow', 2]], say: [['kingger', 'Is it soft? Describe it. …Do NOT describe it.'], ['kingger', 'Two. My hands are steady. I am looking at my hands. They are not steady.'], ['kingger', 'Three. Oh, this is happening. This is really happening.']] },
          { t: 'talk', npc: 'pete', text: 'Ask Cider Pete about the creamery', s: [
            ['pete', "The creamery? Runs off my pipes. He never asked. I'd turn 'em off but every time I go near, barrel nine starts cryin'."],
            ['pete', "There's three pressure valves round the back. Shut them and his cannon's just a fella with a bucket."],
            ['pete', "Only, he'll send the bots for the mill if the pressure drops. Hold 'em off me an' I'll give you a hand. A barrel. I'll give you a barrel."],
          ] },
        ] },
      { o: [{ t: 'defend', text: 'Protect the cider mill', at: ['ciderMill', -9, 3], r: 24, secs: 95, hp: 100, label: 'Cider mill', waves: [[['bomber', 2], ['grillbot', 3]], [['codlingDrone', 4]], [['tenderizer', 1], ['spitter', 3]], [['bomber', 2], ['tenderizer', 2]]] }] },
      { say: [['pete', "You saved barrel nine! It says thank you! …It says some other stuff too, I'll leave that out."]],
        o: [{ t: 'use', text: 'Shut off the creamery valves', verb: 'Turn the valve', hold: 3, prop: 'valve', keep: true, guard: [['grillbot', 2], ['bomber', 1]], sfx: 'valve', spots: [['earwhenCreamery', -12, 8], ['earwhenCreamery', 12, 10], ['earwhenCreamery', 2, 16]], say: [['kenji', 'Righty tighty. Is it righty?'], ['earwhen', '*distant* …Huh? Why\'s it gone all DRIBBLY?'], ['earwhen', 'DID SOMEBODY SAY… LESS DINNER?']] }] },
      { o: [{ t: 'boss', kind: 'boss_earwhen', arena: 'hwangCourt', lv: 27, text: 'Face Earwhen at Hwang Court',
        intro: () => [
          { at: 'hwangCourt', from: [7, 1.2, 15], to: [4, 1.4, 10], look: [0, 2.4, 0], sec: 4, say: ['earwhen', 'Did somebody say… DINNER?'], on: () => { sfx('earwhen'); G.ctx.vfx.shake(0.6, 0.6); } },
          { at: 'hwangManor', from: [-1.6, 1.5, -1.4], to: [-1, 1.5, -2.8], look: [0, 1.2, -6], sec: 3.6, say: ['allen', '*from the porch, with popcorn* Ooh, it\'s starting.'] },
          { at: 'hwangCourt', from: [-1.5, 1.5, 4], to: [-1, 1.8, 3.4], look: [0, 2.6, 0], sec: 4, say: ['kingger', '*radio* Kenji. Aim for the ribs. I believe in you. I am also crying.'] },
        ],
        taunts: [['earwhen', "Hold still, I need to frost you!"], ['kingger', 'He flinched! Left side! LEFT SIDE!'], ['earwhen', 'Hee— no! NO! That doesn\'t COUNT! I wasn\'t READY!'], ['allen', '*crunch crunch* This is so much better than the radio.']],
        outro: () => {
          const k = actor('kingger', ['hwangCourt', -3, 3], undefined, 'cheer');
          later(14, () => { k.root.removeFromParent(); k.dispose(); });
          return [
            { at: 'hwangCourt', from: [3, 1, 5], to: [2.4, 1.1, 4], look: [0, 1.2, 0], sec: 4, say: ['earwhen', 'Hee hee— stop— hee— okay! OKAY! I give! Hee. My… cream… has curdled…'] },
            { at: ['hwangCourt', -3, 3], from: [1.2, 1.7, 2.6], to: [0.9, 1.7, 2.1], look: [0, 1.55, 0], sec: 5, say: ['kingger', 'I CAME. I got OUT from under the DESK. Cabin nine is CLOSED, Earwhen! CABIN NINE IS CLOSED!'] },
            { at: 'hwangManor', from: [1.5, 1.5, -1.8], to: [1, 1.5, -2.8], look: [0, 1.2, -6], sec: 3, say: ['allen', "…I'm going to need more popcorn. And a moat."] },
          ];
        } }] },
      { o: [{ t: 'use', text: "Take the valve from Earwhen's tank", verb: 'Unscrew the valve', hold: 2, prop: 'valve', item: 'creamvalve', spots: [['hwangCourt', -6, 10]], sfx: 'valve', say: [['kenji', 'Psssssst. …That was fourteen years of pressure.']] }] },
    ],
    ready: [
      ['rickley', "Kingger walked home from Puyallup. WALKED. Whistlin'."],
      ['kingger', 'I slept on top of the desk last night. On TOP.'],
      ['rickley', "Earwhen's out. Kingdom's free. We got silk, soy and spice, and a picture that won't load."],
      ['rickley', "Only one thing left to do, Kenji. We're gonna make that man a dinner."],
    ],
    reward: { xp: xpFor(24, 2), truffles: 1600, gear: ['creamcannon'], mods: ['secret_ingredient'], items: { slop: 320, supercharger: 1, cream: 12, pie: 4 } },
  },

  /* ═════════════════ 9 ═════════════════ */
  {
    id: 'q9_feast', title: 'The Grand Feast', giver: 'rickley', region: 'puyallup', kind: 'main', level: 29, req: { done: ['q8_apple'] },
    desc: 'Cook the Tofu of Satisfaction. Gather everybody. Walk up to Hwang Manor and serve it, whether he wants it or not.',
    offer: [
      ['rickley', "I been thinkin' about what to say to ya for this one. Wrote some of it down. Then I used the paper for the fire."],
      ['rickley', "So here it is. You're the last pig I got. You were the smallest of the litter and you bit me. I ain't never been sorry I kept ya."],
      ['rickley', "Get cookin'. Then go round up everybody who owes that man a punch or a meal. Might take both."],
    ],
    yes: "Let's feed him.", hint: "Cook it with Kingger, fetch your friends, knock on his door.",
    stages: [
      { o: [{ t: 'talk', npc: 'kingger', text: 'Hand Kingger the ingredients', s: [
        ['kingger', 'Silken Tofu. Wobbling. Good, it is scared, that means it is fresh. Sacred Soy. Hundred-Spice. I have my apron and four fire extinguishers.'],
        ['kingger', "You will cook. I have the hands of a scientist, which is to say, mostly burns. The stove is set up outside the farmhouse."],
        ['kenji', 'And step four?'],
        ['kingger', 'We shall proceed as though step four were "garnish".'],
      ] }] },
      { say: [['kingger', 'Timing, Kenji! It is ALL timing! And also heat. And also the tofu. It is three things!']],
        o: [{ t: 'custom', n: 5, text: 'Cook the Tofu of Satisfaction', at: ['farmhouse', 4, 8], make: timing({ at: ['farmhouse', 4, 8], verb: 'Start cooking', steps: ['Press the silk', 'Warm the soy', 'Bloom the spice', 'Turn it gently', 'Plate it like you mean it'], zone: 0.26, speed: 0.5, hit: 'sizzle', onHit: (i) => { const l = ['Textbook pressure!', 'That smell. That is the smell of the number 62 going UP.', "I can taste COLOURS. They're all brown. They're WONDERFUL browns.", 'It sighed! Did you hear it sigh?!', 'It has stopped wobbling. Kenji. It has stopped wobbling.']; G.ctx.ui.subtitle('Kingger', l[i], 4); } }) }] },
      { say: [['rickley', "Now that's a plate. Go on. Get everybody. I'll keep it warm. I won't touch it. I won't, Kingger, quit LOOKIN' at me."]],
        o: [
          { t: 'talk', npc: 'herb', text: 'Ask Herb and the hogs', s: [['herb', "All of us? Out of the trees? In front of *him*?"], ['kenji', 'Rickley will be there.'], ['herb', "…Then it's about time we said hello. Boys! Put your good mud on!"]] },
          { t: 'talk', npc: 'trout', text: 'Ask Trout', s: [['trout', "Fight the lemon man? Pig, I've been doing stretches since 2011."], ['trout', "I'll be in the bucket."]] },
          { t: 'talk', npc: 'charig', text: 'Ask Charig', s: [['charig', "I've been practising what to say. I've got it down to four seconds. It's just 'hi'."], ['charig', "I'll be there. I'll bring the phone. It's at NINE percent, Kenji. It's been trying."]] },
          { t: 'talk', npc: 'kioff', text: 'Ask Kioff', s: [['kioff', "I made the card smaller. It just says 'sorry' now. I left the lighting in, though."], ['kioff', "Yeah. I'm coming. I'm going OUTSIDE."]] },
          { t: 'talk', npc: 'phil', text: 'Ask Falafel Phil', s: [['phil', 'We put it to a vote! Nine hundred for, one against! The one was Gerald. We do not know who Gerald is.'], ['phil', 'The republic marches! With SNACKS!']] },
          { t: 'talk', npc: 'kian', text: 'Ask Kian', s: [['kian', 'He ate my sky, Kenji. Then you showed me why, and now I cannot even be angry properly. It is very annoying.'], ['kian', 'I will come. Somebody should hold the gate, and I am good at doors.']] },
          { t: 'talk', npc: 'theodore', opt: true, text: 'Ask Theodore', s: () => (flag('theodore.in') ? [['theodore', 'Is it today? Okay. Let me turn the grill off.'], ['theodore', '…The grill is silicone. It was never on. Okay, let\'s go.']] : [['theodore', "I don't really know you that well. …You could fetch me some silicone. That's how I get to know people."]]) },
          { t: 'talk', npc: 'quincy', opt: true, text: 'Ask Quincy', s: () => (flag('quincy.in') ? [['quincy', "Said I would."], ['quincy', "You want to know something? I'm not even gonna hit him hard. I'm just gonna stand where he can see me."]] : [['quincy', "Up there? With them? …I don't know you well enough for that. Ask me for something smaller. Or I'll ask you."]]) },
        ] },
      { o: [{ t: 'goto', text: 'Meet everyone at the gates of Hwang Manor', at: 'hwangGate', r: 12 }] },
      { in: async () => {
        const g = (x: number, z: number): [typeof gate, number, number] => [gate, x, z];
        const gate = 'hwangGate' as const;
        const cast = [actor('rickley', g(-3, -4), PI / 2), actor('kingger', g(-4, -1.6), PI / 2), actor('trout', g(-3, 3), PI / 2), actor('charig', g(-4.5, 1), PI / 2), actor('kioff', g(-5.5, -3), PI / 2), actor('falafelphil', g(-5, 4.4), PI / 2), actor('hog', g(-5, -6), PI / 2), actor('hog', g(-6.4, -7.2), PI / 2), actor('kian', g(-6.6, 0.6), PI / 2)];
        const late: Shot[] = [];
        if (flag('quincy.in')) { cast.push(actor('quincy', g(-1, 1), PI / 2), actor('allen', 'hwangCourt', PI)); late.push({ at: g(-1, 1), yaw: PI / 2, from: [0.9, 1.6, 2], to: [0.7, 1.6, 1.7], look: [0, 1.5, 0], sec: 4.6, fov: 40, say: ['quincy', "Hey, Allen! It's Quincy! …It wasn't funny. It was never funny. My brother's got a BOAT now!"] }, { at: 'hwangCourt', yaw: PI, from: [-0.9, 1.3, 2.2], to: [-0.7, 1.3, 1.8], look: [0, 1.15, 0], sec: 3, fov: 36, say: ['allen', '…Quincy?'] }); }
        if (flag('theodore.in')) { cast.push(actor('theodore', g(-1.2, -6), PI / 2)); late.push({ at: g(-1.2, -6), yaw: PI / 2, from: [0.9, 1.1, 2], to: [0.7, 1.1, 1.7], look: [0, 0.95, 0], sec: 3.6, fov: 38, say: ['theodore', "I brought forty gallons. Nobody's leaving. Ahh."] }); }
        await cine([
          { at: gate, yaw: PI / 2, from: [0.2, 2.5, 1.4], to: [0.2, 2.1, 0.5], look: [0.6, 0.9, -5], sec: 5.5, fov: 64, say: ['rickley', "That's… Herb? ERIC? You're… y'all are ALIVE?"] },
          { at: g(-5, -6), yaw: PI / 2, from: [-0.9, 1.05, 2.3], to: [-0.7, 1, 2], look: [0, 0.75, 0], sec: 4.2, fov: 42, say: ['herb', "We were gonna write, boss. It got awkward."] },
          { at: g(-3, -4), yaw: PI / 2, from: [0.9, 1.5, 1.9], to: [0.6, 1.45, 1.6], look: [0, 1.25, 0], sec: 4.6, fov: 38, say: ['rickley', "…Nineteen pigs. Nineteen— I ain't cryin'. It's the APPLES. Everybody shut up and get the gate."] },
          ...late,
        ], cast);
        alliesOn('hwangGate');
      },
        o: [{ t: 'defend', text: "Break the brigade at Hwang's gate", at: ['hwangGate', -8, 0], r: 26, secs: 105, hp: 120, label: 'Your friends', waves: [[['grillbot', 4], ['spitter', 2]], [['skewerhound', 4], ['bomber', 1]], [['tenderizer', 2], ['spitter', 2]], [['bomber', 3], ['tenderizer', 2]]] }] },
      { say: [['charig', "He's in the court. He's setting the table. He's only put out ONE chair."]],
        o: [{ t: 'boss', kind: 'boss_allen', arena: 'hwangCourt', lv: 32, text: 'Sit Allen B. Hwang down to dinner',
          intro: () => [
            { at: 'hwangCourt', from: [9, 1.4, 18], to: [5, 1.5, 11], look: [0, 1.8, 0], sec: 4.5, say: ['allen', 'You came! And you brought… oh, you brought SIDES.'] },
            { at: 'hwangCourt', from: [-1.3, 1.6, 2.6], to: [-1, 1.7, 2.1], look: [0, 1.75, 0], sec: 3.6, fov: 36, say: ['kenji', 'We made you something.'] },
            { at: 'hwangCourt', from: [1.2, 1.7, 2.5], to: [0.9, 1.75, 2], look: [0, 1.75, 0], sec: 3.6, fov: 34, say: ['allen', 'Is that… TOFU? Get that AWAY from me. I am having PORK.'] },
            { at: 'hwangCourt', from: [0, 1, 7], to: [0, 1.2, 5], look: [0, 2.2, 0], sec: 3.6, say: ['allen', 'EARWHEN! Get up! DINNER! The GRAND FEAST is SERVED!'], on: () => { sfx('bell'); G.ctx.vfx.shake(0.6, 0.7); } },
          ],
          taunts: [['allen', "You'd pair so well with fried rice!"], ['rickley', "That's for my MAILBOX, Hwang!"], ['allen', 'I can already hear the sizzle!'], ['charig', 'Allen! It\'s me! It\'s— okay, he\'s busy, I\'ll wait!'], ['allen', "I'm not EMPTY! I'm just… there's ROOM!"]] }] },
      { in: () => ending(), o: [] },
    ],
    ready: [
      ['rickley', "Well. Farm's still here."],
      ['rickley', 'Hogs are movin\' their stuff between the woods and the pen. Say they want "both". I said there\'s three sisters live on this farm and that\'s the number, but there\'s always a light on.'],
      ['kingger', 'Final analysis. Survival odds at the start of all this: 11%. I did not tell anyone. I rounded it up to 62%.'],
      ['rickley', "…It was ALWAYS eleven?"],
      ['kingger', 'You were all doing so well.'],
      ['rickley', "Allen says he'll still come by. 'Cardio'. And there's folks on that board need helpin', and hotter tables than his out there. Kingger built a dial. 'Course he did."],
      ['rickley', "You done good, Kenji. Sit down. Eat somethin'."],
    ],
    reward: { xp: xpFor(29, 2.5), truffles: 3000, gear: ['greatfork'], mods: ['charcuterie_board'], items: { slop: 500, supercharger: 2, polarizer: 1, goldleaf: 8, charcoal: 10 }, flags: ['epilogue'] },
    onDone: () => {
      G.s.tierMax = Math.max(G.s.tierMax, 1);
      later(5, () => { if (flag('epilogue') === 1) { setFlag('epilogue', 2); G.ctx.ui.open('victory'); } });
    },
  },
];

/** Allen, the tofu, and the fourth ingredient. */
async function ending(): Promise<void> {
  const gate = 'hwangCourt' as const;
  G.ctx.gfx.setHour(18.6);
  const at = (x: number, z: number): [typeof gate, number, number] => [gate, x, z];
  const allen = actor('allen', at(0, 0), PI, 'sit');
  const charig = actor('charig', at(0, -6), 0, 'idle');
  // his table: one plate, one chair, and the one Charig brings
  const set = new THREE.Group(), C = ANCHORS[gate], wood = G.ctx.gfx.mat('planks', { color: 0x8a6446 }), cloth = G.ctx.gfx.mat('fabric', { color: 0xf0e8da });
  const box = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, p: THREE.Object3D = set) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y + h / 2, z); q.castShadow = q.receiveShadow = true; p.add(q); };
  const chair = (x: number, z: number, yaw: number) => { const c = new THREE.Group(); box(wood, 0, 0.4, 0, 0.46, 0.05, 0.44, c); box(wood, 0, 0.45, -0.2, 0.44, 0.5, 0.04, c); for (const i of [-0.19, 0.19]) for (const k of [-0.18, 0.18]) box(wood, i, 0, k, 0.045, 0.4, 0.045, c); c.position.set(x, 0, z); c.rotation.y = yaw; set.add(c); return c; };
  box(cloth, 0, 0.66, -0.78, 1.15, 0.035, 0.85); for (const i of [-0.5, 0.5]) for (const k of [-1.12, -0.44]) box(wood, i, 0, k, 0.06, 0.66, 0.06);
  for (const [x, z, r] of [[0, -0.55, 0.15], [0.36, -0.78, 0.13]]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.7, 0.02, 24), G.ctx.gfx.mat('marble', { color: 0xffffff })); q.position.set(x, 0.706, z); set.add(q); }
  box(G.ctx.gfx.mat('plaster', { color: 0xfaf3df }), 0, 0.715, -0.55, 0.11, 0.05, 0.08);
  chair(0, 0.02, PI);
  const second = chair(1.02, -0.78, -PI / 2);
  second.visible = false;
  set.position.copy(G.ctx.world.ground(C.x, C.z));
  G.ctx.scene.add(set);
  let joined = false;
  const settle = () => { sitOn(allen, C.x, C.z, PI, 0.45); if (joined) sitOn(charig, C.x + 1.02, C.z - 0.78, -PI / 2, 0.45); };
  const rest = [actor('rickley', at(-3.5, -5), 0.4), actor('kingger', at(-4.6, -3.4), 0.7), actor('kioff', at(3.6, -5), -0.4), actor('trout', at(4.6, -3), -0.8), actor('falafelphil', at(5.2, -1), -1.2), actor('hog', at(-5.4, -1.2), 1.1), actor('earwhen', at(6.5, 3), -1.9, 'sit'), actor('kian', at(-2.2, -6.4), 0.2)];
  const quincy = flag('quincy.in') ? actor('quincy', at(2.4, -6.2), -0.2) : null;
  if (quincy) rest.push(quincy);
  if (flag('theodore.in')) rest.push(actor('theodore', at(6.4, -4.4), -1));
  const M = PI; // look from the guests towards Allen
  const shots: Shot[] = [
    { at: gate, yaw: M, from: [2.2, 1.3, 4.6], to: [1.6, 1.3, 3.6], look: [0, 1, 0], sec: 4.5, say: ['allen', "Fine… FINE! I'll… I'll try the tofu."] },
    { at: gate, yaw: M, from: [-0.9, 1.2, 1.9], to: [-0.7, 1.2, 1.6], look: [0, 1.15, 0], sec: 4.2, fov: 34, say: ['allen', '*chews* …Oh.'], on: () => sfx('eat') },
    { at: gate, yaw: M, from: [0.9, 1.2, 1.8], to: [0.6, 1.2, 1.45], look: [0, 1.15, 0], sec: 4.6, fov: 32, say: ['allen', "It's good. It's really… it's the best thing I've ever…"] },
    { at: gate, yaw: M, from: [0, 1.25, 2], to: [0, 1.2, 1.5], look: [0, 1.15, 0], sec: 4.2, fov: 30, say: ['allen', "…I'm still hungry."] },
    { at: gate, yaw: 0, from: [3, 1.6, 1.5], to: [2.4, 1.6, 0.5], look: [-3, 1.3, -5], sec: 4.2, say: ['rickley', "Well, hell. We got the recipe wrong."] },
    { at: at(0, -6), yaw: 0, from: [-1, 1.5, 2.2], to: [-0.7, 1.5, 1.8], look: [0, 1.45, 0], sec: 5, fov: 38, say: ['phone', '…ten percent. IMAGE LOADED.'], on: () => sfx('success') },
    { at: at(0, -6), yaw: 0, from: [0.9, 1.5, 2], to: [0.6, 1.5, 1.7], look: [0, 1.45, 0], sec: 6, fov: 34, say: ['charig', "It's us. It's just a picture of us. At the lunch table. That's step four. That's… oh, it was never an *ingredient*."] },
    { at: gate, yaw: M, from: [-4, 1.6, 2.4], to: [-3, 1.5, 1.8], look: [0, 0.9, 0.6], sec: 5.2, say: ['charig', '*drags over a second chair* Hi, Allen. …You saving me half?'], on: () => { joined = second.visible = true; G.ctx.gfx.setHour(18.7); charig.play('sit', { loop: true, fade: 0 }); charig.update(0.05); } },
    { at: gate, yaw: M, from: [-0.8, 1.2, 1.7], to: [-0.6, 1.2, 1.4], look: [0, 1.15, 0], sec: 5, fov: 32, say: ['allen', '…I waited. At twelve. I waited every day.'] },
    { at: at(3.6, -5), yaw: 0, from: [-1, 1.5, 2], look: [0, 1.5, 0], sec: 3.4, fov: 38, say: ['kioff', "I'm sorry. I'm really sorry, man."] },
    ...(quincy ? [
      { at: gate, yaw: M, from: [-0.9, 1.2, 1.8], to: [-0.7, 1.2, 1.5], look: [0, 1.15, 0], sec: 5, fov: 34, say: ['allen', "Quincy. What we said about your brother. …That was a rotten thing to do. I had a HAT made."] },
      { at: at(2.4, -6.2), yaw: 0, from: [-0.9, 1.55, 2], to: [-0.6, 1.55, 1.7], look: [0, 1.5, 0], sec: 4.4, fov: 36, say: ['quincy', "Yeah. It was. …He liked the hat, actually. Don't push it."] },
      { at: at(2.4, -6.2), yaw: 0, from: [0.9, 1.5, 3.4], to: [0.7, 1.5, 3], look: [0, 1.3, 0], sec: 3.8, say: ['kenji', 'But what did he actually DO—'] },
      { at: gate, yaw: 0, from: [0, 2, 3], look: [0, 1.4, -6], sec: 2.4, say: ['crowd', 'NO.'] },
    ] as Shot[] : []),
    { at: gate, yaw: M, from: [-1, 1.35, 1.9], to: [-0.7, 1.3, 1.6], look: [0, 0.95, 0.2], sec: 5.5, fov: 36, say: ['sign', 'Allen looks at the plate. He picks up the knife. Very carefully, he cuts it down the middle.'] },
    { at: gate, yaw: M, from: [0.4, 1.2, 1.6], to: [0.2, 1.2, 1.3], look: [0, 1.15, 0], sec: 4.5, fov: 30, say: ['allen', "…Huh. I'm *full*."] },
    { at: gate, yaw: M, from: [-7, 2.4, 8], to: [-12, 9, 17], look: [0, 1, 0], sec: 8, say: ['rickley', 'Table for one, my foot. Kingger! Get more chairs!'], on: () => { for (const r of rest) r.play('cheer', { loop: true }); } },
  ];
  for (const s of shots) { const f = s.on; s.on = () => { f?.(); settle(); }; }
  settle();
  try { await cine(shots, [allen, charig, ...rest]); } finally { set.removeFromParent(); }
}
