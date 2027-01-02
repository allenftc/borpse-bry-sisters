"""Skin and hair colour of a head taken from the character's own sheet: every texel looks itself up in the front and side picture
(cameras from landfit.json, landmarks pinned with a thin-plate warp), the sheet's soft lighting is divided out, the views are blended by facing."""
import numpy as np, cv2
from PIL import Image
from scipy.interpolate import RBFInterpolator
from functools import lru_cache
import refs, mh, raster
from numba import njit
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation as Ro
from landfit import LM, ID, CROP, proj
S = 760
# openings traced on the front crop: corner at the image's left, upper edge, corner at the right, lower edge (left to right)
OPEN = {
    'kenji': dict(eyeR=((200, 468), [(210, 460), (225, 448), (240, 438), (258, 434), (275, 437), (290, 445)], (304, 458), [(215, 463), (230, 460), (245, 460), (262, 461), (280, 460), (294, 458)]),
                  eyeL=((421, 437), [(428, 424), (438, 407), (452, 400), (472, 398), (490, 402), (510, 408)], (528, 410), [(435, 437), (450, 432), (465, 427), (480, 420), (495, 414), (512, 411)]),
                  mouth=((308, 614), [(335, 611), (360, 606), (390, 601), (415, 600), (450, 601), (470, 597)], (490, 594), [(330, 626), (345, 636), (360, 643), (390, 645), (420, 641), (440, 631), (465, 612)])),
    'allen': dict(eyeR=((222, 390), [(230, 384), (240, 381), (250, 380), (260, 380), (275, 382), (290, 387), (300, 394)], (309, 404), [(235, 395), (245, 400), (255, 405), (265, 409), (275, 411), (290, 412), (300, 410)]),
                  eyeL=((431, 406), [(437, 396), (445, 388), (455, 382), (465, 379), (480, 377), (495, 377), (510, 379)], (525, 384), [(440, 409), (450, 409), (465, 409), (480, 407), (490, 403), (500, 399), (512, 393)]),
                  mouth=((302, 597), [(320, 595), (330, 592), (340, 590), (350, 594), (356, 599), (375, 600), (393, 599), (400, 594), (410, 591), (425, 592), (437, 595)], (447, 597), [(320, 600), (335, 604), (350, 608), (370, 609), (390, 609), (405, 607), (425, 603), (437, 600)])),
    'rickley': dict(eyeR=((239, 419), [(245, 411), (255, 407), (265, 405), (280, 404), (295, 406), (305, 411), (315, 418)], (323, 428), [(247, 424), (255, 428), (265, 434), (275, 438), (290, 440), (300, 438), (312, 434)]),
                    eyeL=((425, 412), [(432, 402), (440, 396), (455, 390), (468, 389), (480, 390), (490, 392), (500, 396)], (512, 401), [(432, 415), (440, 418), (450, 419), (462, 418), (475, 415), (485, 412), (497, 407)])),
    'kingger': dict(eyeR=((250, 369), [(262, 362), (275, 360), (285, 357), (300, 354), (315, 354), (330, 360)], (343, 370), [(265, 377), (280, 379), (300, 379), (315, 380), (330, 377)]),
                    eyeL=((436, 362), [(445, 353), (455, 349), (470, 346), (483, 349), (495, 351), (505, 352)], (516, 358), [(445, 369), (460, 372), (475, 373), (485, 372), (497, 368), (507, 363)]),
                    mouth=((325, 525), [(350, 526), (362, 521), (372, 517), (385, 513), (400, 512), (420, 511), (432, 512), (440, 517), (450, 519), (465, 518)], (478, 520), [(340, 534), (350, 539), (365, 543), (385, 543), (405, 543), (420, 542), (435, 538), (450, 534), (465, 526)])),
    'charig': {},
}
# things in the picture that are separate 3D parts in the game, as ellipses (view, x, y, rx, ry): filled in from around them
GONE = {
    'kenji': [(0, 377, 517, 76, 54), (1, 78, 472, 62, 56), (0, 90, 200, 75, 85), (0, 635, 145, 75, 90), (1, 478, 115, 75, 100)],
    'charig': [(0, 378, 198, 44, 27), (0, 482, 204, 54, 30), (1, 256, 209, 40, 24)],
}


# other shapes to fill in: (view, points, line width or 0 for an area)
STROKES = {
    'rickley': [(0, [(402, 590), (414, 592), (442, 622), (474, 670), (530, 760), (408, 760), (398, 700), (391, 640)], 0), (1, [(222, 548), (236, 546), (244, 556), (235, 595), (170, 700), (110, 758), (60, 745), (100, 680), (180, 590)], 0)],
    'kingger': [(0, [(190, 335), (215, 328), (240, 319), (270, 314), (300, 315), (330, 320), (350, 330), (362, 345)], 19), (0, [(362, 345), (360, 370), (352, 390), (340, 405), (325, 420), (300, 427), (260, 430), (235, 425), (222, 405), (210, 370), (203, 340)], 13), (0, [(362, 350), (385, 346), (412, 344)], 13), (0, [(412, 347), (420, 330), (440, 314), (470, 304), (500, 304), (530, 313), (560, 318), (584, 322)], 19),
                (0, [(412, 345), (414, 370), (422, 390), (435, 405), (450, 415), (490, 420), (520, 415), (545, 400), (560, 375), (567, 345), (574, 328)], 13), (1, [(122, 313), (200, 306), (300, 300), (360, 297), (410, 310)], 27), (1, [(128, 315), (128, 360), (140, 404), (152, 385), (160, 345), (160, 318)], 15)],
}
# clothes and other things hidden behind: no skin to be read there (view, area)
BLOCK = {
    'allen': [(0, [(0, 340), (165, 340), (172, 520), (0, 560)]), (0, [(760, 320), (584, 320), (578, 520), (760, 560)])],
    'rickley': [(0, [(0, 360), (200, 380), (206, 470), (0, 560)]), (0, [(760, 310), (545, 330), (541, 470), (760, 520)]), (0, [(0, 560), (225, 590), (262, 655), (300, 760), (0, 760)]), (0, [(760, 480), (560, 535), (520, 560), (480, 640), (440, 680), (400, 705), (400, 760), (760, 760)]), (1, [(240, 760), (262, 680), (350, 592), (540, 482), (760, 478), (760, 760)])],
    'kingger': [(0, [(0, 350), (200, 360), (216, 500), (0, 585)]), (0, [(760, 340), (568, 340), (556, 490), (760, 585)]), (0, [(0, 585), (240, 595), (250, 690), (270, 760), (0, 760)]), (0, [(760, 585), (512, 595), (498, 690), (490, 760), (760, 760)]), (1, [(190, 760), (270, 640), (390, 560), (480, 520), (760, 500), (760, 760)])],
    'charig': [(0, [(376, 372), (384, 335), (410, 318), (470, 314), (510, 345), (600, 500), (600, 760), (372, 760)]), (1, [(0, 420), (160, 330), (215, 312), (245, 322), (250, 370), (232, 430), (205, 480), (0, 760)])],
}


@lru_cache(None)
def crops(who, clean=True):
    """Front and side head pictures (linear light) with a validity mask, in the same 760 px frames the landmarks use."""
    M = refs.masks(who); out = []
    for k in (0, 1):
        m, rgb = M[k]; ys = np.where(m.any(1))[0]; y0 = ys[0]; hp = ys[-1] - y0; hh = CROP[who] * hp; cx = np.where(m[int(y0 + hh * .45)])[0].mean(); box = (cx - hh * .5, y0 - hh * .02, cx + hh * .5, y0 + hh * .98)
        tr = lambda a, q: np.asarray(Image.fromarray((a * 255).astype(np.uint8)).transform((S, S), Image.EXTENT, box, q))
        im = tr(rgb, Image.BICUBIC); ok = tr(m * 1., Image.BILINEAR) > 200; hole = np.zeros((S, S), np.uint8)
        for v, x, y, rx, ry in GONE.get(who, ()):
            if v == k: cv2.ellipse(hole, (x, y), (rx, ry), 0, 0, 360, 1, -1)
        if k and who in ('allen', 'rickley', 'kingger'): L_ = LM[who]['S']; cv2.fillConvexPoly(hole, cv2.convexHull(np.array([L_[a] for a in ('eoL', 'euL', 'elL', 'bpL', 'boL', 'biL') if a in L_], np.int32)), 1); hole = cv2.dilate(hole, np.ones((37, 37), np.uint8))
        for v, p, w_ in STROKES.get(who, ()):
            if v == k: cv2.polylines(hole, [np.array(p, np.int32)], False, 1, w_) if w_ else cv2.fillPoly(hole, [np.array(p, np.int32)], 1)
        hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV)
        cloth = np.zeros((S, S), bool)
        if who == 'kenji': cloth = ((hsv[..., 1] > 165) & (hsv[..., 2] > 60) & ((hsv[..., 0] < 8) | (hsv[..., 0] > 172))) ; yy = np.mgrid[:S, :S][0]; cloth &= yy > 560; cloth |= yy > (700 if k else 748)
        if who == 'allen': cloth = (hsv[..., 1] > 190) & (hsv[..., 2] > 130) & (hsv[..., 0] < 20) & (np.mgrid[:S, :S][0] > 480); cloth = cv2.dilate(cloth.astype(np.uint8), np.ones((7, 7))) > 0
        if who == 'charig': cloth = (hsv[..., 0] > 38) & (hsv[..., 0] < 100) & (hsv[..., 1] > 45) & (np.mgrid[:S, :S][0] > 420)
        cb = np.zeros((S, S), np.uint8); [cv2.fillPoly(cb, [np.array(p, np.int32)], 1) for v, p in BLOCK.get(who, ()) if v == k]; cloth = cloth | (cb > 0)
        if clean and hole.any(): im = fill(im, hole.astype(bool), ok)
        ok &= ~cv2.dilate(cloth.astype(np.uint8), np.ones((9, 9))).astype(bool); ok = cv2.erode(np.pad(ok.astype(np.uint8), 1), np.ones((11, 11) if who == 'kenji' or k else (19, 19)))[1:-1, 1:-1]
        im = (im / 255.) ** 2.2
        if clean:
            lum = im @ [.3, .59, .11]; sk = (ok * np.clip((lum - .16) / .1, 0, 1) * ((im[..., 0] - im[..., 2]) / (im[..., 0] + 1e-4) > .2)).astype(np.float32); g = lambda a: cv2.GaussianBlur(a.astype(np.float32), (0, 0), 48); lo = g(np.log(lum + 1e-3) * sk) / (g(sk) + 1e-3); mid = np.median(lo[sk > .5]); im = im * np.exp(-.7 * np.clip(lo - mid, -.35, .6) * cv2.GaussianBlur(sk, (0, 0), 4))[..., None]
        l_ = cv2.GaussianBlur(im.astype(np.float32), (0, 0), 1.5) @ np.array([.3, .59, .11], np.float32); mid_ = np.median(l_[(ok > 0) & (l_ > .1)]); dk = cv2.morphologyEx((l_ < .6 * mid_).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9))); lb, n_ = nd.label(dk & (sheet_mask(who, k))); big = np.argmax(nd.sum(dk, lb, range(1, n_ + 1))) + 1 if n_ else 0; hm = cv2.GaussianBlur(cv2.dilate((lb == big).astype(np.float32), np.ones((11, 11))), (0, 0), 3) if big else np.zeros((S, S), np.float32)
        out.append((im, np.clip(cv2.GaussianBlur(ok.astype(np.float32), (0, 0), 5) * 2 - 1, 0, 1) * (1 if who == 'kenji' else np.clip(1 - 2 * cv2.GaussianBlur(cv2.dilate(cloth.astype(np.float32), np.ones((9, 9))), (0, 0), 16), 0, 1)), hm))
    return out


def fill(im, hole, ok):
    """Smooth membrane fill from the hole's rim."""
    a = im.astype(np.float32); h = cv2.dilate(hole.astype(np.uint8), np.ones((5, 5))).astype(bool); w = (ok & ~h).astype(np.float32); pyr = []
    for s in (6, 14, 30, 70): b = cv2.GaussianBlur(a * w[..., None], (0, 0), s); c = cv2.GaussianBlur(w, (0, 0), s); pyr.append((b / (c[..., None] + 1e-6), c))
    o = a.copy(); done = np.zeros(hole.shape, bool)
    for b, c in pyr: k = h & ~done & (c > .02); o[k] = b[k]; done |= k
    s = cv2.GaussianBlur(o, (0, 0), 7); f = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 3)[..., None]; return np.clip(np.where(h[..., None], s * f + o * (1 - f), a), 0, 255).astype(np.uint8)


def bil(a, uv):
    from scipy.ndimage import map_coordinates
    f = lambda x: map_coordinates(x, [uv[:, 1], uv[:, 0]], order=1, mode='nearest')
    return np.stack([f(a[..., i]) for i in range(3)], 1) if a.ndim == 3 else f(a)


@njit(cache=True)
def _ids(P, T, w, h):
    """Nearest triangle per pixel, orthographic, with barycentrics."""
    zb = np.full((h, w), -1e9); I = np.full((h, w), -1); B = np.zeros((h, w, 3))
    for t in range(len(T)):
        a, b, c = T[t]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2))), min(h - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(min(x0, x1, x2))), min(w - 1, int(max(x0, x1, x2)) + 1) + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / d; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / d; q = 1 - u - v
                if u < 0 or v < 0 or q < 0: continue
                z = q * z0 + u * z1 + v * z2
                if z > zb[y, x]: zb[y, x] = z; I[y, x] = t; B[y, x, 0] = q; B[y, x, 1] = u; B[y, x, 2] = v
    return I, B


def turn(p, c): return Ro.from_euler('yxz', c[:3]).apply(p - [0, .5, 0])


_in = None
def inside():
    """Body triangles of the mouth cavity: near the mouth, and hidden from every outside angle while the base mesh has its lips shut."""
    global _in
    if _in is None:
        bt = raster.quads(mh.group('body')[0]); V = mh.V0[:mh.NB]; seen = np.zeros(len(bt)); c0 = V[[ID['ulb'], ID['llt']]].mean(0)
        for y in (-.9, -.45, 0, .45, .9):
            for x in (-.7, -.3, 0, .3, .7):
                p = Ro.from_euler('yx', [y, x]).apply(V - c0) * 330; I, _ = _ids(np.c_[p[:, 0] + 500, 500 - p[:, 1], p[:, 2]], bt.astype(np.int64), 1000, 1000); seen += np.bincount(I[I >= 0], minlength=len(bt))
        m = V[bt].mean(1) - c0; _in = (seen < 40) & (np.abs(m[:, 0]) < .55) & (np.abs(m[:, 1]) < .6) & (m[:, 2] < .12) & (m[:, 2] > -1.3)
        for flag in (True, False):  # one cavity, one outside: stray triangles join their surroundings
            i = np.where(_in == flag)[0]; t = bt[i]; g = coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(V), len(V))); l = connected_components(g, False)[1][t[:, 0]]; c, cn = np.unique(l, return_counts=True); stray = ~np.isin(l, c[cn > (200 if flag else 40)]) & (np.linalg.norm(m[i], axis=1) < 1.4); _in[i[stray]] = not flag
    return _in


def openings(v, rig, cam, eyes, names):
    """Visible rim of each opening in the front picture's frame: {name: (pixels, head-local points)} in the order of OPEN's contours."""
    o, H = rig.face; Y = (v[:mh.NB] - o) / H; bt = raster.quads(mh.group('body')[0]); E = (eyes[0] - o) / H; P = np.r_[Y, E]; T = np.r_[bt, eyes[1] + len(Y)]; q = np.c_[proj(P, cam, 0), turn(P, cam)[:, 2] * 1000]; I, B = _ids(q, T.astype(np.int64), S, S)
    kind = np.r_[np.where(inside(), 2, 0), np.ones(len(eyes[1]), int)]; K = np.where(I >= 0, kind[I], 0); out = {}
    for n in names:
        m = (K == (2 if n == 'mouth' else 1)); xx = np.mgrid[:S, :S][1]
        if n != 'mouth': m &= (xx > 380) == (n == 'eyeL')
        l, k = nd.label(m)
        if not k: continue
        m = l == 1 + np.argmax(nd.sum(m, l, range(1, k + 1))); m = nd.binary_closing(nd.binary_fill_holes(m), iterations=10 if n == 'mouth' else 2); ys, xs = np.where(m)
        if len(ys) < 30: continue
        xs_ = np.unique(xs); a = np.array([xs_[0], ys[xs == xs_[0]].mean()]); b = np.array([xs_[-1], ys[xs == xs_[-1]].mean()]); rim = [a, b]; U = np.linspace(.1, .9, 9)
        for side in (0, 1):
            for u in U: x = int(a[0] + (b[0] - a[0]) * u); c = ys[xs == x]; rim.append(np.array([x, c.min() - 1 if side == 0 else c.max() + 1]) if len(c) else a + (b - a) * u)
        rim = np.array(rim); ring = nd.binary_dilation(m, iterations=3) & (K == 0) & (I >= 0); ry, rx = np.where(ring); j = cKDTree(np.c_[rx, ry]).query(rim)[1]; t = I[ry[j], rx[j]]; w = B[ry[j], rx[j]]; out[n] = rim, (P[T[t]] * w[..., None]).sum(1)
    return out


def traced(who, n):
    """The sheet's contour resampled at the same places as openings()."""
    a, top, b, bot = OPEN[who][n]; r = [a, b]; U = np.linspace(.1, .9, 9)
    for c in (top, bot): c = np.array([a, *c, b], float); r += [(a[0] + (b[0] - a[0]) * u, np.interp(a[0] + (b[0] - a[0]) * u, c[:, 0], c[:, 1])) for u in U]
    return np.array(r, float)


def marks(who, v, rig, cam, k, eyes, skip=()):
    """(model pixels, sheet pixels, head-local points) of everything that must coincide in view k."""
    o, H = rig.face; Y = (v[:mh.NB] - o) / H; R = openings(v, rig, cam, eyes, OPEN[who]) if k == 0 and OPEN.get(who) else {}; L = {a: b for a, b in LM[who]['FS'[k]].items() if a != 'top' and a not in skip and not (('eyeL' in R) and a[:2] in ('eo', 'ei', 'eu', 'el')) and not ('mouth' in R and a[:2] in ('mc', 'ul', 'll'))}
    p = np.array([Y[ID[q]] for q in L]); a = proj(p, cam, k); b = np.array(list(L.values()), float)
    for n, (px, q) in R.items(): a = np.r_[a, px]; b = np.r_[b, traced(who, n)]; p = np.r_[p, q]
    return a, b, p


def outline(who, v, rig, cam):
    """Jaw and cheek edge of the front picture: (model pixels, sheet pixels, head-local points)."""
    o, H = rig.face; Y = (v[:mh.NB] - o) / H; bt = raster.quads(mh.group('body')[0]); ear = np.zeros(mh.NB, bool)
    for s in 'lr': i, d = mh.tb(f'ears/{s}-ear-scale-incr'); n = np.linalg.norm(d, axis=1); ear[i[n > .15 * n.max()]] = True
    T = bt[~ear[bt].any(1) & (mh.W0[:mh.NB, rig.names.index('head')] > .3)[bt].all(1) & ~((Y[:, 1] < .3) & (Y[:, 2] < .02) & (who != 'kenji'))[bt].any(1)]; q = np.c_[proj(Y, cam, 0), turn(Y, cam)[:, 2] * 1000]; I, B = _ids(q, T.astype(np.int64), S, S + 60); a, b, p = [], [], []
    for x, y in LM[who].get('O', ()):
        xs = np.where(I[int(y)] >= 0)[0]
        if not len(xs): continue
        u = xs[0] if x < 380 else xs[-1]; a.append((u, y)); b.append((x, y)); p.append((Y[T[I[int(y), u]]] * B[int(y), u][:, None]).sum(0))
    return np.array(a, float).reshape(-1, 2), np.array(b, float).reshape(-1, 2), np.array(p).reshape(-1, 3)


def conform(who, v, D, W, rig, land, sp):
    """Moves the face in the picture plane until lids, lips and brows sit where the sheet shows them (averaged over both halves)."""
    from landfit import field
    cam = np.array(land['cam']); o, H = rig.face; hi = [rig.names.index(n) for n in ('head', 'eyeL', 'eyeR')]; w = W[:, hi].sum(1)
    for it in range(5):
        a, b, p = outline(who, v, rig, cam[0])
        if it < 4 and len(a):
            d = np.c_[(b - a)[:, 0], 0 * a[:, 0], 0 * a[:, 0]] / cam[0][3]; d = Ro.from_euler('yxz', cam[0][:3]).inv().apply(d); g = np.clip((np.abs(p[:, 0]) + d[:, 0] * np.sign(p[:, 0])) / np.abs(p[:, 0]), .8, 1.7); gy = np.linspace(p[:, 1].min(), p[:, 1].max(), 24); side = b[:, 0] < 380; gg = np.mean([np.interp(gy, *np.array(sorted(zip(p[q, 1], g[q]))).T) for q in (side, ~side) if q.any()], 0); lo, top = gy[0], gy[-1]; ss = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1)); gg = nd.gaussian_filter1d(gg, 2, mode='nearest')
            def wide(x): y = (x[:, 1] - o[1]) / H; g = (np.interp(y, gy, gg) - 1) * .9; g = g * ss((y - lo + .2) / .2) * ss((top + .4 - y) / .4); x = x.copy(); x[:, 0] *= 1 + g * np.clip(w * 1.6, 0, 1); return x
            v = wide(v); D.update({k: wide(x) for k, x in D.items()})
        a, b, p = marks(who, v, rig, cam[0], 0, ball(v, sp, rig), ('tip', 'biL', 'biR', 'bpL', 'bpR', 'boL', 'boR') if who == 'kenji' else ('biL', 'biR', 'bpL', 'bpR', 'boL', 'boR')); rims = p[len(p) - 20 * len(OPEN[who]):]; d = np.c_[(b - a)[:, 0], -(b - a)[:, 1], 0 * a[:, 0]] / cam[0][3]; d = Ro.from_euler('yxz', cam[0][:3]).inv().apply(d); d[:, 2] = 0
        Y = (v[:mh.NB] - o) / H; far = np.where((W[:mh.NB, hi[0]] > .01) & ((Y[:, 2] < .05) | (Y[:, 1] < -.02) | (Y[:, 1] > .92)))[0]; far = np.random.default_rng(1).choice(far, 90, replace=False); far = np.r_[Y[far], Y[far] * [-1, 1, 1]]
        m = [-1, 1, 1]; src = np.r_[p, p * m, far]; off = np.r_[d, d * m, 0 * far]; src = src + np.random.default_rng(2).normal(size=src.shape) * 1e-5
        f = lambda x: x + field((x - o) / H, src, off, 3e-3) * H * np.clip(w, 0, 1)[:, None] if len(x) == len(w) else x + field((x - o) / H, src, off, 3e-3) * H
        e = [rig.J[j] for j in hi[1:]]; v2 = f(v); D.update({k: f(x) for k, x in D.items()}); ej = f(np.array(e)); v = v2
        for j, q in zip(hi[1:], ej): rig.J[j] = q
        if it == 4: a_, b_, _ = outline(who, v, rig, cam[0]); print(who, 'outline left over', np.round((a_ - b_)[:, 0]).astype(int).tolist())
        print(who, 'conform', it, 'px', round(float(np.linalg.norm(b - a, axis=1).mean()), 1))
        if it < 2: v, *x = [calm(a, W, rig, rims, who) for a in (v, *D.values())]; D.update(dict(zip(D, x)))
    return v


def calm(v, W, rig, rims, who):
    """The picture already carries every crease: irons the modelled ones out, keeps lids, lips, nose and ears."""
    from cloth import smooth
    o, H = rig.face; b = (v[:mh.NB] - o) / H; keep = np.clip(1.5 - cKDTree(rims).query(b)[0] / .05, 0, 1); near = np.zeros(mh.NB)
    for t, r in (('ears/l-ear-scale-incr', .03), ('ears/r-ear-scale-incr', .03)) + ((('nose/nose-volume-incr', .03),) if who != 'kenji' else ()): i, d = mh.tb(t); n = np.linalg.norm(d, axis=1); near = np.maximum(near, np.clip(1.6 - cKDTree(b[i[n > .3 * n.max()]]).query(b)[0] / r, 0, 1))
    k = (1 - np.maximum(keep, near)) * np.clip(W[:mh.NB, rig.names.index('head')] * 2 - 1, 0, 1); k[np.unique(raster.quads(mh.group('body')[0])[inside()])] = 0; v = v.copy(); bt = raster.quads(mh.group('body')[0]); x = v[:mh.NB].copy()
    for _ in range(14): x = smooth(smooth(x, bt, 1, .55), bt, 1, -.57)  # no shrinking
    v[:mh.NB] += (x - v[:mh.NB]) * k[:, None]; return v


def ball(v, sp, rig):
    """Eyeballs as face_parts will place them: (verts, tris)."""
    import face as Fc, copy
    r = copy.deepcopy(rig); E = Fc.face_parts(v, mh.W0, r, {}, {**sp, 'face': sp.get('face', {}) | {'lash': 0}})[0][0]; return E.v, E.t


def pins(who, v, rig, cam, k, eyes):
    a, b, _ = marks(who, v, rig, cam, k, eyes, ('tip',) if who == 'kenji' else ())
    if k == 0 and who != 'kenji': a_, b_, _ = outline(who, v, rig, cam); near = np.linalg.norm(a_ - b_, axis=1) < 45; a, b = np.r_[a, a_[near]], np.r_[b, b_[near]]
    e = [(x, y) for x in (0, 380, 760) for y in (-60, 380, 820) if (x, y) != (380, 380)]; a = a + np.random.default_rng(0).normal(size=a.shape) * 1e-3
    return RBFInterpolator(np.r_[a, e], np.r_[b - a, np.zeros((len(e), 2))], kernel='thin_plate_spline', smoothing=1.)


def hole_(who):
    m = np.zeros((S, S), np.uint8)
    if who == 'rickley': cv2.ellipse(m, (390, 585), (66, 10), -9, 0, 360, 1, -1)
    if 'mouth' in OPEN[who]: a, t, b, l = OPEN[who]['mouth']; cv2.fillPoly(m, [np.array([a, *t, b, *l[::-1]], np.int32)], 1)
    return m


def spread(img, w, hole):
    """Push-pull: carries known texels smoothly into the holes."""
    a, c = img * w[..., None], w.copy(); st = [(a, c)]
    while min(a.shape[:2]) > 2: a = cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA); c = cv2.resize(c, (c.shape[1] // 2, c.shape[0] // 2), interpolation=cv2.INTER_AREA); k = np.maximum(c, 1e-6); s = np.minimum(1, k * 4) / k; a = a * s[..., None]; c = c * s; st.append((a, c))
    a, c = st[-1]; r = a / np.maximum(c, 1e-6)[..., None]
    for a, c in st[-2::-1]: u = cv2.resize(r, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR); q = np.clip(c, 0, 1)[..., None]; r = a + u * (1 - q)
    return r


def project(im, M, v, rig, sp, hairf, eyes, pose=None, lift=None):
    """Returns the finished atlas and the skin tone (linear)."""
    who, land = sp['photo'], sp['land']; o, H = rig.face; size = im.size[0]; hi = rig.names.index('head'); W = M.a['W'][:, [hi, rig.names.index('eyeL'), rig.names.index('eyeR')]].sum(1); import face as Fc
    lin = np.zeros(len(v)); lin[raster.quads(mh.group('body')[0])[inside()]] = 1; ids = M.a['id'].astype(int); hf = hairf[ids] if hairf is not None else np.full(len(ids), -1.)
    r, c, q = Fc.posmap(M, size, np.c_[(M.v if lift is None else M.v + lift[ids]) if pose is None else pose[ids], W, M.a['nrm'] if pose is None else raster.normals(pose[:mh.NB], raster.quads(mh.group('body')[0]))[ids], lin[ids], hf]); v = v if pose is None else pose; Y = (q[:, :3] - o) / H; n = q[:, 4:7]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; A = np.asarray(im, float) / 255; A = A ** 2.2; base = A[r, c]; cam = np.array(land['cam']); pic = crops(who); col, wt, skin = [], [], []; hd = q[:, 3] > .02
    for k in (0, 1):
        m = np.ones((len(q), 3))
        if k: m[:, 0] = np.where(q[:, 0] < 0, -1, 1)
        uv = proj(Y * m, cam[k], k); f = pins(who, v, rig, cam[k], k, eyes); uv[hd] += np.concatenate([f(x) for x in np.array_split(uv[hd], 1 + hd.sum() // 200000)])
        if k == 0: uv0 = uv
        x = np.clip(bil(pic[k][0], uv), 0, 1); w = bil(pic[k][1], uv) * hd; R = Ro.from_euler('yxz', cam[k][:3]).apply(n * m); face = R[:, 0] if k else R[:, 2]
        sat = (x[:, 0] - x[:, 2]) / (x[:, 0] + 1e-4); lum = x @ [.3, .59, .11]; sk = np.clip((lum - .12) / .1, 0, 1) * np.clip((sat - .12) / .1, 0, 1)
        g = (sk > .9) & (w > .9) & (face > .45) & (Y[:, 1] > .1); B = np.c_[np.ones(len(R)), R, R[:, 1] ** 2, R[:, 2] ** 2]; s = np.linalg.lstsq(B[g], np.log(lum[g]), rcond=None)[0]; fit = B @ s; fit = np.clip(fit, *np.percentile(fit[g], [1, 99])); x = x * np.exp(-.85 * (fit - np.median(fit[g])))[:, None]
        col.append((x, np.median(x[g], 0))); ref = np.median(lum[g]); bare = np.clip((lum / ref - .42) / .25, 0, 1); zone = np.clip((np.abs(Y[:, 0]) - np.interp(Y[:, 1], [.62, .7], [.245, -.03])) / .03, 0, 1) * (Y[:, 1] > .45); wt.append(w * (1 if who == 'kenji' else np.where(q[:, 8] > -.01, 1, (bare if k else 1 - (1 - bare) * zone) if who == 'charig' else 1 - np.clip(bil(pic[k][2], uv), 0, 1)) * (1 if k else 1 - np.clip((.12 - Y[:, 2]) / .08, 0, 1) * np.clip((.2 - Y[:, 1]) / .08, 0, 1))) * np.clip((face - (.25 if k else .42 if who == 'kenji' else .36)) / .36, .0, 1) ** 1.5 * (1 - np.clip(q[:, 7] * 2, 0, 1))); skin.append(sk)
    tone = col[0][1]; x1 = col[1][0] * (1 + (tone / col[1][1] - 1) * skin[1][:, None]); w0, w1 = wt
    if who != 'kenji':
        both = np.clip(np.minimum(w0, w1) / .15, 0, 1) * (skin[0] > .8) * (skin[1] > .8); rg = np.random.default_rng(4); at = np.where(both > .2)[0]; at = rg.choice(at, min(len(at), 3000), replace=False); node = rg.choice(np.where(hd)[0], 4000, replace=False); D2 = ((Y[node][:, None] - Y[at][None]) ** 2).sum(-1); K = np.exp(-D2 / .01) + .02 * np.exp(-D2 / .09) + 1e-5; K *= both[at]; lr = K @ np.clip(np.log((col[0][0][at] + .01) / (x1[at] + .01)), -.6, .6) / K.sum(1, keepdims=True)
        dn, jn = cKDTree(Y[node]).query(Y[hd], 8); wn = 1 / (dn + .004) ** 2; gain = np.zeros_like(x1); gain[hd] = (lr[jn] * wn[..., None]).sum(1) / wn.sum(1, keepdims=True); x1 = x1 * np.exp(gain * skin[1][:, None])
    w1 = w1 * (1 - .95 * np.clip((w0 - .05) / .4, 0, 1)); tot = w0 + w1; res = (col[0][0] * w0[:, None] + x1 * w1[:, None]) / (tot[:, None] + 1e-6); al = np.clip(tot / .3, 0, 1); al = al * al * (3 - 2 * al)
    # what no picture shows is carried over from its surroundings; the body keeps its own texture in the same tone
    body = base * tone / np.median(base[~hd], 0); img = A * tone / np.median(base[~hd], 0); know = np.zeros((size, size)); hair = np.median(col[1][0][(skin[1] < .05) & (w1 > .5) & (Y[:, 1] > .5)], 0); img[r, c] = np.where(hd[:, None], res, body); know[r, c] = np.where(hd, al, 1); L_ = res @ [.3, .59, .11]; u = np.clip((L_ - .07) / .05, 0, 1) * (np.clip((q[:, 8] - .02) / .05, 0, 1) if who == 'kenji' else np.clip(q[:, 8] / .012, 0, 1)); u = np.maximum(u, 1 - al); deep = np.clip((q[:, 8] - .03) / .04, 0, 1); ch = np.clip(((res[:, 0] - res[:, 2]) / (res[:, 0] + 1e-4) - .22) / .15, 0, 1); u = np.maximum(u, deep * np.maximum(ch, np.clip((L_ - .05) / .03, 0, 1))); bald = hd & (q[:, 8] > .0); grain = np.random.default_rng(3).normal(size=(bald.sum(), 1)) * .12 + 1; img[r[bald], c[bald]] = res[bald] * (1 - u[bald, None]) + hair * grain * u[bald, None]; know[r[bald], c[bald]] = 1
    sm = spread(img.astype(np.float32), know.astype(np.float32), None); a = np.clip(q[:, 3] / .5, 0, 1)[:, None]; out = A * tone / np.median(base[~hd], 0); out[r, c] = np.where(hd[:, None], sm[r, c] * a + body * (1 - a), body); ln = q[:, 7] > .5; ln &= cv2.dilate(hole_(who), np.ones((23, 23)))[np.clip(uv0[:, 1], 0, S - 1).astype(int), np.clip(uv0[:, 0], 0, S - 1).astype(int)] > 0; out[r[ln], c[ln]] = (.16, .035, .03) if who != 'kingger' else (.09, .03, .026)
    gut = np.zeros((size, size), np.float32); gut[r, c] = 1; out = np.where(gut[..., None] > 0, out, spread(out.astype(np.float32), gut, None)); M.a['tone'] = None; M.a.pop('tone'); return Image.fromarray((np.clip(out, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)), tone, hair


def hairline(who, v, rig, sp, eyes, head):
    """Hair or skin for every head vertex, read off both pictures; unseen places follow the spec's line. Positive = hair."""
    from cloth import smooth
    o, H = rig.face; cam = np.array(sp['land']['cam']); pic = crops(who); p = head.m.v; Y = (p - o) / H; n = head.m.n(); a = np.zeros(len(p)); b = np.zeros(len(p))
    for k in (0, 1):
        m = np.ones((len(p), 3))
        if k: m[:, 0] = np.where(p[:, 0] < 0, -1, 1)
        uv = proj(Y * m, cam[k], k); uv += pins(who, v, rig, cam[k], k, eyes)(uv); R = Ro.from_euler('yxz', cam[k][:3]).apply(n * m); face = R[:, 0] if k else R[:, 2]; w = bil(pic[k][1], uv) * np.clip((face - .3) / .3, 0, 1); x = bil(cv2.GaussianBlur(pic[k][0], (0, 0), 3), uv); lum = x @ [.3, .59, .11]; dark = np.clip(1 - (lum - .09) / .1, 0, 1) * (Y[:, 1] > .25); a += w * dark; b += w
    spec = np.clip(head.scalp(sp['hair'][1].get('line')) / .08 + .5, 0, 1); q = np.clip(b / .4, 0, 1); h = a / np.maximum(b, 1e-4) * q + spec * (1 - q); h = np.maximum(h, spec * (Y[:, 1] > .5)); h[(Y[:, 1] > .8) & (Y[:, 2] < .25)] = 1; brow = (np.abs(Y[:, 0]) < (.42 if who == 'kenji' else .27)) & (Y[:, 1] < .74) & (Y[:, 2] > .2); h[brow | head.ear] = 0; i = np.sign(p[:, 0]); mir = cKDTree(p).query(p * [-1, 1, 1])[1]; h = (h + h[mir]) / 2; h = smooth(h[:, None], head.m.t, 2 if who == 'kenji' else 5, .5)[:, 0]; return (h - .5) * .3


def hair_tone(who):
    """Typical colour of the hair in the side picture (linear)."""
    im, ok, _ = crops(who, False)[1]; l = im @ [.3, .59, .11]; yy = np.mgrid[:S, :S][0]; x = im[(ok > .9) & (l < .12) & (yy < 400)]; return np.percentile(x, 60, 0)


def sheet_mask(who, k):
    m = refs.masks(who)[k][0]; ys = np.where(m.any(1))[0]; y0 = ys[0]; hh = CROP[who] * (ys[-1] - y0); cx = np.where(m[int(y0 + hh * .45)])[0].mean()
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).transform((S, S), Image.EXTENT, (cx - hh * .5, y0 - hh * .02, cx + hh * .5, y0 + hh * .98), Image.BILINEAR)) > 127


def volume(who, v, rig, sp, head, f, inset=.012):
    """How far the hair stands off the scalp (vector per body vertex), solved so its outline follows the sheet's in both pictures."""
    from cloth import smooth
    o, H = rig.face; cam = np.array(sp['land']['cam']); p, t = head.m.v, head.m.t; nn = smooth(head.m.n(), t, 8); nn /= np.linalg.norm(nn, axis=1, keepdims=True); ramp = np.clip(f / .07, 0, 1) ** .6; hs = f > .01; off = np.full(len(p), .03); rays = []
    for k in (0, 1):
        m = sheet_mask(who, k); im = crops(who, False)[k][0] @ [.3, .59, .11]; c = proj((head.c[None] - o) / H, cam[k], k)[0]
        for a in np.radians(np.arange(-60, 241, 5)):
            q = c + np.outer(np.arange(0, 620.), [np.cos(a), -np.sin(a)]); i = np.round(q).astype(int); ins = ((i >= 0) & (i < S)).all(1); n = len(i) if ins.all() else np.argmin(ins); x = m[i[:n, 1], i[:n, 0]]; r = n if x.all() else np.argmin(x)
            if r > n - 3 or r < 60: continue
            e = i[max(0, r - 26):r - 7]
            if im[e[:, 1], e[:, 0]].max() < .13: rays.append((k, a, r, *c))
    for it in range(14):
        x = p + nn * (off * ramp)[:, None] * H; P, res = [], []
        for k in (0, 1):
            q = proj((x - o) / H, cam[k], k)
            for k_, a, r, cx, cy in rays:
                if k_ != k: continue
                d = q - [cx, cy]; rr = d @ [np.cos(a), -np.sin(a)]; lat = np.abs(d @ [np.sin(a), np.cos(a)]); j = np.where((lat < 14) & (rr > 0))[0]
                if not len(j): continue
                j = j[rr[j].argmax()]
                if not hs[j]: continue
                P += [p[j], p[j] * [-1, 1, 1]]; res += [(r - rr[j]) / cam[k][3] - inset] * 2
        P, res = np.array(P), np.array(res); K = np.exp(-(((p[:, None] - P[None]) / (.17 * H)) ** 2).sum(-1)); off = np.clip(off + .7 * (K @ res) / (K.sum(1) + .15), 0, .5); off = smooth(off[:, None], t, 2, .5)[:, 0]
    print(who, 'hair outline, head heights off', round(float(np.abs(res).mean()), 3), 'rays', len(res), 'lift', np.round(np.percentile(off[hs], [5, 50, 95]), 3)); L = np.zeros((mh.NB, 3)); L[head.m.a['id'].astype(int)] = nn * (off * ramp)[:, None] * H; return L


def cap(M, f, head, sp, tone, lift=None):
    """The sheet's own hair on a shell a little above the scalp."""
    from cloth import Mesh, clip, smooth
    F = np.full(mh.NB, -1.); ids = M.a['id'].astype(int); F[head.m.a['id'].astype(int)] = f; f = F[ids]; kw = sp['hair'][1]; H = head.h; c = clip(Mesh(M.v, M.t, {'W': M.a['W'], 'uv': M.a['uv'], 'nrm': M.a['nrm'], 'f': f, 'up': lift[ids] if lift is not None else np.zeros((len(M.v), 3))}), f - .005)
    if lift is None: h = ((c.v[:, 1] - head.chin) / H); L = kw['length'] * kw.get('sidelen', .6); L = L + (kw.get('top', kw['length']) - L) * np.clip((h - .55) / .3, 0, 1); c.v = c.v + c.a['nrm'] * (np.clip(c.a['f'] / .12, 0, 1) ** .7 * kw.get('cap', .35) * L * H + .0015)[:, None]; n = c.a['nrm']
    else:
        c.v = c.v + c.a['up'] + c.a['nrm'] * .0012; _, g = np.unique(np.round(c.v, 5), axis=0, return_inverse=True); g = g.ravel(); n = np.zeros((g.max() + 1, 3)); np.add.at(n, g, c.n()); n = n[g]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    c.a = {'W': c.a['W'], 'uv': c.a['uv'], 'nrm': n, 'col': np.ones((len(c.v), 3)), 'rough': np.full(len(c.v), .8)}; return c


TONGUE = [(300, 400, 470), (320, 392, 482), (345, 386, 515), (370, 382, 540), (400, 380, 562), (440, 383, 571), (480, 388, 579), (520, 392, 586), (570, 402, 588), (620, 425, 576), (660, 462, 558), (680, 492, 538)]
def tongue_tile(im):
    """Charig's tongue unrolled into the atlas' free strip: root to tip along x, left to right down."""
    size = im.size[0]; pic = (np.clip(crops('charig', False)[0][0], 0, 1) ** (1 / 2.2) * 255).astype(np.uint8); W, h = 740, TILE; T = np.array(TONGUE, float); y = np.interp(np.linspace(0, 1, W), np.linspace(0, 1, 40), np.linspace(T[1, 0], T[-2, 0], 40)); a = np.interp(y, T[:, 0], T[:, 1]) + 7; b = np.interp(y, T[:, 0], T[:, 2]) - 7; u = np.linspace(0, 1, h)[:, None]; mx = (a + (b - a) * u).astype(np.float32); my = np.repeat(y[None], h, 0).astype(np.float32); t = cv2.remap(pic, mx, my, cv2.INTER_CUBIC); A = np.asarray(im).copy(); y0 = size - h - 30; x0 = size - 24 - W - 6; A[y0 - 3:y0 + h + 3, x0 - 3:x0 + W + 3] = cv2.copyMakeBorder(t, 3, 3, 3, 3, cv2.BORDER_REPLICATE); return Image.fromarray(A)


def tongue_uv(t, across, size=2048): return np.stack([(size - 24 - 746 + np.clip(t, 0, 1) * 739) / size, 1 - (size - TILE - 30 + np.clip(across, 0, 1) * (TILE - 1)) / size], 1)


TILE = 250
def tiles(im, who, sp, v, rig, eyes, full):
    """Eyes and teeth cut from the picture: eyeballs and a curved plate behind the lips, textured from tiles in the atlas' free strip."""
    from cloth import Mesh
    import face as Fc
    cam = np.array(sp['land']['cam'])[0]; o, H = rig.face; size = im.size[0]; pic = crops(who, False)[0][0]; f = pins(who, v, rig, cam, 0, eyes); out = []; x0 = size - 24 - 3 * (TILE + 6); y0 = size - TILE - 30; n = len(rig.names)
    for i, nm in enumerate(('eyeR', 'eyeL', 'mouth')):
        if nm not in OPEN[who]: continue
        C = np.array([OPEN[who][nm][0], *OPEN[who][nm][1], OPEN[who][nm][2], *OPEN[who][nm][3][::-1]], float); c = (C.min(0) + C.max(0)) / 2; h = (C[:, 0].max() - C[:, 0].min()) * (.62 if nm == 'mouth' else .66); k = TILE / (2 * h); g = np.stack(np.meshgrid((np.arange(TILE) + .5) / k + c[0] - h, (np.arange(TILE) + .5) / k + c[1] - h), -1).reshape(-1, 2); t = bil(pic, g).reshape(TILE, TILE, 3)
        m = np.zeros((TILE, TILE), np.uint8); cv2.fillPoly(m, [np.round((C - c + h) * k * 16).astype(np.int32)], 1, cv2.LINE_8, 4); m = cv2.erode(m, np.ones((3, 3)), iterations=2 if nm != 'mouth' else 1); t = spread(t.astype(np.float32), m.astype(np.float32), None); s = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)[..., None]
        if nm == 'mouth': yy = np.mgrid[:TILE, :TILE][0]; d = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)[..., None]; dark = np.array([.04, .008, .008]); low = (yy > (c[1] - c[1] + h) * k)[..., None]; t = np.where(low, t * np.exp(-(d / 14) ** 2) + dark * (1 - np.exp(-(d / 14) ** 2)), t * np.exp(-d / 40) + dark * (1 - np.exp(-d / 40)))
        if nm != 'mouth' and who == 'kingger': d = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)[..., None]; t = t * (.25 + .75 * np.exp(-d / 9))
        X = x0 + i * (TILE + 6); A = np.asarray(im).copy(); pad = cv2.copyMakeBorder((np.clip(t, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8), 3, 3, 3, 3, cv2.BORDER_REPLICATE); A[y0 - 3:y0 + TILE + 3, X - 3:X + TILE + 3] = pad; im = Image.fromarray(A)
        def uv(p): a = proj((p - o) / H, cam, 0); a = a + f(a); a = np.clip((a - c + h) * k, 0, TILE); return np.stack([(X + a[:, 0]) / size, 1 - (y0 + a[:, 1]) / size], 1)
        if nm != 'mouth':
            s_ = (eyes[0][:, 0] > 0) == (nm == 'eyeL'); ix = np.cumsum(s_) - 1; t_ = eyes[1][s_[eyes[1]].all(1)]; m_ = Mesh(eyes[0][s_], ix[t_]); w = np.zeros((len(m_.v), n)); w[:, rig.names.index(nm)] = 1; m_.a = {'W': w, 'uv': uv(m_.v), 'col': np.ones((len(m_.v), 3)), 'rough': np.full(len(m_.v), .12)}
        else:
            # depth just behind the lips, curving back like a row of teeth
            rim = openings(v, rig, cam, eyes, ['mouth']).get('mouth'); q = rim[1]; cx, cy = 0., q[:, 1].mean(); hw = np.abs(q[:, 0]).max(); zz = np.median(q[:, 2][np.abs(q[:, 0]) < .5 * hw]) - .022; gx, gy = np.meshgrid(np.linspace(-1.12, 1.12, 21), np.linspace(-1, 1, 9)); hh = (q[:, 1].max() - q[:, 1].min()) * .5 + .05; z = zz - .9 * (gx * hw) ** 2 / max(hw, .05) * .55; P = np.stack([gx * hw, cy + gy * hh, z], -1).reshape(-1, 3) * H + o; a = np.arange(21 * 9).reshape(9, 21); a, b, d, e = a[:-1, :-1].ravel(), a[:-1, 1:].ravel(), a[1:, 1:].ravel(), a[1:, :-1].ravel(); m_ = Mesh(P, np.r_[np.stack([a, b, d], 1), np.stack([a, d, e], 1)]); w = np.zeros((len(P), n)); w[:, rig.names.index('head')] = 1; m_.a = {'W': w, 'uv': uv(P), 'col': np.ones((len(P), 3)), 'rough': np.full(len(P), .35)}
            # the plate never comes in front of the face, lips shut or talking
            if full is not None and who != 'kenji':
                bt = raster.quads(mh.group('body')[0]); bt = bt[~inside()]; out_ = np.zeros(mh.NB, bool); out_[bt] = True
                for pose in (v[:mh.NB], v[:mh.NB] + full[:mh.NB]):
                    Yp = (pose - o) / H; nn = raster.normals(pose, bt); g = np.where(out_ & (nn[:, 2] > .15) & (Yp[:, 2] > zz - .09) & (np.abs(Yp[:, 1] - cy) < .3))[0]; d_, j_ = cKDTree(Yp[g, :2]).query((m_.v[:, :2] - o[:2]) / H, 5)
                    lim = Yp[g][j_][..., 2].min(1) - .012; near = d_[:, 0] < .03; zc = (m_.v[:, 2] - o[2]) / H; m_.v[:, 2] = np.where(near, np.minimum(zc, lim), zc) * H + o[2]
            if m_.n()[:, 2].mean() < 0: m_.flip()
        out.append(m_)
    return im, out
