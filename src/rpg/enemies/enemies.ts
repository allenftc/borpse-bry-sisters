import * as THREE from 'three';
import type { CombatX } from '../combat/combat';
import { CAMPS, REGIONS, ROADS } from '../core/layout';
import type { Ctx, EnemiesApi, Enemy, EnemyKind } from '../core/types';
import { BOSSES } from './bosses';
import { Foe, pick, rand, type Affix, type Host } from './foe';
import { Hazards } from './hazards';
import { KINDS } from './kinds';

const MAX_ACTIVE = 24, MELEE_TOKENS = 2, RANGED_TOKENS = 2;
interface CampState { id: string; kinds: EnemyKind[]; x: number; z: number; r: number; n: number; out: boolean; /** another player's game runs it right now */ theirs?: boolean; killed: number; respawn: number; patrol: THREE.Vector3[] | null }

export class Enemies implements EnemiesApi, Host {
  readonly name = 'enemies';
  list: Foe[] = [];
  ambient = true;
  boss: Enemy | null = null;
  ctx!: Ctx; cx!: CombatX; hazards!: Hazards;
  private tokens = { melee: new Set<Foe>(), ranged: new Set<Foe>() };
  private lastTake = 0;
  private clock = 0;
  private camps: CampState[] = [];
  private campT = 0;
  private save!: { tier: number };
  private gone: Foe[] = [];
  private arrivals: (() => void)[] = [];
  get worldTier() { return this.save?.tier ?? 0; }
  set worldTier(v: number) { if (this.save) this.save.tier = Math.max(0, Math.round(v)); }

  init(ctx: Ctx) {
    this.ctx = ctx; this.cx = ctx.combat as CombatX;
    this.save = ctx.save.section('enemies', () => ({ tier: 0 }));
    this.hazards = new Hazards(ctx, this.cx);
    for (const c of CAMPS) this.camps.push({ id: 'camp:' + c.id, kinds: c.kinds as EnemyKind[], x: c.x, z: c.z, r: c.r, n: c.n, out: false, killed: 0, respawn: 0, patrol: null });
    this.roads();
    ctx.bus.on('combat:parry', ({ target }) => { const f = this.list.find((x) => x === target); if (f?.alive && !f.isBoss) { f.reactTo('open', 2); f.shout('OPEN!', '#8fe8ff'); } });
    ctx.bus.on('enemy:killed', ({ enemy }) => { for (const c of this.camps) if (enemy.tag === c.id) c.killed++; });
  }
  /** Small patrols that walk the roads between regions. */
  private roads() {
    const kinds: EnemyKind[][] = [['grillbot', 'grillbot'], ['boar', 'mushling'], ['mushling', 'guppyling'], ['skewerhound', 'grillbot', 'spitter'], ['glitchFighter', 'glitchFighter'], ['grillbot', 'skewerhound', 'bomber'], ['rottenApple', 'tenderizer'], ['codlingDrone', 'codlingDrone', 'rottenApple'], [], ['kebabGuard', 'kebabGuard', 'kebabArcher'], ['tenderizer', 'nullMesh'], ['skewerhound', 'kebabArcher', 'kebabGuard'], ['spitter', 'skewerhound']];
    ROADS.forEach((r, i) => {
      const k = kinds[i];
      if (!k?.length || r.pts.length < 3) return;
      const mid = r.pts.slice(1, -1).map(([x, z]) => new THREE.Vector3(x, 0, z));
      const a = mid.length > 1 ? mid : [new THREE.Vector3().copy(mid[0]), new THREE.Vector3((r.pts[1][0] + r.pts[2][0]) / 2, 0, (r.pts[1][1] + r.pts[2][1]) / 2)];
      if (a.some((p) => Math.hypot(p.x, p.z) < 95)) return;
      const c = a[0];
      this.camps.push({ id: 'road:' + i, kinds: k, x: c.x, z: c.z, r: 4, n: k.length, out: false, killed: 0, respawn: 0, patrol: [...a, ...a.slice(1, -1).reverse()] });
    });
  }
  levelAt(x: number, z: number): number {
    const p = this.ctx.player.playerLevel?.() || this.ctx.player.level || 1;
    let lo: number, hi: number;
    const r = REGIONS.find((q) => q.id === this.ctx.world.regionAt(x, z)) ?? REGIONS.find((q) => Math.hypot(x - q.x, z - q.z) < q.r);
    if (r) [lo, hi] = r.lv;
    else { const d = Math.hypot(x, z); lo = Math.max(1, Math.min(24, Math.round((d - 90) / 26))); hi = lo + 6; }
    return Math.round(THREE.MathUtils.clamp(p, lo, hi)) + this.worldTier * 8;
  }
  spawn(kind: EnemyKind, pos: THREE.Vector3, o: { level?: number; elite?: boolean; affix?: Affix; tag?: string; alerted?: boolean; leash?: number } = {}): Foe {
    const def = KINDS[kind] ?? BOSSES[kind];
    if (!def) throw new Error('unknown enemy ' + kind);
    const seed = Math.floor(Math.random() * (def.seeds ?? 1));
    const view = def.view(this.ctx, seed);
    const p = pos.clone(), g = this.ctx.physics.floorAt(p.x, p.z, p.y + 0.6).y;
    if (p.y < g || p.y - g < 3) p.y = g;
    const f = new Foe(this, kind, def, p, view, seed, { level: o.level ?? this.levelAt(p.x, p.z) + Math.round(rand(-1, 1)), elite: o.elite, affix: o.affix });
    f.tag = o.tag ?? '';
    if (o.leash) f.leash = o.leash;
    // company makes for tougher meat
    const co = this.ctx.coop;
    if (co?.active) { f.maxHp *= 1 + (f.isBoss ? 0.7 : 0.45) * co.near(p.x, p.z, 110); f.hp = f.maxHp; }
    co?.watch(f);
    view.setOpacity(0);
    this.ctx.scene.add(view.root);
    this.list.push(f);
    this.cx.register(f);
    if (o.alerted && !f.isBoss) { f.sees = true; f.alert(this.ctx.player, false); }
    return f;
  }
  warm() { this.hazards.warm(this.ctx.player); }
  takeToken(f: Foe, k: 'melee' | 'ranged'): boolean {
    const s = this.tokens[k], max = (k === 'melee' ? MELEE_TOKENS : RANGED_TOKENS) + (this.worldTier > 1 ? 1 : 0);
    for (const o of s) if (!o.alive || !o.script) s.delete(o);
    if (s.size >= max || this.clock - this.lastTake < 0.32) { f.rest = rand(0.15, 0.4); return false; }
    s.add(f); this.lastTake = this.clock;
    return true;
  }
  dropToken(f: Foe) { this.tokens.melee.delete(f); this.tokens.ranged.delete(f); }
  release(f: Foe) { if (!this.gone.includes(f)) this.gone.push(f); }
  private sweep() {
    for (const f of this.gone) {
      const i = this.list.indexOf(f);
      if (i < 0) continue;
      this.list.splice(i, 1);
      f.alive = false;
      f.retire();
      this.cx.unregister(f);
      f.view.root.removeFromParent();
      f.view.dispose();
      if (this.boss === f) this.boss = null;
    }
    this.gone.length = 0;
  }
  clear(tag: string) { for (const f of this.list) if (f.tag === tag) f.despawn(); this.sweep(); }
  countTag(tag: string) { let n = 0; for (const f of this.list) if (f.tag === tag && f.alive) n++; return n; }

  update(dt: number) {
    if (dt <= 0) return;
    this.clock += dt;
    // one new arrival a frame, so a camp waking up is not felt
    this.arrivals.shift()?.();
    if ((this.campT -= dt) <= 0) { this.campT = 0.7; this.camping(0.7); }
    for (let i = 0; i < this.list.length; i++) {
      const f = this.list[i];
      try { f.update(dt); } catch (e) { console.error('[enemy]', f.kind, f.moveId, e); f.stopScript(); f.despawn(); }
    }
    this.hazards.update(dt);
    if (this.gone.length) this.sweep();
  }
  lowerPeer: (peer?: string) => boolean = () => false;
  private camping(dt: number) {
    const p = this.ctx.player.pos;
    const co = this.ctx.coop;
    for (const c of this.camps) {
      if (co?.active || c.theirs) {
        // whoever got there first runs the camp for everyone; if two did at once, the lower id keeps it
        const t = this.list.filter((f) => f.tag === c.id && f.echo) as (Foe & { peer?: string })[];
        if (t.length && !c.out) { c.theirs = true; continue; }
        if (t.length && this.lowerPeer(t[0].peer)) { for (const f of this.list) if (f.tag === c.id) f.despawn(); c.out = false; c.theirs = true; c.killed = 0; continue; }
        if (c.theirs && !t.length) { c.theirs = false; c.respawn = c.killed >= c.n ? 300 : c.killed ? 120 : 1.5; c.killed = 0; }
      }
      if (c.respawn > 0) c.respawn -= dt;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (c.out) {
        if (co?.active && co.near(c.x, c.z, 120) && this.countTag(c.id) > 0) continue;
        if (this.arrivals.length) continue;
        if (this.countTag(c.id) === 0) { c.out = false; c.respawn = c.killed >= c.n ? 300 : Math.max(c.respawn, c.killed ? 120 : 0); c.killed = 0; continue; }
        if (!this.ambient || (c.patrol ? this.list.every((f) => f.tag !== c.id || f.pos.distanceTo(p) > 130) : d > 130)) { const k = c.killed; this.clear(c.id); c.out = false; c.respawn = k ? 150 : 0; }
        continue;
      }
      if (!this.ambient || this.boss || c.respawn > 0 || d > 90 || p.x > 2000 || this.list.length + this.arrivals.length + c.n > MAX_ACTIVE) continue;
      if (this.ctx.ui.menu === 'title') continue;
      c.out = true; c.killed = 0;
      const eliteAt = Math.random() < 0.22 + 0.08 * this.worldTier ? Math.floor(Math.random() * c.n) : -1;
      for (let i = 0; i < c.n; i++) {
        const k = c.patrol ? c.kinds[i] : i < c.kinds.length ? c.kinds[i] : pick(c.kinds), a = (i / c.n) * 6.28 + rand(0, 0.8), r = c.r * rand(0.25, 0.75), at = new THREE.Vector3(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r);
        at.y = this.ctx.physics.heightAt(at.x, at.z);
        this.arrivals.push(() => {
          if (!c.out) return;
          const f = this.spawn(k, at, { tag: c.id, elite: i === eliteAt });
          if (c.patrol) { f.patrol = c.patrol.map((q) => new THREE.Vector3(q.x + Math.sin(a) * 1.6, 0, q.z + Math.cos(a) * 1.6)); f.patrolSpeed = 1.7; }
        });
      }
    }
  }
}
export function createEnemies(): EnemiesApi { return new Enemies(); }
