/** Placeholder API: any missing method is a no-op. Only for modules that are not written yet. */
export function stub<T extends object>(name: string, impl: Partial<T>): T {
  return new Proxy({ name, ...impl } as Record<PropertyKey, unknown>, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'then' || k === 'init' || k === 'update' || k === 'lateUpdate' || k === 'dispose') return undefined;
      return () => undefined;
    },
  }) as T;
}
