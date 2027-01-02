/** The co-op relay: who hears what, and the limits. Run with: node scripts/run-ts.mjs scripts/rpg-relay-test.ts (needs `npm run server` on $PORT, default 8080). */
const url = `ws://127.0.0.1:${process.env.PORT || 8080}/rpg?farm=`;
interface Peer { ws: WebSocket; got: { t: string; id?: string; s?: string; msg?: string }[]; closed: boolean }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const open = async (code: string): Promise<Peer> => { const p: Peer = { ws: new WebSocket(url + code), got: [], closed: false }; p.ws.onmessage = (e) => p.got.push(JSON.parse(String(e.data))); p.ws.onclose = () => (p.closed = true); p.ws.onerror = () => undefined; await wait(120); return p; };
let bad = 0;
const ok = (c: unknown, m: string) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const states = (p: Peer) => p.got.filter((m) => m.t === 's').map((m) => m.s);
const a = await open('TEST'), b = await open('TEST'), other = await open('ELSE');
ok(a.got[0]?.t === 'hi' && a.got[0].id !== b.got[0]?.id, 'everyone gets their own id');
a.ws.send('{"v":1,"x":"hello"}'); await wait(100);
ok(states(b).some((s) => s?.includes('hello')) && !states(a).some((s) => s?.includes('hello')), 'state reaches the others, not yourself');
ok(!states(other).length, 'farms do not hear each other');
const c = await open('TEST'), d = await open('TEST'), e = await open('TEST');
ok(!d.closed && e.got.some((m) => m.t === 'error'), 'the fifth pig is turned away');
b.ws.close(); await wait(100);
ok(a.got.some((m) => m.t === 'left' && m.id === b.got[0].id), 'leaving is announced');
a.ws.send('x'.repeat(20000)); await wait(100);
ok(!states(c).some((s) => (s?.length ?? 0) > 9000), 'giant packets are not passed on');
const n = states(d).length; for (let i = 0; i < 400; i++) c.ws.send(`{"v":1,"i":${i}}`); await wait(300);
ok(states(d).length - n < 120, `floods are thinned out (${states(d).length - n} of 400)`);
const f = await open('no'); ok(f.closed || f.got.some((m) => m.t === 'error'), 'a bad code is refused');
process.exit(bad ? 1 : 0);
export {};
