import { useEffect, useRef, useState } from 'react';
import type { Ctx } from '../../core/types';
import { useFocusFirst, Confirm } from '../Common';
import { Icon } from '../icons';
import { Logo } from '../Overlays';
import { stageCamera } from '../stage';
import { uix } from '../ui';
import { regionName, useBack } from '../util';

const CREDITS: [string, string][] = [
  ['The Borpse Bry Sisters', 'Kenji, Kingger and Rickley. Three. There are three.'],
  ['Original arena game', 'allenftc and friends: the farm, the bell, the tofu'],
  ['Music', 'Ballad, Island, Entering the Forest, Fight and Earwhen themes from the original game; kingdom, mall, dojo and Backrooms beds synthesised live'],
  ['Typefaces', 'Bowlby One by Vernon Adams; Oswald, DM Sans and DM Mono by their project authors; Zilla Slab by Mozilla. All under the SIL Open Font License'],
  ['Built with', 'three.js and React'],
  ['No bots were eaten', 'Allen tried. They taste of bolts.'],
];
export function Title({ c }: { c: Ctx }) {
  const [ask, setAsk] = useState(false);
  const [credits, setCredits] = useState(false);
  const r = useFocusFirst(`${ask}${credits}`);
  const cut = useRef<HTMLDivElement>(null);
  useBack(() => { if (credits) { setCredits(false); return true; } return false; });
  useEffect(() => {
    let id = 0;
    const f = () => { id = requestAnimationFrame(f); if (cut.current) cut.current.style.opacity = stageCamera.cut().toFixed(2); };
    f();
    return () => cancelAnimationFrame(id);
  }, []);
  const has = c.save.existed;
  const s = has ? saveLine(c) : '';
  const click = (f: () => void) => () => { c.audio.unlock(); c.audio.sfx('ui_click'); f(); };
  return (
    <div className="title" data-menu-root ref={r}>
      <div className="tcut" ref={cut} />
      <div className="tcol">
        <Logo />
        <nav className="tnav">
          {has && <button data-autofocus onClick={click(() => uix.startGame())}><b>Continue</b><span>{s}</span></button>}
          <button data-autofocus={has ? undefined : true} onClick={click(() => (has ? setAsk(true) : uix.startGame()))}><b>New Game</b>{!has && <span>Wake up. Something smells like charcoal.</span>}</button>
          <button onClick={click(() => c.ui.open('coop', { from: 'title' }))}><b>Play Together</b><span>up to four pigs, one valley</span></button>
          <button onClick={click(() => c.ui.open('saves', { from: 'title' }))}><b>Save Files</b></button>
          <button onClick={click(() => c.ui.open('settings', { from: 'title' }))}><b>Settings</b></button>
          <button onClick={click(() => setCredits(true))}><b>Credits</b></button>
          <button className="alt" onClick={click(() => { location.hash = '#classic'; })}><b>Classic Arena</b><span>the original brawler, solo or online</span></button>
        </nav>
      </div>
      <div className="thint"><Icon n="sound" /> Best with sound. Keyboard and mouse, gamepad or touch.</div>
      {ask && <Confirm title="Start over?" danger yes="Wipe it and start" text="Your current farm, gear and mods will be gone. Rickley will act like he has never met you." onNo={() => setAsk(false)} onYes={click(() => uix.newGame())} />}
      {credits && (
        <div className="confirm" data-menu-root onClick={() => setCredits(false)}>
          <div className="card paper credits"><h3>Credits</h3><dl>{CREDITS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><div className="row"><button className="btn" autoFocus onClick={() => setCredits(false)}>Lovely</button></div></div>
        </div>
      )}
    </div>
  );
}
function saveLine(c: Ctx) {
  try { const q = c.quests.tracked(); return `Level ${c.player.playerLevel()} · ${q ? q.title : regionName(c.world.region)}`; } catch { return 'Back to the farm'; }
}
