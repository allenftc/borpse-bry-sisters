import { rng } from './b';

/** One shared sheet for everything printed or woven: posters, banners, shop signs, carpets. */
const SIZE = 2048;
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
type UV = [number, number, number, number];
export const PRINT: Record<string, { uv: UV; aspect: number }> = {};
const jobs: { x: number; y: number; w: number; h: number; draw: Draw }[] = [];
let sx = 0, sy = 0, sh = 0;
function add(name: string, w: number, h: number, draw: Draw) {
  if (sx + w > SIZE) { sx = 0; sy += sh; sh = 0; }
  const P = 3;
  PRINT[name] = { uv: [(sx + P) / SIZE, 1 - (sy + h - P) / SIZE, (sx + w - P) / SIZE, 1 - (sy + P) / SIZE], aspect: w / h };
  jobs.push({ x: sx, y: sy, w, h, draw });
  sx += w; sh = Math.max(sh, h);
  if (sy + sh > SIZE) throw new Error('print sheet full at ' + name);
}

/* ───────── pictures ───────── */
const SERIF = 'Georgia, "Times New Roman", serif';
function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, max: number, font = SERIF, weight = 'bold') {
  let k = size;
  do { c.font = `${weight} ${k}px ${font}`; k -= 2; } while (c.measureText(s).width > max && k > 8);
  c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(s, x, y);
}
/** His Majesty. Any resemblance to a certain hungry man in an orange coat is treason to mention. */
function king(c: CanvasRenderingContext2D, x: number, y: number, r: number, o: { crown?: boolean; line?: string; face?: string; hair?: string; coat?: string } = {}) {
  const face = o.face ?? '#f0b98d', hair = o.hair ?? '#1d1614', coat = o.coat ?? '#ee7a16';
  const e = (ax: number, ay: number, rx: number, ry: number, col: string, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x + ax * r, y + ay * r, rx * r, ry * r, rot, 0, 7); c.fill(); };
  c.fillStyle = coat; c.beginPath(); c.ellipse(x, y + r * 1.95, r * 1.45, r * 1.05, 0, Math.PI, 0); c.fill();
  e(-0.98, 0.1, 0.16, 0.24, face); e(0.98, 0.1, 0.16, 0.24, face);
  e(0, -0.1, 1.02, 1.0, hair);
  c.fillStyle = hair; c.beginPath();
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; const rr = r * (i % 2 ? 1.15 : 1.0); c.lineTo(x + Math.cos(a) * rr, y - r * 0.1 + Math.sin(a) * rr); }
  c.fill();
  e(0, 0.18, 0.95, 0.9, face);
  e(-0.55, 0.45, 0.24, 0.2, '#e89a78'); e(0.55, 0.45, 0.24, 0.2, '#e89a78');
  c.strokeStyle = '#241a16'; c.lineCap = 'round';
  c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(x - r * 0.56, y - r * 0.22); c.quadraticCurveTo(x - r * 0.36, y - r * 0.34, x - r * 0.16, y - r * 0.2); c.stroke();
  c.beginPath(); c.moveTo(x + r * 0.16, y - r * 0.26); c.quadraticCurveTo(x + r * 0.38, y - r * 0.44, x + r * 0.58, y - r * 0.28); c.stroke();
  c.lineWidth = r * 0.08;
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.36, y + r * 0.12, r * 0.15, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); e(s * 0.36, 0.06, 0.07, 0.07, '#241a16'); }
  c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y + r * 0.28, r * 0.1, 0.2, Math.PI - 0.2); c.stroke();
  c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(x - r * 0.3, y + r * 0.58); c.quadraticCurveTo(x + r * 0.1, y + r * 0.78, x + r * 0.38, y + r * 0.5); c.stroke();
  c.fillStyle = '#c95708'; c.beginPath(); c.moveTo(x, y + r * 1.2); c.lineTo(x - r * 0.42, y + r * 0.98); c.lineTo(x - r * 0.42, y + r * 1.42); c.lineTo(x + r * 0.42, y + r * 0.98); c.lineTo(x + r * 0.42, y + r * 1.42); c.fill();
  if (o.crown !== false) {
    c.fillStyle = '#e9b63a'; c.strokeStyle = '#7c5410'; c.lineWidth = r * 0.04; c.beginPath();
    const t = y - r * 0.78;
    c.moveTo(x - r * 0.72, t); c.lineTo(x - r * 0.84, t - r * 0.72);
    for (const [px, py] of [[-0.45, -0.34], [-0.28, -0.82], [0, -0.36], [0.28, -0.82], [0.45, -0.34], [0.84, -0.72]]) c.lineTo(x + px * r, t + py * r);
    c.lineTo(x + r * 0.72, t); c.closePath(); c.fill(); c.stroke();
    for (const s of [-0.4, 0, 0.4]) e(s, -0.94, 0.08, 0.08, s ? '#b32619' : '#2f7f4a');
  }
}
function skewer(c: CanvasRenderingContext2D, x: number, y0: number, y1: number, w: number, gold = '#e9b63a') {
  c.strokeStyle = gold; c.lineCap = 'round'; c.lineWidth = w * 0.14; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
  const L = y1 - y0, n = 7, k = (L * 0.72) / n, cols = ['#7b3d1c', '#c73a22', '#8a471f', '#e7d9c0', '#8a471f', '#4f8a35', '#7b3d1c'];
  for (let i = 0; i < n; i++) { c.fillStyle = cols[i]; c.beginPath(); c.ellipse(x, y0 + L * 0.13 + k * (i + 0.5), w * (0.5 - (i % 2) * 0.07), k * 0.47, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,230,190,.22)'; c.beginPath(); c.ellipse(x - w * 0.14, y0 + L * 0.13 + k * (i + 0.35), w * 0.18, k * 0.14, 0, 0, 7); c.fill(); }
}
function fork(c: CanvasRenderingContext2D, x: number, y: number, h: number, col: string) {
  c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = h * 0.05;
  c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + h * 0.35); c.stroke();
  for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(x, y + h * 0.4); c.quadraticCurveTo(x + s * h * 0.12, y + h * 0.35, x + s * h * 0.12, y); c.stroke(); }
}
/** Paper: grain, folds, torn corners and sun fade. */
function worn(c: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const r = rng(seed);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '40,24,10' : '255,240,210'},${r() * 0.1})`; c.fillRect(r() * w, r() * h, r() * 26, 1 + r() * 2); }
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,235,200,.16)'); g.addColorStop(1, 'rgba(60,30,8,.22)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(40,20,8,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2 + 3); c.moveTo(w / 2, 0); c.lineTo(w / 2 - 2, h); c.stroke();
}
function poster(name: string, bg: string, head: string, foot: string, draw: Draw, seed: number) {
  add(name, 256, 384, (c, w, h) => {
    c.fillStyle = '#ecd9b4'; c.fillRect(0, 0, w, h);
    c.fillStyle = bg; c.fillRect(12, 12, w - 24, h - 24);
    c.strokeStyle = '#f6dca2'; c.lineWidth = 3; c.strokeRect(19, 19, w - 38, h - 38);
    draw(c, w, h);
    text(c, head, w / 2, 46, 34, '#fff0cf', w - 54);
    text(c, foot, w / 2, h - 42, 26, '#fff0cf', w - 50);
    worn(c, w, h, seed);
  });
}
const rays = (c: CanvasRenderingContext2D, w: number, h: number, y: number, a: string) => { c.save(); c.beginPath(); c.rect(20, 20, w - 40, h - 40); c.clip(); c.fillStyle = a; for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.283; c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w / 2 + Math.cos(t) * 500, y + Math.sin(t) * 500); c.lineTo(w / 2 + Math.cos(t + 0.2) * 500, y + Math.sin(t + 0.2) * 500); c.fill(); } c.restore(); };
poster('p_king', '#d9650f', 'LONG LIVE', 'THE KEBAB KING', (c, w, h) => { rays(c, w, h, 190, 'rgba(255,190,80,.35)'); king(c, w / 2, 190, 62); }, 1);
poster('p_hungry', '#8f2a12', 'HE IS HUNGRY', 'SO YOU SERVE', (c, w, h) => { rays(c, w, h, 200, 'rgba(240,120,30,.35)'); king(c, w / 2, 190, 56); fork(c, 46, 120, 190, '#f2c65a'); skewer(c, w - 46, 110, 320, 40); }, 2);
poster('p_seen', '#26303f', 'SEEN A PIG?', 'TELL A GUARD', (c, w) => { c.fillStyle = '#f2a9a0'; c.beginPath(); c.ellipse(w / 2, 200, 74, 68, 0, 0, 7); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2 + s * 30, 145); c.lineTo(w / 2 + s * 78, 112); c.lineTo(w / 2 + s * 68, 176); c.fill(); } c.fillStyle = '#d97d76'; c.beginPath(); c.ellipse(w / 2, 214, 30, 22, 0, 0, 7); c.fill(); c.fillStyle = '#4a2320'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * 11, 214, 5, 8, 0, 0, 7); c.fill(); c.beginPath(); c.arc(w / 2 + s * 34, 184, 7, 0, 7); c.fill(); } c.fillStyle = '#b3201c'; c.beginPath(); c.moveTo(w / 2 - 66, 262); c.lineTo(w / 2 + 66, 262); c.lineTo(w / 2, 316); c.fill(); }, 3);
poster('p_tofu', '#39502b', 'NO TOFU', 'BY ORDER', (c, w) => { c.fillStyle = '#f3ecd9'; c.fillRect(w / 2 - 52, 150, 104, 84); c.fillStyle = '#d8cfb6'; c.beginPath(); c.moveTo(w / 2 + 52, 150); c.lineTo(w / 2 + 74, 134); c.lineTo(w / 2 + 74, 216); c.lineTo(w / 2 + 52, 234); c.fill(); c.strokeStyle = '#c8301c'; c.lineWidth = 15; c.beginPath(); c.arc(w / 2 + 8, 190, 88, 0, 7); c.moveTo(w / 2 - 54, 128); c.lineTo(w / 2 + 70, 252); c.stroke(); }, 4);
poster('p_face', '#c2871c', 'NOT A CHEF', 'DO NOT ASK', (c, w, h) => { rays(c, w, h, 196, 'rgba(255,225,140,.3)'); king(c, w / 2, 196, 60); c.fillStyle = '#16110f'; c.font = 'bold 22px ' + SERIF; c.textAlign = 'center'; c.fillText('(any likeness is', w / 2, 306); c.fillText('a coincidence)', w / 2, 326); }, 5);
poster('p_resist', '#ddd0a8', '', '', (c, w) => { c.fillStyle = '#4c6b25'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w / 2 + (i - 1) * 56, 170 + (i % 2) * -30, 34, 0, 7); c.fill(); } text(c, 'CHICKPEAS', w / 2, 250, 34, '#33430f', 200, 'Impact, sans-serif', ''); text(c, 'OF THE WORLD', w / 2, 290, 28, '#33430f', 200, 'Impact, sans-serif', ''); text(c, 'unite (quietly)', w / 2, 326, 20, '#33430f', 200, SERIF, 'italic'); }, 6);
poster('p_lift', '#14695f', 'LUNCH IS', 'EVERY HOUR', (c, w) => { c.fillStyle = '#f0e0b6'; c.beginPath(); c.arc(w / 2, 190, 78, 0, 7); c.fill(); c.strokeStyle = '#3b2413'; c.lineWidth = 7; c.beginPath(); c.moveTo(w / 2, 190); c.lineTo(w / 2, 130); c.moveTo(w / 2, 190); c.lineTo(w / 2 + 40, 206); c.stroke(); for (let i = 0; i < 12; i++) fork(c, w / 2 + Math.sin(i * 0.5236) * 64, 190 - Math.cos(i * 0.5236) * 64 - 10, 20, '#a3541c'); }, 7);
poster('p_lost', '#6c5a42', 'LOST', 'ONE CAMEL', (c, w) => { c.fillStyle = '#d6a765'; c.beginPath(); c.ellipse(w / 2, 220, 66, 34, 0, 0, 7); c.ellipse(w / 2 - 18, 186, 22, 26, 0, 0, 7); c.ellipse(w / 2 + 26, 188, 20, 24, 0, 0, 7); c.fill(); c.lineWidth = 13; c.strokeStyle = '#d6a765'; c.beginPath(); c.moveTo(w / 2 + 58, 214); c.quadraticCurveTo(w / 2 + 92, 210, w / 2 + 84, 160); c.stroke(); c.beginPath(); c.ellipse(w / 2 + 92, 152, 20, 12, 0.2, 0, 7); c.fill(); for (const s of [-40, -20, 24, 44]) c.fillRect(w / 2 + s - 5, 240, 10, 62); }, 8);

/** Hanging banner, 256 × 768, cut to a swallowtail by the geometry. */
function banner(name: string, bg: string, edge: string, draw: Draw) {
  add(name, 256, 768, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    const r = rng(name.length * 7);
    for (let x = 0; x < w; x += 3) { c.fillStyle = `rgba(0,0,0,${0.03 + 0.05 * r()})`; c.fillRect(x, 0, 1, h); }
    c.fillStyle = edge; c.fillRect(0, 0, 16, h); c.fillRect(w - 16, 0, 16, h); c.fillRect(0, 0, w, 26);
    for (let y = 34; y < h; y += 26) { c.beginPath(); c.arc(30, y, 5, 0, 7); c.arc(w - 30, y, 5, 0, 7); c.fill(); }
    draw(c, w, h);
  });
}
banner('b_king', '#d8610d', '#efbf4b', (c, w) => { skewer(c, w / 2 - 62, 360, 640, 44); skewer(c, w / 2 + 62, 360, 640, 44); fork(c, w / 2, 380, 250, '#f4cf6a'); c.fillStyle = '#b84a06'; c.beginPath(); c.arc(w / 2, 200, 98, 0, 7); c.fill(); king(c, w / 2, 212, 62); });
banner('b_kebab', '#8f1f12', '#efbf4b', (c, w) => { skewer(c, w / 2, 70, 690, 104); });
banner('b_free', '#b3201f', '#f5ead2', (c, w) => {
  // the sisters' mark: a snout over a knotted neckerchief
  c.fillStyle = '#f5ead2'; c.beginPath(); c.arc(w / 2, 220, 96, 0, 7); c.fill();
  c.fillStyle = '#eda29a'; c.beginPath(); c.ellipse(w / 2, 226, 62, 46, 0, 0, 7); c.fill();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2 + s * 34, 176); c.lineTo(w / 2 + s * 78, 138); c.lineTo(w / 2 + s * 74, 208); c.fill(); }
  c.fillStyle = '#5b2a26'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * 22, 226, 10, 17, 0, 0, 7); c.fill(); }
  c.fillStyle = '#f5ead2'; c.beginPath(); c.moveTo(w / 2 - 92, 360); c.quadraticCurveTo(w / 2, 400, w / 2 + 92, 360); c.lineTo(w / 2 + 14, 440); c.lineTo(w / 2 + 50, 560); c.lineTo(w / 2, 470); c.lineTo(w / 2 - 50, 560); c.lineTo(w / 2 - 14, 440); c.fill();
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w / 2 + (i - 1) * 50, 640, 15, 0, 7); c.fill(); }
});

/* ───────── carpets: three knotted patterns, tinted per piece ───────── */
function carpet(name: string, w: number, h: number, pal: string[], seed: number) {
  add(name, w, h, (c) => {
    const [bg, a, b, d, e] = pal;
    const r = rng(seed);
    c.fillStyle = a; c.fillRect(0, 0, w, h);
    c.fillStyle = '#eadfc4'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
    c.fillStyle = bg; c.fillRect(20, 24, w - 40, h - 48);
    c.strokeStyle = d; c.lineWidth = 5; c.strokeRect(26, 30, w - 52, h - 60); c.strokeRect(54, 58, w - 108, h - 116);
    const dia = (x: number, y: number, s: number, col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.75, y); c.lineTo(x, y + s); c.lineTo(x - s * 0.75, y); c.fill(); };
    for (let x = 40; x < w - 30; x += 21) for (const y of [44, h - 44]) dia(x, y, 9, (x / 21) & 1 ? b : e);
    for (let y = 64; y < h - 50; y += 21) for (const x of [40, w - 40]) dia(x, y, 9, (y / 21) & 1 ? b : e);
    const n = Math.max(1, Math.round(h / w * 1.4));
    for (let i = 0; i < n; i++) {
      const y = h * ((i + 0.5) / n) * 0.78 + h * 0.11, s = (w - 120) * 0.62;
      for (let k = 6; k > 0; k--) dia(w / 2, y, (s * k) / 6, [a, d, b, e, a, d][k - 1]);
      for (let t = 0; t < 8; t++) { const A = (t / 8) * 6.283; dia(w / 2 + Math.cos(A) * s * 0.9, y + Math.sin(A) * s * 0.95, 11, e); }
    }
    for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.07})`; c.fillRect(0, y, w, 1); }
  });
}
carpet('c_red', 256, 448, ['#7a1a1a', '#3a1420', '#d79a3a', '#e8d3a0', '#2b4a63'], 1);
carpet('c_blue', 256, 448, ['#1f3a5c', '#14233a', '#c8502c', '#e3cf9c', '#7f1f22'], 2);
carpet('c_ochre', 256, 448, ['#b8772a', '#5a2414', '#25504a', '#f0dcae', '#8c2418'], 3);
carpet('c_long', 192, 768, ['#93201d', '#35121c', '#dba13c', '#efdcae', '#224556'], 4);

/** Deep blue and turquoise star tiles, plain bands and a gold border, for flat decoration. */
add('m_medal', 320, 320, (c, px) => {
  const w = 512;
  c.scale(px / w, px / w);
  const q = w / 2;
  c.fillStyle = '#d9c8a2'; c.fillRect(0, 0, w, w);
  const star = (r: number, n: number, k: number, col: string, rot = 0) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * 6.2832 + rot, R = i % 2 ? r * k : r; c.lineTo(q + Math.cos(a) * R, q + Math.sin(a) * R); } c.fill(); };
  const disc = (r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(q, q, r, 0, 7); c.fill(); };
  disc(252, '#8a3318'); disc(240, '#e9d6a8'); disc(226, '#1d4f63'); star(222, 16, 0.72, '#e7c566'); star(196, 16, 0.74, '#c1571d'); disc(146, '#efe2c0'); star(142, 12, 0.66, '#1f6a6c'); disc(92, '#8a2015'); 
  for (let i = 0; i < 4; i++) { c.save(); c.translate(q, q); c.rotate((i * Math.PI) / 4); skewer(c, 0, -84, 84, 26); c.restore(); }
  c.strokeStyle = 'rgba(40,30,20,.32)'; c.lineWidth = 1.2;
  for (let i = 0; i < w; i += 11) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
});

/* ───────── painted signs ───────── */
function sign(name: string, line: string, sub: string, bg: string, fg: string) {
  add(name, 512, 128, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    const r = rng(name.length * 31 + line.length);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.12})`; c.fillRect(0, r() * h, w, 1 + r() * 2); }
    c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(9, 9, w - 18, h - 18);
    text(c, line, w / 2, sub ? 50 : h / 2 + 2, 54, fg, w - 50);
    if (sub) text(c, sub, w / 2, 97, 26, fg, w - 60, SERIF, 'italic');
  });
}
export const SIGNS: [string, string, string, string, string][] = [
  ['s_gate', 'KEBAB KINGDOM', 'Abandon diet, all ye who enter', '#3a1d0e', '#f2c65a'],
  ['s_phil', 'FALAFEL PHIL', 'definitely just falafel', '#4b5f22', '#f5e6b8'],
  ['s_tzatziki', 'TZATZIKI & DAUGHTERS', 'sauces · gear · discretion', '#e9e4d2', '#1f5876'],
  ['s_bazaar', 'GRAND BAZAAR', 'no refunds, no regrets', '#7a1a14', '#f3cf7a'],
  ['s_baba', 'BABA GANOUSH', 'spices for the patient', '#4a2353', '#f0d48a'],
  ['s_spice', 'THE SPICE SQUARE', '', '#8a3a12', '#f7dfa0'],
  ['s_bread', 'DAILY BREAD', 'hourly, actually', '#6b4420', '#f8e6bd'],
  ['s_carpet', 'FLYING CARPETS', 'flight not guaranteed', '#1f3b5b', '#efd18a'],
  ['s_tea', 'THE LONG STEEP', 'tea house since lunch', '#2c5147', '#f1e2b3'],
  ['s_baths', 'ROYAL MARINADE BATHS', 'soak 24 hours for best results', '#1c5a66', '#f3e7c4'],
  ['s_foundry', 'TANDOOR FOUNDRY', 'caution: everything', '#26211e', '#f08a2c'],
  ['s_barracks', 'SKEWER GUARD', 'point end outwards', '#232a36', '#e9b85a'],
  ['s_lamps', 'LAMPS. ONLY LAMPS.', 'the genie is at lunch', '#3a2b57', '#f3cf7a'],
  ['s_pots', 'POTS & REGRETS', 'you break it, you eat off it', '#8d4a26', '#fbe9c8'],
  ['s_olive', 'OLIVES', 'a pit in every one', '#3d4a1c', '#f0e4b5'],
  ['s_camel', 'NO CAMELS TODAY', 'they know what they did', '#5c4325', '#f5e2b2'],
  ['s_road', 'KEBAB KINGDOM ↑', 'Farm ↓  ·  Hope ↓', '#4c3420', '#f0ddae'],
  ['s_toll', 'TOLL: ONE SNACK', 'the King thanks you', '#a8480e', '#fff0cf'],
  ['s_palace', 'PALACE', 'wipe your feet, then your mouth', '#d8a23a', '#3a1d0e'],
  ['s_laundry', 'AIRING CUPBOARD', 'nothing behind this curtain', '#6d6356', '#f2e8d0'],
  ['s_inn', 'THE KNEELING CAMEL', 'beds · stables · no camels', '#2d3f2a', '#efd79a'],
  ['s_free', 'UNDER NEW MANAGEMENT', 'the sisters say hi', '#b3201f', '#f5ead2'],
  ['s_garlic', 'GARLIC SAUCE FOUNTAIN', 'do not swim · do not ask why', '#efe8d6', '#7a3a14'],
  ['s_meat', 'THE KING\'S BUTCHER', 'you will be billed for looking', '#7d1d16', '#f8e2c0'],
];
for (const s of SIGNS) sign(...s);

export function printSheet(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const el = document.createElement('canvas');
  el.width = el.height = SIZE;
  const c = el.getContext('2d')!;
  for (const j of jobs) { c.save(); c.translate(j.x, j.y); c.beginPath(); c.rect(0, 0, j.w, j.h); c.clip(); j.draw(c, j.w, j.h); c.restore(); }
  return el;
}
