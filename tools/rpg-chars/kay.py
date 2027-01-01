"""KayKit (CC0) medium rig clips -> world rotation deltas from the T-pose, resampled at 30 fps."""
import glob, json, struct, numpy as np, mh

D = mh.DL + '/x_nice2dev-assets-3d-games-1.1.0/package/files/kaykit-animations/'
FPS = 30
CT = {5126: '<f4', 5122: '<i2', 5120: 'i1', 5123: '<u2', 5125: '<u4', 5121: 'u1'}; NC = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qinv(a): return np.asarray(a) * [-1, -1, -1, 1]
def qrot(q, v):
    q, v = np.broadcast_arrays(q, np.concatenate([np.broadcast_to(v, np.shape(q)[:-1] + (3,)), np.zeros(np.shape(q)[:-1] + (1,))], -1)); return qmul(qmul(q, v), qinv(q))[..., :3]
def qnorm(q): return q / np.linalg.norm(q, axis=-1, keepdims=True)
def qbetween(a, b):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); a = a / np.linalg.norm(a, axis=-1, keepdims=True); b = b / np.linalg.norm(b, axis=-1, keepdims=True)
    return qnorm(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1))
def qaxis(ax, ang):
    ax = np.asarray(ax, float); ang = np.asarray(ang, float)[..., None]; return np.concatenate([np.broadcast_to(ax, ang.shape[:-1] + (3,)) * np.sin(ang / 2), np.cos(ang / 2)], -1)
def nlerp(a, b, t):
    a, b = np.broadcast_arrays(a, b); d = np.sign((a * b).sum(-1, keepdims=True)); d[d == 0] = 1; return qnorm(a * (1 - t) + b * d * t)
def qmat(m):
    """3x3 -> quaternion"""
    w = np.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    if w > .1: return np.array([(m[2, 1] - m[1, 2]), (m[0, 2] - m[2, 0]), (m[1, 0] - m[0, 1]), 4 * w * w]) / (4 * w)
    i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1e-9, 1 + m[i, i] - m[j, j] - m[k, k])) * 2
    q = np.zeros(4); q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s; return q


class Clip: pass
REST = {}
def load():
    out = {}
    for f in sorted(glob.glob(D + 'rig-medium*.glb')):
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bo = 28 + n
        def acc(i):
            a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = NC[a['type']]
            x = np.frombuffer(b, CT[a['componentType']], a['count'] * c, bo + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], c).astype(float)
            return x / {5122: 32767, 5120: 127}.get(a['componentType'], 1) if a.get('normalized') else x
        nodes = j['nodes']; par = {c: i for i, nd in enumerate(nodes) for c in nd.get('children', [])}
        order = []
        def walk(i): order.append(i); [walk(c) for c in nodes[i].get('children', [])]
        [walk(i) for i in range(len(nodes)) if i not in par]
        def glob_(R, T):
            WR, WT = {}, {}
            for i in order:
                p = par.get(i)
                if p is None: WR[i], WT[i] = R[i], T[i]
                else: WR[i] = qmul(WR[p], R[i]); WT[i] = WT[p] + qrot(WR[p], T[i])
            return WR, WT
        r0 = {i: np.array(nd.get('rotation', [0, 0, 0, 1.]))[None] for i, nd in enumerate(nodes)}; t0 = {i: np.array(nd.get('translation', [0, 0, 0.]))[None] for i, nd in enumerate(nodes)}
        WR0, WT0 = glob_(r0, t0)
        for i, nd in enumerate(nodes):
            if nd['name'] not in REST: REST[nd['name']] = (WR0[i][0], WT0[i][0])
        for a in j['animations']:
            dur = max(j['accessors'][s['input']]['max'][0] for s in a['samplers']); m = max(1, round(dur * FPS)) + 1; ts = np.linspace(0, dur, m)
            R = {i: np.repeat(r0[i], m, 0) for i in r0}; T = {i: np.repeat(t0[i], m, 0) for i in t0}
            for c in a['channels']:
                s = a['samplers'][c['sampler']]; k, v = acc(s['input'])[:, 0], acc(s['output']); nd = c['target']['node']; pth = c['target']['path']
                if s.get('interpolation') == 'CUBICSPLINE': v = v[1::3]
                if pth == 'scale': continue
                hi = np.clip(np.searchsorted(k, ts), 1, max(1, len(k) - 1)) if len(k) > 1 else np.zeros(m, int); lo = np.maximum(hi - 1, 0)
                u = np.clip((ts - k[lo]) / np.maximum(k[hi] - k[lo], 1e-9), 0, 1)[:, None]
                if s.get('interpolation') == 'STEP': u = (u >= 1) * 1.
                if pth == 'rotation': R[nd] = nlerp(v[lo], v[hi], u)
                else: T[nd] = v[lo] * (1 - u) + v[hi] * u
            WR, WT = glob_(R, T); c = Clip(); c.name = a['name']; c.dur = dur; c.n = m
            c.R = {nodes[i]['name']: qnorm(qmul(WR[i], qinv(WR0[i]))) for i in order}; c.P = {nodes[i]['name']: WT[i] for i in order}
            out[c.name] = c
    return out
