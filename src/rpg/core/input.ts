/** Actions, not keys: systems ask for actions; keyboard, mouse, gamepad and touch all feed the same set. */
export type Action =
  | 'forward' | 'back' | 'left' | 'right' | 'jump' | 'dodge' | 'slide' | 'sprint' | 'light' | 'heavy' | 'aim' | 'block' | 'swap' | 'reload'
  | 'interact' | 'ability1' | 'ability2' | 'ability3' | 'ability4' | 'quick' | 'lock'
  | 'arsenal' | 'map' | 'journal' | 'pause' | 'ping';

export const DEFAULT_KEYS: Record<Action, string[]> = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], dodge: ['ShiftLeft'], slide: ['KeyC', 'KeyX'], sprint: ['ShiftRight', 'CapsLock'],
  light: ['Mouse0'], heavy: ['Mouse1', 'KeyV'], aim: ['Mouse2'], block: ['KeyB'], swap: ['KeyF'], reload: ['KeyR'], interact: ['KeyE'],
  ability1: ['Digit1'], ability2: ['Digit2'], ability3: ['Digit3'], ability4: ['Digit4'], quick: ['KeyQ'], lock: ['KeyT'],
  arsenal: ['KeyI', 'Tab'], map: ['KeyM'], journal: ['KeyJ'], pause: ['Escape', 'KeyP'], ping: ['KeyG'],
};
const KEYS_STORE = 'borpse-rpg-keys';

export class Input {
  keys: Record<Action, string[]>;
  /** Look movement this frame in pixels-ish units (mouse + stick + touch). */
  lookX = 0;
  lookY = 0;
  wheel = 0;
  sensitivity = 1;
  invertY = false;
  device: 'keyboard' | 'gamepad' | 'touch' = 'keyboard';
  /** Gameplay wants the pointer captured. */
  wantLock = false;
  /** When set, gameplay actions read as released (menus open). Menu actions still work. */
  blocked = false;
  private codes = new Set<string>();
  /** Pressed since the last frame: keeps taps shorter than a frame. */
  private taps = new Set<string>();
  /** The browser refused pointer lock: look with the plain mouse instead. */
  private noLock = false;
  private virt = new Map<Action, boolean>();
  private pad = new Map<Action, boolean>();
  private now = new Set<Action>();
  private prev = new Set<Action>();
  /** Analogue move from stick/touch; keyboard overrides. x = right, y = forward. */
  private axis = { x: 0, y: 0 };
  private padAxis = { x: 0, y: 0 };
  private el: HTMLElement;

  constructor(el: HTMLElement) {
    this.el = el;
    let stored: Partial<Record<Action, string[]>> = {};
    try {
      stored = JSON.parse(localStorage.getItem(KEYS_STORE) ?? '{}');
    } catch { /* defaults */ }
    this.keys = { ...structuredClone(DEFAULT_KEYS), ...stored };
    const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (e.code === 'Tab' || e.code === 'Space' || (this.locked && e.ctrlKey && e.code !== 'KeyR')) e.preventDefault();
      this.device = 'keyboard';
      this.codes.add(e.code);
      if (!e.repeat) this.taps.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.codes.delete(e.code));
    window.addEventListener('blur', () => { this.codes.clear(); this.taps.clear(); });
    document.addEventListener('pointerlockchange', () => { if (this.locked) this.noLock = false; });
    el.addEventListener('mousedown', (e) => {
      this.device = 'keyboard';
      if (this.wantLock && !this.locked) this.capture();
      this.codes.add('Mouse' + e.button);
      this.taps.add('Mouse' + e.button);
      if (e.button === 1) e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => this.codes.delete('Mouse' + e.button));
    window.addEventListener('mousemove', (e) => {
      if (!this.locked && !(this.noLock && this.wantLock)) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
    el.addEventListener('wheel', (e) => (this.wheel += Math.sign(e.deltaY)), { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  get locked() {
    return document.pointerLockElement === this.el;
  }
  capture() {
    if (this.device === 'touch') return;
    try {
      const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => (this.noLock = true));
    } catch { this.noLock = true; }
  }
  release() {
    if (this.locked) document.exitPointerLock();
  }
  rebind(a: Action, codes: string[]) {
    this.keys[a] = codes;
    try {
      localStorage.setItem(KEYS_STORE, JSON.stringify(this.keys));
    } catch { /* storage blocked */ }
  }
  resetKeys() {
    this.keys = structuredClone(DEFAULT_KEYS);
    try {
      localStorage.removeItem(KEYS_STORE);
    } catch { /* storage blocked */ }
  }
  /** Touch UI: press/release a virtual button. */
  setVirtual(a: Action, on: boolean) {
    this.device = 'touch';
    this.virt.set(a, on);
  }
  setAxis(x: number, y: number) {
    this.axis.x = x;
    this.axis.y = y;
  }
  addLook(dx: number, dy: number) {
    this.lookX += dx;
    this.lookY += dy;
  }
  private pollPad() {
    this.pad.clear();
    this.padAxis.x = this.padAxis.y = 0;
    const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.mapping === 'standard');
    if (!gp) return;
    const b = (i: number) => (gp.buttons[i]?.value ?? 0) > 0.4;
    const map: [number, Action][] = [
      [0, 'jump'], [1, 'dodge'], [2, 'interact'], [3, 'swap'], [4, 'block'], [5, 'heavy'], [6, 'aim'], [7, 'light'],
      [8, 'map'], [9, 'pause'], [10, 'sprint'], [11, 'lock'],
    ];
    const mod = b(4);
    for (const [i, a] of map) this.pad.set(a, b(i));
    // LB + face buttons = abilities; D-pad = quick / reload / journal / arsenal
    if (mod) {
      for (const [i, a] of [[0, 'ability1'], [1, 'ability2'], [2, 'ability3'], [3, 'ability4']] as [number, Action][]) this.pad.set(a, b(i));
      for (const a of ['jump', 'dodge', 'interact', 'swap'] as Action[]) this.pad.set(a, false);
    }
    this.pad.set('quick', b(12));
    this.pad.set('reload', b(13));
    this.pad.set('journal', b(14));
    this.pad.set('arsenal', b(15));
    if (b(1) && Math.hypot(gp.axes[0] ?? 0, gp.axes[1] ?? 0) < 0.3) this.pad.set('slide', true);
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    this.padAxis.x = dz(gp.axes[0] ?? 0);
    this.padAxis.y = -dz(gp.axes[1] ?? 0);
    const rx = dz(gp.axes[2] ?? 0);
    const ry = dz(gp.axes[3] ?? 0);
    this.lookX += rx * Math.abs(rx) * 22;
    this.lookY += ry * Math.abs(ry) * 15;
    if (gp.buttons.some((x) => x.pressed) || this.padAxis.x || this.padAxis.y || rx || ry) this.device = 'gamepad';
  }
  /** Call once at the start of a frame. */
  begin() {
    this.pollPad();
    const t = this.prev;
    this.prev = this.now;
    this.now = t;
    this.now.clear();
    for (const a in this.keys) {
      const act = a as Action;
      if (this.keys[act].some((c) => this.codes.has(c) || this.taps.has(c)) || this.virt.get(act) || this.pad.get(act)) this.now.add(act);
    }
    this.taps.clear();
  }
  /** Call at the end of a frame. */
  end() {
    this.lookX = this.lookY = this.wheel = 0;
  }
  private static MENU = new Set<Action>(['arsenal', 'map', 'journal', 'pause']);
  down(a: Action): boolean {
    return (!this.blocked || Input.MENU.has(a)) && this.now.has(a);
  }
  pressed(a: Action): boolean {
    return this.down(a) && !this.prev.has(a);
  }
  released(a: Action): boolean {
    return !this.now.has(a) && this.prev.has(a);
  }
  /** Ignore `blocked` (for menus and dialogue). */
  rawPressed(a: Action): boolean {
    return this.now.has(a) && !this.prev.has(a);
  }
  /** Move vector, length ≤ 1. x = right, y = forward. */
  move(): { x: number; y: number } {
    if (this.blocked) return { x: 0, y: 0 };
    let x = (this.now.has('right') ? 1 : 0) - (this.now.has('left') ? 1 : 0);
    let y = (this.now.has('forward') ? 1 : 0) - (this.now.has('back') ? 1 : 0);
    if (!x && !y) {
      x = this.axis.x || this.padAxis.x;
      y = this.axis.y || this.padAxis.y;
    }
    const l = Math.hypot(x, y);
    return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }
  /** Human label for an action's main binding on the current device. */
  label(a: Action): string {
    if (this.device === 'gamepad') {
      const g: Partial<Record<Action, string>> = { jump: 'A', dodge: 'B', interact: 'X', swap: 'Y', block: 'LB', heavy: 'RB', aim: 'LT', light: 'RT', map: 'View', pause: 'Menu', sprint: 'L3', lock: 'R3', ability1: 'LB+A', ability2: 'LB+B', ability3: 'LB+X', ability4: 'LB+Y', quick: 'D↑', reload: 'D↓', journal: 'D←', arsenal: 'D→', slide: 'B (still)' };
      return g[a] ?? a;
    }
    return keyLabel(this.keys[a][0] ?? '?');
  }
}

export function keyLabel(c: string): string {
  const m: Record<string, string> = { Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', CapsLock: 'Caps', Escape: 'Esc', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  return m[c] ?? c.replace(/^Key|^Digit/, '');
}
