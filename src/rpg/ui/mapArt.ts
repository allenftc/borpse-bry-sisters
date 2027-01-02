import { LAKE, REGIONS, RIDGES, RIVER, ROADS, WORLD_HALF, realmAt, realmOf, ridgeDist, type Realm } from '../core/layout';
import type { Ctx, RegionId } from '../core/types';

/** Map picture: real terrain heights, water and colliders printed onto butcher paper. Drawn a slice per frame. */
export const MAP_PX = 1280;
const N = 256;
/** Terrain is painted at half size and scaled up: a quarter of the work, no visible loss. */
const PX = MAP_PX / 2;
export const toMap = (v: number) => ((v + WORLD_HALF) / (WORLD_HALF * 2)) * MAP_PX;
export const fromMap = (v: number) => (v / MAP_PX) * WORLD_HALF * 2 - WORLD_HALF;

const TINT: Record<RegionId, [number, number, number]> = {
  farm: [158, 164, 92], folkvalley: [92, 116, 74], troutlake: [132, 158, 110], arcade: [172, 160, 134], gened: [156, 168, 124],
  kebab: [218, 184, 124], puyallup: [150, 168, 82], backrooms: [200, 186, 110], i5: [150, 150, 150], war: [170, 160, 130], wilds: [146, 154, 102],
};
interface Coll { kind: string; x: number; z: number; r: number; hx: number; hz: number; yaw: number; y0: number; y1: number; soft: boolean }

class MapArt {
  canvas: HTMLCanvasElement | null = null;
  ready = false;
  version = 0;
  private h = new Float32Array((N + 1) * (N + 1));
  private wet = new Uint8Array((N + 1) * (N + 1));
  private row = 0;
  private phase = 0;
  private img: ImageData | null = null;
  private g!: CanvasRenderingContext2D;
  /** Call every frame until `ready`; spends about `ms` per call. */
  step(c: Ctx, ms: number) {
    if (this.ready) return;
    const t0 = performance.now();
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.canvas.height = MAP_PX;
      this.g = this.canvas.getContext('2d')!;
      this.img = this.g.createImageData(PX, PX);
    }
    while (performance.now() - t0 < ms) {
      if (this.phase === 0) {
        for (let i = 0; i <= N; i++) {
          const x = (i / N) * WORLD_HALF * 2 - WORLD_HALF, z = (this.row / N) * WORLD_HALF * 2 - WORLD_HALF;
          const h = c.world.heightAt(x, z) || 0;
          const w = c.world.waterAt(x, z);
          this.h[this.row * (N + 1) + i] = h;
          this.wet[this.row * (N + 1) + i] = typeof w === 'number' && w > h ? 1 : 0;
        }
        if (++this.row > N) { this.row = 0; this.phase = 1; }
      } else if (this.phase === 1) {
        this.paintRow(this.row);
        if (++this.row >= PX) this.phase = 2;
      } else {
        const small = document.createElement('canvas');
        small.width = small.height = PX;
        small.getContext('2d')!.putImageData(this.img!, 0, 0);
        this.g.drawImage(small, 0, 0, MAP_PX, MAP_PX);
        this.img = null;
        this.vectors(c);
        this.ready = true;
        this.version++;
        return;
      }
    }
  }
  /** The picture of one place only: everything past its ridges is bare paper. */
  sheet(realm: Realm): HTMLCanvasElement {
    const id = realm === 'puyallup' || realm === 'kebab' ? realm : 'valley', have = this.sheets.get(id);
    if (have) return have;
    const cv = document.createElement('canvas');
    cv.width = cv.height = MAP_PX;
    const g = cv.getContext('2d')!;
    g.drawImage(this.canvas!, 0, 0);
    // a small mask, scaled up so its edge is soft
    const S = 320, m = document.createElement('canvas'), im = new ImageData(S, S);
    m.width = m.height = S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const wx = fromMap((x + 0.5) * 4), wz = fromMap((y + 0.5) * 4), n = hash(x, y), i = (y * S + x) * 4, other = realmAt(wx, wz) !== id, d = ridgeDist(wx, wz);
      const a = other ? 1 : Math.max(0, 1 - d / 34) * 0.55, k = 0.96 + n * 0.06;
      im.data[i] = 205 * k; im.data[i + 1] = 180 * k; im.data[i + 2] = 138 * k; im.data[i + 3] = 255 * a;
    }
    m.getContext('2d')!.putImageData(im, 0, 0);
    g.imageSmoothingQuality = 'high';
    g.drawImage(m, 0, 0, MAP_PX, MAP_PX);
    // little inked mountains along the ridge
    g.strokeStyle = 'rgba(66,46,28,.75)'; g.fillStyle = 'rgba(190,164,122,.95)'; g.lineWidth = 2; g.lineJoin = 'round';
    for (const r of RIDGES) if (id === 'valley' || r.realm === id) for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], len = Math.hypot(bx - ax, bz - az), nn = Math.ceil(len / 26);
      for (let q = 0; q < nn; q++) {
        const t = (q + 0.5) / nn, j = hash(i * 31 + q, nn), x = toMap(ax + (bx - ax) * t + (j - 0.5) * 16), y = toMap(az + (bz - az) * t + (hash(q, i) - 0.5) * 16), s = 10 + j * 8;
        g.beginPath(); g.moveTo(x - s, y + s * 0.7); g.lineTo(x - s * 0.2, y - s * 0.8); g.lineTo(x + s * 0.15, y - s * 0.35); g.lineTo(x + s * 0.4, y - s * 0.6); g.lineTo(x + s, y + s * 0.7); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.8); g.lineTo(x - s * 0.05, y - s * 0.1); g.lineTo(x - s * 0.3, y + s * 0.4); g.stroke();
      }
    }
    this.sheets.set(id, cv);
    return cv;
  }
  private sheets = new Map<Realm, HTMLCanvasElement>();
  /** All of it now, each place's sheet included: drawing one on arrival would stop the game for a tenth of a second. */
  finish(c: Ctx) { while (!this.ready) this.step(c, 50); for (const r of ['valley', 'puyallup', 'kebab'] as const) this.sheet(r); }
  private at(u: number, v: number) {
    const x = Math.min(N - 1e-4, Math.max(0, u * N)), y = Math.min(N - 1e-4, Math.max(0, v * N));
    const i = x | 0, j = y | 0, fx = x - i, fy = y - j, W = N + 1, h = this.h;
    return (h[j * W + i] * (1 - fx) + h[j * W + i + 1] * fx) * (1 - fy) + (h[(j + 1) * W + i] * (1 - fx) + h[(j + 1) * W + i + 1] * fx) * fy;
  }
  private paintRow(y: number) {
    const d = this.img!.data, v = y / PX, e = 1.1 / N;
    const wz = fromMap(y * 2);
    for (let x = 0; x < PX; x++) {
      const u = x / PX, wx = fromMap(x * 2);
      const h = this.at(u, v);
      const gx = (this.at(u + e, v) - this.at(u - e, v)) / 13.7, gz = (this.at(u, v + e) - this.at(u, v - e)) / 13.7;
      const l = 1 / Math.hypot(gx, gz, 0.55);
      const shade = 0.42 + 0.62 * Math.max(0, (gx * 0.62 + gz * 0.55 + 0.45) * l);
      // biome colour: nearest regions blended by how far inside them we are
      let r = 0, g = 0, b = 0, w = 0.35;
      const T = TINT.wilds;
      r = T[0] * w; g = T[1] * w; b = T[2] * w;
      const here = realmAt(wx, wz);
      for (const R of REGIONS) {
        if (R.x > WORLD_HALF * 2) continue;
        const q = 1 - Math.hypot(wx - R.x, wz - R.z) / (R.r * 1.35);
        if (q <= 0 || realmOf(R.id) !== here) continue;
        const k = q * q * 4, c = TINT[R.id];
        r += c[0] * k; g += c[1] * k; b += c[2] * k; w += k;
      }
      r /= w; g /= w; b /= w;
      const n = hash(x, y), n2 = hash(x >> 2, y >> 2);
      // higher ground bleaches towards bare paper, contour line every 6 m
      const hi = Math.min(1, Math.max(0, (h - 26) / 50));
      r += (226 - r) * hi; g += (206 - g) * hi; b += (168 - b) * hi;
      let k = shade * (0.95 + n * 0.08 + n2 * 0.05);
      const s = Math.hypot(gx, gz);
      const f = (h / 6) % 1, band = Math.min(0.5, s * 0.14 + 0.02);
      if (s > 0.03 && (f < band || f < 0)) k *= 0.88;
      const wet = this.wet[Math.round(v * N) * (N + 1) + Math.round(u * N)];
      if (wet) { r = 92; g = 138; b = 142; k = 0.95 + n * 0.05; }
      const edge = Math.min(u, v, 1 - u, 1 - v);
      if (edge < 0.03) k *= 0.72 + (edge / 0.03) * 0.28;
      const i = (y * PX + x) * 4;
      d[i] = r * k * 1.06; d[i + 1] = g * k * 1.01; d[i + 2] = b * k * 0.9; d[i + 3] = 255;
    }
  }
  private vectors(c: Ctx) {
    const g = this.g;
    const k = MAP_PX / (WORLD_HALF * 2);
    g.lineCap = g.lineJoin = 'round';
    const line = (pts: (readonly number[])[]) => {
      g.beginPath();
      pts.forEach((p, i) => {
        const x = toMap(p[0]), y = toMap(p[1]);
        if (!i) g.moveTo(x, y);
        else {
          const q = pts[i - 1];
          g.quadraticCurveTo(toMap(q[0]), toMap(q[1]), (toMap(q[0]) + x) / 2, (toMap(q[1]) + y) / 2);
          if (i === pts.length - 1) g.lineTo(x, y);
        }
      });
    };
    // river and lake, inked banks
    for (const [w, col] of [[RIVER.w * k + 4, 'rgba(52,70,66,.75)'], [RIVER.w * k + 1, '#6f9fa2'], [RIVER.w * k * 0.35, 'rgba(170,205,200,.55)']] as [number, string][]) {
      g.lineWidth = w; g.strokeStyle = col; line(RIVER.pts); g.stroke();
    }
    const lx = toMap(LAKE.x), ly = toMap(LAKE.z), lr = LAKE.r * k;
    const blob = (r: number) => {
      g.beginPath();
      for (let a = 0; a <= 64; a++) {
        const t = (a / 64) * Math.PI * 2, q = r * (1 + Math.sin(t * 3 + 1) * 0.05 + Math.sin(t * 5) * 0.03);
        g[a ? 'lineTo' : 'moveTo'](lx + Math.cos(t) * q, ly + Math.sin(t) * q);
      }
      g.closePath();
    };
    blob(lr + 1); g.fillStyle = '#6f9fa2'; g.fill(); g.strokeStyle = 'rgba(52,70,66,.75)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(190,218,210,.4)'; g.lineWidth = 1;
    for (const q of [0.82, 0.62, 0.4]) { blob(lr * q); g.stroke(); }
    for (const r of ROADS) {
      const w = Math.max(3, r.w * k * 1.1);
      g.lineWidth = w + 2; g.strokeStyle = 'rgba(66,46,28,.7)'; line(r.pts); g.stroke();
      g.lineWidth = w; g.strokeStyle = r.kind === 'asphalt' ? '#b9ae9b' : r.kind === 'sand' ? '#ecd5a0' : '#cfae7c'; line(r.pts); g.stroke();
      if (r.kind === 'asphalt') { g.lineWidth = 0.9; g.setLineDash([5, 5]); g.strokeStyle = 'rgba(70,55,35,.7)'; line(r.pts); g.stroke(); g.setLineDash([]); }
    }
    // buildings and trees straight from the collision world
    const grid = (c.physics as unknown as { grid?: Map<number, Coll[]> }).grid;
    if (grid) {
      const seen = new Set<Coll>();
      for (const cell of grid.values()) for (const o of cell) {
        if (seen.has(o) || Math.abs(o.x) > WORLD_HALF || Math.abs(o.z) > WORLD_HALF) continue;
        seen.add(o);
        const x = toMap(o.x), y = toMap(o.z);
        if (o.kind === 'box' && o.y1 - o.y0 > 1.2 && Math.max(o.hx, o.hz) > 1) {
          const a = Math.max(0.8, o.hx * k), b = Math.max(0.8, o.hz * k);
          g.save(); g.translate(x, y); g.rotate(-o.yaw);
          g.fillStyle = 'rgba(40,24,12,.35)'; g.fillRect(-a + 1.2, -b + 1.4, a * 2, b * 2);
          g.fillStyle = Math.min(o.hx, o.hz) > 1.6 ? '#8f4434' : '#5b4630'; g.fillRect(-a, -b, a * 2, b * 2);
          g.restore();
        } else if (o.kind === 'cyl' && o.y1 - o.y0 > 2.2 && o.r < 2.5) {
          g.fillStyle = 'rgba(36,48,26,.34)'; g.beginPath(); g.arc(x + 0.8, y + 0.9, 2.5, 0, 7); g.fill();
          g.fillStyle = 'rgba(74,98,52,.9)'; g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill();
        }
      }
    }
  }
}
function hash(x: number, y: number) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export const mapArt = new MapArt();
