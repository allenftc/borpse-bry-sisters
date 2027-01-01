import { useState } from 'react';
import type { Ctx, ShopItem } from '../../core/types';
import * as Q from '../../quests';
import { Screen } from '../Common';
import { Glyph, Icon } from '../icons';
import { useUi } from '../store';
import { portraitOf } from '../speakers';
import { cx, fmt, usePoll } from '../util';

interface Info { name: string; desc: string; icon: string; rarity: string }
export function infoOf(c: Ctx, kind: string, id: string): Info {
  const a = c.arsenal;
  const d = kind === 'gear' ? a.gear[id] : kind === 'mod' ? a.mods[id] : a.itemInfo(id);
  return { name: d?.name ?? id, desc: d?.desc ?? '', icon: d?.icon ?? '❔', rarity: (d as { rarity?: string })?.rarity ?? 'uncommon' };
}
const owns = (c: Ctx, kind: string, id: string) => (kind === 'gear' ? c.arsenal.ownedGear.some((g) => g.id === id) : kind === 'mod' ? c.arsenal.ownedMods.filter((m) => m.id === id).length : c.arsenal.count(id));

/** Price chip: icon plus amount, red when short. */
function Cost({ c, id, n, have }: { c: Ctx; id: string; n: number; have?: boolean }) {
  const short = c.arsenal.count(id) < n;
  const f = c.arsenal.itemInfo(id);
  return <span className={cx('cost', short && 'short')} title={f.name}><Glyph i={f.icon} />{have ? `${fmt(c.arsenal.count(id))}/` : ''}{fmt(n)}</span>;
}

export function ShopScreen({ c }: { c: Ctx }) {
  const shop = useUi((s) => s.shop);
  const redraw = usePoll(() => c.arsenal.version);
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState('');
  if (!shop) return <Screen c={c} menu="shop" title="Shop"><div className="empty">The stall is closed.</div></Screen>;
  const it = shop.items[Math.min(sel, shop.items.length - 1)];
  const why = (s: ShopItem) => (s.locked ? s.locked : s.stock === 0 ? 'Sold out' : s.kind === 'gear' && owns(c, 'gear', s.id) ? 'You own this' : c.arsenal.count(s.currency) < s.price ? `Not enough ${c.arsenal.itemInfo(s.currency).name.toLowerCase()}` : '');
  const buy = (s: ShopItem, times: number) => {
    let n = 0;
    for (; n < times && !why(s); n++) {
      if (!c.arsenal.takeItem(s.currency, s.price)) break;
      if (s.kind === 'gear') c.arsenal.grantGear(s.id); else if (s.kind === 'mod') c.arsenal.addMod(s.id); else c.arsenal.addItem(s.id, 1);
      if (s.stock !== undefined) s.stock--;
      Q.impl.boughtFromShop(s);
    }
    c.audio.sfx(n ? 'shop' : 'ui_error');
    setMsg(n ? `Bought ${infoOf(c, s.kind, s.id).name}${n > 1 ? ` ×${n}` : ''}.` : why(s));
    redraw();
  };
  const face = portraitOf(c, shop.title, shop.who);
  const currencies = [...new Set(['truffle', ...shop.items.map((s) => s.currency)])];
  const f = it && infoOf(c, it.kind, it.id);
  return (
    <Screen c={c} menu="shop" title={shop.title} purse={currencies} hints={[['X', 'Buy']]}>
      <div className="split">
        <div className="rows scroll">{shop.items.map((s, i) => {
          const d = infoOf(c, s.kind, s.id);
          return (
            <button key={s.kind + s.id + s.currency} className={cx('row-i', `r-${d.rarity}`, i === sel && 'sel', !!why(s) && 'dim')} data-autofocus={i === 0 || undefined} onClick={() => { setSel(i); setMsg(''); c.audio.sfx('ui_tick'); }} onFocus={() => setSel(i)}>
              <span className="gi"><Glyph i={d.icon} /></span>
              <span className="gt"><b>{d.name}</b><span>{s.locked ?? (s.stock === 0 ? 'Sold out' : s.kind === 'item' ? `You have ${owns(c, s.kind, s.id)}` : s.kind === 'mod' ? `Mod${owns(c, s.kind, s.id) ? ', you own one' : ''}` : 'Gear')}</span></span>
              <Cost c={c} id={s.currency} n={s.price} />
            </button>
          );
        })}</div>
        {it && f && <div className="detail paper">
          <div className="dhead">{face && <div className="face" style={{ backgroundImage: `url(${face})` }} />}<span className="big-i"><Glyph i={f.icon} /></span></div>
          <h3>{f.name}</h3>
          <p>{f.desc}</p>
          <div className="costs"><Cost c={c} id={it.currency} n={it.price} have /></div>
          <div className="acts">
            <button className="btn" data-hot="x" disabled={!!why(it)} onClick={() => buy(it, 1)}>Buy</button>
            {it.kind === 'item' && it.stock === undefined && <button className="btn ghost" disabled={c.arsenal.count(it.currency) < it.price * 5 || !!it.locked} onClick={() => buy(it, 5)}>Buy 5</button>}
          </div>
          <p className="note" role="status">{msg || why(it)}</p>
        </div>}
      </div>
    </Screen>
  );
}

type Filter = 'all' | 'gear' | 'mod' | 'item';
const FILTERS: [Filter, string][] = [['all', 'Everything'], ['gear', 'Gear'], ['mod', 'Mods'], ['item', 'Supplies']];
export function CraftScreen({ c }: { c: Ctx }) {
  const redraw = usePoll(() => c.arsenal.version);
  const [tab, setTab] = useState<Filter>('all');
  const [sel, setSel] = useState('');
  const [msg, setMsg] = useState('');
  const state = (r: ReturnType<typeof c.arsenal.recipes>[number]) => (r.locked ? 2 : r.kind === 'gear' && r.owned ? 3 : Object.entries(r.cost).every(([k, n]) => c.arsenal.count(k) >= n) ? 0 : 1);
  const list = c.arsenal.recipes().filter((r) => tab === 'all' || r.kind === tab).sort((a, b) => state(a) - state(b));
  const r = list.find((x) => x.id === sel) ?? list[0];
  const make = () => {
    const err = c.arsenal.craft(r.id);
    c.audio.sfx(err ? 'ui_error' : 'craft');
    setSel(r.id);
    setMsg(err ?? `Made: ${r.name}. Kingger is visibly pleased.`);
    redraw();
  };
  return (
    <Screen c={c} menu="craft" title="Kingger's Lab" purse={['truffle', 'slop']} hints={[['Q|E', 'Filter'], ['X', 'Craft']]}>
      <nav className="sub" data-subtabs>{FILTERS.map(([k, l]) => <button key={k} aria-selected={k === tab} onClick={() => { setTab(k); setMsg(''); c.audio.sfx('ui_tab'); }}>{l}</button>)}</nav>
      <div className="split">
        <div className="rows scroll">{list.map((x, i) => {
          const f = infoOf(c, x.kind, x.out), s = state(x);
          return (
            <button key={x.id} className={cx('row-i', `r-${f.rarity}`, x.id === r?.id && 'sel', s > 0 && 'dim')} data-autofocus={i === 0 || undefined} onClick={() => { setSel(x.id); setMsg(''); c.audio.sfx('ui_tick'); }} onFocus={() => setSel(x.id)}>
              <span className="gi"><Glyph i={f.icon} /></span>
              <span className="gt"><b>{x.name}</b><span>{x.locked ?? (s === 3 ? 'Already built' : s === 0 ? 'Ready to craft' : 'Missing materials')}</span></span>
              {s === 0 ? <Icon n="check" /> : s === 2 ? <Icon n="lock" /> : <span />}
            </button>
          );
        })}</div>
        {r && <div className="detail paper">
          <div className="dhead"><span className="big-i"><Glyph i={infoOf(c, r.kind, r.out).icon} /></span></div>
          <h3>{r.name}</h3>
          <p>{r.desc}</p>
          <ul className="need">{Object.entries(r.cost).map(([k, n]) => <li key={k}><span>{c.arsenal.itemInfo(k).name}</span><Cost c={c} id={k} n={n} have /></li>)}</ul>
          <div className="acts"><button className="btn" data-hot="x" disabled={state(r) !== 0} onClick={make}>Craft</button></div>
          <p className="note" role="status">{msg || r.locked || ''}</p>
        </div>}
      </div>
    </Screen>
  );
}
