/** Little game-time scheduler: things that outlive one function call but not the player. */
export class Tasks {
  private list: { fn: (dt: number, t: number) => boolean | void; t: number; dead: boolean }[] = [];
  /** Run every frame until it returns false. */
  run(fn: (dt: number, t: number) => boolean | void): () => void {
    const e = { fn, t: 0, dead: false };
    this.list.push(e);
    return () => { e.dead = true; };
  }
  after(sec: number, fn: () => void) { return this.run((_, t) => { if (t < sec) return true; fn(); return false; }); }
  /** Call `fn(i)` n times, `gap` apart, starting now. */
  times(n: number, gap: number, fn: (i: number) => void) {
    let i = 0;
    return this.run((_, t) => { while (i < n && t >= i * gap) fn(i++); return i < n; });
  }
  update(dt: number) {
    const l = this.list;
    for (let i = 0, n = l.length; i < n; i++) {
      const e = l[i];
      if (e.dead) continue;
      e.t += dt;
      try { if (e.fn(dt, e.t) === false) e.dead = true; } catch (err) { e.dead = true; console.error('[task]', err); }
    }
    for (let i = l.length - 1; i >= 0; i--) if (l[i].dead) l.splice(i, 1);
  }
  clear() { this.list.length = 0; }
}
