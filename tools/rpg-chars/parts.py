"""Modelled details: shoes, collars, hoods, ties, belts, pockets, buttons, hats, armour."""
import numpy as np
from cloth import *
from wardrobe import *
UP = np.array([0, 1., 0]); FW = np.array([0, 0, 1.])


def shoe(D, L, style='derby', col='#151313', sole='#0c0b0b', sole_h=.022, h=1., w=1., l=1., layer='leather', trim=None, shaft=0.):
    """Lofted shoe on the foot of side L. style: derby, boot, trainer."""
    b = D.v[:mh.NB]; f = D.W[:mh.NB][:, [D.rig.names.index(x + L) for x in ('foot', 'toe')]].sum(1) > .6; p = b[f]; J = D.J; an = J['foot' + L]; sg = 1 if L == 'L' else -1; z0, z1 = p[:, 2].min(), p[:, 2].max(); ln = (z1 - z0) * 1.24 * l; wd = (p[:, 0].max() - p[:, 0].min()) * .53 * 1.08 * w; cx = (p[:, 0].max() + p[:, 0].min()) / 2; u = D.u; hh = (an[1] + .018 * u) * h; zs = z0 - (z1 - z0) * .11
    sh = sole_h * u; nu, nv = 26, 17; U = np.linspace(0, 1, nu); V = np.linspace(0, np.pi, nv); ang = .1 * sg
    def width(t): a = np.clip(1 - np.abs(np.clip((t - .32) / .32, -1, 0)) ** 2.6, 0, 1) ** .5; b_ = np.clip(1 - np.abs(np.clip((t - .62) / .38, 0, 1)) ** 2.5, 0, 1) ** .5; return a * b_ * (.8 + .24 * np.exp(-((t - .72) / .2) ** 2) - .06 * np.exp(-((t - .42) / .14) ** 2))
    toe = .44 if style != 'trainer' else .42
    def height(t): s = np.clip((t - .36) / .3, 0, 1); s = s * s * (3 - 2 * s); e = np.clip(1 - np.clip((t - .84) / .16, 0, 1) ** 2.4, 0, 1) ** .5; hl = np.clip(1 - np.clip((.07 - t) / .07, 0, 1) ** 2.5, 0, 1) ** .5; return (1 - s * (1 - toe)) * e * (.72 + .28 * hl)
    def bow(t): return sg * .07 * np.sin(t * np.pi) * -1 + 0.04 * sg * t
    def pos(t, a, out=0., y0=sh * .7):
        c, s = np.cos(a), np.sin(a); e = .62 + .1 * (t < .35); x = np.sign(c) * np.abs(c) ** e * (wd * width(t) + out); y = y0 + np.abs(s) ** .75 * ((hh - y0) * height(t) + out); z = zs + t * ln + out * (2 * t - 1) * .5; x = x + bow(t) * ln * .5 * .6; xr = x * np.cos(ang) + (z - an[2]) * np.sin(ang); zr = -x * np.sin(ang) + (z - an[2]) * np.cos(ang); return np.array([cx + xr, y, an[2] + zr])
    def wt(t): k = np.clip((t - .66) / .14, 0, 1); return D.w(('foot' + L, 1 - k + 1e-6), ('toe' + L, k))
    G = np.array([[pos(t, a) for a in V] for t in np.clip(U ** .9, .003, .997)]); g = np.arange(nu * nv).reshape(nu, nv); T = []
    for i in range(nu - 1):
        for j in range(nv - 1): a, b_, c, d = g[i, j], g[i, j + 1], g[i + 1, j + 1], g[i + 1, j]; T += [[a, b_, c], [a, c, d]]
    WW = np.repeat(np.array([wt(t) for t in U]), nv, 0); uv = np.stack([np.tile(V * wd, nu), np.repeat(U * ln, nv)], 1); m = Mesh(G.reshape(-1, 3), T, {'W': WW, 'uv': uv})
    if np.einsum('ij,ij->i', m.n(), m.v - m.v.mean(0)).sum() < 0: m.flip()
    tt = np.repeat(U, nv); aa = np.tile(V, nu); vc = np.ones((len(m.v), 3)); D.add(m, layer, col, vcol=vc, tag='shoe')
    # sole: outline slab with a welt, heel step for leather shoes
    K = 44; o = []
    for i in range(K):
        q = i / K * 2; t = q if q < 1 else 2 - q; t = .5 - .5 * np.cos(np.pi * t); o.append((min(max(t, .004), .996), 0. if q < 1 else np.pi))
    ex = {'derby': .004, 'boot': .007, 'trainer': .005}[style] * u; ring = lambda y, e: np.array([pos(t, a, e, 0) * [1, 0, 1] + [0, y, 0] for t, a in o])
    R = [ring(sh * 1.06, -.002 * u), ring(sh * 1.06, ex), ring(sh * .8, ex * 1.15), ring(sh * .15, ex * (1.1 if style != 'trainer' else 1.3)), ring(0, ex * .6)]; V2 = np.concatenate(R + [[R[-1].mean(0)]]); T = []
    for a in range(len(R) - 1):
        for i in range(K): j = (i + 1) % K; T += [[a * K + i, (a + 1) * K + i, (a + 1) * K + j], [a * K + i, (a + 1) * K + j, a * K + j]]
    for i in range(K): T.append([(len(R) - 1) * K + i, len(V2) - 1, (len(R) - 1) * K + (i + 1) % K])
    s = Mesh(V2, T, {'W': np.concatenate([np.array([wt(t) for t, _ in o])] * len(R) + [[wt(.4)]]), 'uv': V2[:, [0, 2]]})
    if (s.n()[K:2 * K] * (R[1] - R[1].mean(0))).sum() < 0: s.flip()
    gr = np.ones((len(V2), 3))
    if style != 'trainer': k = np.repeat([1, 1, 1, .8, .6, .6], [K] * 5 + [1]); gr *= k[:, None]
    D.add(s, 'rubber', sole, vcol=gr, tag='shoe')
    if style == 'boot':  # lugs
        for i in range(0, K, 2):
            t, a = o[i]; c = pos(t, a, ex * 1.1, 0) * [1, 0, 1] + [0, sh * .28, 0]; q = c - R[1].mean(0); q[1] = 0; q /= np.linalg.norm(q); D.add(place(box(.012 * u, sh * .55, .006 * u), c, np.cross(UP, q), UP, q, wt(t)), 'rubber', sole, tag='shoe')
    surf = Surface(m); lc = trim or col
    # throat, laces, eyelets
    def top(t, a): p_, n_, w_ = surf.ray(pos(t, a, .05 * u), -np.array([np.cos(a) * .5, 1, 0.]), 0); return p_[0], n_[0], w_[0]
    rows = 4 if style == 'derby' else 5; a0, a1 = (.36, .6) if style != 'trainer' else (.34, .64); sp = .3 if style != 'trainer' else .26
    for s_ in (1, -1):
        ps = [top(t, np.pi / 2 + s_ * (sp + .05 * (a1 - t))) for t in np.linspace(a0 - .05, a1 + .02, 9)]; D.add(strip([x[0] for x in ps], np.array([x[1] for x in ps]), np.array([x[2] for x in ps]), .017 * u, .0022 * u), layer, lc, tag='shoe')
    for i, t in enumerate(np.linspace(a0, a1, rows)):
        for s_ in (1, -1):
            A = np.linspace(-1, 1, 7); ps = [top(t + (.02 if s_ > 0 else -.005) * (x if s_ > 0 else -x) , np.pi / 2 + x * (sp + .03)) for x in A]; P = np.array([x[0] + x[1] * (.0035 + .0025 * (1 - y * y)) * u for x, y in zip(ps, A)]); D.add(tube(P, .0024 * u, np.array([x[2] for x in ps]), 5, flat=.6), 'rib', '#e8e4da' if style == 'trainer' else ('#17130f' if style == 'derby' else '#3a2a1c'), tile=.02, tag='shoe')
    if style != 'derby' or True:
        p_, n_, w_ = top(a0 - .01, np.pi / 2); x_ = np.array([1., 0, 0])
        for s_ in (1, -1):
            lp = [p_ + n_ * .005 * u + np.array([s_ * (.018 * np.sin(q)) * u, .006 * np.sin(q * .5) * u - .008 * u * (1 - np.cos(q)) * .5, .016 * (1 - np.cos(q)) * .5 * u]) for q in np.linspace(0, 2 * np.pi * .93, 10)]; D.add(tube(lp, .002 * u, np.tile(w_, (10, 1)), 5), 'rib', '#e8e4da' if style == 'trainer' else '#17130f', tile=.02, tag='shoe')
    # toe cap seam and heel counter
    for t0, kind in ((.8, 'cap'),) + (((.16, 'heel'),) if style != 'derby' else ()):
        A = np.linspace(.12, np.pi - .12, 15); ps = [top2(surf, pos, t0 + (.05 * np.sin(a) if kind == 'cap' else .04 * np.cos(2 * a)), a, u) for a in A]; D.add(strip([x[0] for x in ps], np.array([x[1] for x in ps]), np.array([x[2] for x in ps]), .004 * u, .0016 * u), layer, lc, tag='shoe')
    if shaft:  # boot shaft with padded collar
        ys = np.linspace(hh * .62, hh + shaft, 7); c = np.array([an[0], 0, an[2] - .006 * u]); rg = []
        rx, rz_ = wd * .93, ln * .2
        for i, y in enumerate(ys): a = np.linspace(0, 2 * np.pi, 20, endpoint=False); e = 1 + .07 * (i >= 5) - .1 * (i == 6); rg.append(c + np.stack([np.sin(a) * rx * e, np.full(20, y), np.cos(a) * rz_ * e * 1.05], 1))
        V3 = np.concatenate(rg); T = []
        for a in range(6):
            for i in range(20): j = (i + 1) % 20; T += [[a * 20 + i, a * 20 + j, (a + 1) * 20 + j], [a * 20 + i, (a + 1) * 20 + j, (a + 1) * 20 + i]]
        D.add(Mesh(V3, T, {'W': np.tile(D.w(('foot' + L, .8), ('shin' + L, .2)), (len(V3), 1)), 'uv': np.stack([np.tile(np.arange(20) / 20 * .3, 7), V3[:, 1]], 1)}), layer, col, tag='shoe')
    D.hide |= D.W[:mh.NB][:, [D.rig.names.index(x + L) for x in ('foot', 'toe')]].sum(1) > .5; return surf, pos, top
def top2(surf, pos, t, a, u): p, n, w = surf.ray(pos(t, a, .05 * u), -np.array([np.cos(a), max(np.sin(a), .05), 0.])); return p[0], n[0], w[0]


def box(w, h, d, r=.25):
    """Rounded box centred at the origin."""
    b = min(w, h, d) * r; pr = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; R = []
    for z, e in ((-d / 2, b), (-d / 2 + b, 0), (d / 2 - b, 0), (d / 2, b)): R.append([[x * (w / 2 - e), y * (h / 2 - e), z] for x, y in pr])
    V = np.array(R).reshape(-1, 3); T = []
    for a in range(3):
        for i in range(4): j = (i + 1) % 4; T += [[a * 4 + i, a * 4 + j, a * 4 + 4 + j], [a * 4 + i, a * 4 + 4 + j, a * 4 + 4 + i]]
    T += [[0, 2, 1], [0, 3, 2], [12, 13, 14], [12, 14, 15]]; T = np.array(T); V = V[T.ravel()]; T = np.arange(len(V)).reshape(-1, 3); return Mesh(V, T, {'uv': V[:, :2] + V[:, 2:] * .5})


def neckline(m, D):
    """The garment's neck opening as points ordered from front centre round the left side: (points, normals, weights, angle)."""
    L = max((l for l in loops(m.t) if len(l) > 10 and np.abs(m.v[l, 1].mean() - D.J['neck'][1]) < .12 * D.H), key=lambda l: m.v[l, 1].mean()); p = m.v[L]; c = p.mean(0); a = np.arctan2(p[:, 0], p[:, 2] - c[2]) % (2 * np.pi); o = np.argsort(a); return p[o], a[o], m.a['W'][L][o], c


def ring_at(m, D, ang):
    p, a, W, c = neckline(m, D); aa = np.r_[a - 2 * np.pi, a, a + 2 * np.pi]; f = lambda x: np.stack([np.interp(ang % (2 * np.pi), aa, np.tile(x[:, i], 3)) for i in range(x.shape[1])], 1); q = f(p)
    for _ in range(3): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q, f(W), c


def loft(rows, W, double=True):
    """Grid mesh from rows of points (rows, k, 3)."""
    R = np.array(rows); n, k = R.shape[:2]; g = np.arange(n * k).reshape(n, k); a, b, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); s = np.cumsum(np.r_[0, np.linalg.norm(np.diff(R[0], axis=0), axis=1)]); t = np.cumsum(np.r_[0, np.linalg.norm(np.diff(R[:, k // 2], axis=0), axis=1)])
    return Mesh(R.reshape(-1, 3), T, {'W': np.tile(W, (n, 1)), 'uv': np.stack([np.tile(s, n), np.repeat(t, k)], 1)})


def stand_collar(D, m, h, layer, col, lean=.1, gap=.0, lift=.002, open_=.05, thick=.004, **k):
    """Upright band (chef coat, baseball collar)."""
    a = np.linspace(open_, 2 * np.pi - open_, 48); p, W, c = ring_at(m, D, a); u = D.u; o = p - c; o[:, 1] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); W = W * .6 + D.w(('neck', .8), ('chest', .2)) * .4; p = p + o * lift * u; rows = []
    for s, q in ((-.1, 0), (.15, 0), (.5, 0), (.9, 0), (1, -.35), (1, -.9), (.8, -1), (.2, -1)): rows.append(p + UP * h * u * s + o * (h * u * s * -lean + thick * u * (q + 1) + gap))
    M = loft(rows, W); fix(M, o.mean(0) * 0 + c); D.add(M, layer, col, **k); return M
def fix(M, c):
    """Orient a sheet so its first half of rows faces away from c."""
    n = M.n(); k = len(M.v) // 3
    if (n[:k] * (M.v[:k] - c)).sum() < 0: M.flip()


def fold_collar(D, m, layer, col, stand=.03, fall=.055, tip=.03, open_=.16, spread=.012, vdrop=0., thick=.003, flat=0., **k):
    """Shirt or jacket collar: stands up from the neckline, then folds over; longer towards the front tips."""
    u = D.u; a = np.linspace(open_, 2 * np.pi - open_, 56); p, W, c = ring_at(m, D, a); o = p - c; o[:, 1] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); fr = np.clip((np.cos(a) - .55) / .45, 0, 1)[:, None] ** 1.5; W = W * .7 + D.w(('neck', .5), ('chest', .5)) * .3; st = stand * u * (1 - fr * .45); fa = fall * u + tip * u * fr; side = np.sign(np.sin(a))[:, None]; lat = np.stack([np.cos(a), 0 * a, -np.sin(a)], 1)
    f = o + lat * -0 + np.array([0, 0, .25]) * fr; rows = [p - UP * .004 * u, p + UP * st * .5 + o * .001 * u, p + UP * st + o * .002 * u, p + UP * (st + .004 * u) + o * .006 * u, p + UP * (st - .002 * u) + o * (.011 * u)]
    for s in (.25, .5, .75, 1.): rows.append(p + UP * (st - fa * s * (1 - flat)) + o * (.012 * u + (spread * u + fa * .35) * s) + FW * fr * fa * .15 * s)
    e = rows[-1]; rows += [e - o * thick * u - UP * .001 * u]
    for s in (.7, .3): rows.append(p + UP * (st - fa * s * (1 - flat)) + o * (.012 * u + (spread * u + fa * .35) * s - thick * u) + FW * fr * fa * .15 * s)
    M = loft(rows, W); n = M.n(); K = len(a)
    if (n[5 * K:8 * K] * np.tile(o, (3, 1))).sum() < 0: M.flip()
    s = Surface(m); q = M.v[5 * K:]; near, nn, _ = s.near(q); d = ((q - near) * nn).sum(1); M.v[5 * K:] = q + nn * np.clip(.004 * u - d, 0, .03 * u)[:, None]; D.add(M, layer, col, **k); return M


def buttons(D, surf, pts, r=.011, col='#222222', layer='plain', rough=.35, d=-FW, h=.0035, holes=4):
    for p in pts:
        q, n, W = surf.ray(np.asarray(p, float) + [0, 0, .6], d, .0008 * D.u); x, y, z = frame(n[0]); D.add(place(button(r * D.u, h * D.u), q[0], x, y, z, W[0]), layer, col, rough=rough, tag='trim')
        for i in range(holes): a = i * np.pi / 2 + .785; D.add(place(box(r * .16 * D.u, r * .16 * D.u, .001 * D.u), q[0] + z * h * .62 * D.u + (x * np.cos(a) + y * np.sin(a)) * r * .28 * D.u, x, y, z, W[0]), 'plain', np.array(rgb(col)) * .25, tag='trim')


def placket(D, surf, x, y0, y1, width, thick, layer, col, n=24, back=False, xf=None, stitch=None, **k):
    """Vertical strip down the front at x from y0 (top) to y1."""
    ys = np.linspace(y0, y1, n); xs = np.full(n, x) if xf is None else xf(ys); p, nn, W = surf.ray(np.stack([xs, ys, np.full(n, -.8 if back else .8)], 1), FW if back else -FW); nn = smooth_grid(nn, (n, 1), 4); M = strip(p, nn, W, width, thick, prof=5); orient(M, nn.mean(0)); D.add(M, layer, col, **k)
    if stitch is not None and stitch is not False: stitches(D, p + nn * thick, nn, W, [-width * .38, width * .38], stitch)
    return p, nn, W
def orient(M, n):
    if (M.n() * 1. @ n).sum() < 0 and False: M.flip()
    f = np.cross(M.v[M.t[:, 1]] - M.v[M.t[:, 0]], M.v[M.t[:, 2]] - M.v[M.t[:, 0]]); k = (f @ n)
    if k[np.abs(k) > np.abs(k).max() * .3].sum() < 0: M.flip()


def stitches(D, p, n, W, offs, col, pitch=.008, w=.0016):
    """Visible top stitching: dashes beside a path."""
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; s = np.cross(t, n); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; k = int(l[-1] / (pitch * D.u)); q = (np.arange(k) + .5) * l[-1] / k; I = lambda a: np.stack([np.interp(q, l, a[:, i]) for i in range(a.shape[1])], 1); P, N, T, S, WW = map(I, (p, n, t, s, W)); ms = []
    for o in offs:
        c = P + S * o + N * .0005 * D.u; a = T * pitch * D.u * .32; b = S * w * D.u * .5; V = np.stack([c - a - b, c + a - b, c + a + b, c - a + b], 1).reshape(-1, 3); i = np.arange(k) * 4; M = Mesh(V, np.concatenate([np.stack([i, i + 1, i + 2], 1), np.stack([i, i + 2, i + 3], 1)]), {'W': np.repeat(WW, 4, 0), 'uv': np.zeros((4 * k, 2))}); orient(M, N.mean(0)); ms.append(M)
    D.add(join(ms), 'plain', col, rough=.8, tag='trim')


def pocket(D, surf, o, x, y, d, w, h, layer, col, flap=0., thick=.004, puff=.003, stitch=None, tile=None, button_=None, hf=None, flapcol=None, corner=.3):
    """Patch pocket with optional flap. o centre; x, y axes; d ray direction (into the body)."""
    u = D.u; M = panel(surf, np.asarray(o, float), x, y, d, w, h, thick * u, 8, 8, puff * u, hfun=hf, corner=corner * min(w, h)); M.a.pop('edge'); D.add(M, layer, col, tile=tile)
    s2 = Surface(M, surf.m if 0 else M)
    if stitch is not None:
        e = .44; path = [(-e * w, h / 2 - .004 * u)] + [(-e * w, -h * .36)] + [(-e * w * .9, -h * .45), (e * w * .9, -h * .45), (e * w, -h * .36), (e * w, h / 2 - .004 * u)]; P = []
        for a, b in zip(path[:-1], path[1:]): P += [np.array(a) * (1 - t) + np.array(b) * t for t in np.linspace(0, 1, 6)[:-1]]
        P = np.array([*P, path[-1]]); q = np.asarray(o) + P[:, :1] * x + P[:, 1:] * y; p, n, W = surf.ray(q - np.asarray(d) * .5, d); stitches(D, p + n * (thick + puff * .5) * u, n, W, [0], stitch)
    if flap:
        F = panel(surf, np.asarray(o) + y * (h / 2 - flap / 2 + .008 * u), x, y, d, w * 1.06, flap, thick * u, 8, 5, .003 * u, lift=(thick + puff * .8) * u, hfun=hf or (lambda t: flap * .18 * (1 - np.abs(t)))); F.a.pop('edge'); D.add(F, layer, flapcol or col, tile=tile)
        if stitch is not None:
            sf = Surface(F); t = np.linspace(-.46, .46, 14); q = np.asarray(o) + x * (t * w * 1.06)[:, None] + y * (h / 2 + .008 * u - flap * .84 - (flap * .15 * (1 - np.abs(t) * 2)))[:, None] if 1 else 0; p, n, W = sf.ray(q - np.asarray(d) * .5, d); stitches(D, p, n, W, [0], stitch)
        if button_: sf = Surface(F); p, n, W = sf.ray(np.asarray(o) + y * (h / 2 - flap * .62) - np.asarray(d) * .5, d); a, b, c = frame(n[0]); D.add(place(button(.008 * u, .004 * u), p[0], a, b, c, W[0]), 'metal', button_, metal=.9, rough=.4, tag='trim')
    return M


def bowtie(D, c, n, W, w=.1, h=.05, col='#e8650f'):
    """Two pinched lobes and a knot."""
    u = D.u; w, h = w * u, h * u; x, y, z = frame(n); nu, nv = 12, 9
    for s in (1, -1):
        G = []
        for i in range(nu):
            t = i / (nu - 1); hh = h * (.3 + .7 * np.sin(min(1, t * 1.15) * np.pi / 2) ** .9) / 2 * (1 - .04 * (t > .95)); pf = .016 * u * np.sin(np.clip(t * 1.05, 0, 1) * np.pi) ** .6 + .003 * u
            for j in range(2 * nv):
                v = j / nv; f = 1 if v < 1 else -1; q = (v % 1) * 2 - 1; q = q if f > 0 else -q; pl = .003 * u * np.cos(q * 7) * (1 - t) * 1.6; G.append(c + x * s * (t * w / 2 + .004 * u) + y * (q * hh - .006 * u * t * t) + z * (.007 * u + f * pf * (1 - q ** 4) ** .5 + pl * f - .012 * u * t * t * 0))
        k = 2 * nv; T = []
        for i in range(nu - 1):
            for j in range(k): a, b = i * k + j, i * k + (j + 1) % k; T += [[a, b, b + k], [a, b + k, a + k]]
        G = np.array(G); e = len(G); G = np.r_[G, [G[-k:].mean(0)]]; T += [[(nu - 1) * k + j, (nu - 1) * k + (j + 1) % k, e] for j in range(k)]; M = Mesh(G, T, {'W': np.tile(W, (len(G), 1)), 'uv': np.stack([(G - c) @ x, (G - c) @ y], 1)})
        if np.einsum('ij,ij->i', M.n(), G - G.mean(0)).sum() < 0: M.flip()
        D.add(M, 'twill', col, rough=.8)
    K = box(.022 * u, .03 * u, .024 * u, .35); K.v = K.v * (1 + .0 * K.v); D.add(place(K, c + z * .009 * u, x, y, z, W), 'twill', col)


def belt(D, m, y, h, thick, layer, col, lift=.003, tilt=0., tile=None, **k):
    """Belt ring around the hips following garment m."""
    a = np.linspace(0, 2 * np.pi, 72, endpoint=False); s = Surface(m.keep((m.a['at'] < .12)[m.t].all(1)) if 'at' in m.a else m); c = np.array([0, y, D.J['hips'][2]]); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); p, n, W = s.ray(c + d * .6 * D.H + UP * 0, -d); n[:, 1] = 0; n /= np.linalg.norm(n, axis=1, keepdims=True); r = np.linalg.norm((p - c) * [1, 0, 1], axis=1)
    for _ in range(6): r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2)
    p = c + d * r[:, None] + n * lift * D.u + FW[None] * 0; p[:, 1] = y + tilt * np.cos(a); W = np.tile(W.mean(0) * .3 + D.w('hips') * .7, (72, 1)); M = strip(p, n, W, h, thick * D.u, closed=True, side=np.tile(UP, (72, 1))); orient_out(M, c); D.add(M, layer, col, tile=tile, **k); return p, n, W, a
def orient_out(M, c):
    f = np.cross(M.v[M.t[:, 1]] - M.v[M.t[:, 0]], M.v[M.t[:, 2]] - M.v[M.t[:, 0]]); q = (M.v[M.t].mean(1) - c) * [1, 0, 1]; q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9
    if (f * q).sum() < 0: M.flip()


def cape(D, width=.5, length=.9, col='#7a0f18', layer='brocade', lining='#3b0a0e', flare=1.35, collar=True, fur=True, top=None):
    """Hanging cape with simulated folds, clasped at the shoulders."""
    u = D.u; J = D.J; y0 = (J['neck'][1] - .01 * u) if top is None else top; nu, nv = 46, 40; L = length; U = np.linspace(-1, 1, nu); V = np.linspace(0, 1, nv); P = []
    for v in V:
        a = U * (1.75 - .35 * v) ; rx = (.07 + (np.abs(J['armL'][0]) + .05 * u - .07) * min(1, v * 6) ** .6) * (1 + (flare - 1) * v); rz_ = (.07 * u + .1 * u * min(1, v * 5)) * (1 + .5 * v); P.append(np.stack([np.sin(a) * rx, np.full(nu, y0 - v * L) + .02 * u * np.cos(a * 1.) * (1 - v), J['chest'][2] - .02 * u - np.cos(a) * rz_ - .04 * u * v + .012 * u * v * np.cos(a * 11 + v)], 1))
    sh = D.shells[1]; W = np.zeros((nu * nv, len(D.rig.names))); G = np.array(P).reshape(-1, 3); _, e = cKDTree(sh.v).query(G, k=4); W0 = sh.a['W'][e].mean(1); arms = [i for i, n in enumerate(D.rig.names) if n[:-1] in ('arm', 'fore', 'twist', 'hand')]; W0[:, arms] *= .25; W0 += 1e-6; W0 /= W0.sum(1, keepdims=True); vv = np.repeat(V, nu)
    for i, n in enumerate(('chest', 'spine2', 'spine', 'hips')): W[:, D.rig.names.index(n)] = np.clip(1 - np.abs(vv * 3.2 - i), 0, 1)
    W[:, D.rig.names.index('hips')] += np.clip(vv * 3.2 - 3, 0, 1); k = np.clip(1 - vv * 5, 0, 1)[:, None]; W = W0 * k + W * (1 - k); g = np.arange(nu * nv).reshape(nv, nu); a, b, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, 1:].ravel(), g[1:, :-1].ravel(); M = Mesh(G, np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), {'W': W, 'uv': np.stack([np.tile(U, nv) * .45 * u * flare, vv * -L], 1), 'v': vv})
    if (M.n()[:, 2]).mean() > 0: M.flip()
    M = simulate(M, D.col, gap=.008 * u, slack=1.03, pin=np.clip(1 - vv * 14, 0, 1), rounds=16, bend=.12); I = M.copy().flip(); I.v = I.v + I.n() * .004 * u; I.a.pop('v'); M.a.pop('v'); D.add(M, layer, col); D.add(I, 'cotton', lining)
    if fur:
        for ln, r in ((g[-1], .02), (g[:, 0], .014), (g[:, -1], .014)): D.add(tube(M.v[ln], r * u, M.a['W'][ln], 8), 'fleece', '#efe9dc', tile=.06)
        a = np.linspace(-2.5, 2.5, 30); p = np.stack([np.sin(a) * .1 * u, y0 + .012 * u - .03 * u * np.cos(a), J['neck'][2] - np.cos(a) * .085 * u], 1); D.add(tube(p, .03 * u, np.tile(D.w(('chest', .8), ('neck', .2)), (30, 1)), 10), 'fleece', '#efe9dc', tile=.06)
    return M
