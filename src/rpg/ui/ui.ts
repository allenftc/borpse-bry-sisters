import * as THREE from 'three';
import { ANCHORS } from '../core/layout';
import type { Action } from '../core/input';
import type { Ctx, DialogueLine, MenuId, UiApi } from '../core/types';
import { HudDriver } from './hud/driver';
import { PadNav } from './nav';
import { applyScale, loadFonts, onSettings, settings } from './settings';
import { backStack, store, type Banner, type Tip, type Toast } from './store';
import { stageCamera } from './stage';
import { shrines } from './util';

const TAB_KEYS: [Action, MenuId][] = [['arsenal', 'arsenal'], ['map', 'map'], ['journal', 'journal']];
/** Order of the tab strip shared by the in-field menus. */
export const TABS: MenuId[] = ['arsenal', 'map', 'journal', 'handbook', 'settings'];
/** Can't be backed out of. */
const STICKY = new Set<MenuId>(['title', 'death', 'victory']);

interface Job { lines: DialogueLine[]; done: () => void }

export interface UiInternals {
  back(): void;
  advance(choice?: number): void;
  hideTip(): void;
  cycleTab(d: number): void;
  goTab(m: MenuId): void;
  startGame(): void;
  newGame(): void;
  respawn(): void;
  hud: HudDriver;
}
export let uix: UiInternals;

export function createUi(): UiApi {
  loadFonts();
  applyScale();
  let c: Ctx;
  let uid = 1;
  let cur: Job | null = null;
  const queue: Job[] = [];
  const banners: Banner[] = [];
  const tips: Tip[] = [];
  let bannerT = 0, tipT = 0, subT = 0, openedAt = 0, hadLock = false, needT = 0;
  const toastT = new Map<number, number>();
  const hud = new HudDriver();
  const nav = new PadNav();

  const setMenu = (m: MenuId, data: Record<string, unknown> = {}) => {
    const was = api.menu;
    api.menu = m;
    openedAt = performance.now();
    c.paused = m !== 'none';
    c.input.blocked = m !== 'none';
    c.input.wantLock = m === 'none';
    if (m !== 'none') c.input.release();
    else if (was !== 'none') c.input.capture();
    needT = 0;
    store.set({ menu: m, data, needClick: false });
    if (was !== m) c.bus.emit('menu', { menu: m });
  };
  const pump = () => {
    if (cur || !queue.length || (api.menu !== 'none' && api.menu !== 'dialogue')) return;
    cur = queue.shift()!;
    store.set({ dlg: { id: uid++, lines: cur.lines, idx: 0 } });
    if (api.menu !== 'dialogue') { stageCamera.beginTalk(c); setMenu('dialogue'); }
    speak();
  };
  const speak = () => {
    const d = store.s.dlg;
    const l = d?.lines[d.idx];
    if (l) c.audio.voice(l.char ?? l.who, l.text);
  };
  /** Resolve the open conversation. A follow-up asked for right away keeps the box up, so it doesn't blink. */
  const finish = (pick?: () => void) => {
    const job = cur;
    cur = null;
    c.audio.voice('', '');
    try { pick?.(); } catch (e) { console.error('[dialogue choice]', e); }
    job?.done();
    pump();
    if (!cur) setTimeout(() => {
      if (cur) return;
      pump();
      if (cur) return;
      store.set({ dlg: null });
      if (api.menu === 'dialogue') setMenu('none');
    }, 25);
  };
  const flushDialogue = () => {
    if (!cur) return;
    const job = cur;
    cur = null;
    c.audio.voice('', '');
    store.set({ dlg: null });
    job.done();
  };
  const nextBanner = () => {
    const b = banners.shift() ?? null;
    bannerT = b ? (b.style === 'area' ? 3.6 : b.style === 'danger' ? 2.8 : b.style === 'quest' ? 3.2 : 4.2) : 0;
    store.set({ banner: b });
  };
  const nextTip = () => {
    const t = tips.shift() ?? null;
    tipT = t?.seconds ?? 0;
    store.set({ tip: t });
  };

  uix = {
    hud,
    back() {
      const h = backStack[backStack.length - 1];
      if (h?.()) return;
      const from = store.s.data.from as MenuId | undefined;
      if (from && from !== 'none') { c.audio.sfx('ui_back'); setMenu(from); return; }
      if (api.menu === 'dialogue') { uix.advance(); return; }
      if (STICKY.has(api.menu)) return;
      c.audio.sfx('ui_close');
      api.close();
    },
    advance(choice) {
      const d = store.s.dlg;
      if (!d || !cur) return;
      const line = d.lines[d.idx];
      const has = !!line.choices?.length;
      if (has && choice === undefined) return;
      const pick = has ? line.choices![choice!]?.onPick : undefined;
      if (has && !line.choices![choice!]) return;
      if (d.idx + 1 >= d.lines.length) { finish(pick); return; }
      try { pick?.(); } catch (e) { console.error('[dialogue choice]', e); }
      if (!cur) return;
      store.set({ dlg: { ...d, idx: d.idx + 1 } });
      speak();
    },
    hideTip() { if (store.s.tip) nextTip(); },
    cycleTab(d) {
      const i = TABS.indexOf(api.menu);
      if (i < 0) return;
      const from = store.s.data.from;
      c.audio.sfx('ui_tab');
      setMenu(TABS[(i + d + TABS.length) % TABS.length], from ? { from } : {});
    },
    goTab(m) { setMenu(m, store.s.data.from ? { from: store.s.data.from } : {}); },
    startGame() {
      const fresh = !c.save.existed;
      c.save.enabled = true;
      c.audio.unlock();
      stageCamera.endTitle(c);
      setMenu('none');
      c.bus.emit('game:start', { fresh });
      pump();
    },
    newGame() {
      if (!c.save.existed) { uix.startGame(); return; }
      c.save.wipe();
      location.assign(`${location.pathname}?play`);
    },
    respawn() {
      const p = c.player as typeof c.player & { respawn?: () => void };
      if (p.respawn) p.respawn();
      else {
        // nearest shrine we know; the farm otherwise
        let best = { x: ANCHORS.shrine_farm.x, z: ANCHORS.shrine_farm.z + 3 }, bd = Infinity;
        for (const s of shrines()) if (s.found) { const d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (d < bd) { bd = d; best = { x: s.x, z: s.z + 3 }; } }
        p.alive = true;
        p.teleport(best.x, best.z, 0);
        p.restore();
        c.bus.emit('player:respawn', {});
      }
      if (api.menu === 'death') setMenu('none');
    },
  };

  const api: UiApi = {
    name: 'ui',
    menu: 'none',
    init(ctx) {
      c = ctx;
      c.input.sensitivity = settings.sensitivity;
      c.input.invertY = settings.invertY;
      const shake = c.vfx.shake.bind(c.vfx);
      c.vfx.shake = (a, s) => { if (settings.shake > 0 && !settings.calm) shake(a * settings.shake, s); };
      const calm = () => document.documentElement.classList.toggle('calm', settings.calm);
      calm();
      onSettings(() => { applyScale(); calm(); c.input.sensitivity = settings.sensitivity; c.input.invertY = settings.invertY; });
      addEventListener('resize', applyScale);
      hud.init(c);
      nav.init(c);
      // Esc while the mouse is captured never reaches the page as a key: losing the lock is the signal
      document.addEventListener('pointerlockchange', () => {
        if (c.input.locked) { hadLock = true; needT = 0; if (store.s.needClick) store.set({ needClick: false }); return; }
        if (hadLock && api.menu === 'none' && c.player.alive) api.open('pause');
        hadLock = false;
      });
      addEventListener('blur', () => { if (api.menu === 'none' && c.save.enabled && !window.__frozen && c.input.device !== 'touch') api.open('pause'); });
      c.bus.on('game:start', () => {
        // a later refresh of ?play should show the title again
        const q = new URLSearchParams(location.search);
        if (q.has('play') && [...q.keys()].length === 1) history.replaceState(null, '', location.pathname + location.hash);
      });
      c.bus.on('player:death', () => { flushDialogue(); setTimeout(() => { if (!c.player.alive && api.menu !== 'death') api.open('death'); }, 1700); });
      c.bus.on('player:respawn', () => { if (api.menu === 'death') setMenu('none'); });
      store.set({ ctx: c });
    },
    open(m, data) {
      if (m === 'none') { api.close(); return; }
      if (m === 'dialogue') return;
      if (cur) flushDialogue();
      if (m === 'title') stageCamera.beginTitle(c);
      if (m === 'arsenal') c.audio.sfx('ui_open_arsenal');
      else if (m === 'map' || m === 'journal') c.audio.sfx('ui_page');
      else if (m !== 'title') c.audio.sfx('ui_open');
      setMenu(m, (data && typeof data === 'object' ? data : data !== undefined ? { value: data } : {}) as Record<string, unknown>);
    },
    close() {
      flushDialogue();
      if (api.menu === 'title') stageCamera.endTitle(c);
      if (api.menu !== 'none') setMenu('none');
      pump();
    },
    dialogue(lines) {
      if (!lines.length) return Promise.resolve();
      return new Promise<void>((done) => { queue.push({ lines, done }); pump(); });
    },
    subtitle(who, text, seconds) {
      const s = seconds ?? clampSec(text);
      subT = s;
      store.set({ sub: { id: uid++, who, text, seconds: s } });
      c.audio.voice(who, text);
    },
    toast(title, sub, icon, rarity) {
      const list = store.s.toasts;
      const same = list.find((t) => t.title === title && t.sub === sub);
      if (same) { toastT.set(same.id, 4); store.set({ toasts: list.map((t) => (t === same ? { ...t, n: t.n + 1 } : t)) }); return; }
      const t: Toast = { id: uid++, title, sub, icon, rarity, n: 1 };
      toastT.set(t.id, rarity === 'legendary' ? 7 : rarity === 'rare' ? 5.5 : 4.2);
      store.set({ toasts: [...list, t].slice(-5) });
      c.audio.sfx(rarity === 'legendary' ? 'toast_legendary' : rarity === 'rare' ? 'toast_rare' : 'toast');
    },
    banner(title, sub, style = 'quest') {
      const b: Banner = { id: uid++, title, sub, style };
      if (store.s.banner?.title === title || banners.some((x) => x.title === title)) return;
      // danger and boss calls don't wait their turn behind an area name
      if (style === 'boss' || style === 'danger') banners.unshift(b); else banners.push(b);
      if (!store.s.banner || ((style === 'boss' || style === 'danger') && store.s.banner.style === 'area')) nextBanner();
    },
    tutorial(id, title, text, keys) {
      if (store.s.tip?.id === id || tips.some((t) => t.id === id)) return;
      tips.push({ id, title, text, keys, seconds: Math.max(8, 4 + text.length / 14), n: uid++ });
      if (!store.s.tip) { nextTip(); c.audio.sfx('tutorial'); }
    },
    shop(title, who, items) {
      if (cur) flushDialogue();
      store.set({ shop: { title, who, items } });
      c.audio.sfx('ui_open');
      setMenu('shop');
    },
    fade(toBlack, seconds = 0.5) {
      store.set({ fade: { on: toBlack, s: seconds } });
      return new Promise((r) => setTimeout(r, seconds * 1000));
    },
    cinematic(on) { store.set({ cinematic: on }); },
    bar(id, v) { hud.setBar(id, v); },
    update(dt) {
      const i = c.input;
      if (store.s.device !== i.device) { store.set({ device: i.device }); document.documentElement.dataset.input = i.device; }
      // ── timers (gameplay messages wait while a menu is up) ──
      const m = api.menu;
      if (m === 'none' || m === 'dialogue') {
        if (store.s.banner && (bannerT -= dt) <= 0) nextBanner();
        if (store.s.tip && m === 'none' && (tipT -= dt) <= 0) nextTip();
        if (store.s.sub && (subT -= dt) <= 0) store.set({ sub: null });
      }
      if (store.s.toasts.length) {
        let drop = false;
        for (const t of store.s.toasts) { const l = (toastT.get(t.id) ?? 0) - dt; toastT.set(t.id, l); if (l <= 0) drop = true; }
        if (drop) store.set({ toasts: store.s.toasts.filter((t) => { const keep = (toastT.get(t.id) ?? 0) > 0; if (!keep) toastT.delete(t.id); return keep; }) });
      }
      if (queue.length && !cur) pump();
      // ── menu keys ──
      const fresh = performance.now() - openedAt < 220;
      if (m === 'none') {
        if (i.pressed('pause')) api.open('pause');
        else if (c.player.alive && !store.s.cinematic && !c.player.locked) for (const [a, menu] of TAB_KEYS) if (i.pressed(a)) { api.open(menu); break; }
        if (i.wantLock && !i.locked && i.device === 'keyboard' && !window.__frozen && c.save.enabled) {
          needT += dt;
          if (needT > 0.35 && !store.s.needClick) store.set({ needClick: true });
        } else if (store.s.needClick) store.set({ needClick: false });
      } else if (!fresh) {
        if (m === 'dialogue') {
          if (i.rawPressed('interact') || i.rawPressed('jump')) nav.dialogueConfirm();
        } else if (i.rawPressed('pause')) uix.back();
        else if (i.device !== 'gamepad') {
          for (const [a, menu] of TAB_KEYS) if (i.rawPressed(a) && TABS.includes(m)) {
            if (menu === m) uix.back(); else { c.audio.sfx('ui_tab'); setMenu(menu, store.s.data.from ? { from: store.s.data.from } : {}); }
            break;
          }
        }
        // whatever player/quest code did this frame, a menu keeps the world still and the mouse free
        if (api.menu !== 'none') { c.paused = true; i.blocked = true; i.wantLock = false; }
      }
      nav.update(dt, api.menu);
    },
    lateUpdate(dt) {
      stageCamera.update(dt, c, api.menu);
      // field of view goes through camera.zoom, which the follow camera leaves alone; staged shots keep their own framing
      const t = (d: number) => Math.tan(THREE.MathUtils.degToRad(d / 2));
      const zoom = api.menu === 'arsenal' || api.menu === 'title' || api.menu === 'dialogue' || store.s.cinematic ? 1 : t(62) / t(settings.fov);
      if (c.camera.zoom !== zoom) { c.camera.zoom = zoom; c.camera.updateProjectionMatrix(); }
      hud.update(dt, api.menu);
    },
  };
  return api;
}
const clampSec = (t: string) => THREE.MathUtils.clamp(1.6 + t.length / 17, 2.4, 9);
