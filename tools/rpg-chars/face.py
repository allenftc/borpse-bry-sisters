"""Skin mesh, eyes, teeth, brows; pig parts; skin texture atlas."""
import numpy as np
from PIL import Image, ImageFilter
import mh, raster
from cloth import *
from textures import RECT


def uvrect(uv, k): x, y, w, h = RECT[k]; u = np.clip(uv, .002, .998); return np.stack([x + u[:, 0] * w, 1 - (y + (1 - u[:, 1]) * h)], 1)


def proxy_mesh(name, v, W, rect, cols=None, drop=None):
    """Fitted MakeHuman proxy with split UVs in the detail atlas. Returns mesh and a function giving positions for another morph."""
    p = mh.Proxy(name); key = p.fv.ravel() * 100000 + p.ft.ravel(); uq, inv = np.unique(key, return_inverse=True); vi, ti = uq // 100000, uq % 100000; q = inv.reshape(-1, 4); M = Mesh(p.fit(v)[vi], raster.quads(q), {'W': p.weights(W)[vi], 'uv': uvrect(p.uv[ti], rect) if rect else p.uv[ti]}); M.raw = p.uv[ti]; return M, (lambda x: p.fit(x)[vi])


def lower_row(name, M):
    """Which vertices belong to the lower jaw. In the library mesh the 16 lower teeth are separate pieces listed before the 16 upper ones; gum goes with its nearest tooth."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.spatial import cKDTree
    p = mh.Proxy(name); q = p.fit(mh.V0); t = p.fv; n = len(q); _, l = connected_components(coo_matrix((np.ones(3 * len(t)), (t[:, :3].T.ravel(), t[:, 1:].T.ravel())), (n, n)), False); k = l > 0; low = (l >= 1) & (l <= 16); low[~k] = low[k][cKDTree(q[k]).query(q[~k])[1]]
    return low[np.unique(p.fv.ravel() * 100000 + p.ft.ravel()) // 100000]


def face_parts(v, W, rig, D, spec):
    """Eyes, brows, lashes, teeth, tongue as one list of (mesh, morph dict, rough)."""
    out = []; I = rig.names.index; n = len(rig.names); head = np.zeros(n); head[I('head')] = 1; f = spec.get('face', {})
    def reg(name, rect, col, rough, W_=None, keep=None, shift=0.):
        M, fit = proxy_mesh(name, v, W, rect); k = None
        if W_ is not None: M.a['W'] = W_(M)
        M.a['col'] = np.tile(np.asarray(col, float), (len(M.v), 1)); M.a['rough'] = np.full(len(M.v), rough); mor = {a: fit(x) - M.v for a, x in D.items()}
        if shift: M.v = M.v + M.n() * shift
        out.append([M, mor]); return M
    def eyeW(M):
        w = np.zeros((len(M.v), n)); w[M.v[:, 0] > 0, I('eyeL')] = 1; w[M.v[:, 0] <= 0, I('eyeR')] = 1; return w
    E = reg('eyes_high-poly', f.get('eye', 'eye'), (1, 1, 1), .06, eyeW); E.t = E.t[~((E.raw[:, 0] > .84) & (E.raw[:, 1] < .16))[E.t].any(1)]; E.a['eye'] = np.ones(len(E.v)); mor = out[-1][1]
    for a in mor: mor[a][:] = 0 if a == 'blink' else mor[a]
    lid = [v[mh.tb(f'eyes/{k}-eye-scale-incr')[0]] for k in 'lr']
    for g, sel in zip(lid, (E.v[:, 0] > 0, E.v[:, 0] <= 0)):  # eyeballs sized to the lids
        c0 = E.v[sel].mean(0); w = np.ptp(E.v[sel][:, 0]); kk = f.get('eyesize', .5) * np.ptp(g[:, 0]) / w; c1 = np.array([c0[0], c0[1], g[:, 2].max() - .29 * w * kk - np.ptp(E.v[sel][:, 2]) * kk / 2]); E.v[sel] = (E.v[sel] - c0) * kk + c1
    rig.J[I('eyeL')] = E.v[E.v[:, 0] > 0].mean(0); rig.J[I('eyeR')] = E.v[E.v[:, 0] < 0].mean(0)
    if 'curse' in mor: d = mor['curse']; rig.J[I('eyeL')] = rig.J[I('eyeL')] + d[E.v[:, 0] > 0].mean(0); rig.J[I('eyeR')] = rig.J[I('eyeR')] + d[E.v[:, 0] < 0].mean(0)  # the halo sits on these
    hw = lambda M: np.tile(head, (len(M.v), 1))
    TT = reg('teeth_teeth_base', 'teeth', (1.1, 1.03, .9), .45, hw); low = lower_row('teeth_teeth_base', TT); TT.v[:, 1] += f.get('teeth', 0) * .14 * spec['height']; TG = reg('tongue_tongue01', 'tongue', (1, .9, .9), .35, hw); TG.v[:, 1:] -= np.array([.035, .05]) * f.get('tongue', 0) * rig.face[1]
    for M_ in (TT, TG): M_.a['col'] = M_.a['col'] * f.get('mouthlight', 1.)
    if 'lower' in f: TT.t = TT.t[~low[TT.t].any(1)]  # only the upper row shows
    else: TT.v[low, 1] -= .0064 * spec['height']
    if 'curse' in D:  # rows ride rigidly with the lips instead of extrapolating
        lip = {w: np.median((D['curse'] - v)[mh.tb(f'mouth/mouth-{w}lip-volume-incr')[0]], 0) for w in ('upper', 'lower')}
        out[-2][1]['curse'] = np.where(low[:, None], lip['lower'], lip['upper'] * [0, .5, 1] + TT.v * [.15, 0, 0] - [0, .012 * rig.face[1], 0]) * 1.; out[-1][1]['curse'] = np.tile(lip['lower'], (len(TG.v), 1))
    sh = f.get('lash', 1.)
    if sh <= 0: return out
    L = reg('eyelashes_eyelashes02', 'lash', (.02, .014, .012), .8, hw);
    if sh < 1:  # short, natural lashes
        for j in ('eyeL', 'eyeR'):
            k = (L.v[:, 0] > 0) == (j == 'eyeL'); c = rig.J[I(j)]; d = L.v[k] - c; r = np.linalg.norm(d, axis=1); r0 = np.percentile(r, 12); L.v[k] = c + d * ((r0 + (r - r0) * sh) / r)[:, None]
    return out


def skin_mesh(v, W, D, hide, extra_keep=None):
    """Visible body skin with atlas-ready UVs (original MakeHuman layout)."""
    fv, ft = mh.group('body'); inner = np.zeros(len(fv), bool); k = (~hide)[fv].any(1); fv, ft = fv[k], ft[k]; key = fv.ravel() * 100000 + ft.ravel(); uq, inv = np.unique(key, return_inverse=True); vi, ti = uq // 100000, uq % 100000; q = inv.reshape(-1, 4); nn = raster.normals(v[:mh.NB], raster.quads(mh.group('body')[0]))
    M = Mesh(v[vi], raster.quads(q), {'W': W[vi], 'uv': mh.VT[ti].astype(float), 'id': vi, 'nrm': nn[vi], 'col': np.ones((len(vi), 3)), 'ao': np.ones(len(vi))}); return M, {a: (x - v)[vi] for a, x in D.items()}


def atlas(M, tex, size=1024, face_gain=1., strip=24):
    """Cut the UV islands in use out of the skin texture and pack them. Returns image; rewrites M.a['uv']. A plain-skin texel sits in the corner."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    t = M.t; n = len(M.v); g = coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (n, n)); k, lab = connected_components(g, False); uv = M.a['uv']; src = np.asarray(tex, np.uint8); SH, SW = src.shape[:2]; R = []
    for c in range(k):
        m = lab == c; a, b = uv[m].min(0), uv[m].max(0); R.append([c, a, b, m.sum()])
    hd = max(R, key=lambda r: (r[2] - r[1])[1] * (1 if r[1][0] > .55 and r[1][1] > .1 else .001)); big = hd[2] - hd[1]; out = Image.new('RGB', (size, size)); pad = 3
    # head island fills the left part full height; the rest goes to shelves on the right
    hs = (size - 2 * pad - 2) / (big[1] * SH); hw = big[0] * SW * hs; hs = min(hs, hs * .74 * size / hw) if hw > .74 * size else hs; hw = int(big[0] * SW * hs); xs = hw + 3 * pad; y = pad; x = xs; shelf = 0; rest = sorted([r for r in R if r is not hd], key=lambda r: -(r[2] - r[1])[1]); area = sum(np.prod((r[2] - r[1]) * SW + 6) for r in rest)
    for s in np.linspace(1.4, .05, 60):  # largest scale that packs
        x, y, shelf, ok, pos = xs, pad, 0, True, []
        for r in rest:
            w, h = np.ceil((r[2] - r[1]) * [SW, SH] * s).astype(int) + 2
            if x + w + pad > size: x = xs; y += shelf + pad; shelf = 0
            if y + h + pad > size - strip or x + w + pad > size: ok = False; break
            pos.append((r, x, y, w, h)); x += w + pad; shelf = max(shelf, h)
        if ok: break
    im = Image.fromarray(src); hh = int(big[1] * SH * hs); pos.append((hd, pad, pad, hw, hh)); new = uv.copy()
    for r, x, y, w, h in pos:
        a, b = r[1], r[2]; e = pad / np.array([w, h]) * (b - a); bx = ((a[0] - e[0]) * SW, (1 - b[1] - e[1]) * SH, (b[0] + e[0]) * SW, (1 - a[1] + e[1]) * SH); out.paste(im.transform((w + 2 * pad, h + 2 * pad), Image.EXTENT, bx, Image.BICUBIC), (x - pad, y - pad)); m = lab == r[0]; q = (uv[m] - a) / (b - a); new[m, 0] = (x + q[:, 0] * w) / size; new[m, 1] = 1 - (y + (1 - q[:, 1]) * h) / size
    return out, new


def grade(img, target, sat=1., blur=0., contrast=1., region=None):
    """Match a skin texture's average face tone to target (sRGB 0..1), softened for children."""
    im = img.filter(ImageFilter.GaussianBlur(blur)) if blur else img; a = np.asarray(im, float) / 255; a = a ** 2.2; r = a[int(a.shape[0] * .42):int(a.shape[0] * .6), int(a.shape[1] * .86):int(a.shape[1] * .95)].reshape(-1, 3).mean(0); l = a @ [.3, .59, .11]; L = r @ [.3, .59, .11]; a = L + (a - L) * contrast if contrast != 1 else a; t = np.asarray(target, float) ** 2.2; a = a * (t / r); m = (a @ [.3, .59, .11])[..., None]; a = m + (a - m) * sat; return Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8))


def plain(n, uv, W, col, rough=.55): return {'W': np.tile(W, (n, 1)), 'uv': np.tile(uv, (n, 1)), 'col': np.tile(np.asarray(col, float), (n, 1)), 'ao': np.ones(n)}


def snout(rig, tip, r, W, out=(0, .08, 1.)):
    """Round pig nose: a short barrel with a flat disc, soft rim and two nostrils."""
    z = np.array(out) / np.linalg.norm(out); x = np.array([1., 0, 0]); y = np.cross(z, x); NA, V, C = 40, [], []; prof = [(1.12, -1.5), (1.02, -1.0), (.94, -.5), (.95, -.15), (1.0, .05), (1.01, .2), (.95, .33), (.84, .38), (.7, .36), (.5, .34), (.3, .33), (.12, .33)]
    a = np.linspace(0, 2 * np.pi, NA, endpoint=False)
    for q, h in prof:
        for t in a: V.append((np.cos(t) * q * 1.06, np.sin(t) * q * .9, h)); C.append(1.)
    V.append((0, 0, .33)); C.append(1.); V = np.array(V); C = np.array(C)
    for s in (1, -1):
        d = np.hypot((V[:, 0] - s * .36) / .2, (V[:, 1] + .02) / .3); k = (V[:, 2] > .2); q = np.clip(1.25 - d, 0, 1) ** .7 * k; V[:, 2] -= q * .3; C *= 1 - .97 * np.clip(1.7 - 1.35 * d, 0, 1) * k
    T = []; n = len(prof)
    for i in range(n - 1):
        for j in range(NA): p, q = i * NA + j, i * NA + (j + 1) % NA; T += [[p, q, q + NA], [p, q + NA, p + NA]]
    T += [[(n - 1) * NA + j, (n - 1) * NA + (j + 1) % NA, n * NA] for j in range(NA)]
    return Mesh(tip + (V[:, :1] * x + V[:, 1:2] * y + V[:, 2:] * z) * r, T), C


def pig_ear(size, sg):
    """Cupped pointed ear, base at the origin, +Y towards the tip, +Z open side."""
    nu, nv = 13, 12; V = []
    for side in (0, 1):
        for i in range(nv):
            t = i / (nv - 1); w = .5 * (1 - t ** 1.7) ** .62 * (.8 + .5 * t * (1 - t) * 1.6)
            for j in range(nu): s = j / (nu - 1) * 2 - 1; cup = .34 * (1 - s * s) * (1 - t * .75) * (1 if w > .02 else 0); z = -cup + .1 * t * t + (.045 * (1 - s ** 6) * (1 - t ** 4) if side == 0 else -.05 * (1 - s ** 6) * (1 - t ** 4)); V.append((s * w + sg * .1 * t * t, t * 1.06, z))
    V = np.array(V); g = np.arange(nu * nv).reshape(nv, nu); T = []
    for side in (0, 1):
        for i in range(nv - 1):
            for j in range(nu - 1): a, b, c, d = g[i, j], g[i, j + 1], g[i + 1, j + 1], g[i + 1, j]; q = [[a, b, c], [a, c, d]]; T += [[x + side * nu * nv for x in (t if side == 0 else t[::-1])] for t in q]
    return Mesh(V * size, T), np.r_[np.zeros(nu * nv), np.ones(nu * nv)]


def tail(base, size, n=44):
    """Curly tail points: leaves along -Z and loops in the YZ/XY plane."""
    t = np.linspace(0, 1, n); a = t * 2 * np.pi * 1.75; r = size * (.52 - .26 * t); P = np.stack([size * .3 * np.sin(a) * .5 + size * .22 * t, r * np.sin(a) * 1. + size * .1, -size * .95 * np.minimum(1, t * 3.2) ** .8 - r * np.cos(a) * .9 * np.clip(t * 4, 0, 1)], 1); P[0] = (0, 0, size * .1); return base + P, size * (.14 - .07 * t)


def posmap(M, size, fields):
    """Per-texel interpolation of vertex fields over the head part of the atlas: (rows, cols, values)."""
    from numba import njit
    global _pm
    if '_pm' not in globals():
        @njit(cache=False)
        def _pm(uv, T, F, S, out, hit):
            for t in range(len(T)):
                a, b, c = T[t]; x0, y0 = uv[a]; x1, y1 = uv[b]; x2, y2 = uv[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
                if abs(d) < 1e-9: continue
                for y in range(max(0, int(min(y0, y1, y2)) - 1), min(S - 1, int(max(y0, y1, y2)) + 1) + 1):
                    for x in range(max(0, int(min(x0, x1, x2)) - 1), min(S - 1, int(max(x0, x1, x2)) + 1) + 1):
                        u = ((x + .5 - x0) * (y2 - y0) - (x2 - x0) * (y + .5 - y0)) / d; v = ((x1 - x0) * (y + .5 - y0) - (x + .5 - x0) * (y1 - y0)) / d; w = 1 - u - v
                        if u < -.02 or v < -.02 or w < -.02: continue
                        hit[y, x] = 1
                        for k in range(F.shape[1]): out[y, x, k] = w * F[a, k] + u * F[b, k] + v * F[c, k]
    uv = M.a['uv'] * size; uv[:, 1] = size - uv[:, 1]; out = np.zeros((size, size, fields.shape[1]), np.float32); hit = np.zeros((size, size), np.uint8); _pm(uv, M.t.astype(np.int64), fields.astype(float), size, out, hit); r, c = np.where(hit); return r, c, out[r, c].astype(float)


def makeup(im, M, v, W, head, spec, hairf, rigeyes):
    """Hair-by-hair brows, lash line, stubble fade under the hair, moustache: painted straight into the skin texture."""
    from scipy.ndimage import gaussian_filter; from scipy.spatial import cKDTree
    f = spec.get('face', {}); H = head.h; keep = W[M.a['id'].astype(int)][:, head.rig.names.index('head')]; hf = hairf[M.a['id'].astype(int)] if hairf is not None else np.full(len(M.v), -1.); size = im.size[0]; r, c, q = posmap(M, size, np.c_[M.v, keep, hf]); k = q[:, 3] > .5; r, c, q = r[k], c[k], q[k]; p = q[:, :3]; A = np.asarray(im, float) / 255; px = A[r, c] ** 2.2; rng = np.random.default_rng(5); N = gaussian_filter(rng.normal(size=(size, size)), .7); N /= N.std(); n = N[r, c]
    def coat(al, col): nonlocal px; al = np.clip(al, 0, 1)[:, None]; px = px * (1 - al) + al * np.asarray(col, float)
    base = np.median(px, 0)  # calm the raw red lid corners
    for e in rigeyes: k = np.clip(1.6 - np.linalg.norm(p - e, axis=1) / (.13 * H), 0, 1); lum = px.mean(1, keepdims=True) / base.mean(); ex = np.clip((px[:, 0] / (px[:, 1] + 1e-4)) / (base[0] / base[1]) - 1.12, 0, .25) * 4; a_ = (k * ex)[:, None]; px = px * (1 - a_) + a_ * base * np.clip(lum, .45, 1) * .9
    bc = f.get('browcol', (.03, .02, .016)); pr = mh.Proxy('eyebrows_eyebrow%s' % f.get('brow', ('010', 2))[0]); B = pr.fit(v)
    for sg in (1, -1):
        b = B[B[:, 0] * sg > 0]; x0, x1 = np.abs(b[:, 0]).min(), np.abs(b[:, 0]).max(); cf = np.polyfit(np.abs(b[:, 0]), b[:, 1], 2); k = (p[:, 0] * sg > x0 - .05 * H) & (np.abs(p[:, 1] - b[:, 1].mean()) < .12 * H) & (p[:, 2] > b[:, 2].min() - .03 * H); u = (np.abs(p[:, 0]) - x0) / (x1 - x0); arch = np.polyval(cf, np.abs(p[:, 0])) + f.get('browup', 0) * H + f.get('browtilt', 0) * H * (u - .4); t = f.get('browt', .022) * H * np.interp(u, [-.05, .1, .55, 1, 1.05], [.55, 1, .85, .3, .1]); d = (p[:, 1] - arch) / t
        # strands lean outwards: noise stretched along a slanted direction
        st = np.sin((np.abs(p[:, 0]) * (1 - .25 * u) * 1.0 - (p[:, 1] - arch) * np.interp(u, [0, .3, 1], [.35, 1.1, 2.2])) * 2 * np.pi / (.0115 * H) + n * .9); al = np.exp(-np.abs(d) ** 2.4) * np.clip((u + .08) / .14, 0, 1) * np.clip((1.06 - u) / .2, 0, 1) * np.clip(.62 + .33 * st + .1 * n, 0, 1) * k; coat(al * f.get('browa', .85), bc)
    L = mh.Proxy('eyelashes_eyelashes02').fit(v)
    for e in rigeyes:
        b = L[np.abs(L[:, 0] - e[0]) < .12 * H]; ra = np.linalg.norm(b - e, axis=1); up = b[:, 1] > e[1] - .2 * np.ptp(b[:, 1]); root = b[(ra < np.percentile(ra, 45)) & up]
        if len(root) < 4: continue
        k = np.linalg.norm(p - e, axis=1) < .2 * H; d = np.full(len(p), 9.); d[k] = cKDTree(root).query(p[k])[0]; coat(np.exp(-(d / (.011 * H)) ** 2) * .75, (.02, .012, .01))
    if hairf is not None: hh = (p[:, 1] - head.chin) / H; wd = np.interp(hh, [.5, .8], [.075, .035]); coat(np.clip(q[:, 4] / wd + .75 + .14 * n * (q[:, 4] < .03), 0, 1) ** 1.5 * spec.get('scalp', .96), np.array(spec['hair'][1].get('col', (.012, .011, .011))) * 1.3 + .004)
    if 'stubble' in f:
        up, lo = (v[mh.tb(f'mouth/mouth-{w}lip-volume-incr')[0]] for w in ('upper', 'lower')); mx = np.abs(up[:, 0]).max(); y0 = np.percentile(up[:, 1], 80); ax = np.abs(p[:, 0]) / mx; fr = p[:, 2] > up[:, 2].mean() - .25 * H; sn = np.clip(.75 + .3 * n, 0, 1)
        al = np.exp(-((p[:, 1] - (y0 + .05 * H - .06 * H * ax ** 2)) / (.03 * H)) ** 2) * (ax < 1.25) * np.clip((1.3 - ax) / .25, 0, 1) * .95; al = np.maximum(al, np.clip((1.9 - ax) / .5, 0, 1) * np.clip((np.percentile(lo[:, 1], 25) - .01 * H - p[:, 1]) / (.05 * H), 0, 1) * .42); al = np.maximum(al, .14 * np.clip((y0 - p[:, 1]) / (.05 * H), 0, 1)); coat(al * sn * fr * f['stubble'], (.016, .01, .008))
    A[r, c] = np.clip(px, 0, 1) ** (1 / 2.2); return Image.fromarray((A * 255 + .5).astype(np.uint8))
