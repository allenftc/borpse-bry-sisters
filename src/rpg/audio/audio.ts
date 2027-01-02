import * as THREE from 'three';
import { LAKE, RIVER, ROADS } from '../core/layout';
import type { AudioApi, Ctx, Mood, RegionId } from '../core/types';
import { BedPlayer, BEDS, type BedId } from './beds';
import { resolve, SFX, TRIM } from './sfx';
import { impulse, Synth } from './synth';
import { speak } from './voice';

type Kind = 'master' | 'music' | 'sfx' | 'voice';
const KEY = 'borpse-rpg-volume';
const MOOD_OF: Record<RegionId, Mood> = { farm: 'farm', folkvalley: 'forest', troutlake: 'lake', puyallup: 'puyallup', kebab: 'kebab', arcade: 'arcade', gened: 'gened', backrooms: 'backrooms', i5: 'puyallup', war: 'gened', wilds: 'farm' };
/** What plays for a mood: streamed files (they take turns), a generated bed, or both. */
const PLAN: Record<Mood, { files?: string[]; bed?: BedId; v?: number }> = {
  title: { files: ['ballad'] }, farm: { files: ['island', 'ballad'] }, forest: { files: ['forest'] }, lake: { bed: 'lake' }, puyallup: { bed: 'puyallup' }, kebab: { bed: 'kebab' },
  arcade: { bed: 'arcade' }, gened: { bed: 'gened' }, backrooms: { bed: 'backrooms' }, fight: { files: ['fight'] }, boss: { files: ['fight'], bed: 'boss' }, earwhen: { files: ['earwhen'] }, silence: {},
};
const COMBAT = new Set<Mood>(['fight', 'boss', 'earwhen']);
interface Track { el: HTMLAudioElement; level: number; bad: boolean }

export function createAudio(): AudioApi {
  const vol: Record<Kind, number> = { master: 0.9, music: 0.6, sfx: 0.9, voice: 0.75 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* defaults */ }
  let c: Ctx;
  let ac: AudioContext | null = null;
  let syn: Synth;
  let master: GainNode, sfxBus: GainNode, voiceBus: GainNode, musicBus: GainNode, ambBus: GainNode, wet: GainNode;
  const tracks = new Map<string, Track>();
  const beds = new Map<BedId, BedPlayer>();
  let base: Mood = 'title';
  let over: Mood | null = null;
  let mood: Mood = 'silence';
  let fileIdx = 0;
  let calm = 0, heat = 0, duck = 1;
  let live = 0;
  const last = new Map<string, number>();
  let talk: GainNode | null = null;
  const fwd = new THREE.Vector3();

  const apply = () => {
    if (!ac) return;
    const t = ac.currentTime;
    master.gain.setTargetAtTime(vol.master, t, 0.03);
    sfxBus.gain.setTargetAtTime(vol.sfx, t, 0.03);
    ambBus.gain.setTargetAtTime(vol.sfx, t, 0.03);
    voiceBus.gain.setTargetAtTime(vol.voice, t, 0.03);
    musicBus.gain.setTargetAtTime(vol.music, t, 0.03);
  };
  const boot = () => {
    if (ac) { if (ac.state === 'suspended') void ac.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch { return; }
    syn = new Synth(ac);
    master = ac.createGain();
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -12; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.16; lim.knee.value = 10;
    master.connect(lim).connect(ac.destination);
    [sfxBus, voiceBus, musicBus, ambBus] = [0, 0, 0, 0].map(() => { const g = ac!.createGain(); g.connect(master); return g; });
    const conv = ac.createConvolver();
    conv.buffer = impulse(ac, 1.9, 0.9);
    wet = ac.createGain();
    wet.gain.value = 0.16;
    wet.connect(conv).connect(sfxBus);
    apply();
    amb.init();
    if (ac.state === 'suspended') void ac.resume();
  };
  const track = (f: string) => {
    let t = tracks.get(f);
    if (!t) {
      const el = new Audio(`music/${f}.mp3`);
      el.preload = 'auto';
      el.volume = 0;
      t = { el, level: 0, bad: false };
      const tr = t;
      el.addEventListener('error', () => { tr.bad = true; });
      el.addEventListener('ended', () => { fileIdx++; el.currentTime = 0; tr.level = 0; const p = PLAN[mood].files; if (p && p.length === 1) void el.play().catch(() => undefined); });
      tracks.set(f, t);
    }
    return t;
  };

  /* ── music: fade everything towards what the mood asks for ── */
  const music = (dt: number) => {
    const plan = PLAN[mood];
    const want = plan.files ? plan.files[fileIdx % plan.files.length] : null;
    if (want && !tracks.has(want)) track(want);
    const talking = c.ui.menu === 'dialogue' ? 0.45 : c.ui.menu !== 'none' && c.ui.menu !== 'title' ? 0.65 : 1;
    duck += (talking - duck) * Math.min(1, dt * 3);
    for (const [f, t] of tracks) {
      const on = f === want;
      const rate = on ? (COMBAT.has(mood) ? 0.9 : 0.35) : 0.55;
      t.level = THREE.MathUtils.clamp(t.level + (on ? 1 : -1) * dt * rate, 0, 1);
      if (on && t.el.paused && !t.bad) void t.el.play().catch(() => undefined);
      if (!on && t.level <= 0 && !t.el.paused) t.el.pause();
      const v = Math.min(1, t.level * t.level * 0.62 * duck * vol.music * vol.master);
      if (Math.abs(t.el.volume - v) > 0.003) t.el.volume = v;
    }
    if (!ac || ac.state !== 'running') return;
    if (plan.bed && !beds.has(plan.bed)) beds.set(plan.bed, new BedPlayer(syn, ac, BEDS[plan.bed], musicBus));
    for (const [id, b] of beds) {
      const on = id === plan.bed;
      b.level = THREE.MathUtils.clamp(b.level + (on ? 1 : -1) * dt * (on ? 0.5 : 0.7), 0, 1);
      b.gain.gain.setTargetAtTime(b.level * b.level * duck * 0.9, ac.currentTime, 0.05);
      if (b.level > 0) b.run();
    }
  };
  /* ── pick the mood: region, unless something louder is going on ── */
  const choose = (dt: number) => {
    let foes = 0;
    const p = c.player.pos;
    for (const e of c.enemies.list) if (e.alive && e.alerted && (e.isBoss || e.pos.distanceToSquared(p) < 1600)) foes += e.isBoss ? 100 : 1;
    if (foes) { heat += dt; calm = 0; } else { calm += dt; if (calm > 4) heat = 0; }
    if (c.ui.menu === 'title') { mood = 'title'; return; }
    if (over && COMBAT.has(over) && calm > 6 && !c.enemies.boss?.alive) over = null;
    let m = over ?? base;
    const boss = c.enemies.boss;
    if (boss?.alive && boss.alerted && !over) m = boss.kind === 'boss_earwhen' ? 'earwhen' : 'boss';
    else if (!over && foes && heat > 0.9) m = 'fight';
    else if (!over && mood === 'fight' && calm < 4) m = 'fight';
    if (m !== mood) { mood = m; if (PLAN[m].files && !COMBAT.has(m)) fileIdx = Math.floor(Math.random() * 2); }
  };

  /* ── ambience ── */
  const amb = {
    loops: {} as Record<string, { g: GainNode; f: BiquadFilterNode }>,
    next: 0, hum: null as GainNode | null,
    init() {
      if (!ac) return;
      const loop = (n: string, color: 'pink' | 'brown' | 'white', type: BiquadFilterType, f: number, q: number) => {
        const s = ac!.createBufferSource(); s.buffer = syn.buf[color]; s.loop = true;
        const fl = ac!.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const g = ac!.createGain(); g.gain.value = 0;
        s.connect(fl).connect(g).connect(ambBus); s.start(0, Math.random());
        this.loops[n] = { g, f: fl };
      };
      loop('wind', 'pink', 'bandpass', 420, 0.6); loop('leaves', 'white', 'bandpass', 4200, 0.5); loop('water', 'pink', 'bandpass', 900, 0.5); loop('rain', 'white', 'highpass', 2600, 0.4); loop('crowd', 'pink', 'bandpass', 620, 1.1);
      const h = (this.hum = ac.createGain()); h.gain.value = 0; h.connect(ambBus);
      for (const [f, g] of [[120, 0.5], [240, 0.3], [360, 0.12], [4020, 0.018]]) { const o = ac.createOscillator(); o.type = f > 1000 ? 'sine' : 'sawtooth'; o.frequency.value = f; const k = ac.createGain(); k.gain.value = g; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f > 1000 ? 9000 : 700; o.connect(lp).connect(k).connect(h); o.start(); }
    },
    set(n: string, v: number, f?: number) { const l = this.loops[n]; if (!l || !ac) return; l.g.gain.setTargetAtTime(v, ac.currentTime, 0.7); if (f) l.f.frequency.setTargetAtTime(f, ac.currentTime, 0.8); },
    update(dt: number) {
      if (!ac || ac.state !== 'running') return;
      const r = c.world.region, p = c.player.pos, t = c.time;
      const inside = r === 'backrooms' || r === 'war', night = !!c.gfx.isNight(), rain = c.gfx.weather === 'rain' && !inside;
      const gust = 0.5 + 0.3 * Math.sin(t * 0.31) + 0.2 * Math.sin(t * 0.83 + 1);
      this.set('wind', inside ? 0 : 0.05 + gust * (r === 'kebab' ? 0.09 : 0.065), 300 + gust * 320);
      this.set('leaves', inside || r === 'kebab' || r === 'arcade' ? 0 : gust * (r === 'folkvalley' || r === 'puyallup' ? 0.022 : 0.012));
      this.set('rain', rain ? 0.13 : 0);
      this.set('crowd', r === 'kebab' && !night ? 0.1 + gust * 0.03 : r === 'arcade' ? 0.035 : 0, r === 'arcade' ? 480 : 640);
      this.set('water', inside ? 0 : waterNear(p.x, p.z) * 0.2, 760 + gust * 200);
      this.hum?.gain.setTargetAtTime(inside ? (Math.random() < 0.02 ? 0.02 : 0.085) : 0, ac.currentTime, inside ? 0.06 : 0.5);
      if (wet) wet.gain.setTargetAtTime(inside ? 0.6 : r === 'kebab' || r === 'arcade' ? 0.24 : 0.13, ac.currentTime, 0.5);
      if ((this.next -= dt) > 0) return;
      this.next = 1.2 + Math.random() * 3.4;
      const a = Math.random() * 6.28, d = 9 + Math.random() * 18;
      const at = tmp.set(p.x + Math.sin(a) * d, p.y + 5, p.z + Math.cos(a) * d);
      const k = Math.random();
      if (inside) { if (k < 0.12) play(k < 0.05 ? 'door' : 'footstep_carpet', at, 0.35, 0.6); return; }
      if (rain) return;
      if (night) { voice1(at, (s) => { const f = 3900 + Math.random() * 700; for (let i = 0; i < 4 + Math.random() * 7; i++) for (let j = 0; j < 3; j++) s.tone({ t: i * 0.34 + j * 0.036, f, d: 0.02, g: 0.055 }); }); this.next *= 0.6; if (k < 0.08) voice1(at, (s) => { s.tone({ f: 420, f2: 390, d: 0.3, a: 0.05, g: 0.1 }); s.tone({ t: 0.45, f: 400, f2: 350, d: 0.5, a: 0.06, g: 0.1, vib: 0.03, vibHz: 9 }); }); return; }
      if (r === 'kebab') { if (k < 0.3) voice1(at, (s) => { for (let i = 0; i < 3 + k * 8; i++) s.vowel({ t: i * 0.17, f: 130 + Math.random() * 90, d: 0.13, v: [600, 1200, 2500], g: 0.16 }); }); else if (k < 0.42) play('hit_metal', at, 0.18, 1.4); else if (k < 0.5) play('steam', at, 0.25); return; }
      if (r === 'arcade') { if (k < 0.55) voice1(at, (s) => { const n = [523, 659, 784, 988, 1319]; for (let i = 0; i < 5; i++) s.tone({ t: i * 0.07, f: n[Math.floor(Math.random() * 5)], d: 0.05, g: 0.05, w: 'square', lp: 3200 }); }); return; }
      if (r === 'puyallup' && k < 0.35) { play('crow', at, 0.4, 0.9 + k); return; }
      if (r === 'farm' && k < 0.1) { play(k < 0.06 ? 'oink' : 'chicken', at, 0.35, 0.9 + Math.random() * 0.3); return; }
      voice1(at, bird);
    },
  };
  const tmp = new THREE.Vector3();

  /** Runs a recipe into its own gain (and panner when it happens somewhere). */
  const voice1 = (pos: THREE.Vector3 | undefined, fn: (s: Synth) => void, v = 1, p = 1) => {
    if (!ac || ac.state !== 'running' || live > 44) return;
    const g = ac.createGain();
    g.gain.value = v;
    let tail: AudioNode = g;
    if (pos) {
      const d = pos.distanceTo(c.camera.position);
      if (d > 95) return;
      const pan = ac.createPanner();
      pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 5; pan.rolloffFactor = 1.1; pan.maxDistance = 200;
      pan.positionX.value = pos.x; pan.positionY.value = pos.y; pan.positionZ.value = pos.z;
      // air eats the top end
      const air = ac.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = Math.max(1200, 18000 - d * 230);
      g.connect(air).connect(pan);
      tail = pan;
    }
    tail.connect(sfxBus);
    tail.connect(wet);
    syn.out = g; syn.t0 = ac.currentTime + 0.004; syn.end = 0; syn.p = p;
    try { fn(syn); } catch (e) { console.warn('[audio]', e); }
    live++;
    const ms = Math.max(40, (syn.end - ac.currentTime) * 1000 + 60);
    setTimeout(() => { live--; g.disconnect(); tail.disconnect(); }, ms);
  };
  const play = (name: string, pos?: THREE.Vector3, v = 1, p = 1) => {
    const k = resolve(name);
    if (!k || !ac) return;
    const now = ac.currentTime;
    if (now - (last.get(k) ?? -1) < 0.032) return;
    last.set(k, now);
    voice1(pos, SFX[k], v * (TRIM[k] ?? 1), p * (/^(ui|toast|quest|level|bell|shrine|obj|victory|fail)/.test(k) ? 1 : 0.95 + Math.random() * 0.1));
  };

  /* ── things the world does that nobody asks a sound for ── */
  const stride = { d: 0, air: 0, x: 0, z: 0 };
  const steps = (dt: number) => {
    const p = c.player;
    if (!dt || !p.alive || c.paused) return;
    const dx = p.pos.x - stride.x, dz = p.pos.z - stride.z;
    stride.x = p.pos.x; stride.z = p.pos.z;
    const m = Math.hypot(dx, dz);
    if (m > 3) { stride.d = 0; return; }
    if (Math.abs(p.vel.y) > 1.6) { stride.air += dt; return; }
    if (stride.air > 0.28) play('land', undefined, Math.min(0.9, 0.35 + stride.air * 0.4));
    stride.air = 0;
    stride.d += m;
    const sp = m / dt;
    if (sp < 0.5) { stride.d = Math.min(stride.d, 0.5); return; }
    if (stride.d > (sp > 6.5 ? 2.3 : sp > 3.5 ? 1.75 : 1.05)) { stride.d = 0; play(`footstep_${surface(c, p.pos)}`, undefined, p.sneaking ? 0.22 : sp > 6.5 ? 0.62 : 0.45); }
  };
  const hooks = () => {
    const b = c.bus;
    b.on('region:enter', ({ region }) => { base = MOOD_OF[region] ?? 'farm'; if (over && !COMBAT.has(over)) over = null; });
    b.on('game:start', () => { base = MOOD_OF[c.world.region] ?? 'farm'; });
    b.on('player:level', () => api.sfx('levelup'));
    b.on('quest:start', () => api.sfx('quest_start'));
    b.on('quest:ready', () => api.sfx('objective'));
    b.on('quest:done', () => api.sfx('quest_done'));
    b.on('shrine:found', () => api.sfx('shrine'));
    b.on('rest', () => api.sfx('shrine'));
    b.on('raid:start', () => api.sfx('horn'));
    b.on('boss:start', ({ enemy }) => api.sfx('boss_roar', { pos: enemy.pos }));
    b.on('boss:phase', ({ enemy }) => api.sfx('boss_roar', { pos: enemy.pos, pitch: 1.15 }));
    b.on('boss:end', ({ won }) => { if (won) api.sfx('victory'); over = null; });
    b.on('wanted:change', ({ level }) => { if (level > wantedWas) api.sfx('horn', { pitch: 1 + level * 0.06 }); wantedWas = level; });
    b.on('player:death', () => api.sfx('death'));
    b.on('enemy:alert', ({ enemy }) => api.sfx('alert', { pos: enemy.pos, volume: 0.5 }));
    b.on('enemy:killed', ({ enemy }) => api.sfx(enemy.healthClass === 'machine' ? 'scrap_break' : enemy.healthClass === 'produce' ? 'splat' : enemy.healthClass === 'digital' ? 'glitch' : 'kill', { pos: enemy.pos, volume: 0.8 }));
    b.on('item:gain', ({ id, n }) => { if (n > 0) api.sfx(id === 'truffle' ? 'coin' : 'pickup', { volume: 0.5 }); });
    b.on('gear:gain', () => api.sfx('toast_legendary'));
  };
  let wantedWas = 0;

  const api: AudioApi = {
    name: 'audio',
    init(ctx) {
      c = ctx;
      const go = () => { boot(); for (const t of tracks.values()) if (t.el.paused && t.level > 0) void t.el.play().catch(() => undefined); };
      for (const e of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(e, go, { passive: true, capture: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { for (const t of tracks.values()) t.el.pause(); void ac?.suspend(); } else void ac?.resume();
      });
      hooks();
    },
    sfx(name, o) { play(name, o?.pos, o?.volume ?? 1, o?.pitch ?? 1); },
    music(m) { if (Object.values(MOOD_OF).includes(m) && m !== 'farm') { base = m; over = null; } else if (m === 'farm') { base = m; over = null; } else if (m !== 'title') over = m; },
    setVolume(k, v) { vol[k] = THREE.MathUtils.clamp(v, 0, 1); try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch { /* storage blocked */ } apply(); },
    getVolume: (k) => vol[k],
    voice(who, text) {
      if (!ac || ac.state !== 'running') return;
      if (talk) { const g = talk; talk = null; g.gain.setTargetAtTime(0, ac.currentTime, 0.02); setTimeout(() => g.disconnect(), 200); }
      if (!text || vol.voice <= 0) return;
      const g = (talk = ac.createGain());
      g.connect(voiceBus);
      const s = ac.createGain(); s.gain.value = 0.25; g.connect(s).connect(wet);
      syn.out = g; syn.t0 = ac.currentTime + 0.05; syn.p = 1;
      const d = speak(syn, who, text);
      setTimeout(() => { if (talk === g) talk = null; g.disconnect(); }, d * 1000 + 400);
    },
    unlock: boot,
    update(dt) {
      if (!c) return;
      choose(dt);
      music(dt);
      if (!ac) return;
      const l = ac.listener, p = c.camera.position;
      c.camera.getWorldDirection(fwd);
      if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z; l.upY.value = 1; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
      steps(dt);
      amb.update(dt);
    },
  };
  return api;
}
const bird = (s: Synth) => {
  const f = 2300 + Math.random() * 2400, n = 2 + Math.floor(Math.random() * 5), k = Math.random();
  for (let i = 0; i < n; i++) { const t = i * (k < 0.5 ? 0.11 : 0.19), q = f * (1 + (Math.random() - 0.5) * 0.3); s.tone({ t, f: q, f2: q * (k < 0.35 ? 1.35 : 0.72), d: 0.05 + k * 0.07, a: 0.012, g: 0.075, vib: k > 0.7 ? 0.05 : 0, vibHz: 28 }); }
};
function segDist(x: number, z: number, a: readonly number[], b: readonly number[]) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function waterNear(x: number, z: number) {
  let d = Math.max(0, Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r);
  for (let i = 1; i < RIVER.pts.length; i++) d = Math.min(d, Math.max(0, segDist(x, z, RIVER.pts[i - 1], RIVER.pts[i]) - RIVER.w / 2));
  return Math.max(0, 1 - d / 42) ** 2;
}
/** What is underfoot, from the map: water, then road, then the ground the region is known for. */
function surface(c: Ctx, p: THREE.Vector3): string {
  const w = c.world.waterAt(p.x, p.z);
  if (typeof w === 'number' && w > p.y + 0.05) return 'water';
  const r = c.world.region;
  if (r === 'backrooms') return 'carpet';
  // standing on something built rather than on the ground
  if (p.y > c.world.heightAt(p.x, p.z) + 0.25) return r === 'kebab' || r === 'gened' ? 'stone' : 'wood';
  for (const road of ROADS) for (let i = 1; i < road.pts.length; i++) if (segDist(p.x, p.z, road.pts[i - 1], road.pts[i]) < road.w / 2 + 0.5) return road.kind === 'asphalt' ? 'stone' : road.kind;
  return r === 'kebab' ? 'sand' : r === 'arcade' || r === 'gened' ? 'stone' : r === 'folkvalley' ? 'dirt' : 'grass';
}
