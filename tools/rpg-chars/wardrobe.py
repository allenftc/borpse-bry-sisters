"""Shared pieces of clothing, sized from the body they are put on."""
import numpy as np
import mh, raster
from cloth import *

LAYERS = ['cotton', 'twill', 'denim', 'fleece', 'rib', 'leather', 'quilt', 'plaid', 'rubber', 'metal', 'scale', 'linen', 'brocade', 'plain', 'suede', 'stripe']
TILE = dict(cotton=.12, twill=.07, denim=.09, fleece=.09, rib=.05, leather=.16, quilt=.17, plaid=.15, rubber=.1, metal=.2, scale=.16, linen=.14, brocade=.16, plain=.25, suede=.14, stripe=.1)
def rgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2


class Dresser:
    """Holds a body and everything worn so far. Lengths scale with s.k (body height / 1.7 m)."""
    def __init__(s, v, W, rig, spec):
        s.v, s.W, s.rig, s.spec = v, W, rig, spec; s.H = spec['height'] / spec.get('top', 1.); s.parts = []; s.J = {n: rig.J[i] for i, n in enumerate(rig.names)}; s.u = spec.get('unit', s.H / 1.5)
        fv, _ = mh.group('helper-tights'); ids, inv = np.unique(fv, return_inverse=True); q = inv.reshape(-1, 4); V, WW = v[ids], W[ids]; s.shells = []
        for _ in range(3):
            t = raster.quads(q); s.shells.append(Mesh(V, t, s.fields(V, WW))); q, (V, WW) = subdivide_quads(q, [V, WW])
        bq = raster.quads(mh.group('body')[0]); s.body = Mesh(v[:mh.NB], bq, {'W': W[:mh.NB]}); s.bodyf = s.fields(v[:mh.NB], W[:mh.NB]); cs = s.shells[1].copy(); n0 = cs.n(); sv = smooth(cs.v, cs.t, 10, .5); cs.v = sv + n0 * np.clip(((cs.v - sv) * n0).sum(1), 0, None)[:, None]; s.cshell = cs; s.col = Collider(cs); s.hide = np.zeros(mh.NB, bool)
        t = s.shells[2].v; mid = np.abs(t[:, 0]) < .012 * s.u; s.crotch = t[mid & (s.shells[2].a['W'][:, s.rig.names.index('hips')] > .2)][:, 1].min()

    def w(s, *bones):
        o = np.zeros(len(s.rig.names))
        for b in bones: n, x = b if isinstance(b, tuple) else (b, 1.); o[s.rig.names.index(n)] += x
        return o / o.sum()

    def fields(s, V, W):
        """Body coordinates: at = along the arm (1 elbow, 2 wrist; -1 off the arm), lt = down the leg (0 hip, 1 knee, 2 ankle), th = angle round the torso, side."""
        J, R = s.J if hasattr(s, 'J') else None, s.rig.names.index; at = np.full(len(V), -1.); side = np.sign(V[:, 0])
        for L, sg in (('L', 1), ('R', -1)):
            a, e, w = J['arm' + L], J['fore' + L], J['hand' + L]; arm = W[:, [R(b + L) for b in ('arm', 'fore', 'twist', 'hand')]].sum(1); k = (arm > .02) & (V[:, 0] * sg > 0)
            d1 = e - a; l1 = np.linalg.norm(d1); t1 = (V - a) @ d1 / l1 ** 2; d2 = w - e; t2 = (V - e) @ d2 / (d2 @ d2); b = (d1 / l1 + d2 / np.linalg.norm(d2)); past = (V - e) @ b > 0
            at[k] = np.where(past, 1 + np.maximum(t2, 0), np.minimum(t1, 1))[k]
        hy, ky, ay = J['thighL'][1], J['shinL'][1], J['footL'][1]; y = V[:, 1]; lt = np.where(y > ky, (hy - y) / (hy - ky), 1 + (ky - y) / (ky - ay))
        return {'W': W, 'at': at, 'lt': lt, 'y': y.copy(), 'th': np.arctan2(V[:, 0], V[:, 2] - J['spine2'][2] * .6), 'p0': V.copy()}

    def loosen(s, m, gap, smoothing=12, drape=None):
        """Inflate a shell off the body and smooth the anatomy away."""
        g = np.broadcast_to(np.asarray(gap, float), (len(m.v),)); m.v = m.v + m.n() * g[:, None]; m.v = smooth(m.v, m.t, smoothing, .5)
        for _ in range(3): m.v = s.col.push(m.v, g); m.v = smooth(m.v, m.t, 2, .4)
        m.v = s.col.push(m.v, g * .8); return m

    def hang(s, m, top, taper=.12, axis=None, arms=None):
        """Below `top`, cloth falls from the widest point above instead of following the body back in."""
        zc = s.J['spine2'][2] if axis is None else axis; d = m.v - [0, 0, zc]; th = np.arctan2(d[:, 0], d[:, 2]); r = np.hypot(d[:, 0], d[:, 2]); k = (m.v[:, 1] < top) & (m.a['at'] < .15); nb = 48; b = ((th + np.pi) / (2 * np.pi) * nb).astype(int) % nb
        o = np.argsort(-m.v[:, 1]); run = np.zeros(nb); ly = np.full(nb, top); new = r.copy()
        for i in o:
            if not k[i]: continue
            j = b[i]; y = m.v[i, 1]; run[j] -= max(0, ly[j] - y) * taper; ly[j] = y; run[j] = max(run[j], r[i]); new[i] = max(r[i], np.mean([run[j - 1], run[j], run[(j + 1) % nb]]))
        m.v[:, 0] = np.where(k, np.sin(th) * new, m.v[:, 0]); m.v[:, 2] = np.where(k, np.cos(th) * new + zc, m.v[:, 2]); m.v = smooth(m.v, m.t, 3, .4); return m

    def extend(s, m, hem, flare=0.):
        """Continue a top below the crotch as a free-hanging skirt of cloth down to hem."""
        L = min((l for l in loops(m.t) if len(l) > 12), key=lambda l: m.v[l, 1].mean()); p = m.v[L]; y0 = p[:, 1].mean(); k = len(L); step = np.linalg.norm(np.roll(p, -1, 0) - p, axis=1).mean(); n = max(2, int(np.ceil((y0 - hem) / step))); c = p.mean(0); V, A = [m.v], {q: [x] for q, x in m.a.items()}; T = [m.t]; o = len(m.v); prev = L; i = np.arange(k); j = (i + 1) % k
        q = p.copy()
        for _ in range(6): q = (np.roll(q, 1, 0) + np.roll(q, -1, 0) + 2 * q) / 4
        sh = s.shells[1]; tree = cKDTree(sh.v)
        for r in range(1, n + 1):
            t = r / n; x = p * (1 - min(1, t * 2)) + q * min(1, t * 2); x = x + (x - c) * [1, 0, 1] * flare * t; x[:, 1] = p[:, 1] * (1 - t) + hem * t; cur = o + i; o += k; T.append(np.concatenate([np.stack([prev[j], prev[i], cur[i]], 1), np.stack([prev[j], cur[i], cur[j]], 1)])); prev = cur
            _, e = tree.query(x, k=6); W = sh.a['W'][e].mean(1); f = s.fields(x, W); f['at'][:] = -1; V.append(x)
            for z in A: A[z].append(f[z] if z in f else np.repeat(m.a[z][L[:1]], k, 0))
        o = Mesh(np.concatenate(V), np.concatenate(T), {z: np.concatenate(x) for z, x in A.items()}); w = np.clip((y0 + .1 * s.u - o.v[:, 1]) / (.1 * s.u), 0, 1); o.a['W'] = smooth(o.a['W'], o.t, 14, .6, w); return o

    def add(s, m, layer, color, rough=None, metal=0., tile=None, rep=None, ao=True, uvdone=False, vcol=None, tag='cloth'):
        """Register a finished piece. color: '#hex' or linear rgb; uv in metres unless present."""
        c = rgb(color) if isinstance(color, str) else np.asarray(color, float); n = len(m.v)
        if 'uv' not in m.a: s.panel_uv(m); n = len(m.v)
        m.a['uv'] = m.a['uv'] / (tile or TILE[layer]); m.a['col'] = np.broadcast_to(c, (n, 3)) * (1 if vcol is None else vcol)
        m.a['mat'] = np.tile([LAYERS.index(layer), -1 if rough is None else rough, metal], (n, 1)).astype(float); m.a.setdefault('ao', np.ones(n)); m.tag = tag
        if len(m.a['W'][0]) < len(s.rig.names): m.a['W'] = np.pad(m.a['W'], ((0, 0), (0, len(s.rig.names) - m.a['W'].shape[1])))
        s.parts.append(m); return m

    def panel_uv(s, m):
        """Cylindrical texture coordinates per cloth panel (torso, sleeves, legs); panel borders and wrap seams get split vertices."""
        a = m.a; T = m.t; n = len(m.v); J = s.J; at = a['at']; legs = a.get('legs', np.zeros(n)) > .5; arm = at > .08; pid = np.where(arm, np.where(m.v[:, 0] > 0, 1, 2), np.where(legs, np.where(m.v[:, 0] > 0, 3, 4), 0)); tp = np.sort(pid[T], 1)[:, 1]
        V, A, TT, o = [], {k: [] for k in a}, [], 0; UV = []
        for p in range(5):
            t = T[tp == p]
            if not len(t): continue
            if p == 0: d = m.v - [0, 0, J['spine2'][2]]; ang = np.arctan2(-d[:, 0], -d[:, 2]) * -1; ang = np.arctan2(d[:, 0], d[:, 2]); h = m.v[:, 1]; r = np.hypot(d[:, 0], d[:, 2])
            elif p < 3:
                L = 'LR'[p - 1]; A0, E, H = J['arm' + L], J['fore' + L], J['hand' + L]; u1 = (E - A0) / np.linalg.norm(E - A0); u2 = (H - E) / np.linalg.norm(H - E); f = at >= 1; d = np.where(f[:, None], m.v - E, m.v - A0); ax = np.where(f[:, None], u2, u1); l = (d * ax).sum(1); q = d - ax * l[:, None]
                zz = np.array([0, 0, 1.]); xx = np.cross(ax, zz); ang = np.arctan2((q * xx).sum(1), q[:, 2]) ; h = np.where(f, np.linalg.norm(E - A0) + l, l); r = np.linalg.norm(q, axis=1)
            else:
                L = 'LR'[p - 3]; x = np.interp(m.v[:, 1], [J['foot' + L][1], J['shin' + L][1], J['thigh' + L][1]], [J[b + L][0] for b in ('foot', 'shin', 'thigh')]); z = np.interp(m.v[:, 1], [J['foot' + L][1], J['shin' + L][1], J['thigh' + L][1]], [J[b + L][2] for b in ('foot', 'shin', 'thigh')]); d = np.stack([m.v[:, 0] - x, m.v[:, 2] - z], 1); ang = np.arctan2(d[:, 0], d[:, 1]); h = m.v[:, 1]; r = np.hypot(d[:, 0], d[:, 1])
            R = np.median(r[np.unique(t)]); c = ang[t]; c = np.where((c.max(1) - c.min(1) > np.pi)[:, None] & (c < 0), c + 2 * np.pi, c); key = t * 2 + (c > np.pi); uq, inv = np.unique(key, return_inverse=True); vi = uq // 2; uu = np.zeros(len(uq)); uu[inv.reshape(-1)] = c.reshape(-1)
            V.append(m.v[vi]); UV.append(np.stack([uu * R, h[vi]], 1)); TT.append(inv.reshape(-1, 3) + o); o += len(uq)
            for k in a: A[k].append(a[k][vi])
        nrm = m.n(); m.v = np.concatenate(V); m.t = np.concatenate(TT); m.a = {k: np.concatenate(x) for k, x in A.items()}; m.a['uv'] = np.concatenate(UV)

    # ── garments ──
    def top(s, sleeve=2., hem=0., neck=.0, gap=.012, sgap=None, slack=(1.03, 1.03), sl=(1.06, 1.1), level=1, taper=.12, hang=None, neckdrop=(.0, .0), sim=True, seed=1, cover=.02, bend=.25, hemcurve=None, smoothing=12, grav=2.5e-5):
        """Shirt / coat / hoodie body with sleeves. sleeve: arm coordinate; hem: height in metres; neck: height above the neck joint; neckdrop (front, back)."""
        m = s.shells[level].copy(); J = s.J; a = m.a; sg = gap if sgap is None else sgap
        low = max(hem - .03, s.crotch + .035 * s.u)
        m = clip(m, a['y'] - low); m = clip(m, sleeve + .12 - m.a['at']); ny = J['neck'][1]
        m = m.keep((m.a['W'][:, s.rig.names.index('head')] < .5)[m.t].all(1)); g = np.where(m.a['at'] > .1, sg, gap) * np.clip((ny + .05 - m.v[:, 1]) / .1 + .35, .35, 1); s.loosen(m, g, smoothing)
        if hem - .03 < low: m = s.extend(m, hem - .03)
        if hang is not False: q = (m.a['at'] > .06) & (m.a['at'] < .3); s.hang(m, min(hang or J['chest'][1], m.v[q, 1].min() - .01 * s.u if q.any() else 9), taper)
        fr = np.cos(np.arctan2(m.v[:, 0], m.v[:, 2] - J['neck'][2])); line = ny + neck - np.where(fr > 0, neckdrop[0] * fr, neckdrop[1] * -fr); m = clip(m, line - m.v[:, 1])
        h = hem if hemcurve is None else hem + hemcurve(m.a['th']); m = clip(m, m.v[:, 1] - h); m = clip(m, sleeve - m.a['at'])
        if sim:
            at = m.a['at']; pin = np.clip((m.v[:, 1] - (ny - .035 * s.u)) / (.03 * s.u), 0, 1); pin = np.maximum(pin, np.clip((at - sleeve + .06) / .05, 0, 1) * .8); e_ax = {L: (J['hand' + L] - J['arm' + L]) / np.linalg.norm(J['hand' + L] - J['arm' + L]) for L in 'LR'}
            def sf(a, e, d):
                arm = a['at'][e].mean(1) > .25; ax = np.where((m.v[e[:, 0], 0] > 0)[:, None], e_ax['L'], e_ax['R']); al = np.abs((d * ax).sum(1)) ** 2; dy = d[:, 1] ** 2; return np.where(arm, sl[0] * (1 - al) + sl[1] * al, slack[0] * (1 - dy) + slack[1] * dy)
            m = simulate(m, s.col, gap=g_at(m, gap, sg) * .6, slack=sf, pin=pin, seed=seed, bend=bend, grav=grav)
        s.col = Collider(m, s.cshell); s.hide |= (s.bodyf['y'] > h if np.isscalar(h) else s.bodyf['y'] > hem) & (s.bodyf['y'] < ny + neck - max(neckdrop) - cover) & (s.bodyf['at'] < sleeve - .12) & (s.W[:mh.NB, s.rig.names.index('head')] < .5)
        return m

    def bottom(s, leg=1.95, waist=None, gap=.012, slack=(1.04, 1.08), level=1, flare=0., sim=True, seed=2, stack=0., smoothing=10, pinCuff=.5, straight=.6):
        """Trousers from the waist (height) to the leg coordinate."""
        J = s.J; waist = J['spine'][1] + .02 if waist is None else waist; m = s.shells[level].copy(); m = m.keep((m.a['at'] < .01)[m.t].all(1)); m = clip(m, waist + .03 - m.v[:, 1]); m = clip(m, leg + .12 - m.a['lt'])
        lt = m.a['lt']; g = gap * (1 + flare * np.clip(lt - .6, 0, 2)) * np.clip(.25 + (waist - m.v[:, 1]) / .12, .25, 1); s.loosen(m, g, smoothing)
        # straighten the calf: below the knee keep at least the knee's girth
        for L, sg in (('L', 1), ('R', -1)):
            k = (m.v[:, 0] * sg > 0) & (lt > .75); c = np.stack([np.interp(m.v[:, 1], [J['foot' + L][1], J['shin' + L][1]], [J['foot' + L][i], J['shin' + L][i]]) for i in (0, 2)], 1); d = m.v[:, [0, 2]] - c; r = np.hypot(*d.T); kn = k & (np.abs(lt - .85) < .1); R = r[kn].mean() * (1 + flare * .3); q = np.clip((lt - .75) / .3, 0, 1) * straight; nr = np.maximum(r, r * (1 - q) + R * q); m.v[k, 0] = (c[:, 0] + d[:, 0] * nr / r)[k]; m.v[k, 2] = (c[:, 1] + d[:, 1] * nr / r)[k]
        m.v = smooth(m.v, m.t, 4, .4); m.v[:, 0] = np.where(lt > .35, np.sign(m.a['p0'][:, 0]) * np.maximum(np.abs(m.v[:, 0]), .004), m.v[:, 0]); m = clip(m, waist - m.v[:, 1]); m = clip(m, leg - m.a['lt'])
        if sim:
            lt = m.a['lt']; pin = np.maximum(np.clip((m.v[:, 1] - waist + .04 * s.u) / (.03 * s.u), 0, 1), np.clip((lt - leg + .08) / .06, 0, 1) * pinCuff)
            def sf(a, e, d):
                dy = d[:, 1] ** 2; l = a['lt'][e].mean(1); q = np.clip((l - .1) / .4, 0, 1); ver = 1 + (slack[1] - 1) * q + stack * np.clip((l - 1.3) / .5, 0, 1); return slack[0] * (1 - dy) + ver * dy
            m = simulate(m, s.col, gap=gap * .5, slack=sf, pin=pin, seed=seed)
        m.a['legs'] = (m.a['lt'] > .25) * 1.; s.hide |= (s.bodyf['y'] < waist) & (s.bodyf['lt'] < leg - .08) & (s.bodyf['at'] < 0); s.col = Collider(m, s.cshell); return m


def g_at(m, a, b): return np.where(m.a['at'] > .1, b, a)
def band(m, f, lo, hi, bulge, thick=.004, lip=.006, prof=6):
    x = m.copy(); x.a['_f'] = np.asarray(f, float).copy(); x = clip(x, x.a['_f'] - lo); x = clip(x, hi - x.a['_f']); q = np.clip((x.a['_f'] - lo) / (hi - lo), 0, 1); p = 1 - np.abs(2 * q - 1) ** prof; x.v = x.v + x.n() * (bulge * (.35 + .65 * p))[:, None]; x.a.pop('_f'); return hem(x, thick, lip)
