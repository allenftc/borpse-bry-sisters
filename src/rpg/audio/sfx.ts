import type { Synth } from './synth';

/**
 * Every sound effect, and the forgiving name lookup in front of it. Ask for a sound by roughly what it is:
 *   ui_*          click hover open close back tab tick confirm error page next buy  |  toast, toast_rare, toast_legendary, tutorial
 *   hit_*         flesh metal armor wood produce digital  + _heavy / crit / kill     |  swing_light/heavy, slash, stab, whoosh, throw
 *   footstep_*    grass dirt wood stone sand metal carpet water snow                  |  jump doublejump bulletjump land dodge slide roll glide
 *   parry block shieldbreak reload dry shoot_(corn|sling|bow|zap|cream|apple)          |  explosion fire freeze shock toxin splash cream glitch
 *   oink squeal boss_roar bell horn alarm gate door chest coin pickup levelup quest_start quest_done objective mod_* equip respawn death
 * camelCase and snake_case both work. `resolve` maps anything else to the closest recipe; only a name with no clue in it is dropped.
 */
type R = (s: Synth) => void;
const r = (a: number, b: number) => a + Math.random() * (b - a);
const chord = (s: Synth, n: number[], o: { gap: number; d: number; g: number; w?: OscillatorType; lp?: number }) => n.forEach((f, i) => s.tone({ t: i * o.gap, f, d: o.d, g: o.g, w: o.w ?? 'triangle', lp: o.lp, a: 0.006 }));
const bellish = (s: Synth, f: number, d: number, g: number, t = 0) => { [1, 2, 2.4, 3.01, 4.2, 5.4].forEach((k, i) => s.tone({ t, f: f * k * r(0.998, 1.002), d: d / (1 + i * 0.5), g: (g * [1, 0.6, 0.4, 0.3, 0.18, 0.1][i]) / 1.6, a: 0.002 })); };
const meat = (s: Synth, k: number) => { s.thump({ f: 170 * k, f2: 55, d: 0.13, g: 0.75 }); s.noise({ d: 0.09, f: 900, f2: 260, q: 0.9, g: 0.75, c: 'pink' }); s.noise({ t: 0.004, d: 0.035, f: 2600, q: 0.8, g: 0.3 }); };
const pig = (s: Synth, t: number, f: number, d: number, g: number) => { s.tone({ t, f, f2: f * 0.72, d, w: 'sawtooth', g: g * 0.5, lp: 1500, lp2: 500, vib: 0.16, vibHz: 32 }); s.noise({ t, d: d * 0.9, f: 620, f2: 380, q: 3.5, g: g * 0.9, c: 'pink' }); };

export const SFX: Record<string, R> = {
  lock: (s) => { s.tone({ f: 880, d: 0.04, g: 0.16, w: 'square', lp: 2600 }); s.tone({ t: 0.06, f: 1320, d: 0.05, g: 0.16, w: 'square', lp: 2800 }); },
  stun: (s) => { for (let i = 0; i < 3; i++) s.tone({ t: i * 0.09, f: 1500 - i * 220, f2: 900 - i * 120, d: 0.08, g: 0.14, vib: 0.08, vibHz: 24 }); },
  suspicious: (s) => { s.tone({ f: 330, f2: 392, d: 0.16, g: 0.2, w: 'triangle' }); s.tone({ t: 0.18, f: 466, f2: 587, d: 0.22, g: 0.2, w: 'triangle' }); },
  mantle: (s) => { s.noise({ d: 0.16, f: 900, f2: 1800, q: 0.9, g: 0.3, c: 'pink', a: 0.04 }); s.thump({ t: 0.14, f: 120, f2: 70, d: 0.08, g: 0.35, click: 0.3 }); },
  wave: (s) => { s.thump({ f: 95, f2: 40, d: 0.35, g: 0.7, click: 0.3 }); s.noise({ d: 0.35, f: 300, f2: 1400, q: 0.7, g: 0.4, c: 'pink', a: 0.02 }); },
  finisher: (s) => { s.noise({ d: 0.18, f: 600, f2: 3000, q: 1.2, g: 0.4, c: 'pink', a: 0.05 }); s.thump({ t: 0.16, f: 190, f2: 45, d: 0.2, g: 0.85 }); s.metal({ t: 0.17, f: 520, d: 0.5, g: 0.2, bright: 0.7 }); },
  /* ── interface: wood, paper, enamel ── */
  ui_hover: (s) => s.noise({ d: 0.018, f: 3200, q: 2, g: 0.09 }),
  ui_tick: (s) => { s.noise({ d: 0.016, f: 2400, q: 3, g: 0.3 }); s.tone({ f: 1250, d: 0.02, g: 0.1 }); },
  ui_click: (s) => { s.noise({ d: 0.02, f: 1900, q: 2.2, g: 0.45 }); s.tone({ f: 430, f2: 300, d: 0.045, g: 0.28, w: 'triangle' }); },
  ui_next: (s) => { s.noise({ d: 0.02, f: 1500, q: 2, g: 0.28 }); s.tone({ f: 520, f2: 610, d: 0.04, g: 0.12, w: 'triangle' }); },
  ui_tab: (s) => { s.noise({ d: 0.07, f: 1400, f2: 3600, q: 1, g: 0.2, c: 'pink' }); s.noise({ t: 0.05, d: 0.014, f: 2200, q: 3, g: 0.3 }); },
  ui_open: (s) => { s.noise({ d: 0.13, f: 500, f2: 2200, q: 0.8, g: 0.26, c: 'pink', a: 0.02 }); s.thump({ t: 0.06, f: 160, f2: 90, d: 0.08, g: 0.32, click: 0.5 }); },
  ui_open_arsenal: (s) => { s.noise({ d: 0.16, f: 700, f2: 3000, q: 0.8, g: 0.25, c: 'pink', a: 0.03 }); s.metal({ t: 0.09, f: 620, d: 0.5, g: 0.28, bright: 0.8 }); s.metal({ t: 0.16, f: 930, d: 0.35, g: 0.16, bright: 0.9 }); },
  ui_close: (s) => { s.noise({ d: 0.1, f: 2000, f2: 500, q: 0.8, g: 0.22, c: 'pink', a: 0.01 }); s.thump({ t: 0.05, f: 130, f2: 80, d: 0.07, g: 0.28, click: 0.4 }); },
  ui_back: (s) => { s.tone({ f: 420, f2: 260, d: 0.07, g: 0.22, w: 'triangle' }); s.noise({ d: 0.02, f: 1400, q: 2, g: 0.28 }); },
  ui_confirm: (s) => { s.noise({ d: 0.02, f: 2000, q: 2, g: 0.35 }); chord(s, [392, 587], { gap: 0.06, d: 0.18, g: 0.2 }); },
  ui_error: (s) => { s.tone({ f: 165, d: 0.11, g: 0.3, w: 'square', lp: 700 }); s.tone({ t: 0.11, f: 139, d: 0.16, g: 0.3, w: 'square', lp: 600 }); },
  ui_page: (s) => { s.noise({ d: 0.2, f: 1800, f2: 5200, q: 0.6, g: 0.28, a: 0.03 }); s.noise({ t: 0.14, d: 0.08, f: 3800, f2: 1500, q: 0.8, g: 0.24 }); },
  buy: (s) => { SFX.coin(s); s.metal({ t: 0.1, f: 1900, d: 0.5, g: 0.22, bright: 1 }); s.noise({ t: 0.02, d: 0.05, f: 900, q: 1, g: 0.3 }); },
  toast: (s) => chord(s, [523, 784], { gap: 0.05, d: 0.22, g: 0.13 }),
  toast_rare: (s) => { chord(s, [523, 659, 988], { gap: 0.06, d: 0.4, g: 0.15 }); s.metal({ t: 0.12, f: 2400, d: 0.6, g: 0.1, bright: 1 }); },
  toast_legendary: (s) => { chord(s, [392, 523, 659, 784, 1047], { gap: 0.07, d: 0.7, g: 0.17 }); s.noise({ t: 0.1, d: 0.9, f: 6000, f2: 9000, q: 1, g: 0.06, a: 0.2 }); bellish(s, 1047, 1.2, 0.16, 0.34); },
  tutorial: (s) => { s.noise({ d: 0.12, f: 2200, f2: 4800, q: 0.7, g: 0.22, a: 0.02 }); chord(s, [659, 880], { gap: 0.09, d: 0.25, g: 0.13 }); },
  /** Path Guppy, at full volume, in your ear: a clashing, warbling cluster over a sub hit. */
  rewind: (s) => { for (let i = 0; i < 14; i++) s.noise({ d: 0.12, f: 400 + i * 260, f2: 900 + i * 300, q: 3, g: 0.22, c: 'pink', h: i * 0.11 }); s.thump({ f: 40, f2: 180, d: 1.6, g: 0.5, click: 0 }); },
  camera: (s) => { s.noise({ d: 0.05, f: 3800, q: 1.2, g: 0.5, c: 'white' }); s.noise({ d: 0.07, f: 2400, q: 1.4, g: 0.4, c: 'white', h: 0.09 }); },
  place: (s) => { s.thump({ f: 190, f2: 120, d: 0.09, g: 0.4, click: 0.5 }); },
  truck_hum: (s) => { s.noise({ d: 1.3, f: 190, q: 0.5, g: 0.5, c: 'pink', a: 0.35 }); s.noise({ d: 1.3, f: 900, q: 0.4, g: 0.1, c: 'pink', a: 0.35 }); s.thump({ f: 58, f2: 54, d: 1.1, g: 0.35, click: 0 }); },
  car_horn: (s) => { chord(s, [349, 440], { gap: 0, d: 0.5, g: 0.3 }); },
  guppy_scream: (s) => {
    for (const [f, w] of [[620, 'sawtooth'], [655, 'sawtooth'], [930, 'square'], [1390, 'sawtooth'], [1467, 'sawtooth']] as [number, OscillatorType][]) { s.tone({ f: f * 0.7, f2: f * 1.35, d: 0.2, g: 0.34, w, a: 0.008, h: 0.1, vib: 0.07, vibHz: 23 }); s.tone({ t: 0.17, f: f * 1.35, f2: f * 0.8, d: 0.95, g: 0.34, w, a: 0.02, h: 0.4, vib: 0.08, vibHz: 23 }); }
    s.noise({ d: 0.9, f: 2600, q: 0.8, g: 0.6, a: 0.005 }); s.noise({ d: 0.3, f: 180, q: 0.7, g: 0.9, c: 'brown' }); s.tone({ f: 70, f2: 30, d: 0.8, g: 1, a: 0.004 });
  },
  /* ── swings ── */
  swing_light: (s) => s.noise({ d: 0.13, f: 700, f2: 2300, q: 1.4, g: 0.42, c: 'pink', a: 0.03 }),
  swing_heavy: (s) => { s.noise({ d: 0.26, f: 280, f2: 1300, q: 1.1, g: 0.75, c: 'pink', a: 0.08 }); s.tone({ f: 90, f2: 60, d: 0.2, g: 0.18, a: 0.07 }); },
  slash: (s) => { s.noise({ d: 0.12, f: 2200, f2: 5200, q: 1.5, g: 0.34, a: 0.02 }); s.metal({ t: 0.03, f: 2600, d: 0.14, g: 0.07, bright: 1 }); },
  stab: (s) => s.noise({ d: 0.09, f: 1300, f2: 4200, q: 1.8, g: 0.42, a: 0.012 }),
  throw: (s) => s.noise({ d: 0.2, f: 500, f2: 1600, q: 1.5, g: 0.4, c: 'pink', a: 0.05 }),
  /* ── impacts ── */
  hit_flesh: (s) => meat(s, r(0.9, 1.1)),
  hit_heavy: (s) => { meat(s, 0.8); s.thump({ f: 110, f2: 32, d: 0.32, g: 0.9 }); s.noise({ d: 0.16, f: 400, f2: 130, q: 0.7, g: 0.6, c: 'brown' }); },
  hit_metal: (s) => { s.thump({ f: 190, f2: 80, d: 0.09, g: 0.5 }); s.metal({ f: r(480, 660), d: 0.36, g: 0.5, bright: 0.7, n: 8 }); s.noise({ d: 0.03, f: 4200, q: 0.8, g: 0.45 }); },
  hit_armor: (s) => { s.thump({ f: 220, f2: 90, d: 0.08, g: 0.45 }); s.metal({ f: r(900, 1150), d: 0.2, g: 0.36, bright: 0.5 }); s.noise({ d: 0.05, f: 1700, q: 0.9, g: 0.5 }); },
  hit_wood: (s) => { s.thump({ f: 260, f2: 140, d: 0.07, g: 0.6 }); s.noise({ d: 0.05, f: 950, q: 3, g: 0.9 }); s.tone({ f: 410, d: 0.06, g: 0.2, w: 'triangle' }); },
  hit_produce: (s) => { s.thump({ f: 210, f2: 70, d: 0.1, g: 0.6 }); s.noise({ d: 0.13, f: 1500, f2: 420, q: 1.2, g: 0.7, c: 'pink' }); s.noise({ t: 0.03, d: 0.16, f: 3000, f2: 900, q: 2.2, g: 0.22 }); },
  hit_digital: (s) => { for (let i = 0; i < 4; i++) s.tone({ t: i * 0.018, f: r(200, 2400), d: 0.03, g: 0.24, w: 'square', lp: 5000 }); s.noise({ d: 0.05, f: 5000, q: 0.7, g: 0.3 }); },
  crit: (s) => { s.metal({ f: 1500, d: 0.3, g: 0.4, bright: 1 }); s.noise({ d: 0.07, f: 3600, f2: 1200, q: 0.8, g: 0.6 }); s.thump({ f: 200, f2: 50, d: 0.18, g: 0.7 }); },
  kill: (s) => { s.thump({ f: 130, f2: 34, d: 0.3, g: 0.85 }); s.noise({ d: 0.2, f: 700, f2: 180, q: 0.7, g: 0.5, c: 'pink' }); chord(s, [330, 494], { gap: 0.05, d: 0.16, g: 0.12 }); },
  scrap_break: (s) => { for (let i = 0; i < 6; i++) s.metal({ t: i * 0.045 + r(0, 0.03), f: r(320, 1500), d: r(0.15, 0.5), g: 0.28, bright: 0.7, n: 5 }); s.noise({ d: 0.3, f: 1800, f2: 400, q: 0.5, g: 0.5 }); s.thump({ f: 120, f2: 36, d: 0.3, g: 0.7 }); },
  splat: (s) => { s.thump({ f: 180, f2: 60, d: 0.12, g: 0.6 }); for (let i = 0; i < 4; i++) s.noise({ t: i * 0.03, d: r(0.05, 0.14), f: r(500, 1900), f2: 300, q: 2.4, g: 0.45, c: 'pink' }); },
  /* ── defence ── */
  parry: (s) => { s.metal({ f: 1320, d: 0.9, g: 0.62, bright: 1, n: 8 }); s.metal({ f: 1978, d: 0.7, g: 0.3, bright: 1 }); s.noise({ d: 0.04, f: 5200, q: 0.7, g: 0.6 }); s.thump({ f: 260, f2: 70, d: 0.2, g: 0.6 }); },
  perfect_dodge: (s) => { s.noise({ d: 0.35, f: 400, f2: 4200, q: 1.3, g: 0.4, a: 0.05 }); s.tone({ f: 880, f2: 1760, d: 0.35, g: 0.12 }); s.tone({ f: 110, f2: 55, d: 0.5, g: 0.4 }); },
  block: (s) => { s.thump({ f: 170, f2: 80, d: 0.1, g: 0.6 }); s.metal({ f: 540, d: 0.2, g: 0.35, bright: 0.3 }); s.noise({ d: 0.04, f: 1500, q: 1, g: 0.5 }); },
  shieldbreak: (s) => { for (let i = 0; i < 9; i++) s.tone({ t: i * 0.02 + r(0, 0.03), f: r(1700, 5200), d: r(0.08, 0.35), g: 0.11, w: 'triangle' }); s.noise({ d: 0.25, f: 5200, f2: 1500, q: 0.6, g: 0.5 }); s.thump({ f: 200, f2: 50, d: 0.2, g: 0.5 }); },
  hurt: (s) => { meat(s, 0.85); pig(s, 0.02, 330, 0.16, 0.5); },
  death: (s) => { s.tone({ f: 420, f2: 70, d: 1.1, g: 0.35, w: 'sawtooth', lp: 1200, lp2: 200, vib: 0.05 }); pig(s, 0, 520, 0.5, 0.55); s.thump({ t: 0.85, f: 110, f2: 30, d: 0.5, g: 0.9 }); },
  respawn: (s) => { chord(s, [262, 330, 392, 523], { gap: 0.1, d: 0.7, g: 0.16 }); s.noise({ d: 0.9, f: 600, f2: 4200, q: 1, g: 0.1, a: 0.4 }); },
  /* ── movement ── */
  jump: (s) => { s.noise({ d: 0.1, f: 500, f2: 1300, q: 1, g: 0.28, c: 'pink', a: 0.015 }); s.thump({ f: 120, f2: 70, d: 0.06, g: 0.3, click: 0.2 }); },
  doublejump: (s) => { s.noise({ d: 0.18, f: 700, f2: 2600, q: 1.3, g: 0.38, c: 'pink', a: 0.02 }); s.tone({ f: 330, f2: 620, d: 0.12, g: 0.1, w: 'triangle' }); },
  bulletjump: (s) => { s.noise({ d: 0.42, f: 300, f2: 3200, q: 1, g: 0.65, c: 'pink', a: 0.03 }); s.thump({ f: 140, f2: 40, d: 0.25, g: 0.7 }); s.tone({ f: 180, f2: 520, d: 0.28, g: 0.14, w: 'sawtooth', lp: 1400 }); },
  land: (s) => { s.thump({ f: 110, f2: 45, d: 0.12, g: 0.6, click: 0.15 }); s.noise({ d: 0.12, f: 700, f2: 250, q: 0.7, g: 0.35, c: 'pink' }); },
  dodge: (s) => { s.noise({ d: 0.22, f: 400, f2: 1700, q: 1.1, g: 0.5, c: 'pink', a: 0.04 }); s.thump({ t: 0.14, f: 100, f2: 55, d: 0.08, g: 0.3, click: 0.1 }); },
  slide: (s) => { s.noise({ d: 0.5, f: 900, f2: 420, q: 0.7, g: 0.36, c: 'pink', a: 0.05, h: 0.1 }); s.noise({ d: 0.4, f: 3200, f2: 1700, q: 0.8, g: 0.09, a: 0.05 }); },
  glide: (s) => s.noise({ d: 0.7, f: 420, f2: 800, q: 1.2, g: 0.3, c: 'pink', a: 0.2 }),
  footstep_grass: (s) => { s.noise({ d: 0.085, f: r(2100, 3100), f2: 1400, q: 0.7, g: 0.2, a: 0.012 }); s.thump({ f: 95, f2: 55, d: 0.05, g: 0.2, click: 0 }); },
  footstep_dirt: (s) => { s.noise({ d: 0.07, f: r(700, 1100), f2: 420, q: 0.8, g: 0.34, c: 'pink' }); s.thump({ f: 100, f2: 55, d: 0.06, g: 0.3, click: 0.05 }); },
  footstep_sand: (s) => s.noise({ d: 0.12, f: r(1300, 1900), f2: 800, q: 0.6, g: 0.24, a: 0.025 }),
  footstep_stone: (s) => { s.noise({ d: 0.03, f: r(1700, 2400), q: 1.3, g: 0.34 }); s.thump({ f: 150, f2: 90, d: 0.04, g: 0.3, click: 0.1 }); },
  footstep_wood: (s) => { s.thump({ f: r(170, 215), f2: 110, d: 0.07, g: 0.45, click: 0.1 }); s.noise({ d: 0.04, f: 800, q: 2.4, g: 0.35 }); },
  footstep_metal: (s) => { s.metal({ f: r(300, 400), d: 0.14, g: 0.2, bright: 0.3 }); s.thump({ f: 150, f2: 90, d: 0.05, g: 0.25 }); },
  footstep_carpet: (s) => { s.noise({ d: 0.07, f: 480, f2: 260, q: 0.7, g: 0.34, c: 'pink', a: 0.01 }); s.noise({ t: 0.01, d: 0.09, f: 1800, q: 1, g: 0.05 }); },
  footstep_water: (s) => { s.noise({ d: 0.16, f: r(900, 1400), f2: 500, q: 1.1, g: 0.4, c: 'pink', a: 0.02 }); for (let i = 0; i < 2; i++) s.tone({ t: 0.05 + i * 0.05, f: r(500, 900), f2: r(900, 1500), d: 0.05, g: 0.07 }); },
  footstep_snow: (s) => s.noise({ d: 0.13, f: r(2600, 3400), q: 0.8, g: 0.17, a: 0.035 }),
  /* ── guns, kitchen grade ── */
  shoot: (s) => { s.noise({ d: 0.08, f: 1500, f2: 420, q: 0.7, g: 0.75 }); s.thump({ f: 200, f2: 60, d: 0.1, g: 0.65 }); },
  shoot_corn: (s) => { s.thump({ f: 310, f2: 120, d: 0.06, g: 0.6 }); s.noise({ d: 0.05, f: 1900, f2: 700, q: 0.9, g: 0.6 }); s.tone({ f: 760, f2: 420, d: 0.03, g: 0.18, w: 'square', lp: 2600 }); },
  shoot_sling: (s) => { s.tone({ f: 190, f2: 90, d: 0.16, g: 0.3, w: 'sawtooth', lp: 1300, vib: 0.08, vibHz: 38 }); s.noise({ d: 0.1, f: 900, f2: 2400, q: 1.5, g: 0.35, a: 0.01 }); },
  shoot_bow: (s) => { s.tone({ f: 130, f2: 105, d: 0.28, g: 0.28, w: 'triangle', vib: 0.04, vibHz: 24 }); s.noise({ d: 0.16, f: 1500, f2: 4200, q: 1.5, g: 0.34, a: 0.01 }); s.noise({ d: 0.02, f: 2600, q: 1, g: 0.4 }); },
  shoot_zap: (s) => { for (let i = 0; i < 5; i++) s.tone({ t: i * 0.012, f: r(900, 3200), f2: r(120, 500), d: 0.06, g: 0.2, w: 'sawtooth', lp: 6000 }); s.noise({ d: 0.1, f: 4200, q: 0.7, g: 0.36 }); },
  shoot_cream: (s) => { s.noise({ d: 0.26, f: 2600, f2: 900, q: 0.8, g: 0.5, a: 0.015 }); s.noise({ t: 0.05, d: 0.18, f: 700, f2: 350, q: 3, g: 0.45, c: 'pink' }); s.thump({ f: 140, f2: 60, d: 0.14, g: 0.4 }); },
  shoot_apple: (s) => { s.thump({ f: 190, f2: 50, d: 0.2, g: 0.85 }); s.noise({ d: 0.15, f: 600, f2: 200, q: 0.8, g: 0.6, c: 'pink' }); s.tone({ f: 260, f2: 540, d: 0.09, g: 0.16 }); },
  reload: (s) => { s.noise({ d: 0.03, f: 1900, q: 2, g: 0.5 }); s.metal({ f: 780, d: 0.07, g: 0.2, bright: 0.4 }); s.noise({ t: 0.22, d: 0.09, f: 900, f2: 1700, q: 1.3, g: 0.3 }); s.noise({ t: 0.42, d: 0.03, f: 2300, q: 2, g: 0.55 }); s.thump({ t: 0.42, f: 220, f2: 120, d: 0.05, g: 0.4 }); },
  dry: (s) => { s.noise({ d: 0.02, f: 2600, q: 3, g: 0.4 }); s.tone({ f: 900, d: 0.02, g: 0.1, w: 'square', lp: 2400 }); },
  swap: (s) => { s.noise({ d: 0.09, f: 1100, f2: 2400, q: 1, g: 0.25, c: 'pink', a: 0.02 }); s.metal({ t: 0.07, f: 900, d: 0.12, g: 0.18 }); },
  equip: (s) => { s.noise({ d: 0.12, f: 900, f2: 2200, q: 0.9, g: 0.3, c: 'pink', a: 0.02 }); s.metal({ t: 0.08, f: 700, d: 0.3, g: 0.28 }); s.thump({ t: 0.08, f: 170, f2: 80, d: 0.09, g: 0.4 }); },
  /* ── elements ── */
  explosion: (s) => { s.thump({ f: 120, f2: 22, d: 0.95, g: 1 }); s.noise({ d: 0.9, f: 1400, f2: 70, q: 0.5, g: 0.95, c: 'brown', type: 'lowpass' }); s.noise({ d: 0.12, f: 2600, q: 0.5, g: 0.7 }); for (let i = 0; i < 5; i++) s.noise({ t: r(0.15, 0.75), d: 0.04, f: r(700, 2600), q: 2, g: 0.14 }); },
  fire: (s) => { s.noise({ d: 0.65, f: 420, f2: 900, q: 0.7, g: 0.6, c: 'brown', a: 0.07, h: 0.1 }); for (let i = 0; i < 9; i++) s.noise({ t: r(0, 0.7), d: 0.014, f: r(1700, 4800), q: 2.5, g: 0.28 }); },
  freeze: (s) => { s.noise({ d: 0.35, f: 3200, f2: 7200, q: 1, g: 0.3, a: 0.03 }); for (let i = 0; i < 7; i++) s.tone({ t: i * 0.035, f: r(2100, 5200), d: 0.16, g: 0.07 }); s.noise({ t: 0.06, d: 0.04, f: 1500, q: 2, g: 0.4 }); },
  shock: (s) => { for (let i = 0; i < 9; i++) s.noise({ t: i * 0.026 + r(0, 0.018), d: r(0.01, 0.045), f: r(1400, 6000), q: 0.8, g: 0.55 }); s.tone({ f: 118, d: 0.28, g: 0.26, w: 'sawtooth', lp: 2200 }); },
  thunder: (s) => { s.noise({ d: 0.07, f: 3600, q: 0.5, g: 0.9 }); s.noise({ t: 0.03, d: 2.4, f: 420, f2: 60, q: 0.5, g: 1, c: 'brown', type: 'lowpass', h: 0.2 }); s.thump({ t: 0.03, f: 90, f2: 24, d: 1.2, g: 0.7 }); },
  toxin: (s) => { s.noise({ d: 0.5, f: 2600, f2: 1100, q: 1.1, g: 0.26, a: 0.05 }); for (let i = 0; i < 6; i++) s.tone({ t: r(0, 0.45), f: r(160, 420), f2: r(480, 900), d: 0.07, g: 0.15 }); },
  splash: (s) => { s.noise({ d: 0.6, f: 1700, f2: 500, q: 0.7, g: 0.75, c: 'pink', a: 0.02 }); s.thump({ f: 150, f2: 50, d: 0.15, g: 0.5, click: 0 }); for (let i = 0; i < 7; i++) s.tone({ t: r(0.08, 0.55), f: r(500, 1300), f2: r(1100, 2400), d: 0.05, g: 0.08 }); },
  cream: (s) => { s.noise({ d: 0.22, f: 800, f2: 260, q: 2.2, g: 0.75, c: 'pink' }); s.thump({ f: 150, f2: 55, d: 0.14, g: 0.5, click: 0 }); s.noise({ t: 0.05, d: 0.3, f: 2000, f2: 700, q: 3, g: 0.18, a: 0.04 }); },
  spray: (s) => s.noise({ d: 0.7, f: 3400, f2: 2200, q: 0.7, g: 0.4, a: 0.05, h: 0.3 }),
  glitch: (s) => { for (let i = 0; i < 12; i++) { const t = i * 0.028; if (Math.random() < 0.65) s.tone({ t, f: r(60, 3400), d: 0.022, g: 0.22, w: 'square', lp: 7000 }); else s.noise({ t, d: 0.02, f: r(900, 7000), q: 4, g: 0.45 }); } },
  magic: (s) => { s.noise({ d: 0.5, f: 700, f2: 3600, q: 1.5, g: 0.28, a: 0.12 }); chord(s, [392, 587, 880], { gap: 0.045, d: 0.45, g: 0.12 }); },
  heal: (s) => { chord(s, [523, 659, 784, 1047], { gap: 0.055, d: 0.4, g: 0.12 }); s.tone({ f: 262, f2: 392, d: 0.5, g: 0.13, a: 0.05 }); },
  eat: (s) => { for (let i = 0; i < 3; i++) { s.noise({ t: i * 0.13, d: 0.06, f: r(700, 1500), q: 1.5, g: 0.55, c: 'pink' }); s.thump({ t: i * 0.13, f: 190, f2: 100, d: 0.04, g: 0.2, click: 0.2 }); } },
  drink: (s) => { for (let i = 0; i < 3; i++) s.tone({ t: i * 0.14, f: 210, f2: 430, d: 0.09, g: 0.26 }); },
  /* ── creatures ── */
  oink: (s) => { pig(s, 0, r(190, 240), 0.13, 0.75); pig(s, 0.16, r(170, 220), 0.17, 0.65); },
  squeal: (s) => { s.tone({ f: 620, f2: 1250, d: 0.26, w: 'sawtooth', g: 0.3, lp: 4200, vib: 0.07, vibHz: 24 }); s.tone({ t: 0.26, f: 1250, f2: 560, d: 0.36, w: 'sawtooth', g: 0.28, lp: 3800, vib: 0.09, vibHz: 28 }); s.noise({ d: 0.55, f: 2300, q: 2, g: 0.28, a: 0.03 }); },
  boss_roar: (s) => { s.tone({ f: 92, f2: 48, d: 1.5, w: 'sawtooth', g: 0.6, lp: 900, lp2: 220, a: 0.1, vib: 0.1, vibHz: 19 }); s.tone({ f: 138, f2: 66, d: 1.3, w: 'square', g: 0.24, lp: 700, a: 0.12, vib: 0.12, vibHz: 27 }); s.noise({ d: 1.4, f: 720, f2: 240, q: 0.9, g: 0.85, c: 'pink', a: 0.12 }); s.thump({ f: 70, f2: 25, d: 0.9, g: 0.6 }); },
  laugh: (s) => { for (let i = 0; i < 5; i++) s.vowel({ t: i * 0.16, f: 190 - i * 9, f2: 150 - i * 8, d: 0.12, v: [760, 1250, 2600], g: 0.5, breath: 0.08 }); },
  burp: (s) => { s.tone({ f: 105, f2: 62, d: 0.75, w: 'sawtooth', g: 0.5, lp: 650, lp2: 300, vib: 0.3, vibHz: 27, a: 0.03 }); s.noise({ d: 0.7, f: 340, q: 2, g: 0.35, c: 'pink', a: 0.03 }); },
  bark: (s) => { for (let i = 0; i < 2; i++) { s.tone({ t: i * 0.19, f: 300, f2: 160, d: 0.1, w: 'sawtooth', g: 0.4, lp: 1700 }); s.noise({ t: i * 0.19, d: 0.09, f: 900, q: 1.3, g: 0.5, c: 'pink' }); } },
  chicken: (s) => { for (let i = 0; i < 3; i++) s.tone({ t: i * 0.13, f: 560, f2: i === 2 ? 1050 : 430, d: i === 2 ? 0.24 : 0.07, w: 'sawtooth', g: 0.24, lp: 3000 }); },
  crow: (s) => { for (let i = 0; i < 2; i++) { s.tone({ t: i * 0.3, f: 560, f2: 430, d: 0.2, w: 'sawtooth', g: 0.2, lp: 2500, vib: 0.14, vibHz: 41 }); s.noise({ t: i * 0.3, d: 0.19, f: 1700, q: 1.8, g: 0.34, c: 'pink' }); } },
  buzz: (s) => { s.tone({ f: 210, f2: 240, d: 0.5, w: 'sawtooth', g: 0.2, lp: 2200, vib: 0.06, vibHz: 13, a: 0.06 }); s.tone({ f: 317, d: 0.45, w: 'square', g: 0.07, lp: 2600, a: 0.06 }); },
  servo: (s) => { s.tone({ f: 190, f2: 420, d: 0.18, w: 'sawtooth', g: 0.15, lp: 1900 }); s.tone({ t: 0.19, f: 420, f2: 300, d: 0.1, w: 'sawtooth', g: 0.12, lp: 1700 }); s.noise({ t: 0.28, d: 0.03, f: 1500, q: 2, g: 0.3 }); },
  /* ── world ── */
  bell: (s) => bellish(s, 440, 2.6, 0.75),
  bell_big: (s) => { bellish(s, 196, 4.2, 0.95); s.thump({ f: 160, f2: 90, d: 0.08, g: 0.3 }); },
  shrine: (s) => { bellish(s, 523, 2.6, 0.42); bellish(s, 784, 2.2, 0.28, 0.22); s.noise({ d: 1.4, f: 900, f2: 3600, q: 1.1, g: 0.1, a: 0.6 }); },
  horn: (s) => { for (const [f, g] of [[147, 0.34], [220, 0.22], [293, 0.1]]) { s.tone({ f: f * 0.96, f2: f, d: 0.9, h: 0.5, a: 0.09, w: 'sawtooth', g, lp: 900, lp2: 1300, vib: 0.006, vibHz: 5 }); } },
  alarm: (s) => { for (let i = 0; i < 4; i++) s.tone({ t: i * 0.2, f: i % 2 ? 620 : 830, d: 0.15, h: 0.03, w: 'square', g: 0.24, lp: 2600 }); },
  alert: (s) => { s.tone({ f: 740, d: 0.09, w: 'square', g: 0.22, lp: 2800 }); s.tone({ t: 0.1, f: 1110, d: 0.2, w: 'square', g: 0.24, lp: 3000 }); },
  telegraph: (s) => { s.tone({ f: 340, f2: 690, d: 0.28, w: 'triangle', g: 0.24, a: 0.05 }); s.noise({ d: 0.26, f: 900, f2: 2600, q: 2, g: 0.16, a: 0.08 }); },
  gate: (s) => { s.noise({ d: 1.1, f: 260, f2: 170, q: 1.1, g: 0.85, c: 'brown', a: 0.1, h: 0.2 }); for (let i = 0; i < 5; i++) s.metal({ t: 0.08 + i * 0.2, f: r(210, 330), d: 0.18, g: 0.2, bright: 0.2 }); s.thump({ t: 1.25, f: 95, f2: 34, d: 0.45, g: 1 }); },
  door: (s) => { s.tone({ f: 240, f2: 330, d: 0.3, w: 'sawtooth', g: 0.07, lp: 1300, vib: 0.12, vibHz: 17, a: 0.05 }); s.thump({ t: 0.32, f: 130, f2: 62, d: 0.13, g: 0.65 }); s.noise({ t: 0.32, d: 0.05, f: 900, q: 1.3, g: 0.4 }); },
  chest: (s) => { s.noise({ d: 0.05, f: 1300, q: 1.8, g: 0.5 }); s.tone({ t: 0.06, f: 190, f2: 290, d: 0.26, w: 'sawtooth', g: 0.06, lp: 1200, vib: 0.14, vibHz: 15 }); chord({ ...s, tone: (o: Parameters<Synth['tone']>[0]) => s.tone({ ...o, t: (o.t ?? 0) + 0.26 }) } as Synth, [523, 659, 784, 1175], { gap: 0.06, d: 0.42, g: 0.14 }); },
  lever: (s) => { s.thump({ f: 200, f2: 100, d: 0.06, g: 0.5 }); s.metal({ t: 0.03, f: 430, d: 0.16, g: 0.3 }); s.noise({ t: 0.14, d: 0.04, f: 1600, q: 2, g: 0.45 }); },
  dig: (s) => { s.noise({ d: 0.14, f: 900, f2: 380, q: 0.8, g: 0.65, c: 'pink', a: 0.015 }); s.noise({ t: 0.17, d: 0.18, f: 1900, f2: 800, q: 0.7, g: 0.22 }); },
  hammer: (s) => { s.metal({ f: 860, d: 0.45, g: 0.5, bright: 0.8, n: 8 }); s.thump({ f: 190, f2: 90, d: 0.06, g: 0.5 }); },
  craft: (s) => { SFX.hammer(s); s.metal({ t: 0.24, f: 900, d: 0.4, g: 0.4, bright: 0.8 }); s.noise({ t: 0.5, d: 0.5, f: 3400, f2: 1500, q: 0.7, g: 0.3, a: 0.02 }); s.tone({ t: 0.62, f: 523, d: 0.2, g: 0.15, w: 'triangle' }); s.tone({ t: 0.72, f: 784, d: 0.4, g: 0.16, w: 'triangle' }); },
  steam: (s) => s.noise({ d: 0.7, f: 3600, f2: 2000, q: 0.5, g: 0.4, a: 0.04, h: 0.15 }),
  bounce: (s) => { s.tone({ f: 170, f2: 360, d: 0.13, g: 0.4 }); s.thump({ f: 140, f2: 80, d: 0.06, g: 0.35 }); },
  /* ── rewards ── */
  coin: (s) => { s.metal({ f: 2150, d: 0.3, g: 0.22, bright: 1 }); s.metal({ t: 0.06, f: 2870, d: 0.38, g: 0.2, bright: 1 }); },
  pickup: (s) => { s.noise({ d: 0.03, f: 1500, q: 1.5, g: 0.25 }); s.tone({ f: 520, f2: 860, d: 0.09, g: 0.2, w: 'triangle' }); },
  levelup: (s) => { chord(s, [392, 494, 587, 784, 988], { gap: 0.085, d: 0.6, g: 0.2 }); s.tone({ f: 98, d: 1.2, g: 0.3, a: 0.02 }); bellish(s, 784, 1.9, 0.26, 0.43); s.noise({ t: 0.3, d: 1.1, f: 5000, f2: 9000, q: 0.8, g: 0.08, a: 0.25 }); },
  quest_start: (s) => { [196, 294, 392].forEach((f, i) => s.pluck({ t: i * 0.13, f, d: 1, g: 0.4 })); s.pluck({ t: 0.44, f: 494, d: 1.3, g: 0.42 }); },
  quest_done: (s) => { [294, 370, 440, 587].forEach((f, i) => s.pluck({ t: i * 0.11, f, d: 0.9, g: 0.4 })); for (const f of [294, 440, 587, 740]) s.tone({ t: 0.48, f, d: 1.5, g: 0.1, w: 'sawtooth', lp: 1700, a: 0.05 }); bellish(s, 1175, 1.5, 0.14, 0.5); },
  objective: (s) => { s.pluck({ f: 440, d: 0.5, g: 0.28 }); s.pluck({ t: 0.09, f: 659, d: 0.7, g: 0.3 }); },
  fail: (s) => { [330, 311, 294, 220].forEach((f, i) => s.tone({ t: i * 0.19, f, d: i === 3 ? 0.8 : 0.17, h: 0.03, w: 'sawtooth', g: 0.2, lp: 1000, vib: i === 3 ? 0.03 : 0 })); },
  victory: (s) => { [[0, 392], [0.14, 392], [0.28, 392], [0.42, 523], [0.78, 466], [1.02, 523]].forEach(([t, f], i) => { for (const k of [1, 1.26, 1.5]) s.tone({ t, f: f * k, d: i === 5 ? 1.7 : 0.13, h: 0.04, w: 'sawtooth', g: 0.12, lp: 2300, a: 0.015 }); }); bellish(s, 1047, 2.4, 0.22, 1.02); s.thump({ t: 1.02, f: 90, f2: 30, d: 0.8, g: 0.8 }); },
  race_start: (s) => { for (let i = 0; i < 3; i++) s.tone({ t: i * 0.5, f: 440, d: 0.14, h: 0.05, w: 'square', g: 0.2, lp: 2200 }); s.tone({ t: 1.5, f: 880, d: 0.5, h: 0.1, w: 'square', g: 0.24, lp: 3000 }); },
  /* ── bench ── */
  mod_pick: (s) => { s.noise({ d: 0.03, f: 2800, q: 2, g: 0.22 }); s.tone({ f: 700, d: 0.03, g: 0.1 }); },
  mod_install: (s) => { s.noise({ d: 0.04, f: 1900, q: 1.8, g: 0.5 }); s.metal({ f: 720, d: 0.3, g: 0.36, bright: 0.7 }); s.thump({ f: 200, f2: 90, d: 0.08, g: 0.5 }); s.tone({ t: 0.05, f: 587, f2: 880, d: 0.17, g: 0.12, w: 'triangle' }); },
  mod_remove: (s) => { s.metal({ f: 560, d: 0.16, g: 0.24 }); s.tone({ f: 620, f2: 380, d: 0.1, g: 0.14, w: 'triangle' }); },
  mod_rank: (s) => { s.noise({ d: 0.4, f: 500, f2: 4200, q: 1.3, g: 0.3, a: 0.16 }); s.metal({ t: 0.26, f: 1040, d: 0.7, g: 0.4, bright: 1 }); chord(s, [440, 659, 880], { gap: 0.08, d: 0.4, g: 0.12 }); },
  supercharge: (s) => { s.tone({ f: 70, f2: 420, d: 0.75, w: 'sawtooth', g: 0.3, lp: 900, lp2: 4000 }); SFX.shock(s); s.metal({ t: 0.75, f: 880, d: 1, g: 0.5, bright: 1 }); s.thump({ t: 0.75, f: 130, f2: 35, d: 0.5, g: 0.9 }); },
  dissolve: (s) => { s.noise({ d: 0.7, f: 1400, f2: 300, q: 1.2, g: 0.5, c: 'pink' }); for (let i = 0; i < 7; i++) s.tone({ t: r(0.05, 0.6), f: r(130, 300), f2: r(340, 700), d: 0.08, g: 0.2 }); },
};
const key = (n: string) => n.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
/** In order: the first pattern that matches wins, so specific ones come first. */
const ALIAS: [RegExp, string][] = [
  [/^(ui|menu).*(hover|focus)/, 'ui_hover'], [/^(ui|menu).*(open)/, 'ui_open'], [/^(ui|menu).*(close)/, 'ui_close'], [/^(ui|menu).*(back|cancel)/, 'ui_back'], [/^(ui|menu).*(err|deny|fail|no)/, 'ui_error'], [/^(ui|menu).*(buy|sell|purchase)/, 'buy'], [/^(ui|menu).*(ok|yes|accept|confirm)/, 'ui_confirm'], [/^(ui|menu).*(page|paper)/, 'ui_page'], [/^(ui|menu|click|select)/, 'ui_click'],
  [/foot|^step/, 'footstep_'], [/perfect|flurry|slowmo|slow_mo|bullet_time/, 'perfect_dodge'], [/parry|deflect|riposte/, 'parry'], [/shield.*(break|crack|down|pop)|break.*shield|glass|shatter/, 'shieldbreak'], [/block|guard_hit/, 'block'],
  [/bullet_?jump/, 'bulletjump'], [/double_?jump|air_?jump/, 'doublejump'], [/^jump|hop$/, 'jump'], [/slam|ground_?pound|stomp|quake|shockwave/, 'hit_heavy'], [/land(ing)?$/, 'land'], [/dodge|dash|roll(?!ing)/, 'dodge'], [/slide|skid/, 'slide'], [/glide|flap|wing/, 'glide'],
  [/crit/, 'crit'], [/(die|death|ko|kill|destroy|defeat).*(bot|metal|robot|machine)|(bot|robot|machine|scrap).*(die|death|break|destroy)|wreck/, 'scrap_break'], [/splat|squish|juice|pulp/, 'splat'], [/kill|takedown|knockout|^ko/, 'kill'], [/player.*(die|death)|^die|^death|game_?over/, 'death'],
  [/draw|nock|string/, 'shoot_bow'], [/(shoot|fire|shot|gun|launch|cannon).*(corn|kernel)|corn/, 'shoot_corn'], [/sling/, 'shoot_sling'], [/bow|arrow|chopstick/, 'shoot_bow'], [/zap|laser|beam/, 'shoot_zap'], [/(shoot|fire|shot|cannon|launch).*(cream)|cream.*(shoot|cannon|shot)/, 'shoot_cream'], [/(shoot|fire|shot|launch).*(apple|grenade|lob|mortar)|apple.*(shoot|launch)|mortar|launcher/, 'shoot_apple'], [/shoot|gun|shot|^fire_?(ranged|weapon|bullet)/, 'shoot'],
  [/dry|empty|no_?ammo/, 'dry'], [/reload|rack/, 'reload'], [/swap|switch_?weapon|holster|unsheath|sheath/, 'swap'], [/equip|gear/, 'equip'],
  [/hit.*(heavy|big)|heavy.*hit|smash|slammed|impact_heavy/, 'hit_heavy'], [/(hit|impact|clang|clank).*(metal|machine|bot|steel|pan)|metal|clang|clank|clink|machine/, 'hit_metal'], [/armou?r/, 'hit_armor'], [/(hit|impact).*(wood|straw)|wood|crate|barrel|plank/, 'hit_wood'], [/(hit|impact).*(produce|apple|fruit|mush)/, 'hit_produce'], [/(hit|impact).*(digi|glitch|pixel)|digital|pixel/, 'hit_digital'],
  [/swing.*(heavy|big|2h)|heavy/, 'swing_heavy'], [/slash|slice|cut|blade|sword/, 'slash'], [/stab|pierce|thrust|lunge|skewer/, 'stab'], [/throw|toss|lob/, 'throw'], [/swing|swish|whoosh|woosh|swoosh|spin|whip/, 'swing_light'], [/hurt|ouch|pain|damage/, 'hurt'], [/^hit|impact|punch|kick|thud|bonk|headbutt|knock/, 'hit_flesh'],
  [/expl|boom|bomb|blast|detonat/, 'explosion'], [/thunder|lightning/, 'thunder'], [/shock|elec|spark|tesla|bolt/, 'shock'], [/freez|frost|ice|cold|chill/, 'freeze'], [/fire|flame|burn|heat|ignite|torch|sizzle|grill/, 'fire'], [/toxi|poison|acid|corros|gas/, 'toxin'], [/glitch|lag|static|noclip|portal|teleport|warp|corrupt|virus|viral/, 'glitch'],
  [/splash|water|swim|plop|fish/, 'splash'], [/cream|whip|sauce|goo|slime/, 'cream'], [/spray|hose/, 'spray'], [/steam|hiss|vent/, 'steam'],
  [/squeal|scream|shriek/, 'squeal'], [/oink|pig|hog|snort|grunt|boar/, 'oink'], [/roar|growl|rage|bellow/, 'boss_roar'], [/laugh|cackle|taunt/, 'laugh'], [/burp|belch/, 'burp'], [/bark|hound|dog|bite/, 'bark'], [/cluck|chicken|hen/, 'chicken'], [/crow|caw/, 'crow'], [/buzz|drone|fly|bee/, 'buzz'], [/servo|robot|bot|motor|mech/, 'servo'],
  [/phase|enrage/, 'boss_roar'], [/shrine|rest|trough|checkpoint|save/, 'shrine'], [/big_?bell|gong|tower/, 'bell_big'], [/bell|ding|chime/, 'bell'], [/horn|trumpet|raid|war/, 'horn'], [/alarm|siren|wanted/, 'alarm'], [/alert|spotted|notice|aggro/, 'alert'], [/telegraph|charge|windup|wind_up|warn/, 'telegraph'],
  [/gate|portcullis|drawbridge/, 'gate'], [/door|creak/, 'door'], [/chest|loot_?box|crate_open|unlock/, 'chest'], [/lever|button|switch|latch/, 'lever'], [/dig|plant|shovel|harvest/, 'dig'], [/hammer|anvil|forge/, 'hammer'], [/craft|build|assemble/, 'craft'], [/bounce|boing|spring/, 'bounce'],
  [/race|go$|countdown/, 'race_start'], [/level/, 'levelup'], [/quest.*(done|complete|finish|turn)|complete/, 'quest_done'], [/quest|accept/, 'quest_start'], [/objective|progress|step_done|ready/, 'objective'], [/fail|lose|lost/, 'fail'], [/victory|win|fanfare|triumph|conquer/, 'victory'],
  [/coin|truffle|money|cash|buy|sell|shop|purchase/, 'coin'], [/heal|potion|regen/, 'heal'], [/eat|munch|chomp|nibble|chew/, 'eat'], [/drink|gulp/, 'drink'], [/pick|collect|item|loot|gain|grab/, 'pickup'], [/supercharge|power_?up/, 'supercharge'], [/polar/, 'mod_rank'], [/mod/, 'mod_install'], [/cast|magic|spell|ability|buff|aura|summon|charm/, 'magic'], [/respawn|revive|wake/, 'respawn'], [/tick|beep|blip/, 'ui_tick'], [/page|paper|book|note/, 'ui_page'], [/toast|notif/, 'toast'],
  [/noStamina|no_stamina|denied/i, 'ui_error'], [/success/, 'ui_confirm'], [/kingShout|king_shout/i, 'boss_roar'], [/crash/, 'scrap_break'], [/squirt|spit/, 'spray'], [/puff|poof|fizzle/, 'steam'],
  [/rustle/, 'footstep_grass'], [/sacred/, 'shrine'], [/reboot/, 'glitch'], [/blow/, 'steam'], [/valve/, 'lever'], [/^use$/, 'lever'], [/bossDown|boss_down/i, 'victory'],
];
const SURF = ['grass', 'dirt', 'sand', 'stone', 'wood', 'metal', 'carpet', 'water', 'snow'];
const cache = new Map<string, string>();
export function resolve(name: string): string {
  let hit = cache.get(name);
  if (hit !== undefined) return hit;
  const k = key(name);
  const flat = k.replace(/_/g, '');
  hit = SFX[k] ? k : Object.keys(SFX).find((x) => x.replace(/_/g, '') === flat) ?? '';
  if (!hit) for (const [re, to] of ALIAS) if (re.test(k)) { hit = to; break; }
  if (hit === 'footstep_') hit = 'footstep_' + (SURF.find((s) => k.includes(s)) ?? (/gravel|mud|farm/.test(k) ? 'dirt' : /tile|asphalt|concrete|rock|brick|road/.test(k) ? 'stone' : 'grass'));
  cache.set(name, hit);
  return hit;
}
/** Peak level trims, set by measuring every recipe offline (dev/ui-audio.html). */
export const TRIM: Record<string, number> = {};
