import * as THREE from 'three';

/** Growable indexed vertex buffer the Builder writes into. */
export class Buf {
  n = 0;
  ni = 0;
  pos = new Float32Array(3 * 512);
  nor = new Float32Array(3 * 512);
  uv = new Float32Array(2 * 512);
  col = new Float32Array(3 * 512);
  sway = new Float32Array(512);
  idx = new Uint32Array(1024);

  private grow(v: number) {
    if (v * 3 <= this.pos.length) return;
    const cap = Math.max(v, (this.pos.length / 3) * 2);
    const g = (a: Float32Array, k: number) => { const b = new Float32Array(cap * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 3); this.uv = g(this.uv, 2); this.col = g(this.col, 3); this.sway = g(this.sway, 1);
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r: number, g: number, b: number, sway = 0): number {
    this.grow(this.n + 1);
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.nor[i * 3] = nx; this.nor[i * 3 + 1] = ny; this.nor[i * 3 + 2] = nz;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b;
    this.sway[i] = sway;
    return i;
  }
  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.idx.length) { const n = new Uint32Array(this.idx.length * 2); n.set(this.idx); this.idx = n; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }

  /** Append another buffer through a matrix (props baked in place). */
  append(o: Buf, m: THREE.Matrix4, tint: THREE.Color) {
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    const base = this.n;
    for (let i = 0; i < o.n; i++) {
      p.fromArray(o.pos, i * 3).applyMatrix4(m);
      q.fromArray(o.nor, i * 3).applyMatrix3(nm).normalize();
      this.vert(p.x, p.y, p.z, q.x, q.y, q.z, o.uv[i * 2], o.uv[i * 2 + 1], o.col[i * 3] * tint.r, o.col[i * 3 + 1] * tint.g, o.col[i * 3 + 2] * tint.b, o.sway[i]);
    }
    for (let i = 0; i < o.ni; i += 3) this.tri(base + o.idx[i], base + o.idx[i + 1], base + o.idx[i + 2]);
  }
  geometry(withSway: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, this.n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.n * 3), 3));
    if (withSway) g.setAttribute('sway', new THREE.BufferAttribute(this.sway.slice(0, this.n), 1));
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? this.idx.slice(0, this.ni) : new Uint16Array(this.idx.subarray(0, this.ni)), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
