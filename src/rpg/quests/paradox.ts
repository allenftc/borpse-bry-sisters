/** The other universe and what happens when it stops being true: clipping into the Kebab Kingdom, its collapse, and the twelve o'clock it was all built on. */
import * as THREE from 'three';
import type { ActorView, AnimName, CharId } from '../core/types';
import { G, actor, bark, cine, flag, later, lock, pick, playerDist, questDone, questLive, radio, setFlag, sfx, spot, stageOf, wait, xz, type Pos, type Shot } from './core';
import type { Stage } from './defs';
import { ANCHORS, type AnchorId } from '../core/layout';
import { mat } from '../world/materials';
import { realm } from './realms';
import { ring } from '../enemies/bosses/allen';

const PI = Math.PI;
export const go = async (a: AnchorId, yaw = ANCHORS[a].yaw, dx = 0, dz = 0) => { G.ctx.player.teleport(ANCHORS[a].x + dx, ANCHORS[a].z + dz, yaw); await wait(0.25); };

/* ───────── actors that stay after the scene is over ───────── */
let cast: ActorView[] = [];
export function clearCast() { for (const v of cast) { v.root.removeFromParent(); v.dispose(); } cast = []; }
function extra(id: CharId, at: Pos, yaw: number, anim?: AnimName, size?: [number, number]): ActorView {
  const v = actor(id, at, yaw, anim);
  if (id === 'allen') { v.attach('handR', null); v.attach('handL', null); }
  if (size) v.root.scale.set(size[0], size[1], size[0]);
  cast.push(v);
  return v;
}
/** Allen at eleven, and every year after: wider and a little taller. */
const SMALL: [number, number] = [0.66, 0.9];
/** Friends at the age they were. */
const YOUNG: [number, number] = [0.84, 0.84];

/* ───────── the way in ───────── */
async function fall() {
  const { ctx } = G;
  sfx('noclip');
  ctx.vfx.shake(0.8, 1.2);
  await ctx.ui.fade(true, 0.35);
  await go('kebabHole', PI);
  await wait(0.2);
  setFlag('kebab.clipped');
  void ctx.ui.fade(false, 1.2);
  await cine([
    { at: [22, -420], yaw: PI, from: [60, 150, -30], to: [30, 95, -10], look: [0, 0, 60], look2: [0, 0, 90], sec: 5.5, fov: 62, say: ['kenji', 'Floor. Floor. No floor. SKY. Why is there SKY under the FLOOR—'] },
    { at: 'kebabPlaza', yaw: 0, from: [-26, 13, 40], to: [-12, 9, 30], look: [0, 12, -40], sec: 4.6, say: ['kioff', '*crackle* …nji? Kenji! You clipped OUT the other side! That is not our sky! Do you have… do you have TWO moons?'] },
    { at: 'kebabHole', yaw: PI, from: [2.4, 1.3, 4], to: [1.6, 1.2, 2.6], look: [0, 0.8, 0], sec: 3, say: ['kenji', "One of them's been bitten."] },
  ]);
}
/** Comes before the first old stage of "Long Live the King". */
export const WAY_IN = (): Stage[] => [
  { o: [{ t: 'talk', npc: 'kioff', text: 'Ask Kioff where the Kebab Kingdom is', s: [
    ['kioff', "So I looked up the Hundred-Spice Blend. It's not in the valley. It's not in Puyallup. It's not on Earth. I searched by smell."],
    ['kioff', 'But the yellow wall has smelled of CUMIN since Tuesday.'],
    ['kenji', 'The Backrooms lead somewhere?'],
    ['kioff', "The Backrooms are the gap BETWEEN somewheres. Ours is on this side. On the other side there's another one. Same mountains. Same sky, roughly. Different lunch."],
    ['kioff', "And there's another me in there. I've heard him, through the wall, hammering. His name's Kian. We've never met. He left me a note once. It said 'PLEASE close your doors'."],
    ['kioff', "You can't just walk through, though. The level's got a landlord. Three lights hold the floor up. Break them, beat what comes, and the floor at the core stops being a floor."],
  ] }] },
  { o: [{ t: 'goto', text: 'Go back into the yellow rooms', at: 'backroomsEntry', r: 45 }] },
  { say: [['kioff', "*crackle* Don't bother remembering the way. If you turn around, it isn't there any more. That's not you. It does that."], ['kenji', "It's bigger than last time."], ['kioff', "It's bigger than last SECOND."]],
    o: [{ t: 'use', text: 'Break the lights that hold the level up', verb: 'Smash the buzzing light', hold: 1.6, prop: 'lantern', sfx: 'shatter', guard: [['hallCrawler', 2], ['nullMesh', 1]], spots: [[3032.5, 3012.5], [2962.5, 2987.5], [3027.5, 2972.5]],
      on: () => G.ctx.vfx.shake(0.5, 0.7), say: [['kioff', 'One! The hum went flat! The hum has never gone FLAT!'], ['sign', 'Somewhere behind you, a great many walls change their minds.'], ['kioff', "That's three. Kenji, the core's sagging. Something's holding it up by HAND."]] }] },
  { o: [{ t: 'kill', text: 'Conquer the Backrooms: evict the landlords', camps: [
    { at: ['backroomsCore', -6, 6], g: [['hallCrawler', 3]], elite: true, r: 5, say: ['sign', 'THE LANDLORD: "You have been in this room for eleven years. Rent is due."'] },
    { at: ['backroomsCore', 7, -3], g: [['nullMesh', 3], ['glitchTurret', 1]], elite: true, r: 5, say: ['kenji', "I'd like my deposit back."] },
  ] }] },
  { say: [['kioff', 'It let go. The floor is just… a picture of a floor now. Kenji. Walk on it like you mean it.']],
    o: [{ t: 'use', text: 'Clip through the floor at the core', verb: 'Fall through. On purpose', hold: 1.2, prop: 'none', spots: ['backroomsCore'], on: () => void fall() }] },
  { o: [{ t: 'talk', npc: 'kian', text: 'Talk to the person hammering by the tear', s: [
    ['kian', 'Silav! Careful of the edge, it is still wet. You are Kenji. I have heard you through the wall. You say "ow" a lot.'],
    ['kenji', 'You look exactly like Kioff.'],
    ['kian', 'Kioff looks like ME. Ask him which of us finished building his side of the door.'],
    ['kian', "I'm Kian. My family is from up there, in those mountains. We are Kurds. People are always telling us our home is not on their map. And now look at you, standing in a whole world that is not on yours! So. Welcome. Sit. There is tea."],
    ['kenji', "There's always tea."],
    ['kian', "There is ALWAYS tea. So. Three weeks ago a man fell out of this hole holding a fork. He looked around and said, 'Who is in charge of lunch?' By evening he had a crown."],
    ['kenji', "That's Allen."],
    ['kian', "We are not allowed to say so. My grandmother has an old story about a king like him, Zuhak. Two snakes grew out of his shoulders, and they had to be fed every day, and nobody could ever feed them enough."],
    ['kenji', 'What happened to him?'],
    ['kian', "Kawa the blacksmith happened. And when it was over, Kawa lit a fire on the mountain so that everyone would know. Everybody remembers the hammer. I always liked the fire better."],
    ['kian', "The gate is down the road. There's a falafel man who can help. I'll keep the door open. Somebody has to stay with a door, or it is only a hole."],
  ] }] },
];

/* ───────── everything comes apart ───────── */
let junk: THREE.InstancedMesh | null = null, jt = 0, hourT = 0, rumble = 0;
const seeds: number[][] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), S = new THREE.Vector3();
const ending = () => { const s = stageOf('q7b_paradox'); return s >= 1 && s <= 3; };
function collapse(dt: number) {
  const on = ending() && realm() === 'kebab' && !G.busy;
  if (!on && !ending() && junk) { junk.removeFromParent(); junk.geometry.dispose(); junk = null; }
  if (!ending() || realm() !== 'kebab') return;
  const { ctx } = G, p = ctx.player.pos;
  if (!junk) {
    junk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat('plaster', { color: 0xd8b070 }), 140);
    junk.castShadow = true; junk.frustumCulled = false;
    for (let i = 0; i < 140; i++) seeds[i] = [(Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, Math.random(), 0.7 + Math.random() ** 2 * 5, Math.random() * 6, 0.3 + Math.random()];
    ctx.scene.add(junk);
  }
  jt += dt;
  for (let i = 0; i < 140; i++) {
    const [x, z, o, s, r, k] = seeds[i], t = (jt * 0.03 * k + o) % 1, cx = ANCHORS.kebabPlaza.x, cz = ANCHORS.kebabPlaza.z;
    junk.setMatrixAt(i, M.compose(A.set(cx + x, ctx.world.heightAt(cx + x, cz + z) - 1.5 + t * t * 70, cz + z), Q.setFromEuler(E.set(jt * 0.3 * k + r, jt * 0.2 * k, r)), S.set(s, s * 0.5, s * 0.8)));
  }
  junk.instanceMatrix.needsUpdate = true;
  // the day runs backwards
  if ((hourT -= dt) <= 0) { hourT = 1.2; ctx.gfx.setHour(ctx.gfx.hour - 0.4); }
  if ((rumble -= dt) <= 0) {
    rumble = 5 + Math.random() * 6; ctx.vfx.shake(0.45, 1.1); sfx('slam');
    const a = Math.random() * 6.28, q = new THREE.Vector3(p.x + Math.sin(a) * 9, 0, p.z + Math.cos(a) * 9); q.y = ctx.world.heightAt(q.x, q.z);
    ctx.vfx.dust(q, 20); ctx.vfx.bolt(q.clone().setY(q.y + 30), q, 0xffd860);
    if (Math.random() < 0.5) bark(pick(['kebabM', 'kebabF'] as const), pick(['My shop is going UP!', 'Is this the election?!', 'The clock! Look at the CLOCK!', 'I left soup on!']));
  }
}

/* ───────── eleven years ago ───────── */
/** Shots written in map axes (x to the east) for a scene that faces north. */
const east = (l: Shot[]): Shot[] => { const f = (v: Shot['from']): Shot['from'] => [-v[0], v[1], v[2]]; return l.map((q) => ({ ...q, from: f(q.from), look: f(q.look), to: q.to && f(q.to), look2: q.look2 && f(q.look2) })); };
const L = 'warLunch' as const, T: Pos = [L, -3.2, 0];
const at = (x: number, z: number): Pos => [L, -3.2 + x, -0.3 + z];
async function back() {
  const { ctx } = G;
  sfx('rewind'); ctx.vfx.shake(1, 2);
  await ctx.ui.fade(true, 0.6);
  setFlag('war.seen');
  await go(L, PI, -3.2, 3.4);
  clearCast();
  // benches are at z ±0.85 from the table centre
  const allen = extra('allen', at(-0.5, 0.85), PI, 'sit', SMALL), charig = extra('charig', at(0.5, 0.85), PI, 'sit', YOUNG), rickley = extra('rickley', at(1.4, -0.85), 0, 'sit', [0.9, 0.9]), guppy = extra('pathguppy', at(-1.5, -1.1), 0, 'idle', [0.55, 0.55]);
  void rickley;
  (await import('../chars/chars')).setCursed(charig, false);
  extra('kioff', [L, 8.4, -2.4], -PI / 2, 'idle', YOUNG); extra('kingger', [L, 9.6, -1.4], -PI / 2, 'talk', YOUNG); extra('trout', [L, 7.4, -1.2], -PI / 2, 'idle', [0.7, 0.7]);
  for (const [i, x, z, y] of [[0, 9, -3.75, PI], [1, 2.6, -3.75, PI], [2, 3.8, -5.45, 0], [3, -9, -3.75, PI], [1, -9.8, -5.45, 0], [0, 9.9, 0.35, 0]] as const) extra((['villagerM1', 'villagerF1', 'villagerM2', 'villagerF2'] as const)[i], [L, x, z - 1.5 + 1.5], y, 'sit', YOUNG);
  void ctx.ui.fade(false, 1);
  ctx.ui.banner('Eleven years ago', 'AL Gen Ed · fourth period · a minute to twelve', 'area');
  await cine(east([
    { at: T, yaw: 0, from: [9, 3, 8], to: [5, 2.2, 5.5], look: [0, 1, 0], sec: 5, say: ['kenji', "This is… school. That's US. That's everybody."] },
    { at: T, yaw: 0, from: [1.6, 1.55, -1.9], to: [1, 1.4, -1.5], look: [-0.1, 0.95, 0.6], sec: 5, fov: 40, say: ['charig', "So then the chicken says it's a WITCH— Allen. Allen, you're not even eating."], talk: charig },
    { at: T, yaw: 0, from: [0.5, 1.35, -1], to: [0.2, 1.3, -0.75], look: [-0.5, 1.0, 0.8], sec: 5.5, fov: 34, say: ['young', "I'm doing the grape. Hold still, it rolls. …There. That's yours. That's exactly half."], talk: allen },
    { at: T, yaw: 0, from: [-2.6, 1.6, 2.9], to: [-2, 1.5, 2.4], look: [0.2, 0.9, 0], sec: 5, fov: 40, say: ['rickley', "That boy'd cut a PEA in two if you let him. Gimme your crusts, son." ] },
    { at: T, yaw: 0, from: [0.9, 1.4, -1.2], to: [0.6, 1.35, -0.95], look: [0.3, 1, 0.8], sec: 4.6, fov: 36, say: ['charig', "Somebody should take a picture. Nobody ever takes a picture of LUNCH."], talk: charig },
  ]));
  void guppy;
}
async function photo() {
  const { ctx } = G;
  sfx('camera'); void ctx.ui.fade(true, 0.03).then(() => ctx.ui.fade(false, 0.5));
  await cine(east([
    { at: T, yaw: 0, from: [0.1, 1.5, -2.6], look: [0, 0.95, 0.6], sec: 5.5, fov: 44, say: ['young', 'Did you get my good side? I only have the one.'] },
    { at: T, yaw: 0, from: [0.1, 1.5, -2.6], to: [0.1, 1.5, -2.3], look: [0, 0.95, 0.6], sec: 5.4, fov: 44, say: ['kenji', "…It's the photo. On Charig's phone. The one that won't load. *I* took it."] },
  ]));
  sfx('bell');
}
async function shove() {
  const { ctx } = G;
  await ctx.ui.fade(true, 0.5);
  clearCast();
  await go('warWall', -PI / 2, -9, 3.5);
  const w = (x: number, z: number): Pos => ['warWall', x, z];
  const allen = extra('allen', w(-2.2, 0), -PI / 2, 'idle', SMALL), kioff = extra('kioff', w(-3.3, 0.1), PI / 2, 'idle', YOUNG), charig = extra('charig', w(-9, -2), PI / 2, 'idle', YOUNG);
  (await import('../chars/chars')).setCursed(charig, false);
  extra('kingger', w(-6.4, 1.8), PI / 2, 'cheer', YOUNG); extra('trout', w(-6.6, -1.4), PI / 2, 'idle', [0.7, 0.7]);
  void ctx.ui.fade(false, 0.6);
  const W = 'warWall' as const;
  await cine([
    { at: W, yaw: PI / 2, from: [4, 2, -9], to: [3, 1.8, -7], look: [0, 1, -2], sec: 4.6, say: ['kioff', "Ha! Cornered! No more trays, AL! Say Gen Ed's better!"], talk: kioff },
    { at: W, yaw: PI / 2, from: [1, 1.2, -4], to: [0.7, 1.15, -3.5], look: [0, 0.95, -2.2], sec: 5, fov: 38, say: ['young', "It IS quite good. Your pudding's good. Do you want half my—"], talk: allen },
    { at: W, yaw: PI / 2, from: [-3.6, 1.5, -3.4], to: [-3.3, 1.45, -2.9], look: [0, 0.95, -2.9], look2: [0, 0.95, -2], sec: 3, say: ['kioff', 'BOOP.'], talk: kioff, on: () => { kioff.play('punch'); later(0.45, () => { sfx('noclip'); ctx.vfx.shake(0.5, 0.5); allen.root.visible = false; ctx.vfx.burst(new THREE.Vector3(ANCHORS[W].x, 1.1, ANCHORS[W].z), { count: 40, color: 0xffd860, speed: 5, size: 0.12, life: 0.8 }); }); } },
    { at: W, yaw: PI / 2, from: [2.6, 1.6, -2.2], to: [2.2, 1.6, -2.6], look: [0, 1.3, -4.4], sec: 4.6, fov: 42, say: ['kioff', "…Where'd he go? He went IN the wall. Ha! …Ha. He'll be back in, like, four seconds."], talk: kioff },
    { at: W, yaw: PI / 2, from: [0.6, 1.5, -5.2], to: [0.3, 1.4, -3], look: [0, 1.2, 0], sec: 3.4, say: ['sign', 'You put your hand on the wall. It is warm. It is yellow on the inside.'] },
  ]);
  await ctx.ui.fade(true, 0.4);
  sfx('noclip');
  clearCast();
  await go('warYellow', 0, 0, 5);
  year(0);
  void ctx.ui.fade(false, 1);
  ctx.ui.banner('Day 1', 'On the other side of the wall', 'area');
  radio(['young', "Very funny! You can let me out now! …It's nearly twelve. They'll come at twelve."], ['kenji', "He can't see me. I don't think I've happened to him yet."]);
}
const YEARS: [string, [number, number]][] = [['Day 1', SMALL], ['Day 40', [0.74, 0.93]], ['Day 900', [0.92, 1]], ['Day 4,015', [1.16, 1.12]]];
let him: ActorView | null = null;
function year(n: number) {
  him?.root.removeFromParent(); him?.dispose(); cast = cast.filter((v) => v !== him);
  him = extra('allen', ['warYellow', 0, -0.85], 0, 'sit', YEARS[n][1]);
}
/** You leave food where he will find it. The days go by. */
async function leave(i: number) {
  const { ctx } = G, n = i + 1, Y = 'warYellow' as const;
  await wait(0.4);
  await ctx.ui.fade(true, 0.5);
  sfx('bell');
  year(n);
  void ctx.ui.fade(false, 0.8);
  ctx.ui.banner(YEARS[n][0], ['', 'He found the water', 'He has stopped looking at the door', 'Twelve o\'clock'][n], 'area');
  const say: Shot[][] = [[], [
    { at: Y, yaw: 0, from: [1.6, 1.4, 2], to: [1.2, 1.3, 1.6], look: [0, 1, -0.7], sec: 6, fov: 40, say: ['young', "Somebody left water. In a row! Like a path! …I'll save half. In case it's somebody's."] },
  ], [
    { at: Y, yaw: 0, from: [-1.5, 1.4, 1.8], to: [-1.1, 1.3, 1.4], look: [0, 1.05, -0.7], sec: 5, fov: 38, say: ['allen', 'Nine hundred. Bell went. Saved half.'] },
    { at: Y, yaw: 0, from: [0, 1.3, 2.4], to: [0, 1.3, 2], look: [0, 0.9, 0.2], sec: 4.6, fov: 36, say: ['allen', "The other plate's for Charig. He's just late. He gets late."] },
  ], [
    { at: Y, yaw: 0, from: [2, 1.5, 2.2], to: [1.4, 1.35, 1.6], look: [0, 1.15, -0.7], sec: 5, fov: 40, say: ['sign', 'The bell goes. He looks at the door for exactly one minute. He has got very good at knowing how long a minute is.'] },
    { at: Y, yaw: 0, from: [-0.8, 1.35, 1.2], to: [-0.5, 1.3, 0.9], look: [0, 1.2, -0.8], sec: 5, fov: 32, say: ['allen', "…I'm so hungry."] },
    { at: Y, yaw: 0, from: [0.1, 1.5, 1.5], to: [0.1, 1.35, 1.1], look: [0, 0.85, 0], sec: 6.5, fov: 34, say: ['sign', 'He eats his half. Then, very slowly, he reaches over and eats the other half.'], on: () => him?.play('eat', { loop: true }) },
    { at: Y, yaw: 0, from: [0.6, 1.35, 0.9], to: [0.4, 1.3, 0.7], look: [0, 1.25, -0.8], sec: 5, fov: 28, say: ['allen', "It didn't help. Why didn't that help?"] },
  ]];
  await cine(say[n]);
}
async function four() {
  const { ctx } = G;
  await ctx.ui.fade(true, 0.5);
  him = null;
  clearCast();
  await go('warLab', 0, -5, 2.4);
  const B = 'warLab' as const, big = extra('allen', [B, 2.4, 1.4], PI, 'idle', [1.16, 1.12]);
  void ctx.ui.fade(false, 0.7);
  ctx.ui.banner('Four seconds later', 'AL Heights, the lab. Twelve o\'clock', 'area');
  await cine(east([
    { at: B, yaw: 0, from: [-5, 2.2, -4], to: [-3.4, 1.9, -2.6], look: [2.4, 1.1, 1.4], sec: 4.6, say: ['allen', "Charig? It's twelve. I'm back. I— I had half. I had your half. I'm sorry. I'll make you another."], talk: big },
    { at: B, yaw: 0, from: [2.4, 1.5, -1.6], to: [2.4, 1.45, -1.1], look: [2.4, 1.2, 1.4], sec: 4.4, fov: 34, say: ['sign', 'Nobody is there. They were all at lunch.'] },
    { at: B, yaw: 0, from: [3.8, 1.5, -1], to: [3.4, 1.4, -0.6], look: [2.4, 1.2, 1.4], sec: 4.6, fov: 32, say: ['allen', "…There's ROOM. There's so much room."], talk: big },
    { at: B, yaw: 0, from: [-3, 2, -1], to: [-3.6, 2.1, -2], look: [3, 1.4, 4], sec: 4.6, say: ['sign', 'He eats the experiment. Then the bench it was on. Then he looks at the wall.'], on: () => { big.root.rotation.y = 0; big.play('eat', { loop: true }); sfx('chomp'); ctx.vfx.shake(0.6, 0.8); ctx.vfx.dust(new THREE.Vector3(ANCHORS[B].x + 2.4, 1, ANCHORS[B].z + 4.5), 30); } },
    { at: B, yaw: 0, from: [0.4, 1.4, 1], to: [0.9, 1.35, 2], look: [2.4, 1.3, 6], sec: 5, say: ['kenji', "He didn't go bad. He went *hungry*. He's still sitting at that table."], on: () => { big.root.visible = false; } },
  ]));
}
async function home() {
  const { ctx } = G;
  sfx('bell'); ctx.vfx.shake(0.6, 1);
  await ctx.ui.fade(true, 0.6);
  clearCast();
  await go('backroomsPortal', PI, -1, 7);
  ctx.gfx.setHour(12);
  void ctx.ui.fade(false, 1);
  ctx.ui.banner('Now', "Gen Ed campus · twelve o'clock", 'area');
  const k = 'backroomsPortal' as const, folk = (['falafelphil', 'babaganoush', 'tzatziki', 'kebabM1', 'kebabF1'] as const).map((c, i) => actor(c, [k, -4 + i * 2, 4 + (i % 2) * 1.4], 0, i % 2 ? 'wave' : 'idle'));
  const a = actor('kioff', [k, 2.6, 8], PI * 0.9), b = actor('kian', [k, 1.4, 5.6], 0);
  await cine([
    { at: k, yaw: 0, from: [6, 2.4, 13], to: [3, 2.2, 10.5], look: [0, 1, 4], sec: 5, say: ['phil', 'We are out! We are all out! …Where are we out INTO? Is that a CAR PARK?'] },
    { at: k, yaw: 0, from: [-1.4, 1.7, 8.6], to: [-0.8, 1.65, 7.9], look: [-2, 1.4, 6.6], sec: 4.6, fov: 42, say: ['kioff', "You're… me. But you've SLEPT."], talk: a },
    { at: k, yaw: 0, from: [-3.6, 1.7, 8], to: [-3.2, 1.65, 7.5], look: [-1.4, 1.45, 5.6], sec: 5.4, fov: 38, say: ['kian', 'You are me, but you leave doors open. Come. Bring a hammer. We have eleven years of wall to fix.'], talk: b },
  ], [...folk, a, b]);
  setFlag('kian.home');
}
/** "Twelve O'Clock". */
export const PARADOX = (): Stage[] => [
  { say: [['kian', "*crackle* Kenji! It's Kian! Look at the clocks! ALL the clocks!"], ['kenji', "They've stopped. They all say twelve."], ['kian', 'Come to the plaza. Quickly. Do not touch anything that is floating.']],
    o: [{ t: 'goto', text: 'Get to the plaza in Kebab Kingdom', at: 'kebabPlaza', r: 24 }] },
  { in: () => { G.ctx.vfx.shake(0.8, 1.5); sfx('bell'); },
    o: [{ t: 'talk', npc: 'kian', text: 'Ask Kian what is happening', s: [
      ['kian', "He was the nail, Kenji. Allen is from YOUR world. He can't be a king here and a cook there at the same time, so this whole place agreed to pretend he was somebody else. That was law number one! It was holding the SKY up!"],
      ['kenji', 'And I called him Allen.'],
      ['kian', "And you called him Allen. It was the truth. I'd have done it too. But now this world is running back to the last moment that made sense, and it's taking the roofs with it."],
      ['kenji', 'Back to when?'],
      ['kian', "Twelve o'clock. I don't know which one. I think that's the thing you came here to find."],
      ['kian', "First we get everybody out. They won't see the door in this. So we do what Kawa did. We light the fires. Big ones. Where there's a fire, people will walk towards it."],
    ] }] },
  { o: [{ t: 'use', text: 'Light the Newroz fires', verb: 'Light the fire', hold: 2, prop: 'fire', keep: true, sfx: 'fire', guard: [['nullMesh', 2]], spots: [['kebabPlaza', -12, 14], ['spiceQuarter', 2, 8], ['sauceWell', -8, 8]], say: [['kian', "One! Biji! They're turning round! They can see it!"], ['kebabF', 'This way! Follow the fire! Leave the carpet! LEAVE THE CARPET, GERALD!'], ['kian', "Three. My grandmother would say it's the wrong month. My grandmother would also be carrying people."]] }] },
  { say: [['kian', "Hold the plaza while they get through! It isn't monsters. It's just… the bits of world that don't want to be looked at."]],
    o: [{ t: 'defend', text: 'Hold the way out while everyone leaves', at: 'kebabPlaza', r: 24, secs: 70, hp: 100, label: 'The people', waves: [[['nullMesh', 4]], [['nullMesh', 3], ['hallCrawler', 2]], [['glitchTurret', 2], ['nullMesh', 3]]] }] },
  { in: back, o: [{ t: 'use', text: 'Take a picture of lunch', verb: 'Take the picture', hold: 1, prop: 'none', spots: [[L, -3.2, -3]], on: () => void photo() }] },
  { in: () => { G.ctx.player.teleport(ANCHORS.warHall.x - 16, 0, PI / 2); clearCast(); G.ctx.ui.banner('The AL Gen Ed War', "Nobody will remember what it was about", 'area'); },
    say: [['charig', "FOOD FIGHT! They took our TABLE!"], ['kingger', "It is a matter of PRINCIPLE! And also of PUDDING!"], ['kenji', "I remember this hallway. I remember it being bigger."]],
    o: [{ t: 'defend', text: 'Survive the food fight in Hallway B', at: 'warHall', r: 20, secs: 75, hp: 100, label: 'AL', gates: [['warHall', 19, 0], ['warHall', -19, 0]], waves: [[['lunchLad', 3], ['lunchLobber', 1]], [['lunchLad', 3], ['lunchLobber', 2]], [['lunchLad', 4], ['lunchLobber', 2]]] }] },
  { in: shove, o: [{ t: 'use', text: 'Leave him something to find', verb: 'Leave the almond water', hold: 1, prop: 'bottle', keep: true, sfx: 'place', spots: [['warYellow', -2.6, 4.6], ['warYellow', -2.6, 1.4], ['warYellow', 2.4, 1.2]], on: () => void leave(Math.min(2, years++)) }] },
  { in: four, say: [['kenji', 'The bell. Every day. He heard it and nobody came.']],
    o: [{ t: 'use', text: 'Pick up what fell off the wall', verb: 'Take the lunch bell', hold: 1.5, prop: 'bell', item: 'lunchbell', spots: [['warLab', -1, 2.6]], sfx: 'bell' }] },
  { in: home,
    o: [{ t: 'talk', npc: 'kian', text: 'Talk to Kian', s: [
      ['kian', 'Everyone is through. Nine hundred and one people and a fountain. Spas, Kenji. Thank you.'],
      ['kenji', "I know how to beat him. He isn't greedy. He's waiting. It's always twelve o'clock and nobody ever came."],
      ['kian', 'Then when you fight him, ring that bell. He will stop. I think some part of him has to look at the door, every time.'],
      ['kenji', "And then?"],
      ['kian', "And then, don't be late."],
      ['kian', "Phil says there's an empty stall in a mall. I'm staying here to help the other me. He has the talent. I have the sleep. The kingdom's still back there, if you want it: one minute past twelve, very quiet. The fall through the core will take you."],
    ] }] },
];
let years = 0;

/* ───────── the bell and the man who can't help listening ───────── */
let offBell: (() => void) | null = null, bellT = 0, held = false;
const allenHere = () => { const b = G.ctx.enemies.boss; return b && b.kind === 'boss_allen' && b.alive ? b : null; };
export function initParadox() {
  clearCast(); him = null; years = 0;
  junk?.removeFromParent(); junk = null;
  offBell?.();
  held = false;
  const c = ANCHORS.backroomsCore, h = ANCHORS.kebabHole;
  const a = G.ctx.interact.add({ id: 'kk:in', pos: G.ctx.world.ground(c.x, c.z + 3).clone(), radius: 3, prompt: () => (flag('kebab.clipped') && !G.event && !G.busy && !G.ctx.enemies.boss ? 'Fall through to the Kebab Kingdom' : null), onUse: () => void (async () => { sfx('noclip'); await G.ctx.ui.fade(true, 0.4); await go('kebabHole', PI); await G.ctx.ui.fade(false, 0.8); })() });
  const b = G.ctx.interact.add({ id: 'kk:out', pos: G.ctx.world.ground(h.x, h.z).clone(), radius: 3, prompt: () => (G.busy || G.ctx.quests.wanted > 0 || G.ctx.enemies.boss ? null : 'Climb back out, to the campus'), onUse: () => void (async () => { sfx('noclip'); await G.ctx.ui.fade(true, 0.4); await go('backroomsPortal', 0, -2, 6); await G.ctx.ui.fade(false, 0.8); })() });
  const r = G.ctx.interact.add({ id: 'bell', pos: G.ctx.player.pos, radius: 50, prompt: () => (allenHere() && bellT <= 0 && G.ctx.arsenal.count('lunchbell') > 0 && !G.busy ? 'Ring the lunch bell' : null), onUse: () => {
    const f = allenHere();
    if (!f) return;
    bellT = 32; held = false;
    sfx('bell'); later(0.5, () => sfx('bell')); later(1, () => sfx('bell'));
    G.ctx.vfx.ring(G.ctx.player.pos.clone(), 14, 0xffe08a, 1);
    ring(f);
  } });
  offBell = () => { a(); b(); r(); };
}
let lost = 0;
export function tickParadox(dt: number) {
  for (const v of cast) v.update(dt);
  collapse(dt);
  bellT = Math.max(0, bellT - dt);
  // died, reloaded or fell out of the past: back in you go
  const s = stageOf('q7b_paradox');
  if (s >= 4 && s <= 7 && realm() !== 'war' && !G.busy) {
    if ((lost += dt) > 3) { lost = -6; void (async () => { await G.ctx.ui.fade(true, 0.4); const a = (['warLunch', 'warHall', 'warYellow', 'warLab'] as const)[s - 4]; await go(a, 0, s === 4 ? -3.2 : s === 5 ? -14 : s === 7 ? -4 : 0, s === 6 ? 5 : s === 5 ? 0 : 3); if (s === 6) year(Math.min(3, years)); G.ctx.ui.fade(false, 0.6); radio(['kenji', "It won't let me out until it's finished remembering."]); })(); }
  } else if (lost > 0) lost = 0;
  if (s === -1 && cast.length && realm() !== 'war') clearCast();
  // he cannot be filled until somebody rings for lunch
  const f = allenHere();
  if (f && questLive('q9_feast') && stageOf('q9_feast') >= 0) {
    if (!G.ctx.arsenal.count('lunchbell')) G.ctx.arsenal.addItem('lunchbell', 1);
    const m = f as typeof f & { mem: Record<string, number> };
    if (f.hp < f.maxHp * 0.3 && !m.mem.rung) {
      f.hp = Math.max(f.hp, f.maxHp * 0.28);
      if (!held) { held = true; bellT = Math.min(bellT, 3); radio(['kingger', "He won't go DOWN! Nothing fills him! Kenji, he isn't even fighting you, he's WAITING!"], ['charig', "It's twelve! In there it's always TWELVE! Ring the BELL!"]); }
    }
  }
}
void playerDist; void questDone; void spot; void xz; void lock;
