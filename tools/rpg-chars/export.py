"""Merge a character's parts into compact gzipped binaries the game loads."""
import gzip, json, os, subprocess, tempfile
import numpy as np
from numba import njit
from cloth import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../../public/rpg/chars'


@njit(cache=True)
def _march(P, N, occ, lo, inv, dirs, steps, step, skip):
    out = np.ones(len(P)); s = occ.shape
    for i in range(len(P)):
        h = 0.; w = 0.
        for d in dirs:
            c = d[0] * N[i, 0] + d[1] * N[i, 1] + d[2] * N[i, 2]
            if c < .08: continue
            w += c
            for k in range(skip, steps):
                q = (P[i] + N[i] * step + d * (k * step) - lo) * inv; a, b, e = int(q[0]), int(q[1]), int(q[2])
                if a < 0 or b < 0 or e < 0 or a >= s[0] or b >= s[1] or e >= s[2]: break
                if occ[a, b, e]: h += c * (1 - k / steps); break
        out[i] = 1 - h / max(w, 1e-6)
    return out


def ambient(meshes, size):
    """Ambient occlusion from a voxelised figure."""
    cell = size * .0075; P = np.concatenate([x for m in meshes for x in (m.v, m.v[m.t].mean(1))]); lo = P.min(0) - cell * 2; sh = np.ceil((P.max(0) - lo) / cell).astype(int) + 3; occ = np.zeros(sh, np.uint8); i = ((P - lo) / cell).astype(int); occ[i[:, 0], i[:, 1], i[:, 2]] = 1
    k = np.arange(48) + .5; ph = np.arccos(1 - 2 * k / 48); th = np.pi * (1 + 5 ** .5) * k; d = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1)
    return [smooth(_march(m.v, m.a['nrm'] if 'nrm' in m.a else m.n(), occ, lo, 1 / cell, d, 16, cell * 1.15, 1), m.t, 2, .5, keepb=False) for m in meshes]


def weld_normals(m):
    """Smooth normals across split UV seams (same position)."""
    n = m.n(); _, inv = np.unique(np.round(m.v, 5), axis=0, return_inverse=True); inv = inv.reshape(-1); s = np.zeros((inv.max() + 1, 3)); np.add.at(s, inv, n); s = s[inv]; l = np.linalg.norm(s, axis=1, keepdims=True); s = s / (l + 1e-12); k = (s * n).sum(1) > .35; return np.where(k[:, None], s, n)


def lods(parts, ratios):
    """Index lists for lower detail levels (meshoptimizer, same vertices)."""
    with tempfile.TemporaryDirectory() as d:
        J = []
        for i, m in enumerate(parts): m.v.astype('<f4').tofile(f'{d}/{i}.p'); m.t.astype('<u4').tofile(f'{d}/{i}.i'); J.append(dict(ni=len(m.t) * 3, ratios=ratios[i]))
        json.dump(J, open(d + '/j.json', 'w')); subprocess.run(['node', HERE + '/lod.mjs', d], check=True); return [[np.fromfile(f'{d}/{i}.{l}.o', '<u4').reshape(-1, 3) for l in range(len(ratios[i]))] for i in range(len(parts))]


def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.maximum(w, 0); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); i = np.where(q > 0, i, 0); return i.astype(np.uint8), q.astype(np.uint8)


def write(name, rig, parts, meta, keep=(1., .4, .14)):
    """parts: {'skin'|'cloth'|'hair'|'detail': (Mesh, {morph: deltas})}. Each mesh needs W, uv, nrm, col, ao and, for cloth, mat."""
    buf, H = [], dict(meta); o = 0
    def put(a):
        nonlocal o
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); buf.append(b); r = [o, a.size]; o += len(b); return r
    names = list(parts); ms = [parts[k][0] for k in names]; mo = [dict(parts[k][1]) for k in names]; CAP = dict(skin=int(15000 * max(.55, keep[0]) * .87), cloth=int(22500 * keep[0]), detail=3800, hair=10 ** 9)
    big = lambda: [Mesh(m.v + d['curse'], m.t, m.a) if 'curse' in d else m for m, d in zip(ms, mo)]  # judge detail on the opened-up shape
    for i, l in enumerate(lods(big(), [[min(1, CAP[k] / len(m.t))] for k, m in zip(names, ms)])):
        if 'cid' in ms[i].a or CAP[names[i]] >= len(ms[i].t): continue
        u, t = np.unique(l[0], return_inverse=True); m = ms[i]; ms[i] = Mesh(m.v[u], t.reshape(-1, 3), {k: x[u] for k, x in m.a.items()}); mo[i] = {k: x[u] for k, x in mo[i].items()}
    parts = {k: (m, d) for k, m, d in zip(names, ms, mo)}; L = lods(big(), [[x * (.5 if k == 'detail' else 2.7 if k == 'cloth' and n_ and keep[0] < 1 else 1) for n_, x in enumerate(keep[1:])] for k in names]); L = [[m.t[(m.a['cid'][m.t[:, 0]] % q) < 1] for q in (2, 5)] if 'cid' in m.a else l for m, l in zip(ms, L)]; off = rig.rest_offsets(); inv = []
    for R, j in zip(rig.R, rig.J): M = np.eye(4); M[:3, :3] = R.T; M[:3, 3] = -R.T @ j; inv += [round(float(x), 6) for x in M.T.ravel()]
    H['bones'] = rig.names; H['parent'] = rig.parent; H['offset'] = [round(float(x), 5) for x in off.ravel()]; H['inv'] = inv; H['parts'] = []
    for n, m, l in zip(names, ms, L):
        # vertices ordered by first use in the full index
        lo, hi = m.v.min(0), m.v.max(0); P = dict(name=n, nv=len(m.v), lo=lo.round(5).tolist(), size=(hi - lo).round(5).tolist()); P['pos'] = put(np.round((m.v - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')); P['nrm'] = put(np.round(np.clip(m.a['nrm'], -1, 1) * 127).astype('i1')); us = max(1e-6, np.abs(m.a['uv']).max()); P['uvs'] = float(us); P['uv'] = put(np.round(m.a['uv'] / us * 32767).astype('<i2')); i, w = top4(m.a['W']); P['ji'] = put(i); P['jw'] = put(w); P['col'] = put(np.round(np.clip(np.concatenate([np.clip(m.a['col'], 0, 1) ** (1 / 2.2), m.a['ao'][:, None]], 1), 0, 1) * 255).astype('u1'))
        if 'mat' in m.a: q = m.a['mat']; P['mat'] = put(np.stack([q[:, 0], np.where(q[:, 1] < 0, 255, q[:, 1] * 254), q[:, 2] * 255, 0 * q[:, 0]], 1).round().astype('u1'))
        P['idx'] = [put(x.astype('<u4' if len(m.v) > 65535 else '<u2')) for x in [m.t] + l]; P['wide'] = len(m.v) > 65535; P['morph'] = {}
        for k, d in parts[n][1].items():
            s = np.where(np.abs(d).max(1) > 1e-5)[0]
            if len(s): q = np.abs(d).max(); P['morph'][k] = dict(s=float(q), i=put(s.astype('<u4')), d=put(np.round(d[s] / q * 32767).astype('<i2')))
        H['parts'].append(P)
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = len(h).to_bytes(4, 'little') + h + b''.join(buf); z = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/{name}.bin', 'wb').write(z); print(f'{name}: {sum(len(m.t) for m in ms)} tris', [(n, len(m.t)) for n, m in zip(names, ms)], [sum(len(x[i]) for x in L) for i in range(2)], f'{len(z) // 1024} KB')
