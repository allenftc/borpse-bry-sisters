/** Poster and billboard painting: the many public portraits of Allen B. Hwang. */
type C2 = CanvasRenderingContext2D;
const W = ' "Arial Black", Impact, "Helvetica Neue", sans-serif';

function fit(c: C2, text: string, x: number, y: number, maxW: number, size: number, font = W, weight = '900') {
  c.font = `${weight} ${size}px${font}`;
  const m = c.measureText(text).width;
  if (m > maxW) c.font = `${weight} ${(size * maxW) / m}px${font}`;
  c.fillText(text, x, y);
}
function rays(c: C2, w: number, h: number, cx: number, cy: number, a: string, b: string) {
  c.fillStyle = a; c.fillRect(0, 0, w, h);
  c.fillStyle = b;
  const R = w + h;
  for (let i = 0; i < 22; i += 2) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos((i / 22) * 6.283) * R, cy + Math.sin((i / 22) * 6.283) * R); c.lineTo(cx + Math.cos(((i + 1) / 22) * 6.283) * R, cy + Math.sin(((i + 1) / 22) * 6.283) * R); c.fill(); }
}
function wear(c: C2, w: number, h: number, k = 1) {
  for (let i = 0; i < 90 * k; i++) { const x = (i * 97.13) % w, y = (i * 53.71) % h; c.fillStyle = i % 3 ? 'rgba(255,250,235,.06)' : 'rgba(40,25,10,.09)'; c.fillRect(x, y, 3 + ((i * 31) % (w * 0.12)), 1 + (i % 3)); }
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.02)'); g.addColorStop(0.8, 'rgba(60,40,20,.06)'); g.addColorStop(1, 'rgba(50,35,20,.3)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}

/** Bust of Allen in flat print colours. (x, y) = chin; s = head height. */
export function allenBust(c: C2, x: number, y: number, s: number, o: { mood?: 'grin' | 'stern' | 'bite'; fork?: boolean; crown?: boolean } = {}) {
  const e = (ex: number, ey: number, rx: number, ry: number, f: string, rot = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x + ex * s, y + ey * s, rx * s, ry * s, rot, 0, 7); c.fill(); };
  const path = (f: string, p: number[][]) => { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(x + q[0] * s, y + q[1] * s) : c.moveTo(x + q[0] * s, y + q[1] * s))); c.closePath(); c.fill(); };
  c.save();
  if (o.fork) {
    c.strokeStyle = '#8b9297'; c.lineCap = 'round'; c.lineWidth = s * 0.07;
    const fx = x - 0.98 * s;
    c.beginPath(); c.moveTo(fx, y + 1.6 * s); c.lineTo(fx, y - 0.75 * s); c.stroke();
    path('#d5dade', [[-1.2, -1.15], [-0.76, -1.15], [-0.8, -0.72], [-0.98, -0.6], [-1.16, -0.72]]);
    c.lineWidth = s * 0.06; c.strokeStyle = '#d5dade';
    for (const k of [-0.19, -0.065, 0.065, 0.19]) { c.beginPath(); c.moveTo(fx + k * s, y - 1.1 * s); c.lineTo(fx + k * s, y - 1.6 * s); c.stroke(); }
  }
  // coat
  c.fillStyle = '#e8701a';
  c.beginPath(); c.moveTo(x - 1.05 * s, y + 1.9 * s); c.bezierCurveTo(x - 1.2 * s, y + 0.5 * s, x - 0.8 * s, y + 0.12 * s, x, y + 0.08 * s); c.bezierCurveTo(x + 0.8 * s, y + 0.12 * s, x + 1.2 * s, y + 0.5 * s, x + 1.05 * s, y + 1.9 * s); c.fill();
  c.strokeStyle = '#b94f0c'; c.lineWidth = s * 0.025; c.beginPath(); c.moveTo(x + 0.02 * s, y + 0.2 * s); c.lineTo(x + 0.02 * s, y + 1.9 * s); c.stroke();
  for (let i = 0; i < 4; i++) e(0.12, 0.55 + i * 0.34, 0.035, 0.035, '#fbd9a8');
  if (o.fork) e(-0.98, 0.45, 0.17, 0.14, '#eab98d');
  path('#f48a2c', [[-1, 1.9], [-1.02, 0.9], [-0.86, 0.55], [-0.72, 1.2], [-0.74, 1.9]]);
  // head
  e(0, 0.02, 0.3, 0.2, '#dba074');
  e(-0.52, -0.42, 0.1, 0.14, '#e0a67c'); e(0.52, -0.42, 0.1, 0.14, '#e0a67c');
  e(0, -0.42, 0.52, 0.5, '#efbf94'); e(0, -0.18, 0.47, 0.29, '#efbf94');
  e(-0.3, -0.22, 0.13, 0.08, 'rgba(222,120,90,.35)'); e(0.3, -0.22, 0.13, 0.08, 'rgba(222,120,90,.35)');
  // hair
  c.fillStyle = '#17130f';
  c.beginPath(); c.moveTo(x - 0.54 * s, y - 0.45 * s); c.bezierCurveTo(x - 0.62 * s, y - 1.18 * s, x + 0.62 * s, y - 1.18 * s, x + 0.54 * s, y - 0.45 * s);
  c.lineTo(x + 0.46 * s, y - 0.62 * s);
  for (let i = 0; i <= 8; i++) c.lineTo(x + (0.44 - i * 0.11) * s, y - (i % 2 ? 0.8 : 0.69) * s);
  c.lineTo(x - 0.46 * s, y - 0.62 * s); c.closePath(); c.fill();
  // brows, eyes, nose
  path('#17130f', [[-0.37, -0.56], [-0.1, -0.47], [-0.1, -0.42], [-0.37, -0.5]]); path('#17130f', [[0.37, -0.56], [0.1, -0.47], [0.1, -0.42], [0.37, -0.5]]);
  for (const k of [-1, 1]) { e(k * 0.22, -0.37, 0.085, 0.05, '#fffdf6'); e(k * 0.21, -0.37, 0.045, 0.048, '#1d120b'); e(k * 0.19, -0.39, 0.014, 0.014, '#fff'); }
  e(0, -0.24, 0.085, 0.05, '#dd9f74');
  if (o.mood === 'stern') { c.strokeStyle = '#8a3f2b'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(x - 0.15 * s, y - 0.06 * s); c.quadraticCurveTo(x, y - 0.13 * s, x + 0.15 * s, y - 0.06 * s); c.stroke(); }
  else {
    c.fillStyle = '#7d1f17'; c.beginPath(); c.moveTo(x - 0.27 * s, y - 0.15 * s); c.quadraticCurveTo(x, y - 0.1 * s, x + 0.27 * s, y - 0.15 * s); c.quadraticCurveTo(x, y + (o.mood === 'bite' ? 0.2 : 0.11) * s, x - 0.27 * s, y - 0.15 * s); c.fill();
    c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(x - 0.24 * s, y - 0.14 * s); c.quadraticCurveTo(x, y - 0.095 * s, x + 0.24 * s, y - 0.14 * s); c.quadraticCurveTo(x, y - 0.03 * s, x - 0.24 * s, y - 0.14 * s); c.fill();
  }
  if (o.crown) path('#f0b92d', [[-0.42, -0.86], [-0.46, -1.3], [-0.24, -1.08], [0, -1.38], [0.24, -1.08], [0.46, -1.3], [0.42, -0.86]]);
  // bow tie
  path('#ff9a3c', [[-0.3, 0.06], [-0.3, 0.32], [-0.03, 0.22], [-0.03, 0.16]]); path('#ff9a3c', [[0.3, 0.06], [0.3, 0.32], [0.03, 0.22], [0.03, 0.16]]); e(0, 0.19, 0.055, 0.065, '#d9660f');
  c.restore();
}

/** Wide billboard: portrait on the left, slogan on the right. */
export function billboard(line1: string, line2: string, small: string, pal: [string, string, string] = ['#f4d9a0', '#eec274', '#a5260f'], mood: 'grin' | 'stern' | 'bite' = 'grin') {
  return (c: C2, w: number, h: number) => {
    rays(c, w, h, w * 0.24, h * 0.55, pal[0], pal[1]);
    allenBust(c, w * 0.24, h * 0.6, h * 0.42, { mood, fork: true });
    c.fillStyle = pal[2]; c.textAlign = 'center'; c.textBaseline = 'middle';
    fit(c, line1, w * 0.69, h * 0.28, w * 0.54, h * 0.3);
    fit(c, line2, w * 0.69, h * 0.57, w * 0.54, h * 0.3);
    c.fillRect(w * 0.42, h * 0.76, w * 0.54, h * 0.14);
    c.fillStyle = pal[0]; fit(c, small, w * 0.69, h * 0.832, w * 0.5, h * 0.085, ' Georgia, serif', 'bold');
    c.strokeStyle = pal[2]; c.lineWidth = h * 0.018; c.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
    wear(c, w, h);
  };
}
/** Upright street poster. */
export function poster(top: string, bottom: string, pal: [string, string, string] = ['#e9c98e', '#dba95c', '#7c1710'], mood: 'grin' | 'stern' | 'bite' = 'stern', crown = false) {
  return (c: C2, w: number, h: number) => {
    rays(c, w, h, w / 2, h * 0.48, pal[0], pal[1]);
    allenBust(c, w / 2 + w * 0.05, h * 0.56, h * 0.26, { mood, fork: true, crown });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = pal[2]; c.fillRect(0, h * 0.8, w, h * 0.2);
    fit(c, top, w / 2, h * 0.1, w * 0.88, h * 0.12);
    c.fillStyle = pal[0]; fit(c, bottom, w / 2, h * 0.9, w * 0.9, h * 0.11);
    wear(c, w, h, 0.5);
  };
}
export function label(c: C2, text: string, x: number, y: number, maxW: number, size: number, color: string, font = W) { c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, text, x, y, maxW, size, font); }
