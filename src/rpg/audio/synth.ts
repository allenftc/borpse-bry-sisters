/** Small synthesis toolkit: everything you hear that isn't a music file is built from these. */
export interface NoiseOpts { t?: number; d: number; f: number; f2?: number; q?: number; g?: number; a?: number; type?: BiquadFilterType; c?: 'white' | 'pink' | 'brown'; /** hold before the decay starts */ h?: number }
export interface ToneOpts { t?: number; d: number; f: number; f2?: number; g?: number; a?: number; w?: OscillatorType; h?: number; vib?: number; vibHz?: number; lp?: number; lp2?: number }

export class Synth {
  readonly buf: Record<'white' | 'pink' | 'brown', AudioBuffer>;
  /** Where the current sound goes, when it starts, and how late its last piece ends. */
  out!: AudioNode;
  t0 = 0;
  end = 0;
  /** Pitch multiplier for the current sound. */
  p = 1;
  constructor(readonly ac: BaseAudioContext) {
    const n = ac.sampleRate * 2;
    const mk = () => ac.createBuffer(1, n, ac.sampleRate);
    this.buf = { white: mk(), pink: mk(), brown: mk() };
    const w = this.buf.white.getChannelData(0), p = this.buf.pink.getChannelData(0), b = this.buf.brown.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1;
      w[i] = x;
      b0 = 0.99765 * b0 + x * 0.099; b1 = 0.963 * b1 + x * 0.2965; b2 = 0.57 * b2 + x * 1.0527;
      p[i] = (b0 + b1 + b2 + x * 0.1848) * 0.22;
      br = (br + 0.02 * x) / 1.02;
      b[i] = br * 3.4;
    }
  }
  private env(g: GainNode, t: number, a: number, h: number, d: number, peak: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    if (h) g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + d);
    this.end = Math.max(this.end, t + a + h + d + 0.02);
  }
  noise(o: NoiseOpts) {
    const ac = this.ac, t = this.t0 + (o.t ?? 0), a = o.a ?? 0.002, h = o.h ?? 0;
    const s = ac.createBufferSource();
    s.buffer = this.buf[o.c ?? 'white'];
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 1;
    const hi = ac.sampleRate * 0.45;
    f.frequency.setValueAtTime(Math.min(hi, o.f * this.p), t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.min(hi, Math.max(20, o.f2 * this.p)), t + a + h + o.d);
    const g = ac.createGain();
    this.env(g, t, a, h, o.d, o.g ?? 0.5);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 1.5);
    s.stop(t + a + h + o.d + 0.02);
  }
  tone(o: ToneOpts) {
    const ac = this.ac, t = this.t0 + (o.t ?? 0), a = o.a ?? 0.003, h = o.h ?? 0;
    const s = ac.createOscillator();
    s.type = o.w ?? 'sine';
    s.frequency.setValueAtTime(o.f * this.p, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(10, o.f2 * this.p), t + a + h + o.d);
    if (o.vib) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = o.vibHz ?? 6;
      lg.gain.value = o.vib * o.f * this.p;
      l.connect(lg).connect(s.frequency);
      l.start(t); l.stop(t + a + h + o.d + 0.02);
    }
    const g = ac.createGain();
    this.env(g, t, a, h, o.d, o.g ?? 0.4);
    let n: AudioNode = s;
    if (o.lp) {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(o.lp, t);
      if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + a + h + o.d);
      n = s.connect(f);
    }
    n.connect(g).connect(this.out);
    s.start(t);
    s.stop(t + a + h + o.d + 0.02);
  }
  /** Struck metal: inharmonic partials, the high ones dying first. */
  metal(o: { t?: number; f: number; d: number; g?: number; bright?: number; n?: number }) {
    const R = [1, 1.483, 2.091, 2.756, 3.52, 4.41, 5.83, 7.29];
    const n = Math.min(R.length, o.n ?? 6);
    for (let i = 0; i < n; i++) this.tone({ t: o.t, f: o.f * R[i] * (0.99 + Math.random() * 0.02), d: o.d / (1 + i * (0.6 - 0.4 * (o.bright ?? 0.5))), g: ((o.g ?? 0.3) / n) * (1.5 - i / n) * 1.6, w: i % 3 === 2 ? 'triangle' : 'sine', a: 0.001 });
  }
  /** Low body hit: falling sine with a click on the front. */
  thump(o: { t?: number; f?: number; f2?: number; d?: number; g?: number; click?: number }) {
    this.tone({ t: o.t, f: o.f ?? 150, f2: o.f2 ?? 45, d: o.d ?? 0.18, g: o.g ?? 0.8, a: 0.002 });
    if (o.click !== 0) this.noise({ t: o.t, d: 0.02, f: 2400, q: 0.7, g: (o.g ?? 0.8) * (o.click ?? 0.3) });
  }
  /** Plucked string: saw through a closing filter, doubled slightly out of tune. */
  pluck(o: { t?: number; f: number; d?: number; g?: number; bright?: number; det?: number }) {
    const d = o.d ?? 0.5, b = o.bright ?? 6;
    this.tone({ t: o.t, f: o.f, d, g: (o.g ?? 0.3) * 0.7, w: 'sawtooth', lp: o.f * b, lp2: o.f * 1.1, a: 0.002 });
    this.tone({ t: o.t, f: o.f * (1 + (o.det ?? 0.003)), d: d * 0.8, g: (o.g ?? 0.3) * 0.5, w: 'triangle', a: 0.002 });
    this.noise({ t: o.t, d: 0.012, f: o.f * 8, q: 1, g: (o.g ?? 0.3) * 0.5 });
  }
  /** Two notes of speech-ish sound through vowel formants. */
  vowel(o: { t?: number; f: number; f2?: number; d: number; v: readonly [number, number, number]; g?: number; w?: OscillatorType; breath?: number; shift?: number }) {
    const ac = this.ac, t = this.t0 + (o.t ?? 0);
    const s = ac.createOscillator();
    s.type = o.w ?? 'sawtooth';
    s.frequency.setValueAtTime(o.f, t);
    s.frequency.linearRampToValueAtTime(o.f2 ?? o.f, t + o.d);
    const g = ac.createGain();
    this.env(g, t, Math.min(0.018, o.d * 0.2), o.d * 0.45, o.d * 0.45, o.g ?? 0.3);
    for (let i = 0; i < 3; i++) {
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = o.v[i] * (o.shift ?? 1);
      f.Q.value = 5 + i * 3;
      const k = ac.createGain();
      k.gain.value = [1.5, 0.95, 0.4][i];
      s.connect(f).connect(k).connect(g);
    }
    const body = ac.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = o.f * 2.2;
    const bg = ac.createGain();
    bg.gain.value = 0.22;
    s.connect(body).connect(bg).connect(g);
    if (o.breath) this.noise({ t: o.t, d: o.d * 0.6, f: o.v[1], q: 2, g: o.breath });
    g.connect(this.out);
    s.start(t);
    s.stop(t + o.d + 0.03);
  }
}
/** Room impulse: exponentially fading noise, darker towards the end. */
export function impulse(ac: BaseAudioContext, seconds: number, dark: number): AudioBuffer {
  const n = Math.floor(ac.sampleRate * seconds);
  const b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const a = 1 - Math.min(0.97, dark * k);
      lp += (Math.random() * 2 - 1 - lp) * a;
      d[i] = lp * Math.pow(1 - k, 2.6) * (i < 200 ? i / 200 : 1);
    }
  }
  return b;
}
