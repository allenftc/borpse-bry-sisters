/** What the page that hosts the game offers, if anything. Everything here is null on an ordinary web server. */
interface Claude { use(name: string): Promise<unknown> }
export interface Downloads { save(o: { filename: string; data: string | Blob }): Promise<unknown> }
const host = (): Claude | null => (window as unknown as { claude?: Claude }).claude ?? null;
export const isHosted = () => !!host();
export async function capability<T>(name: string): Promise<T | null> {
  try { return ((await host()?.use(name)) as T | null | undefined) ?? null; } catch { return null; }
}
