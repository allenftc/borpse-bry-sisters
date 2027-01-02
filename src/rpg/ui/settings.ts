/** UI/accessibility settings, kept outside the save so "New Game" doesn't reset them. */
export interface UiSettings {
  uiScale: number; subtitles: boolean; subtitleSize: number; colourSafe: boolean; shake: number; minimap: boolean; nameplates: boolean;
  fps: boolean; sensitivity: number; invertY: boolean; touch: 'auto' | 'on' | 'off'; holdHints: boolean;
  /** Vertical field of view in degrees while exploring. */
  fov: number; calm: boolean;
  /** Path Guppy jumping out in Folk Valley. */
  scares: boolean;
}
export const UI_DEFAULTS: UiSettings = {
  uiScale: 1, subtitles: true, subtitleSize: 1, colourSafe: false, shake: 1, minimap: true, nameplates: true,
  fps: false, sensitivity: 1, invertY: false, touch: 'auto', holdHints: true, fov: 62, scares: true,
  calm: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
};
const KEY = 'borpse-rpg-ui';
function load(): UiSettings {
  try {
    return { ...UI_DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<UiSettings>) };
  } catch {
    return { ...UI_DEFAULTS };
  }
}
/** Live object; read it any time. Change it through `setSetting`. */
export const settings: UiSettings = load();
const subs = new Set<() => void>();
export function onSettings(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; }
export function setSetting<K extends keyof UiSettings>(k: K, v: UiSettings[K]) {
  settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage blocked */ }
  for (const f of subs) f();
}
export const coarse = () => settings.touch === 'on' || (settings.touch === 'auto' && typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);

/** Root font size: every UI length is in rem, so this is the whole scaling story. 16px at 1280x720, ~41px at 4K. */
export function applyScale() {
  const w = innerWidth, h = innerHeight, land = w >= h;
  const fit = land ? Math.min(w / 80, h / 45) : w / 34;
  const px = Math.max(land ? 10.5 : 11, 16 * Math.pow(fit / 16, 0.86)) * settings.uiScale;
  document.documentElement.style.fontSize = `${px.toFixed(2)}px`;
}
/** Fonts ship with the game, so the look survives offline; Google's copies are only a head start. */
export function loadFonts() {
  if (typeof FontFace === 'undefined') return;
  const f: [string, string, FontFaceDescriptors][] = [
    ['Bowlby One', 'bowlby', {}], ['Oswald', 'oswald', { weight: '200 700' }], ['Zilla Slab', 'zilla', { weight: '500' }], ['Zilla Slab', 'zilla-bold', { weight: '700' }],
    ['Zilla Slab', 'zilla-italic', { weight: '500', style: 'italic' }], ['DM Sans', 'dmsans', { weight: '100 1000' }], ['DM Mono', 'dmmono', { weight: '500' }],
  ];
  for (const [fam, file, d] of f) {
    const face = new FontFace(fam, `url(rpg/ui/fonts/${file}.woff2)`, { display: 'swap', ...d });
    face.load().then((x) => document.fonts.add(x)).catch(() => undefined);
  }
}
