"""MakeHuman (CC0) base mesh, morph targets, proxies and the reduced game skeleton. Units out: metres, +Z forward, +Y up."""
import gzip, json, os, struct
import numpy as np

DL = os.environ.get('RPG_CHARS_DL', '/tmp/claude-0/s/156566577954/scratchpad/dl')
MH = DL + '/mh/makehuman/data/'
ARA = DL + '/x_ara3d-data-1.4.0/package/assets/'
CACHE = os.environ.get('RPG_CHARS_CACHE', '/tmp/claude-0/s/156566577954/scratchpad/chars/cache')
os.makedirs(CACHE, exist_ok=True)
NB = 13380  # body verts

# game bone: (name, parent, [makehuman bones], joint head, joint tail)
BONES = [
    ('hips', None, ['root', 'pelvis.L', 'pelvis.R'], 'root', 'spine04'),
    ('spine', 'hips', ['spine05', 'spine04'], 'spine04', 'spine03'),
    ('spine2', 'spine', ['spine03'], 'spine03', 'spine02'),
    ('chest', 'spine2', ['spine02', 'spine01', 'breast.L', 'breast.R'], 'spine02', 'neck01'),
    ('neck', 'chest', ['neck01', 'neck02', 'neck03'], 'neck01', 'head'),
    ('head', 'neck', ['head'], 'head', 'head'),
    ('eyeL', 'head', ['eye.L'], 'eye.L', 'eye.L'),
    ('eyeR', 'head', ['eye.R'], 'eye.R', 'eye.R'),
]
for s, S in (('L', '.L'), ('R', '.R')):
    BONES += [
        ('clav' + s, 'chest', ['clavicle' + S, 'shoulder01' + S], 'clavicle' + S, 'upperarm01' + S),
        ('arm' + s, 'clav' + s, ['upperarm01' + S, 'upperarm02' + S], 'upperarm01' + S, 'lowerarm01' + S),
        ('fore' + s, 'arm' + s, ['lowerarm01' + S], 'lowerarm01' + S, 'wrist' + S),
        ('twist' + s, 'fore' + s, ['lowerarm02' + S], 'lowerarm02' + S, 'wrist' + S),
        ('hand' + s, 'fore' + s, ['wrist' + S] + [f'metacarpal{i}{S}' for i in range(1, 5)], 'wrist' + S, 'finger3-1' + S),
        ('thumbA' + s, 'hand' + s, ['finger1-1' + S], 'finger1-1' + S, 'finger1-2' + S),
        ('thumbB' + s, 'thumbA' + s, ['finger1-2' + S, 'finger1-3' + S], 'finger1-2' + S, 'finger1-3' + S),
        ('indexA' + s, 'hand' + s, ['finger2-1' + S], 'finger2-1' + S, 'finger2-2' + S),
        ('indexB' + s, 'indexA' + s, ['finger2-2' + S, 'finger2-3' + S], 'finger2-2' + S, 'finger2-3' + S),
        ('fingA' + s, 'hand' + s, [f'finger{i}-1{S}' for i in (3, 4, 5)], 'finger4-1' + S, 'finger4-2' + S),
        ('fingB' + s, 'fingA' + s, [f'finger{i}-{j}{S}' for i in (3, 4, 5) for j in (2, 3)], 'finger4-2' + S, 'finger4-3' + S),
    ]
for s, S in (('L', '.L'), ('R', '.R')):
    BONES += [
        ('thigh' + s, 'hips', ['upperleg01' + S, 'upperleg02' + S], 'upperleg01' + S, 'lowerleg01' + S),
        ('shin' + s, 'thigh' + s, ['lowerleg01' + S, 'lowerleg02' + S], 'lowerleg01' + S, 'foot' + S),
        ('foot' + s, 'shin' + s, ['foot' + S], 'foot' + S, 'toe2-1' + S),
        ('toe' + s, 'foot' + s, [f'toe{i}-{j}{S}' for i in range(1, 6) for j in range(1, 4) if not (i == 1 and j == 3)], 'toe2-1' + S, 'toe2-2' + S),
    ]
BN = [b[0] for b in BONES]
BI = {n: i for i, n in enumerate(BN)}
PARENT = [BI[b[1]] if b[1] else -1 for b in BONES]


def _load_base():
    f = CACHE + '/base.npz'
    if not os.path.exists(f):
        v, vt, fv, ft, fg, names, g = [], [], [], [], [], {}, None
        for l in open(MH + '3dobjs/base.obj'):
            p = l.split()
            if not p: continue
            if p[0] == 'v': v.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
            elif p[0] == 'g': g = names.setdefault(p[1], len(names))
            elif p[0] == 'f':
                q = [x.split('/') for x in p[1:]]
                if len(q) == 3: q.append(q[0])
                fv.append([int(x[0]) - 1 for x in q]); ft.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in q]); fg.append(g)
        np.savez(f, v=np.array(v, np.float32), vt=np.array(vt, np.float32), fv=np.array(fv), ft=np.array(ft), fg=np.array(fg), names=json.dumps(names))
    d = np.load(f)
    return d['v'], d['vt'], d['fv'], d['ft'], d['fg'], json.loads(str(d['names']))


V0, VT, FV, FT, FG, GROUP = _load_base()
def group(name):
    m = FG == GROUP[name]
    return FV[m], FT[m]

_sk = json.load(open(MH + 'rigs/default.mhskel'))
JOINTS = {b: (_sk['joints'][d['head']], _sk['joints'][d['tail']]) for b, d in _sk['bones'].items()}


def _load_weights():
    f = CACHE + '/w.npy'
    if not os.path.exists(f):
        W = np.zeros((len(V0), len(BN)), np.float32)
        src = {m: i for i, b in enumerate(BONES) for m in b[2]}
        skel = _sk['bones']
        for mb, lst in json.load(open(MH + 'rigs/default_weights.mhw'))['weights'].items():
            b = mb
            while b not in src: b = skel[b]['parent']
            for i, w in lst: W[i, src[b]] += w
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        np.save(f, W)
    return np.load(f)


W0 = _load_weights()
_tcache = {}
def target(name):
    if name not in _tcache:
        f = f'{CACHE}/t_{name.replace("/", "_")}.npz'
        if not os.path.exists(f):
            p = MH + 'targets/' + name + '.target'
            if not os.path.exists(p): raise KeyError(name)
            r = [l.split() for l in open(p) if l.strip() and l[0] != '#']
            tmp = f + f'.{os.getpid()}.npz'; np.savez(tmp, i=np.array([int(x[0]) for x in r], int), d=np.array([[float(y) for y in x[1:4]] for x in r], np.float32).reshape(-1, 3)); os.replace(tmp, f)
        d = np.load(f); _tcache[name] = (d['i'], d['d'])
    return _tcache[name]


def add(v, name, w):
    """'~' in the name is expanded to the left and right versions."""
    if '~' in name:
        for s in ('l', 'r') if '/~-' in name else ('left', 'right'): add(v, name.replace('~', s), w)
        return
    i, d = target(name); v[i] += d * w


def tri(x):  # min / average / max weights
    return {'min': max(0, 1 - 2 * x), 'average': 1 - abs(2 * x - 1), 'max': max(0, 2 * x - 1)}


def macro(v, age=25, male=1.0, muscle=.5, weight=.5, height=.5, prop=.5, race={'caucasian': 1}, cup=.35):
    a = (age - 1) / 24 * .5 if age < 25 else .5 + (age - 25) / 65 * .5
    if a < .5:
        y = max(0, (a - .1875) * 3.2); ag = {'baby': max(0, 1 - a * 5.333), 'young': y, 'child': max(0, min(1, 5.333 * a) - y)}
    else: ag = {'old': a * 2 - 1, 'young': 2 - a * 2}
    gen = {'male': male, 'female': 1 - male}
    rs = sum(race.values())
    mu, we, he = tri(muscle), tri(weight), tri(height)
    for g, gw in gen.items():
        for A, aw in ag.items():
            if gw * aw <= 1e-4: continue
            for r, rw in race.items(): add(v, f'macrodetails/{r}-{g}-{A}', gw * aw * rw / rs)
            for m, mw in mu.items():
                for w, ww in we.items():
                    k = gw * aw * mw * ww
                    if k <= 1e-4: continue
                    b = f'{g}-{A}-{m}muscle-{w}weight'
                    add(v, 'macrodetails/universal-' + b, k)
                    for h in ('min', 'max'):
                        if he[h] > 0: add(v, f'macrodetails/height/{b}-{h}height', k * he[h])
                    pw = 2 * prop - 1
                    if abs(pw) > .01: add(v, f'macrodetails/proportions/{b}-{"ideal" if pw > 0 else "uncommon"}proportions', k * abs(pw))
                    if g == 'female':
                        for c, cw in tri(cup).items():
                            n = f'breast/{b}-{c}cup-averagefirmness'
                            if cw > 0 and os.path.exists(MH + f'targets/{n}.target'): add(v, n, k * cw)


def joint(v, b, end=0):
    return v[JOINTS[b][end]].mean(0)


def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]])
    return np.eye(3) + K + K @ K / (1 + d)


def basis(x, up):
    x = x / np.linalg.norm(x); z = np.cross(x, up); z /= np.linalg.norm(z); return np.stack([x, np.cross(z, x), z], 1)


class Rig:
    """Joint positions, and the rotation taking the T-pose convention (identity local rotations) to the modelled A-pose."""
    def __init__(s, v, extra=()):
        s.names = list(BN); s.parent = list(PARENT)
        J = [joint(v, b[3]) for b in BONES]
        for L in 'LR':
            S = '.' + L
            J[BI['fingA' + L]] = np.mean([joint(v, f'finger{i}-1{S}') for i in (3, 4, 5)], 0)
            J[BI['fingB' + L]] = np.mean([joint(v, f'finger{i}-2{S}') for i in (3, 4, 5)], 0)
            J[BI['toe' + L]] = np.mean([joint(v, f'toe{i}-1{S}') for i in (1, 2, 3, 4)], 0)
        R = [np.eye(3) for _ in BONES]
        for L, sg in (('L', 1), ('R', -1)):
            S = '.' + L; T = np.array([sg, 0, 0.])
            ua, el, wr = J[BI['arm' + L]], J[BI['fore' + L]], J[BI['hand' + L]]
            R[BI['arm' + L]] = rot_between(T, el - ua)
            mid, idx, pk = (joint(v, f'finger{i}-1{S}') for i in (3, 2, 5))
            # hand frame: x along the fingers, z towards the thumb, y out of the back of the hand
            def frame(d, side): d = d / np.linalg.norm(d); y = np.cross(side, d) * sg; y /= np.linalg.norm(y); return np.stack([d * sg, y, np.cross(d * sg, y)], 1)
            H = frame(mid - wr, idx - pk)
            R[BI['hand' + L]] = H
            # the forearm follows the elbow with no roll of its own; the twist bone takes half the hand's roll
            Fo = R[BI['fore' + L]] = rot_between(el - ua, wr - el) @ R[BI['arm' + L]]
            q = Fo.T @ H; a = np.arctan2(q[2, 1] - q[1, 2], q[1, 1] + q[2, 2]) / 2; c, n = np.cos(a), np.sin(a)
            R[BI['twist' + L]] = Fo @ np.array([[1, 0, 0], [0, c, -n], [0, n, c]])
            for f in ('thumbA', 'thumbB', 'indexA', 'indexB', 'fingA', 'fingB'): R[BI[f + L]] = H
            hp, kn, an = J[BI['thigh' + L]], J[BI['shin' + L]], J[BI['foot' + L]]
            dn = np.array([0, -1., 0])
            R[BI['thigh' + L]] = rot_between(dn, kn - hp); R[BI['shin' + L]] = rot_between(dn, an - kn)
        s.J = [np.array(j, float) for j in J]; s.R = R

    def add(s, name, parent, pos, R=None):
        s.names.append(name); s.parent.append(s.names.index(parent)); s.J.append(np.array(pos, float)); s.R.append(np.eye(3) if R is None else R)
        return len(s.names) - 1

    def rest_offsets(s):
        """Bone translations in the T-pose."""
        return np.array([s.R[p].T @ (s.J[i] - s.J[p]) if p >= 0 else s.J[i] for i, p in enumerate(s.parent)])


def warp(v, W, rig, scale):
    """Scale body parts about their joints (smoothly, through the skin weights): {bone: (along, side, depth) or number}. Children inherit nothing but follow."""
    n = len(rig.names); M = [np.eye(3)] * n
    for b, sc in scale.items():
        i = rig.names.index(b); sc = np.array([sc] * 3 if np.isscalar(sc) else sc, float)
        if b[:3] in ('arm', 'for', 'twi', 'han', 'fin', 'ind', 'thu', 'cla'): d = np.diag(sc)
        else: d = np.diag(sc[[1, 0, 2]])
        M[i] = rig.R[i] @ d @ rig.R[i].T
    Jn = [None] * n
    for i, p in enumerate(rig.parent): Jn[i] = rig.J[i].copy() if p < 0 else Jn[p] + M[p] @ (rig.J[i] - rig.J[p])
    out = np.zeros_like(v, float)
    for i in range(n):
        w = W[:, i] if i < W.shape[1] else None
        if w is None or not w.any(): continue
        k = w > 0
        out[k] += w[k, None] * (Jn[i] + (v[k] - rig.J[i]) @ M[i].T)
    rig.J = Jn
    return out


TY = {'Float32Array': '<f4', 'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Uint8Array': 'u1'}
class Proxy:
    def __init__(s, name):
        b = gzip.open(ARA + f'proxies/{name}.pack').read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n; o += (-o) % 4 if o % 4 else 0
        A = {a['name']: np.frombuffer(b, TY[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
        s.meta = h['meta']; s.ref = A['refs'].reshape(-1, 3).astype(int); s.w = A['weights'].reshape(-1, 3); s.off = A['offsets'].reshape(-1, 3)
        s.fv, s.ft = [], []; k = 0
        for z in A['faceSizes']: s.fv.append(list(A['faceVerts'][k:k + 4])); s.ft.append(list(A['faceUVs'][k:k + 4])); k += 4
        s.fv = np.array(s.fv, int); s.ft = np.array(s.ft, int); s.uv = A['uvs'].reshape(-1, 2).copy()
        bad = s.fv[:, 3] > len(s.ref); s.fv[bad, 3] = s.fv[bad, 0]; s.ft[bad, 3] = s.ft[bad, 0]
        s.delete = A['deleteVerts'].astype(int)

    def fit(s, v):
        """v: base mesh in metres."""
        k = np.array([abs(v[a, i] - v[b, i]) * 10 / d * .1 if d else .1 for i, (a, b, d) in enumerate(s.meta['scale'])])
        return (v[s.ref] * s.w[..., None]).sum(1) + s.off * k

    def weights(s, W):
        return (W[s.ref] * np.clip(s.w, 0, 1)[..., None]).sum(1) / np.clip(s.w, 0, 1).sum(1)[:, None]


def body(spec):
    """Morphed full base mesh (metres, feet at y=0) from a character spec."""
    v = V0.copy(); macro(v, **spec.get('macro', {}))
    for k, w in spec.get('morph', {}).items(): add(v, k, w)
    return v * .1


def tb(name):
    """A target's moved body vertices (helpers left out) and their offsets."""
    i, d = target(name); k = i < NB; return i[k], d[k]
