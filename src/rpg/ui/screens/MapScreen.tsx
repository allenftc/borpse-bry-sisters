import { useEffect, useRef, useState } from 'react';
import type { Ctx } from '../../core/types';
import { REGIONS, realmAt, realmOf, type Realm } from '../../core/layout';
import * as Q from '../../quests';
import { Confirm, Screen } from '../Common';
import { Icon } from '../icons';
import { markIcon } from '../hud/driver';
import { MAP_PX, mapArt, toMap } from '../mapArt';
import { padHook } from '../nav';
import { useUi } from '../store';
import { clamp, cx, markers, regionName, shrines, usePoll, type Shrine } from '../util';

export function MapScreen({ c, travel }: { c: Ctx; travel: boolean }) {
  const focus = useUi((s) => s.data.focus) as { x: number; z: number } | undefined;
  const view = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLCanvasElement>(null);
  const me = c.player.pos;
  const inside = Math.abs(me.x) > 900;
  const here = realmAt(me.x, me.z);
  const [sheet, setSheet] = useState<Realm>(focus ? realmAt(focus.x, focus.z) : here === 'puyallup' || here === 'kebab' ? here : 'valley');
  const sheets = ([['valley', 'The valley'], ['puyallup', 'Puyallup'], ['kebab', 'Kebab Kingdom']] as [Realm, string][]).filter(([r]) => r === 'valley' || r === here || r === sheet || Q.knows(r));
  const on = (x: number, z: number) => realmAt(x, z) === sheet;
  const at = useRef({ x: toMap(focus?.x ?? (inside ? 0 : me.x)), y: toMap(focus?.z ?? (inside ? 0 : me.z)), z: focus ? 1.5 : 0 });
  const [ask, setAsk] = useState<Shrine | null>(null);
  usePoll(() => { const t = c.quests.tracked(); return t ? t.id + t.objectives.map((o) => o.have).join() : ''; }, 500);

  const apply = () => {
    const v = view.current, w = world.current;
    if (!v || !w) return;
    const a = at.current, W = v.clientWidth, H = v.clientHeight;
    const min = Math.min(W, H) / MAP_PX;
    a.z = clamp(a.z || (travel ? min : Math.max(min, Math.min(W, H) / 560)), min, 3);
    a.x = clamp(a.x, 0, MAP_PX); a.y = clamp(a.y, 0, MAP_PX);
    w.style.transform = `translate(${W / 2 - a.x * a.z}px,${H / 2 - a.y * a.z}px) scale(${a.z})`;
    w.style.setProperty('--iz', String(1 / a.z));
  };
  const zoom = (f: number) => { at.current.z *= f; apply(); };
  const centre = (x: number, z: number) => { const r = realmAt(x, z); if (r !== sheet && Math.abs(x) < 900) setSheet(r); at.current.x = toMap(x); at.current.y = toMap(z); apply(); };

  useEffect(() => {
    apply();
    const v = view.current!;
    const ro = new ResizeObserver(apply);
    ro.observe(v);
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18); };
    v.addEventListener('wheel', wheel, { passive: false });
    const key = (e: KeyboardEvent) => { if (e.key === '+' || e.key === '=') zoom(1.25); else if (e.key === '-') zoom(0.8); };
    addEventListener('keydown', key);
    padHook.stick = (x, y, z, dt) => { const a = at.current; a.x += (x * dt * 620) / a.z; a.y += (y * dt * 620) / a.z; a.z *= 1 + z * dt * 1.6; apply(); };
    return () => { ro.disconnect(); v.removeEventListener('wheel', wheel); removeEventListener('keydown', key); padHook.stick = null; };
  }, []);

  useEffect(() => { mapArt.finish(c); art.current!.getContext('2d')!.drawImage(mapArt.sheet(sheet), 0, 0); }, [sheet]);

  // one pointer pans, two pinch
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const move = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    const other = [...pts.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) zoom(Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(20, Math.hypot(p.x - other.x, p.y - other.y)));
    else { at.current.x -= (e.clientX - p.x) / at.current.z; at.current.y -= (e.clientY - p.y) / at.current.z; apply(); }
    p.x = e.clientX; p.y = e.clientY;
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); };

  const shr = shrines();
  const found = shr.filter((s) => s.found);
  const mks = markers().filter((m) => m.kind !== 'shrine' && Math.abs(m.x) < 900);
  const goals = mks.filter((m) => m.kind === 'quest' || m.kind === 'turnin');
  const pos = (x: number, z: number) => ({ left: toMap(x), top: toMap(z) });
  const ready = (s: Shrine) => { c.audio.sfx('ui_click'); centre(s.x, s.z); setAsk(s); };
  return (
    <Screen c={c} menu="map" title={travel ? 'Truffle Shrines' : undefined} hints={[['Drag', 'Pan'], ['Wheel|+|-', 'Zoom']]}>
      <div className={cx('mapwrap', travel && 'travel')}>
        <div className="mapview" ref={view} onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('button')) { pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mapworld" ref={world} style={{ width: MAP_PX, height: MAP_PX }}>
            <canvas ref={art} width={MAP_PX} height={MAP_PX} />
            {REGIONS.filter((r) => Math.abs(r.x) < 900 && r.id !== 'wilds' && realmOf(r.id) === sheet).map((r) => <span key={r.id} className="mname" style={pos(r.x, r.z - r.r * 0.55)}>{r.name}</span>)}
            {mks.filter((m) => on(m.x, m.z)).map((m) => <span key={m.id} className={cx('mpin', m.kind, m.tracked && 'tracked')} style={pos(m.x, m.z)} title={m.label}><Icon n={markIcon(m.kind)} />{m.tracked && <em>{m.label}</em>}</span>)}
            {shr.filter((s) => on(s.x, s.z)).map((s) => <button key={s.id} data-nonav="1" tabIndex={-1} className={cx('mpin shr', !s.found && 'dim')} style={pos(s.x, s.z)} title={s.found ? `Travel to ${s.name}` : `${s.name} (not lit yet)`} onClick={() => s.found && ready(s)}><Icon n="shrine" /></button>)}
            {(c.coop?.active ? c.coop.pals : []).filter((p) => on(p.pos.x, p.pos.z)).map((p) => <span key={p.peer} className="mpin palpin" style={pos(p.pos.x, p.pos.z)}><Icon n="player" /><em>{p.name}</em></span>)}
            {sheet === here && <span className="mpin me" style={{ ...pos(me.x, me.z), '--a': `${Math.PI - c.player.yaw}rad` } as React.CSSProperties}><Icon n="player" /></span>}
          </div>
          {sheets.length > 1 && <div className="msheets">{sheets.map(([r, n]) => <button key={r} className={cx('btn sm', r === sheet && 'on')} data-nonav="1" onClick={() => { c.audio.sfx('ui_click'); setSheet(r); const q = REGIONS.find((x) => realmOf(x.id) === r)!; if (r === here) { at.current.x = toMap(me.x); at.current.y = toMap(me.z); } else { at.current.x = toMap(q.x); at.current.y = toMap(q.z); } apply(); }}>{n}</button>)}</div>}
          <div className="mzoom"><button className="btn sm" data-nonav="1" aria-label="Zoom in" onClick={() => zoom(1.35)}>+</button><button className="btn sm" data-nonav="1" aria-label="Zoom out" onClick={() => zoom(0.74)}>−</button><button className="btn sm" data-nonav="1" aria-label="Centre on Kenji" onClick={() => centre(inside ? 0 : me.x, inside ? 0 : me.z)}><Icon n="player" /></button></div>
        </div>
        <aside className="maplist pn scroll">
          <h4 className="group">Shrines {found.length}/{shr.length}</h4>
          {found.map((s, i) => <button key={s.id} className="row-i" data-autofocus={i === 0 || undefined} onFocus={() => centre(s.x, s.z)} onClick={() => ready(s)}><span className="gi"><Icon n="travel" /></span><span className="gt"><b>{s.name}</b><span>{regionName(s.region)}</span></span><span /></button>)}
          {!found.length && <p className="empty">Light a Truffle Shrine and you can come back to it from here.</p>}
          {!travel && goals.length > 0 && <>
            <h4 className="group">Objectives</h4>
            {goals.map((m, i) => <button key={m.id} className={cx('row-i', m.tracked && 'sel')} data-autofocus={(!found.length && i === 0) || undefined} onFocus={() => centre(m.x, m.z)} onClick={() => centre(m.x, m.z)}><span className="gi"><Icon n={markIcon(m.kind)} /></span><span className="gt"><b>{m.label}</b></span><span /></button>)}
          </>}
          {inside && <p className="empty">No signal in the yellow rooms. This is the map of outside.</p>}
        </aside>
      </div>
      {ask && <Confirm title={`Travel to ${ask.name}?`} text="Kenji will be rolled there in a barrel. It is quite comfortable." yes="Travel" no="Stay" onNo={() => setAsk(null)} onYes={() => { const s = ask; setAsk(null); c.ui.close(); Q.travelTo(s.id); }} />}
    </Screen>
  );
}
