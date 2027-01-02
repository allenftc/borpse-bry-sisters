/**
 * Keeps frames evenly spaced. On a 144 or 165 Hz screen a game that cannot finish every frame in time shows some for one
 * refresh and some for two, which looks like stutter however high the average is. This measures the screen, and when too
 * many frames miss it, draws on every second or third refresh instead, never below about 55 a second.
 */
export class Pacer {
  /** Milliseconds between screen refreshes, once known. */
  refresh = 0;
  /** Draw on every n-th refresh. */
  every = 1;
  private seen: number[] = [];
  private lastTick = 0;
  private lastDraw = 0;
  private n = 0;
  private late = 0;
  private easy = 0;
  private retries = 0;
  private settle = 0;

  /** Time the screen before the game draws anything: a busy game only sees multiples of the real rhythm. */
  async measure() {
    const gaps: number[] = [];
    await Promise.race([
      new Promise<void>((ok) => {
        let last = 0;
        const f = (t: number) => { if (last) gaps.push(t - last); last = t; if (gaps.length < 30) requestAnimationFrame(f); else ok(); };
        requestAnimationFrame(f);
      }),
      new Promise((r) => setTimeout(r, 900)), // a hidden window gets no frames
    ]);
    if (gaps.length > 8) this.refresh = gaps.sort((a, b) => a - b)[gaps.length >> 1];
  }

  /** Call on every animation frame; true when this one should be drawn. */
  due(now: number): boolean {
    const d = now - this.lastTick;
    this.lastTick = now;
    if (d > 1 && d < 50) {
      this.seen.push(d);
      if (this.seen.length >= 120) {
        // the shortest gaps are the screen's own rhythm
        const r = this.seen.sort((a, b) => a - b)[12];
        if (this.refresh && r < this.refresh * 0.9) this.refresh = r;
        this.seen.length = 0;
      }
    }
    if (this.every === 1 || !this.refresh) return true;
    // half a refresh of slack, so a timer that wobbles does not skip a turn
    return now - this.lastDraw >= (this.every - 0.5) * this.refresh;
  }
  drew(now: number) {
    const gap = now - this.lastDraw;
    this.lastDraw = now;
    if (!this.refresh || gap > 250) { this.n = this.late = 0; return; }
    if (this.settle > 0) { this.settle--; return; }
    this.n++;
    if (gap > (this.every + 0.5) * this.refresh) this.late++;
    if (this.n < 180) return;
    const share = this.late / this.n;
    this.n = this.late = 0;
    if (share > 0.12 && this.refresh * (this.every + 1) < 18.2) { this.every++; this.easy = 0; this.settle = 30; }
    else if (share < 0.01 && this.every > 1 && this.retries < 2) {
      // a quiet minute or so: see whether the higher rate holds now
      if (++this.easy > 24) { this.every--; this.easy = 0; this.retries++; this.settle = 30; }
    } else this.easy = 0;
  }
  reset() { this.every = 1; this.n = this.late = this.easy = this.retries = 0; this.settle = 30; }
}
