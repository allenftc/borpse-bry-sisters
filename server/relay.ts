/**
 * Co-op farms for the open-world game: ws://host:PORT/rpg?farm=CODE. The server knows nothing about the game.
 * It passes each player's latest state to the others in the same farm, and remembers it for whoever joins next.
 */
import type { WsConnection } from './ws';

const MAX_PIGS = 4, MAX_STATE = 8 * 1024, MAX_RATE = 45, MAX_FARMS = Number(process.env.MAX_ROOMS) || 100;
interface Pig { id: string; conn: WsConnection; last: string; budget: number; t: number }
const farms = new Map<string, Map<string, Pig>>();
let next = 1;

export const farmStats = () => ({ farms: farms.size, pigs: [...farms.values()].reduce((a, f) => a + f.size, 0) });
export function joinFarm(conn: WsConnection, rawCode: string, log: (s: string) => void) {
  const code = rawCode.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const refuse = (msg: string) => { conn.send(JSON.stringify({ t: 'error', msg })); conn.close(4000, 'refused'); };
  if (code.length !== 4) { refuse('A farm code is four letters.'); return; }
  let farm = farms.get(code);
  if (!farm) {
    if (farms.size >= MAX_FARMS) { refuse('The server is full right now. Try again in a bit.'); return; }
    farms.set(code, (farm = new Map()));
    log(`farm ${code} opened (${farms.size} open)`);
  }
  if (farm.size >= MAX_PIGS) { refuse('That farm is full. Four pigs is the limit.'); return; }
  const f = farm, me: Pig = { id: 'p' + (next++).toString(36) + Math.random().toString(36).slice(2, 6), conn, last: '', budget: MAX_RATE, t: Date.now() };
  const tell = (m: object) => { const s = JSON.stringify(m); for (const p of f.values()) if (p !== me) p.conn.send(s); };
  f.set(me.id, me);
  conn.send(JSON.stringify({ t: 'hi', id: me.id }));
  for (const p of f.values()) if (p !== me && p.last) conn.send(JSON.stringify({ t: 's', id: p.id, s: p.last }));
  conn.onMessage = (text) => {
    const now = Date.now();
    me.budget = Math.min(MAX_RATE, me.budget + ((now - me.t) / 1000) * MAX_RATE);
    me.t = now;
    if (text.length > MAX_STATE || text[0] !== '{' || me.budget < 1) return;
    me.budget--;
    me.last = text;
    tell({ t: 's', id: me.id, s: text });
  };
  conn.onClose = () => {
    f.delete(me.id);
    tell({ t: 'left', id: me.id });
    if (!f.size && farms.get(code) === f) { farms.delete(code); log(`farm ${code} closed (${farms.size} open)`); }
  };
}
export const closeFarms = () => { for (const f of farms.values()) for (const p of [...f.values()]) p.conn.close(1001, 'server stopping'); };
