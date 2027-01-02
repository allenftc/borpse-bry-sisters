/** Lost pages: the war, the lab, and one very long lunch. */
import type { RegionId } from '../core/types';
import type { Pos } from './core';

export interface Page { id: string; region: RegionId; at: Pos; title: string; text: string }
const p = (id: string, region: RegionId, at: Pos, title: string, text: string): Page => ({ id, region, at, title, text });

export const PAGES: Page[] = [
  p('farm1', 'farm', ['barn', 6, 7], "Rickley's Ledger, page 1", 'Pigs: 19. Goose: 1. Inventor: not yet, thank the Lord.'),
  p('farm2', 'farm', ['hogPen', -7, -3], "Rickley's Ledger, page 2", 'Pigs: 1. Goose: 1. Note: "could use salt". Bought a better lock. He ate it.'),
  p('farm3', 'farm', ['farmhouse', -9, 6], 'County Form 7-S', 'APPLICATION TO RENAME A SISTERHOOD. Applicant must demonstrate that they are not a sister. Page 11 of 11: "Prove it."'),
  p('farm4', 'farm', ['kingger', 6, 8], "Kingger's Notebook: Ignition", 'Trial 41. The corn cannon works. The corn does not survive. Neither did the west wall. Both were volunteers.'),
  p('farm5', 'farm', ['trainingYard', -9, 6], 'Pie Recipe (Sisters)', 'Three apples, one crust, one secret. The secret is more apples. Signed, the Borpse Bry Sisters (the first ones).'),
  p('fv1', 'folkvalley', ['herb', 12, -8], 'Ballad Draft', '"There once was a belly no banquet could fill..." Margin note: rhymes with "spill", "hill", "Bill". Not Bill.'),
  p('fv2', 'folkvalley', ['oldCamp', -8, -4], 'Rebel Minutes', 'Present: Herb, Eric, Farsight, Marin, Steve (pending). Item one: tell Rickley we are alive. Deferred. Item two: bins.'),
  p('fv3', 'folkvalley', ['deepwood', 20, -4], "A Witch's Coop Book", 'Curse of Mild Itching: two newts, one feather. Curse of Forgetting Where The Newts Are: accidentally, ongoing.'),
  p('fv4', 'folkvalley', ['hollowStump', 7, 5], 'Lantern Rules', 'Rule 1: the lantern stays lit. Rule 2: if a hog looks like me and has no lantern, it is not me. Rule 3: do not tell him he looks like me.'),
  p('fv5', 'folkvalley', ['guppyEnd', 14, 10], 'Path Guppy, Private', 'Day 300. Nobody came. Day 301. Practised my face in the water. Extremely scary. Nobody here to see it.'),
  p('tl1', 'troutlake', ['dojo', 10, -8], 'Dojo Rules', '1. Be in the bucket. 2. If you leave the bucket, take the bucket. 3. No lemons.'),
  p('tl2', 'troutlake', ['dojo', -12, 10], 'Letter from Trout', 'Dear Mother. The war is over. I won, technically, by being in a bucket. Please send more bucket.'),
  p('tl3', 'troutlake', ['lakeShrineIsle', -6, 4], 'Shrine Inscription', 'THE TOFU WAITS FOR ONE WHO WOULD RATHER NOT EAT IT.'),
  p('ar1', 'arcade', ['noodleBar', 8, 8], 'High Score Table', '1. CHR 999999. 2. CHR 999998. 3. ALN 0 (ate the joystick).'),
  p('ar2', 'arcade', ['charig', 10, -6], 'Lab Notebook, Shared', 'Experiment 12: the Endless Sandwich. Result: endless. Allen is still testing it. Charig has gone home. Allen has not.'),
  p('ar3', 'arcade', ['arcadeArena', -20, 14], 'Terms of Service, page 40', 'By pressing CONTINUE you agree to: eyes (red, two), tongue (one, large), and to be Player One until further notice.'),
  p('ar4', 'arcade', [200, 520], 'Text Thread', 'Charig: you ok? Allen: hungry. Charig: we just ate. Allen: you just ate. (seen)'),
  p('ge1', 'gened', ['campusQuad', -14, 8], 'War Bulletin #1', 'AL FORCES SEIZE VENDING MACHINE. GEN ED RESPONDS WITH STRONGLY WORDED POSTER.'),
  p('ge2', 'gened', ['lectureHall', 10, 8], 'War Bulletin #9', 'CEASEFIRE DECLARED FOR LUNCH. ALLEN DOES NOT OBSERVE CEASEFIRE END OF LUNCH, BECAUSE LUNCH DOES NOT END.'),
  p('ge3', 'gened', ['kioff', -10, 8], 'Render Log', 'Frame 11: wall transparent. Frame 12: walked through. Frame 13: where is the floor. Frame 14: carpet. Wet.'),
  p('ge4', 'gened', ['backroomsPortal', 12, 10], 'Apology Card (unsent)', 'Dear Allen. Sorry I threw you into a dimension. Please find attached a very good render of flowers.'),
  p('br1', 'backrooms', ['backroomsEntry', 9, -12], 'Scratched on Wallpaper', 'Day 4. There is a vending machine. It sells one thing. The thing is almond water. I have had four hundred.'),
  p('br2', 'backrooms', ['backroomsCore', -12, 9], 'Scratched on Wallpaper, later', 'Day ??. I dreamed of a sandwich cut in half. Woke up. Ate the dream. Charig would have kept his half.'),
  p('kk1', 'kebab', ['falafelphil', -6, 9], 'Royal Decree No. 1', 'HIS MAJESTY IS NOT ALLEN. Anyone saying otherwise will be served.'),
  p('kk2', 'kebab', ['spiceQuarter', 8, -8], 'Royal Decree No. 58', 'Falafel is a rumour. Round food is suspicious. Salad is treason, with dressing.'),
  p('kk3', 'kebab', ['barracks', -10, -12], "Guard's Diary", "Polished my skewer. The King asked how I'd taste. Said 'salty'. He wrote it down."),
  p('kk4', 'kebab', ['tzatziki', 8, 6], 'Overheard', '"Yes, Earwhen. No, Earwhen. I am at the OTHER house." (Deep voice:) "I am the King."'),
  p('kk5', 'kebab', ['sauceWell', -8, 8], 'Curtain Tailor Invoice', 'One (1) royal cape, cut from dining-room curtains, customer insisted on keeping the tassels for later.'),
  p('kk6', 'kebab', ['palaceSteps', 20, 12], "The King's Private Memo", 'Memo to self. The crown goes on AFTER breakfast. Breakfast ends never. Wear the crown during breakfast.'),
  p('pu1', 'puyallup', ['mayorapple', -8, -10], 'Campaign Leaflet', 'VOTE MAYOR APPLE. A CRUNCHY FUTURE. NOBODY EATEN ON MY WATCH (watch was eaten, term pending).'),
  p('pu2', 'puyallup', ['grannysmith', 9, 8], "Granny's Pie Log", 'Pies baked for that boy: 3,201. Thank-yous: 0. Dishes returned: 4, gnawed.'),
  p('pu3', 'puyallup', ['ciderMill', -12, -9], "Pete's Tasting Notes", 'Barrel nine: notes of apple, oak and "let me out". Hiccups: 40 an hour.'),
  p('pu4', 'puyallup', ['earwhenCreamery', -16, -6], 'Creamery Memo', 'EARWHEN. Stop saying DINNER at breakfast. It confuses the cows. Love, management (also Earwhen).'),
  p('pu5', 'puyallup', ['fairground', 10, -14], 'Fair Poster', 'PIE EATING CONTEST. ENTRANTS: 1. WINNER: HIM. PRIZE: ALSO EATEN.'),
  p('pu6', 'puyallup', ['hwangGate', -6, 8], 'Note on the Manor Gate', 'Charig. Lunch is at twelve. I saved you a half. The offer does not expire. The half did.'),
  p('w1', 'wilds', [20, -225], 'Milestone', 'KEBAB KINGDOM: 2 MILES. Somebody has crossed out MILES and written UNIVERSES. Underneath, in crayon: YOU LOOK DELICIOUS.'),
  p('w2', 'wilds', [150, 62], 'Road Notice', 'MISSING: ONE FIRE ENGINE. Last seen being sponsored.'),
];

/** Chests and golden truffles, spread over every region. */
export const CHESTS: Pos[] = [
  ['barn', -6, -6], ['mudPit', 10, 8], [-120, 30], [-400, 40], ['oldCamp', 6, -12], ['deepwood', -24, -6], [-505, -150], ['dojo', 14, 14], [-380, 285], ['noodleBar', -14, 14],
  [215, 450], ['lectureHall', -10, -10], [545, -345], ['backroomsEntry', -7.5, -32.5], [110, -344], ['barracks', 14, -16], ['sauceWell', -20, -14], [140, -600], ['orchard', 28, 24], [505, 300],
  ['hwangGate', -10, -14], ['fairground', -20, 10], [250, -130], [30, 310],
];
export const GOLDEN: Pos[] = [
  ['barn', 0, -9], ['farmGateW', 8, 6], [62, -30], [-66, 12], ['herb', -18, -12], ['hollowStump', 2, -4], ['oldCamp', -14, 10], ['deepwood', 2, 24], ['guppyEnd', -14, -10], [-470, -120],
  ['dojo', -18, -6], ['lakeShrineIsle', 5, -6], [-255, 455], ['noodleBar', 2, -14], ['arcadeDoor', 16, -4], [80, 545], ['campusQuad', 22, -18], ['backroomsPortal', -16, -6], [560, -395], ['kebabGate', -60, 20],
  ['spiceQuarter', -20, 20], ['tandoorFoundry', 12, 18], ['kebabThrone', -14, -18], [150, -440], ['orchard', -24, -20], ['ciderMill', 12, 14], ['ferrisWheel', 8, 8], ['hwangManor', 16, 18], [-40, 300], [150, -105],
];
