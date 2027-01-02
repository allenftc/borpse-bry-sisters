import { useEffect, useState, type ReactNode } from 'react';
import { keyLabel, type Action } from '../../core/input';
import type { Ctx, Quality } from '../../core/types';
import { Confirm, Screen } from '../Common';
import { DMG_COLOR, DMG_SAFE, Icon, type IconName } from '../icons';
import { onSettings, setSetting, settings, UI_DEFAULTS, type UiSettings } from '../settings';
import { weakCard, type GfxExtra } from '../../world/gfx';
import { cx, useBack } from '../util';

const WEAK_HINT = 'This is the slow chip built into the processor. If this PC has a real graphics card, open Windows Settings > System > Display > Graphics, add your browser, choose High performance, then restart the browser.';
type Tab = 'game' | 'video' | 'sound' | 'controls' | 'access';
const TABS: [Tab, string, IconName][] = [['video', 'Picture', 'screen'], ['sound', 'Sound', 'sound'], ['controls', 'Controls', 'keyboard'], ['access', 'Accessibility', 'access'], ['game', 'Save data', 'trash']];
const BINDS: [string, [Action, string][]][] = [
  ['Moving', [['forward', 'Forward'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['jump', 'Jump, double jump'], ['dodge', 'Dodge'], ['slide', 'Slide, crouch'], ['sprint', 'Sprint']]],
  ['Fighting', [['light', 'Light attack, fire'], ['heavy', 'Heavy attack'], ['aim', 'Aim'], ['block', 'Block, parry'], ['swap', 'Swap weapon'], ['reload', 'Reload'], ['lock', 'Lock on'], ['ability1', 'Ability 1'], ['ability2', 'Ability 2'], ['ability3', 'Ability 3'], ['ability4', 'Ability 4'], ['quick', 'Quick item']]],
  ['Everything else', [['interact', 'Interact'], ['arsenal', 'Arsenal'], ['map', 'Map'], ['journal', 'Journal'], ['pause', 'Pause'], ['ping', 'Ping for friends']]],
];

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="srow"><div><b>{label}</b>{hint && <span>{hint}</span>}</div><div className="sctl">{children}</div></div>;
}
function Toggle({ v, on, label }: { v: boolean; on: (v: boolean) => void; label: string }) {
  return <button className={cx('tog', v && 'on')} role="switch" aria-checked={v} aria-label={label} onClick={() => on(!v)}><i /><span>{v ? 'On' : 'Off'}</span></button>;
}
function Slider({ v, min = 0, max = 1, step = 0.05, on, fmt, label }: { v: number; min?: number; max?: number; step?: number; on: (v: number) => void; fmt?: (v: number) => string; label: string }) {
  return <div className="sld" style={{ '--v': (v - min) / (max - min) } as React.CSSProperties}><input type="range" aria-label={label} min={min} max={max} step={step} value={v} onChange={(e) => on(Number(e.target.value))} /><span className="num">{fmt ? fmt(v) : `${Math.round(v * 100)}%`}</span></div>;
}
function Seg<T extends string>({ v, opts, on }: { v: T; opts: [T, string][]; on: (v: T) => void }) {
  return <div className="seg">{opts.map(([k, l]) => <button key={k} aria-pressed={k === v} onClick={() => on(k)}>{l}</button>)}</div>;
}
export function SettingsScreen({ c }: { c: Ctx }) {
  const [tab, setTab] = useState<Tab>('video');
  const [, kick] = useState(0);
  const [cap, setCap] = useState<Action | null>(null);
  const [wipe, setWipe] = useState(false);
  const re = () => kick((n) => n + 1);
  useEffect(() => onSettings(re), []);
  useBack(() => { if (cap) { setCap(null); return true; } return false; });
  const set = <K extends keyof UiSettings>(k: K) => (v: UiSettings[K]) => { setSetting(k, v); c.audio.sfx('ui_tick'); };
  // key capture: next key or mouse button wins, and is taken away from whatever had it
  useEffect(() => {
    if (!cap) return;
    const take = (code: string) => {
      for (const a of Object.keys(c.input.keys) as Action[]) if (a !== cap && c.input.keys[a].includes(code)) c.input.rebind(a, c.input.keys[a].filter((k) => k !== code));
      c.input.rebind(cap, [code, ...c.input.keys[cap].filter((k) => k !== code)].slice(0, 2));
      setCap(null);
      c.audio.sfx('ui_confirm');
    };
    const kd = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape' && cap !== 'pause') setCap(null); else take(e.code); };
    const md = (e: MouseEvent) => { e.preventDefault(); e.stopImmediatePropagation(); take(`Mouse${e.button}`); };
    const t = setTimeout(() => { addEventListener('keydown', kd, true); addEventListener('mousedown', md, true); }, 60);
    return () => { clearTimeout(t); removeEventListener('keydown', kd, true); removeEventListener('mousedown', md, true); };
  }, [cap, c]);
  const card = (c.gfx as typeof c.gfx & GfxExtra).card;
  const quality = (q: Quality) => { c.quality = q; c.gfx.setQuality(q); void import('../../Game').then((m) => m.saveQuality(q)); c.audio.sfx('ui_confirm'); re(); };
  const vol = (k: 'master' | 'music' | 'sfx' | 'voice', label: string, hint: string, test: string) => (
    <Row key={k} label={label} hint={hint}><Slider label={label} v={c.audio.getVolume(k) ?? 1} on={(v) => { c.audio.setVolume(k, v); re(); if (test) c.audio.sfx(test); else if (k === 'voice') c.audio.voice('Rickley', 'Well now.'); }} /></Row>
  );
  return (
    <Screen c={c} menu="settings" title="Settings">
      <div className="sett">
        <nav className="snav" data-subtabs>{TABS.map(([t, l, i]) => <button key={t} aria-selected={t === tab} data-autofocus={t === tab || undefined} onClick={() => { setTab(t); c.audio.sfx('ui_tab'); }}><Icon n={i} />{l}</button>)}</nav>
        <div className="sbody pn scroll">
          {tab === 'video' && <>
            <Row label="Graphics quality" hint="Takes effect now. Some things finish changing on the next load."><Seg<Quality> v={c.quality} on={quality} opts={[['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']]} /></Row>
            <Row label="Graphics card" hint={weakCard(card) ? WEAK_HINT : 'The one this window is using.'}><span className={weakCard(card) ? 'warn' : undefined}>{card || 'Unknown'}</span></Row>
            <Row label="Field of view" hint="Wider sees more."><Slider label="Field of view" v={settings.fov} min={52} max={82} step={2} fmt={(v) => `${v}°`} on={set('fov')} /></Row>
            <Row label="Interface size"><Slider label="Interface size" v={settings.uiScale} min={0.75} max={1.35} on={set('uiScale')} /></Row>
            <Row label="Minimap"><Toggle label="Minimap" v={settings.minimap} on={set('minimap')} /></Row>
            <Row label="Enemy health bars" hint="Bosses always show theirs."><Toggle label="Enemy health bars" v={settings.nameplates} on={set('nameplates')} /></Row>
            <Row label="Frame counter" hint="F3 does this too."><Toggle label="Frame counter" v={settings.fps} on={set('fps')} /></Row>
          </>}
          {tab === 'sound' && <>{vol('master', 'Master volume', '', 'ui_tick')}{vol('music', 'Music', '', '')}{vol('sfx', 'Effects', 'Fights, footsteps, weather.', 'hit_metal')}{vol('voice', 'Voices', 'The mumbling.', '')}</>}
          {tab === 'controls' && <>
            <Row label="Look sensitivity"><Slider label="Look sensitivity" v={settings.sensitivity} min={0.2} max={3} step={0.1} fmt={(v) => v.toFixed(1)} on={set('sensitivity')} /></Row>
            <Row label="Invert up and down"><Toggle label="Invert" v={settings.invertY} on={set('invertY')} /></Row>
            <Row label="Touch controls" hint="Auto shows them on phones and tablets."><Seg<UiSettings['touch']> v={settings.touch} on={set('touch')} opts={[['auto', 'Auto'], ['on', 'On'], ['off', 'Off']]} /></Row>
            <div className="binds">{BINDS.map(([g, l]) => <section key={g}><h4>{g}</h4>{l.map(([a, t]) => <button key={a} className={cx('bind', cap === a && 'cap')} onClick={() => setCap(a)}><span>{t}</span><span>{cap === a ? <em>Press a key…</em> : c.input.keys[a].length ? c.input.keys[a].map((k) => <kbd key={k}>{keyLabel(k)}</kbd>) : <em>Not set</em>}</span></button>)}</section>)}</div>
            <div className="srow"><div><span>Gamepad: LB plus a face button fires abilities. D-pad is quick item, reload, journal and arsenal.</span></div><button className="btn ghost sm" onClick={() => { c.input.resetKeys(); re(); c.audio.sfx('ui_confirm'); }}>Reset keys</button></div>
          </>}
          {tab === 'access' && <>
            <Row label="Subtitles"><Toggle label="Subtitles" v={settings.subtitles} on={set('subtitles')} /></Row>
            <Row label="Subtitle size"><Slider label="Subtitle size" v={settings.subtitleSize} min={0.8} max={1.8} on={set('subtitleSize')} /></Row>
            <Row label="Jump scares" hint="Path Guppy leaps out, loudly, in Folk Valley."><Toggle label="Jump scares" v={settings.scares} on={set('scares')} /></Row>
            <Row label="Reduced motion" hint="No screen shake, and the menus keep still."><Toggle label="Reduced motion" v={settings.calm} on={set('calm')} /></Row>
            <Row label="Screen shake"><Slider label="Screen shake" v={settings.shake} on={set('shake')} /></Row>
            <Row label="Colour-safe damage" hint="Swaps element colours for a set that stays distinct with colour blindness."><Toggle label="Colour-safe damage" v={settings.colourSafe} on={set('colourSafe')} /></Row>
            <div className="swatches">{Object.entries(settings.colourSafe ? DMG_SAFE : DMG_COLOR).filter(([k]) => k !== 'true').map(([k, v]) => <span key={k} style={{ color: v }}><Icon n={k as IconName} />{k}</span>)}</div>
          </>}
          {tab === 'game' && <>
            <Row label="Save now" hint="It also saves by itself every 20 seconds and whenever you rest."><button className="btn ghost sm" disabled={!c.save.enabled} onClick={() => { c.save.write(); c.ui.toast('Saved', 'Kingger wrote it down twice.', 'check'); c.audio.sfx('ui_confirm'); }}>Save</button></Row>
            <Row label="Move your save" hint="Download it, copy it as a code, or load one from another computer."><button className="btn ghost sm" onClick={() => c.ui.open('saves', { from: 'settings' })}>Save files</button></Row>
            <Row label="Interface defaults" hint="Puts every setting on these pages back, except volume and keys."><button className="btn ghost sm" onClick={() => { for (const k of Object.keys(UI_DEFAULTS) as (keyof UiSettings)[]) setSetting(k, UI_DEFAULTS[k]); c.audio.sfx('ui_confirm'); }}>Restore</button></Row>
            <Row label="Delete save" hint="Everything you own, everyone you've met."><button className="btn red sm" onClick={() => setWipe(true)}>Delete…</button></Row>
          </>}
        </div>
      </div>
      {wipe && <Confirm danger title="Delete the save?" text="This can't be undone. The pigs will not remember you." yes="Delete it" onNo={() => setWipe(false)} onYes={() => { c.save.wipe(); location.assign(location.pathname); }} />}
    </Screen>
  );
}
