import type { Synth } from './synth';

/** Mumbled speech: one vowel per syllable of the real text, so questions rise, shouting shouts and long lines take longer. */
interface V { f: number; /** random pitch spread */ s: number; rate: number; shift: number; w?: OscillatorType; breath?: number; g?: number; drift?: number; bubble?: boolean }
const DEF: V = { f: 165, s: 0.12, rate: 1, shift: 1 };
const WHO: [RegExp, V][] = [
  [/rickley/, { f: 98, s: 0.1, rate: 0.78, shift: 0.88, breath: 0.05, drift: -0.16, g: 1.15 }],
  [/kingger/, { f: 172, s: 0.1, rate: 1.28, shift: 1.06 }],
  [/kenji/, { f: 290, s: 0.2, rate: 1.05, shift: 1.28 }],
  [/kebab.?king|allen|hwang/, { f: 196, s: 0.26, rate: 1.05, shift: 1.2, w: 'square', g: 0.8, drift: 0.06 }],
  [/earwhen/, { f: 72, s: 0.1, rate: 0.72, shift: 0.74, breath: 0.07, g: 1.3 }],
  [/charig/, { f: 142, s: 0.16, rate: 1.2, shift: 0.98, drift: 0.05 }],
  [/^kian/, { f: 118, s: 0.07, rate: 1, shift: 0.99, breath: 0.07 }], [/quincy/, { f: 104, s: 0.05, rate: 0.9, shift: 0.96, breath: 0.08 }], [/theodore/, { f: 190, s: 0.03, rate: 0.82, shift: 1.16, breath: 0.1 }],
  [/kioff/, { f: 126, s: 0.06, rate: 0.95, shift: 1.02, breath: 0.09 }],
  [/guppy/, { f: 240, s: 0.34, rate: 1.1, shift: 1.12, bubble: true, g: 0.9 }],
  [/trout/, { f: 128, s: 0.16, rate: 0.85, shift: 0.92, bubble: true }],
  [/witch|chicken/, { f: 330, s: 0.4, rate: 1.25, shift: 1.35, w: 'square', g: 0.7 }],
  [/herb|hog|eric|farsight|marin|emulsified/, { f: 86, s: 0.2, rate: 0.8, shift: 0.82, breath: 0.12 }],
  [/shawarma/, { f: 205, s: 0.16, rate: 1.1, shift: 1.14 }], [/ganoush/, { f: 90, s: 0.16, rate: 0.82, shift: 0.86 }], [/falafel|phil/, { f: 150, s: 0.2, rate: 1.22, shift: 1 }], [/tzatziki/, { f: 228, s: 0.14, rate: 0.98, shift: 1.2, breath: 0.06 }],
  [/mayor/, { f: 118, s: 0.22, rate: 0.9, shift: 0.94 }], [/granny|smith/, { f: 232, s: 0.24, rate: 0.84, shift: 1.16, breath: 0.1 }], [/pete|cider/, { f: 104, s: 0.2, rate: 0.86, shift: 0.9, breath: 0.08 }],
  [/guard|captain|archer/, { f: 110, s: 0.07, rate: 1.08, shift: 0.92 }], [/villagerf|kebabf|woman/, { f: 215, s: 0.15, rate: 1.05, shift: 1.16 }],
];
const VOW: Record<string, readonly [number, number, number]> = { a: [760, 1250, 2550], e: [510, 1850, 2500], i: [310, 2250, 3000], o: [480, 860, 2450], u: [340, 900, 2300], y: [330, 2050, 2800] };
export const voiceOf = (who: string): V => WHO.find((w) => w[0].test(who.toLowerCase()))?.[1] ?? { ...DEF, f: 120 + ((who.length * 37) % 110) };

/** Schedules one line; returns its length in seconds. */
export function speak(s: Synth, who: string, text: string): number {
  const v = voiceOf(who);
  const clean = text.replace(/\*[^*]*\*/g, ' ').toLowerCase();
  const loud = (text.match(/[A-Z]{3,}|!/g)?.length ?? 0) > 0;
  const ask = text.trim().endsWith('?');
  const syl = [...clean.matchAll(/([^aeiouy\s.,!?…;:—-]*)([aeiouy]+)|([.,!?…;:—])/g)];
  const n = syl.filter((x) => x[2]).length;
  let t = 0, k = 0;
  const cap = 6.5;
  for (const m of syl) {
    if (m[3]) { t += m[3] === ',' ? 0.09 : 0.16; continue; }
    if (t > cap) break;
    const p = k++ / Math.max(1, n - 1);
    const d = (0.098 + Math.random() * 0.035) / v.rate;
    let f = v.f * (1 + (Math.random() - 0.5) * 2 * v.s) * (1 + (v.drift ?? -0.05) * p) * (loud ? 1.14 : 1);
    if (ask && p > 0.72) f *= 1 + (p - 0.72) * 0.9;
    const c = VOW[m[2][0]] ?? VOW.a;
    s.vowel({ t, f, f2: f * (ask && p > 0.85 ? 1.15 : 0.94), d, v: c, g: 0.42 * (v.g ?? 1) * (loud ? 1.2 : 1), w: v.w, breath: v.breath, shift: v.shift });
    if (/[stkpfchx]/.test(m[1])) s.noise({ t: Math.max(0, t - 0.012), d: 0.022, f: /[sfcx]/.test(m[1]) ? 5200 : 2300, q: 1, g: 0.07 });
    if (v.bubble && Math.random() < 0.5) s.tone({ t: t + d * 0.3, f: 300 + Math.random() * 300, f2: 800 + Math.random() * 500, d: 0.05, g: 0.1 });
    t += d * 1.05;
    if (/\s/.test(clean[(m.index ?? 0) + m[0].length] ?? '')) t += 0.018 / v.rate;
  }
  return t;
}
