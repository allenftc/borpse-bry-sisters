/** Runs quests: accepting, objectives, stages, failure and retry, rewards, saving. */
import { via } from './realms';
import * as THREE from 'three';
import type { ObjectiveView, QuestView } from '../core/types';
import { G, WHO, d2, flag, later, playerDist, questDone, questLive, radio, setFlag, sfx, spot, type Script, type Who } from './core';
import type { Obj, QuestDef, Reward } from './defs';
import { makeObjective, needOf, type ObjRt } from './objectives';

export const QUESTS: Record<string, QuestDef> = {};
export const register = (l: QuestDef[]) => { for (const q of l) QUESTS[q.id] = q; };

export class Run {
  objs: ObjRt[] = [];
  private gone = false;
  constructor(readonly def: QuestDef) {}
  get s() { return G.s.quests[this.def.id]; }
  get stage() { return this.def.stages[this.s.stage]; }
  tag(i: number) { return `q:${this.def.id}:${i}`; }
  get level() { return Math.max(this.def.level, Math.min(G.ctx.player.playerLevel() || 1, this.def.level + 3)); }
  /** Build this stage's objectives. `fresh` also plays its intro. */
  setup(fresh: boolean) {
    this.teardown();
    this.gone = false;
    const st = this.stage;
    const s = this.s;
    if (fresh || s.have.length !== st.o.length) { s.have = st.o.map(() => 0); s.mask = st.o.map(() => 0); }
    const build = () => {
      if (this.gone) return;
      this.objs = st.o.map((o, i) => makeObjective(this, o, i));
      if (!st.o.length) this.check();
    };
    if (!fresh) { build(); return; }
    const p = st.in?.();
    if (st.say) radio(...st.say);
    if (p) void p.then(build); else build();
  }
  teardown() {
    this.gone = true;
    for (const o of this.objs) o.dispose();
    this.objs = [];
  }
  have(i: number) { return this.s.have[i] ?? 0; }
  isDone(i: number) { return this.have(i) >= needOf(this.stage.o[i]); }
  add(i: number, n = 1) {
    if (this.s.st !== 'active' || this.isDone(i)) return;
    const need = needOf(this.stage.o[i]);
    this.s.have[i] = Math.min(need, this.have(i) + n);
    if (this.isDone(i)) {
      sfx('objective');
      this.objs[i]?.dispose();
    } else sfx('tick');
    this.check();
  }
  reset(i: number) { this.s.have[i] = 0; this.s.mask[i] = 0; }
  private check() {
    if (this.s.st !== 'active' || !this.stage.o.every((o, i) => o.opt || this.isDone(i))) return;
    const at = this.s.stage;
    // let the current callback finish (and its dialogue close) before the next stage builds
    later(0.05, () => { if (this.s?.st === 'active' && this.s.stage === at) this.next(); });
  }
  next() {
    const s = this.s;
    this.teardown();
    s.stage++;
    s.have = [];
    s.mask = [];
    if (s.stage >= this.def.stages.length) {
      if (this.def.turnIn === '') { finish(this.def.id); return; }
      s.st = 'ready';
      G.ctx.bus.emit('quest:ready', { id: this.def.id });
      const who = npcName(this.def.turnIn ?? this.def.giver);
      G.ctx.ui.toast(this.def.title, `Return to ${who}`, '📜', 'uncommon');
      G.ctx.save.write();
      return;
    }
    this.setup(true);
    const t = this.stage.o[0]?.text;
    if (t) G.ctx.ui.toast(this.def.title, t, '📜');
    G.ctx.save.write();
  }
  update(dt: number) { for (let i = 0; i < this.objs.length; i++) if (!this.isDone(i)) this.objs[i].update?.(dt); }
  text(i: number): string | null { return this.isDone(i) ? null : this.objs[i]?.text?.() ?? null; }
  pos(i: number): THREE.Vector3 | null { return this.isDone(i) ? null : this.objs[i]?.pos?.() ?? null; }
}
export const runs = new Map<string, Run>();
/** NPC names/positions come from npcs.ts; it registers itself here. */
export const npcInfo = { name: (id: string): string => (id in WHO ? WHO[id as Who][0] : id), pos: (_id: string): THREE.Vector3 | null => null };
const npcName = (id: string) => npcInfo.name(id);

export function available(q: QuestDef): boolean {
  if (G.s.quests[q.id]) return false;
  const r = q.req;
  if (!r) return true;
  if (r.level && G.ctx.player.playerLevel() < r.level) return false;
  if (r.night && !G.ctx.gfx.isNight()) return false;
  return !(r.done?.some((d) => !questDone(d)) || r.flags?.some((f) => !flag(f)) || r.not?.some((f) => flag(f)));
}
export function start(id: string, quiet = false) {
  const q = QUESTS[id];
  if (!q || G.s.quests[id]) return;
  G.s.quests[id] = { st: 'active', stage: 0, have: [], mask: [], d: {} };
  if (q.kind === 'main' || !G.s.tracked || !questLive(G.s.tracked)) G.s.tracked = id;
  const r = new Run(q);
  runs.set(id, r);
  G.ctx.bus.emit('quest:start', { id });
  if (!quiet) { G.ctx.ui.banner(q.title, q.kind === 'main' ? 'Main quest' : 'Quest accepted', 'quest'); sfx('questStart'); }
  r.setup(true);
  G.ctx.save.write();
}
export function finish(id: string) {
  const q = QUESTS[id], s = G.s.quests[id];
  if (!q || !s || s.st === 'done') return;
  runs.get(id)?.teardown();
  runs.delete(id);
  s.st = 'done';
  s.have = [];
  s.mask = [];
  s.d = {};
  give(q.reward);
  q.onDone?.();
  G.ctx.ui.banner(q.title, q.kind === 'bounty' ? 'Bounty paid' : 'Quest complete', 'quest');
  sfx('questDone');
  G.ctx.bus.emit('quest:done', { id });
  if (G.s.tracked === id) retrack();
  G.ctx.save.write();
}
export function abandon(id: string) {
  const q = QUESTS[id];
  if (!q || q.kind === 'main' || !questLive(id)) return;
  runs.get(id)?.teardown();
  runs.delete(id);
  delete G.s.quests[id];
  if (G.s.tracked === id) retrack();
}
function retrack() {
  const live = Object.keys(G.s.quests).filter(questLive);
  G.s.tracked = live.find((k) => QUESTS[k]?.kind === 'main') ?? nextMain()?.id ?? live[0] ?? '';
}
export const nextMain = () => Object.values(QUESTS).find((q) => q.kind === 'main' && !questDone(q.id)) ?? null;

export function give(r: Reward) {
  const a = G.ctx.arsenal;
  if (r.xp) G.ctx.player.addXp(r.xp);
  if (r.truffles) a.addItem('truffle', r.truffles);
  for (const k in r.items ?? {}) a.addItem(k, r.items![k]);
  for (const m of r.mods ?? []) a.addMod(m);
  for (const g of r.gear ?? []) if (!a.grantGear(g)) a.addItem('truffle', 150);
  for (const f of r.flags ?? []) setFlag(f);
}
export function rewardText(r: Reward): string[] {
  const a = G.ctx.arsenal, out: string[] = [];
  if (r.xp) out.push(`${r.xp} XP`);
  if (r.truffles) out.push(`${r.truffles} truffles`);
  for (const k in r.items ?? {}) out.push(`${r.items![k] > 1 ? r.items![k] + '× ' : ''}${a.itemInfo(k)?.name ?? k}`);
  for (const m of r.mods ?? []) out.push(`Mod: ${a.mods[m]?.name ?? m}`);
  for (const g of r.gear ?? []) out.push(`${a.gear[g]?.name ?? g}`);
  return out;
}

/** Retry after a failed fight, race or escort. */
export function restartStage(r: Run, i: number) {
  r.reset(i);
  later(0.1, () => { if (r.s?.st === 'active') { r.objs[i]?.dispose(); r.objs[i] = makeObjective(r, r.stage.o[i], i); } });
}

/** Quest data has grown since some saves were written: put them where they belong. */
function migrate() {
  if (flag('v2')) return;
  const q = G.s.quests;
  if (q.q7_king?.st === 'active') { q.q7_king.stage += 6; setFlag('kebab.clipped'); }
  if (flag('kebab.conquered') || q.q7_king?.st === 'ready' || G.s.shrines.includes('shrine_kebab')) setFlag('kebab.clipped');
  if (q.q8_apple || G.s.shrines.includes('shrine_puyallup')) setFlag('i5.driven');
  setFlag('v2');
}
export function load() {
  runs.clear();
  migrate();
  for (const id in G.s.quests) {
    const s = G.s.quests[id], q = QUESTS[id];
    if (!q) { delete G.s.quests[id]; continue; }
    if (s.st === 'ready' && q.turnIn === '') { later(1, () => finish(id)); continue; }
    if (s.st !== 'active') continue;
    if (s.stage >= q.stages.length) { s.st = 'ready'; continue; }
    const r = new Run(q);
    runs.set(id, r);
    r.setup(false);
  }
}
export function tick(dt: number) { for (const r of [...runs.values()]) if (r.s?.st === 'active') r.update(dt); }

/* ───────────── views ───────────── */
const giverPos = (q: QuestDef, turnIn: boolean) => npcInfo.pos(turnIn ? q.turnIn || q.giver : q.giver);
export function view(q: QuestDef): QuestView {
  const s = G.s.quests[q.id];
  const status: QuestView['status'] = !s ? (available(q) ? 'available' : 'locked') : s.st;
  let objectives: ObjectiveView[] = [];
  const r = runs.get(q.id);
  if (status === 'active' && r) objectives = r.stage.o.map((o: Obj, i) => ({ text: r.text(i) ?? o.text, have: r.have(i), need: needOf(o), done: r.isDone(i), pos: via(r.pos(i)) }));
  else if (status === 'ready') objectives = [{ text: `Return to ${npcName(q.turnIn ?? q.giver)}`, have: 0, need: 1, done: false, pos: via(giverPos(q, true)) }];
  else if (status === 'available') objectives = [{ text: `Speak to ${npcName(q.giver)}`, have: 0, need: 1, done: false, pos: via(giverPos(q, false)) }];
  return { id: q.id, title: q.title, giver: npcName(q.giver), region: q.region, kind: q.kind, level: q.level, desc: q.desc, status, objectives, rewards: rewardText(q.reward), tracked: G.s.tracked === q.id };
}
/** Quests somebody can hand out now, or take back. */
export const offersOf = (npc: string) => Object.values(QUESTS).filter((q) => q.giver === npc && q.kind !== 'bounty' && !q.secret && available(q));
export const turnInsOf = (npc: string) => Object.values(QUESTS).filter((q) => (q.turnIn ?? q.giver) === npc && G.s.quests[q.id]?.st === 'ready');
/** The talk objective waiting for this NPC, tracked quest first. */
export function talkFor(npc: string): { run: Run; i: number } | null {
  let best: { run: Run; i: number } | null = null;
  for (const run of runs.values()) {
    if (run.s?.st !== 'active') continue;
    run.stage.o.forEach((o, i) => {
      if (o.t !== 'talk' || o.npc !== npc || run.isDone(i) || !run.objs[i]) return;
      if (o.take && Object.entries(o.take).some(([k, n]) => G.ctx.arsenal.count(k) < n)) return;
      if (!best || run.def.id === G.s.tracked || (run.def.kind === 'main' && best.run.def.kind !== 'main' && best.run.def.id !== G.s.tracked)) best = { run, i };
    });
  }
  return best;
}
export const scriptOf = (s: Script | (() => Script)): Script => (typeof s === 'function' ? s() : s);
export { d2, playerDist, spot };
