/**
 * Moving a save between computers. Two shapes of the same thing: a readable JSON file, and a short text code
 * (deflated, base64url) for pasting into a chat. Nothing in here touches the DOM, so Node can test it.
 */
export type SaveData = Record<string, unknown>;
const APP = 'borpse-bry-sisters', CODE = 'BORPSE1.', MAX = 3_000_000;
export class SaveError extends Error {}

export function toFile(data: SaveData, when = new Date()): string {
  return JSON.stringify({ app: APP, kind: 'rpg-save', v: 1, saved: when.toISOString(), data });
}
export function fileName(level: number, when = new Date()): string {
  const d = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`;
  return `borpse-level-${level}-${d}.json`;
}
async function pump(bytes: Uint8Array, t: GenericTransformStream, max: number): Promise<Uint8Array> {
  const w = (t.writable as WritableStream<Uint8Array>).getWriter();
  w.write(bytes).catch(() => undefined);
  w.close().catch(() => undefined);
  const r = (t.readable as ReadableStream<Uint8Array>).getReader(), parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > max) { void r.cancel(); throw new SaveError('That save is far too big to be real.'); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
export async function toCode(data: SaveData): Promise<string> {
  const z = await pump(new TextEncoder().encode(toFile(data)), new CompressionStream('deflate'), MAX);
  let s = '';
  for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
  return CODE + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Accepts either shape. Throws SaveError with something a person can act on. */
export async function parseSave(text: string): Promise<SaveData> {
  let s = text.replace(/^\uFEFF/, '').trim();
  if (!s) throw new SaveError('There is nothing in there. Paste a save code or pick a save file.');
  if (s.length > MAX) throw new SaveError('That file is far too big to be a save.');
  if (s[0] !== '{') {
    // chat apps like to wrap long codes
    const c = s.replace(/\s+/g, '');
    if (!c.startsWith(CODE)) throw new SaveError('That is not a Borpse save. Codes start with BORPSE1.');
    try {
      const bin = atob(c.slice(CODE.length).replace(/-/g, '+').replace(/_/g, '/'));
      s = new TextDecoder().decode(await pump(Uint8Array.from(bin, (x) => x.charCodeAt(0)), new DecompressionStream('deflate'), MAX));
    } catch (e) {
      if (e instanceof SaveError) throw e;
      throw new SaveError('The code is damaged or cut short. Copy all of it and try again.');
    }
  }
  let o: unknown;
  try { o = JSON.parse(s); } catch { throw new SaveError('The file is damaged or is not a save.'); }
  const f = o as { app?: unknown; kind?: unknown; v?: unknown; data?: unknown } | null;
  if (!f || typeof f !== 'object' || f.app !== APP || f.kind !== 'rpg-save') throw new SaveError('That file is not a Borpse Bry Sisters save.');
  if (typeof f.v !== 'number' || f.v > 1) throw new SaveError('That save is from a newer version of the game. Update this copy first.');
  const d = clean(f.data, 0);
  const p = (d as SaveData | null)?.player as { xp?: unknown } | undefined;
  if (!d || typeof d !== 'object' || Array.isArray(d) || !p || typeof p.xp !== 'number') throw new SaveError('The save has no pig in it.');
  return d as SaveData;
}
/** Saves come from other people: plain data only, no markup, nothing that could reach a prototype. */
function clean(v: unknown, depth: number): unknown {
  if (depth > 14) throw new SaveError('The save is damaged.');
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new SaveError('The save is damaged.'); return v; }
  if (typeof v === 'string') { if (v.length > 2000 || /[<>]/.test(v)) throw new SaveError('The save has something in it that is not a save.'); return v; }
  if (Array.isArray(v)) return v.map((x) => clean(x, depth + 1));
  if (typeof v !== 'object') throw new SaveError('The save is damaged.');
  const out: SaveData = {};
  for (const [k, x] of Object.entries(v)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype' || /[<>]/.test(k)) continue;
    out[k] = clean(x, depth + 1);
  }
  return out;
}
/** What the confirm box says about a save. */
export function describe(d: SaveData, levelOf: (xp: number) => number): { level: number; quests: number; truffles: number } {
  const q = d.quests as { quests?: Record<string, { st?: string }> } | undefined, a = d.arsenal as { items?: Record<string, unknown> } | undefined;
  const n = q?.quests && typeof q.quests === 'object' ? Object.values(q.quests).filter((x) => x?.st === 'done').length : 0;
  return { level: levelOf((d.player as { xp: number }).xp), quests: n, truffles: Number(a?.items?.truffle) || 0 };
}
