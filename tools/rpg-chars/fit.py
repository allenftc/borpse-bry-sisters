#!/usr/bin/env python3
"""Solves body proportions so the joints and silhouettes land on the reference sheets' measurements. Writes fitted.json: python3 fit.py [who...]"""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
import mh
ptp = lambda a: float(a.max() - a.min()) if len(a) else .5  # empty slices count as badly off
from build_body import make
HERE = os.path.dirname(os.path.abspath(__file__))
# Fractions of total height (hair included), read off the sheets: skull top, chin, eyes; head width/depth; shoulder joint height and outer half width; fingertip height with
# hanging arms; crotch; then body half widths [(height, half width)] and depths [(height, depth)], without cloth thickness.
T = {
    'kenji': dict(ft=0.145, top=.955, chin=.585, eye=.742, hw=.3, hd=.31, sh=.49, so=0.185, tip=.235, cr=.21, wid=[(.33, .15), (.25, .15)], dep=[(.34, .265), (.46, .19), (.24, .24)], arm=(0.088, 0.08), leg=(0.125, 0.1), nk=0.085),
    'allen': dict(ft=0.155, top=.965, chin=.745, eye=.855, hw=.168, hd=.195, sh=.645, so=0.15, tip=.325, cr=.3, wid=[(.5, .128), (.38, .124)], dep=[(.48, .215), (.6, .17), (.38, .19)], arm=(0.082, 0.07), leg=(0.132, 0.105), nk=0.062),
    'kingger': dict(ft=0.14, top=.965, chin=.818, eye=.905, hw=.104, hd=.132, sh=.758, so=0.122, tip=.39, cr=.43, wid=[(.65, .085), (.5, .082)], dep=[(.65, .118), (.72, .115), (.5, .12)], arm=(0.045, 0.036), leg=(0.085, 0.064), nk=0.034),
    'rickley': dict(ft=0.15, top=.965, chin=.805, eye=.88, hw=.126, hd=.153, sh=.738, so=0.122, tip=.385, cr=.405, wid=[(.6, .09), (.48, .092)], dep=[(.6, .135), (.7, .12), (.48, .135)], arm=(0.05, 0.038), leg=(0.1, 0.078), nk=0.04),
    'charig': dict(ft=0.14, top=.935, chin=.79, eye=.895, hw=.106, hd=.14, sh=.72, so=0.13, tip=.36, cr=.42, wid=[(.6, .092), (.48, .088)], dep=[(.58, .17), (.7, .15), (.48, .15)], arm=(0.055, 0.045), leg=(0.105, 0.075), nk=0.045)}
P = ['neckT', 'hx', 'hy', 'hz', 'neck', 'torso', 'hipL', 'hipW', 'hipD', 'belW', 'belD', 'cheW', 'cheD', 'clav', 'armL', 'armT', 'foreT', 'legL', 'thiT', 'shiT', 'hand', 'foot']


def warpof(x):
    s = dict(zip(P, np.exp(x))); w = dict(head=(s['hy'], s['hx'], s['hz']), neck=(s['neck'], s['neckT'], s['neckT']), hips=(s['hipL'], s['hipW'], s['hipD']), spine=(s['torso'], s['belW'], s['belD']), spine2=(s['torso'], (s['belW'] * s['cheW']) ** .5, (s['belD'] * s['cheD']) ** .5), chest=(s['torso'], s['cheW'], s['cheD']))
    for L in 'LR': w |= {'clav' + L: (s['clav'], s['cheD'], s['cheD']), 'arm' + L: (s['armL'], s['armT'], s['armT']), 'fore' + L: (s['armL'], (s['armT'] * s['foreT']) ** .5,) * 1 + ((s['armT'] * s['foreT']) ** .5,), 'twist' + L: (s['armL'], s['foreT'], s['foreT']), 'hand' + L: s['hand'], 'thigh' + L: (s['legL'], s['thiT'], s['thiT']), 'shin' + L: (s['legL'], s['shiT'], s['shiT']), 'foot' + L: s['foot']}
    return {k: np.round(v, 4).tolist() for k, v in w.items()}


def solve(who, spec):
    t = T[who]; ARM = [i for i, n in enumerate(mh.BONES and [b[0] if isinstance(b, (tuple, list)) else b for b in mh.BONES]) if n[:3] in ('arm', 'for', 'twi', 'han', 'thu', 'ind', 'fin')]; chin_i = mh.tb('chin/chin-height-incr')[0]; best = {}
    def f(x):
        sp = {**spec, 'warp': warpof(x), 'height': t['top']}; v, W, rig = make(sp); b = v[:mh.NB]; w = W[:mh.NB]; J = {n: rig.J[i] for i, n in enumerate(rig.names)}; arm = w[:, ARM].sum(1); hd = w[:, rig.names.index('head')] > .95; h = b[hd]; r = {}
        ear = np.zeros(mh.NB, bool); ear[mh.tb('ears/l-ear-scale-incr')[0]] = ear[mh.tb('ears/r-ear-scale-incr')[0]] = True; he = b[hd & ~ear]; body = b[(arm < .25) & ~hd]
        slab = lambda y: body[np.abs(body[:, 1] - y) < .012]; r['chin'] = b[chin_i, 1].min() - t['chin']; r['eye'] = (J['eyeL'][1] - t['eye']) * 1.; r['hw'] = ptp(he[:, 0]) - t['hw']; r['hd'] = ptp(he[np.abs(he[:, 1] - t['eye']) < .05][:, 2]) - t['hd']
        r['sh'] = J['armL'][1] - t['sh']; i = rig.names.index('armL'); near = (w[:, i] > .5) & (np.abs(b[:, 1] - J['armL'][1]) < .03); r['so'] = (b[near, 0].max() - t['so']) if near.any() else 0
        hand = b[w[:, rig.names.index('handL')] + w[:, rig.names.index('fingBL')] > .6]; L = np.linalg.norm(hand - J['armL'], axis=1).max(); r['tip'] = t['sh'] - L * .99 - t['tip']
        cr = b[(np.abs(b[:, 0]) < .004) & (w[:, rig.names.index('hips')] > .2)][:, 1].min(); r['cr'] = cr - t['cr']
        for k, (y, q) in enumerate(t['wid']): s = slab(y); r[f'w{k}'] = (ptp(s[:, 0]) / 2 - q) if len(s) else 0
        for k, (y, q) in enumerate(t['dep']): s = slab(y); r[f'd{k}'] = (ptp(s[:, 2]) - q) if len(s) else 0
        nk = b[(w[:, rig.names.index('neck')] > .5) & (arm < .1)]; c = nk[np.abs(nk[:, 1] - (J['neck'][1] * .4 + J['head'][1] * .6)) < .012]; r['nk'] = ptp(c[:, 0]) / 2 - t['nk'] if len(c) > 3 else 0
        def girth(bn, c, tt): a, e = J[bn], J[c]; m = (w[:, rig.names.index(bn)] > .6); p = b[m] - a; d = (e - a) / np.linalg.norm(e - a); s = p @ d; k = np.abs(s - .5 * np.linalg.norm(e - a)) < .02; return 2 * np.linalg.norm(p - s[:, None] * d, axis=1)[k].max() - tt if k.any() else 0
        fo = b[w[:, [rig.names.index('footL'), rig.names.index('toeL')]].sum(1) > .5]; r['foot'] = ptp(fo[:, 2]) - t['ft']; r['sh'] *= 2
        r['aT'] = girth('armL', 'foreL', t['arm'][0]); r['fT'] = girth('foreL', 'twistL', t['arm'][1]); r['tT'] = girth('thighL', 'shinL', t['leg'][0]); r['sT'] = girth('shinL', 'footL', t['leg'][1]); best.update(r); return np.r_[np.array(list(r.values())), (.008 * x), .03 * (x[2] - (x[1] + x[3]) / 2)]
    x0 = np.zeros(len(P)); x0[1:4] = np.log(1.7) if who == 'kenji' else 0; x0[5] = -.3 * (who == 'kenji'); x0[P.index('legL')] = -.4 * (who == 'kenji'); s = least_squares(lambda y: f(y - 1), 1 + x0, diff_step=.03, max_nfev=25); s.x = s.x - 1; f(s.x); print(who, 'residuals %', {k: round(float(v) * 100, 1) for k, v in best.items() if abs(v) > .004}); return warpof(s.x)


def profiles(who):
    """Silhouette curves from the sheets, in fractions of total height: depth front/back (side views), leg edges and the slope of the shoulders (back view)."""
    import refs
    t = T[who]; M = refs.masks(who); ys = np.arange(.07, t['sh'] + .06, .02); out = {'y': ys.round(3).tolist()}; zf, zb = [], []
    for vi, sg in ((1, -1), (3, 1)):
        m = M[vi][0]; r = np.where(m.any(1))[0]; y0, h = r[-1], r[-1] - r[0]; f, b = [], []
        for y in ys:
            x = np.where(m[int(y0 - y * h)])[0]; lo, hi = x[0] / h, x[-1] / h; f.append(max(lo * sg, hi * sg)); b.append(min(lo * sg, hi * sg))
        f, b = np.array(f), np.array(b); k = (ys > t['cr'] + .12) & (ys < t['sh'] - .08); c = ((f + b) / 2)[k].mean(); f -= c; b -= c
        if who == 'kenji': q = (ys > .24) & (ys < .4); b[q] = np.interp(ys[q], ys[~q], b[~q])  # without the tail
        if who == 'charig': q = ys > .57; f[q] = np.interp(ys[q], [.57, ys[-1]], [f[~q][-1], f[~q][-1] - .03])  # without the tongue
        zf.append(f); zb.append(b)
    sm = lambda a: np.convolve(np.pad(a, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid').round(4).tolist()
    out['zf'], out['zb'] = sm(np.mean(zf, 0)), sm(np.mean(zb, 0)); m = M[2][0]; r = np.where(m.any(1))[0]; y0, h = r[-1], r[-1] - r[0]; yl = np.arange(.1, min(t['cr'] - .03, t['tip'] - .03), .02); xo, xi = [], []; cx = np.mean([np.where(m[int(y0 - y * h)])[0][[0, -1]].mean() for y in np.arange(t['cr'], t['sh'], .03)])
    for y in yl:
        x = np.where(m[int(y0 - y * h)])[0]; g = np.diff(x); xo.append((x[-1] - x[0]) / 2 / h); xi.append(g.max() / 2 / h if g.max() > 3 else .004)
    out['yl'], out['xo'], out['xi'] = yl.round(3).tolist(), sm(np.array(xo)), sm(np.array(xi)); xs = np.linspace(t['nk'] * 1.3, t['so'], 8); top = []
    for x in xs: top.append(np.mean([(y0 - np.where(m[:, int(cx + sg * x * h)] & (np.arange(len(m)) > y0 - (t['chin'] + .02) * h))[0][0]) / h for sg in (1, -1)]))
    out['sx'], out['sy'] = xs.round(4).tolist(), np.round(top, 4).tolist(); return out


if __name__ == '__main__':
    p = HERE + '/fitted.json'; F = json.load(open(p)) if os.path.exists(p) else {}; q = HERE + '/profiles.json'; G = json.load(open(q)) if os.path.exists(q) else {}; os.environ['RPG_CHARS_FIT'] = '0'
    from specs import CHARS
    for w in sys.argv[1:] or T: F[w] = solve(w, {**CHARS[w], 'prof': None}); G[w] = profiles(w)
    json.dump(F, open(p, 'w'), indent=0); json.dump(G, open(q, 'w'))
