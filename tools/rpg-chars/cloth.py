"""Garments grown from the MakeHuman 'tights' shell: cut, loosened, simulated for folds, hemmed, and trimmed with modelled parts."""
import os
import numpy as np
from numba import njit
from scipy.spatial import cKDTree
import mh, raster


class Mesh:
    """Triangle mesh with per-vertex arrays in .a (W = skin weights, plus any scalar fields)."""
    def __init__(s, v, t, a=None): s.v = np.asarray(v, float); s.t = np.asarray(t, np.int64).reshape(-1, 3); s.a = dict(a or {})
    def copy(s): return Mesh(s.v.copy(), s.t.copy(), {k: x.copy() for k, x in s.a.items()})
    def n(s): return raster.normals(s.v, s.t)
    def compact(s):
        u, inv = np.unique(s.t, return_inverse=True); return Mesh(s.v[u], inv.reshape(-1, 3), {k: x[u] for k, x in s.a.items()})
    def keep(s, tri_mask): return Mesh(s.v, s.t[tri_mask], s.a).compact()
    def flip(s): s.t = s.t[:, ::-1].copy(); return s


def join(ms):
    ms = [m for m in ms if m is not None and len(m.t)]; o = 0; T = []
    for m in ms: T.append(m.t + o); o += len(m.v)
    ks = set.intersection(*[set(m.a) for m in ms]); return Mesh(np.concatenate([m.v for m in ms]), np.concatenate(T), {k: np.concatenate([m.a[k] for m in ms]) for k in ks})


def subdivide_quads(f, arrs):
    """One linear subdivision of a quad list; arrs are per-vertex arrays. Returns new faces and arrays."""
    f = np.asarray(f); n = len(arrs[0]); e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]), 1)
    ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(4, -1) + n; c = np.arange(len(f)) + n + len(ue)
    out = [np.concatenate([a, (a[ue[:, 0]] + a[ue[:, 1]]) / 2, a[f].mean(1)]) for a in arrs]
    q = [np.stack([f[:, i], inv[i], c, inv[i - 1]], 1) for i in range(4)]; return np.concatenate(q), out


def edges(t):
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); return np.unique(e, axis=0, return_counts=True)


def smooth(v, t, k=5, lam=.5, w=None, keepb=True):
    e, c = edges(t); n = len(v); b = np.zeros(n, bool); b[e[c == 1].ravel()] = True
    be = e[c == 1]; d = np.zeros(n); np.add.at(d, e[:, 0], 1); np.add.at(d, e[:, 1], 1); db = np.zeros(n); np.add.at(db, be[:, 0], 1); np.add.at(db, be[:, 1], 1)
    for _ in range(k):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]]); m = s / np.maximum(d, 1).reshape((-1,) + (1,) * (v.ndim - 1))
        if keepb and len(be):
            s = np.zeros_like(v); np.add.at(s, be[:, 0], v[be[:, 1]]); np.add.at(s, be[:, 1], v[be[:, 0]]); m[b] = (s / np.maximum(db, 1).reshape((-1,) + (1,) * (v.ndim - 1)))[b]
        L = lam if w is None else (lam * w).reshape((-1,) + (1,) * (v.ndim - 1)); v = v + (m - v) * L
    return v


def clip(m, f, snap=.18):
    """Keep the part where f >= 0, cutting triangles exactly along f = 0 (vertices close to the line are moved onto it)."""
    f = np.asarray(f, float).copy(); e, _ = edges(m.t); v = m.v.copy(); a = {k: x.copy() for k, x in m.a.items()}
    cr = e[(f[e[:, 0]] > 0) != (f[e[:, 1]] > 0)]; best = {}
    for i, j in np.concatenate([cr, cr[:, ::-1]]):
        t = f[i] / (f[i] - f[j])
        if t < snap and t < best.get(i, (9, 0))[0]: best[i] = (t, j)
    v0 = v.copy(); a0 = {k: x.copy() for k, x in a.items()}
    for i, (t, j) in best.items():
        v[i] = v0[i] * (1 - t) + v0[j] * t; f[i] = 0
        for k in a: a[k][i] = a0[k][i] * (1 - t) + a0[k][j] * t
    T = []; new = {}; V = [v]; n = len(v); pairs = []
    def cut(i, j):
        k = (min(i, j), max(i, j))
        if k not in new: new[k] = n + len(pairs); q = f[k[0]] / (f[k[0]] - f[k[1]]); pairs.append((k[0], k[1], q))
        return new[k]
    pos = f >= 0; c = pos[m.t].sum(1); z = f[m.t] == 0
    T.append(m.t[(c == 3)])
    for tr in m.t[(c == 1) | (c == 2)]:
        p = pos[tr]
        if p.sum() == 1:
            i = int(np.argmax(p)); A, B, C = tr[i], tr[(i + 1) % 3], tr[(i + 2) % 3]
            if f[A] <= 0: continue
            T.append([[A, cut(A, B), cut(A, C)]])
        else:
            i = int(np.argmin(p)); A, B, C = tr[i], tr[(i + 1) % 3], tr[(i + 2) % 3]; zb, zc = f[B] == 0, f[C] == 0
            if zb and zc: continue
            if zb: T.append([[B, C, cut(A, C)]])
            elif zc: T.append([[B, C, cut(A, B)]])
            else: x, y = cut(A, B), cut(A, C); T.append([[x, B, C], [x, C, y]])
    T = np.concatenate([np.asarray(x).reshape(-1, 3) for x in T])
    if pairs:
        p = np.array(pairs); i, j, q = p[:, 0].astype(int), p[:, 1].astype(int), p[:, 2]
        ip = lambda x: np.concatenate([x, x[i] * (1 - q).reshape((-1,) + (1,) * (x.ndim - 1)) + x[j] * q.reshape((-1,) + (1,) * (x.ndim - 1))])
        v = ip(v); a = {k: ip(x) for k, x in a.items()}
    # drop all-zero triangles lying on the line
    return Mesh(v, T, a).compact()


def loops(t):
    """Boundary loops as ordered vertex lists (following the winding of the faces)."""
    d = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); k = d[:, 0] * 10 ** 7 + d[:, 1]; r = d[:, 1] * 10 ** 7 + d[:, 0]; b = d[~np.isin(k, r)]; nx = {}
    for i, j in b: nx.setdefault(i, []).append(j)
    out = []
    while nx:
        s = next(iter(nx)); L = [s]; c = s
        while c in nx:
            j = nx[c].pop()
            if not nx[c]: del nx[c]
            if j == s: break
            L.append(j); c = j
        out.append(np.array(L))
    return out


def hem(m, thick=.004, depth=.012, which=None, closed=None):
    """Give open edges a turned-in lip so cloth looks thick."""
    n = m.n(); T = [m.t]; V = [m.v]; A = {k: [x] for k, x in m.a.items()}; o = len(m.v); adj = {}
    for L in loops(m.t):
        if len(L) < 5 or (which is not None and not which(m.v[L])): continue
        p = m.v[L]; tan = np.roll(p, -1, 0) - np.roll(p, 1, 0); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9
        inn = np.cross(n[L], tan); inn /= np.linalg.norm(inn, axis=1, keepdims=True) + 1e-9  # into the cloth, along the surface
        r1 = p - n[L] * thick * .5 - inn * thick * .45; r2 = p - n[L] * thick; r3 = p - n[L] * thick * 1.2 + inn * depth; k = len(L); i = np.arange(k); j = (i + 1) % k
        R = [L, o + i, o + k + i, o + 2 * k + i]
        for a, b in zip(R[:-1], R[1:]): T.append(np.concatenate([np.stack([a[j], a[i], b[i]], 1), np.stack([a[j], b[i], b[j]], 1)]))
        V += [r1, r2, r3]; o += 3 * k
        for q in A: A[q] += [m.a[q][L]] * 3
    return Mesh(np.concatenate(V), np.concatenate(T), {k: np.concatenate(x) for k, x in A.items()})


@njit(cache=True)
def _xpbd(x, x0, ei, ej, rl, st, pin, grav, cp, cn, gap, it, fric):
    n = len(x); p = x.copy()
    for k in range(it):
        for i in range(n):
            if pin[i] >= 1: continue
            d = (x[i] - p[i]) * .985; p[i] = x[i]; x[i] = x[i] + d; x[i, 1] -= grav
        for s in range(6):
            for c in range(len(ei)):
                i = ei[c]; j = ej[c]; d = x[j] - x[i]; l = np.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) + 1e-12
                wi = 1 - pin[i]; wj = 1 - pin[j]; w = wi + wj
                if w <= 0: continue
                e = l - rl[c]; q = st[c] * (1. if e > 0 else .6) * e / l / w
                x[i] += d * q * wi; x[j] -= d * q * wj
        for i in range(n):
            d = (x[i, 0] - cp[i, 0]) * cn[i, 0] + (x[i, 1] - cp[i, 1]) * cn[i, 1] + (x[i, 2] - cp[i, 2]) * cn[i, 2] - gap[i]
            if d < 0:
                x[i] -= cn[i] * d; p[i] = p[i] + (x[i] - p[i]) * fric
            if 0 < pin[i] < 1: x[i] += (x0[i] - x[i]) * pin[i] * .5
    return x


class Collider:
    def __init__(s, *ms):
        P, N = [], []
        for m in ms:
            n = m.n(); P += [m.v, m.v[m.t].mean(1)]; f = n[m.t].mean(1); N += [n, f / (np.linalg.norm(f, axis=1, keepdims=True) + 1e-9)]
        s.p = np.concatenate(P); s.n = np.concatenate(N); s.k = cKDTree(s.p)
    def near(s, x): _, i = s.k.query(x); return s.p[i], s.n[i]
    def push(s, x, gap):
        p, n = s.near(x); d = ((x - p) * n).sum(1) - gap; return x - n * np.minimum(d, 0)[:, None]


def simulate(m, col, gap=.004, slack=1.02, grav=2.5e-5, pin=None, rounds=14, it=12, bend=.25, stretch=.9, fric=.5, jitter=.0015, seed=1):
    """Settle the cloth. slack: number, or fn(mid, dir) -> rest-length factor per edge (longer than the body = folds)."""
    if os.environ.get('RPG_DRAFT'): rounds = min(rounds, 2)  # quick look at heads only
    r = np.random.default_rng(seed); e, _ = edges(m.t); x0 = m.v.copy(); d = m.v[e[:, 1]] - m.v[e[:, 0]]; l = np.linalg.norm(d, axis=1)
    sl = slack if np.isscalar(slack) else slack(m.a, e, d / np.maximum(l, 1e-9)[:, None])
    # bending: opposite corners of triangle pairs
    opp = {}
    for a, b, c in m.t:
        for i, j, k in ((a, b, c), (b, c, a), (c, a, b)): opp.setdefault((min(i, j), max(i, j)), []).append(k)
    be = np.array([x for x in opp.values() if len(x) == 2 and x[0] != x[1]]); bl = np.linalg.norm(m.v[be[:, 0]] - m.v[be[:, 1]], axis=1)
    ei = np.concatenate([e[:, 0], be[:, 0]]); ej = np.concatenate([e[:, 1], be[:, 1]]); rl = np.concatenate([l * sl, bl * 1.02]); st = np.concatenate([np.full(len(e), stretch), np.full(len(be), bend)])
    o = r.permutation(len(ei)); ei, ej, rl, st = ei[o], ej[o], rl[o], st[o]
    pin = np.zeros(len(m.v)) if pin is None else np.asarray(pin, float); gap = np.broadcast_to(np.asarray(gap, float), (len(m.v),)).copy()
    # low-frequency noise seeds the folds
    nz = smooth(r.normal(size=len(m.v)), m.t, 6, .6); nz /= nz.std() + 1e-9; x = m.v + m.n() * (nz * jitter * (1 - np.minimum(pin, 1)))[:, None]
    for _ in range(rounds):
        cp, cn = col.near(x); x = _xpbd(x.copy(), x0, ei, ej, rl, st, pin, grav, cp, cn, gap, it, fric)
    o = m.copy(); o.v = smooth(x, m.t, 2, .35); o.v = col.push(o.v, gap * .8); return o


def strip(pts, nrm, W, width, thick, taper=None, closed=False, prof=5, side=None, round_=1.):
    """A flat band (strap, placket, seam, lace) along pts with surface normals nrm. W: (k, bones)."""
    pts = np.asarray(pts, float); k = len(pts); tan = (np.roll(pts, -1, 0) - np.roll(pts, 1, 0)) if closed else np.gradient(pts, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-12
    n = nrm / (np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12); sd = np.cross(tan, n) if side is None else side; sd /= np.linalg.norm(sd, axis=1, keepdims=True) + 1e-12; w = np.broadcast_to(np.asarray(width, float) * (1 if taper is None else taper), (k,))
    a = np.linspace(-1, 1, prof); h = (1 - np.abs(a) ** 6 * .0) if prof > 4 else np.ones(prof); sec = [(-1, -.3)] + [(x * (1 - .0), thick * (1 - round_ * abs(x) ** 8 * .6)) for x in a] + [(1, -.3 * thick)]; sec[0] = (-1, -.3 * thick)
    V = np.concatenate([pts + sd * (s * w / 2)[:, None] + n * q for s, q in sec]); c = len(sec); u = np.cumsum(np.r_[0, np.linalg.norm(np.diff(pts, axis=0), axis=1)]); T = []
    for a in range(c - 1):
        for i in range(k if closed else k - 1):
            j = (i + 1) % k; p, q, r, s = a * k + i, a * k + j, (a + 1) * k + j, (a + 1) * k + i; T += [[p, r, q], [p, s, r]]
    m = Mesh(V, T, {'W': np.tile(W, (c, 1)), 'uv': np.stack([np.repeat([s for s, _ in sec], k) * np.tile(w, c) / 2, np.tile(u, c)], 1)})
    if not closed:  # end caps
        for i, fl in ((0, 0), (k - 1, 1)):
            r = [a * k + i for a in range(c)]; f = [[r[0], r[a], r[a + 1]] for a in range(1, c - 1)]; m.t = np.concatenate([m.t, np.array(f)[:, ::-1] if fl else np.array(f)])
    vol = (np.einsum('ij,ij->i', m.v[m.t[:, 0]], np.cross(m.v[m.t[:, 1]], m.v[m.t[:, 2]]))).sum()
    return m


def tube(pts, rad, W, seg=8, cap=True, flat=1., up=None):
    """Swept round section. rad: number or per-point."""
    pts = np.asarray(pts, float); k = len(pts); rad = np.broadcast_to(np.asarray(rad, float), (k,)); t = np.gradient(pts, axis=0); t[np.linalg.norm(t, axis=1) < 1e-9] = [0, -1, 1e-3]; t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    n = np.cross(t[0], [0, 1, 0.] if up is None else up); n = n if np.linalg.norm(n) > .05 else np.cross(t[0], [1, 0, 0.]); n /= np.linalg.norm(n); F = []
    for i in range(k): n = n - t[i] * (n @ t[i]); n /= np.linalg.norm(n); F.append((n, np.cross(t[i], n)))
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False); V = np.concatenate([pts[i] + rad[i] * (np.cos(a)[:, None] * F[i][0] + np.sin(a)[:, None] * F[i][1] * flat) for i in range(k)]); T = []
    for i in range(k - 1):
        for j in range(seg): p, q = i * seg + j, i * seg + (j + 1) % seg; T += [[p, q, q + seg], [p, q + seg, p + seg]]
    W = np.broadcast_to(W, (k, np.shape(W)[-1])); WW = np.repeat(W, seg, 0); u = np.cumsum(np.r_[0, np.linalg.norm(np.diff(pts, axis=0), axis=1)]); uv = np.stack([np.tile(a / 6.283 * rad.mean() * 6.283, k), np.repeat(u, seg)], 1)
    if cap:
        b = len(V); V = np.concatenate([V, pts[[0, -1]] + np.array([-t[0] * rad[0] * .4, t[-1] * rad[-1] * .4])]); WW = np.concatenate([WW, W[[0, -1]]]); uv = np.concatenate([uv, uv[[0, -1]]])
        for j in range(seg): T += [[b, (j + 1) % seg, j], [b + 1, (k - 1) * seg + j, (k - 1) * seg + (j + 1) % seg]]
    return Mesh(V, T, {'W': WW, 'uv': uv})


def lathe(prof, seg=16):
    """Profile [(r, y)] around +Y, bottom to top."""
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False); k = len(prof); V = np.array([[r * np.sin(x), y, r * np.cos(x)] for r, y in prof for x in a]); T = []
    for i in range(k - 1):
        for j in range(seg): p, q = i * seg + j, i * seg + (j + 1) % seg; T += [[p, q, q + seg], [p, q + seg, p + seg]]
    m = Mesh(V, T); m.a['uv'] = np.stack([V[:, 0] + V[:, 2] * .3, V[:, 1]], 1); return m


def place(m, p, x, y, z, W):
    """Rigidly place a local mesh: axes x, y, z are the world directions of its own."""
    o = m.copy(); o.v = p + m.v @ np.stack([x, y, z]); o.a['W'] = np.tile(W, (len(m.v), 1)); return o


def frame(n, up=(0, 1, 0)):
    n = n / np.linalg.norm(n); x = np.cross(up, n); x /= np.linalg.norm(x); return x, np.cross(n, x), n


def button(r=.008, h=.003, holes=True):
    """Lies in the XY plane facing +Z: rim, dished centre, four holes drawn as dimples."""
    m = lathe([(0.0001, 0), (r * .96, 0), (r, h * .5), (r * .93, h), (r * .74, h * .98), (r * .66, h * .62), (.0001, h * .58)], 18); m.v = m.v[:, [0, 2, 1]] * [1, -1, 1]; m.t = m.t
    return m


class Surface:
    """Ray and nearest queries against a garment, for laying parts on it."""
    def __init__(s, *ms):
        s.m = join([Mesh(m.v, m.t, {'W': m.a['W']}) for m in ms]); s.n = s.m.n(); s.c = s.m.v[s.m.t].mean(1); s.k = cKDTree(s.c)
    def ray(s, o, d, lift=0.):
        """First hit looking along d from far outside: returns point, normal, weights."""
        o = np.atleast_2d(o).astype(float); d = np.broadcast_to(np.asarray(d, float), o.shape); d = d / np.linalg.norm(d, axis=1, keepdims=True); a, b, c = (s.m.v[s.m.t[:, i]] for i in range(3)); e1, e2 = b - a, c - a; P, N, W = [], [], []
        for q, r in zip(o, d):
            h = np.cross(r, e2); det = (e1 * h).sum(1); det = np.where(np.abs(det) < 1e-14, 1e-14, det); f = q - a; u = (f * h).sum(1) / det; g = np.cross(f, e1); v = (g @ r) / det; t = (e2 * g).sum(1) / det
            ok = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0002) & (det > 0) & (t > -1)
            if not ok.any(): _, i = s.k.query(q); w = np.ones(3) / 3
            else: i = np.where(ok)[0][np.argmin(t[ok])]; w = np.array([1 - u[i] - v[i], u[i], v[i]])
            T = s.m.t[i]; P.append(w @ s.m.v[T]); nn = w @ s.n[T]; N.append(nn / np.linalg.norm(nn)); W.append(w @ s.m.a['W'][T])
        P, N, W = map(np.array, (P, N, W)); return P + N * lift, N, W
    def near(s, x, lift=0.):
        x = np.atleast_2d(x); _, i = s.k.query(x, k=8); P, N, W = [], [], []
        for q, I in zip(x, i):
            best = None
            for j in I:
                T = s.m.t[j]; A, B, C = s.m.v[T]; w = _closest(q, A, B, C); p = w[0] * A + w[1] * B + w[2] * C; d = ((p - q) ** 2).sum()
                if best is None or d < best[0]: best = (d, p, w, T)
            _, p, w, T = best; nn = w @ s.n[T]; P.append(p); N.append(nn / np.linalg.norm(nn)); W.append(w @ s.m.a['W'][T])
        P, N, W = map(np.array, (P, N, W)); return P + N * lift, N, W


def _closest(p, a, b, c):
    ab, ac, ap = b - a, c - a, p - a; d1, d2 = ab @ ap, ac @ ap; bp = p - b; d3, d4 = ab @ bp, ac @ bp; cp = p - c; d5, d6 = ab @ cp, ac @ cp; va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2; dn = va + vb + vc
    w = np.array([va, vb, vc]) / (dn if abs(dn) > 1e-18 else 1e-18)
    if (w >= 0).all(): return w
    best = None
    for i, j, P, Q in ((0, 1, a, b), (1, 2, b, c), (2, 0, c, a)):
        t = np.clip(((p - P) @ (Q - P)) / (((Q - P) ** 2).sum() + 1e-18), 0, 1); d = ((P + (Q - P) * t - p) ** 2).sum()
        if best is None or d < best[0]: w = np.zeros(3); w[i] = 1 - t; w[j] = t; best = (d, w)
    return best[1]




def panel(surf, o, x, y, d, w, h, thick=.004, nx=8, ny=8, puff=0., lift=0., corner=.0, hfun=None, wfun=None):
    """Rectangular-ish piece (pocket, flap, pouch front) projected along d onto a surface. o = centre, x/y unit axes, w/h size in metres.
    hfun(u in -1..1) -> extra lower edge offset, wfun(v in 0..1) -> width factor."""
    u = np.linspace(-1, 1, nx + 1); v = np.linspace(0, 1, ny + 1); U, V = np.meshgrid(u, v); top = h / 2; wf = np.ones_like(V) if wfun is None else wfun(V); dy = np.zeros_like(U) if hfun is None else hfun(U)
    X = U * w / 2 * wf; Y = top - V * (h + dy)
    if corner: k = np.clip((V - 1 + corner / h) / (corner / h), 0, 1); X = X * (1 - (1 - np.sqrt(1 - (k * np.abs(U) ** 4) ** 2 * .75)) * 1.)
    P = o + X[..., None] * x + Y[..., None] * y; p, n, W = surf.ray(P.reshape(-1, 3) - np.asarray(d) * .5, d); sh = U.shape
    edge = np.minimum(1 - np.abs(U), np.minimum(V, 1 - V) * 2).ravel(); b = np.clip(edge / .3, 0, 1); b = b * (2 - b); n2 = smooth_grid(n, sh, 3); out = p + n2 * (lift + thick + puff * b)[:, None]; low = p + n2 * (lift - .002); k = len(p); T = []
    g = np.arange(k).reshape(sh)
    for i in range(ny):
        for j in range(nx): a, b_, c, e = g[i, j], g[i, j + 1], g[i + 1, j + 1], g[i + 1, j]; T += [[a, e, c], [a, c, b_]]
    ring = np.concatenate([g[0, :-1], g[:-1, -1], g[-1, :0:-1], g[:0:-1, 0]]); r2 = np.roll(ring, -1); m = len(ring); ro = np.concatenate([np.stack([ring, r2, r2 + k], 1), np.stack([ring, r2 + k, ring + k], 1)])
    M = Mesh(np.concatenate([out, low]), np.concatenate([np.array(T), ro]), {'W': np.tile(W, (2, 1)), 'uv': np.tile(np.stack([X.ravel(), Y.ravel()], 1), (2, 1)), 'edge': np.tile(edge, 2)})
    vol = ((M.v[M.t[0]].mean(0) - M.v[M.t[0]].mean(0) * 0) * 0).sum(); fn = np.cross(M.v[M.t[:, 1]] - M.v[M.t[:, 0]], M.v[M.t[:, 2]] - M.v[M.t[:, 0]])
    if (fn[:len(T)] * n2[M.t[:len(T), 0]]).sum() < 0: M.flip()
    return M


def smooth_grid(a, sh, k):
    g = a.reshape(sh + (-1,)).copy()
    for _ in range(k): p = np.pad(g, ((1, 1), (1, 1), (0, 0)), 'edge'); g = (p[1:-1, 1:-1] * 2 + p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 6
    g = g.reshape(a.shape); return g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-12)
