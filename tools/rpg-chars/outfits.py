"""Wardrobe of every character. Heights are fractions of body height measured off the reference sheets."""
import numpy as np
from cloth import *
from wardrobe import *
from parts import *


def rolled_cuffs(D, m, at0, at1, layer, col, bulge=.006):
    for k in (1,): x = band(m, m.a['at'], at0, at1, bulge * D.u, .006 * D.u, .012 * D.u); D.add(x, layer, col); y = band(m, m.a['at'], at0 + (at1 - at0) * .45, at1 + .0, (bulge + .004) * D.u, .006 * D.u, .01 * D.u); D.add(y, layer, col)
def leg_cuffs(D, m, a, b, layer, col, bulge=.004): D.add(band(m, m.a['lt'], a, b, bulge * D.u, .006 * D.u, .012 * D.u), layer, col)
def hem_band(D, m, y0, y1, layer, col, bulge=.0015, f=None): D.add(band(m, -(m.v[:, 1] if f is None else f), -y1, -y0, bulge * D.u, .003 * D.u, .008 * D.u, prof=10), layer, col)


def allen(D, coat='#e4590c', layer='twill', trim=None, tie='#e2560b', king=False):
    H, u = D.H, D.u; tr = D.bottom(leg=1.93, gap=.017 * u, slack=(1.05, 1.07), stack=.1, seed=4); D.add(hem(tr, .004 * u), 'twill', '#57565a'); leg_cuffs(D, tr, 1.8, 1.935, 'twill', '#57565a')
    for L in 'LR': shoe(D, L, 'derby', sole_h=.026, h=1.0, w=1.05)
    c = D.top(sleeve=1.02, hem=.322 * H, gap=.016 * u, sgap=.022 * u, neck=.0, neckdrop=(.012 * u, 0), slack=(1.025, 1.02), sl=(1.1, 1.16), taper=.05, seed=5); s = Surface(c); D.add(hem(c, .004 * u), layer, coat); rolled_cuffs(D, c, .84, 1.03, layer, coat)
    hem_band(D, c, .322 * H, .336 * H, layer, coat); stand_collar(D, c, .03, layer, coat, lean=.25, open_=.12, lift=.004)
    top, low = .722 * H, .324 * H; w = .078 * H
    for x in (-w, w): placket(D, s, x, top - .01 * H, low, .006 * u, .0016 * u, layer, coat, xf=lambda y, x=x: x * np.clip(1.0 + .06 * (1 - (y - low) / (top - low)), 0, 2))
    buttons(D, s, [(x * .066 * H, y * H, 0) for y in (.683, .628, .556, .484, .405) for x in (-1, 1)], .0125, '#c9480a' if not king else '#d9a437', rough=.4); p, n, W = s.ray(np.array([[0, .705 * H, .6]]), -FW, .006 * u); bowtie(D, p[0] + n[0] * .004 * u, n[0] * [0, .4, 1], W[0], .125, .058, tie); return c, tr


def kebabking(D):
    u, H = D.u, D.H; c, tr = allen(D, '#d9540c', 'twill', tie='#a81420', king=True); s = Surface(c)
    hem_band(D, c, .322 * H, .345 * H, 'brocade', '#8a1018', .004)
    for x in (-.085 * H, .085 * H): placket(D, s, x, .7 * H, .325 * H, .016 * u, .003 * u, 'metal', '#d8a032', metal=1., rough=.35)
    belt(D, c, .43 * H, .05 * u, .006, 'leather', '#5a1a12'); p, n, W = s.ray([[0, .43 * H, .7]], -FW, .008 * u); x, y, z = frame(n[0] * [1, 0, 1]); D.add(place(box(.075 * u, .06 * u, .012 * u), p[0], x, y, z, W[0]), 'metal', '#e0aa38', metal=1., rough=.3)
    cape(D, length=.62 * H, flare=1.25); crown(D)


def crown(D, r=None, y=None, h=.085, col='#e2ad3c'):
    u = D.u; b = D.v[:mh.NB]; top = b[:, 1].max(); hd = b[b[:, 1] > top - .16 * u]; r = (hd[:, 0].max() - hd[:, 0].min()) * .44 if r is None else r; y = top - .025 * u if y is None else y; cz = (hd[:, 2].max() + hd[:, 2].min()) / 2; W = D.w('head'); N = 80; a = np.linspace(0, 2 * np.pi, N, endpoint=False); h *= u; rows = []; pk = (np.abs((a / (2 * np.pi) * 8) % 1 - .5) * 2) ** 1.4; d = np.stack([np.sin(a), 0 * a, np.cos(a) * 1.08], 1); o = np.array([0, y, cz])
    for s, q in ((0, 0), (.1, .004), (.3, .004), (.36, 0), (.7, 0), (1, 0), (1, -.005), (.5, -.005), (0, -.005)): rows.append(o + d * (r + .012 * u * s + q * u)[..., None] if 0 else o + d * (r + .018 * u * s + q * u) + UP * (h * min(s, .36) + h * max(0, s - .36) * (.35 + 1.1 * pk))[:, None])
    M = loft(rows, np.tile(W, (N, 1))); k = len(rows); g = np.arange(N * k).reshape(k, N); w = np.concatenate([np.stack([g[:-1, -1], g[:-1, 0], g[1:, 0]], 1), np.stack([g[:-1, -1], g[1:, 0], g[1:, -1]], 1)]); M.t = np.concatenate([M.t, w]); orient_out(M.keep(np.arange(len(M.t)) < 1e9), o)
    if (M.n()[:3 * N] * (M.v[:3 * N] - o)).sum() < 0: M.flip()
    D.add(M, 'metal', col, metal=1., rough=.28, tag='crown')
    for i in range(8):
        t = (i + .0) / 8 * 2 * np.pi; d1 = np.array([np.sin(t), 0, np.cos(t) * 1.08]); b_ = lathe([(.0001, -.008), (.006, -.006), (.0085, 0), (.006, .006), (.0001, .008)], 10); b_.v *= u; D.add(place(b_, o + d1 * (r + .018 * u) + UP * (h * .36 + h * .64 * 1.45 + .006 * u), *np.eye(3), W), 'metal', col, metal=1., rough=.25, tag='crown'); d2 = np.array([np.sin(t + .39), 0, np.cos(t + .39) * 1.08]); x, y_, z = frame(d2); g_ = lathe([(.0001, .006), (.006, .005), (.0095, .001), (.01, -.003)], 12); g_.v = g_.v[:, [0, 2, 1]] * [1, -1, 1] * u; D.add(place(g_, o + d2 * (r + .01 * u) + UP * h * .2, x, y_, z, W), 'plain', ['#a30f1c', '#0f5a2e', '#123a8a'][i % 3], rough=.08, tag='crown')


def kenji(D, crm='#d9cdb4'):
    H, u = D.H, D.u; m = D.shells[2].copy(); n0 = m.n(); ny = D.J['neck'][1]
    # one-piece: torso, short legs and sleeves cut from the same shell
    m = clip(m, 1.66 - m.a['lt']); m = clip(m, .9 - m.a['at']); m = clip(m, ny + .012 * u - m.v[:, 1]); g = .012 * u * (1 + 1.1 * np.clip(m.a['lt'] - .2, 0, .9)) * np.clip((ny + .03 * u - m.v[:, 1]) / (.05 * u) + .3, .3, 1); D.loosen(m, g, 14); J = D.J
    m = clip(m, 1.55 - m.a['lt']); m = clip(m, .78 - m.a['at']); lt, at = m.a['lt'], m.a['at']; pin = np.maximum(np.clip((m.v[:, 1] - ny + .03 * u) / (.02 * u), 0, 1), np.maximum(np.clip((lt - 1.47) / .06, 0, 1), np.clip((at - .7) / .06, 0, 1)) * .7)
    def sf(a, e, d): l = a['lt'][e].mean(1); dy = d[:, 1] ** 2; leg = (l > .2) & (a['at'][e].mean(1) < 0); return np.where(leg, 1.05 * (1 - dy) + 1.14 * dy, 1.02)
    m = simulate(m, D.col, gap=.006 * u, slack=sf, pin=pin, seed=3, bend=.3); D.col = Collider(m, D.cshell); D.hide |= (D.bodyf['y'] < ny - .005 * u) & (D.bodyf['lt'] < 1.45) & (D.bodyf['at'] < .68) & (D.W[:mh.NB, D.rig.names.index('head')] < .5)
    m.a['legs'] = (lt > .25) * 1.; s = Surface(m); D.add(hem(m, .004 * u), 'fleece', crm, tile=.05); D.add(band(m, m.a['at'], .7, .785, .002 * u, .004 * u), 'rib', crm); D.add(band(m, m.a['lt'], 1.47, 1.555, .0025 * u, .004 * u), 'rib', crm)
    placket(D, s, 0, .55 * H, .2 * H, .004 * u, .0014 * u, 'cotton', crm); buttons(D, s, [(0, y * H, 0) for y in (.5, .38, .28)], .0085, '#e6dcc6', rough=.35)
    scarf(D, s); return m


def scarf(D, s, col='#a3130f'):
    """Rolled neckerchief with a knot and two tails."""
    u = D.u; J = D.J; c = np.array([0, J['neck'][1] + .0 * u, J['neck'][2] + .012 * u]); N = 64; a = np.linspace(0, 2 * np.pi, N, endpoint=False); ny = J['neck'][1]; b = D.v[:mh.NB]; k = (np.abs(b[:, 1] - ny) < .012 * u) & (D.bodyf['at'] < 0); ang = np.arctan2(b[k, 0], b[k, 2] - c[2]); rr = np.hypot(b[k, 0], b[k, 2] - c[2]); rad = np.array([np.max(np.r_[rr[np.abs((ang - t + np.pi) % (2 * np.pi) - np.pi) < .35], .03 * u]) for t in (a + np.pi) % (2 * np.pi) - np.pi]); rad = smooth_grid1(rad, 6)
    f = np.cos(a); W = np.tile(D.w(('chest', .75), ('neck', .25)), (N, 1)); rows = []; rng = np.random.default_rng(3); prof = [(.2, 1.15), (.7, 1.25), (1.1, .95), (1.3, .45), (1.28, -.1), (1.05, -.65), (.55, -1.1), (.0, -1.25)]
    for i, (o, y) in enumerate(prof):
        w = .03 * u * (1 - .1 * f); fold = .0035 * u * np.sin(a * 5 + i * 1.1) + .003 * u * np.sin(a * 9 - i * 1.7); R = rad * .97 + w * o * .62 + fold; rows.append(np.stack([np.sin(a) * R, c[1] + .012 * u + w * y * .9 - .032 * u * np.clip(f, -1, 1) - .008 * u, c[2] + np.cos(a) * R], 1))
    M = loft([np.r_[r, r[:1]] for r in rows], np.r_[W, W[:1]]); 
    if (M.n()[2 * (N + 1):4 * (N + 1)] * (M.v[2 * (N + 1):4 * (N + 1)] - c)).sum() < 0: M.flip()
    D.add(M, 'cotton', col, rough=.85); k0 = np.array([0, rows[4][0, 1] - .004 * u, rows[3][0, 2] + .006 * u]); Wk = D.w(('chest', .9), ('neck', .1)); kn = lathe([(.0001, -.9), (.5, -.8), (.92, -.35), (1, .1), (.85, .6), (.4, .92), (.0001, .95)], 18); kn.v *= np.array([.026, .021, .017]) * u; kn.v[:, 0] *= 1 + .12 * np.sin(kn.v[:, 1] / u * 220); D.add(place(kn, k0, *np.eye(3), Wk), 'cotton', col)
    for sg, ln, sp in ((-1, .088, .6), (1, .1, .42)):
        d = np.array([sg * np.sin(sp), -np.cos(sp), .0]); x = np.array([np.cos(sp), sg * np.sin(sp), 0]); nu, nv = 9, 12; G = []
        for j in range(nv):
            t = j / (nv - 1); w = .066 * u * np.interp(t, [0, .15, .6, .85, 1], [.25, .55, 1, .66, .03]) / 2 * 1.25; q = k0 + d * t * ln * 1.25 * u + FW * (.004 * u)
            for i in range(nu): e = i / (nu - 1) * 2 - 1; G.append(q + x * e * w + FW * .006 * u * np.cos(e * 5 + t * 2) * (1 - t * .4) + d * .012 * u * (1 - e * e) * (t > .8) * 0)
        G = np.array(G); p, n, _ = s.near(G); dd = ((G - p) * n).sum(1); G = G + n * np.clip(.006 * u - dd, 0, .1)[:, None]; G[:, 2] -= 0; M = loft(G.reshape(nv, nu, 3), np.tile(Wk, (nu, 1))); orient(M, FW); I = M.copy().flip(); I.v = I.v - FW * .003 * u; D.add(M, 'cotton', col); D.add(I, 'cotton', col)
    # knot corner at the back left
    return M
def smooth_grid1(a, k):
    for _ in range(k): a = (np.roll(a, 1) + np.roll(a, -1) + 2 * a) / 4
    return a


def hood(D, m, layer, col, size=1.):
    """Hood lying on the back: a thick rolled edge round the neck that widens into a pouch behind."""
    u = D.u * size; N = 60; a = np.linspace(.18, 2 * np.pi - .18, N); p, W, c = ring_at(m, D, a); o = p - c; o[:, 1] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); f = np.cos(a)[:, None]; b = np.clip(-f, 0, 1); sd = 1 - np.abs(f); fr = np.clip(f, 0, 1); W = W * .5 + D.w(('chest', .7), ('neck', .3)) * .5; rows = []
    # profile: inside the neck, up over the roll, down the outside, tucked under
    P = lambda out, up: rows.append(p + o * out * u + UP * up * u - np.array([0, 0, 1.]) * 0)
    K = [(-.012, -.01, -.02, -.01, -.02, -.01), (-.006, .02, -.004, .035, 0, .03), (.0, .04, .012, .06, .02, .055), (.012, .05, .03, .072, .05, .066), (.026, .042, .05, .066, .085, .05), (.034, .024, .062, .045, .11, .012), (.036, .004, .064, .015, .122, -.045), (.03, -.014, .056, -.014, .118, -.1), (.018, -.026, .036, -.036, .09, -.145), (.006, -.03, .012, -.046, .04, -.155)]
    for fo, fu, so, su, bo, bu in K:
        q = b ** 1.2; r = fr ** 1.1; s_ = np.clip(1 - q - r, 0, 1); pt = np.clip(1 - np.abs(np.sin(a))[:, None] * 1.6, 0, 1) * b; P(fo * r + so * s_ + bo * q, fu * r + su * s_ + bu * q - .03 * pt * (bu < 0) * 1.)
    M = loft(rows, W); 
    if (M.n()[5 * N:7 * N] * np.tile(o, (2, 1))).sum() < 0: M.flip()
    s = Surface(m); k = np.arange(len(M.v)) >= 5 * N; near, nn, WW = s.near(M.v[k]); d = ((M.v[k] - near) * nn).sum(1); M.v[k] += nn * np.clip(.002 * u - d, 0, .05)[:, None]; M.v = smooth(M.v, M.t, 2, .4); D.add(M, layer, col); D.hide = D.hide; return M


def drawstrings(D, s, y0, ln, x=.03, col='#cfc5b2', tip='#b9b0a0'):
    u = D.u
    for sg, l in ((-1, ln[0]), (1, ln[1])):
        ys = np.linspace(y0, y0 - l, 16); xs = sg * (x + .006 * np.sin(np.linspace(0, 2.6, 16))) * u; p, n, W = s.ray(np.stack([xs, ys, np.full(16, .8)], 1), -FW, .005 * u); D.add(tube(p, .0037 * u, W, 7), 'rib', col, tile=.02); D.add(tube(p[-3:] - [0, .012 * u, 0], .0045 * u, W[-3:], 8), 'rib', tip, tile=.03)
        e, n1, W1 = s.ray([[xs[0], y0 + .002 * u, .8]], -FW, .003 * u); X, Y_, Z = frame(n1[0]); g = lathe([(.004, 0), (.0065, .0015), (.008, 0)], 12); g.v = g.v[:, [0, 2, 1]] * [1, -1, 1] * u; D.add(place(g, e[0], X, Y_, Z, W1[0]), 'metal', '#8d8d92', metal=1., rough=.35)


def hoodie(D, col, hem_, sleeve=1.93, gap=.03, neck=.03, seed=6, pocket_=True, strings=True, sl=(1.1, 1.14), hood_=True, size=1., tie=None):
    H, u = D.H, D.u; m = D.top(sleeve=sleeve, hem=hem_, gap=gap * u, sgap=gap * .95 * u, neck=-.008 * u, neckdrop=(.028 * u, -.004), slack=(1.06, 1.05), sl=sl, taper=.02, seed=seed, bend=.35, grav=4e-5); s = Surface(m); D.add(hem(m, .006 * u), 'fleece', col)
    D.add(band(m, m.a['at'], sleeve - .2, sleeve + .005, .004 * u, .006 * u), 'rib', col); hem_band(D, m, hem_, hem_ + .045 * u, 'rib', col, .005)
    for L in (1, -1):  # shoulder seams
        pass
    if hood_: hood(D, m, 'fleece', col, size)
    if strings: drawstrings(D, s, D.J['neck'][1] - .045 * u, (.15 * u, .16 * u), .032, tie or col, tie or col)
    if pocket_:
        w, h = .26 * u, .12 * u; y = hem_ + .045 * u + h / 2 + .006 * u; pocket(D, s, (0, y, 0), np.array([1., 0, 0]), UP, -FW, w, h, 'fleece', col, thick=.005, puff=.006, stitch=None, hf=None); 
    return m, s


def cargo(D, m, col, layer, y, w, h, st='#8a6a3c', x=.0, flap=.045, btn=None):
    s = Surface(m)
    for L, sg in (('L', 1), ('R', -1)): pocket(D, s, (D.J['shinL'][0] * sg, y, D.J['shin' + L][2] + x * D.u), np.array([0, 0, -1. * sg]), UP, np.array([-1. * sg, 0, 0]), w * D.u, h * D.u, layer, col, flap=flap * D.u, thick=.006, puff=.01, stitch=rgb(st), button_=btn)


def toolbelt(D, m, y, col='#4a2415'):
    u = D.u; p, n, W, a = belt(D, m, y, .042 * u, .006, 'leather', col, lift=.006, tile=.2); s = Surface(m); hips = D.w('hips')
    for o in (.4, -.4): stitches(D, np.r_[p, p[:1]] + np.r_[n, n[:1]] * .0065 * u + UP * o * .04 * u, np.r_[n, n[:1]], np.r_[W, W[:1]], [0], rgb('#9a6a42'))
    q, nn, _ = s.ray([[.012 * u, y, .7]], -FW, .013 * u); fr = [(-.03, .027, .066, .008), (-.03, -.027, .066, .008)]; X, Y_, Z = frame(nn[0] * [1, 0, 1])
    for sx, sy, w, h in ((0, 1, .062, .007), (0, -1, .062, .007), (1, 0, .007, .05), (-1, 0, .007, .05)): D.add(place(box(w * u, h * u, .006 * u), q[0] + X * sx * .0275 * u + Y_ * sy * .022 * u, X, Y_, Z, hips), 'metal', '#77746c', metal=1., rough=.42)
    D.add(place(box(.034 * u, .005 * u, .005 * u), q[0] + X * .012 * u + Z * .002 * u, X, Y_, Z, hips), 'metal', '#77746c', metal=1., rough=.4)
    def pouch(ang, w, h, d, drop, fl=True, tools=(), c=col):
        dr = np.array([np.sin(ang), 0, np.cos(ang)]); q, nn, _ = s.ray([np.array([0, y - drop * u, D.J['hips'][2]]) + dr * .8], -dr, .004 * u); nz = dr * .7 + nn[0] * [1, 0, 1] * .3; X, Y_, Z = frame(nz); W = hips * .55 + D.w('thighL' if q[0][0] > 0 else 'thighR') * .45; nu, nv = 9, 7; w, h, d = w * u, h * u, d * u; rows = []; A = np.linspace(-np.pi / 2, np.pi / 2, 15)
        for yy, ww, dd in ((-.5, .55, .3), (-.49, .8, .75), (-.4, .94, .95), (-.1, 1, 1.05), (.25, 1, 1), (.5, 1.02, 1.02), (.5, .95, .9), (.2, .93, .88)): rows.append(q[0] + np.stack([(np.sign(np.sin(t)) * abs(np.sin(t)) ** .55) * X * w / 2 * ww + Y_ * h * yy + Z * (d * dd * np.cos(t) ** .5 if np.cos(t) > 1e-6 else 0) for t in A]))
        M = loft(rows, np.tile(W, (15, 1))); bt = [[0, i, i + 1] for i in range(1, 14)]; M.t = np.concatenate([M.t, np.array(bt)]); 
        if (M.n()[30:75] @ Z).sum() < 0: M.flip()
        D.add(M, 'leather', c, tile=.2); R = np.array(rows[4]); stitches(D, R + Z * .0012 * u, np.tile(Z, (15, 1)) + (R - q[0]) * 4, np.tile(W, (15, 1)), [0, -.004 * u], rgb('#a5734a'))
        if fl:  # front sub-pocket
            pts = q[0] + Z * (d * 1.06 + .002 * u); M2 = place(box(w * .72, h * .55, .012 * u, .3), pts - Y_ * h * .18, X, Y_, Z, W); D.add(M2, 'leather', c, tile=.2)
        for i, (kind, ox, tl, tc) in enumerate(tools):
            b = q[0] + X * ox * w + Z * d * .45 + Y_ * h * .3; tt = np.stack([b, b + Y_ * tl * u])
            if kind == 'driver': D.add(tube(np.array([b, b + Y_ * tl * .55 * u, b + Y_ * tl * .6 * u, b + Y_ * tl * u]), np.array([.005, .006, .0085, .0075]) * u, np.tile(W, (4, 1)), 8), 'rubber', tc, rough=.4)
            elif kind == 'pliers':
                for e in (-1, 1): D.add(tube(np.array([b + X * e * .004 * u, b + X * e * .012 * u + Y_ * tl * .5 * u, b + X * e * .01 * u + Y_ * tl * u]), .0055 * u, np.tile(W, (3, 1)), 7), 'rubber', tc, rough=.45)
            else: D.add(tube(tt, .0045 * u, np.tile(W, (2, 1)), 7), 'metal', tc, metal=1., rough=.35)
        return q[0]
    # as on the sheet: two stacked pouches on his right hip, one tool holster on his left
    pouch(-.98, .085, .1, .042, .055); pouch(-1.45, .07, .125, .04, .07, False, (('driver', -.25, .07, '#1b1b1d'), ('steel', .05, .05, '#9a9aa0'), ('driver', .3, .06, '#1b1b1d')), '#43200f'); pouch(1.28, .095, .12, .045, .06, True, (('pliers', -.2, .06, '#20201f'), ('steel', .1, .06, '#9a9aa0'), ('driver', .33, .07, '#151515'))); pouch(1.8, .06, .1, .03, .05, False, (('steel', 0, .05, '#8a8a90'),), '#43200f')


def kingger(D):
    H, u = D.H, D.u; kh = '#8f6c3a'; tr = D.bottom(leg=1.9, waist=.5 * H, gap=.022 * u, slack=(1.07, 1.1), stack=.16, seed=7); D.add(hem(tr, .004 * u), 'twill', kh); leg_cuffs(D, tr, 1.8, 1.9, 'twill', kh, .002); cargo(D, tr, kh, 'twill', .335 * H, .125, .16, '#6d5128', -.012, .05)
    for L in 'LR':
        surf, pos, top = shoe(D, L, 'trainer', '#e9e7e1', '#ece9e2', .03, .98, 1.08, 1.04)
        for sd in (0, np.pi):  # three stripes each side and a red heel tab
            for t0 in (.44, .5, .56):
                A = np.linspace(.12, .78, 8); ps = [top2(surf, pos, t0 - .13 * (x - .3), abs(sd - x), u) for x in A]; D.add(strip([x[0] for x in ps], np.array([x[1] for x in ps]), np.array([x[2] for x in ps]), .013 * u, .0014 * u), 'leather', '#9c1420')
            A = np.linspace(.15, .42, 9); ps = [top2(surf, pos, t, abs(sd - (1.0 - .5 * (t - .1))), u) for t in A]; D.add(strip([x[0] for x in ps], np.array([x[1] for x in ps]), np.array([x[2] for x in ps]), .016 * u, .0014 * u), 'leather', '#9c1420')
        A = np.linspace(.5, np.pi - .5, 12)
        for t in (.02, .05, .08): ps = [top2(surf, pos, t, a, u) for a in A]; D.add(strip([x[0] for x in ps], np.array([x[1] for x in ps]), np.array([x[2] for x in ps]), .022 * u, .002 * u), 'leather', '#9c1420')
    toolbelt(D, tr, .492 * H); s = Surface(tr); m, sh = hoodie(D, '#bcb09a', .495 * H, 1.93, .034, seed=8); return m


def quilted(D, col='#5d4024'):
    """Open jacket over a shirt that is already on."""
    H, u = D.H, D.u; h = .462 * H; m = D.top(sleeve=1.9, hem=h, gap=.026 * u, sgap=.026 * u, neck=-.002, neckdrop=(.03 * u, 0), slack=(1.03, 1.05), sl=(1.07, 1.14), taper=.03, seed=11, bend=.5); z = m.v[:, 2] - D.J['chest'][2]; y = m.v[:, 1]; ed = np.interp(y, [h, .6 * H, .7 * H, .8 * H], [.072 * u, .062 * u, .058 * u, .045 * u]); m = clip(m, np.where(z > 0, np.abs(m.v[:, 0]) - ed, .2)); w = np.exp(-((np.abs(m.v[:, 0]) - .06 * u) / (.03 * u)) ** 2) * (z > 0); m.v[:, 2] += 0 * w
    s = Surface(m); D.add(hem(m, .009 * u, .016 * u), 'quilt', col); hem_band(D, m, h, h + .03 * u, 'suede', '#543a22', .004); D.add(band(m, m.a['at'], 1.76, 1.91, .004 * u, .006 * u), 'suede', '#543a22')
    for sg in (1, -1):
        ys = np.linspace(.775 * H, h + .004, 30); xs = sg * (np.interp(ys, [h, .6 * H, .7 * H, .8 * H], [.072 * u, .062 * u, .058 * u, .045 * u]) + .012 * u); p, n, W = s.ray(np.stack([xs, ys, np.full(30, .8)], 1), -FW); n = smooth_grid(n, (30, 1), 6); M = strip(p, n, W, .024 * u, .004 * u); orient(M, n.mean(0)); D.add(M, 'suede', '#4f361f'); q = p - np.array([sg, 0, 0]) * .0135 * u + n * .001 * u; D.add(tube(q, .0026 * u, W, 6), 'metal', '#3b3226', metal=.8, rough=.5)
        pocket(D, s, (sg * .125 * u, .565 * H, 0), np.array([1., 0, 0]), UP, -FW, .1 * u, .12 * u, 'quilt', col, thick=.005, puff=.006, stitch=rgb('#3a2816')); 
    fold_collar(D, m, 'suede', '#553b23', .032, .06, .03, .5, .012); return m


def rickley(D):
    H, u = D.H, D.u; dn = '#272d38'; tr = D.bottom(leg=1.9, waist=.53 * H, gap=.022 * u, slack=(1.07, 1.1), stack=.2, seed=9); D.add(hem(tr, .004 * u), 'denim', dn); leg_cuffs(D, tr, 1.79, 1.9, 'denim', '#242932', .004); cargo(D, tr, dn, 'denim', .36 * H, .125, .135, '#6b5a44', -.005, .05, '#8a7a58')
    for L in 'LR': shoe(D, L, 'boot', '#5b4128', '#4a3520', .036, 1.1, 1.14, 1.08, 'suede', '#4e3721', .03)
    sh = D.top(sleeve=1.6, hem=.445 * H, gap=.01 * u, neck=.0, neckdrop=(.03 * u, 0), slack=1.02 if 0 else (1.02, 1.02), taper=.02, seed=10, hemcurve=lambda t: -.012 * H * np.cos(t * 2)); s = Surface(sh); f = (sh.a['at'] < .2); D.add(hem(sh, .003 * u), 'plaid', '#ffffff'); placket(D, s, 0, .765 * H, .44 * H, .034 * u, .002 * u, 'plaid', '#ffffff'); fold_collar(D, sh, 'plaid', '#ffffff', .026, .045, .03, .12, .006, tile=.13); buttons(D, s, [(0, y * H, 0) for y in (.735, .685, .635, .585, .535, .485)], .0085, '#1c1512', holes=4); quilted(D)


def charig(D):
    H, u = D.H, D.u; nv = '#161c30'; gr = '#223524'; tr = D.bottom(leg=1.92, waist=.45 * H, gap=.02 * u, slack=(1.05, 1.06), stack=.14, seed=12); D.add(hem(tr, .004 * u), 'twill', nv); leg_cuffs(D, tr, 1.83, 1.93, 'twill', nv, .002)
    s0 = Surface(tr)
    for sg in (1, -1): placket(D, s0, sg * .075 * H, .44 * H, .385 * H, .003 * u, .0014 * u, 'twill', nv, xf=lambda y, sg=sg: sg * (.06 * H + (.44 * H - y) * .55))
    for L in 'LR': shoe(D, L, 'derby', sole_h=.03, w=1.05, h=1.)
    m = D.top(sleeve=.86, hem=.432 * H, gap=.018 * u, sgap=.024 * u, neck=.0, neckdrop=(.028 * u, 0), slack=(1.035, 1.03), sl=(1.06, 1.05), taper=.02, seed=13, hemcurve=lambda t: -.008 * H * np.cos(t * 2)); s = Surface(m); D.add(hem(m, .004 * u), 'cotton', gr); D.add(band(m, m.a['at'], .79, .865, .0025 * u, .004 * u), 'cotton', gr); hem_band(D, m, .42 * H, .44 * H, 'cotton', gr, .001)
    placket(D, s, 0, .715 * H, .43 * H, .034 * u, .0025 * u, 'cotton', gr, stitch=rgb('#1b2a1d')); buttons(D, s, [(0, y * H, 0) for y in (.68, .625, .57, .515, .46)], .0085, '#1a211b'); fold_collar(D, m, 'cotton', gr, .03, .05, .034, .14, .01)
    p, W, c = ring_at(m, D, np.linspace(0, 6.28, 40)); return m


def soldier(D, rank=0, red='#7d1420', archer=False):
    """Kebab Kingdom uniform: tunic, scale or leather cuirass, belt, boots, helmet."""
    H, u = D.H, D.u; gold = '#c8922e'; tr = D.bottom(leg=1.72, gap=.03 * u, slack=(1.1, 1.08), stack=.1, seed=21); D.add(hem(tr), 'linen', '#3b2c22' if not archer else '#4a4230')
    for L in 'LR': shoe(D, L, 'boot', '#3a2416', '#1d130c', .024, 1.05, 1.05, 1.05, 'leather', '#2c1a10', .1); D.add(band(tr, np.where(tr.v[:, 0] * (1 if L == 'L' else -1) > 0, tr.a['lt'], -1), 1.2, 1.74, .007 * u, .005 * u), 'leather', '#3a2416')
    t = D.top(sleeve=1.55 if not archer else 1.2, hem=.33 * H, gap=.014 * u, sgap=.022 * u, neck=.005, neckdrop=(.012 * u, 0), slack=(1.05, 1.05), sl=(1.12, 1.12), taper=-.12, seed=22); D.add(hem(t, .005 * u), 'cotton', red if not archer else '#5a4a1e'); hem_band(D, t, .33 * H, .352 * H, 'brocade', red, .003); D.add(band(t, t.a['at'], (1.55 if not archer else 1.2) - .12, (1.55 if not archer else 1.2) + .005, .003 * u), 'brocade', red)
    # cuirass
    x = t.copy(); x = clip(x, .3 - x.a['at']); x = clip(x, x.v[:, 1] - (.5 if not archer else .52) * H); x.v = smooth(x.v, x.t, 6) ; x.v += x.n() * (.012 if not archer else .008) * u; D.add(hem(x, .007 * u, .015 * u), 'scale' if not archer else 'leather', ('#8d8a84' if rank < 2 else gold) if not archer else '#5b3a20', metal=.9 if not archer else 0, rough=None); D.add(band(x, -x.v[:, 1], -(.53 if not archer else .55) * H, -(.5 if not archer else .52) * H, .004 * u, .006 * u), 'leather', '#4a2a17'); sx = Surface(x)
    if not archer:  # shoulder plates
        for L, sg in (('L', 1), ('R', -1)):
            y = band(t, np.where(t.v[:, 0] * sg > 0, t.a['at'], -1), -.05, .5, .026 * u, .006 * u, prof=3); D.add(y, 'metal', gold if rank else '#9a968e', metal=1., rough=.36); D.add(band(t, np.where(t.v[:, 0] * sg > 0, t.a['at'], -1), .44, .54, .03 * u, .006 * u), 'metal', gold, metal=1., rough=.32)
    belt(D, t, .5 * H, .05 * u, .006, 'leather', '#3d2010', lift=.016); p, n, W = Surface(t).ray([[0, .5 * H, .8]], -FW, .026 * u); X, Y_, Z = frame(n[0] * [1, 0, 1]); b = lathe([(.0001, .01), (.02, .009), (.03, .004), (.034, 0), (.034, -.004)], 20); b.v = b.v[:, [0, 2, 1]] * [1, -1, 1] * u; D.add(place(b, p[0], X, Y_, Z, D.w('hips')), 'metal', gold, metal=1., rough=.3)
    for L in 'LR': y = band(t if 0 else D.shells[1], np.where(D.shells[1].v[:, 0] * (1 if L == 'L' else -1) > 0, D.shells[1].a['at'], -1), 1.38, 1.9, .016 * u, .005 * u); D.add(y, 'leather', '#4a2a17')
    stand_collar(D, t, .035, 'cotton', red if not archer else '#5a4a1e', lean=.1, open_=.02)
    helmet(D, rank, archer)
    if rank: cape(D, length=.55 * H, col='#6a0f18', fur=False)


def helmet(D, rank=0, archer=False, col='#9a968e', gold='#c8922e'):
    u = D.u; b = D.v[:mh.NB]; hi = D.rig.names.index('head'); hv = b[D.W[:mh.NB, hi] > .95]; top = hv[:, 1].max(); chin = b[mh.target('chin/chin-height-incr')[0], 1].min(); hh = top - chin; up = hv[hv[:, 1] > chin + .62 * hh]; cx, cz = 0, (up[:, 2].min() + up[:, 2].max()) / 2; rx, rz_ = (up[:, 0].max() - up[:, 0].min()) / 2 + .014 * u, (up[:, 2].max() - up[:, 2].min()) / 2 + .016 * u; W = D.w('head'); y0 = chin + .7 * hh; N = 40; ht = top + .012 * u - y0
    if archer:  # cloth wrap cap
        rows = [np.stack([np.sin(a) * rx * r, y0 + ht * y, cz + np.cos(a) * rz_ * r], 1) for a in [np.linspace(0, 2 * np.pi, N + 1)] for r, y in ((1.02, -.12), (1.1, -.05), (1.13, .1), (1.1, .25), (1.06, .34), (1.05, .5), (.9, .85), (.6, 1.07), (.25, 1.14), (.001, 1.15))]; M = loft(rows, np.tile(W, (N + 1, 1)))
        if (M.n() * (M.v - [0, y0, cz])).sum() < 0: M.flip()
        D.add(M, 'linen', '#8a2a1c'); return
    pr = [(.99, -.02), (1.06, -.02), (1.07, .06), (1.05, .12), (1.02, .14), (1.0, .4), (.9, .7), (.7, .93), (.42, 1.1), (.18, 1.22), (.06, 1.36), (.02, 1.62), (.001, 1.66)]; a = np.linspace(0, 2 * np.pi, N + 1); rows = [np.stack([np.sin(a) * rx * r * (1 + .0 * a), np.full(N + 1, y0 + ht * y), cz + np.cos(a) * rz_ * r], 1) for r, y in pr]; M = loft(rows, np.tile(W, (N + 1, 1)))
    if (M.n() * (M.v - [0, y0, cz])).sum() < 0: M.flip()
    D.add(M, 'metal', gold if rank >= 2 else col, metal=1., rough=.34); o = np.array([0, y0, cz])
    r2 = [np.stack([np.sin(a) * rx * r, np.full(N + 1, y0 + ht * y), cz + np.cos(a) * rz_ * r], 1) for r, y in ((1.05, -.06), (1.12, -.05), (1.13, .1), (1.07, .13))]; R = loft(r2, np.tile(W, (N + 1, 1)))
    if (R.n() * (R.v - o)).sum() < 0: R.flip()
    D.add(R, 'brocade' if rank else 'metal', gold if not rank else '#7d1420', metal=0 if rank else 1., rough=.35)
    D.add(place(box(.018 * u, .075 * u, .006 * u), np.array([0, y0 - .02 * u, cz + rz_ * 1.12]), *np.eye(3), W), 'metal', gold, metal=1., rough=.35)  # nasal
    q = np.linspace(-2.2, 2.2, 21); av = [np.stack([np.sin(q + np.pi) * rx * r, y0 - ht * y * np.ones(21) - 0 * q, cz + np.cos(q + np.pi) * rz_ * r], 1) for r, y in ((1.04, -.05), (1.1, .25), (1.12, .6), (1.2, .95))]; V = loft(av, np.tile(D.w(('head', .9), ('neck', .1)), (21, 1)))
    if (V.n() * (V.v - o)).sum() < 0: V.flip()
    I = V.copy().flip(); D.add(V, 'scale', '#8d8a84', metal=.9); D.add(I, 'leather', '#2c1a10')
    if rank:  # plume
        k = np.linspace(0, 1, 12); pts = np.stack([0 * k, y0 + ht * 1.5 + .11 * u * np.sin(k * 2.4), cz + .01 * u - .13 * u * k], 1); D.add(tube(pts, np.interp(k, [0, .2, .8, 1], [.008, .028, .024, .004]) * u, np.tile(W, (12, 1)), 10), 'fleece', '#8e1018', tile=.04)


def villager(D, top='#7a4a2a', legs='#3a3d45', shoe_='#33241a', kind='shirt', layer='cotton', tl='twill', vest=None, apron=None, sleeve=1.9, seed=31, hem_=None, belt_=True, scarf_=None, cap=None, straps=None, cuffs=None):
    H, u = D.H, D.u; tr = D.bottom(leg=1.92, gap=.018 * u, slack=(1.06, 1.06), stack=.14, seed=seed); D.add(hem(tr, .004 * u), tl, legs); leg_cuffs(D, tr, 1.84, 1.93, tl, legs, .002)
    for L in 'LR': shoe(D, L, 'boot' if kind != 'neat' else 'derby', shoe_, '#1b1410', .026, 1., 1.03, 1.02, 'leather', shaft=.03 if kind != 'neat' else 0)
    h = (.47 if hem_ is None else hem_) * H
    if kind == 'hoodie': hoodie(D, top, h, seed=seed + 1); s = None
    else:
        m = D.top(sleeve=sleeve, hem=h, gap=.014 * u, sgap=.018 * u, neck=0, neckdrop=(.022 * u, 0), slack=(1.04, 1.03), sl=(1.07, 1.1), taper=.03, seed=seed + 1); s = Surface(m); D.add(hem(m, .004 * u), layer, top); D.add(band(m, m.a['at'], sleeve - .12, sleeve + .005, .003 * u), layer, cuffs or top)
        if layer != 'fleece': placket(D, s, 0, D.J['neck'][1] - .03 * u, h + .004, .032 * u, .0025 * u, layer, top); ys = np.linspace(D.J['neck'][1] - .06 * u, h + .05 * u, 5); buttons(D, s, [(0, y, 0) for y in ys], .0085, '#d8cfbf' if layer != 'plaid' else '#1c1512'); fold_collar(D, m, layer, top, .028, .046, .03, .13, .008)
        else: stand_collar(D, m, .018, 'rib', top, open_=.0)
        if vest:
            v = clip(m.copy(), .22 - m.a['at']); z = v.v[:, 2] - D.J['chest'][2]; v = clip(v, np.where(z > 0, np.abs(v.v[:, 0]) - np.interp(v.v[:, 1], [h, .62 * H, .8 * H], [.03 * u, .035 * u, .06 * u]), .2)); v = clip(v, v.v[:, 1] - h - .01 * u); v.v = smooth(v.v, v.t, 3) + v.n() * .008 * u; D.add(hem(v, .006 * u), 'suede', vest)
        if apron:
            a = m.copy(); z = a.v[:, 2] - D.J['chest'][2]; a = clip(a, z - .01 * u); a = clip(a, .1 - a.a['at']); a = clip(a, np.interp(a.v[:, 1], [.5 * H, .6 * H, .74 * H], [.3 * u, .15 * u, .085 * u]) - np.abs(a.v[:, 0])); a = clip(a, .735 * H - a.v[:, 1]); a.v = smooth(a.v, a.t, 4) + a.n() * .008 * u; D.add(hem(a, .004 * u), 'linen', apron); belt(D, m, .6 * H, .022 * u, .003, 'linen', apron, lift=.012)
            for sg in (1, -1): ys = np.linspace(.73, .8, 8) * H; placket(D, s, sg * .07 * u, ys[0], ys[-1], .022 * u, .004 * u, 'linen', apron)
        if straps:
            for sg in (1, -1):
                for bk in (0, 1): placket(D, s, sg * .075 * u, D.J['neck'][1] - .025 * u, h + .003, .026 * u, .004 * u, 'rib', straps, back=bool(bk), tile=.1)
    if scarf_ and s: scarf(D, s, scarf_)
    if belt_ and kind != 'hoodie' and h > .44 * H: belt(D, tr, h - .006 * u, .034 * u, .004, 'leather', '#3b2212', lift=.006)
    if cap: cap_(D, cap)


def robe(D, col='#3a5a4a', trim='#b98a3a', layer='linen', inner='#d8c9ac', sash='#8a2f1c', head=None, sleeve=1.8, seed=41, hem_=.1, hood_=None, vest=None):
    """Long tunic or gown to the ankle with a sash."""
    H, u = D.H, D.u; tr = D.bottom(leg=1.9, gap=.012 * u, seed=seed, sim=False); D.add(hem(tr), 'linen', '#4a3c2c')
    for L in 'LR': shoe(D, L, 'derby', '#5a3a20', '#24170e', .016, .95, 1., 1., 'leather')
    m = D.top(sleeve=sleeve, hem=hem_ * H, gap=.016 * u, sgap=.026 * u, neck=.0, neckdrop=(.02 * u, 0), slack=(1.06, 1.02), sl=(1.12, 1.1), taper=-.16, seed=seed + 1, bend=.15); s = Surface(m); D.add(hem(m, .005 * u), layer, col); hem_band(D, m, hem_ * H, hem_ * H + .035 * u, 'brocade', trim, .003); D.add(band(m, m.a['at'], sleeve - .13, sleeve + .005, .004 * u), 'brocade', trim); belt(D, m, .6 * H, .07 * u, .006, 'cotton', sash, lift=.006); placket(D, s, 0, D.J['neck'][1] - .02 * u, .6 * H, .05 * u, .003 * u, 'brocade', trim)
    if vest: v = clip(m.copy(), .15 - m.a['at']); z = v.v[:, 2] - D.J['chest'][2]; v = clip(v, np.where(z > 0, np.abs(v.v[:, 0]) - .07 * u, .2)); v = clip(v, v.v[:, 1] - .42 * H); v.v = smooth(v.v, v.t, 4) + v.n() * .012 * u; D.add(hem(v, .006 * u), 'brocade', vest)
    if not hood_: stand_collar(D, m, .02, 'brocade', trim, open_=.1)
    return m


def cap_(D, col, back=False, layer='cotton', brim='#8e1018'):
    """Baseball cap (back=True wears it backwards) or flat cap."""
    u = D.u; b = D.v[:mh.NB]; hi = D.rig.names.index('head'); hv = b[D.W[:mh.NB, hi] > .95]; top = hv[:, 1].max(); chin = b[mh.target('chin/chin-height-incr')[0], 1].min(); hh = top - chin; up = hv[hv[:, 1] > chin + .68 * hh]; cz = (up[:, 2].min() + up[:, 2].max()) / 2; rx, rz_ = (up[:, 0].max() - up[:, 0].min()) / 2 + .01 * u, (up[:, 2].max() - up[:, 2].min()) / 2 + .012 * u; W = D.w('head'); y0 = chin + .72 * hh; ht = top + .014 * u - y0; N = 48; a = np.linspace(0, 2 * np.pi, N + 1)
    pr = [(.985, .0), (1.0, 0), (1.03, .02), (1.03, .14), (1.02, .17), (1.03, .4), (.95, .68), (.76, .88), (.48, 1.0), (.2, 1.05), (.001, 1.06)]; rib = 1 + .008 * np.abs(np.cos(a * 3)) ** 8; rows = [np.stack([np.sin(a) * rx * r, np.full(N + 1, y0 + ht * y), cz + np.cos(a) * rz_ * r], 1) for r, y in pr]; M = loft(rows, np.tile(W, (N + 1, 1)))
    if (M.n() * (M.v - [0, y0, cz])).sum() < 0: M.flip()
    D.add(M, layer, col); f = -1 if back else 1; q = np.linspace(-1.05, 1.05, 19); br = []
    for s in (0, .35, .7, 1.): e = (rx * 1.02, rz_ * 1.02); br.append(np.stack([np.sin(q) * e[0] * (1 - .04 * s), y0 + .01 * u - .012 * u * s - .035 * u * s * np.abs(q) ** 2 * .6, cz + f * (np.cos(q) * e[1] + s * .075 * u * np.clip(np.cos(q * 1.35), 0, 1) ** .5)], 1))
    T = loft(br, np.tile(W, (19, 1))); orient(T, UP); B = T.copy().flip(); B.v = B.v - UP * .005 * u; E = loft([br[-1], br[-1] - UP * .005 * u], np.tile(W, (19, 1))); E2 = E.copy().flip(); [D.add(x, layer, col if not brim else brim) for x in (T, B, E, E2)]; bt = lathe([(.01, 0), (.009, .004), (.0001, .006)], 12); bt.v *= u; D.add(place(bt, np.array([0, y0 + ht * 1.05, cz]), *np.eye(3), W), layer, col)


def straw_hat(D, col='#b8923f', band_='#7a2a1a', size=1.): 
    u = D.u; b = D.v[:mh.NB]; hi = D.rig.names.index('head'); hv = b[D.W[:mh.NB, hi] > .95]; top = hv[:, 1].max(); chin = b[mh.target('chin/chin-height-incr')[0], 1].min(); hh = top - chin; up = hv[hv[:, 1] > chin + .68 * hh]; cz = (up[:, 2].min() + up[:, 2].max()) / 2; rx, rz_ = (up[:, 0].max() - up[:, 0].min()) / 2 + .012 * u, (up[:, 2].max() - up[:, 2].min()) / 2 + .014 * u; W = D.w('head'); y0 = chin + .76 * hh; ht = top + .03 * u - y0; N = 48; a = np.linspace(0, 2 * np.pi, N + 1); wv = .006 * u * np.sin(a * 3)
    for pr, c in (([(2.0, -.12), (2.02, -.1), (1.6, -.02), (1.15, .03), (1.03, .08), (1.0, .45), (.92, .85), (.7, 1.02), (.3, 1.0), (.001, .98)], col), ([(1.0, .0), (1.5, -.05), (2.0, -.12)], col), ([(1.045, .08), (1.06, .1), (1.045, .34), (1.01, .36)], band_)):
        rows = [np.stack([np.sin(a) * rx * r, y0 + ht * y + wv * max(0, r - 1), cz + np.cos(a) * rz_ * r], 1) for r, y in pr]; M = loft(rows, np.tile(W, (N + 1, 1)))
        if (M.n() @ UP).sum() * (1 if len(pr) != 3 else -1) < 0: M.flip()
        D.add(M, 'linen' if c == col else 'cotton', c, tile=.06 if c == col else None)
