"""Spec -> posed, proportioned body with rig."""
import numpy as np, mh


def make(spec):
    v = mh.body(spec); W = mh.W0.copy()
    b = v[:mh.NB]; v -= [0, b[:, 1].min(), 0]
    rig = mh.Rig(v)
    v = mh.warp(v, W, rig, spec.get('warp', {}))
    # stance: legs nearly vertical, so cloth hangs straight
    v = repose(v, W, rig, spec)
    y0 = v[:mh.NB, 1].min(); k = spec['height'] / (v[:mh.NB, 1].max() - y0)
    v = (v - [0, y0, 0]) * k; rig.J = [(j - [0, y0, 0]) * k for j in rig.J]
    return v, W, rig


def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


def repose(v, W, rig, spec):
    n = len(rig.names); G = [np.eye(3)] * n
    for L, sg in (('L', 1), ('R', -1)):
        t = rig.names.index('thigh' + L); d = rig.J[t + 2] - rig.J[t]; a = np.arctan2(d[0] * sg, -d[1]); w = spec.get('stance', .045)
        for b in ('thigh', 'shin'): G[rig.names.index(b + L)] = rz(-(a - w) * sg)
        up = spec.get('arms', 0)
        if up:
            for i, nm in enumerate(rig.names):
                if nm[-1] == L and nm[:-1] in ('arm', 'fore', 'twist', 'hand', 'thumbA', 'thumbB', 'indexA', 'indexB', 'fingA', 'fingB'): G[i] = rz(up * sg)
    Jn = [None] * n
    for i, p in enumerate(rig.parent): Jn[i] = rig.J[i] if p < 0 else Jn[p] + G[p] @ (rig.J[i] - rig.J[p])
    o = np.zeros_like(v)
    for i in range(W.shape[1]):
        k = W[:, i] > 0; o[k] += W[k, i, None] * (Jn[i] + (v[k] - rig.J[i]) @ G[i].T)
    rig.R = [G[i] @ rig.R[i] for i in range(n)]; rig.J = Jn
    return o
