/** Reading what other people's browsers sent: nothing is trusted, everything is coerced. */
export const num = (v: unknown, lo = -1e5, hi = 1e5, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export const str = (v: unknown, max = 40): string => (typeof v === 'string' && v.length <= max && /^[\w:. -]*$/.test(v) ? v : '');
export const arr = (v: unknown, max = 200): unknown[] => (Array.isArray(v) ? (v.length > max ? v.slice(0, max) : v) : []);
export const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * One-off events on top of a channel that only carries "my latest state": every event is repeated in each state
 * for a while, numbered, and the other end skips what it has already seen.
 */
export class Outbox {
  private q: { n: number; t: number; e: unknown[]; len: number }[] = [];
  private n = 0;
  constructor(private keep: number, private cap: number) {}
  push(t: number, ...e: unknown[]) {
    this.n++;
    const row = [this.n, ...e];
    this.q.push({ n: this.n, t, e: row, len: JSON.stringify(row).length + 1 });
    if (this.q.length > this.cap) this.q.shift();
  }
  /** Oldest first, as many as fit. What does not fit waits for the next one unless it gets too old. */
  take(t: number, room: number): unknown[][] {
    while (this.q.length && t - this.q[0].t > this.keep) this.q.shift();
    const out: unknown[][] = [];
    for (const x of this.q) { if ((room -= x.len) < 0) break; out.push(x.e); }
    return out;
  }
  clear() { this.q.length = 0; }
}
export class Inbox {
  private last = -1;
  /** The first packet only tells us where the numbering is. */
  read(v: unknown, fresh: boolean): unknown[][] {
    const out: unknown[][] = [];
    for (const x of arr(v)) {
      const e = arr(x, 20), n = num(e[0], 0, 1e12, -1);
      if (n <= this.last) continue;
      this.last = n;
      if (!fresh) out.push(e);
    }
    return out;
  }
}
export const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
