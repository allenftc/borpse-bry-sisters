import type { Bus } from './bus';

const KEY = 'borpse-rpg-save-v1', BACKUP = KEY + '-before-import', TRIAL = KEY + '-trial';
const shape = (v: unknown) => (Array.isArray(v) ? 'array' : typeof v);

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
      // an imported save gets one boot to prove itself; if the game never came up, go back to the old one
      const trial = localStorage.getItem(TRIAL);
      if (trial === 'new') localStorage.setItem(TRIAL, 'booting');
      else if (trial === 'booting') {
        const old = localStorage.getItem(BACKUP);
        if (old) localStorage.setItem(KEY, old); else localStorage.removeItem(KEY);
        localStorage.removeItem(TRIAL);
        console.warn('[save] the imported save did not load; the previous one is back');
      }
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
    if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
      const d = defaults() as Record<string, unknown>;
      const c = cur as Record<string, unknown>;
      // missing, or the wrong sort of thing (a damaged or hand-edited file): use the default
      for (const k in d) if (!(k in c) || (d[k] !== null && c[k] !== null && shape(d[k]) !== shape(c[k])) || (c[k] === null && d[k] !== null)) c[k] = d[k];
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
  /** A copy of the whole save as it stands, or null when there is none. */
  snapshot(): Record<string, unknown> | null {
    if (this.enabled) this.write();
    else if (!this.existed) return null;
    return JSON.parse(JSON.stringify(this.data)) as Record<string, unknown>;
  }
  /** Swap in another save, keeping the current one aside. The caller reloads the page. False when storage is blocked. */
  replace(data: Record<string, unknown>): boolean {
    if (this.enabled) this.write();
    const was = this.enabled;
    this.enabled = false;
    try {
      const old = localStorage.getItem(KEY);
      if (old) localStorage.setItem(BACKUP, old); else localStorage.removeItem(BACKUP);
      localStorage.setItem(TRIAL, 'new');
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch {
      this.enabled = was;
      return false;
    }
  }
  /** The game came up with this save. */
  bootOk() { try { localStorage.removeItem(TRIAL); } catch { /* storage blocked */ } }
  /** The save an import pushed aside, if any. */
  backup(): Record<string, unknown> | null {
    try { return JSON.parse(localStorage.getItem(BACKUP) ?? 'null') as Record<string, unknown> | null; } catch { return null; }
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
