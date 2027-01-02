import { useEffect, useState } from 'react';
import { serverAddress } from '../../../game/net/NetClient';
import type { Ctx } from '../../core/types';
import { isHosted } from '../../core/hosted';
import { LINES, LOOKS, type Coop as Net } from '../../net/coop';
import { bestWay, cleanName, newCode, normCode, SERVER_KEY, watchFarms, type OpenFarm, type Way } from '../../net/link';
import { Screen } from '../Common';
import { Icon } from '../icons';
import { useUi } from '../store';
import { uix } from '../ui';
import { cx, regionName, usePoll } from '../util';

const LOOK_NAME: Record<string, string> = { kenji: 'Kenji', kingger: 'Kingger', rickley: 'Rickley', allen: 'Allen', charig: 'Charig' };
/** Opened on the computer that runs the server: the address others use, or '' when it only listens to itself. */
const here = () => /^(localhost|127\.|\[::1\])/.test(location.hostname);
const lan = () => document.querySelector('meta[name=borpse-lan]')?.getAttribute('content') ?? '';
const custom = () => { try { return localStorage.getItem(SERVER_KEY) ?? ''; } catch { return ''; } };
const invited = () => normCode(new URLSearchParams(location.search).get('farm') ?? '');

export function Coop({ c }: { c: Ctx }) {
  const net = c.coop as Net, title = useUi((s) => s.data.from) === 'title';
  usePoll(() => `${net.version}|${net.pals.map((p) => `${p.alive}${p.level}${c.world.regionAt(p.pos.x, p.pos.z)}`).join()}`, 250);
  const [name, setName] = useState(net.me.name), [look, setLook] = useState(net.me.look), [code, setCode] = useState(invited);
  const [way, setWay] = useState<Way | null | 'look'>(net.way ?? 'look');
  const [farms, setFarms] = useState<OpenFarm[]>([]);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [server, setServer] = useState('');
  useEffect(() => { let on = true; if (!net.way) void bestWay().then((w) => { if (on) setWay(w); }); const off = watchFarms(setFarms); return () => { on = false; off(); }; }, [net]);

  const keep = () => { net.me = { name: cleanName(name), look }; setName(net.me.name); net.remember(); };
  const go = async (to: string, host: boolean) => {
    if (net.busy) return;
    c.audio.unlock(); c.audio.sfx('ui_click');
    keep(); setNote({ text: host ? 'Opening the gate…' : 'Walking over…' });
    try {
      await net.join(to, host);
      // from the title, your own farm has to wake up first
      if (title) uix.startGame(); else if (!host) c.ui.close();
      if (host) { if (title) c.ui.open('coop'); setNote({ text: 'Your farm is open. Send your friends the code.' }); }
      if (!host) c.ui.toast(`You are on farm ${to}`, 'Ping with G. Esc for the list of pigs', 'hand');
    } catch (e) { c.audio.sfx('denied'); setNote({ text: e instanceof Error ? e.message : 'That did not work.', bad: true }); }
  };
  const useServer = () => {
    if (!server.trim()) { try { localStorage.removeItem(SERVER_KEY); } catch { /* storage blocked */ } net.way = null; void bestWay().then(setWay); setNote({ text: 'Back to the usual server.' }); return; }
    const a = serverAddress(server);
    if ('error' in a) { setNote({ text: a.error, bad: true }); return; }
    try { localStorage.setItem(SERVER_KEY, a.url); } catch { /* storage blocked */ }
    setWay('server'); net.way = null; setNote({ text: 'Using that server.' });
  };
  const base = isHosted() || way === 'tabs' || custom() ? '' : here() ? lan() && `${lan()}/` : `${location.origin}${location.pathname}`;
  const link = base && `${base}?farm=${net.code}`;
  const alone = here() && !isHosted() && !custom() && !lan();
  const copy = async (s: string) => { try { await navigator.clipboard.writeText(s); setNote({ text: 'Copied.' }); } catch { setNote({ text: 'Copying is blocked here. Read it out instead.', bad: true }); } };

  return (
    <Screen c={c} menu="coop" title="Play together">
      <div className="two-up scroll">
        {net.active ? <>
          <section className="pn">
            <h3>Farm code</h3>
            <div className="bigcode">{net.code}</div>
            <p>{net.trouble || (net.pals.length ? 'The valley keeps going while menus are open, but nothing can hurt you in one.' : isHosted() ? 'Friends open this same page, choose Play Together and pick your farm or type the code.' : 'Friends open the game, choose Play Together and type the code.')}</p>
            {alone && <p>Right now only this computer can join. To let others in, close the game and start it with “Host for friends”.</p>}
            {here() && !custom() && lan() && <p>On the same network, friends open <b>{lan()}</b> in a browser, or type it under “Another server” in their own copy.</p>}
            <div className="inl"><button className="btn sm" data-autofocus onClick={() => void copy(link || net.code)}>{link ? 'Copy invite link' : 'Copy code'}</button><button className="btn red sm" onClick={() => { net.leave(); setNote({ text: 'You left. Your progress stays with you.' }); }}>Leave the farm</button></div>
          </section>
          <section className="pn">
            <h3>{net.pals.length ? 'Here with you' : 'Nobody here yet'}</h3>
            <div className="pals">{net.pals.map((p) => (
              <div className="pal" key={p.peer}><img src={c.chars.portrait(p.char)} alt="" /><div><b>{p.name}</b><span>{p.away ? 'Away from the keyboard' : !p.alive ? 'Knocked out. Go and help' : `Level ${p.level}, ${regionName(c.world.regionAt(p.pos.x, p.pos.z))}`}</span></div>
                <button className="btn ghost sm" disabled={p.away} onClick={() => { const no = net.visit(p.peer); if (no) setNote({ text: no, bad: true }); else c.ui.close(); }}>Go there</button></div>
            ))}</div>
            <label className="lbl">Say something</label>
            <div className="inl">{LINES.map((l, i) => <button key={l} className="btn ghost sm" onClick={() => { net.say(i); c.ui.close(); }}>{l}</button>)}</div>
          </section>
        </> : <>
          <section className="pn">
            <h3>You</h3>
            <label className="lbl" htmlFor="pigname">Name</label>
            <input id="pigname" className="field" maxLength={16} value={name} placeholder="Some Pig" autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={keep} />
            <label className="lbl">How friends see you</label>
            <div className="looks">{LOOKS.map((l) => <button key={l} aria-pressed={l === look} onClick={() => { setLook(l); c.audio.sfx('ui_tick'); }}><img src={c.chars.portrait(l)} alt="" />{LOOK_NAME[l]}</button>)}</div>
            <p>Everyone keeps their own quests, gear and save. Fights are shared: XP and loot drop for every pig nearby.</p>
          </section>
          <section className="pn">
            <h3>{way === null ? 'No way to connect' : 'The farm'}</h3>
            {way === 'look' && <p>Looking for a way to connect…</p>}
            {way === null && (isHosted() ? <p>This view of the page cannot connect to other players. Open it signed in, as someone it is shared with by name, and try again.</p> : <>
              <p>This copy of the game needs a game server to meet on. If a friend runs one, type its address.</p>
              <input className="field" value={server} placeholder="https://my-server.example.com" spellCheck={false} onChange={(e) => setServer(e.target.value)} />
              <button className="btn sm" disabled={!server.trim()} onClick={useServer}>Use this server</button>
            </>)}
            {way && way !== 'look' && <>
              <button className="btn" data-autofocus={!code || undefined} disabled={net.busy} onClick={() => void go(newCode(), true)}>Open my farm to friends</button>
              <label className="lbl" htmlFor="farmcode">Or join with a code</label>
              <div className="inl"><input id="farmcode" className="field room" value={code} maxLength={4} autoComplete="off" spellCheck={false} placeholder="PIGS" onChange={(e) => setCode(normCode(e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 4) void go(code, false); }} />
                <button className="btn" disabled={code.length !== 4 || net.busy} onClick={() => void go(code, false)}>Join</button></div>
              {!isHosted() && <details><summary>Another server</summary><div className="inl"><input className="field" value={server} placeholder={custom() || 'http://192.168.1.20:47821'} spellCheck={false} onChange={(e) => setServer(e.target.value)} /><button className="btn ghost sm" onClick={useServer}>{server.trim() ? 'Use it' : 'Use the usual one'}</button></div></details>}
              {farms.length > 0 && <><label className="lbl">Open right now</label><div className="pals">{farms.map((f) => <div className="pal" key={f.code}><Icon n="home" /><div><b>{f.host}</b><span>{f.code}, {f.pigs} of 4 pigs</span></div><button className="btn ghost sm" disabled={f.pigs >= 4 || net.busy} onClick={() => void go(f.code, false)}>Join</button></div>)}</div></>}
            </>}
          </section>
        </>}
        <p className={cx('note', note?.bad && 'bad')} role="status">{note?.text}</p>
      </div>
    </Screen>
  );
}
