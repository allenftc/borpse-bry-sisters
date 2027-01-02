import { useEffect, useMemo, useRef, useState } from 'react';
import type { Ctx, DamageMap, GearSlot, ModDef, OwnedGear, OwnedMod, Polarity, Rarity } from '../../core/types';
import { drainOf } from '../../combat/gear';
import { modText, SETS } from '../../combat/mods';
import { Confirm, Screen } from '../Common';
import { DMG_COLOR, DMG_SAFE, Glyph, Icon, type IconName } from '../icons';
import { padHook } from '../nav';
import { settings } from '../settings';
import { stageCamera } from '../stage';
import { useUi } from '../store';
import { cx, fmt, useBack, usePoll } from '../util';

const SLOT: [GearSlot, string, IconName][] = [['suit', 'Suit', 'suit'], ['melee', 'Melee', 'melee'], ['ranged', 'Ranged', 'ranged']];
const POL: Record<Polarity, string> = { tusk: 'Tusk', trotter: 'Trotter', snout: 'Snout', curl: 'Curl' };
const POLS: Polarity[] = ['tusk', 'trotter', 'snout', 'curl'];
const RAR: Rarity[] = ['common', 'uncommon', 'rare', 'legendary'];
type Sort = 'rarity' | 'name' | 'rank' | 'drain';
type Ab = { name: string; desc: string; icon: string; cost: number };

const fits = (d: ModDef, s: GearSlot) => d.slot === s || (d.slot === 'any');
const aura = (d: ModDef) => d.slot === 'suit' && d.drain < 0;
const lines = (d: ModDef, rank: number) => { try { return modText(d, rank); } catch { return []; } };
const signed = (n: number) => (n < 0 ? `+${-n}` : `${n}`);

export function Arsenal({ c }: { c: Ctx }) {
  const a = c.arsenal;
  usePoll(() => a.version, 100);
  const arg = useUi((s) => s.data.value) as string | undefined;
  const [view, setView] = useState<string | null>(arg && a.gear[arg] ? arg : null);
  useBack(() => { if (view) { setView(null); return true; } return false; });
  useEffect(() => { stageCamera.shift = view ? 0 : 0; }, [view]);
  const own = view ? a.ownedGear.find((g) => g.id === view) : null;
  return own ? <Bench key={own.id} c={c} og={own} go={setView} /> : <Loadout c={c} open={setView} />;
}

/* ───────── loadout: Kenji in the middle, what he is wearing around him ───────── */
function Loadout({ c, open }: { c: Ctx; open: (id: string) => void }) {
  const a = c.arsenal;
  const [slot, setSlot] = useState<GearSlot>('suit');
  const list = Object.values(a.gear).filter((g) => g.slot === slot).map((g) => ({ g, o: a.ownedGear.find((x) => x.id === g.id) })).sort((x, y) => Number(!!y.o) - Number(!!x.o));
  const drag = useRef<number | null>(null);
  useEffect(() => { padHook.stick = (x, _y, _z, dt) => { stageCamera.spin += x * dt * 2.4; }; return () => { padHook.stick = null; }; }, []);
  const sheet = a.statSheet(a.equipped.suit);
  const abil = c.player.abilityStates() as unknown as Partial<Ab>[];
  return (
    <Screen c={c} menu="arsenal" kind="clear" purse={['truffle', 'slop', 'supercharger', 'polarizer']} hints={[['Click', 'Equip'], ['F', 'Open mod bench'], ['Drag', 'Turn Kenji round']]}>
      <div className="lo">
        <section className="lol">
          <div className="lslots" data-subtabs>{SLOT.map(([s, l, i]) => {
            const g = a.gear[a.equipped[s]];
            const o = a.ownedGear.find((x) => x.id === g?.id);
            return <button key={s} aria-selected={s === slot} onClick={() => { setSlot(s); c.audio.sfx('ui_tab'); }}><span className="gi">{g ? <Glyph i={g.icon} /> : <Icon n={i} />}</span><span><em>{l}</em><b>{g?.name ?? 'Nothing'}</b></span><span className="rk">{o?.rank ?? 0}</span></button>;
          })}</div>
          <div className="lgrid scroll">{list.map(({ g, o }, i) => (
            <div key={g.id} className={cx('gcard', !o && 'no', a.equipped[slot] === g.id && 'eq')}>
              <button className="gmain" data-autofocus={i === 0 || undefined} disabled={!o} onClick={() => { if (!o) return; if (a.equipped[slot] === g.id) open(g.id); else { a.equip(slot, g.id); c.audio.sfx('equip'); } }}>
                <span className="gi"><Glyph i={g.icon} /></span>
                <span className="gt"><b>{g.name}</b><span>{o ? g.desc : `Not yours yet. Look for it: ${g.source}`}</span>{o && <RankBar o={o} />}</span>
              </button>
              {o && <button className="gmod" onClick={() => { open(g.id); c.audio.sfx('ui_open'); }} aria-label={`Mod ${g.name}`}><Icon n="settings" />Mods</button>}
            </div>
          ))}</div>
        </section>
        <div className="lospin" onPointerDown={(e) => { drag.current = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }} onPointerMove={(e) => { if (drag.current !== null) { stageCamera.spin -= (e.clientX - drag.current) * 0.01; drag.current = e.clientX; } }} onPointerUp={() => { drag.current = null; }} />
        <section className="lor">
          <div className="lvl"><span className="big">{c.player.playerLevel()}</span><div><b>Kenji</b><span>Level {c.player.playerLevel()} sister</span></div></div>
          <h4 className="sec">Suit</h4>
          <Sheet rows={sheet} />
          {abil.length > 0 && <><h4 className="sec">Abilities</h4><p className="more"><button className="btn ghost sm" onClick={() => c.ui.open('handbook', { value: 'moves' })}>Combos and abilities explained</button></p><ul className="abl">{abil.map((x, i) => <li key={i}><span className="gi"><Glyph i={x.icon ?? ''} /></span><div><b>{x.name}<em>{x.cost}</em></b>{(x.desc ?? abilityDesc(a, i)) && <span>{x.desc ?? abilityDesc(a, i)}</span>}</div></li>)}</ul></>}
          <h4 className="sec">Weapon damage</h4>
          <Dmg map={a.weaponDamage('melee')} label={a.gear[a.equipped.melee]?.name ?? 'Melee'} />
          <Dmg map={a.weaponDamage('ranged')} label={a.gear[a.equipped.ranged]?.name ?? 'Ranged'} />
        </section>
      </div>
    </Screen>
  );
}
function abilityDesc(a: unknown, i: number): string | undefined {
  const f = (a as { abilities?: () => Ab[] }).abilities;
  try { return typeof f === 'function' ? f.call(a)?.[i]?.desc : undefined; } catch { return undefined; }
}
function RankBar({ o }: { o: OwnedGear }) {
  const lo = 28 * o.rank * o.rank, hi = 28 * (o.rank + 1) * (o.rank + 1);
  const f = o.rank >= 30 ? 1 : Math.max(0, Math.min(1, (o.xp - lo) / (hi - lo)));
  return <span className="rb"><em>{o.rank >= 30 ? 'Rank 30, done to perfection' : `Rank ${o.rank}`}</em><span className="prog"><i style={{ transform: `scaleX(${f})` }} /></span></span>;
}
type Rows = { label: string; base: string; value: string; better: boolean }[];
function Sheet({ rows, before }: { rows: Rows; before?: Rows | null }) {
  return (
    <dl className="sheet">{rows.map((r) => {
      const b = before?.find((x) => x.label === r.label);
      const diff = b && b.value !== r.value;
      const up = diff && parseFloat(r.value.replace(/[^\d.-]/g, '')) >= parseFloat(b.value.replace(/[^\d.-]/g, ''));
      return <div key={r.label} className={cx(diff && (up ? 'up' : 'dn'))}><dt>{r.label}</dt><dd>{diff ? <><s>{b.value}</s><b>{r.value}</b></> : <b className={cx(r.value !== r.base && (r.better ? 'good' : 'bad'))}>{r.value}</b>}</dd></div>;
    })}</dl>
  );
}
function Dmg({ map, label }: { map: DamageMap; label: string }) {
  const e = Object.entries(map).filter(([, v]) => (v ?? 0) > 0.05) as [string, number][];
  const t = e.reduce((s, x) => s + x[1], 0);
  const C = settings.colourSafe ? DMG_SAFE : DMG_COLOR;
  return (
    <div className="dmgb"><div className="dh"><span>{label}</span><b>{t < 10 ? t.toFixed(1) : fmt(t)}</b></div>
      <div className="stack">{e.map(([k, v]) => <i key={k} title={`${k} ${v.toFixed(1)}`} style={{ flexGrow: v, background: C[k] }} />)}</div>
      <div className="leg">{e.map(([k, v]) => <span key={k} style={{ color: C[k] }}><Icon n={k as IconName} />{v < 10 ? v.toFixed(1) : Math.round(v)} {k}</span>)}</div></div>
  );
}

/* ───────── the mod bench ───────── */
interface Drag { uid: number; from: number | null; x: number; y: number; on: boolean }
function Bench({ c, og, go }: { c: Ctx; og: OwnedGear; go: (id: string | null) => void }) {
  const a = c.arsenal, g = a.gear[og.id];
  const build = og.builds[og.build];
  const suit = g.slot === 'suit';
  const [sel, setSel] = useState<number | null>(null);
  const [armed, setArmed] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [pol, setPol] = useState<Polarity | null>(null);
  const [sort, setSort] = useState<Sort>('rarity');
  const [polish, setPolish] = useState(false);
  const [ask, setAsk] = useState<'super' | 'dissolve' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragR = useRef<Drag | null>(null);
  const moved = useRef(false);
  const mod = (uid: number | null) => (uid === null ? undefined : a.ownedMods.find((m) => m.uid === uid));
  const cap = a.capacity(og.id);
  const say = (e: string | null, ok: string) => { if (e) { setMsg(e); c.audio.sfx('ui_error'); } else { setMsg(null); c.audio.sfx(ok); } return !e; };
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3200); return () => clearTimeout(t); }, [msg]);
  useBack(() => { if (polish) { setPolish(false); return true; } if (armed !== null) { setArmed(null); return true; } return false; });

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return a.ownedMods.filter((m) => { const d = a.mods[m.id]; return d && fits(d, g.slot) && (!pol || d.polarity === pol) && (!s || `${d.name} ${d.desc} ${lines(d, m.rank).join(' ')} ${d.set ?? ''}`.toLowerCase().includes(s)) && (armed === null || !suit || (armed === 8) === aura(d)); })
      .sort((x, y) => { const X = a.mods[x.id], Y = a.mods[y.id]; return (sort === 'name' ? 0 : sort === 'rank' ? y.rank - x.rank : sort === 'drain' ? X.drain + x.rank - Y.drain - y.rank : RAR.indexOf(Y.rarity) - RAR.indexOf(X.rarity)) || X.name.localeCompare(Y.name) || y.rank - x.rank; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.version, q, pol, sort, armed, g.slot]);

  const bestSlot = (m: OwnedMod) => {
    const d = a.mods[m.id];
    if (aura(d)) return 8;
    const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => build[i] === null || build[i] === undefined);
    return free.find((i) => og.polarities[i] === d.polarity) ?? free.find((i) => !og.polarities[i]) ?? free[0] ?? -1;
  };
  const install = (uid: number, slot: number) => {
    if (slot < 0) { say('All eight slots are full. Take something out first.', ''); return; }
    if (say(a.installMod(og.id, slot, uid), 'mod_install')) setArmed(null);
  };
  const remove = (slot: number) => { if (build[slot] != null) say(a.installMod(og.id, slot, null), 'mod_remove'); };
  /** What the sheet would say with a mod slotted in: swap it in the data, read, swap back. */
  const trial = (uid: number | null): Rows | null => {
    const m = mod(uid);
    if (!m || build.includes(m.uid)) return null;
    const s = armed ?? bestSlot(m);
    if (s < 0) return null;
    const keep = build[s];
    try { build[s] = m.uid; return a.statSheet(og.id); } catch { return null; } finally { build[s] = keep; }
  };
  const now = a.statSheet(og.id);
  const focusUid = hover ?? sel;
  const next = trial(focusUid);
  const picked = mod(focusUid) ?? null;
  const pd = picked ? a.mods[picked.id] : null;
  const cost = picked && pd && picked.rank < pd.maxRank ? a.rankUpCost(picked.uid) : null;
  const poor = cost && (a.count('slop') < cost.slop || a.count('truffle') < cost.truffles);

  // pointer drag works the same for mouse and touch
  const begin = (e: React.PointerEvent, uid: number, from: number | null) => {
    if (e.button !== 0 || (e.pointerType === 'touch' && from === null && !(e.target as HTMLElement).closest('.mi'))) return;
    moved.current = false;
    const d: Drag = { uid, from, x: e.clientX, y: e.clientY, on: false };
    dragR.current = d;
    const sx = e.clientX, sy = e.clientY;
    const mv = (ev: PointerEvent) => { const k = dragR.current; if (!k) return; if (!k.on && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return; if (!k.on) { k.on = true; moved.current = true; setSel(uid); c.audio.sfx('mod_pick'); } k.x = ev.clientX; k.y = ev.clientY; setDrag({ ...k }); };
    const up = (ev: PointerEvent) => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      const k = dragR.current; dragR.current = null; setDrag(null);
      if (!k?.on || ev.type === 'pointercancel') return;
      const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-slot]');
      if (t) install(uid, Number(t.dataset.slot)); else if (k.from !== null) remove(k.from);
      setTimeout(() => { moved.current = false; }, 0);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  const clickMod = (m: OwnedMod) => {
    if (moved.current) return;
    if (armed !== null) { install(m.uid, armed); setSel(m.uid); return; }
    const at = build.indexOf(m.uid);
    if (sel === m.uid) { if (at >= 0) remove(at); else install(m.uid, bestSlot(m)); } else { setSel(m.uid); c.audio.sfx('ui_click'); }
  };
  const Slot = ({ i }: { i: number }) => {
    const m = mod(build[i] ?? null), d = m ? a.mods[m.id] : null, p = og.polarities[i] ?? null;
    const dr = m && d ? drainOf(d, m.rank, p) : 0;
    const fit = m && d && p ? (p === d.polarity ? 'match' : 'clash') : '';
    return (
      <button data-slot={i} data-nav className={cx('slot', i === 8 && 'aura', armed === i && 'armed', d && `r-${d.rarity} full`, fit, drag?.on && 'drop')} aria-label={d ? `${d.name}, slot ${i + 1}` : `Empty slot ${i + 1}`}
        onPointerDown={(e) => { if (m) begin(e, m.uid, i); }} onContextMenu={(e) => { e.preventDefault(); remove(i); }} onDoubleClick={() => remove(i)}
        ref={(el) => { if (el) (el as unknown as { _x?: () => void })._x = () => remove(i); }}
        onClick={() => { if (moved.current) return; if (polish) { setArmed(i); return; } if (m) setSel(m.uid); setArmed(armed === i ? null : i); c.audio.sfx('ui_click'); }}>
        <span className="pz">{p && <Icon n={p} />}</span>{d && m ? <><span className="dr">{signed(dr)}</span><span className="mi"><Glyph i={d.icon} /></span><b>{d.name}</b><Pips n={m.rank} of={d.maxRank} /></> : <span className="emp">{i === 8 ? 'Aura' : <Icon n="plus" />}</span>}
      </button>
    );
  };
  const swapTo = (s: GearSlot) => { const id = a.equipped[s]; if (id) { c.audio.sfx('ui_tab'); go(id); } };
  const setN = (d: ModDef) => build.filter((u) => { const m = mod(u); return m && a.mods[m.id].set === d.set; }).length;
  return (
    <Screen c={c} menu="arsenal" purse={['truffle', 'slop', 'supercharger', 'polarizer']} hints={[['Click', 'Pick, again to install'], ['Drag', 'Move'], ['Right click|X', 'Take out'], ['F', 'Rank up']]}>
      <div className="bench" onKeyDown={(e) => { if (e.code === 'KeyX' || e.code === 'Delete') { const s = (document.activeElement as HTMLElement)?.dataset.slot; if (s) { e.preventDefault(); remove(Number(s)); } } }}>
        <aside className="bl">
          <div className="bswap">{SLOT.map(([s, l, i]) => <button key={s} aria-pressed={s === g.slot} onClick={() => swapTo(s)}><Icon n={i} />{l}</button>)}</div>
          <div className="bhead"><span className="gi"><Glyph i={g.icon} /></span><div><h3>{g.name}</h3><RankBar o={og} /></div></div>
          <div className={cx('capy', cap.used > cap.max && 'over')}><div><span>Capacity</span><b>{cap.max - cap.used}<em>/{cap.max} left</em></b></div><div className="prog"><i style={{ transform: `scaleX(${Math.min(1, cap.used / (cap.max || 1))})` }} /></div></div>
          <div className="bbtn">
            <button className="btn ghost sm" disabled={og.supercharged} onClick={() => setAsk('super')}><Icon n="energy" />{og.supercharged ? 'Supercharged' : 'Supercharge'}</button>
            <button className={cx('btn ghost sm', polish && 'act')} onClick={() => { setPolish(!polish); setArmed(null); }}><Icon n="curl" />Polarize</button>
          </div>
          <div className="bstats scroll"><Sheet rows={next ?? now} before={next ? now : null} />{!suit && <Dmg map={a.equipped[g.slot] === g.id ? a.weaponDamage(g.slot as 'melee') : baseDmg(g.base)} label={a.equipped[g.slot] === g.id ? 'Damage per hit' : 'Base damage per hit'} />}</div>
        </aside>
        <main className="bm">
          <div className="bbar"><button className="btn ghost sm" onClick={() => go(null)}><Icon n="arrow" style={{ transform: 'rotate(-90deg)' }} />Loadout</button><div className="seg" role="group" aria-label="Build">{og.builds.map((_, i) => <button key={i} aria-pressed={i === og.build} onClick={() => { a.setBuild(og.id, i); c.audio.sfx('ui_tab'); setArmed(null); }}>Build {'ABC'[i] ?? i + 1}</button>)}</div>{msg && <span className="bmsg" role="alert">{msg}</span>}{armed !== null && !polish && !msg && <span className="bmsg ok">Pick a mod for {armed === 8 ? 'the aura slot' : `slot ${armed + 1}`}</span>}</div>
          <div className={cx('slots', suit && 'suit')}>{suit && <Slot i={8} />}{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Slot key={i} i={i} />)}</div>
          {polish ? (
            <div className="polz pn"><p>{armed === null ? 'Choose a slot to polarize. A mod that matches costs half; one that clashes costs a quarter more.' : `Give ${armed === 8 ? 'the aura slot' : `slot ${armed + 1}`} a new polarity. Uses one polarizer (you have ${a.count('polarizer')}).`}</p><div>{POLS.map((p) => <button key={p} className="btn ghost" disabled={armed === null || a.count('polarizer') < 1 || og.polarities[armed] === p} onClick={() => { if (say(a.polarize(og.id, armed!, p), 'polarize')) { setPolish(false); setArmed(null); } }}><Icon n={p} />{POL[p]}</button>)}</div></div>
          ) : (
            <>
              <div className="filt"><label className="find"><Icon n="search" /><input value={q} placeholder="Search mods" onChange={(e) => setQ(e.target.value)} /></label>
                <div className="seg">{POLS.map((p) => <button key={p} aria-label={POL[p]} title={POL[p]} aria-pressed={pol === p} onClick={() => setPol(pol === p ? null : p)}><Icon n={p} /></button>)}</div>
                <button className="btn ghost sm" onClick={() => { const o: Sort[] = ['rarity', 'name', 'rank', 'drain']; setSort(o[(o.indexOf(sort) + 1) % 4]); }}><Icon n="sort" />By {sort}</button><span className="cnt">{list.length} mods</span></div>
              <div className="coll scroll">{list.map((m, i) => { const d = a.mods[m.id]; const at = build.indexOf(m.uid); return (
                <button key={m.uid} data-nav data-autofocus={i === 0 || undefined} className={cx('mod', `r-${d.rarity}`, sel === m.uid && 'sel', at >= 0 && 'inb')} onPointerDown={(e) => begin(e, m.uid, null)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(m.uid); }} onPointerLeave={() => setHover(null)} onFocus={() => { if (c.input.device !== 'touch') setHover(null); }} onClick={() => clickMod(m)}>
                  <span className="dr">{signed(drainOf(d, m.rank, null))}<Icon n={d.polarity} /></span><span className="mi"><Glyph i={d.icon} /></span><b>{d.name}</b><Pips n={m.rank} of={d.maxRank} />{at >= 0 && <i className="tick"><Icon n="check" /></i>}
                </button>); })}
                {!list.length && <p className="none">{a.ownedMods.length ? 'Nothing matches. Kingger would call that a clean experiment.' : 'No mods yet. Bots drop them, chests hide them, Kingger sells them.'}</p>}
              </div>
            </>
          )}
        </main>
        <aside className="br">{picked && pd ? (
          <div className={cx('mcard', `r-${pd.rarity}`)}>
            <div className="mtop"><span className="mi"><Glyph i={pd.icon} /></span><span className="dr">{signed(drainOf(pd, picked.rank, null))}<Icon n={pd.polarity} /></span></div>
            <h3>{pd.name}</h3><span className="rar">{pd.rarity} {pd.slot === 'any' ? 'mod' : aura(pd) ? 'aura' : `${pd.slot} mod`}</span>
            <ul>{lines(pd, picked.rank).map((l) => <li key={l}>{l}</li>)}</ul>
            <p>{pd.desc}</p>
            {pd.set && SETS[pd.set] && <div className="mset"><b>{SETS[pd.set].name}</b>{SETS[pd.set].bonuses.map((b) => <span key={b.need} className={cx(setN(pd) >= b.need && 'on')}>{b.need} worn: {b.text}</span>)}</div>}
            <Pips n={picked.rank} of={pd.maxRank} big />
            <div className="mact">
              <button className="btn" data-hot="y" disabled={!cost || !!poor} onClick={() => say(a.rankUpMod(picked.uid), 'mod_rank')}>{cost ? <><Icon n="up" />Rank up<span className="cost"><Icon n="slop" />{fmt(cost.slop)} <Icon n="truffle" />{fmt(cost.truffles)}</span></> : 'Fully ranked'}</button>
              {build.includes(picked.uid) ? <button className="btn ghost" onClick={() => remove(build.indexOf(picked.uid))}>Take out</button> : <button className="btn ghost" onClick={() => install(picked.uid, armed ?? bestSlot(picked))}>Install</button>}
              <button className="btn ghost sm" onClick={() => { setSel(picked.uid); setAsk('dissolve'); }}><Icon n="trash" />Dissolve</button>
            </div>
          </div>
        ) : <div className="mnone"><Icon n="snout" /><p>Pick a mod to see what it does. Numbers on the left show what would change.</p></div>}</aside>
        {drag?.on && (() => { const d = a.mods[mod(drag.uid)!.id]; return <div className={cx('mod ghosty', `r-${d.rarity}`)} style={{ left: drag.x, top: drag.y }}><span className="mi"><Glyph i={d.icon} /></span><b>{d.name}</b></div>; })()}
      </div>
      {ask === 'super' && <Confirm title={`Supercharge ${g.name}?`} text={<>Doubles its mod capacity for good. Uses one supercharger; you have {a.count('supercharger')}.</>} yes="Plug it in" onNo={() => setAsk(null)} onYes={() => { setAsk(null); say(a.supercharge(og.id), 'supercharge'); }} />}
      {ask === 'dissolve' && mod(sel) && <Confirm danger title={`Dissolve ${a.mods[mod(sel)!.id].name}?`} text="It goes in the trough and comes out as slop. There is no getting it back." yes="Into the trough" onNo={() => setAsk(null)} onYes={() => { const n = a.dissolveMod(sel!); setAsk(null); setSel(null); c.audio.sfx('dissolve'); setMsg(n ? `+${fmt(n)} slop` : null); }} />}
    </Screen>
  );
}
const baseDmg = (b: Record<string, number>): DamageMap => Object.fromEntries(Object.entries(b).filter(([k]) => k in DMG_COLOR)) as DamageMap;
function Pips({ n, of, big }: { n: number; of: number; big?: boolean }) {
  return <span className={cx('pips', big && 'big')} aria-label={`Rank ${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
}
