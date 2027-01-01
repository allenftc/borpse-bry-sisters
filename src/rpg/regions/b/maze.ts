import { rng } from './common';

/** Deterministic Backrooms floor plan: 40 × 40 cells of 5 m, origin (2900, 2900). Loose maze with carved rooms, always fully connected. */
export const N = 40, CELL = 5, OX = 2900, OZ = 2900, CEIL = 3;
export interface Hall { id: string; i0: number; j0: number; i1: number; j1: number }
/** Inclusive cell rectangles. */
export const HALLS: Hall[] = [
  { id: 'core', i0: 16, j0: 6, i1: 23, j1: 13 },
  { id: 'entry', i0: 18, j0: 28, i1: 21, j1: 31 },
  { id: 'exit', i0: 9, j0: 8, i1: 11, j1: 11 },
  { id: 'pillars', i0: 26, j0: 18, i1: 35, j1: 25 },
  { id: 'flood', i0: 3, j0: 20, i1: 8, j1: 24 },
  { id: 'party', i0: 30, j0: 31, i1: 33, j1: 34 },
  { id: 'office', i0: 6, j0: 32, i1: 10, j1: 35 },
  { id: 'chairs', i0: 31, j0: 5, i1: 34, j1: 8 },
];
export const enum Edge { open = 0, wall = 1, door = 2 }

export class Maze {
  /** v[i + j*(N+1)]: wall on the west side of cell i,j. h[i + j*N]: wall on its north side. */
  readonly v = new Uint8Array((N + 1) * N).fill(1);
  readonly h = new Uint8Array(N * (N + 1)).fill(1);
  readonly hall = new Int8Array(N * N).fill(-1);
  constructor() {
    const r = rng(90210);
    HALLS.forEach((q, k) => { for (let j = q.j0; j <= q.j1; j++) for (let i = q.i0; i <= q.i1; i++) this.hall[i + j * N] = k; });
    // union-find over cells, halls pre-joined; then random spanning tree, then knock more out
    const up = Int32Array.from({ length: N * N }, (_, i) => i);
    const find = (a: number): number => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    const edges: [number, number, boolean, number][] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = i + j * N;
      if (i) edges.push([a, a - 1, true, i + j * (N + 1)]);
      if (j) edges.push([a, a - N, false, i + j * N]);
    }
    const same = (a: number, c: number) => this.hall[a] >= 0 && this.hall[a] === this.hall[c];
    for (const [a, c, vert, k] of edges) if (same(a, c)) { (vert ? this.v : this.h)[k] = Edge.open; up[find(a)] = find(c); }
    for (let i = edges.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [edges[i], edges[j]] = [edges[j], edges[i]]; }
    for (const [a, c, vert, k] of edges) {
      const arr = vert ? this.v : this.h;
      if (arr[k] === Edge.open) continue;
      const ha = this.hall[a], hc = this.hall[c], intoHall = ha >= 0 || hc >= 0, join = find(a) !== find(c);
      if (join) up[find(a)] = find(c);
      if (join || r() < (intoHall ? 0.16 : 0.5)) arr[k] = intoHall || r() < 0.22 ? Edge.door : Edge.open;
    }
    // the core has four proper entrances
    for (const q of [19, 20]) { this.h[q + 14 * N] = Edge.door; this.h[q + 6 * N] = Edge.door; }
    for (const q of [9, 10]) { this.v[16 + q * (N + 1)] = Edge.door; this.v[24 + q * (N + 1)] = Edge.door; }
  }
  cellOf(x: number, z: number): [number, number] { return [Math.floor((x - OX) / CELL), Math.floor((z - OZ) / CELL)]; }
  /** Can light pass from a to c (world metres, both inside)? */
  clear(ax: number, az: number, cx: number, cz: number): boolean {
    const dx = cx - ax, dz = cz - az, door = 1.1;
    const i0 = Math.min(ax, cx), i1 = Math.max(ax, cx), j0 = Math.min(az, cz), j1 = Math.max(az, cz);
    for (let g = Math.ceil((i0 - OX) / CELL); OX + g * CELL < i1; g++) {
      const t = (OX + g * CELL - ax) / dx, z = az + dz * t, j = Math.floor((z - OZ) / CELL);
      if (g < 0 || g > N || j < 0 || j >= N) return false;
      const e = this.v[g + j * (N + 1)];
      if (e === Edge.wall || (e === Edge.door && Math.abs(z - OZ - (j + 0.5) * CELL) > door)) return false;
    }
    for (let g = Math.ceil((j0 - OZ) / CELL); OZ + g * CELL < j1; g++) {
      const t = (OZ + g * CELL - az) / dz, x = ax + dx * t, i = Math.floor((x - OX) / CELL);
      if (g < 0 || g > N || i < 0 || i >= N) return false;
      const e = this.h[i + g * N];
      if (e === Edge.wall || (e === Edge.door && Math.abs(x - OX - (i + 0.5) * CELL) > door)) return false;
    }
    return true;
  }
  /** Free path exists between two world points? (4-connected through open edges) */
  connected(ax: number, az: number, cx: number, cz: number): boolean {
    const [si, sj] = this.cellOf(ax, az), [ti, tj] = this.cellOf(cx, cz), seen = new Uint8Array(N * N), q = [si + sj * N];
    seen[q[0]] = 1;
    while (q.length) {
      const a = q.pop()!, i = a % N, j = (a - i) / N;
      if (i === ti && j === tj) return true;
      const go = (e: number, n: number) => { if (e !== Edge.wall && !seen[n]) { seen[n] = 1; q.push(n); } };
      if (i) go(this.v[i + j * (N + 1)], a - 1);
      if (i < N - 1) go(this.v[i + 1 + j * (N + 1)], a + 1);
      if (j) go(this.h[i + j * N], a - N);
      if (j < N - 1) go(this.h[i + (j + 1) * N], a + N);
    }
    return false;
  }
}
