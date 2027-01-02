/**
 * Getting one small state object from each player to the others. Three ways, same shape: the hosting page's own
 * room, the game server's relay, and (for testing) tabs of one browser. Messages may be lost or merged, so
 * callers always send their whole state; see coop.ts for how one-off events ride along.
 */
import { capability, isHosted } from '../core/hosted';
import { defaultServerUrl } from '../../game/net/NetClient';

export interface Link {
  code: string;
  me: string;
  send(state: Record<string, unknown>): void;
  close(): void;
  /** Newest state of somebody else. */
  onState: (peer: string, state: unknown) => void;
  onLeave: (peer: string) => void;
  /** The connection is gone for good. */
  onEnd: (why: string) => void;
}
export type Way = 'room' | 'server' | 'tabs';
export interface OpenFarm { code: string; host: string; pigs: number }
const nop = () => undefined;

/* ── the hosting page's room ── */
interface Peer { peer: string; sameTab: boolean; presence: Record<string, unknown> }
interface Room {
  presence(p: Record<string, unknown>): Promise<void>;
  onPeers(fn: (c: { peers: readonly Peer[]; joined: readonly Peer[]; left: readonly Peer[]; updated: readonly Peer[] }) => void, err?: (e: { code: string }) => void): () => void;
  peers(): readonly Peer[];
}
interface Lobby extends Room { join(name: string): Promise<Room & { leave(): Promise<void> }> }
let lobby: Lobby | null = null;
let asked: Promise<Lobby | null> | null = null;
/** Resolves null when this view has no room (that can take a minute). */
export function findLobby(): Promise<Lobby | null> {
  return (asked ??= isHosted() ? capability<Lobby>('room').then((r) => (lobby = r)) : Promise.resolve(null));
}
/** Farms that people looking at this page right now have open. */
export function watchFarms(fn: (f: OpenFarm[]) => void): () => void {
  let off = nop as () => void, dead = false;
  void findLobby().then((l) => {
    if (!l || dead) return;
    off = l.onPeers(({ peers }) => {
      const m = new Map<string, OpenFarm>();
      for (const p of peers) {
        const f = p.presence?.farm as Record<string, unknown> | undefined;
        if (p.sameTab || !f || typeof f !== 'object') continue;
        const code = normCode(f.code);
        if (code.length === 4) m.set(code, { code, host: m.get(code)?.host ?? cleanName(f.name), pigs: (m.get(code)?.pigs ?? 0) + 1 });
      }
      fn([...m.values()]);
    }, () => fn([]));
  });
  return () => { dead = true; off(); };
}
export function advertise(farm: { code: string; name: string } | null) { lobby?.presence({ farm }).catch(nop); }

async function joinRoom(code: string): Promise<Link> {
  const l = await findLobby();
  if (!l) throw new Error('Nobody else can connect to this page right now.');
  const r = await l.join('farm-' + code.toLowerCase()).catch((e: { code?: string }) => {
    throw new Error(e?.code === 'not_permitted' ? 'You are not allowed to use rooms on this page.' : 'Could not open the farm. Try again in a moment.');
  });
  const link: Link = { code, me: l.peers().find((p) => p.sameTab)?.peer ?? '', onState: nop, onLeave: nop, onEnd: nop, send(s) { r.presence(s).catch(nop); }, close() { off(); r.leave().catch(nop); } };
  const off = r.onPeers((c) => {
    for (const p of c.peers) if (p.sameTab) link.me = p.peer;
    for (const p of [...c.joined, ...c.updated]) if (!p.sameTab) link.onState(p.peer, p.presence);
    for (const p of c.left) if (!p.sameTab) link.onLeave(p.peer);
  }, () => link.onEnd('The connection to the farm was lost.'));
  return link;
}

/* ── the game server's relay ── */
export const SERVER_KEY = 'borpse-rpg-server';
export function serverUrl(): string | null {
  let typed: string | null = null;
  try { typed = localStorage.getItem(SERVER_KEY); } catch { /* storage blocked */ }
  return (typed || defaultServerUrl())?.replace(/\/ws$/, '/rpg') ?? null;
}
function joinServer(code: string, url: string): Promise<Link> {
  return new Promise((done, fail) => {
    let ws: WebSocket, open = false, why = '';
    try { ws = new WebSocket(`${url}?farm=${code}`); } catch { fail(new Error('That server address does not work.')); return; }
    const t = setTimeout(() => { if (!open) { fail(new Error('The game server is not answering.')); ws.close(); } }, 9000);
    const link: Link = {
      code, me: '', onState: nop, onLeave: nop, onEnd: nop,
      send(s) { if (ws.readyState === 1 && ws.bufferedAmount < 200_000) ws.send(JSON.stringify(s)); },
      close() { link.onEnd = nop; ws.close(); },
    };
    ws.onmessage = (e) => {
      let m: { t?: string; id?: string; s?: string; msg?: string };
      try { m = JSON.parse(String(e.data)); } catch { return; }
      if (m.t === 'hi' && m.id) { link.me = m.id; open = true; clearTimeout(t); done(link); }
      else if (m.t === 's' && m.id && m.s) { try { link.onState(m.id, JSON.parse(m.s)); } catch { /* not ours */ } }
      else if (m.t === 'left' && m.id) link.onLeave(m.id);
      else if (m.t === 'error') why = String(m.msg ?? '').slice(0, 200);
    };
    ws.onclose = () => { clearTimeout(t); if (open) link.onEnd(why || 'The connection to the farm was lost.'); else fail(new Error(why || 'Could not reach the game server.')); };
  });
}

/* ── tabs of one browser, for testing ── */
function joinTabs(code: string): Link {
  const me = Math.random().toString(36).slice(2, 10), ch = new BroadcastChannel('borpse-farm-' + code);
  const link: Link = { code, me, onState: nop, onLeave: nop, onEnd: nop, send(s) { ch.postMessage({ id: me, s: JSON.stringify(s) }); }, close() { ch.postMessage({ id: me, bye: 1 }); ch.close(); } };
  ch.onmessage = (e: MessageEvent<{ id: string; s?: string; bye?: number }>) => { if (e.data.bye) link.onLeave(e.data.id); else if (e.data.s) link.onState(e.data.id, JSON.parse(e.data.s)); };
  addEventListener('pagehide', () => link.close());
  return link;
}

export async function bestWay(): Promise<Way | null> {
  if (new URLSearchParams(location.search).get('coop') === 'tabs') return 'tabs';
  if (isHosted()) return (await findLobby()) ? 'room' : null;
  return serverUrl() ? 'server' : null;
}
export async function connect(way: Way, code: string): Promise<Link> {
  if (way === 'tabs') return joinTabs(code);
  if (way === 'room') return joinRoom(code);
  const url = serverUrl();
  if (!url) throw new Error('There is no game server set up.');
  return joinServer(code, url);
}

/* ── words people type ── */
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const newCode = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
export const normCode = (s: unknown) => (typeof s === 'string' ? s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) : '');
export const cleanName = (s: unknown) => (typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{N} _.!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '') || 'Some Pig';
