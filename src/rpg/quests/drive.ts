/** I-5: two minutes of motorway between the valley and Puyallup. Rickley drives. Kenji stands in the back and shouts left or right. */
import * as THREE from 'three';
import { G, ask, bark, flag, holdCamera, later, lock, questDone, questLive, radio, setFlag, sfx, wait, type Say } from './core';
import { realm } from './realms';
import { ANCHORS } from '../core/layout';
import { EXITS, I5, LANES, i5, type CarKind } from '../regions/i5';

interface Car { g: THREE.Group; kind: CarKind; x: number; z: number; v: number; lane: number; len: number; w: number; spin: number; out: boolean; hit: number; van?: { hp: number; drop: number; t: number } }
interface Drop { g: THREE.Group; x: number; z: number; used: boolean }
interface Drive { south: boolean; s: number; v: number; x: number; vx: number; slip: number; shake: number; cars: Car[]; puddles: Drop[]; boxes: Drop[]; next: number; exit: number; sign: { g: THREE.Group; z: number } | null; vans: number; vanAt: number; talk: number; hum: number; dents: number; loot: number; rammed: number; roll: number; t: number; over: boolean; plat: () => void }
/** Metres of road; at 34 m/s this is a bit under two minutes. */
export const LENGTH = 3500;
const SIZE: Record<CarKind, [number, number]> = { sedan: [4.5, 1.8], pickup: [4.7, 1.8], van: [5.4, 2.1], semi: [14.5, 2.6], bus: [11, 2.6] };
const BED = 0.98;
let d: Drive | null = null, offs: (() => void)[] = [], lines: Say[] = [];
export const driving = () => !!d;
export const driveState = () => d;

/* ───────── what gets said ───────── */
const FIRST: Say[] = [
  ['rickley', "I drive. You stand in the back and holler left or right. That's how my daddy did it and he only hit the one cow."],
  ['kenji', 'How far is Puyallup?'], ['rickley', "Depends who's askin'. Two minutes, or your whole life."],
  ['phone', '*radio* …KPIG, ninety-two point five. Traffic on I-5 southbound: yes.'],
  ['rickley', "See them red vans? Hwang Catering. Used to be one van. Used to be he brought food TO folks."],
  ['rickley', "Swerve INTO 'em if you get the chance. I ain't tellin' you to. I'm just sayin' the word 'swerve' and then the word 'into'."],
  ['kenji', 'Did you know him? Before?'], ['rickley', "He came to the farm on a school trip. Nine years old. Cut his sandwich in two and gave half to a piglet."],
  ['rickley', '…That was your great-aunt. She talked about that sandwich till the day she moved to the coast.'],
  ['kingger', '*radio* I can SEE you on the map! You are a small dot! You are doing wonderfully, small dot!'],
  ['rickley', "There's the mountain. She's out today. That's good luck, or it means it'll rain tomorrow. It's always one of the two."],
];
const FEAST: Say[] = [
  ['rickley', "Last time down this road, I reckon. One way or the other."], ['kenji', 'Are you scared?'], ['rickley', "I'm drivin' a truck full of tofu at a man who ate a library. …Yeah."],
  ['charig', '*radio* I am in the car behind you. I borrowed it. I do not know how to overtake.'], ['trout', '*radio* I am in a bucket in that car. It is going very badly.'],
  ['rickley', "Twelve o'clock, he kept sayin'. All them years. And we was all havin' lunch."],
];
const HOME: Say[] = [
  ['rickley', "North again. Farm'll be right where we left it. That's what I like about it."], ['phone', '*radio* KPIG ninety-two point five. Northbound: also yes.'],
  ['rickley', "Good folks down there. Scared folks, but good."], ['kenji', 'Why does everything smell like that here?'], ['rickley', "That's Tacoma. You don't say nothin' about it. You just roll the window up and respect it."],
];
const AFTER: Say[] = [
  ['rickley', 'Saw Allen at the gas station Thursday. He bought ONE sandwich. Fella behind the counter cried.'], ['phone', '*radio* KPIG with a reminder: the vans now deliver food OUT of the building. Wave at them.'],
  ['rickley', "Herb wants to drive. I said show me your trotters reach the pedals. We're workin' on it."],
];
const EXTRA: Say[] = [
  ['rickley', "Carpool lane. Two pigs or more. I count as a pig. It's honorary."], ['kenji', 'Left! No. Your left! No. …The OTHER truck!'], ['rickley', 'Exit for Southcenter. I parked there in 2009. I been meanin\' to go back for that car.'],
  ['rickley', "Folks in Fife'll sell you a car. Just the one thing. Cars. I admire a town that knows what it's about."], ['rickley', "That's the Wild Raves rollercoaster. Made of wood. Made of GOOD wood. Kingger cried on it."],
];
const OUCH = ["That's a dent!", "I just PAID for that bumper!", 'Left! I said— oh, you said left.', 'Insurance is a rumour, Kenji!', "That fella's wavin'. That ain't a wave."];

/* ───────── getting in and out ───────── */
export async function startDrive(south: boolean) {
  const P = i5.now, { ctx } = G;
  if (d || !P) return;
  G.event = 'i5';
  await ctx.ui.fade(true, 0.5);
  lock(true);
  P.trees();
  ctx.player.teleport(I5.x, I5.z - 1.4, 0);
  const col = ctx.physics.addBox(I5.x, I5.z - 1.5, 14, 2, 0, 0, BED);
  d = { south, s: 0, v: 24, x: 1.8, vx: 0, slip: 0, shake: 0, cars: [], puddles: [], boxes: [], next: 40, exit: 0, sign: null, vans: 0, vanAt: 0.2, talk: 5, hum: 0, dents: 0, loot: 0, rammed: 0, roll: 0, t: 0, over: false, plat: () => ctx.physics.remove(col) };
  for (const l of Object.values(P.cars)) for (const g of l) g.visible = false;
  for (const g of [...P.signs, ...P.puddle, ...P.box]) g.visible = false;
  P.truck.visible = true;
  lines = [...(flag('epilogue') ? AFTER : questLive('q9_feast') && south ? FEAST : south && !flag('i5.driven') ? FIRST : south ? [] : HOME), ...EXTRA.sort(() => Math.random() - 0.5).slice(0, 3)];
  for (let i = 0; i < 6; i++) traffic(60 + i * 62);
  place();
  holdCamera(shot);
  await wait(0.4);
  ctx.ui.banner(south ? 'I-5 South' : 'I-5 North', 'Left and right to steer · forward and back for speed · ram the red vans', 'area');
  await ctx.ui.fade(false, 0.7);
}
async function finish() {
  const { ctx } = G;
  if (!d || d.over) return;
  d.over = true;
  const q = d, a = q.south ? ANCHORS.i5North : ANCHORS.i5South;
  await ctx.ui.fade(true, 0.6);
  stop();
  ctx.player.teleport(a.x, a.z, q.south ? Math.PI / 2 : -Math.PI / 2);
  const first = !flag('i5.driven');
  setFlag('i5.driven');
  if (q.loot) ctx.arsenal.addItem('truffle', q.loot);
  await wait(0.3);
  await ctx.ui.fade(false, 0.8);
  ctx.ui.toast(q.south ? 'Puyallup, 38 miles later' : 'Home, 38 miles later', `${q.loot} truffles off the road · ${q.rammed} vans · ${q.dents} ${q.dents === 1 ? 'dent' : 'dents'}`, '🛻');
  if (first) { ctx.player.addXp(400); radio(['rickley', "Well, we're here. I'll be at the truck when you want home. And now the barrel knows the road, them shrines'll take ya too."]); }
  ctx.save.write();
}
function stop() {
  if (!d) return;
  d.plat(); d = null; G.event = '';
  G.ctx.ui.bar('i5', null);
  holdCamera(null);
  lock(false);
}
async function board(south: boolean) {
  const known = flag('i5.driven') > 0;
  if (G.event || G.busy) return;
  if (G.ctx.quests.wanted > 0 || G.ctx.enemies.boss) return;
  const i = known ? await ask([], ['rickley', south ? 'Puyallup?' : 'Home?'], [{ t: 'Drive', tag: 'I-5' }, { t: 'Sleep in the hay', tag: 'Skip' }, { t: 'Not yet', tag: 'Leave' }])
    : await ask([['rickley', "Puyallup's down the interstate. Past Renton, past Tukwila, past the smell."], ['kenji', "Can't we walk?"], ['rickley', "On I-5? Son, I have seen what happens to a mattress on I-5."]], ['rickley', 'You ready?'], [{ t: 'Get in the back', tag: 'I-5' }, { t: 'Not yet', tag: 'Leave' }]);
  if (i === 0) await startDrive(south);
  else if (i === 1 && known) {
    const a = south ? ANCHORS.i5North : ANCHORS.i5South;
    await G.ctx.ui.fade(true, 0.6);
    G.ctx.gfx.setHour(G.ctx.gfx.hour + 0.7);
    G.ctx.player.teleport(a.x, a.z, south ? Math.PI / 2 : -Math.PI / 2);
    await wait(0.4);
    await G.ctx.ui.fade(false, 0.8);
  }
}
export function initDrive() {
  for (const f of offs) f();
  d = null;
  holdCamera(null);
  offs = (['i5South', 'i5North'] as const).map((id) => {
    const a = ANCHORS[id], south = id === 'i5South';
    return G.ctx.interact.add({
      id: 'drive:' + id, pos: G.ctx.world.ground(a.x, a.z).clone(), radius: 5,
      prompt: () => (G.busy || G.event ? null : G.ctx.enemies.boss || G.ctx.quests.wanted > 0 ? 'Not while you are being chased' : !questDone('q1_bacon') ? 'The truck (Rickley has the keys)' : south ? 'Take I-5 to Puyallup' : 'Take I-5 home'),
      onUse: () => { if (questDone('q1_bacon')) void board(south); },
    });
  });
}

/* ───────── the road ───────── */
const laneFree = (lane: number, z: number, len: number) => d!.cars.every((c) => c.lane !== lane || Math.abs(c.z - z) > (c.len + len) / 2 + 9);
function spare(kind: CarKind): THREE.Group | null { return i5.now!.cars[kind].find((g) => !g.visible) ?? null; }
function traffic(z: number) {
  const r = Math.random(), kind: CarKind = r < 0.56 ? 'sedan' : r < 0.74 ? 'pickup' : r < 0.9 ? 'semi' : 'bus', g = spare(kind), lane = kind === 'semi' || kind === 'bus' ? 2 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 4), [len, w] = SIZE[kind];
  if (!g || !laneFree(lane, z, len)) return;
  // never a wall of cars: at least one lane stays open anywhere on the road
  const row = new Set(d!.cars.filter((c) => Math.abs(c.z - z) < 26).map((c) => c.lane));
  if (row.size >= 2 && !row.has(lane)) return;
  g.visible = true;
  d!.cars.push({ g, kind, x: LANES[lane], z, v: [27, 25, 23, 21][lane] + Math.random() * 2, lane, len, w, spin: 0, out: false, hit: 0 });
}
function van() {
  const g = spare('van');
  if (!g || !d) return;
  g.visible = true;
  const lane = d.x > 0 ? 2 : 1;
  d.cars.push({ g, kind: 'van', x: LANES[lane], z: -46, v: d.v + 9, lane, len: SIZE.van[0], w: SIZE.van[1], spin: 0, out: false, hit: 0, van: { hp: 2, drop: 2.5, t: 0 } });
  d.vans++;
  bark('rickley', ['Red van, comin\' up behind!', 'Another one! Hungry one!', "Here's Hwang's lot again!"][d.vans % 3]);
}
function drop(pool: THREE.Group[], x: number, z: number): Drop | null { const g = pool.find((q) => !q.visible); if (!g) return null; g.visible = true; return { g, x, z, used: false }; }
function place() {
  const P = i5.now!, q = d!;
  P.chunks.forEach((g, k) => { const total = I5.COUNT * I5.LEN, z = ((((k * I5.LEN - q.s) % total) + total) % total) - I5.BACK; g.position.z = I5.z + z; });
  const bump = Math.sin(q.t * 23) * 0.012 * (q.v / 34) + Math.sin(q.t * 7.1) * 0.014;
  P.truck.position.set(I5.x + q.x, bump, I5.z);
  P.truck.rotation.set(0, q.vx * 0.022 + Math.sin(q.t * 9) * q.slip * 0.14, -q.vx * 0.006 + q.roll);
  for (const c of q.cars) { c.g.position.set(I5.x + c.x, c.out ? Math.abs(Math.sin(c.spin * 1.4)) * 1.2 : 0, I5.z + c.z); c.g.rotation.set(0, c.out ? c.spin : 0, c.out ? c.spin * 0.6 : 0); }
  for (const o of [...q.puddles, ...q.boxes]) o.g.position.set(I5.x + o.x, 0, I5.z + o.z);
  if (q.sign) q.sign.g.position.set(I5.x, 0, I5.z + q.sign.z);
}
const look = new THREE.Vector3();
function shot(c: THREE.PerspectiveCamera) {
  if (!d) return;
  const k = d.shake, j = () => (Math.random() - 0.5) * k * 0.3;
  c.position.set(I5.x + d.x * 0.82 + j(), 4.1 + j(), I5.z - 8.6 - (d.v - 30) * 0.05);
  c.lookAt(look.set(I5.x + d.x * 0.9 + d.vx * 0.12, 1.7, I5.z + 9));
  const fov = 58 + (d.v - 30) * 0.5;
  if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
}
export function tickDrive(dt: number) {
  if (!d) return;
  const q = d, { ctx } = G, P = i5.now!;
  if (realm() !== 'i5' && !q.over) { stop(); return; }
  if (q.over) return;
  const was = ctx.input.blocked;
  ctx.input.blocked = ctx.ui.menu !== 'none';
  const m = ctx.input.move();
  ctx.input.blocked = was;
  q.t += dt;
  // right is -X
  q.slip = Math.max(0, q.slip - dt);
  const grip = q.slip > 0 ? 1.4 : 7;
  q.vx += (-m.x * 9.5 - q.vx) * Math.min(1, grip * dt);
  const want = 34 + (m.y > 0.2 ? 9 : m.y < -0.2 ? -11 : 0);
  q.v += (want - q.v) * Math.min(1, dt * (want > q.v ? 0.9 : 1.6));
  q.x += q.vx * dt;
  if (q.x > 7.1 || q.x < -8.9) { q.x = THREE.MathUtils.clamp(q.x, -8.9, 7.1); if (Math.abs(q.vx) > 3) { q.shake = Math.max(q.shake, 0.5); sfx('scrap_break'); } q.vx *= -0.25; q.v = Math.max(18, q.v - 14 * dt); ctx.vfx.burst(new THREE.Vector3(I5.x + q.x + Math.sign(q.x) * 1, 0.7, I5.z), { count: 3, color: 0xffc060, speed: 5, size: 0.05, life: 0.3, up: 1 }); }
  q.roll += (-q.roll) * Math.min(1, dt * 5);
  q.shake = Math.max(0, q.shake - dt * 1.6);
  const go = q.v * dt;
  q.s += go;
  // traffic
  q.next -= go;
  if (q.next <= 0) { q.next = 34 + Math.random() * 30; traffic(430); }
  if (q.s / LENGTH > q.vanAt && q.vans < 3) { q.vanAt += 0.24; van(); }
  for (const c of q.cars) {
    c.z += (c.v - q.v) * dt;
    c.hit = Math.max(0, c.hit - dt);
    if (c.out) { c.spin += dt * 7; c.x -= dt * 9; c.v = Math.max(4, c.v - dt * 14); continue; }
    if (c.van) {
      // pulls ahead, sits in front of you, and tips the leftovers out of the back
      const ahead = 21 + Math.sin(c.van.t * 0.7) * 6;
      c.van.t += dt;
      c.v += (q.v + (ahead - c.z) * 0.5 - c.v) * Math.min(1, dt * 1.6);
      if (c.van.t > 15) { c.v += 9 * dt * 3; }
      if (c.z > 8) { c.x += THREE.MathUtils.clamp(q.x - c.x, -1, 1) * 2.1 * dt; c.van.drop -= dt; if (c.van.drop <= 0 && c.van.t < 15) { c.van.drop = 1.7; const o = drop(P.puddle, c.x, c.z - 4); if (o) { q.puddles.push(o); sfx('splat'); } } }
      c.x = THREE.MathUtils.clamp(c.x, -6.5, 6.3);
      c.lane = Math.round((5.4 - c.x) / 3.6);
      for (const o of q.cars) if (o !== c && !o.out && !o.van && Math.abs(o.z - c.z) < (o.len + c.len) / 2 + 7 && Math.abs(o.x - c.x) < 2.3) c.x += (c.x >= o.x ? 1 : -1) * 6 * dt;
    } else {
      for (const o of q.cars) if (o !== c && !o.out && !o.van && o.lane === c.lane && o.z > c.z && o.z - c.z < (o.len + c.len) / 2 + 8) c.v = Math.min(c.v, o.v);
    }
    // the truck meets somebody
    const ox = (c.w + 1.8) / 2 - Math.abs(c.x - q.x), oz = (c.len + 4.7) / 2 - Math.abs(c.z);
    if (ox <= 0 || oz <= 0 || c.hit > 0) continue;
    c.hit = 0.7;
    q.shake = 1;
    const side = Math.sign(q.x - c.x) || 1, at = new THREE.Vector3(I5.x + (c.x + q.x) / 2, 1, I5.z + THREE.MathUtils.clamp(c.z, -2, 2));
    ctx.vfx.burst(at, { count: 22, color: 0xffd080, speed: 7, size: 0.07, life: 0.5, up: 3 });
    sfx('scrap_break');
    if (c.van && --c.van.hp <= 0) {
      c.out = true; q.rammed++; q.loot += 60;
      sfx('explosion'); ctx.vfx.text(at, '+60 truffles', '#ffd65a');
      bark('rickley', ['HA! Catered!', "That's for the library!", 'He went in the ditch! He went IN the DITCH!'][q.rammed % 3]);
    } else if (!c.van) {
      q.dents++;
      if (ox > oz * 0.6 && c.z > 0) { q.v = Math.max(12, c.v - 5); c.v += 4; } else if (c.z < 0) c.v = Math.max(10, c.v - 8);
      sfx('car_horn');
      if (q.dents % 2) bark('rickley', OUCH[q.dents % OUCH.length]);
    } else { c.v += 3; c.x -= side * 1.1; }
    q.vx = side * 5.5; q.roll = side * 0.05;
  }
  // soup and boxes
  for (const o of [...q.puddles, ...q.boxes]) o.z -= go;
  for (const o of q.puddles) if (!o.used && Math.abs(o.z) < 2.6 && Math.abs(o.x - q.x) < 1.9) { o.used = true; q.slip = 1.5; q.shake = Math.max(q.shake, 0.4); sfx('splash'); if (Math.random() < 0.5) bark('rickley', 'GUMBO! We hit GUMBO!'); }
  for (const o of q.boxes) { o.g.rotation.y = q.t * 1.6; if (!o.used && Math.abs(o.z) < 2.8 && Math.abs(o.x - q.x) < 1.9) { o.used = true; o.g.visible = false; q.loot += 15; sfx('coin'); ctx.vfx.text(new THREE.Vector3(I5.x + q.x, 2.4, I5.z), '+15', '#ffd65a'); } }
  const gone = <T extends { g: THREE.Group; z: number }>(l: T[]) => l.filter((o) => { const keep = o.z > -70 && o.z < 470; if (!keep) o.g.visible = false; return keep; });
  q.cars = gone(q.cars); q.puddles = gone(q.puddles); q.boxes = gone(q.boxes);
  if (q.boxes.length < 2 && Math.random() < dt * 0.5) { const o = drop(P.box, LANES[Math.floor(Math.random() * 4)], 330 + Math.random() * 90); if (o) q.boxes.push(o); }
  // exits go by
  const step = LENGTH / EXITS.length, order = q.south ? q.exit : EXITS.length - 2 - q.exit;
  if (!q.sign && q.exit < EXITS.length - (q.south ? 0 : 1) && q.s > step * (q.exit + 0.35) - 260) { const g = P.signs[order]; g.visible = true; q.sign = { g, z: 420 }; q.exit++; }
  if (q.sign && (q.sign.z -= go) < -30) { q.sign.g.visible = false; q.sign = null; }
  // small talk
  q.talk -= dt;
  if (q.talk <= 0 && lines.length) { const l = lines.shift()!; radio(l); q.talk = Math.max(3.4, l[1].length * 0.062 + (lines.length % 3 ? 1 : 3)); }
  if ((q.hum -= dt) <= 0) { q.hum = 0.75; sfx('truck_hum'); }
  ctx.ui.bar('i5', { label: q.south ? `Puyallup ${Math.max(0, Math.round(38 * (1 - q.s / LENGTH)))} mi` : `Farm ${Math.max(0, Math.round(38 * (1 - q.s / LENGTH)))} mi`, value: Math.min(q.s, LENGTH), max: LENGTH, color: '#3f9a68' });
  // Kenji rides in the bed
  const p = ctx.player;
  p.pos.set(I5.x + q.x, BED, I5.z - 1.15); p.vel.set(0, 0, 0); p.yaw = THREE.MathUtils.clamp(-q.vx * 0.03, -0.4, 0.4); p.camYaw = 0;
  place();
  if (q.s >= LENGTH) void finish();
}
void later;
