import type { Events } from './types';

/** Tiny typed event bus. Handlers run synchronously; one that throws doesn't stop the others. */
export class Bus {
  private map = new Map<keyof Events, Set<(e: never) => void>>();
  on<K extends keyof Events>(k: K, fn: (e: Events[K]) => void): () => void {
    let s = this.map.get(k);
    if (!s) this.map.set(k, (s = new Set()));
    s.add(fn as (e: never) => void);
    return () => s!.delete(fn as (e: never) => void);
  }
  once<K extends keyof Events>(k: K, fn: (e: Events[K]) => void): () => void {
    const off = this.on(k, (e) => {
      off();
      fn(e);
    });
    return off;
  }
  emit<K extends keyof Events>(k: K, e: Events[K]): void {
    const s = this.map.get(k);
    if (!s) return;
    for (const fn of [...s]) {
      try {
        (fn as (e: Events[K]) => void)(e);
      } catch (err) {
        console.error(`[bus] ${String(k)} handler failed`, err);
      }
    }
  }
}
