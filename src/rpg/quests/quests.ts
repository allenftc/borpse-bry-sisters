/** The quest system: boots every narrative module, owns the save section and implements QuestsApi. */
import type { Ctx, QuestsApi, QuestView } from '../core/types';
import { tickAllies, alliesOff } from './allies';
import { initDrive, tickDrive } from './drive';
import { initBackrooms, tickBackrooms } from './backrooms';
import { initBonds, tickBonds } from './bonds';
import { accept, bountyIds, initBounties, openBoard, refresh, refreshIn, streakBonus } from './bounties';
import { G, clearSpots, flag, freshSave, lateCine, later, questDone, questLive, resetLocks, resetTimers, setFlag, spot, tickCine, tickRadio, tickTimers, type QSave } from './core';
import { QUESTS, abandon, load, nextMain, register, runs, start, tick, view } from './engine';
import { handbook, initTutorial, updateTutorial } from './tutorial';
import { buffetView, disposeEvents, initEvents, markersEvents, raidView, rematchList, setTier, startRematch, tierView, updateEvents } from './events';
import { chestTotals, disposeExplore, gardenState, goldenCount, initExplore, lorePages, markersExplore, shrineList, travelTo, updateExplore } from './explore';
import { FOLK } from './folk';
import { impl, type MapMarker } from './index';
import { initKebab, updateKebab, wantedState, king } from './kebab';
import { MAIN, opening } from './main';
import { addNpcs, npcPins, resetNpcs, updateNpcs } from './npcs';
import { note, resetNotes } from './objectives';
import { PEOPLE } from './people';
import { initParadox, tickParadox } from './paradox';
import { resetProps } from './props';
import { resetScare, tickScare } from './scare';
import { SIDE } from './side';
import { initTroutFu, syncTroutFu } from './troutfu';

export function createQuests(): QuestsApi {
  let lastTime = 0, cached: QuestView[] = [], cacheT = 0;
  const offs: (() => void)[] = [];
  const api: QuestsApi = {
    name: 'quests',
    init(ctx: Ctx) {
      G.epoch++;
      G.ctx = ctx;
      G.started = false;
      G.busy = false;
      G.event = '';
      G.s = ctx.save.section<QSave>('quests', freshSave);
      resetTimers(); resetLocks(); resetNotes(); resetProps(); clearSpots(); resetNpcs();
      for (const k in QUESTS) delete QUESTS[k];
      runs.clear();
      register(MAIN);
      register(SIDE);
      addNpcs(PEOPLE);
      addNpcs(FOLK());
      // crafting has no event of its own
      const craft = ctx.arsenal.craft.bind(ctx.arsenal);
      ctx.arsenal.craft = (id) => { const e = craft(id); if (!e) note('craft'); return e; };
      if (G.s.tier) ctx.enemies.worldTier = G.s.tier;
      initBounties(); initKebab(); initBackrooms(); initDrive(); initParadox(); initBonds(); initExplore(); initEvents(); initTutorial(); initTroutFu(); resetScare();
      const b = spot('bountyBoard').clone();
      offs.push(
        ctx.interact.add({ id: 'bountyBoard', pos: b, radius: 2.8, prompt: () => (questDone('q1_bacon') ? 'Read the bounty board' : 'Read the board (nothing pinned yet)'), onUse: () => { if (questDone('q1_bacon')) openBoard(); } }),
        ctx.bus.on('game:start', ({ fresh }) => begin(fresh)),
      );
      wire();
    },
    update(dt) {
      const raw = Math.min(0.1, Math.max(0, G.ctx.time - lastTime));
      lastTime = G.ctx.time;
      if (!G.started) { updateNpcs(dt, raw); return; }
      G.s.play += dt;
      tickTimers(dt);
      tickRadio(dt);
      tickCine(dt);
      updateNpcs(dt, raw);
      if (dt > 0) {
        tick(dt);
        updateKebab(dt);
        updateEvents(dt);
        updateExplore(dt);
        updateTutorial(dt);
        tickBackrooms(dt);
        tickDrive(dt);
        tickParadox(dt);
        tickBonds(dt);
        tickAllies(dt);
        tickScare(dt);
        syncTroutFu(dt);
      }
      cacheT -= raw;
    },
    lateUpdate() { lateCine(); },
    dispose() { for (const f of offs) f(); disposeEvents(); disposeExplore(); resetNpcs(); alliesOff(); },
    list() {
      if (cacheT > 0 && cached.length) return cached;
      cacheT = 0.2;
      cached = Object.values(QUESTS).filter((q) => q.kind !== 'bounty' || questLive(q.id)).filter((q) => !q.secret || G.s.quests[q.id]).map(view);
      return cached;
    },
    tracked() {
      const q = QUESTS[G.s.tracked];
      if (q && questLive(q.id)) return view(q);
      const m = nextMain();
      return m ? view(m) : null;
    },
    track(id) { if (QUESTS[id]) { G.s.tracked = id; cacheT = 0; } },
    isDone: questDone,
    isActive: questLive,
    flag,
    setFlag,
    bounties() { refresh(); return bountyIds().map((id) => QUESTS[id]).filter(Boolean).map(view); },
    accept(id) { accept(id); cacheT = 0; },
    get wanted() { return wantedState.level; },
    set wanted(_n) { /* read-only for others */ },
    get suspicion() { return wantedState.suspicion; },
    set suspicion(_n) { /* read-only for others */ },
    lore: lorePages,
    handbook,
  };

  function begin(fresh: boolean) {
    if (G.started) return;
    G.started = true;
    lastTime = G.ctx.time;
    load();
    refresh();
    const jump = typeof location !== 'undefined' && new URLSearchParams(location.search).has('at');
    if (!G.s.quests.q1_bacon) {
      if (fresh && !jump) void opening().then(() => later(0.6, () => start('q1_bacon')));
      else start('q1_bacon');
    }
  }
  function wire() {
    impl.markers = markers;
    impl.knows = (r) => (r === 'puyallup' ? flag('i5.driven') > 0 || G.s.shrines.includes('shrine_puyallup') : r === 'kebab' ? flag('kebab.clipped') > 0 || G.s.shrines.includes('shrine_kebab') : true);
    impl.shrines = shrineList;
    impl.travelTo = travelTo;
    impl.raid = raidView;
    impl.buffet = buffetView;
    impl.garden = gardenState;
    impl.golden = goldenCount;
    impl.chests = chestTotals;
    impl.rematches = rematchList;
    impl.startRematch = startRematch;
    impl.tiers = tierView;
    impl.setTier = setTier;
    impl.abandon = (id) => { abandon(id); cacheT = 0; };
    impl.bountyMeta = () => ({ streak: G.s.bounty.streak, bonus: streakBonus(), doneTotal: G.s.bounty.total, refreshIn: refreshIn() });
  }
  function markers(): MapMarker[] {
    if (!G.started) return [];
    const out: MapMarker[] = [];
    const seen = new Set<string>();
    const tracked = api.tracked();
    for (const q of api.list()) {
      if (q.status !== 'active' && q.status !== 'ready' && q.status !== 'available') continue;
      q.objectives.forEach((o, i) => {
        if (!o.pos || o.done) return;
        const kind = q.status === 'available' ? 'available' : q.status === 'ready' ? 'turnin' : 'quest';
        // one "!" per person, however many jobs they have
        const key = kind === 'available' ? `a:${q.giver}` : `${q.id}:${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ id: key, label: kind === 'available' ? q.giver : o.text, icon: kind === 'available' ? '!' : kind === 'turnin' ? '?' : '◆', pos: o.pos, kind, tracked: tracked?.id === q.id });
      });
    }
    for (const n of npcPins()) if (!seen.has(`a:${n.name}`)) out.push({ id: `npc:${n.id}`, label: n.name, icon: n.shop ? '🛒' : '💬', pos: n.pos, kind: n.shop ? 'shop' : 'npc' });
    if (king.pos()) out.push({ id: 'king', label: 'The Kebab King', icon: '👑', pos: king.pos()!, kind: 'event' });
    return [...out, ...markersExplore(), ...markersEvents()];
  }
  return api;
}
