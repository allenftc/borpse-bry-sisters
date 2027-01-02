"""Hair built from alpha cards, curls and a scalp cap. Strand texture: public/rpg/chars/hair.webp (4 columns of tufts, root at v=0)."""
import numpy as np
import mh, raster
from cloth import *


class Head:
    def __init__(s, v, W, rig):
        s.rig = rig; hi = rig.names.index('head'); bq = raster.quads(mh.group('body')[0]); s.W1 = np.zeros(len(rig.names)); s.W1[hi] = 1
        k = (W[:mh.NB, hi] > .5)[bq].all(1); b = v[:mh.NB]; hv = b[W[:mh.NB, hi] > .9]; J = rig.J[hi]
        chin = b[mh.tb('chin/chin-height-incr')[0]]; s.chin = chin[:, 1].min(); s.top = hv[:, 1].max(); s.h = s.top - s.chin; s.c = np.array([0, s.chin + s.h * .58, (hv[:, 2].min() + hv[:, 2].max()) / 2 - .02 * s.h]); s.zr = (hv[:, 2].max() - hv[:, 2].min()) / 2; s.xr = np.abs(hv[:, 0]).max()
        s.m = Mesh(b, bq[k], {'W': W[:mh.NB], 'id': np.arange(mh.NB)}).compact(); ear = np.zeros(mh.NB, bool)
        for L in 'lr':
            i, d = mh.tb(f'ears/{L}-ear-scale-incr'); n_ = np.linalg.norm(d, axis=1); ear[i[n_ > .3 * n_.max()]] = True
        s.v = v; az, hh = s.polar(s.m.v); e = ear[s.m.a['id'].astype(int)]; s.ear = ((hh - np.median(hh[e])) / .15) ** 2 + ((az - np.median(az[e])) / 15) ** 2 < 1

    def polar(s, p):
        """Azimuth in degrees (0 front, 90 side, 180 back; symmetric) and height fraction chin..top."""
        q = p - s.c; return np.degrees(np.abs(np.arctan2(q[:, 0], q[:, 2]))), (p[:, 1] - s.chin) / s.h

    def scalp(s, line, asym=0.):
        """Signed distance-ish to the hairline (positive = hair); line = [(azimuth, height fraction)]."""
        az, h = s.polar(s.m.v); f = h - np.interp(az, *np.array(line).T)
        return np.where((h < .3) & (s.m.v[:, 2] > s.c[2] - .3 * s.zr), -1., f)  # never on the throat


def sample(m, w, n, r):
    """n random surface points, by per-triangle weight, roughly evenly spread."""
    a = np.linalg.norm(np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]]), axis=1) * w; k = 5 * n; i = r.choice(len(a), k, p=a / a.sum()); u = r.random((k, 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; b = np.c_[1 - u.sum(1), u]
    p = (m.v[m.t[i]] * b[..., None]).sum(1); rad = np.sqrt(a.sum() / 2 / n) * .72; tr = cKDTree(p); dead = np.zeros(k, bool); out = []
    for q in range(k):
        if dead[q]: continue
        out.append(q); dead[tr.query_ball_point(p[q], rad)] = True
        if len(out) >= n: break
    o = np.array(out); return p[o], i[o], b[o]


def cards(pts, nrm, dirs, length, width, W, r, seg=3, droop=.3, bend=0., col=(.02, .018, .016), var=.25, cols=(0, 4), lift=.0, curl=None, cross=False, flow=None):
    """Tapered alpha cards growing from pts along dirs. Normals are bent towards the head's for soft shading."""
    k = len(pts); L = np.broadcast_to(length, (k,)) * (1 + r.uniform(-var, var, k)); w = np.broadcast_to(width, (k,)) * (1 + r.uniform(-.2, .2, k)); d = dirs / np.linalg.norm(dirs, axis=1, keepdims=True); side = np.cross(d, nrm); side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    a = r.uniform(-.5, .5, k)[:, None]; side = side * np.cos(a) + np.cross(d, side) * np.sin(a); V, N, U, C, T = [], [], [], [], []; p = pts + nrm * lift; c0 = r.integers(cols[0], cols[1], k); tone = r.uniform(.75, 1.3, k)[:, None] * np.array(col)
    for s in range(seg + 1):
        t = s / seg; q = p + d * (L * t)[:, None] + (-nrm * droop + np.array([0, -1, 0]) * bend) * (L * t * t)[:, None]; ww = (w * (1 - .35 * t) / 2)[:, None]
        for e in (-1, 1): V.append(q + side * ww * e); N.append(nrm * .8 + d * .35 * t + side * e * .25); U.append(np.stack([(c0 + .5 + e * .46) / 4, np.full(k, .02 + .96 * t)], 1)); C.append(tone * (.55 + .6 * t))
    o = np.arange(k); G = lambda s, e: (s * 2 + e) * k + o
    for s in range(seg): T += [np.stack([G(s, 0), G(s, 1), G(s + 1, 1)], 1), np.stack([G(s, 0), G(s + 1, 1), G(s + 1, 0)], 1)]
    n = np.concatenate(N); n /= np.linalg.norm(n, axis=1, keepdims=True); return Mesh(np.concatenate(V), np.concatenate(T), {'W': np.tile(W, (len(V) * k, 1)), 'uv': np.concatenate(U), 'col': np.concatenate(C), 'nrm': n, 'ao': np.ones(len(V) * k), 'cid': np.tile(np.arange(k), len(V)) * 1.})


def ringlets(pts, nrm, dirs, length, rad, turns, width, W, r, seg=14, col=(.02, .015, .012), hang=.5):
    """Helical ribbons: real curls with depth."""
    k = len(pts); V, N, U, C, T = [], [], [], [], []; d = dirs / np.linalg.norm(dirs, axis=1, keepdims=True); a = np.cross(d, [0, 1, .01]); a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9; b = np.cross(d, a); ph = r.uniform(0, 6.28, k); sg = np.sign(r.random(k) - .5); L = np.broadcast_to(length, (k,)) * r.uniform(.7, 1.3, k); R = np.broadcast_to(rad, (k,)) * r.uniform(.7, 1.3, k); tn = turns * r.uniform(.8, 1.2, k); tone = r.uniform(.7, 1.4, k)[:, None] * np.array(col)
    def pos(t):
        g = ph + sg * tn * 6.283 * t; q = np.minimum(1, t * 3); return pts + d * (L * t)[:, None] + np.array([0, -1, 0]) * (L * hang * t * t)[:, None] + (a * np.cos(g)[:, None] + b * np.sin(g)[:, None]) * (R * q)[:, None]
    for s in range(seg + 1):
        t = s / seg; p = pos(t); tg = pos(t + .01) - pos(t - .01); tg /= np.linalg.norm(tg, axis=1, keepdims=True); ax = pts + d * (L * t)[:, None] + np.array([0, -1, 0]) * (L * hang * t * t)[:, None]; out = p - ax; out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; sd = np.cross(tg, out); w = (width * (1 - .5 * t) / 2)
        for e in (-1, 1): V.append(p + sd * w * e); N.append(out * .7 + nrm * .7 + sd * e * .3); U.append(np.stack([np.full(k, (3.5 + e * .45) / 4), np.full(k, .05 + .4 * t)], 1)); C.append(tone * (.5 + .7 * t))
    o = np.arange(k); G = lambda s, e: (s * 2 + e) * k + o
    for s in range(seg): T += [np.stack([G(s, 0), G(s, 1), G(s + 1, 1)], 1), np.stack([G(s, 0), G(s + 1, 1), G(s + 1, 0)], 1)]
    n = np.concatenate(N); n /= np.linalg.norm(n, axis=1, keepdims=True); return Mesh(np.concatenate(V), np.concatenate(T), {'W': np.tile(W, (len(V) * k, 1)), 'uv': np.concatenate(U), 'col': np.concatenate(C), 'nrm': n, 'ao': np.ones(len(V) * k), 'cid': np.tile(np.arange(k), len(V)) * 1.})


LINE = [(0, .8), (25, .79), (45, .73), (58, .66), (68, .5), (80, .47), (88, .6), (100, .55), (112, .36), (135, .24), (180, .2)]
def short(head, line=LINE, length=.03, top=None, width=.014, n=1500, col=(.012, .011, .011), spike=.6, seed=3, cap=.35, fringe=1.0, swirl=.35, curly=0., volume=0., part=0., sidelen=.6, sweep=0., f=None, shell=True, loft=None):
    """Short cut: cap + cards. Flow: crown outwards, front forwards, sides and back down. length/top in head heights."""
    r = np.random.default_rng(seed); H = head.h; m = head.m; f = head.scalp(line) if f is None else f; f[head.ear] = -1; tri = (f[m.t] > 0).all(1); up = np.clip((m.v[:, 1] - head.chin) / H, 0, 1); vol = np.zeros(len(m.v)); nn = m.n(); nn = smooth(nn, m.t, 8); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    if loft is not None: tri = (f[m.t] > 0).any(1) & (f[m.t].mean(1) > -.03)
    top = length if top is None else top; inside = np.clip(f / .12, 0, 1)
    tw = .35 + .65 * np.clip(f[m.t].mean(1) / .1, 0, 1) if loft is None else 1 + 2.2 * (f[m.t].mean(1) < .07)

    p, i, b = sample(m if loft is None else Mesh(m.v + loft, m.t), tri * tw, n, r); N = (nn[m.t[i]] * b[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True); F = (f[m.t[i]] * b).sum(1)
    if loft is not None: q = F > .002; p, i, b, N, F = p[q], i[q], b[q], N[q], F[q]
    az, h = head.polar(p); crown = head.c + np.array([.0, H * .4, -head.zr * .45])
    fl = p - crown; fl[:, 1] *= .4; t = np.cross(N, fl); fl = fl / np.linalg.norm(fl, axis=1, keepdims=True) + t / (np.linalg.norm(t, axis=1, keepdims=True) + 1e-9) * swirl; side = np.clip((.86 - h) / .2, 0, 1)[:, None]; fl = fl * (1 - side) + np.array([0, -1, .12 * 0]) * side; fl -= N * (fl * N).sum(1, keepdims=True); fl /= np.linalg.norm(fl, axis=1, keepdims=True) + 1e-9
    L = (length * sidelen + (top - length * sidelen) * np.clip((h - .55) / .3, 0, 1)) * H * ((.35 + .65 * np.clip(F / .1, 0, 1)) if loft is None else (1 + .12 * np.clip(1 - F / .08, 0, 1) * (az < 60))); front = np.clip(1 - az / 50, 0, 1) * np.clip((.97 - h) / .1, 0, 1); d = N * spike * (1 - .55 * side) * (1 - .3 * front[:, None] * fringe) + fl + r.normal(size=p.shape) * .22 + np.array([0, 1, .15]) * sweep * np.clip(1.3 - az / 60, 0, 1)[:, None] * np.clip((h - .8) / .1, 0, 1)[:, None]
    out = [cards(p, N, d, L, width * H, head.W1, r, seg=2, cols=(0, 3), droop=.25 if spike > .5 else .45, col=col, lift=(volume * .6 + cap * .5 * length * sidelen) * H)] if not curly else [ringlets(p, N, d * .6 + N * .5, L, curly * H, 1.6, width * H * .5, head.W1, r, 9, col, .2)]
    if not shell: return join(out), f
    # opaque cap a few millimetres up hides the skin between the cards
    c = clip(Mesh(m.v, m.t, {'W': m.a['W'], 'f': f, 'n': nn}), f - .022); c.v = c.v + c.a['n'] * (np.clip(c.a['f'] / .1, 0, 1) * (cap * (length * sidelen + (top - length * sidelen) * np.clip(((c.v[:, 1] - head.chin) / H - .55) / .3, 0, 1)) + volume) * H)[:, None]; q = c.v - head.c; c.a = {'W': np.tile(head.W1, (len(c.v), 1)), 'uv': np.stack([.85 + .06 * np.abs(((np.arctan2(q[:, 0], q[:, 2]) * 6) % 2) - 1), .1 + .2 * np.abs((q[:, 1] / H * 6) % 2 - 1)], 1), 'col': np.tile(np.array(col) * .55, (len(c.v), 1)), 'nrm': c.n(), 'ao': np.ones(len(c.v)), 'cid': np.zeros(len(c.v))}
    return join([c] + out), f


def afro(head, length=.33, n=620, col=(.0125, .0078, .006), seed=9, rad=.05, line=None, seg=14, width=.024):
    """Big loose curls: an inner mass plus layers of corkscrew ribbons at several depths."""
    r = np.random.default_rng(seed); H = head.h; f = head.scalp(line or [(0, .84), (30, .82), (46, .78), (62, .7), (76, .56), (90, .34), (110, .08), (180, -.04)]); m = head.m; nn = smooth(m.n(), m.t, 10); nn /= np.linalg.norm(nn, axis=1, keepdims=True); p, i, b = sample(m, (f[m.t] > 0).all(1) * 1., n, r); N = (nn[m.t[i]] * b[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True); c = head.c + [0, .06 * H, -.04 * H]; d = p - c; d /= np.linalg.norm(d, axis=1, keepdims=True); out = []
    az, h = head.polar(p); L = length * H * (.72 + .28 * np.clip((h - .3) / .4, 0, 1)); L = L * np.clip(.42 + (az + np.clip(h - .9, 0, 1) * 500) / 130, .44, 1)
    for k, (o, l, rr) in enumerate(((.25, .6, 1.), (.5, .55, 1.1), (.72, .4, 1.))): q = p + d * (L * o)[:, None] + r.normal(size=p.shape) * .03 * H; dd = d + r.normal(size=p.shape) * .55; out.append(ringlets(q, d, dd, L * l, rad * H * rr, 1.9, width * H, head.W1, r, seg, col, .25))
    a = clip(Mesh(m.v, m.t, {'W': m.a['W'], 'f': f, 'n': nn}), f - .05 - .09 * np.clip(1 - head.polar(m.v)[0] / 70, 0, 1)); g = np.clip(a.a['f'] / .12, 0, 1) ** .6; dr = a.v - c; dr /= np.linalg.norm(dr, axis=1, keepdims=True); a.v = a.v + dr * (g * length * H * .62 * np.clip(.25 + head.polar(a.v)[0] / 120, 0, 1))[:, None]; q = a.v - c; a.a = {'W': np.tile(head.W1, (len(a.v), 1)), 'uv': np.stack([.85 + .06 * np.abs(((np.arctan2(q[:, 0], q[:, 2]) * 5) % 2) - 1), .1 + .2 * np.abs((q[:, 1] / H * 6) % 2 - 1)], 1), 'col': np.tile(np.array(col) * .3, (len(a.v), 1)), 'nrm': a.n(), 'ao': np.ones(len(a.v)), 'cid': np.zeros(len(a.v))}
    o = join(out); q = head.polar(o.v); bad = (q[0] < 58) & (q[1] < .78 + .13 * np.clip((52 - q[0]) / 15, 0, 1)); bad[bad] = np.linalg.norm((o.v[bad] - head.c)[:, [0, 2]], axis=1) < .75 * H; id = np.concatenate([x.a['cid'] + 1e4 * j for j, x in enumerate(out)]); o = o.keep(~np.isin(id, id[bad])[o.t[:, 0]])  # no curl hangs into the face
    return join([a, o]), f
