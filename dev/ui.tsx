/** UI bench: every screen against lively fake game state. ?screen=arsenal etc. window.__ui exposes ctx for scripts. */
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import '../src/index.css';
import { Bus } from '../src/rpg/core/bus';
import { Input } from '../src/rpg/core/input';
import { createInteract } from '../src/rpg/core/interact';
import { ANCHORS, PADS, REGIONS } from '../src/rpg/core/layout';
import { Physics } from '../src/rpg/core/physics';
import { SaveStore } from '../src/rpg/core/save';
import { stub } from '../src/rpg/core/stub';
import type { ActorView, ArsenalApi, CharId, CharsApi, CombatApi, Ctx, EnemiesApi, Enemy, GfxApi, MenuId, PlayerApi, QuestsApi, QuestView, RegionId, VfxApi, WorldApi } from '../src/rpg/core/types';
import { createArsenal } from '../src/rpg/combat/arsenal';
import { capacityOf, compute, GEAR } from '../src/rpg/combat/gear';
import { ITEMS } from '../src/rpg/combat/items';
import { MODS } from '../src/rpg/combat/mods';
import { createAudio } from '../src/rpg/audio/audio';
import { createUi } from '../src/rpg/ui/ui';
import { UiRoot } from '../src/rpg/ui/UiRoot';
import * as Q from '../src/rpg/quests';

const url = new URLSearchParams(location.search);
localStorage.removeItem('borpse-rpg-save-v1');
const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
const bus = new Bus();
const c = { time: 0, paused: false, timeScale: 1, hitStop() {}, quality: 'high', scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2000), bus, input: new Input(canvas), physics: new Physics(), save: new SaveStore(bus) } as unknown as Ctx;

// backdrop: painted dusk field, so panels are judged over something uneven
const g = canvas.getContext('2d')!;
const paint = () => {
  const w = (canvas.width = innerWidth), h = (canvas.height = innerHeight);
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6f9ac4'); s.addColorStop(0.5, '#e8cf9f'); s.addColorStop(0.53, '#7f8f4c'); s.addColorStop(1, '#46582a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const y = h * (0.54 + Math.random() * 0.46); g.fillStyle = `rgba(${90 + Math.random() * 90},${110 + Math.random() * 60},50,.35)`; g.fillRect(Math.random() * w, y, 2, 4 + (y / h) * 12); }
  g.fillStyle = '#8c3b2c'; g.fillRect(w * 0.62, h * 0.3, w * 0.16, h * 0.26); g.fillStyle = '#4b3a2e'; g.beginPath(); g.moveTo(w * 0.6, h * 0.31); g.lineTo(w * 0.7, h * 0.18); g.lineTo(w * 0.8, h * 0.31); g.fill();
};
paint(); addEventListener('resize', paint);

const H = (x: number, z: number) => { let y = 14 + Math.sin(x * 0.01) * 9 + Math.cos(z * 0.013 + x * 0.004) * 8 + Math.sin(x * 0.035 + z * 0.03) * 3; for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); y += (p.h - y) * (1 - THREE.MathUtils.smoothstep(d, p.r, p.r + p.f)); } return y; };
c.physics.heightAt = H;
for (let i = 0; i < 900; i++) { const a = i * 2.4, r = 30 + Math.sqrt(i) * 24; const x = Math.cos(a) * r, z = Math.sin(a) * r; c.physics.addCylinder(x, z, 0.5, H(x, z), H(x, z) + 6); }
for (const [x, z, a, b] of [[16, -30, 7, 5], [-36, -34, 9, 6], [36, 14, 4, 4], [410, 100, 12, 7], [440, 140, 8, 8], [40, -600, 30, 14], [130, -490, 12, 9], [-60, -500, 10, 8]]) c.physics.addBox(x, z, a, b, 0, H(x, z), H(x, z) + 6);
const view = stub<ActorView>('v', { root: new THREE.Group() });
const face = (id: CharId) => { const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d')!; let n = 0; for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) % 360; x.fillStyle = `hsl(${n} 30% 62%)`; x.fillRect(0, 0, 128, 128); x.fillStyle = `hsl(${n + 40} 40% 30%)`; x.fillRect(20, 96, 88, 40); x.fillStyle = '#eebd9c'; x.beginPath(); x.ellipse(64, 62, 30, 36, 0, 0, 7); x.fill(); x.fillStyle = '#3a2418'; x.beginPath(); x.ellipse(64, 34, 32, 18, 0, 0, 7); x.fill(); x.fillRect(50, 56, 6, 6); x.fillRect(72, 56, 6, 6); x.fillRect(54, 80, 20, 3); return k.toDataURL(); };
const faces = new Map<string, string>();
c.chars = stub<CharsApi>('chars', { create: () => view, portrait: (id) => { if (!faces.has(id)) faces.set(id, face(id)); return faces.get(id)!; } });
c.gfx = stub<GfxApi>('gfx', { hour: 17.5, renderer: { info: { render: { calls: 412, triangles: 1210000 } } } as unknown as THREE.WebGLRenderer, isNight: () => false });
c.world = stub<WorldApi>('world', { region: 'farm', heightAt: H, waterAt: () => null, regionAt: () => 'farm' });
c.vfx = stub<VfxApi>('vfx', {});
c.audio = createAudio();
const real = createArsenal();
c.arsenal = Object.keys(real.gear ?? {}).length ? real : mockArsenal();
const P = { id: 1, name: 'Kenji', pos: new THREE.Vector3(0, H(0, 16), 16), vel: new THREE.Vector3(2, 0, 2), yaw: Math.PI, height: 1.4, radius: 0.4, hp: 168, maxHp: 240, shield: 70, maxShield: 120, energy: 84, maxEnergy: 130, stamina: 70, maxStamina: 100, xp: 5300, combo: 37, comboMult: 2.5, comboTime: 3.1, alive: true, isPlayer: true, weaponMode: 'ranged', ammo: 11, mag: 18, reserve: 140, reloading: false, aiming: false, level: 12, statuses: [{ type: 'heat', stacks: 3, time: 2, dps: 4 }, { type: 'shock', stacks: 1, time: 2, dps: 0 }], view, quick: { id: 'potion', count: 4 }, playerLevel: () => 12, xpProgress: () => 0.62, abilityStates: () => [{ id: 'a', name: 'Hog Charge', icon: '🐗', cost: 25, cd: 0, ready: true, active: false }, { id: 'b', name: 'Mud Slam', icon: '💥', cost: 40, cd: Math.max(0, 5 - (c.time % 8)), ready: false, active: false }, { id: 'c', name: 'Battle Squeal', icon: '📣', cost: 30, cd: 0, ready: true, active: true }, { id: 'd', name: 'Hog Heaven', icon: '😇', cost: 100, cd: 0, ready: true, active: false }] };
c.player = stub<PlayerApi>('Kenji', P as unknown as Partial<PlayerApi>);
const foe = (id: number, name: string, x: number, z: number, o: Partial<Enemy> = {}) => stub<Enemy>(name, { id, name, level: 11, pos: new THREE.Vector3(x, H(x, z), z), vel: new THREE.Vector3(), height: 1.7, radius: 0.5, hp: 60, maxHp: 100, shield: 0, maxShield: 0, healthClass: 'machine', alive: true, alerted: true, elite: false, isBoss: false, statuses: [], ...o } as Partial<Enemy>);
c.enemies = stub<EnemiesApi>('enemies', { list: [foe(5, 'Grillbot', -4, 4), foe(6, 'Kebab Guard', 4, 2, { healthClass: 'armor', elite: true, shield: 30, maxShield: 50, statuses: [{ type: 'heat', stacks: 2, time: 3, dps: 2 }] }), foe(7, 'Rotten Apple', 9, -2, { healthClass: 'produce', hp: 30 })], boss: null, worldTier: 0 });
c.interact = createInteract();
c.combat = stub<CombatApi>('combat', { combatants: [] });
const obj = (text: string, have: number, need: number, p?: [number, number]) => ({ text, have, need, done: have >= need, pos: p ? new THREE.Vector3(p[0], H(p[0], p[1]), p[1]) : null });
const q = (id: string, title: string, giver: string, region: RegionId, kind: QuestView['kind'], level: number, status: QuestView['status'], desc: string, objectives: QuestView['objectives'], rewards: string[], tracked = false): QuestView => ({ id, title, giver, region, kind, level, status, desc, objectives, rewards, tracked });
const quests: QuestView[] = [
  q('m1', 'Bacon at Dawn', 'Rickley', 'farm', 'main', 1, 'done', 'Bots on the lawn, smoke on the wind. Rickley wants them gone before breakfast.', [obj('Scrap the grillbots', 3, 3)], ['120 XP', '40 Truffles']),
  q('m2', 'Tusks Out', 'Rickley', 'farm', 'main', 2, 'done', 'Learn to swing. Learn to slide. Learn to do both.', [obj('Finish the yard course', 1, 1)], ['200 XP', 'Crackling Hide mod']),
  q('m3', 'The Path', 'Rickley', 'folkvalley', 'main', 4, 'active', "Herb's gone quiet over in Folk Valley, and there's a guppy tellin' folks the path belongs to him. Go see about both of 'em 'fore the truffles spoil.", [obj('Reach the old camp in Folk Valley', 1, 1), obj("Dig up Herb's lost truffles", 3, 5, [-20, -18]), obj('Have a word with Path Guppy', 0, 1, [-560, -80])], ['900 XP', '250 Truffles', 'Trotter polarizer'], true),
  q('m4', 'Upstream', 'Rickley', 'troutlake', 'main', 6, 'locked', 'There is a trout who can teach you to hit things properly.', [obj('Find the dojo', 0, 1)], ['1,200 XP']),
  q('s1', 'A Chicken, a Witch', 'evilwitchwhoisachicken', 'folkvalley', 'side', 5, 'active', 'She says she is both. She needs four mushroom caps and no further questions.', [obj('Gather mushroom caps', 2, 4, [-428, -200])], ['300 XP', 'Gas Leak mod']),
  q('s2', "Farsight's Binoculars", 'Farsight', 'folkvalley', 'side', 5, 'available', 'He has lost the one thing his name depends on.', [obj('Search the hollow stump', 0, 1, [-400, 60])], ['250 XP']),
  q('b1', 'Skewer Hounds on the South Road', 'Bounty board', 'wilds', 'bounty', 7, 'available', 'Six of them, all teeth. Bring nothing edible.', [obj('Knock out skewer hounds', 0, 6, [-40, 300])], ['400 XP', '120 Truffles', '60 Slop']),
  q('b2', 'Too Many Cooks', 'Bounty board', 'farm', 'bounty', 6, 'active', 'A kitchen crew has parked behind the north gate.', [obj('Scrap kitchen bots', 4, 8, [50, -190])], ['350 XP', '90 Truffles']),
  q('b3', 'Extra Large Pests', 'Bounty board', 'puyallup', 'bounty', 26, 'available', 'The codling drones have a union now.', [obj('Swat codling drones', 0, 10)], ['1,800 XP', '300 Truffles', 'Rare mod']),
];
const LORE: [string, string, RegionId, string, boolean][] = [['l1', 'Lab Notebook, page 12', 'gened', 'Subject A.H. has eaten the control group again. I asked him why. He said, “They were controlled?” We are ordering more hamsters, and a lock.', true], ['l2', 'Menu, Hwang Manor', 'puyallup', 'Starter: the guests. Main: the guests. Dessert: whatever the guests were having.', true], ['l3', 'Royal Decree No. 7', 'kebab', 'It has come to the attention of the Crown that the King resembles a certain Mr. Hwang. He does not. Anyone who noticed will report to the Foundry.', true], ['l4', '???', 'troutlake', '', false], ['l5', '???', 'arcade', '', false]];
const HB: [string, string, string, boolean][] = [['move', 'Getting about', "Shift dodges. Dodge at the last moment and time slows down; I have timed it at 0.4 seconds, which is 34% longer than you'd think.\n\nSlide, then jump, for a bullet jump. You are not a bullet. Results vary.", true], ['elements', 'Elements and what they ruin', 'Heat, cold, shock and toxin. Put two on one weapon and they combine, in slot order.\n\n- Heat + cold = blast\n- Cold + toxin = viral\n- Shock + toxin = corrosive\n\nKitchen bots hate shock. Armour hates corrosive. Produce hates heat.', true], ['mods', 'Mods, capacity, polarity', 'Every mod drains capacity. Match the polarity of the slot and it costs half. Rank gear up for more room, or put a supercharger in it and double the lot.', true], ['wanted', 'Being wanted in Kebab Kingdom', '', false]];
c.quests = stub<QuestsApi>('quests', { list: () => quests, tracked: () => quests.find((x) => x.tracked) ?? null, track: (id) => { for (const x of quests) x.tracked = x.id === id && !x.tracked; }, bounties: () => quests.filter((x) => x.kind === 'bounty'), accept: (id) => { const x = quests.find((y) => y.id === id); if (x) x.status = 'active'; }, wanted: 0, suspicion: 0, flag: () => 0, isDone: () => false, isActive: () => false, lore: () => LORE.map(([id, title, region, text, found]) => ({ id, title, region, text, found })), handbook: () => HB.map(([id, title, text, unlocked]) => ({ id, title, text, unlocked })) });
const SH: [string, string, RegionId, boolean][] = [['shrine_farm', 'Farm Trough', 'farm', true], ['shrine_folkvalley', 'Slopwood Trough', 'folkvalley', true], ['shrine_troutlake', 'Reed Trough', 'troutlake', true], ['shrine_arcade', 'Food Court Trough', 'arcade', false], ['shrine_gened', 'Quad Trough', 'gened', false], ['shrine_kebab', 'South Gate Trough', 'kebab', false], ['shrine_puyallup', 'Cider Trough', 'puyallup', false]];
const at = (id: string) => { const a = ANCHORS[id as 'start']; return new THREE.Vector3(a.x, H(a.x, a.z), a.z); };
Object.assign(Q.impl, {
  shrines: () => SH.map(([id, name, region, found]) => ({ id, name, region, pos: at(id), found })), travelTo: () => true,
  markers: () => [{ id: 'rickley', label: 'Rickley', icon: '', pos: at('rickley'), kind: 'available' }, { id: 'kingger', label: 'Kingger', icon: '', pos: at('kingger'), kind: 'shop' }, { id: 'herb', label: 'Herb', icon: '', pos: at('herb'), kind: 'npc' }, { id: 'trout', label: 'Trout', icon: '', pos: at('trout'), kind: 'npc' }, { id: 'obj', label: 'Herb’s truffles', icon: '', pos: new THREE.Vector3(-20, 12, -18), kind: 'quest', tracked: true }],
  bountyMeta: () => ({ streak: 3, bonus: 0.15, doneTotal: 11, refreshIn: 1260 }), rematches: () => [{ kind: 'boss_pathguppy', name: 'Path Guppy', level: 8, wins: 2, unlocked: true }, { kind: 'boss_kebabking', name: 'The Kebab King', level: 22, wins: 0, unlocked: false }, { kind: 'boss_allen', name: 'Allen B. Hwang', level: 32, wins: 0, unlocked: false }],
  tiers: () => ({ tier: 0, max: 1, names: ['Rare', 'Medium Rare', 'Medium', 'Well Done', 'Burnt'] }), goldenTruffles: () => ({ found: 7, total: 30 }), golden: () => ({ found: 7, total: 30 }), chests: () => ({ found: 9, total: 44 }),
});
c.camera.position.set(0, H(0, 16) + 2.4, 21); c.camera.lookAt(0, H(0, 0) + 1, 0);

/** Stand-in with the real gear/mod data until the arsenal track lands. */
function mockArsenal(): ArsenalApi {
  let uid = 1;
  const a = stub<ArsenalApi>('arsenal', { mods: MODS, gear: GEAR, ownedMods: [], ownedGear: [], equipped: { suit: 'suit_classic', melee: 'pitchfork', ranged: 'corncannon' }, items: { truffle: 1284, slop: 920, scrap: 64, circuit: 11, supercharger: 1, polarizer: 2, potion: 4 }, version: 1,
    count: (id) => a.items[id] ?? 0, itemInfo: (id) => { const i = (ITEMS as Record<string, { name: string; desc: string; icon: string; rarity: 'common' }>)[id]; return i ?? { name: id, desc: '', icon: '•', rarity: 'common' }; },
    installMod: (gid, s, m) => { const o = a.ownedGear.find((x) => x.id === gid)!; const b = o.builds[o.build]; if (m !== null) for (let i = 0; i < b.length; i++) if (b[i] === m) b[i] = null; b[s] = m; a.version++; return null; },
    rankUpCost: (u) => { const m = a.ownedMods.find((x) => x.uid === u)!; return { slop: 20 * 2 ** m.rank, truffles: 10 * 2 ** m.rank }; }, rankUpMod: (u) => { a.ownedMods.find((x) => x.uid === u)!.rank++; a.version++; return null; }, dissolveMod: (u) => { a.ownedMods = a.ownedMods.filter((x) => x.uid !== u); a.version++; return 30; },
    setBuild: (g2, b) => { a.ownedGear.find((x) => x.id === g2)!.build = b; a.version++; }, equip: (s, id) => { a.equipped[s] = id; a.version++; }, supercharge: (g2) => { a.ownedGear.find((x) => x.id === g2)!.supercharged = true; a.version++; return null; }, polarize: (g2, i, p) => { a.ownedGear.find((x) => x.id === g2)!.polarities[i] = p; a.version++; return null; },
    capacity: (id) => capacityOf(a.ownedGear.find((x) => x.id === id)!, (u) => a.ownedMods.find((x) => x.uid === u)), stat: () => 1, weaponDamage: () => ({ blunt: 12, pierce: 64, slash: 12, heat: 30, corrosive: 44 }), statSheet: (id) => { const o = a.ownedGear.find((x) => x.id === id)!; const mods = o.builds[o.build].flatMap((u) => { const m = a.ownedMods.find((x) => x.uid === u); return m ? [{ def: MODS[m.id], rank: m.rank }] : []; }); const f = (ms: typeof mods) => compute({ def: GEAR[id], rank: o.rank, mods: ms }, [], 12).v as unknown as Record<string, number>; const b = f([]), v = f(mods); const k = GEAR[id].slot === 'suit' ? ['health', 'shield', 'armor', 'energy', 'stamina', 'speed', 'abilityStrength', 'abilityRange'] : ['critChance', 'critMult', 'statusChance', 'attackSpeed', 'reach', 'fireRate', 'magazine', 'reload']; return k.filter((x) => b[x] !== undefined).map((x) => ({ label: x, base: (+b[x]).toFixed(2), value: (+v[x]).toFixed(2), better: v[x] > b[x] })); },
    recipes: () => [{ id: 'r1', name: "Rickley's Pitchfork", desc: 'Three points, all good.', out: 'pitchfork', kind: 'gear', cost: { scrap: 30, truffle: 200 }, owned: true, locked: null }, { id: 'r2', name: 'The Rolling Pin', desc: 'Solid maple.', out: 'rollingpin', kind: 'gear', cost: { scrap: 40, circuit: 8, truffle: 400 }, owned: false, locked: null }, { id: 'r3', name: 'Potion', desc: 'Red, warm, mostly soup.', out: 'potion', kind: 'item', cost: { mushcap: 2, truffle: 20 }, owned: false, locked: null }], craft: () => null });
  Object.keys(MODS).slice(0, 60).forEach((id, i) => a.ownedMods.push({ uid: uid++, id, rank: i % 4 }));
  for (const id of ['suit_classic', 'suit_tesla', 'tusks', 'pitchfork', 'corncannon', 'slingshot']) if (GEAR[id]) { const d = GEAR[id]; a.ownedGear.push({ id, xp: 400, rank: 17, supercharged: false, polarities: [...d.polarities], builds: [0, 1, 2].map(() => Array(d.slot === 'suit' ? 9 : 8).fill(null)), build: 0 }); }
  for (const o of a.ownedGear) { const ms = a.ownedMods.filter((m) => MODS[m.id].slot === GEAR[o.id].slot); [0, 1, 2, 4].forEach((s, i) => { if (ms[i * 2]) o.builds[0][s] = ms[i * 2].uid; }); }
  return a;
}
const ui = (c.ui = createUi());
void (async () => {
  await c.arsenal.init?.(c); await c.audio.init?.(c); await c.ui.init?.(c);
  if (c.arsenal === real) { Object.keys(c.arsenal.mods).slice(0, 70).forEach((id, i) => c.arsenal.addMod(id, i % 4)); for (const id of ['suit_tesla', 'pitchfork', 'slingshot', 'rollingpin']) c.arsenal.grantGear(id); for (const [k, n] of Object.entries({ truffle: 5284, slop: 2920, scrap: 64, circuit: 11, supercharger: 1, polarizer: 2, potion: 4, mushcap: 6, chilicore: 5, boarhide: 7 })) c.arsenal.addItem(k, n, true); }
  c.save.enabled = true;
  Object.assign(window, { __ui: c, THREE });
  const root = document.getElementById('root')!;
  const shell = document.createElement('div'); shell.style.cssText = 'position:fixed;inset:0;overflow:hidden'; root.appendChild(shell); shell.appendChild(canvas);
  const mount = document.createElement('div'); shell.appendChild(mount);
  const load = url.get('load');
  createRoot(mount).render(<UiRoot ctx={load ? null : c} load={{ f: Number(load ?? 1), label: 'Growing the valley' }} error={url.get('error')} />);
  const m = url.get('screen') as MenuId | null;
  if (m && !load) c.ui.open(m);
  let last = performance.now();
  const frame = (n: number) => { requestAnimationFrame(frame); const dt = Math.min(0.05, (n - last) / 1000); last = n; c.time += dt; c.input.begin(); c.interact.update?.(dt, c); c.audio.update?.(dt, c); ui.update?.(dt, c); ui.lateUpdate?.(dt, c); c.input.end(); };
  requestAnimationFrame(frame);
  setTimeout(() => ((window as unknown as { __ready: boolean }).__ready = true), 900);
})();
void REGIONS;
