/** Timed buffs on Kenji, from abilities, mods and snacks. Stats add up; 0.2 = +20%. */
export type BuffStat = 'damage' | 'melee' | 'ranged' | 'speed' | 'attackSpeed' | 'fireRate' | 'crit' | 'status' | 'armor' | 'taken' | 'regen' | 'energyRegen' | 'heat' | 'cold' | 'shock' | 'lifesteal';
export interface Buff { id: string; name: string; icon: string; time: number; max: number; stats: Partial<Record<BuffStat, number>>; stacks: number; onEnd?(): void }

export class Buffs {
  list: Buff[] = [];
  add(id: string, name: string, icon: string, time: number, stats: Buff['stats'], maxStacks = 1, onEnd?: () => void): Buff {
    let b = this.list.find((x) => x.id === id);
    if (!b) this.list.push((b = { id, name, icon, time, max: time, stats, stacks: 1, onEnd }));
    else { b.time = b.max = Math.max(b.time, time); b.stats = stats; b.stacks = Math.min(maxStacks, b.stacks + 1); if (onEnd) b.onEnd = onEnd; }
    return b;
  }
  has(id: string) { return this.list.some((b) => b.id === id); }
  get(id: string) { return this.list.find((b) => b.id === id); }
  remove(id: string) { const b = this.get(id); if (b) b.time = 0; }
  sum(k: BuffStat): number {
    let s = 0;
    for (const b of this.list) if (b.time > 0) s += (b.stats[k] ?? 0) * b.stacks;
    return s;
  }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.time -= dt;
      if (b.time <= 0) { this.list.splice(i, 1); b.onEnd?.(); }
    }
  }
  clear() { for (const b of this.list.splice(0)) b.onEnd?.(); }
}
