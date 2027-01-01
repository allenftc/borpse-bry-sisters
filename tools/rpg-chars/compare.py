#!/usr/bin/env python3
"""Side by side with the reference sheets: python3 compare.py kenji [face]. Silhouette overlap per view plus a picture (reference | model | overlay)."""
import os, pickle, sys
import numpy as np
from numba import njit
from PIL import Image
import mh, refs
OUT = refs.REF + '/chars/compare'; PUB = os.path.dirname(os.path.abspath(__file__)) + '/../../public/rpg/chars'; os.makedirs(OUT, exist_ok=True)
tex = lambda f, flip: (np.asarray(Image.open(f'{PUB}/{f}').convert('RGBA'), np.float32) / 255)[::-1 if flip else 1]


@njit(cache=True)
def draw(P, T, N, UV, C, AO, L, R, mt, tx, kind, img, zb, nb):
    H, W = zb.shape; th, tw = tx.shape[:2]; S = tw
    for t in range(len(T)):
        a, b, c = T[t]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-12: continue
        for y in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / d; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / d; w = 1 - u - v
                if u < 0 or v < 0 or w < 0: continue
                z = w * z0 + u * z1 + v * z2
                if z <= zb[y, x]: continue
                q = w * UV[a] + u * UV[b] + v * UV[c]
                if kind == 1: p = tx[int((q[1] % 1) * S) % S + int(L[a]) * S, int((q[0] % 1) * S) % S]
                else: p = tx[min(th - 1, max(0, int(q[1] * th))), min(tw - 1, max(0, int(q[0] * tw)))]
                if p[3] < .4: continue
                n = w * N[a] + u * N[b] + v * N[c]; n = n / (np.sqrt((n * n).sum()) + 1e-9); ao = w * AO[a] + u * AO[b] + v * AO[c]
                if kind == 2 and n[2] < 0: n = n * np.array([1., 1., 0.])
                elif n[2] < 0: n = -n
                zb[y, x] = z; l = .95 * max(0., n[0] * -.38 + n[1] * .5 + n[2] * .78) * (.55 + .45 * ao) + (.52 + .22 * n[1]) * ao; h = max(0., n[0] * -.2 + n[1] * .28 + n[2] * .94); g = 2 / max(.05, R[a]) ** 2.2; s = (1 - R[a]) ** 1.5 * .07 * h ** g * ao
                for k in range(3): img[y, x, k] = (p[k] ** 2.2) * (w * C[a, k] + u * C[b, k] + v * C[c, k]) * l + s


def render(out, yaw, size, cy, h, curse=1., flat=False):
    w, H = size[0] * 2, size[1] * 2; img = np.ones((H, w, 3)) * .68; zb = np.full((H, w), -1e9); c, s = np.cos(yaw), np.sin(yaw); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); k = H / h; D = 9 * h
    for n, (m, mo) in out.items():
        if n == 'hair' and flat: pass
        p = (m.v + (mo['curse'] * curse if 'curse' in mo else 0)) @ R.T; z = p[:, 2]; pk = D / (D - z); q = np.stack([p[:, 0] * k * pk + w / 2, H / 2 - (p[:, 1] - cy) * k * pk, z], 1); mt = m.a.get('mat', np.tile([0, .5, 0.], (len(p), 1)))
        r = np.where(mt[:, 1] < 0, .85, mt[:, 1]); draw(q, m.t.astype(np.int64), m.a['nrm'].astype(float) @ R.T, m.a['uv'].astype(float), m.a['col'].astype(float), m.a['ao'].astype(float), mt[:, 0].astype(float), r.astype(float), mt[:, 2], TEX[n], {'cloth': 1, 'hair': 2}.get(n, 0), img, zb, None)
    if 'curse' in out['detail'][1] and EYES:  # the runtime's glowing eyes and halo
        yy, xx = np.mgrid[0:H, 0:w]
        for e in EYES:
            e = (e + [0, 0, .012]) @ R.T; x0, y0, r = e[0] * k + w / 2, H / 2 - (e[1] - cy) * k, .03 * k
            if zb[int(np.clip(y0, 0, H - 1)), int(np.clip(x0, 0, w - 1))] > e[2] + .03: continue
            d = np.hypot(xx - x0, (yy - y0) * 1.25) / r; img += np.exp(-(d / .5) ** 2)[..., None] * [1.6, 1.5, 1.45] + (np.exp(-(d / 1.3) ** 2) * .75)[..., None] * [1, .03, .04]
    im = Image.fromarray((np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize(size, Image.LANCZOS); return im, np.asarray(Image.fromarray(((zb > -1e8) * 255).astype(np.uint8)).resize(size, Image.BILINEAR)) > 127


TEX = {}; EYES = []; BIG = 'big' in sys.argv
def hang(out, rig, a0, a1, flex=10):
    """Lower the arms from the modelled angle to the sheets' (same skinning as the game)."""
    I = rig.names.index; n = len(rig.names); G = [np.eye(3)] * n; rz = lambda a: np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1.]]); rx = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    for L, sg in (('L', 1), ('R', -1)):
        d = np.radians(a1 - a0); G[I('clav' + L)] = rz(-d * sg * .1); up = rz(-d * sg); G[I('arm' + L)] = up
        for b in ('fore', 'twist', 'hand', 'thumbA', 'thumbB', 'indexA', 'indexB', 'fingA', 'fingB'): G[I(b + L)] = up
    J = [None] * n
    for i, p in enumerate(rig.parent): J[i] = rig.J[i] if p < 0 else J[p] + G[p] @ (rig.J[i] - rig.J[p])
    for m, mo in out.values():
        W = m.a['W']; v = np.zeros_like(m.v); q = np.zeros_like(m.v)
        for i in range(W.shape[1]): k = W[:, i] > 0; v[k] += W[k, i, None] * (J[i] + (m.v[k] - rig.J[i]) @ G[i].T); q[k] += W[k, i, None] * (m.a['nrm'][k] @ G[i].T)
        m.v = v; m.a['nrm'] = q


def compare(who, face=False):
    out, rig, meta = pickle.load(open(mh.CACHE + f'/built/{who}.pkl', 'rb')); hang(out, rig, meta['armdown'], dict(kenji=66, allen=64, charig=75, rickley=78).get(who, 77)); TEX.update(skin=tex(who + '.webp', 1), cloth=tex('fabric.webp', 0), hair=tex('hair.webp', 1), detail=tex('detail.webp', 1)); allv = np.concatenate([m.v + mo.get('curse', 0) for m, mo in out.values()]); EYES[:] = [rig.J[rig.names.index(e)] for e in ('eyeL', 'eyeR')]; top, bot = allv[:, 1].max(), allv[:, 1].min(); S = 420 if not BIG else 620; rows = []; io = []
    for (m, rgb), yaw in zip(refs.masks(who), refs.YAWS):
        ys = np.where(m.any(1))[0]; y0, y1 = ys[0], ys[-1]; hp = y1 - y0; f = 1.08; xs = np.where(m.any(0))[0]; cx = (xs[0] + xs[-1]) / 2; W = int(S * .74)
        if face: hh = FACE.get(who, .3) * hp; fx = np.where(m[int(y0 + hh * .45)])[0]; cx = fx.mean(); box = (cx - hh * .5, y0 - hh * .02, cx + hh * .5, y0 + hh * .98); size = (S, S); cy, h = top - (top - bot) * FACE.get(who, .3) * .48, (top - bot) * FACE.get(who, .3)
        else: box = (cx - hp * f * .37, (y0 + y1) / 2 - hp * f / 2, cx + hp * f * .37, (y0 + y1) / 2 + hp * f / 2); size = (W, S); cy, h = (top + bot) / 2, (top - bot) * f
        a = Image.fromarray((rgb * 255).astype(np.uint8)).transform(size, Image.EXTENT, box, Image.BICUBIC); mr = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).transform(size, Image.EXTENT, box, Image.BILINEAR)) > 127
        b, mm = render(out, yaw, size, cy, h); best = max(range(-25, 26), key=lambda d: (np.roll(mm, d, 1) & mr).sum()); mm = np.roll(mm, best, 1); b = Image.fromarray(np.roll(np.asarray(b), best, 1)); i = (mm & mr).sum() / (mm | mr).sum(); io.append(round(float(i), 3))
        o = np.full((*mr.shape, 3), 235, np.uint8); o[mr & mm] = (150, 150, 150); o[mr & ~mm] = (220, 50, 40); o[mm & ~mr] = (40, 90, 220); rows.append([a, b] + ([] if face else [Image.fromarray(o)]))
    w = sum(x.size[0] for x in rows[0]); im = Image.new('RGB', (w * 2, S * 2))
    for k, r in enumerate(rows):
        x = (k % 2) * w
        for v in r: im.paste(v, (x, k // 2 * S)); x += v.size[0]
    p = f'{OUT}/{who}{"_face" if face else ""}.png'; im.save(p); print(who, 'IoU front/left/back/right', io, p); return io


FACE = dict(kenji=.46, allen=.3, kingger=.2, rickley=.24, charig=.36)
if __name__ == '__main__':
    for w in sys.argv[1].split(','): compare(w, 'face' in sys.argv)
