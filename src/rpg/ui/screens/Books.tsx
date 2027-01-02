import { useState } from 'react';
import type { Ctx, QuestView } from '../../core/types';
import { ABILITIES } from '../../combat/abilities';
import { ABILITY_GUIDE, combosOf, comboTable, fuLines, type Line } from '../../combat/guide';
import { ANCHORS } from '../../core/layout';
import * as Q from '../../quests';
import { Confirm, Screen } from '../Common';
import { Glyph, Icon } from '../icons';
import { useUi } from '../store';
import { cx, fmt, regionName, usePoll } from '../util';

const KIND = { main: 'Story', side: 'Side jobs', bounty: 'Bounties', event: 'Events' } as const;
const STATUS = { ready: 'Ready to hand in', active: 'In progress', available: 'Waiting for you', done: 'Done', locked: 'Locked' } as const;
const ORDER = ['ready', 'active', 'available', 'done', 'locked'];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function showOnMap(c: Ctx, p: { x: number; z: number }) {
  const from = c.ui.menu;
  c.audio.sfx('ui_click');
  c.ui.open('map', { focus: { x: p.x, z: p.z }, from });
}

function QuestDetail({ c, q, redraw }: { c: Ctx; q: QuestView; redraw: () => void }) {
  const [drop, setDrop] = useState(false);
  const live = q.status === 'active' || q.status === 'ready';
  const pos = q.objectives.find((o) => !o.done && o.pos)?.pos;
  return (
    <div className="detail paper scroll">
      <span className="eyebrow">{regionName(q.region)} · level {q.level} · {STATUS[q.status]}</span>
      <h3>{q.title}</h3>
      <p>{q.desc}</p>
      <ul className="obj">{q.objectives.map((o) => <li key={o.text} className={cx(o.done && 'done')}><Icon n={o.done ? 'check' : 'arrow'} /><span>{o.text}</span>{o.need > 1 && <b>{Math.min(o.have, o.need)}/{o.need}</b>}</li>)}</ul>
      <p className="meta">From {q.giver}{q.rewards.length ? `. Pays ${q.rewards.join(', ')}.` : '.'}</p>
      <div className="acts">
        {live && <button className="btn" data-hot="x" disabled={q.tracked} onClick={() => { c.quests.track(q.id); c.audio.sfx('ui_confirm'); redraw(); }}>{q.tracked ? 'Tracking' : 'Track'}</button>}
        {pos && <button className="btn ghost" onClick={() => showOnMap(c, pos)}>Show on map</button>}
        {live && (q.kind === 'side' || q.kind === 'bounty') && <button className="btn ghost" onClick={() => setDrop(true)}>Abandon</button>}
      </div>
      {drop && <Confirm title="Drop this job?" text="Progress on it is lost. You can take it again later." yes="Drop it" onNo={() => setDrop(false)} onYes={() => { setDrop(false); Q.abandonQuest(q.id); redraw(); }} />}
    </div>
  );
}

/** Everything repeatable, in one place. */
function Endgame({ c, redraw }: { c: Ctx; redraw: () => void }) {
  const b = Q.buffetState(), t = Q.worldTiers(), rm = Q.rematches(), g = Q.goldenTruffles(), ch = Q.chestCount(), meta = Q.bountyMeta();
  const lore = c.quests.lore();
  const rickley = ANCHORS.rickley, phil = ANCHORS.falafelphil, wall = ANCHORS.backroomsPortal;
  return (
    <div className="cards scroll">
      <section className="detail paper">
        <h3>Midnight Buffet</h3>
        <p>{b.unlocked ? `Endless waves in the farm yard. Ask Rickley to ring the bell; walk away to cash out. Best: ${b.best || 'none'}${b.active ? `. Running now, wave ${b.wave}` : ''}.` : 'Finish "Tusks Out" and Rickley will open it.'}</p>
        <div className="acts"><button className="btn ghost" data-autofocus onClick={() => showOnMap(c, rickley)}>Find Rickley</button></div>
      </section>
      <section className="detail paper">
        <h3>Boss rematches</h3>
        {rm.some((r) => r.unlocked) ? <ul className="need">{rm.filter((r) => r.unlocked).map((r) => <li key={r.kind}><span>{r.name}<em> level {r.level}, beaten {r.wins}×</em></span><button className="btn sm" onClick={() => { c.ui.close(); Q.startRematch(r.kind); }}>Fight</button></li>)}</ul> : <p>Beat a boss in the story and you can fight it again from here, three levels angrier each time.</p>}
      </section>
      <section className="detail paper">
        <h3>World tier</h3>
        <p>{t.max ? 'Tougher foes, richer pockets. Beat something hard on your hottest tier to open the next.' : 'Opens after the Grand Feast.'}</p>
        <div className="acts">{t.names.map((n, i) => <button key={n} className={cx('btn sm', i !== t.tier && 'ghost')} disabled={i > t.max} aria-pressed={i === t.tier} onClick={() => { Q.setWorldTier(i); c.audio.sfx('ui_confirm'); redraw(); }}>{n}</button>)}</div>
      </section>
      <section className="detail paper">
        <h3>Bounty board</h3>
        <p>Three contracts, new every half hour. Rickley has the board at the farm. Streak {meta.streak}, {meta.doneTotal} paid so far.</p>
        <div className="acts"><button className="btn ghost" onClick={() => showOnMap(c, ANCHORS.bountyBoard)}>Find the board</button></div>
      </section>
      <section className="detail paper">
        <h3>Elsewhere</h3>
        <p>Backrooms floors go down for ever from the yellow wall on campus. Once the Kingdom is free, Phil reports royalist uprisings. Farm raids only come while you are at the farm.</p>
        <div className="acts"><button className="btn ghost" onClick={() => showOnMap(c, wall)}>The wall</button><button className="btn ghost" onClick={() => showOnMap(c, phil)}>Find Phil</button></div>
      </section>
      <section className="detail paper">
        <h3>Collection</h3>
        <ul className="need"><li><span>Golden truffles</span><b>{g.found}/{g.total}</b></li><li><span>Chests</span><b>{ch.found}/{ch.total}</b></li><li><span>Lore pages</span><b>{lore.filter((l) => l.found).length}/{lore.length}</b></li><li><span>Mods owned</span><b>{fmt(c.arsenal.ownedMods.length)}</b></li></ul>
      </section>
    </div>
  );
}

export function Journal({ c }: { c: Ctx }) {
  const [tab, setTab] = useState<'now' | 'done' | 'again'>('now');
  const [sel, setSel] = useState('');
  const redraw = usePoll(() => c.quests.list().map((q) => q.id + q.status + q.tracked).join(), 300);
  const list = c.quests.list().filter((q) => (tab === 'done' ? q.status === 'done' : q.status !== 'done' && q.status !== 'locked'))
    .sort((a, b) => Object.keys(KIND).indexOf(a.kind) - Object.keys(KIND).indexOf(b.kind) || ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.level - b.level);
  const q = list.find((x) => x.id === sel) ?? list.find((x) => x.tracked) ?? list[0];
  return (
    <Screen c={c} menu="journal" hints={[['X', 'Track']]}>
      <nav className="sub" data-subtabs>{([['now', 'Quests'], ['done', 'Completed'], ['again', 'Again and again']] as const).map(([k, l]) => <button key={k} aria-selected={k === tab} data-autofocus={(k === tab && !list.length) || undefined} onClick={() => { setTab(k); setSel(''); c.audio.sfx('ui_tab'); }}>{l}</button>)}</nav>
      {tab === 'again' ? <Endgame c={c} redraw={redraw} /> : !q ? <div className="empty">{tab === 'done' ? 'Nothing finished yet. The day is young.' : 'No jobs on the go. Rickley always has something.'}</div> : (
        <div className="split">
          <div className="rows scroll">{list.map((x, i) => (
            <div key={x.id}>
              {list[i - 1]?.kind !== x.kind && <h4 className="group">{KIND[x.kind]}</h4>}
              <button className={cx('row-i', x.id === q.id && 'sel', x.status === 'available' && 'dim')} data-autofocus={x.id === q.id || undefined} onClick={() => { setSel(x.id); c.audio.sfx('ui_page'); }} onFocus={() => setSel(x.id)}>
                <span className="gi"><Icon n={x.status === 'done' ? 'check' : x.status === 'ready' ? 'ready' : x.status === 'available' ? 'quest' : 'pin'} /></span>
                <span className="gt"><b>{x.title}</b><span>{STATUS[x.status]}</span></span>
                {x.tracked ? <Icon n="eye" /> : <span />}
              </button>
            </div>
          ))}</div>
          <QuestDetail key={q.id} c={c} q={q} redraw={redraw} />
        </div>
      )}
    </Screen>
  );
}

type Kit = { equipped: Record<string, string>; gear: Record<string, { name: string; icon: string; desc: string; kind: string; slot: string } | undefined>; ownedGear: { id: string }[]; stance(): string | null; melee(): string };
const FORMS: [string, Parameters<Ctx['input']['label']>[0][], string][] = [
  ['The Falling Ham', ['light', 'light', 'heavy'], ''], ['The Slippery Customer', ['light', 'dodge', 'light'], ''], ['Belly of the Beast', ['jump', 'heavy'], 'Press heavy while you are still high up.'],
];
function Combo({ c, l }: { c: Ctx; l: Line }) {
  return (
    <li className="cb">
      <b>{l.name}</b><span>{l.how}</span>
      <div className="ks">
        {l.lead.map((k) => <span key={k} className="k1 hold"><kbd>{c.input.label(k)}</kbd><em>{k === 'forward' || k === 'block' ? 'hold' : 'then'}</em></span>)}
        {l.hits.map((h, i) => <span key={i} className="k1"><kbd>{c.input.label(h.key)}</kbd><em>{h.name}</em>{h.dmg && <i>{h.dmg}</i>}{h.notes.map((n) => <small key={n}>{n}</small>)}</span>)}
      </div>
    </li>
  );
}
/** Every combo for the weapon in hand, and what every suit's abilities do. */
function Moves({ c }: { c: Ctx }) {
  const a = c.arsenal as unknown as Kit, now = a.equipped.suit;
  const suits = Object.keys(ABILITIES).sort((x, y) => Number(y === now) - Number(x === now));
  const pages = [{ id: 'combos', icon: '', t: 'Combos', s: a.gear[a.melee()]?.name ?? '' }, { id: 'fu', icon: '', t: 'Trout-Fu', s: 'Five moves for any weapon' }, { id: 'counter', icon: '', t: 'The combo counter', s: 'And when to spend it' },
    ...suits.map((s) => ({ id: s, icon: a.gear[s]?.icon ?? '', t: a.gear[s]?.name ?? s, s: s === now ? 'Abilities, wearing it now' : a.ownedGear.some((o) => o.id === s) ? 'Abilities' : 'Abilities, not yours yet' }))];
  const [sel, setSel] = useState('combos');
  const w = a.gear[a.melee()], st = a.stance(), passive = a.gear[sel]?.desc.match(/Passive, ([^:]+): (.*)$/);
  return (
    <div className="split wide">
      <div className="rows scroll">{pages.map((p) => (
        <button key={p.id} className={cx('row-i', p.id === sel && 'sel')} data-autofocus={p.id === sel || undefined} onClick={() => { setSel(p.id); c.audio.sfx('ui_page'); }} onFocus={() => setSel(p.id)}>
          <span className="gi">{p.icon ? <Glyph i={p.icon} /> : <Icon n={p.id === 'combos' ? 'melee' : 'handbook'} />}</span><span className="gt"><b>{p.t}</b><span>{p.s}</span></span><span />
        </button>
      ))}</div>
      <div className="detail paper scroll" key={sel}>
        {sel === 'combos' ? <>
          <h3>{w?.name ?? 'Melee'}{st ? `, ${st} stance` : ''}</h3>
          <p>Press the keys in order, one after the other. The percentage is how hard that hit is compared with a plain one. Equip another weapon to see its moves here.</p>
          <ul className="cbs">{combosOf(w?.kind ?? 'tusks', st).map((l) => <Combo key={l.id} c={c} l={l} />)}
            <li className="cb"><b>Parry and finisher</b><span>Press block just as a hit lands. The attacker is left open: attack them for a finisher worth several hits.</span>
              <div className="ks"><span className="k1"><kbd>{c.input.label('block')}</kbd><em>on impact</em></span><span className="k1"><kbd>{c.input.label('light')}</kbd><em>Finisher</em></span></div></li>
          </ul>
          <h3>Trout's three forms</h3>
          <p>For the trial at the dojo. Stand on the sand and press each key within a second and a half of the last one.</p>
          <ul className="cbs">{FORMS.map(([n, ks, h]) => <li key={n} className="cb"><b>{n}</b>{h && <span>{h}</span>}<div className="ks">{ks.map((k, i) => <span key={i} className="k1"><kbd>{c.input.label(k)}</kbd></span>)}</div></li>)}</ul>
        </> : sel === 'fu' ? <>
          <h3>Trout-Fu</h3>
          <p>Trout's own moves. They work with whatever you are holding and add to the combo counter. He teaches all five at the dojo, and sells a stronger version of each.</p>
          <ul className="cbs">{fuLines((c.player as unknown as { fu: Record<string, number> }).fu).map((l) => l.level ? <Combo key={l.id} c={c} l={l} /> : <li key={l.id} className="cb"><b>{l.name}</b><span>Not learned yet. Train with Trout at the lake.</span></li>)}</ul>
        </> : sel === 'counter' ? <>
          <h3>The combo counter</h3>
          <p>Every melee hit adds one. Parries, finishers and some abilities add more. Stop hitting for a few seconds and it drops to nothing.</p>
          <p>Light hits stay as strong as they were, but crit and set off statuses a little more often. Heavy attacks get far stronger, and a heavy that connects spends most of the counter.</p>
          <p><b>So: build it with light hits, then spend it with one heavy on something that matters.</b></p>
          <ul className="need">{comboTable().map((r) => <li key={r.step}><span>{r.hits} hits<em> ×{r.step}</em></span><b>heavy does {r.heavy.toFixed(1)}×</b></li>)}</ul>
        </> : <>
          <h3>{a.gear[sel]?.name}</h3>
          {passive && <p><b>{passive[1]}</b> (always on): {passive[2]}</p>}
          <ul className="cbs">{(ABILITIES[sel] ?? []).map((x, i) => (
            <li key={x.id} className="cb ab1"><kbd>{c.input.label((['ability1', 'ability2', 'ability3', 'ability4'] as const)[i])}</kbd><div><b><Glyph i={x.icon} /> {x.name}</b><em className="cst">{x.cost} energy, ready again after {x.cd} s</em><p>{ABILITY_GUIDE[x.id]?.does}</p><p className="tp">{ABILITY_GUIDE[x.id]?.use}</p></div></li>
          ))}</ul>
          <p className="meta">Energy drops from enemies and comes back with perfect dodges. Mods change strength, reach, duration and cost; these are the plain figures.</p>
        </>}
      </div>
    </div>
  );
}

export function Handbook({ c }: { c: Ctx }) {
  const first = useUi((s) => s.data.value) as string | undefined;
  const [tab, setTab] = useState<'moves' | 'tips' | 'lore'>(first && first !== 'moves' ? 'tips' : 'moves');
  const [sel, setSel] = useState(first ?? '');
  const tips = c.quests.handbook(), lore = c.quests.lore();
  const list = tab !== 'lore' ? tips.map((t) => ({ id: t.id, title: t.title, text: t.text, open: t.unlocked, sub: t.unlocked ? '' : 'Not explained yet' }))
    : lore.map((l) => ({ id: l.id, title: l.title, text: l.text, open: l.found, sub: l.found ? regionName(l.region) : `Somewhere in ${regionName(l.region)}` }));
  const cur = list.find((x) => x.id === sel && x.open) ?? list.find((x) => x.open);
  return (
    <Screen c={c} menu="handbook" title="Handbook">
      <nav className="sub" data-subtabs>{([['moves', 'Moves and abilities'], ['tips', `Kingger's notes ${tips.filter((t) => t.unlocked).length}/${tips.length}`], ['lore', `Lost pages ${lore.filter((l) => l.found).length}/${lore.length}`]] as const).map(([k, l]) => <button key={k} aria-selected={k === tab} data-autofocus={(k === tab && !cur) || undefined} onClick={() => { setTab(k); setSel(''); c.audio.sfx('ui_tab'); }}>{l}</button>)}</nav>
      {tab === 'moves' ? <Moves c={c} /> : <div className="split">
        <div className="rows scroll">{list.map((x) => (
          <button key={x.id} className={cx('row-i', x.id === cur?.id && 'sel', !x.open && 'dim')} disabled={!x.open} data-autofocus={x.id === cur?.id || undefined} onClick={() => { setSel(x.id); c.audio.sfx('ui_page'); }} onFocus={() => setSel(x.id)}>
            <span className="gi"><Icon n={x.open ? 'handbook' : 'lock'} /></span><span className="gt"><b>{x.open ? x.title : '???'}</b>{x.sub && <span>{x.sub}</span>}</span><span />
          </button>
        ))}</div>
        <div className="detail paper scroll">{cur ? <><h3>{cur.title}</h3>{cur.text.split('\n').map((p, i) => <p key={i}>{p}</p>)}</> : <p>Blank so far. Pages turn up where people have been careless.</p>}</div>
      </div>}
    </Screen>
  );
}

export function Bounties({ c }: { c: Ctx }) {
  const redraw = usePoll(() => { const m = Q.bountyMeta(); return `${Math.floor(m.refreshIn)}${m.doneTotal}`; }, 500);
  const list = c.quests.bounties(), meta = Q.bountyMeta();
  const full = list.filter((q) => q.status === 'active' || q.status === 'ready').length >= 3;
  return (
    <Screen c={c} menu="bounties" title="Bounty Board">
      <p className="bline">Streak {meta.streak} (+{Math.round(meta.bonus * 100)}% truffles) · {meta.doneTotal} paid · new contracts in {mmss(meta.refreshIn)}</p>
      <div className="cards scroll">{list.map((q, i) => (
        <section key={q.id} className="detail paper bounty">
          <span className="eyebrow">{regionName(q.region)} · level {q.level}</span>
          <h3>{q.title}</h3>
          <p>{q.desc}</p>
          <ul className="obj">{q.status === 'active' && q.objectives.map((o) => <li key={o.text}><Icon n="arrow" /><span>{o.text}</span>{o.need > 1 && <b>{o.have}/{o.need}</b>}</li>)}</ul>
          <p className="meta">{q.rewards.join(', ')}</p>
          <div className="acts">
            {q.status === 'available' ? <button className="btn" data-autofocus={i === 0 || undefined} disabled={full} onClick={() => { c.quests.accept(q.id); c.quests.track(q.id); c.audio.sfx('quest_start'); redraw(); }}>Accept</button>
              : q.status === 'done' ? <button className="btn ghost" disabled>Paid</button>
              : <><button className="btn" data-autofocus={i === 0 || undefined} disabled={q.tracked} onClick={() => { c.quests.track(q.id); c.audio.sfx('ui_confirm'); redraw(); }}>{q.tracked ? 'Tracking' : 'Track'}</button><button className="btn ghost" onClick={() => { Q.abandonQuest(q.id); c.audio.sfx('ui_back'); redraw(); }}>Abandon</button></>}
          </div>
        </section>
      ))}</div>
    </Screen>
  );
}
