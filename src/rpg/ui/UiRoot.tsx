import { useEffect, useRef, useState } from 'react';
import type { Ctx } from '../core/types';
import { Icon } from './icons';
import { BannerView, Dialogue, Loading, Subtitles, TipCard, Toasts } from './Overlays';
import { coarse, onSettings } from './settings';
import { useUi } from './store';
import { Title } from './screens/Title';
import { Death, Pause, Victory } from './screens/Simple';
import { SettingsScreen } from './screens/Settings';
import { Arsenal } from './screens/Arsenal';
import { CraftScreen, ShopScreen } from './screens/Trade';
import { Bounties, Handbook, Journal } from './screens/Books';
import { MapScreen } from './screens/MapScreen';
import { Saves } from './screens/Saves';
import { Coop } from './screens/Coop';
import { Touch } from './Touch';
import { uix } from './ui';
import { cx } from './util';
import './theme.css';
import './screens.css';

function Hud() {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => { uix.hud.mount(r.current!); return () => uix.hud.unmount(); }, []);
  return <div className="hud off" ref={r} />;
}
function Menus({ c }: { c: Ctx }) {
  const m = useUi((s) => s.menu);
  switch (m) {
    case 'title': return <Title c={c} />;
    case 'pause': return <Pause c={c} />;
    case 'death': return <Death c={c} />;
    case 'victory': return <Victory c={c} />;
    case 'settings': return <SettingsScreen c={c} />;
    case 'arsenal': return <Arsenal c={c} />;
    case 'craft': return <CraftScreen c={c} />;
    case 'shop': return <ShopScreen c={c} />;
    case 'journal': return <Journal c={c} />;
    case 'handbook': return <Handbook c={c} />;
    case 'bounties': return <Bounties c={c} />;
    case 'saves': return <Saves c={c} />;
    case 'coop': return <Coop c={c} />;
    case 'map': case 'travel': return <MapScreen key={m} c={c} travel={m === 'travel'} />;
    case 'dialogue': return <Dialogue c={c} />;
    default: return null;
  }
}
export function UiRoot({ ctx, load, error }: { ctx: Ctx | null; load: { f: number; label: string }; error: string | null }) {
  const menu = useUi((s) => s.menu);
  const cine = useUi((s) => s.cinematic);
  const fade = useUi((s) => s.fade);
  const need = useUi((s) => s.needClick);
  const tip = useUi((s) => s.tip);
  const [touch, setTouch] = useState(coarse);
  const [veil, setVeil] = useState(true);
  useEffect(() => onSettings(() => setTouch(coarse())), []);
  useEffect(() => { if (ctx) { const t = setTimeout(() => setVeil(false), 700); return () => clearTimeout(t); } }, [ctx]);
  if (error) return (
    <div className="bb"><div className="menu oops"><h2>The farm didn't open</h2><p>{/webgl|context/i.test(error) ? 'This browser could not start WebGL. Turn on hardware acceleration, or try another browser.' : error}</p><button className="btn" onClick={() => location.reload()}>Try again</button><a href="#classic">Play the Classic Arena instead</a></div></div>
  );
  if (!ctx) return <div className="bb"><Loading f={load.f} label={load.label} /></div>;
  const play = menu === 'none' || menu === 'dialogue';
  return (
    <div className={cx('bb', cine && 'cine', touch && 'touch')} onPointerOver={(e) => {
      const b = (e.target as HTMLElement).closest?.('button');
      if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget as Node | null)) ctx.audio.sfx('ui_hover', { volume: 0.5 });
    }}>
      <Hud />
      {touch && menu === 'none' && !cine && <Touch c={ctx} />}
      <div className="letter t" /><div className="letter b" />
      {play && !cine && menu === 'none' && tip && <TipCard key={tip.n} c={ctx} tip={tip} />}
      {menu === 'none' && <BannerView />}
      {menu === 'none' && <Subtitles />}
      <Menus c={ctx} />
      <Toasts />
      <div className={cx('fade', fade.on && 'on')} style={{ transitionDuration: `${fade.s}s` }} />
      {need && menu === 'none' && !touch && <div className="needclick"><Icon n="hand" />Click to take the reins</div>}
      {veil && <div className="veil"><Loading f={1} label="Oink." /></div>}
    </div>
  );
}
