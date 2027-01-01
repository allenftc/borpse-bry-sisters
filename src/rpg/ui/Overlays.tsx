import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Action } from '../core/input';
import type { Ctx } from '../core/types';
import { Brand, Glyph, Icon } from './icons';
import { dialogueHook } from './nav';
import { coarse, settings } from './settings';
import { portraitOf, speakerColor } from './speakers';
import { useUi, type Banner, type Tip } from './store';
import { uix } from './ui';
import { cx, usePoll } from './util';

/** A tutorial may name actions ("dodge") or literal keys ("Hold RMB"). */
export function KeyCaps({ c, keys }: { c: Ctx; keys: string[] }) {
  useUi((s) => s.device);
  return <>{keys.map((k) => <kbd key={k}>{k in c.input.keys ? c.input.label(k as Action) : k}</kbd>)}</>;
}

export function Toasts() {
  const list = useUi((s) => s.toasts);
  return (
    <div className="toasts" role="status">
      {list.map((t) => (
        <div key={t.id} className={cx('toast', t.rarity && `r-${t.rarity}`)}>
          <span className="i">{t.icon ? <Glyph i={t.icon} /> : <Icon n="star" />}</span>
          <div><h5>{t.title}</h5>{t.sub && <p>{t.sub}</p>}</div>
          {t.n > 1 && <span className="n">×{t.n}</span>}
        </div>
      ))}
    </div>
  );
}

export function BannerView() {
  const b = useUi((s) => s.banner);
  const [gone, setGone] = useState<Banner | null>(null);
  const prev = useRef<Banner | null>(null);
  useEffect(() => {
    if (!b && prev.current) {
      setGone(prev.current);
      const t = setTimeout(() => setGone(null), 480);
      prev.current = b;
      return () => clearTimeout(t);
    }
    prev.current = b;
  }, [b]);
  const v = b ?? gone;
  if (!v) return null;
  return (
    <div key={v.id} className={cx('banner', v.style, !b && 'bye')} role="status">
      {v.style === 'quest' && <span className="plate-i"><Icon n="quest" /></span>}
      {v.style === 'danger' && <span className="plate-i" style={{ color: '#ff8b6b' }}><Icon n="skull" /></span>}
      <h2>{v.title}</h2>
      <div className="rule" />
      {v.sub && <p>{v.sub}</p>}
    </div>
  );
}

export function Subtitles() {
  const s = useUi((x) => x.sub);
  if (!s || !settings.subtitles) return null;
  return <div key={s.id} className="subs" style={{ fontSize: `${1.1 * settings.subtitleSize}rem`, '--sc': lighten(speakerColor(s.who)) } as React.CSSProperties}>{s.who && <b>{s.who}</b>}{s.text}</div>;
}
/** Name colours are tuned for white-on-colour plates; on dark they need lifting. */
const lighten = (hex: string) => `color-mix(in oklab, ${hex} 45%, #ffe9c4)`;

export function TipCard({ c, tip, still }: { c: Ctx; tip: Tip; still?: boolean }) {
  usePoll(() => portraitOf(c, 'Kingger', 'kingger').length, 800);
  const img = portraitOf(c, 'Kingger', 'kingger');
  return (
    <div key={tip.n} className="tip" role="status" onClick={() => uix.hideTip()}>
      <div className="hd">
        <div className="pt" style={img ? { backgroundImage: `url(${img})` } : undefined}>{!img && <Icon n="craft" />}</div>
        <div><h4>{tip.title}</h4><div className="by">a note from Kingger</div></div>
      </div>
      <p className="tx">{tip.text}</p>
      {!!tip.keys?.length && <div className="ks"><KeyCaps c={c} keys={tip.keys} /></div>}
      <div className="ft">{coarse() ? 'Tap to put it away' : <><kbd>H</kbd> put it away. It stays in the Handbook.</>}</div>
      {!still && <div className="life" style={{ animationDuration: `${tip.seconds}s` }} />}
    </div>
  );
}

const CPS = 48;
/** Talk box: typed out at reading speed; confirm finishes the line, then moves on. */
export function Dialogue({ c }: { c: Ctx }) {
  const d = useUi((s) => s.dlg);
  useUi((s) => s.device);
  const line = d?.lines[d.idx];
  const text = line?.text ?? '';
  const [n, setN] = useState(0);
  const full = n >= text.length;
  const root = useRef<HTMLDivElement>(null);
  const key = d ? `${d.id}:${d.idx}` : '';
  useLayoutEffect(() => { setN(0); }, [key]);
  useEffect(() => {
    if (full) return;
    const t0 = performance.now();
    const t = setInterval(() => setN(Math.min(text.length, Math.floor(((performance.now() - t0) / 1000) * CPS))), 33);
    return () => clearInterval(t);
  }, [key, full, text.length]);
  const choices = full ? line?.choices : undefined;
  useEffect(() => {
    if (choices?.length) root.current?.querySelector<HTMLElement>('[data-choice="0"]')?.focus({ focusVisible: c.input.device === 'gamepad' } as FocusOptions);
  }, [key, choices, c]);
  useEffect(() => {
    dialogueHook.confirm = () => {
      if (!full) { setN(1e9); return; }
      if (choices?.length) {
        const el = document.activeElement as HTMLElement | null;
        const i = el?.dataset.choice;
        uix.advance(i !== undefined ? Number(i) : 0);
        c.audio.sfx('ui_click');
      } else { c.audio.sfx('ui_next'); uix.advance(); }
    };
    return () => { dialogueHook.confirm = null; };
  });
  if (!d || !line) return null;
  const img = portraitOf(c, line.who, line.char);
  const col = { '--sc': speakerColor(line.who) } as React.CSSProperties;
  return (
    <div className="dlg" data-menu-root ref={root} onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) { if (!full || !choices?.length) dialogueHook.confirm?.(); } }}>
      <div className={cx('box', !!choices?.length && 'has')} style={col}>
        <div className={cx('pt', !full && 'talk')}><div key={line.who} className="im" style={img ? { backgroundImage: `url(${img})` } : undefined}>{!img && <Icon n="snout" />}</div></div>
        <div className="say">
          <p className="tx" aria-live="polite">{text.slice(0, n)}<i aria-hidden="true">{text.slice(n)}</i></p>
          {full && !choices?.length && <div className="next">{coarse() ? 'Tap' : <kbd>{c.input.label(c.input.device === 'gamepad' ? 'jump' : 'interact')}</kbd>}{d.idx + 1 < d.lines.length ? 'next' : 'done'}</div>}
        </div>
        <div className="who">{line.who}</div>
        {!!choices?.length && (
          <div className="ch">
            {choices.map((x, i) => (
              <button key={i} data-choice={i} style={{ animationDelay: `${i * 0.05}s` }} onMouseEnter={(e) => e.currentTarget.focus()} onClick={() => { c.audio.sfx('ui_click'); uix.advance(i); }}>
                <kbd>{i + 1}</kbd>{x.tag && <span className="tag">{x.tag.replace(/^\[|\]$/g, '')}</span>}<span>{x.text}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const TIPS = [
  'The Borpse Bry Sisters are three people: Kenji, Kingger and Rickley. Anyone else claiming to be a sister is selling something.',
  'Allen B. Hwang has never once finished a meal feeling full. Everybody is very sorry about it, from a distance.',
  'The Kebab King is definitely not Allen in a cape. It would be rude to bring it up.',
  'Rickley has squinted since 1987. Nobody knows at what.',
  'Kingger says dodging at the last moment raises your survival odds by 34%. Kingger says most things are 34%.',
  'Kitchen bots are built to cook. They hate shock, and they really hate rust.',
  'Path Guppy owns exactly one path. You will know when you are on it.',
  'Charig is fine. The eyes are a phone thing.',
  'Kioff opened a door to the Backrooms by accident, during a presentation about doors.',
  'If you hear whipped cream at four hundred PSI, it is already too late to run in a straight line.',
  'Trout is a real trout. He is also a fourth-degree black belt. Both of these are true at the same time.',
  'Puyallup is pronounced the way a local says it while shaking their head at you.',
  'Mods with matching polarity cost half the capacity. Kingger drew a diagram. It is mostly pigs.',
  'You can ring the dinner bell whenever you like. Something will come to dinner.',
  'The tofu is silken, sacred and, according to Allen, “not a real food”.',
  'Truffles are money here. Please stop eating your money.',
];
export function Loading({ f, label }: { f: number; label: string }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * TIPS.length));
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % TIPS.length), 6500); return () => clearInterval(t); }, []);
  const stars = useMemo(() => Array.from({ length: 40 }, (_, k) => ({ x: (k * 137.5) % 100, y: (k * 61.8) % 46, s: 0.5 + ((k * 7) % 10) / 10 })), []);
  return (
    <div className="loading" style={{ '--f': f } as React.CSSProperties}>
      <svg className="sky" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="ls" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a1723" /><stop offset=".45" stopColor="#4a2f33" /><stop offset=".68" stopColor="#b8603a" /><stop offset=".82" stopColor="#f0b257" /></linearGradient>
          <radialGradient id="lg"><stop offset="0" stopColor="#ffe9b0" /><stop offset=".28" stopColor="#ffcf7acc" /><stop offset="1" stopColor="#f0954500" /></radialGradient>
          <linearGradient id="lf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a4b2e" /><stop offset="1" stopColor="#2a1810" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#ls)" />
        <g className="stars">{stars.map((s, k) => <circle key={k} cx={s.x * 16} cy={s.y * 9} r={s.s} fill="#fff2d6" opacity={0.5} />)}</g>
        <g className="sun"><circle cx="1090" cy="640" r="330" fill="url(#lg)" /><circle cx="1090" cy="640" r="58" fill="#fff0c4" /></g>
        <path d="M0 640C160 590 300 612 470 634S800 570 980 606s380-36 620 6v290H0Z" fill="#6b3f2f" opacity=".75" />
        <path d="M0 690c210-44 420-16 640-10s520-46 960-6v230H0Z" fill="#4a2a1d" />
        {/* barn, silo, windmill, fence */}
        <g fill="#1f120c">
          <path d="M1180 700V592l34-36 62-26 62 26 34 36v108Z" /><path d="M1390 700V560c0-30 50-30 50 0v140Z" />
          <path d="M925 700l20-170h12l20 170h-8l-6-50h-24l-6 50Z" />
          <g className="mill"><path d="M951 532l-7-72h14ZM951 532l59-42 7 12ZM951 532l66 30-7 12ZM951 532l7 72h-14ZM951 532l-59 42-7-12ZM951 532l-66-30 7-12Z" /></g>
          <path d="M0 700h1600v10H0ZM0 722h1600v6H0Z" opacity=".8" />{Array.from({ length: 41 }, (_, k) => <rect key={k} x={k * 40 - 3} y="690" width="7" height="48" />)}
        </g>
        <path d="M1240 700v-58h72v58Z" fill="#f0b257" opacity=".5" />
        <path d="M0 735h1600v165H0Z" fill="url(#lf)" />
        {Array.from({ length: 15 }, (_, k) => <path key={k} d={`M${800 + (k - 7) * 22} 738L${800 + (k - 7) * 260} 900h46L${806 + (k - 7) * 22} 738Z`} fill="#1a0f09" opacity=".4" />)}
      </svg>
      <div className="lbody">
        <Logo />
        <div className="ltip"><span className="eyebrow">Overheard on the farm</span><p key={i}>{TIPS[i]}</p></div>
        <div className="lbar"><div className="prog"><i style={{ transform: `scaleX(${f})` }} /></div><div className="lrow"><span>{label}</span><span className="num">{Math.round(f * 100)}%</span></div></div>
      </div>
    </div>
  );
}
export function Logo({ small }: { small?: boolean }) {
  return (
    <div className={cx('logo', small && 'small')}>
      <Brand className="lbrand" />
      <h1><span className="a">The</span><span className="b">Borpse Bry</span><span className="c">Sisters</span></h1>
    </div>
  );
}
