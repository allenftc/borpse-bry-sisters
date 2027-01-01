import { useEffect, useRef, useState } from 'react';
import type { Action } from '../core/input';
import type { Ctx } from '../core/types';
import { Glyph, Icon, type IconName } from './icons';
import { useUi } from './store';
import { cx, usePoll } from './util';

function Btn({ c, a, icon, cls = '', tap, children }: { c: Ctx; a: Action; icon?: IconName; cls?: string; /** tap toggles instead of holding */ tap?: boolean; children?: React.ReactNode }) {
  const [on, setOn] = useState(false);
  const held = useRef(false);
  const set = (v: boolean) => { held.current = v; setOn(v); c.input.setVirtual(a, v); };
  useEffect(() => () => { if (held.current) c.input.setVirtual(a, false); }, [a, c]);
  return (
    <button className={cx('tb', cls, on && 'on')} aria-label={a}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } set(tap ? !held.current : true); navigator.vibrate?.(8); }}
      onPointerUp={() => { if (!tap) set(false); }} onPointerCancel={() => set(false)} onContextMenu={(e) => e.preventDefault()}>
      {icon ? <Icon n={icon} /> : children}
    </button>
  );
}
/** On-screen controls: left half is a stick wherever your thumb lands, right half looks around. */
export function Touch({ c }: { c: Ctx }) {
  useUi((s) => s.device);
  usePoll(() => `${c.interact.current?.id ?? ''}|${c.player.weaponMode}|${c.player.abilityStates().map((a) => `${a.id}${a.ready && a.cd <= 0}${Math.ceil(a.cd)}`).join()}|${c.player.quick?.id}${c.player.quick?.count}`, 120);
  const base = useRef<HTMLDivElement>(null);
  const nub = useRef<HTMLDivElement>(null);
  const move = useRef({ id: -1, x: 0, y: 0 });
  const look = useRef({ id: -1, x: 0, y: 0 });
  useEffect(() => () => c.input.setAxis(0, 0), [c]);
  const R = () => 3.6 * (parseFloat(document.documentElement.style.fontSize) || 12);
  const down = (e: React.PointerEvent) => {
    c.audio.unlock();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    c.input.device = 'touch';
    if (e.clientX < innerWidth * 0.42 && move.current.id < 0) {
      move.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      const b = base.current!;
      b.style.left = `${e.clientX}px`; b.style.top = `${e.clientY}px`; b.classList.add('on');
    } else if (look.current.id < 0) look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const mv = (e: React.PointerEvent) => {
    if (e.pointerId === move.current.id) {
      const r = R();
      let dx = (e.clientX - move.current.x) / r, dy = (e.clientY - move.current.y) / r;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      nub.current!.style.transform = `translate(${dx * r}px,${dy * r}px)`;
      c.input.setAxis(Math.abs(dx) < 0.12 ? 0 : dx, Math.abs(dy) < 0.12 ? 0 : -dy);
      c.input.setVirtual('sprint', l > 1.35);
    } else if (e.pointerId === look.current.id) {
      c.input.addLook((e.clientX - look.current.x) * 2.1, (e.clientY - look.current.y) * 1.8);
      look.current.x = e.clientX; look.current.y = e.clientY;
    }
  };
  const up = (e: React.PointerEvent) => {
    if (e.pointerId === move.current.id) { move.current.id = -1; c.input.setAxis(0, 0); c.input.setVirtual('sprint', false); nub.current!.style.transform = ''; base.current!.classList.remove('on'); }
    if (e.pointerId === look.current.id) look.current.id = -1;
  };
  const it = c.interact.current;
  const label = it ? (typeof it.prompt === 'string' ? it.prompt : it.prompt()) : null;
  const ranged = c.player.weaponMode === 'ranged';
  const q = c.player.quick;
  return (
    <div className="tc">
      <div className="tpad" onPointerDown={down} onPointerMove={mv} onPointerUp={up} onPointerCancel={up} />
      <div className="tstick" ref={base}><div ref={nub} /></div>
      <div className="tmenu">
        <Btn c={c} a="pause"><i className="pz" /></Btn><Btn c={c} a="arsenal" icon="suit" /><Btn c={c} a="map" icon="map" /><Btn c={c} a="journal" icon="journal" />
      </div>
      {label && <div className="tuse"><Btn c={c} a="interact"><Icon n="hand" />{label}</Btn></div>}
      <div className="tab4">{c.player.abilityStates().slice(0, 4).map((a, i) => <Btn key={a.id} c={c} a={`ability${i + 1}` as Action} cls={a.ready && a.cd <= 0 ? '' : 'dim'}><Glyph i={a.icon} />{a.cd > 0.05 && <em>{Math.ceil(a.cd)}</em>}</Btn>)}</div>
      <div className="tacts">
        <Btn c={c} a="light" cls="big" icon={ranged ? 'ranged' : 'melee'} />
        <Btn c={c} a="heavy" cls="p1" icon="blunt" /><Btn c={c} a="jump" cls="p2" icon="jump" /><Btn c={c} a="dodge" cls="p3" icon="dodge" /><Btn c={c} a="slide" cls="p4" icon="slide" />
        {ranged ? <Btn c={c} a="aim" cls="p5" icon="aim" tap /> : <Btn c={c} a="block" cls="p5" icon="shield" />}
        <Btn c={c} a="swap" cls="p6" icon="swap" />{ranged ? <Btn c={c} a="reload" cls="p7" icon="reload" /> : <Btn c={c} a="lock" cls="p7" icon="eye" />}
        {q && q.count > 0 && <Btn c={c} a="quick" cls="p8"><Glyph i={c.arsenal.itemInfo(q.id).icon} /><em>{q.count}</em></Btn>}
      </div>
    </div>
  );
}
