"""Spec -> posed, proportioned body with rig."""
import copy
import numpy as np, mh
ARMP = ('arm', 'fore', 'twist', 'hand', 'thumbA', 'thumbB', 'indexA', 'indexB', 'fingA', 'fingB')


def make(spec, extra=None, full=False):
    """extra: {name: {target: weight}} gives facial morph targets as vertex deltas in the final pose."""
    raw = mh.body(spec); W = mh.W0; rig0 = mh.Rig(raw)
    def run(v):
        rig = copy.deepcopy(rig0); v = mh.warp(v, W, rig, spec.get('warp', {}))
        if 'shape' in spec: v = shape(v, W, rig, spec['shape'])
        if spec.get('soft'): v = soften(v, W, rig, spec['soft'])
        return repose(v, W, rig, spec), rig
    v, rig = run(raw); y0 = v[:mh.NB, 1].min(); k = spec['height'] / (v[:mh.NB, 1].max() - y0) * spec.get('fit', 1)
    fin0 = lambda x: (x - [0, y0, 0]) * k; J0 = np.array([fin0(j) for j in rig.J]); pr = contour(fin0(v), W, rig, J0, spec) if spec.get('prof') else None; fin = (lambda x, w=W: pr(fin0(x), w)) if pr else (lambda x, w=W: fin0(x))
    rig.J = list(fin(np.array(rig.J), pr.jw)) if pr else list(J0); D = {}
    for n, t in (extra or {}).items():
        x = raw * 10
        for a, w in t.items(): mh.add(x, a, w)
        D[n] = fin(run(x * .1)[0])
    out = fin(v)
    from landfit import frame
    rig.face = frame(out, W, rig); L = spec.get('land')
    if L and not L['on']: out, D, rig.J = likeness(out, W, rig, L), {k: likeness(x, W, rig, L) for k, x in D.items()}, likeness(rig.J, None, rig, L)
    if L and spec.get('soft') and not L['on']: out, D = soften(out, W, rig, spec['soft']), {k: soften(x, W, rig, spec['soft']) for k, x in D.items()}
    return (out, W.copy(), rig, D) if extra is not None else (out, W.copy(), rig)


def likeness(p, W, rig, L):
    """Adds the smooth offset field solved from the sheets' facial landmarks (landfit.py). W None: joints, only the eyes move."""
    from landfit import field
    o, H = rig.face; hi = [rig.names.index(n) for n in ('head', 'eyeL', 'eyeR')]; w = W[:, hi].sum(1) if W is not None else np.array([n in ('eyeL', 'eyeR') for n in rig.names]) * 1.; k = w > .01; p = np.array(p, float); p[k] += field((p[k] - o) / H, np.array(L['src']), np.array(L['off'])) * H * w[k][:, None]; return p if W is not None else list(p)


def shape(v, W, rig, S):
    """Free-form head and torso edits the morph targets lack. All positions are fractions of head height above the chin."""
    v = v.copy(); hi = rig.names.index('head'); w = W[:, hi]; b = v[:mh.NB]; chin = b[mh.tb('chin/chin-height-incr')[0], 1].min(); top = b[:, 1].max(); H = top - chin; f = (v[:, 1] - chin) / H; zc = rig.J[hi][2]
    bump = lambda c, s: np.exp(-((f - c) / s) ** 2) * w
    for c, s, kx, kz in S.get('head', []): x = bump(c, s); v[:, 0] *= 1 + kx * x; v[:, 2] = zc + (v[:, 2] - zc) * (1 + kz * x)
    if 'chin' in S: v[:, 1] += S['chin'] * H * np.clip((.3 - f) / .3, 0, 1.3) * w * np.clip((v[:, 2] - zc) / (.25 * H) + .5, 0, 1)
    if 'top' in S: v[:, 1] += np.clip(f - .6, 0, 1) * H * S['top'] * w
    if 'back' in S: v[:, 2] -= np.clip((zc - v[:, 2]) / H, 0, 1) * H * S['back'] * w * np.clip((f - .12) / .4, 0, 1)
    return v


def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


def contour(v, W, rig, J, spec):
    """Warp that pulls torso, legs and shoulder line onto the sheet's silhouette curves (less the cloth)."""
    P = {a: np.array(x) for a, x in spec['prof'].items()}; H = spec['height'] / spec.get('top', 1.); g = spec.get('cloth', .018); I = rig.names.index; n = len(rig.names); b = v[:mh.NB] / H; w = W[:mh.NB]; cols = lambda *p: [i for i, x in enumerate(rig.names) if x.startswith(p)]
    arm, head, foot = cols('arm', 'fore', 'twist', 'hand', 'thumb', 'index', 'fing'), cols('head', 'eye'), cols('foot', 'toe'); A = w[:, arm].sum(1); hd = w[:, head].sum(1); tor = (A < .15) & (hd < .3); ys = P['y']; yl = P['yl']
    def ext(f, yy, sel, q):
        r = []
        for y in yy: k = sel & (np.abs(b[:, 1] - y) < .016); r.append(q(f[k]) if k.any() else np.nan)
        r = np.array(r); k = np.isnan(r); r[k] = np.interp(yy[k], yy[~k], r[~k]); return np.convolve(np.pad(r, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid')
    cf, cb = ext(b[:, 2], ys, tor, np.max), ext(b[:, 2], ys, tor, np.min); mid = (ys > .45 * ys[-1]) & (ys < .85 * ys[-1]); off = ((cf + cb) / 2)[mid].mean(); tf, tb = P['zf'] - g + off, P['zb'] + g + off
    R = (b[:, 0] > 0) & tor; co, ci = ext(b[:, 0], yl, R, np.max), ext(b[:, 0], yl, R, np.min); to, ti = P['xo'] - g, P['xi'] + g * .6; ti = np.minimum(ti, to - .03)
    sx = P['sx']; cy = []
    for x in sx: k = (np.abs(np.abs(b[:, 0]) - x) < .01) & (hd < .3); cy.append(b[k, 1].max())
    dy = np.clip(P['sy'] - g * 1.2 - np.array(cy), -.07, .02); dy[0] *= .5; dy = np.convolve(np.pad(dy, 1, 'edge'), [.25, .5, .25], 'valid'); crt = max(yl[-1] + .03, J[I('thighL')][1] / H - .09); ft = yl[0]; sh = J[I('armL')][1] / H
    def go(x, WW):
        p = x / H; y = p[:, 1]; a = WW[:, arm].sum(1); h = WW[:, head].sum(1) + WW[:, I('neck')] * .7; h = np.clip(h, 0, 1); f = WW[:, foot].sum(1); k = (1 - np.clip(a * 1.5, 0, 1)) * (1 - h); yc = np.clip(y, ft, None); fade = np.clip((sh + .03 - y) / .08, 0, 1) * k; o = p.copy()
        zc, zt = np.interp(yc, ys, (cf + cb) / 2), np.interp(yc, ys, (tf + tb) / 2); s = np.clip(np.interp(yc, ys, (tf - tb) / (cf - cb)), .6, 1.8); s = s * (1 - f) + f; o[:, 2] += fade * (zt + (p[:, 2] - zc) * s - p[:, 2])
        u = np.abs(p[:, 0]); sg = np.where(p[:, 0] < 0, -1, 1); xc, xt = np.interp(yc, yl, (co + ci) / 2), np.interp(yc, yl, (to + ti) / 2); s = np.clip(np.interp(yc, yl, (to - ti) / (co - ci)), .6, 2.); s = s * (1 - f) + f; lg = np.clip((crt + .03 - y) / .07, 0, 1); lg = lg * lg * (3 - 2 * lg); o[:, 0] += sg * k * lg * (xt + (u - xc) * s - u) * np.clip(u / .012, 0, 1)
        m = np.clip((y - sh + .14) / .14, 0, 1); m = np.maximum(m * (1 - h), np.clip(a * 1.5, 0, 1)); o[:, 1] += m * np.interp(u, np.r_[0, sx], np.r_[0, dy]); return o * H
    go.jw = np.eye(n)[:, :W.shape[1]] if W.shape[1] == n else np.eye(n); return go


_soft = {}
def soften(v, W, rig, k):
    """Baby-smooth cheeks, forehead and chin: fades the adult creases, leaves eyes, lips, nose and ears alone."""
    from cloth import smooth; import raster
    if not _soft:
        b = mh.body({'macro': dict(age=8)}) [:mh.NB]; keep = np.zeros(mh.NB)
        for t, r in (('mouth/mouth-upperlip-volume-incr', .012), ('mouth/mouth-lowerlip-volume-incr', .012), ('eyes/l-eye-scale-incr', .012), ('eyes/r-eye-scale-incr', .012), ('nose/nose-volume-incr', .01), ('ears/l-ear-scale-incr', .01), ('ears/r-ear-scale-incr', .01)):
            i, d = mh.tb(t); n = np.linalg.norm(d, axis=1); q = b[i[n > .35 * n.max()]]; from scipy.spatial import cKDTree; e = cKDTree(q).query(b)[0]; keep = np.maximum(keep, np.clip(1.6 - e / r, 0, 1))
        _soft['w'] = (1 - keep) * (W[:mh.NB, rig.names.index('head')] > .9); _soft['t'] = raster.quads(mh.group('body')[0])
    v = v.copy(); v[:mh.NB] += (smooth(v[:mh.NB], _soft['t'], k, .5) - v[:mh.NB]) * _soft['w'][:, None]; return v


def align(a, b):
    """Smallest rotation taking direction a to b."""
    a = np.asarray(a, float) / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b); v = np.cross(a, b); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + a @ b)


def repose(v, W, rig, spec):
    """Legs nearly vertical so cloth hangs straight, arms lowered to a relaxed angle."""
    n = len(rig.names); G = [np.eye(3)] * n; I = rig.names.index
    for L, sg in (('L', 1), ('R', -1)):
        t = I('thigh' + L); w = spec.get('stance', .05); fw = spec.get('legfwd', .0)
        for b in ('thigh', 'shin'): i = I(b + L); d = rig.J[i + (1 if b == 'shin' else 1)] - rig.J[i]; G[i] = align(d, [sg * np.sin(w), -np.cos(w), np.sin(fw)])
        q = np.radians(spec.get('armdown', 56)); d = rig.J[I('fore' + L)] - rig.J[I('arm' + L)]; A = align(d, [np.cos(q) * sg, -np.sin(q), .02]); G[I('clav' + L)] = rz(-(q - np.arctan2(-d[1], d[0] * sg)) * sg * .12)
        d = A @ (rig.J[I('hand' + L)] - rig.J[I('fore' + L)]); B = align(d, [np.cos(q) * sg, -np.sin(q), np.sin(np.radians(spec.get('elbow', 9)))]) @ A
        for b in ARMP: G[I(b + L)] = A if b == 'arm' else B
    Jn = [None] * n
    for i, p in enumerate(rig.parent): Jn[i] = rig.J[i] if p < 0 else Jn[p] + G[p] @ (rig.J[i] - rig.J[p])
    o = np.zeros_like(v)
    for i in range(W.shape[1]):
        k = W[:, i] > 0; o[k] += W[k, i, None] * (Jn[i] + (v[k] - rig.J[i]) @ G[i].T)
    rig.R = [G[i] @ rig.R[i] for i in range(n)]; rig.J = Jn
    return o
