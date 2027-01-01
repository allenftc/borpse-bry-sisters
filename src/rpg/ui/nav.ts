import type { Ctx, MenuId } from '../core/types';
import { uix } from './ui';

/** The open dialogue box registers what "confirm" means right now (finish typing, next line, pick the focused choice). */
export const dialogueHook: { confirm: (() => void) | null } = { confirm: null };
/** The map registers itself to take the right stick and triggers. */
export const padHook: { stick: ((x: number, y: number, zoom: number, dt: number) => void) | null } = { stick: null };

const FOCUSABLE = 'button:not([disabled]),[data-nav],input,select,a[href]';
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
type Dir = keyof typeof DIRS;

/** Keyboard arrows and gamepad driving real DOM focus, by geometry, in whichever menu is on top. */
export class PadNav {
  private c!: Ctx;
  private was: boolean[] = [];
  private rep = 0;
  private held: Dir | null = null;
  init(c: Ctx) {
    this.c = c;
    addEventListener('keydown', (e) => {
      const m = c.ui.menu;
      if (m === 'none') {
        if (e.code === 'KeyH' || e.code === 'Enter') uix.hideTip();
        return;
      }
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement && el.type !== 'range' && el.type !== 'checkbox';
      if (typing) {
        if (e.code === 'Escape' || e.code === 'Enter') { el.blur(); e.stopPropagation(); }
        return;
      }
      const d = e.code === 'ArrowUp' ? 'up' : e.code === 'ArrowDown' ? 'down' : e.code === 'ArrowLeft' ? 'left' : e.code === 'ArrowRight' ? 'right' : null;
      if (d) {
        if (el instanceof HTMLInputElement && el.type === 'range' && (d === 'left' || d === 'right')) return;
        e.preventDefault();
        this.move(d);
        return;
      }
      if (m === 'dialogue') {
        const n = /^(Digit|Numpad)([1-9])$/.exec(e.code);
        if (n) this.root()?.querySelector<HTMLElement>(`[data-choice="${Number(n[2]) - 1}"]`)?.click();
        else if (e.code === 'KeyW') this.move('up');
        else if (e.code === 'KeyS') this.move('down');
        else if (e.code === 'Enter') { e.preventDefault(); if (!e.repeat) this.dialogueConfirm(); }
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      if (e.code === 'KeyQ') this.tab(-1);
      else if (e.code === 'KeyE') this.tab(1);
      else if (e.code === 'KeyX') this.context('x');
      else if (e.code === 'KeyF' || e.code === 'KeyR') this.context(e.code === 'KeyF' ? 'y' : 'r');
    });
  }
  private tab(d: number) {
    // an inner tab strip ([data-subtabs]) wins when there is no main one
    const r = this.root();
    const main = r?.querySelector('[data-tabs]');
    if (main) { uix.cycleTab(d); return; }
    const sub = [...(r?.querySelectorAll<HTMLElement>('[data-subtabs] button') ?? [])];
    const i = sub.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    if (sub.length) sub[(i + d + sub.length) % sub.length]?.click();
  }
  private context(k: string) {
    const el = (document.activeElement as HTMLElement | null)?.closest?.('[data-nav]') ?? this.root();
    el?.dispatchEvent(new CustomEvent('padkey', { detail: k, bubbles: true }));
    this.root()?.querySelector<HTMLElement>(`[data-hot="${k}"]:not([disabled])`)?.click();
  }
  root(): HTMLElement | null {
    const all = document.querySelectorAll<HTMLElement>('[data-menu-root]');
    return all[all.length - 1] ?? null;
  }
  dialogueConfirm() { dialogueHook.confirm?.(); }
  focus(el: HTMLElement) {
    el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  move(d: Dir) {
    const r = this.root();
    if (!r) return;
    const els = [...r.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent !== null && !e.dataset.nonav && e.tabIndex >= -1);
    if (!els.length) return;
    const cur = document.activeElement as HTMLElement | null;
    if (!cur || !r.contains(cur) || cur === r) {
      this.focus(r.querySelector<HTMLElement>('[data-autofocus]') ?? els[0]);
      return;
    }
    const a = cur.getBoundingClientRect();
    const [dx, dy] = DIRS[d];
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best: HTMLElement | null = null, bs = Infinity;
    for (const e of els) {
      if (e === cur || cur.contains(e)) continue;
      const b = e.getBoundingClientRect();
      if (!b.width) continue;
      // distance between facing edges along the move, plus a strong penalty for not lining up
      const along = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
      const centre = dx ? (b.left + b.width / 2 - ax) * dx : (b.top + b.height / 2 - ay) * dy;
      if (along < -Math.min(dx ? b.width : b.height, dx ? a.width : a.height) * 0.5 || centre <= 2) continue;
      const overlap = dx ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const off = overlap > 0 ? 0 : -overlap;
      const cross = Math.abs(dx ? b.top + b.height / 2 - ay : b.left + b.width / 2 - ax);
      const s = Math.max(0, along) + off * 3 + cross * 0.25;
      if (s < bs) { bs = s; best = e; }
    }
    if (best) { this.focus(best); this.c.audio.sfx('ui_hover'); }
  }
  update(dt: number, menu: MenuId) {
    const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.mapping === 'standard');
    if (!gp) return;
    const b = gp.buttons.map((x) => x.pressed || x.value > 0.5);
    const hit = (i: number) => b[i] && !this.was[i];
    if (menu === 'none') {
      this.was = b;
      return;
    }
    const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
    const d: Dir | null = b[12] || ay < -0.55 ? 'up' : b[13] || ay > 0.55 ? 'down' : b[14] || ax < -0.55 ? 'left' : b[15] || ax > 0.55 ? 'right' : null;
    if (d !== this.held) { this.held = d; this.rep = 0.36; if (d) this.move(d); } else if (d && (this.rep -= dt) <= 0) { this.rep = 0.1; this.move(d); }
    if (hit(0) && menu !== 'dialogue') {
      const el = document.activeElement as HTMLElement | null;
      if (el && this.root()?.contains(el) && el !== this.root()) el.click(); else this.move('down');
    }
    if (hit(1)) uix.back();
    if (hit(4)) this.tab(-1);
    if (hit(5)) this.tab(1);
    if (hit(2)) this.context('x');
    if (hit(3)) this.context('y');
    const rx = gp.axes[2] ?? 0, ry = gp.axes[3] ?? 0;
    const z = (gp.buttons[7]?.value ?? 0) - (gp.buttons[6]?.value ?? 0);
    const lx = Math.abs(rx) > 0.15 ? rx : 0, ly = Math.abs(ry) > 0.15 ? ry : 0;
    if (padHook.stick) { if (lx || ly || z) padHook.stick(lx, ly, z, dt); } else if (ly) {
      let el: HTMLElement | null = (document.activeElement as HTMLElement | null) ?? null;
      while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
      el ??= this.root()?.querySelector<HTMLElement>('.scroll') ?? null;
      el?.scrollBy(0, ly * dt * 1100);
    }
    this.was = b;
  }
}
