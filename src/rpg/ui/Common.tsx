import { useEffect, useRef, type ReactNode } from 'react';
import type { Ctx, MenuId } from '../core/types';
import { Glyph, Icon, type IconName } from './icons';
import { useUi } from './store';
import { TABS, uix } from './ui';
import { cx, fmt, useBack, usePoll } from './util';

const TAB: Record<string, [string, IconName]> = { arsenal: ['Arsenal', 'melee'], map: ['Map', 'map'], journal: ['Journal', 'journal'], handbook: ['Handbook', 'handbook'], settings: ['Settings', 'settings'] };

export function useFocusFirst(key: unknown = 0) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = r.current?.querySelector<HTMLElement>('[data-autofocus]');
    el?.focus({ preventScroll: true, focusVisible: document.documentElement.dataset.input === 'gamepad' } as FocusOptions);
  }, [key]);
  return r;
}
export function Purse({ c, ids = ['truffle', 'slop'] }: { c: Ctx; ids?: string[] }) {
  usePoll(() => c.arsenal.version);
  return <div className="purse">{ids.map((i) => { const f = c.arsenal.itemInfo(i); return <span key={i} title={f.name}>{i === 'truffle' ? <Icon n="truffle" /> : i === 'slop' ? <Icon n="slop" /> : <Glyph i={f.icon} />}{fmt(c.arsenal.count(i))}</span>; })}</div>;
}
/** Full-screen menu: tab strip (or a title), body, key hints. */
export function Screen({ c, menu, title, kind = 'glassy', children, hints, purse, right }: { c: Ctx; menu: MenuId; title?: string; kind?: 'glassy' | 'clear'; children: ReactNode; hints?: [string, string][]; purse?: string[]; right?: ReactNode }) {
  const from = useUi((s) => s.data.from);
  const device = useUi((s) => s.device);
  const tabbed = TABS.includes(menu) && from !== 'title';
  const r = useFocusFirst(menu);
  return (
    <div className={cx('menu', kind, `m-${menu}`)} data-menu-root ref={r} role="dialog" aria-label={title ?? TAB[menu]?.[0] ?? menu}>
      <header className="topbar">
        {tabbed ? (
          <nav className="tabs" data-tabs>
            <kbd>{device === 'gamepad' ? 'LB' : 'Q'}</kbd>
            {TABS.map((t) => <button key={t} data-nonav="1" aria-selected={t === menu} onClick={() => { if (t !== menu) { c.audio.sfx('ui_tab'); uix.goTab(t); } }}><Icon n={TAB[t][1]} /><span>{TAB[t][0]}</span></button>)}
            <kbd>{device === 'gamepad' ? 'RB' : 'E'}</kbd>
          </nav>
        ) : <h2 className="title-l">{title ?? TAB[menu]?.[0]}</h2>}
        {right}
        {menu !== 'settings' && <Purse c={c} ids={purse} />}
        <button className={cx('xbtn', menu === 'settings' && 'ml')} data-nonav="1" aria-label="Close" onClick={() => uix.back()}><Icon n="x" /></button>
      </header>
      {children}
      <footer className="foot">{(hints ?? []).map(([k, t]) => <span key={t}>{k.split('|').map((x) => <kbd key={x}>{x}</kbd>)}{t}</span>)}<span className="sp" /><span><kbd>{device === 'gamepad' ? 'B' : 'Esc'}</kbd>{from ? 'Back' : 'Close'}</span></footer>
    </div>
  );
}
export function Confirm({ title, text, yes, no = 'Never mind', danger, onYes, onNo }: { title: string; text: ReactNode; yes: string; no?: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  useBack(() => { onNo(); return true; });
  const r = useFocusFirst();
  return (
    <div className="confirm" data-menu-root ref={r} role="alertdialog" onClick={(e) => { if (e.target === e.currentTarget) onNo(); }}>
      <div className="card paper"><h3>{title}</h3><p>{text}</p><div className="row"><button className="btn ghost" data-autofocus onClick={onNo}>{no}</button><button className={cx('btn', danger && 'red')} onClick={onYes}>{yes}</button></div></div>
    </div>
  );
}
