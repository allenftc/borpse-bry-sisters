import { useEffect, useState } from 'react';
import type { Ctx, MenuId } from '../../core/types';
import { Confirm, useFocusFirst } from '../Common';
import { Icon, type IconName } from '../icons';
import { uix } from '../ui';
import { cx, fmt, regionName, shrines } from '../util';
import { clock } from '../hud/driver';

export function Pause({ c }: { c: Ctx }) {
  const [quit, setQuit] = useState(false);
  const r = useFocusFirst(quit);
  const q = c.quests.tracked();
  const go = (m: MenuId) => () => { c.audio.sfx('ui_click'); c.ui.open(m, { from: 'pause' }); };
  const items: [string, IconName, () => void][] = [
    ['Arsenal', 'melee', go('arsenal')], ['Map', 'map', go('map')], ['Journal', 'journal', go('journal')], ['Handbook', 'handbook', go('handbook')], ['Play together', 'hand', go('coop')], ['Save files', 'journal', go('saves')], ['Settings', 'settings', go('settings')],
  ];
  const quests = c.quests.list();
  const main = quests.filter((x) => x.kind === 'main');
  return (
    <div className="menu pause" data-menu-root ref={r} role="dialog" aria-label="Paused">
      <div className="pcol">
        <h2>{c.coop?.active ? 'Taking a break' : 'Paused'}</h2>
        <p className="psub">{regionName(c.world.region)}, {clock(c.gfx.hour)}. {c.coop?.active ? `Farm ${c.coop.code} carries on without you.` : 'Everyone is holding very still.'}</p>
        <nav className="tnav">
          <button data-autofocus onClick={() => { c.audio.sfx('ui_close'); c.ui.close(); }}><b><Icon n="play" />Resume</b></button>
          {items.map(([t, i, f]) => <button key={t} onClick={f}><b><Icon n={i} />{t}</b></button>)}
          <button className="alt" onClick={() => setQuit(true)}><b><Icon n="exit" />Save and quit to title</b></button>
        </nav>
      </div>
      <aside className="pcard paper">
        <span className="eyebrow">{q ? 'Tracked quest' : 'Nothing tracked'}</span>
        <h3>{q?.title ?? 'The open road'}</h3>
        <p>{q?.desc ?? 'Open the Journal to pick something up, or go and see Rickley. He always has something.'}</p>
        {q && <ul>{q.objectives.map((o) => <li key={o.text} className={cx(o.done && 'done')}><Icon n={o.done ? 'check' : 'arrow'} />{o.text}{o.need > 1 && <b>{Math.min(o.have, o.need)}/{o.need}</b>}</li>)}</ul>}
        <dl>
          <div><dt>Level</dt><dd>{c.player.playerLevel()}</dd></div>
          <div><dt>Story</dt><dd>{main.filter((x) => x.status === 'done').length}/{main.length || 9}</dd></div>
          <div><dt>Shrines</dt><dd>{shrines().filter((s) => s.found).length}</dd></div>
          <div><dt>Truffles</dt><dd>{fmt(c.arsenal.count('truffle'))}</dd></div>
        </dl>
      </aside>
      {quit && <Confirm title="Leave the farm?" text="Progress is saved first. The bots will wait for you. They have nothing else on." yes="Save and quit" onNo={() => setQuit(false)} onYes={() => { c.save.write(); location.assign(location.pathname); }} />}
    </div>
  );
}

const DEATHS = [
  'Kenji was lightly grilled and heavily embarrassed.', 'Rickley found you in a wheelbarrow. He did not ask.', 'Kingger has updated the survival model. You were below average.',
  'Served with a side of humility.', 'Somewhere, Allen B. Hwang put on a bib.', 'You were rolled home in a barrel. It was quite comfortable.',
];
export function Death({ c }: { c: Ctx }) {
  const [line] = useState(() => DEATHS[Math.floor(Math.random() * DEATHS.length)]);
  const [ready, setReady] = useState(false);
  const r = useFocusFirst(ready);
  useEffect(() => { const t = setTimeout(() => setReady(true), 900); return () => clearTimeout(t); }, []);
  return (
    <div className="menu death" data-menu-root ref={r} role="alertdialog">
      <h2>Well done</h2>
      <p className="dsub">…is how Allen likes it. You were knocked out.</p>
      <p className="dline">{line}</p>
      <div className={cx('drow', ready && 'on')}><button className="btn" data-autofocus disabled={!ready} onClick={() => { c.audio.sfx('respawn'); uix.respawn(); }}>Wake up at the last shrine</button></div>
    </div>
  );
}
export function Victory({ c }: { c: Ctx }) {
  const r = useFocusFirst();
  return (
    <div className="menu victory" data-menu-root ref={r} role="dialog">
      <span className="eyebrow">The Grand Feast is over</span>
      <h2>He tried the tofu.</h2>
      <p>Allen B. Hwang sat down, took one bite of the Tofu of Satisfaction and, for the first time in his life, stopped being hungry. Nobody knew where to look. Rickley squinted a little harder than usual. Kingger said there had been a 34% chance of this all along.</p>
      <dl className="vstats">
        <div><dt>Level</dt><dd>{c.player.playerLevel()}</dd></div><div><dt>Quests</dt><dd>{c.quests.list().filter((q) => q.status === 'done').length}</dd></div><div><dt>Mods</dt><dd>{c.arsenal.ownedMods.length}</dd></div><div><dt>Truffles</dt><dd>{fmt(c.arsenal.count('truffle'))}</dd></div>
      </dl>
      <p className="vnext">The valley stays open. Bounties, raids, boss rematches, the Midnight Buffet and hotter world tiers are waiting at the farm.</p>
      <button className="btn" data-autofocus onClick={() => c.ui.close()}>Back to the farm</button>
    </div>
  );
}
