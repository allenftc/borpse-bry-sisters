import { anims, FPS, type Clip } from './data';

/** 24 animated bones as quaternions, plus the hips offset in leg lengths. */
export const NB = 24;
export interface Pose { q: Float32Array; h: Float32Array }
export const newPose = (): Pose => ({ q: new Float32Array(NB * 4), h: new Float32Array(3) });
export const copyPose = (a: Pose, b: Pose) => { a.q.set(b.q); a.h.set(b.h); };

/** Samples a clip at time t (seconds). */
export function sample(c: Clip, t: number, out: Pose) {
  const last = c.n - 1, f = c.loop && last > 0 ? (((t * FPS) % last) + last) % last : Math.min(last, Math.max(0, t * FPS));
  const a = Math.min(last, Math.floor(f)), b = Math.min(last, a + 1), k = f - a, j = 1 - k, q = c.q, oq = out.q, A = a * NB * 4, B = b * NB * 4;
  for (let i = 0; i < NB * 4; i += 4) {
    const s = q[A + i] * q[B + i] + q[A + i + 1] * q[B + i + 1] + q[A + i + 2] * q[B + i + 2] + q[A + i + 3] * q[B + i + 3] < 0 ? -k : k;
    const x = q[A + i] * j + q[B + i] * s, y = q[A + i + 1] * j + q[B + i + 1] * s, z = q[A + i + 2] * j + q[B + i + 2] * s, w = q[A + i + 3] * j + q[B + i + 3] * s;
    const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    oq[i] = x * l; oq[i + 1] = y * l; oq[i + 2] = z * l; oq[i + 3] = w * l;
  }
  for (let i = 0; i < 3; i++) out.h[i] = ((c.h[a * 3 + i] * j + c.h[b * 3 + i] * k) / 32767) * 4;
}

/** a = lerp(a, b, w), optionally weighted per bone. */
export function mix(a: Pose, b: Pose, w: number, mask?: Float32Array) {
  const p = a.q, q = b.q;
  for (let n = 0; n < NB; n++) {
    const k0 = mask ? w * mask[n] : w;
    if (k0 <= 0.0005) continue;
    const i = n * 4, k = p[i] * q[i] + p[i + 1] * q[i + 1] + p[i + 2] * q[i + 2] + p[i + 3] * q[i + 3] < 0 ? -k0 : k0, j = 1 - k0;
    const x = p[i] * j + q[i] * k, y = p[i + 1] * j + q[i + 1] * k, z = p[i + 2] * j + q[i + 2] * k, v = p[i + 3] * j + q[i + 3] * k, l = 1 / Math.sqrt(x * x + y * y + z * z + v * v);
    p[i] = x * l; p[i + 1] = y * l; p[i + 2] = z * l; p[i + 3] = v * l;
  }
  const wh = mask ? w * mask[0] : w;
  for (let i = 0; i < 3; i++) a.h[i] += (b.h[i] - a.h[i]) * wh;
}

/** Upper-body mask: arms and head fully, spine progressively. */
export function upperMask(): Float32Array {
  const m = new Float32Array(NB);
  anims.bones.forEach((b, i) => { m[i] = /^(clav|arm|fore|twist|hand|neck|head|chest)/.test(b) ? 1 : b === 'spine2' ? 0.75 : b === 'spine' ? 0.4 : 0; });
  return m;
}
