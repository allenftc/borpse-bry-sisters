/** Getting in and out of the Backrooms, and the endless floors below. */
import type { Group } from './bridge';
import { G, ask, flag, later, pick, questDone, sfx, spot, wait } from './core';
import { addTopics } from './npcs';
import { pickTwists } from './twists';
import { Waves } from './waves';
import { ANCHORS, realmAt } from '../core/layout';
import { rooms } from '../regions/b/endless';

let run: Waves | null = null, offs: (() => void)[] = [], floor = 0;
export const inBackrooms = () => realmAt(G.ctx.player.pos.x, G.ctx.player.pos.z) === 'backrooms';
async function jump(a: { x: number; z: number; yaw: number }) {
  await G.ctx.ui.fade(true, 0.5);
  G.ctx.player.teleport(a.x, a.z, a.yaw);
  await wait(0.3);
  await G.ctx.ui.fade(false, 0.7);
}
export const enterBackrooms = () => { sfx('noclip'); G.ctx.vfx.shake(0.4, 0.5); return jump(ANCHORS.backroomsEntry); };
export const leaveBackrooms = () => { sfx('noclip'); const k = ANCHORS.backroomsPortal; return jump({ x: k.x - 2, z: k.z + 6, yaw: 0 }); };

const POOL: Group[] = [[['hallCrawler', 3]], [['nullMesh', 3], ['glitchTurret', 1]], [['hallCrawler', 2], ['glitchFighter', 2]], [['nullMesh', 2], ['hallCrawler', 3]], [['glitchFighter', 4], ['glitchTurret', 2]]];
/** One floor: three waves with this floor's rules, then the stairs. */
function startFloor(n: number) {
  floor = n;
  const tw = pickTwists(n * 97 + 5, n < 3 ? 1 : n < 8 ? 2 : 3);
  G.event = 'floor';
  G.ctx.ui.banner(`Floor ${n}`, tw.map((t) => `${t.name}: ${t.desc}`).join('  ·  '), 'danger');
  const c = spot(['backroomsCore', 0, 14], 1);
  run = new Waves({
    tag: 'br:floor', at: c, r: 15, waves: 3, twists: tw, gap: 3, leave: 90,
    level: 16 + Math.floor(n * 1.4),
    wave: (w) => POOL[(n + w) % POOL.length].map(([k, q]) => [k, q + Math.floor(n / 4)] as const),
    onWave: (w) => G.ctx.ui.toast(`Floor ${n}`, `Wave ${w} of 3`, '🟨'),
    onEnd(won) {
      run = null;
      G.event = '';
      if (!won) { G.ctx.ui.toast('The floor keeps your lunch', `Best floor: ${G.s.floors}`, '🟨'); return; }
      G.s.floors = Math.max(G.s.floors, n);
      const pay = tw.reduce((a, t) => a * t.pay, 1), { arsenal: a, player } = G.ctx;
      a.addItem('truffle', Math.round((60 + n * 14) * pay));
      a.addItem('almondwater', 1 + Math.floor(n / 4));
      a.addItem('polygon', 2 + Math.floor(n / 2));
      player.addXp(Math.round((220 + n * 60) * pay));
      if (n % 5 === 0) { a.addItem('supercharger', 1); const r = Object.values(a.mods).filter((m) => m.rarity === 'rare'); if (r.length) a.addMod(pick(r).id); }
      if (n % 10 === 0) a.addItem('polarizer', 1);
      later(1.2, () => void (async () => {
        const i = await ask([], ['sign', `Floor ${n} goes quiet. In the corner, a staircase that wasn't there a moment ago. It goes down.`], [{ t: `Go down to floor ${n + 1}`, tag: 'Deeper' }, { t: 'Draw a door and go home' }]);
        if (i === 0) { await jump(ANCHORS.backroomsEntry); G.ctx.player.restore(); startFloor(n + 1); } else await leaveBackrooms();
      })());
    },
  });
}
export function initBackrooms() {
  for (const f of offs) f();
  run = null;
  const d = ANCHORS.backroomsPortal, e = ANCHORS.backroomsExit;
  const open = () => flag('backrooms.open') > 0;
  offs = [
    G.ctx.interact.add({ id: 'br:in', pos: G.ctx.world.ground(d.x, d.z), radius: 3, prompt: () => (open() && !G.busy ? 'Step through the wall' : null), onUse: () => void (async () => {
      if (!questDone('q6_office')) { await enterBackrooms(); return; }
      const n = Math.max(1, G.s.floors - (G.s.floors % 5) + 1);
      const i = await ask([], ['sign', `The wall hums in B flat. Deepest floor so far: ${G.s.floors || 'none'}.`], [{ t: `Go down: floor ${n}`, tag: 'Challenge' }, { t: 'Just have a wander' }, { t: 'Step away', tag: 'Leave' }]);
      if (i === 0) { await enterBackrooms(); startFloor(n); } else if (i === 1) await enterBackrooms();
    })() }),
    G.ctx.interact.add({ id: 'br:out', pos: spot([e.x, e.z + 1.5]).clone(), radius: 3, prompt: () => (G.event === 'floor' || G.busy || G.ctx.enemies.boss ? null : 'Noclip out'), onUse: () => void leaveBackrooms() }),
  ];
  addTopics('kioff', 'floors', () => (questDone('q6_office') ? [{ t: 'What is below the yellow rooms?', r: [['kioff', 'More yellow rooms. Each floor has its own rules. I found a stairwell in a texture I deleted.'], ['kioff', `You've been down ${G.s.floors} so far. I log it. I'm not worried. I'm a BIT worried. Use the portal.`]] }] : []));
}
let arrived = false;
export function tickBackrooms(dt: number) {
  const all = rooms.now, p = G.ctx.player.pos;
  if (!inBackrooms()) arrived = false;
  else if (all) { if (!arrived) { arrived = true; all.settle(p.x, p.z); } all.update(dt); }
  run?.update(dt);
}
export const floorNow = () => (run ? floor : 0);
