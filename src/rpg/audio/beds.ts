import type { Synth } from './synth';

/** Generative music for places without a recorded track: a step sequencer per mood, written a little ahead of the clock. */
export type BedId = 'kebab' | 'backrooms' | 'arcade' | 'gened' | 'lake' | 'puyallup' | 'boss';
interface Bed { /** seconds per step */ step: number; len: number; play(s: Synth, i: number, bar: number, st: State): void }
interface State { mel: number[]; alt: number[]; seed: number }
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** Random walk over scale degrees; null-ish rests are -99. */
function walk(n: number, lo: number, hi: number, rest: number, start: number): number[] {
  let x = start;
  return Array.from({ length: n }, (_, i) => {
    if (i % 4 && Math.random() < rest) return -99;
    x += pick([-2, -1, -1, 0, 1, 1, 2]);
    if (x > hi) x = hi - 1;
    if (x < lo) x = lo + 1;
    return x;
  });
}
const deg = (scale: number[], root: number, d: number) => root + scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);

const HIJAZ = [0, 1, 4, 5, 7, 8, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], INSEN = [0, 1, 5, 7, 10];
const doum = (s: Synth, g: number, t = 0) => s.thump({ t, f: 135, f2: 62, d: 0.26, g: g * 0.9, click: 0.15 });
const tek = (s: Synth, g: number, t = 0) => { s.noise({ t, d: 0.045, f: 3000, q: 1.8, g: g * 0.5 }); s.tone({ t, f: 620, d: 0.05, g: g * 0.2, w: 'triangle' }); };
const hat = (s: Synth, g: number, d = 0.03, t = 0) => s.noise({ t, d, f: 8200, q: 0.8, g: g * 0.3, type: 'highpass' });

export const BEDS: Record<BedId, Bed> = {
  kebab: {
    step: 60 / 104 / 4, len: 16,
    play(s, i, bar, st) {
      if (i === 0 && bar % 8 === 0) { st.mel = walk(16, -1, 8, 0.35, 3); st.alt = walk(16, 1, 10, 0.3, 6); }
      // maqsum: D T . T D . T .  in eighths, ghost notes between
      if (bar >= 2 || st.seed > 0.5) { if (i === 0 || i === 8) doum(s, 0.55); if (i === 2 || i === 6 || i === 12) tek(s, 0.55); if (i % 2 && Math.random() < 0.3) tek(s, 0.16); if (i % 4 === 2) s.noise({ d: 0.05, f: 6500, q: 1, g: 0.05 }); }
      if (i === 0) { s.tone({ f: hz(38), d: 2.1, g: 0.14, w: 'sawtooth', lp: 260, a: 0.2 }); s.tone({ f: hz(45), d: 2.1, g: 0.08, w: 'triangle', a: 0.2 }); }
      const phrase = bar % 4 === 2 ? st.alt : st.mel;
      const d = bar % 8 < 6 ? phrase[i] : bar % 2 ? phrase[i] : -99;
      if (d > -50) { const f = hz(deg(HIJAZ, 50, d)); s.pluck({ f, d: 0.55, g: 0.26, bright: 7, det: 0.004 }); if (i % 4 === 0 && Math.random() < 0.35) s.pluck({ t: 0.07, f: hz(deg(HIJAZ, 50, d + 1)), d: 0.2, g: 0.13, bright: 6 }); }
      if (bar % 16 >= 8 && i % 8 === 0 && st.alt[i] > -50) s.tone({ f: hz(deg(HIJAZ, 62, st.alt[i])), d: 0.9, h: 0.15, a: 0.07, g: 0.07, w: 'square', lp: 1700, vib: 0.008, vibHz: 5.5 });
    },
  },
  arcade: {
    step: 60 / 146 / 4, len: 16,
    play(s, i, bar, st) {
      const ch = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]][bar % 4];
      if (i === 0 && bar % 8 === 0) st.mel = walk(32, 2, 11, 0.45, 5);
      s.tone({ f: hz(ch[i % 3] + 12 * (1 + (Math.floor(i / 3) % 2))), d: 0.07, g: 0.05, w: 'square', lp: 5200 });
      if (i % 4 === 0 || i % 8 === 6) s.tone({ f: hz(ch[0] - 24 + (i === 12 ? 12 : 0)), d: 0.13, g: 0.24, w: 'triangle' });
      if (i % 8 === 0) s.thump({ f: 160, f2: 50, d: 0.1, g: 0.35 });
      if (i % 8 === 4) s.noise({ d: 0.09, f: 2200, q: 0.6, g: 0.2 });
      if (i % 2 === 0) hat(s, 0.22, 0.02);
      const d = st.mel[(bar % 2) * 16 + i];
      if (bar % 8 > 1 && d > -50) s.tone({ f: hz(deg([0, 3, 5, 7, 10], 69, d - 3)), d: 0.12, g: 0.075, w: 'square', lp: 4200, vib: 0.006, vibHz: 7 });
    },
  },
  gened: {
    step: 60 / 76 / 4, len: 16,
    play(s, i, bar, st) {
      const ch = [[50, 57, 60, 64, 65], [55, 59, 62, 65, 69], [48, 55, 59, 62, 64], [57, 60, 64, 67, 71]][bar % 4];
      if (i === 0 && bar % 8 === 0) st.mel = walk(16, 0, 9, 0.62, 4);
      if (i === 0 || (i === 10 && bar % 2)) ch.slice(1).forEach((m, k) => { s.tone({ t: k * 0.012, f: hz(m), d: 1.9, g: 0.075, a: 0.012, vib: 0.003, vibHz: 4 }); s.tone({ t: k * 0.012, f: hz(m + 24), d: 0.35, g: 0.016 }); });
      if (i === 0 || i === 7 || i === 10) s.thump({ f: 105, f2: 46, d: 0.17, g: 0.42, click: 0.08 });
      if (i === 4 || i === 12) { s.noise({ d: 0.13, f: 1500, q: 0.6, g: 0.19, c: 'pink' }); s.noise({ d: 0.05, f: 3000, q: 0.8, g: 0.07 }); }
      if (i % 2 === 0) hat(s, i % 4 ? 0.14 : 0.08, 0.03, i % 4 ? 0.02 : 0);
      if (i === 0 || i === 6) s.tone({ f: hz(ch[0] - 12), d: 0.5, g: 0.2, lp: 500, w: 'triangle' });
      if (st.mel[i] > -50 && bar % 8 > 1) s.tone({ t: 0.015, f: hz(deg([0, 2, 4, 7, 9], 72, st.mel[i] - 2)), d: 0.5, g: 0.05, a: 0.01 });
      if (Math.random() < 0.3) s.noise({ d: 0.006, f: 4200, q: 2, g: 0.04 });
    },
  },
  lake: {
    step: 60 / 58 / 4, len: 16,
    play(s, i, bar, st) {
      if (i === 0 && bar % 6 === 0) { st.mel = walk(16, -1, 8, 0.6, 3); st.alt = walk(4, 2, 7, 0.1, 5); }
      if (st.mel[i] > -50) { const f = hz(deg(INSEN, 57, st.mel[i])); s.pluck({ f, d: 1.5, g: 0.2, bright: 9, det: 0.0015 }); if (Math.random() < 0.12) for (let k = 1; k < 4; k++) s.pluck({ t: k * 0.09, f, d: 0.5, g: 0.12 / k, bright: 6 }); }
      if (i % 8 === 0 && bar % 3 === 1) { const f = hz(deg(INSEN, 69, st.alt[(i / 8 + bar) % 4])); s.tone({ f: f * 0.985, f2: f, d: 1.5, h: 0.5, a: 0.25, g: 0.085, vib: 0.008, vibHz: 4.6 }); s.noise({ d: 1.4, h: 0.3, a: 0.2, f: f * 2, q: 4, g: 0.03 }); }
      if (i === 0) { s.tone({ f: hz(45), d: 3.6, g: 0.075, a: 0.8 }); s.tone({ f: hz(52), d: 3.4, g: 0.045, a: 0.9 }); }
      if (i === 12 && bar % 4 === 3) { s.noise({ d: 0.05, f: 900, q: 6, g: 0.3 }); s.tone({ f: 480, d: 0.07, g: 0.12, w: 'triangle' }); }
    },
  },
  puyallup: {
    step: 60 / 126 / 2, len: 6,
    play(s, i, bar, st) {
      const ch = [[45, 57, 60, 64], [45, 57, 60, 64], [50, 57, 62, 65], [52, 56, 59, 64], [45, 57, 60, 64], [53, 57, 60, 65], [52, 56, 62, 64], [45, 57, 60, 64]][bar % 8];
      if (i === 0 && bar % 16 === 0) { st.mel = walk(24, 1, 9, 0.35, 5); st.alt = walk(24, 3, 11, 0.3, 7); }
      if (i === 0) s.pluck({ f: hz(ch[0] - (bar % 2 ? 5 : 0)), d: 0.7, g: 0.34, bright: 3 });
      if (i === 2 || i === 4) for (const m of ch.slice(1)) for (const k of [0.997, 1.004]) s.tone({ f: hz(m) * k, d: 0.1, h: 0.06, a: 0.02, g: 0.035, w: 'sawtooth', lp: 1500 });
      const m = (bar % 16 < 8 ? st.mel : st.alt)[(bar % 4) * 6 + i];
      if (m > -50 && bar % 16 > 1) { const f = hz(deg(MINOR, 69, m - 2) + (ch[1] === 56 && deg(MINOR, 69, m - 2) % 12 === 7 ? 1 : 0)); if (bar % 32 < 16) { s.pluck({ f, d: 0.3, g: 0.17, bright: 10, det: 0.006 }); if (i % 2 === 0 && Math.random() < 0.4) s.pluck({ t: 0.12, f: hz(76), d: 0.2, g: 0.08, bright: 10 }); } else for (const k of [0.996, 1.005]) s.tone({ f: f * k, d: 0.2, h: 0.1, a: 0.03, g: 0.045, w: 'sawtooth', lp: 2000, vib: 0.005, vibHz: 6 }); }
      if (bar % 8 === 7 && i === 4) s.thump({ f: 90, f2: 50, d: 0.3, g: 0.3, click: 0.05 });
    },
  },
  backrooms: {
    step: 0.5, len: 16,
    play(s, i, bar) {
      if (i % 8 === 0) { const f = pick([49, 51.9, 46.2, 55]); s.tone({ f, d: 3.4, h: 1.2, a: 1.6, g: 0.2, w: 'sawtooth', lp: 170, vib: 0.01, vibHz: 0.3 }); s.tone({ f: f * 1.496, d: 3, h: 1, a: 1.9, g: 0.075, w: 'triangle', vib: 0.015, vibHz: 0.23 }); }
      if (Math.random() < 0.035) s.metal({ f: r2(160, 420), d: 3, g: 0.07, bright: 0.2 });
      if (Math.random() < 0.03) { const f = r2(900, 1500); s.tone({ f, f2: f * 0.94, d: 2.4, a: 0.8, g: 0.02, vib: 0.01 }); }
      if (bar % 4 === 3 && i === 9) s.noise({ d: 2.4, a: 1.6, f: 320, f2: 180, q: 2, g: 0.16, c: 'brown' });
    },
  },
  /** Laid under the fight track: no tune of its own, so it can't clash. */
  boss: {
    step: 60 / 140 / 2, len: 16,
    play(s, i, bar) {
      if (i === 0 || i === 3 || i === 6 || (i === 11 && bar % 2)) s.thump({ f: 82, f2: 34, d: 0.5, g: 0.62, click: 0.12 });
      if (bar % 4 === 3 && i > 9) s.thump({ f: 120 + i * 4, f2: 60, d: 0.16, g: 0.2 + (i - 9) * 0.06, click: 0.2 });
      if (i === 0 && bar % 4 === 0) { s.metal({ f: 210, d: 2.6, g: 0.18, bright: 0.9, n: 8 }); s.noise({ d: 1.8, f: 6000, f2: 2500, q: 0.5, g: 0.09 }); }
      if (i === 8 && bar % 4 === 3) s.noise({ a: 1.5, d: 0.12, f: 700, f2: 5200, q: 0.9, g: 0.16 });
    },
  },
};
const r2 = (a: number, b: number) => a + Math.random() * (b - a);

export class BedPlayer {
  private next = 0;
  private i = 0;
  private bar = 0;
  private st: State = { mel: Array(32).fill(-99), alt: Array(32).fill(-99), seed: Math.random() };
  readonly gain: GainNode;
  level = 0;
  constructor(private s: Synth, private ac: AudioContext, private bed: Bed, to: AudioNode) {
    this.gain = ac.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(to);
  }
  /** Keep ~0.35 s written ahead. */
  run() {
    const now = this.ac.currentTime;
    if (this.next < now - 0.2) this.next = now + 0.05;
    while (this.next < now + 0.35) {
      const s = this.s;
      s.out = this.gain; s.t0 = this.next; s.p = 1;
      this.bed.play(s, this.i, this.bar, this.st);
      this.next += this.bed.step;
      if (++this.i >= this.bed.len) { this.i = 0; this.bar++; }
    }
  }
}
