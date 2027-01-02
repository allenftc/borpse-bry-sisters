import * as THREE from 'three';

/**
 * Static world collision: terrain height plus cylinders, yaw-rotated boxes and ramps in a spatial hash.
 * Tops of boxes and ramps are walkable. Bodies are vertical cylinders.
 */
export interface Collider {
  kind: 'cyl' | 'box' | 'ramp';
  x: number; z: number;
  /** Bottom and top. */
  y0: number; y1: number;
  r: number;
  /** Half sizes and yaw for boxes/ramps. A ramp rises from y0 at local -Z to y1 at local +Z. */
  hx: number; hz: number; yaw: number;
  sin: number; cos: number;
  enabled: boolean;
  /** Camera and projectiles pass through (fences, foliage). */
  soft: boolean;
  tag: string;
  stamp: number;
}
export interface MoveResult { grounded: boolean; wall: THREE.Vector3 | null; ground: Collider | null }
type Opts = { soft?: boolean; tag?: string };

const CELL = 12;
const STEP = 0.55;

export class Physics {
  heightAt: (x: number, z: number) => number = () => 0;
  private grid = new Map<number, Collider[]>();
  private stamp = 1;
  private found: Collider[] = [];

  private key(cx: number, cz: number) {
    return (cx + 5000) * 10007 + (cz + 5000);
  }
  private insert(c: Collider) {
    const e = c.kind === 'cyl' ? c.r : Math.hypot(c.hx, c.hz);
    const x0 = Math.floor((c.x - e) / CELL), x1 = Math.floor((c.x + e) / CELL);
    const z0 = Math.floor((c.z - e) / CELL), z1 = Math.floor((c.z + e) / CELL);
    for (let i = x0; i <= x1; i++)
      for (let j = z0; j <= z1; j++) {
        const k = this.key(i, j);
        const l = this.grid.get(k);
        if (l) l.push(c);
        else this.grid.set(k, [c]);
      }
    return c;
  }
  addCylinder(x: number, z: number, r: number, y0: number, y1: number, o: Opts = {}): Collider {
    return this.insert({ kind: 'cyl', x, z, y0, y1, r, hx: 0, hz: 0, yaw: 0, sin: 0, cos: 1, enabled: true, soft: !!o.soft, tag: o.tag ?? '', stamp: 0 });
  }
  /** hx/hz are HALF sizes. */
  addBox(x: number, z: number, hx: number, hz: number, yaw: number, y0: number, y1: number, o: Opts = {}): Collider {
    return this.insert({ kind: 'box', x, z, y0, y1, r: 0, hx, hz, yaw, sin: Math.sin(yaw), cos: Math.cos(yaw), enabled: true, soft: !!o.soft, tag: o.tag ?? '', stamp: 0 });
  }
  addRamp(x: number, z: number, hx: number, hz: number, yaw: number, y0: number, y1: number, o: Opts = {}): Collider {
    return this.insert({ kind: 'ramp', x, z, y0, y1, r: 0, hx, hz, yaw, sin: Math.sin(yaw), cos: Math.cos(yaw), enabled: true, soft: !!o.soft, tag: o.tag ?? '', stamp: 0 });
  }
  remove(c: Collider) {
    const e = c.kind === 'cyl' ? c.r : Math.hypot(c.hx, c.hz);
    for (let i = Math.floor((c.x - e) / CELL); i <= Math.floor((c.x + e) / CELL); i++)
      for (let j = Math.floor((c.z - e) / CELL); j <= Math.floor((c.z + e) / CELL); j++) {
        const l = this.grid.get(this.key(i, j)), q = l ? l.indexOf(c) : -1;
        if (q >= 0) l!.splice(q, 1);
      }
  }
  /** Colliders whose cells touch the circle. The array is reused: don't keep it. */
  near(x: number, z: number, r: number): Collider[] {
    const s = ++this.stamp;
    const out = this.found;
    out.length = 0;
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let i = x0; i <= x1; i++)
      for (let j = z0; j <= z1; j++) {
        const l = this.grid.get(this.key(i, j));
        if (l) for (const c of l) if (c.stamp !== s && c.enabled) { c.stamp = s; out.push(c); }
      }
    return out;
  }
  /** Top surface of a collider at a point, or null when the point is outside its footprint (grown by pad). */
  private topAt(c: Collider, x: number, z: number, pad: number): number | null {
    const dx = x - c.x, dz = z - c.z;
    if (c.kind === 'cyl') return dx * dx + dz * dz <= (c.r + pad) * (c.r + pad) ? c.y1 : null;
    const lx = dx * c.cos - dz * c.sin;
    const lz = dx * c.sin + dz * c.cos;
    if (Math.abs(lx) > c.hx + pad || Math.abs(lz) > c.hz + pad) return null;
    if (c.kind === 'box') return c.y1;
    return c.y0 + (c.y1 - c.y0) * THREE.MathUtils.clamp((lz + c.hz) / (2 * c.hz), 0, 1);
  }
  /** Highest walkable surface at or below `y + STEP`. */
  floorAt(x: number, z: number, y: number, pad = 0.15): { y: number; c: Collider | null } {
    let best = this.heightAt(x, z);
    let bc: Collider | null = null;
    for (const c of this.near(x, z, 1)) {
      const t = this.topAt(c, x, z, pad);
      if (t !== null && t <= y + STEP && t > best) { best = t; bc = c; }
    }
    return { y: best, c: bc };
  }
  /**
   * Move a body: applies `vel * dt`, slides along walls, steps up small ledges, lands on floors.
   * Gravity is the caller's job (add to vel.y first). `vel` is corrected on contact.
   */
  move(pos: THREE.Vector3, vel: THREE.Vector3, radius: number, height: number, dt: number, wasGrounded: boolean): MoveResult {
    let wall: THREE.Vector3 | null = null;
    const dist = Math.hypot(vel.x, vel.z) * dt;
    const steps = Math.max(1, Math.ceil(dist / (radius * 0.7)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      pos.x += vel.x * h;
      pos.z += vel.z * h;
      for (const c of this.near(pos.x, pos.z, radius + 0.5)) {
        if (pos.y + height < c.y0) continue;
        const dx = pos.x - c.x, dz = pos.z - c.z;
        let nx = 0, nz = 0, pen = 0;
        if (c.kind === 'cyl') {
          if (pos.y >= c.y1 - STEP) continue;
          const d = Math.hypot(dx, dz);
          pen = c.r + radius - d;
          if (pen <= 0) continue;
          nx = d > 1e-5 ? dx / d : 1;
          nz = d > 1e-5 ? dz / d : 0;
        } else {
          const lx = dx * c.cos - dz * c.sin;
          const lz = dx * c.sin + dz * c.cos;
          const top = c.kind === 'box' ? c.y1 : c.y0 + (c.y1 - c.y0) * THREE.MathUtils.clamp((lz + c.hz) / (2 * c.hz), 0, 1);
          if (pos.y >= top - STEP) continue;
          const qx = THREE.MathUtils.clamp(lx, -c.hx, c.hx), qz = THREE.MathUtils.clamp(lz, -c.hz, c.hz);
          let ox = lx - qx, oz = lz - qz;
          const d = Math.hypot(ox, oz);
          if (d > 1e-5) {
            pen = radius - d;
            if (pen <= 0) continue;
            ox /= d; oz /= d;
          } else {
            const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
            if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; pen = px + radius; }
            else { ox = 0; oz = Math.sign(lz) || 1; pen = pz + radius; }
          }
          nx = ox * c.cos + oz * c.sin;
          nz = -ox * c.sin + oz * c.cos;
        }
        pos.x += nx * pen;
        pos.z += nz * pen;
        const vn = vel.x * nx + vel.z * nz;
        if (vn < 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
        wall = wall ?? new THREE.Vector3();
        wall.set(nx, 0, nz);
      }
    }
    // ceilings
    const ny = pos.y + vel.y * dt;
    if (vel.y > 0)
      for (const c of this.near(pos.x, pos.z, 1))
        if (c.y0 > pos.y + height * 0.5 && ny + height > c.y0 && this.topAt(c, pos.x, pos.z, 0) !== null) { vel.y = 0; break; }
    pos.y += vel.y * dt;
    const f = this.floorAt(pos.x, pos.z, Math.max(pos.y, pos.y - vel.y * dt));
    let grounded = false;
    if (pos.y <= f.y || (wasGrounded && vel.y <= 0.01 && pos.y - f.y < STEP)) {
      pos.y = f.y;
      if (vel.y < 0) vel.y = 0;
      grounded = true;
    }
    return { grounded, wall, ground: f.c };
  }
  /** Ray against terrain and solid colliders. Returns the distance, or `max` if nothing is hit. */
  raycast(o: THREE.Vector3, d: THREE.Vector3, max: number, hitSoft = false): number {
    let best = max;
    const n = Math.ceil(max / CELL);
    const mx = o.x + d.x * max * 0.5, mz = o.z + d.z * max * 0.5;
    const cand = max < 40 ? [...this.near(mx, mz, max * 0.5 + 2)] : [];
    if (!cand.length && max >= 40) {
      const seen = new Set<Collider>();
      for (let i = 0; i <= n; i++) for (const c of this.near(o.x + d.x * i * CELL, o.z + d.z * i * CELL, CELL)) seen.add(c);
      cand.push(...seen);
    }
    for (const c of cand) {
      if (c.soft && !hitSoft) continue;
      const t = this.rayOne(c, o, d, best);
      if (t < best) best = t;
    }
    // terrain march
    const st = 0.5;
    let prev = 0;
    for (let t = st; t < best + st; t += Math.max(st, t * 0.03)) {
      const tt = Math.min(t, best);
      if (o.y + d.y * tt < this.heightAt(o.x + d.x * tt, o.z + d.z * tt)) {
        let a = prev, b = tt;
        for (let i = 0; i < 7; i++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m < this.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m;
          else a = m;
        }
        return Math.min(best, b);
      }
      prev = tt;
      if (tt >= best) break;
    }
    return best;
  }
  private rayOne(c: Collider, o: THREE.Vector3, d: THREE.Vector3, max: number): number {
    let t0 = 0, t1 = max;
    if (Math.abs(d.y) > 1e-6) {
      const a = (c.y0 - o.y) / d.y, b = (c.y1 - o.y) / d.y;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    } else if (o.y < c.y0 || o.y > c.y1) return max;
    const ox = o.x - c.x, oz = o.z - c.z;
    if (c.kind === 'cyl') {
      const a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, q = ox * ox + oz * oz - c.r * c.r;
      if (a < 1e-9) return q <= 0 && t0 <= t1 ? t0 : max;
      const disc = b * b - a * q;
      if (disc < 0) return max;
      const s = Math.sqrt(disc);
      t0 = Math.max(t0, (-b - s) / a);
      t1 = Math.min(t1, (-b + s) / a);
    } else {
      const lox = ox * c.cos - oz * c.sin, loz = ox * c.sin + oz * c.cos;
      const ldx = d.x * c.cos - d.z * c.sin, ldz = d.x * c.sin + d.z * c.cos;
      for (const [p, v, h] of [[lox, ldx, c.hx], [loz, ldz, c.hz]]) {
        if (Math.abs(v) < 1e-9) { if (Math.abs(p) > h) return max; continue; }
        const a = (-h - p) / v, b = (h - p) / v;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
    }
    return t0 <= t1 && t1 >= 0 ? t0 : max;
  }
  /** Clear line of sight between two points. */
  los(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const d = this.tmp.copy(b).sub(a);
    const l = d.length();
    return l < 0.01 || this.raycast(a, d.divideScalar(l), l) >= l - 0.05;
  }
  private tmp = new THREE.Vector3();
}
