"""Tiny software renderer for checking meshes without a browser."""
import numpy as np
from numba import njit
from PIL import Image


@njit(cache=True)
def _tri(P, T, C, N, img, zb, S):
    H, W = zb.shape
    for t in range(len(T)):
        a, b, c = T[t]
        x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-12: continue
        xa = max(0, int(min(x0, x1, x2))); xb = min(W - 1, int(max(x0, x1, x2)) + 1)
        ya = max(0, int(min(y0, y1, y2))); yb = min(H - 1, int(max(y0, y1, y2)) + 1)
        for y in range(ya, yb + 1):
            for x in range(xa, xb + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / d; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / d; w = 1 - u - v
                if u < 0 or v < 0 or w < 0: continue
                z = w * z0 + u * z1 + v * z2
                if z <= zb[y, x]: continue
                zb[y, x] = z
                n = w * N[a] + u * N[b] + v * N[c]; l = np.sqrt((n * n).sum()) + 1e-9; n = n / l
                if d > 0: n = n * np.array([.6, .6, -.6])  # back face: flag by dull colour
                k = .28 + .55 * max(0., n[0] * .45 + n[1] * .55 + n[2] * .7) + .2 * max(0., -n[0] * .8 + n[2] * .3)
                col = w * C[a] + u * C[b] + v * C[c]
                if d > 0: col = col * .5 + np.array([.5, 0., .4])
                img[y, x] = col * k


def normals(v, t):
    n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def quads(f):
    f = np.asarray(f); a = f[:, [0, 1, 2]]; b = f[f[:, 3] != f[:, 0]][:, [0, 2, 3]]; return np.concatenate([a, b])


def view(parts, yaw=0, size=(360, 560), box=None, pitch=0):
    """parts: [(verts, tris, colour or (n,3) colours)]; box=(cx, cy, height)."""
    w, h = size[0] * 2, size[1] * 2; img = np.ones((h, w, 3)) * .82; zb = np.full((h, w), -1e9)
    if box is None:
        a = np.concatenate([p[0] for p in parts]); box = (0, (a[:, 1].max() + a[:, 1].min()) / 2, (a[:, 1].max() - a[:, 1].min()) * 1.06)
    c, s = np.cos(yaw), np.sin(yaw); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    cp, sp = np.cos(pitch), np.sin(pitch); R = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]) @ R
    for v, t, col in parts:
        v = np.asarray(v, float); n = normals(v, t) @ R.T; p = (v - [0, box[1], 0]) @ R.T; k = h / box[2]
        q = np.stack([(p[:, 0] - box[0]) * k + w / 2, h / 2 - p[:, 1] * k, p[:, 2]], 1)
        C = np.broadcast_to(np.asarray(col, float), v.shape).copy()
        _tri(q, np.asarray(t, np.int64), C, n, img, zb, 1.)
    return Image.fromarray((np.clip(img, 0, 1) ** (1 / 1.6) * 255).astype(np.uint8)).resize(size, Image.LANCZOS)


def sheet(views, path):
    W = Image.new('RGB', (sum(v.size[0] for v in views), max(v.size[1] for v in views))); x = 0
    for v in views: W.paste(v, (x, 0)); x += v.size[0]
    W.save(path)
