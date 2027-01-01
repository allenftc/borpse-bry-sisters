import type { Bus } from './bus';

const KEY = 'borpse-rpg-save-v1';

/**
 * The save file: one plain-data section per system. `section()` hands out the live object; mutate it
 * in place and it is written on the next save (autosave, rest, quest progress, tab close).
 */
export class SaveStore {
  private data: Record<string, unknown> = {};
  existed = false;
  /** Until a game starts nothing is written, so looking at the title screen can't create a save. */
  enabled = false;
  private timer = 0;
  constructor(private bus: Bus) {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        this.data = JSON.parse(raw) as Record<string, unknown>;
        this.existed = true;
      }
    } catch {
      this.data = {};
    }
    window.addEventListener('pagehide', () => this.write());
  }
  section<T extends object>(name: string, defaults: () => T): T {
    const cur = this.data[name];
    if (cur && typeof cur === 'object') {
      const d = defaults() as Record<string, unknown>;
      const c = cur as Record<string, unknown>;
      for (const k in d) if (!(k in c)) c[k] = d[k];
      return c as T;
    }
    const fresh = defaults();
    this.data[name] = fresh;
    return fresh;
  }
  update(dt: number) {
    this.timer += dt;
    if (this.timer > 20) this.write();
  }
  write() {
    if (!this.enabled) return;
    this.timer = 0;
    this.bus.emit('save', {});
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('save failed', e);
    }
  }
  /** Forget everything. The caller reloads the page afterwards. */
  wipe() {
    this.enabled = false;
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* storage blocked */
    }
  }
}
