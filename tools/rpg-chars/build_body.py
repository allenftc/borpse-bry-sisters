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
    fin = lambda x: (x - [0, y0, 0]) * k
    rig.J = [fin(j) for j in rig.J]; D = {}
    for n, t in (extra or {}).items():
        x = raw * 10
        for a, w in t.items(): mh.add(x, a, w)
        D[n] = fin(run(x * .1)[0])
    out = fin(v); return (out, W.copy(), rig, D) if extra is not None else (out, W.copy(), rig)


def shape(v, W, rig, S):
    """Free-form head and torso edits the morph targets lack. All positions are fractions of head height above the chin."""
    v = v.copy(); hi = rig.names.index('head'); w = W[:, hi]; b = v[:mh.NB]; chin = b[mh.tb('chin/chin-height-incr')[0], 1].min(); top = b[:, 1].max(); H = top - chin; f = (v[:, 1] - chin) / H; zc = rig.J[hi][2]
    bump = lambda c, s: np.exp(-((f - c) / s) ** 2) * w
    for c, s, kx, kz in S.get('head', []): x = bump(c, s); v[:, 0] *= 1 + kx * x; v[:, 2] = zc + (v[:, 2] - zc) * (1 + kz * x)
    if 'top' in S: v[:, 1] += np.clip(f - .6, 0, 1) * H * S['top'] * w
    if 'back' in S: v[:, 2] -= np.clip((zc - v[:, 2]) / H, 0, 1) * H * S['back'] * w
    return v


def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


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
