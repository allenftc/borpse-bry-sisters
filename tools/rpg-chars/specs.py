"""Who everybody is: body morphs, proportions, face, hair and wardrobe. Hero numbers come from refs.py measurements."""
import numpy as np
import mh, outfits as O, face as Fc, hair as Hr
from cloth import *
from wardrobe import rgb
from parts import *
AS, EU, AF = {'asian': 1}, {'caucasian': 1}, {'african': 1}
U = 'expression/units/'
BLACK = (.0085, .0078, .008)
def both(d): return {k + s: v for k, v in d.items() for s in 'LR'}
CHARS = {}


def pig(d, rig, head, v, W, mor, tone, corner):
    """Snout, ears and tail on their own little bones."""
    u = d.u; n = len(rig.names); hi = rig.names.index('head'); b = v[:mh.NB]; i, t = mh.tb('nose/nose-point-up'); w = np.linalg.norm(t, axis=1); tip = (b[i[i < mh.NB]] * w[i < mh.NB][:, None]).sum(0) / w[i < mh.NB].sum(); z = b[np.hypot(b[:, 0], b[:, 1] - tip[1]) < .01 * u][:, 2].max(); out = []
    pink = np.array([.86, .42, .36]); r = .086 * head.h; M, c = Fc.snout(rig, np.array([0, tip[1] + .004 * u, z + .004 * u]), r, None); wv = np.zeros(n); wv[hi] = 1; M.a = Fc.plain(len(M.v), corner, wv, pink / tone); M.a['col'] *= c[:, None]; M.a['rough'] = np.full(len(M.v), .38); out.append((M, 'skin'))
    for sg, L in ((1, 'L'), (-1, 'R')):
        m, ins = Fc.pig_ear(.2 * head.h, sg); el = np.radians(31); p = head.c + np.array([np.cos(el) * head.xr * .93 * sg, head.h * .29, -.02 * head.h]); y = np.array([.5 * sg, .86, -.05]); y /= np.linalg.norm(y); zz = np.array([.5 * sg, -.05, .85]); zz -= y * (zz @ y); zz /= np.linalg.norm(zz); x = np.cross(y, zz); k = rig.add('ear' + L, 'head', p); n = len(rig.names); wv = np.zeros(n); wv[k] = 1
        q = place(m, p, x, y, zz, wv); col = np.where(ins[:, None] < .5, np.array([.8, .36, .32]), np.array([.88, .5, .43])); q.a = Fc.plain(len(q.v), corner, wv, (1, 1, 1)); q.a['col'] = col / tone; q.a['rough'] = np.full(len(q.v), .6); out.append((q, 'skin'))
    J = d.J; base = np.array([0, J['hips'][1] + .0 * u, 0]); s = Surface(*d.parts[:1]); p, nn, WW = s.ray([base + [0, 0, -.8]], [0, 0, 1.], -.004 * u); P, rad = Fc.tail(p[0], .085 * u); k = rig.add('tail', 'hips', p[0]); wv = np.zeros(len(rig.names)); wv[k] = 1; t = tube(P, rad, wv[None].repeat(len(P), 0), 9); t.a = Fc.plain(len(t.v), corner, wv, pink * .95 / tone); t.a['rough'] = np.full(len(t.v), .45); out.append((t, 'skin')); return out


def glasses(d, rig, head, v, W, mor, tone, corner):
    u = d.u; w = d.w('head'); J = [rig.J[rig.names.index('eye' + L)] for L in 'LR']; y = (J[0][1] + J[1][1]) / 2 - .002 * u; b = v[:mh.NB]; nose = b[(np.abs(b[:, 0]) < .006 * u) & (np.abs(b[:, 1] - y) < .006 * u)][:, 2].max(); z = max(nose + .004 * u, J[0][2] + .022 * u); ex = abs(J[0][0]); hw, hh = .84 * ex, .47 * ex; ear = np.abs(b[mh.tb('ears/l-ear-scale-incr')[0]]); ex_, ez = ear[:, 0].max() * .93, b[mh.tb('ears/l-ear-scale-incr')[0], 2].mean(); ey = y + .004 * u
    for sg in (1, -1):
        c = np.array([sg * ex * 1.08, y - .002 * u, z]); a = np.linspace(0, 2 * np.pi, 33); e = .42; P = c + np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e * hw, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e * hh, -np.abs(np.cos(a)) * 0 - .12 * (np.cos(a) * hw * sg + hw) * .5], 1); d.add(tube(P, .001 * u, np.tile(w, (33, 1)), 6, cap=False), 'metal', '#3a3c42', metal=.7, rough=.35)
        up = P[(np.sin(a) > -.02)]; d.add(tube(up + [0, .0006 * u, 0], .0016 * u, np.tile(w, (len(up), 1)), 7), 'plain', '#101114', rough=.3); h = c + np.array([sg * hw, hh * .45, -.12 * hw]); T = np.array([h, [sg * (ex_ * .97), h[1], h[2] - .014 * u], [sg * ex_, ey, ez], [sg * ex_ * .985, ey - .022 * u, ez - .016 * u]]); d.add(tube(T, .0014 * u, np.tile(w, (4, 1)), 7), 'plain', '#101114', rough=.3)
    a = np.linspace(-1, 1, 9); d.add(tube(np.stack([a * (ex * 1.08 - hw), y + hh * .35 + .003 * u * (1 - a * a), z + .002 * u * (1 - a * a)], 1), .0015 * u, np.tile(w, (9, 1)), 6), 'metal', '#3a3c42', metal=.7, rough=.35); return []


def wheat(d, rig, head, v, W, mor, tone, corner):
    u = d.u; w = d.w('head'); b = v[:mh.NB]; i = mh.tb('mouth/mouth-lowerlip-volume-incr')[0]; i = i[i < mh.NB]; m = b[i]; c = np.array([-.008 * u * -1, m[:, 1].max() + .002 * u, m[:, 2].max() - .008 * u]); dr = np.array([.28, -.72, .62]); dr /= np.linalg.norm(dr); t = np.linspace(0, 1, 8); d.add(tube(c + dr * (t * .035 * u)[:, None], .0017 * u, np.tile(w, (8, 1)), 6), 'plain', '#b98a35', rough=.6); a, e = np.cross(dr, [1, 0, 0]), np.cross(dr, [0, 1, .3]); a /= np.linalg.norm(a); e /= np.linalg.norm(e); g = lathe([(.0001, 0), (.0034, .003), (.0046, .0075), (.0034, .013), (.0001, .0175)], 8); g.v *= u
    for k in range(20):
        q = k * 2.4; o = a * np.cos(q) + e * np.sin(q); y = dr * .9 + o * .5; y /= np.linalg.norm(y); x = np.cross(y, o); x /= np.linalg.norm(x); p = c + dr * (.022 + .0029 * k) * u + o * .0036 * u * (1 - k / 32); d.add(place(g, p, x, y, np.cross(x, y), w), 'plain', '#c99738' if k % 3 else '#a87424', rough=.6); d.add(tube(np.array([p + y * .012 * u, p + y * .03 * u + dr * .012 * u]), np.array([.0006, .0002]) * u, np.tile(w, (2, 1)), 4, cap=False), 'plain', '#d8ac52', rough=.6)
    return []


def curse_tongue(d, rig, head, v, W, mor, tone, corner):
    """The colossal tongue: folded away to nothing at rest, unrolled by the 'curse' morph."""
    u = d.u; H = head.h; k = rig.add('tongue', 'head', head.c); n = len(rig.names); hi = np.zeros(n); hi[k] = 1; vv = mor['curse'][:mh.NB]; i = mh.tb('mouth/mouth-lowerlip-volume-incr')[0]; i = i[i < mh.NB]; lip = vv[i]; ly = lip[:, 1].mean(); lz = lip[:, 2].max(); t = np.linspace(0, 1, 34); S = 26
    path = np.array([[0, ly + .2 * H, lz - .5 * H], [0, ly + .3 * H, lz - .2 * H], [.02 * H, ly + .3 * H, lz + .04 * H], [.05 * H, ly + .18 * H, lz + .24 * H], [.09 * H, ly - .2 * H, lz + .36 * H], [.11 * H, ly - .58 * H, lz + .34 * H], [.12 * H, ly - .84 * H, lz + .27 * H]]); from scipy.interpolate import CubicSpline; s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; P = CubicSpline(s0 / s0[-1], path)(t); tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); x = np.array([1., 0, 0]); w = np.interp(t, [0, .22, .4, .6, .78, .92, .98, 1], [.15, .2, .28, .36, .37, .26, .12, .02]) * H; th = np.interp(t, [0, .22, .5, .75, .93, 1], [.08, .12, .2, .2, .12, .015]) * H; V, C = [], []
    for j in range(34):
        nn = np.cross(x, tg[j]); nn /= np.linalg.norm(nn); nn = nn if nn[2] > 0 or j < 12 and nn[1] > 0 else -nn
        for q in range(S): a = 2 * np.pi * q / S; c, s = np.cos(a), np.sin(a); gv = -.3 * np.exp(-(c / .16) ** 2) * (s > 0) * np.clip(1.1 - t[j], 0, 1); V.append(P[j] + x * np.sign(c) * abs(c) ** .8 * w[j] + nn * (np.sign(s) * abs(s) ** .8 + gv) * th[j]); C.append(np.array([.56, .14, .14]) * (1 + .25 * (s > 0)) * (1 - .45 * np.exp(-(c / .09) ** 2) * (s > .2)) * (.6 + .4 * min(1, t[j] * 2.5)))
    V = np.array(V); T = [[a, b, c] for j in range(33) for q in range(S) for a, b, c in ((j * S + q, j * S + (q + 1) % S, (j + 1) * S + (q + 1) % S), (j * S + q, (j + 1) * S + (q + 1) % S, (j + 1) * S + q))]; M = Mesh(V, T, {})
    if np.einsum('ij,ij->i', M.n(), V - np.repeat(P, S, 0)).sum() < 0: M.flip()
    rng = np.random.default_rng(1); nb = M.n(); M.a = {'W': np.tile(hi, (len(V), 1)), 'uv': np.tile([.985, 1 - .985], (len(V), 1)), 'nrm': nb, 'col': np.array(C) * (1 + .12 * rng.normal(size=(len(V), 1))), 'ao': np.ones(len(V)), 'rough': np.full(len(V), .2)}; rest = np.tile([0, ly + .22 * H, lz - .3 * H], (len(V), 1)) * 1.; M.morph = {'curse': V - rest}; M.v = rest.copy(); M.v += (V - V.mean(0)) * 1e-4; M.morph['curse'] = V - M.v; return [(M, 'detail')]


def phone_eye(d, rig, head, v, W, mor, tone, corner): return []


CHARS['kenji'] = dict(
    soft=14, macro=dict(age=5.5, weight=.95, muscle=.45, race=AS), top=.955, height=1.1, unit=.85, armdown=62, stance=.05, legfwd=.07,
    warp=dict(head=1.72, neck=(.42, 1.2, 1.2), hips=(1, 1.1, 1.2), spine=(.92, 1.2, 1.36), spine2=(.92, 1.08, 1.12), chest=(.9, .9, .95), **both(dict(clav=(.92, 1, 1), arm=(.84, 1.1, 1.1), fore=(.84, 1.08, 1.08), twist=(.84, 1.08, 1.08), hand=1.08, thigh=(.64, 1.12, 1.12), shin=(.66, 1.15, 1.15), foot=1.12))),
    shape=dict(head=[(.95, .25, .16, .05), (.25, .22, .05, 0)]),
    morph={'cheek/~-cheek-volume-incr': .7, 'head/head-fat-incr': .15, 'head/head-round': .7, 'nose/nose-scale-depth-decr': 1, 'nose/nose-volume-decr': .8, 'stomach/stomach-pregnant-incr': .25, 'head/head-scale-vert-decr': .25,
           'chin/chin-prominent-decr': .3, 'forehead/forehead-scale-vert-incr': .3, U + 'asian/mouth-corner-puller': .8, U + 'asian/mouth-open': .3, U + 'asian/mouth-elevation': .6, U + 'asian/eye-~-slit': .4, U + 'asian/eye-~-closure': .12, 'mouth/mouth-scale-horiz-incr': .15, 'eyebrows/eyebrows-trans-up': .5, 'eyes/~-eye-scale-incr': .25},
    skin=dict(tex='young_asian_female_bare', tone=(.91, .67, .53), blur=1.2, contrast=.75, size=2048), face=dict(brow=('008', 1), blush=.38, browcol=(.05, .03, .022), lash=0, browup=.03, browtilt=-.07, browt=.02, teeth=-.045),
    hair=('short', dict(length=0.12, top=0.17, width=0.06, n=1700, col=BLACK, spike=0.7, cap=.28, seed=5, sidelen=.75, line=[(0, 0.8), (28, 0.795), (44, 0.76), (56, .69), (66, .6), (75, .5), (84, .5), (98, .46), (112, .36), (126, .22), (142, .16), (180, .14)])), dress=O.kenji, after=[pig])
CHARS['allen'] = dict(
    soft=10, macro=dict(age=7.5, weight=.95, muscle=.5, race=AS), top=.965, height=1.275, unit=.95, armdown=60, stance=.14, legfwd=.1,
    warp=dict(head=1.24, neck=(.5, 1.15, 1.15), hips=(1, 1.16, 1.16), spine=(1, 1.26, 1.25), spine2=(1, 1.2, 1.15), chest=(1, 1.1, 1.08), **both(dict(arm=(.88, 1.2, 1.2), fore=(.86, 1.2, 1.2), twist=(.86, 1.2, 1.2), hand=1.12, thigh=(.8, 1.2, 1.2), shin=(.82, 1.25, 1.25), foot=1.1))),
    shape=dict(head=[(.85, .25, .05, 0), (.2, .25, .05, 0)]),
    morph={'cheek/~-cheek-volume-incr': .45, 'head/head-fat-incr': .1, 'neck/neck-double-incr': .1, 'nose/nose-width3-incr': .35, 'nose/nose-scale-vert-decr': .3, 'mouth/mouth-upperlip-volume-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .4, 'eyes/~-eye-height2-decr': .3, U + 'asian/mouth-open': .15, U + 'asian/mouth-corner-puller': .35, 'nose/nose-scale-depth-decr': .5, 'head/head-rectangular': .5, 'mouth/mouth-scale-horiz-decr': .2},
    skin=dict(tex='young_asian_male_bare', tone=(.85, .635, .505), blur=.8, contrast=.85, size=2048), face=dict(brow=('008', 1), blush=.2, browcol=(.05, .034, .028), lash=0, browup=.015, browtilt=-.07, teeth=.03),
    hair=('short', dict(length=.05, top=0.1, width=.045, n=1700, col=BLACK, spike=1.0, cap=.4, seed=6, sidelen=.6, line=[(0, 0.8), (28, 0.795), (44, 0.765), (56, .69), (66, .6), (75, .5), (84, .5), (98, .46), (112, .36), (126, .22), (142, .16), (180, .14)])), dress=O.allen)
CHARS['kebabking'] = {**CHARS['allen'], 'dress': O.kebabking}
CHARS['kingger'] = dict(
    macro=dict(age=15, weight=.55, muscle=.45, race=EU), top=.965, height=1.585, armdown=68, stance=.01, legfwd=.09,
    warp=dict(head=1.12, neck=(.85, 1, 1), chest=(1, 1.03, 1)),
    morph={'head/head-oval': .5, 'chin/chin-prominent-incr': .15, 'nose/nose-scale-vert-incr': .15, U + 'caucasian/mouth-corner-puller': .75, U + 'caucasian/mouth-open': .25, 'eyebrows/eyebrows-trans-up': .2, 'eyes/~-eye-height2-incr': .4},
    skin=dict(tex='young_caucasian_male_bare', tone=(.86, .665, .555), blur=.6, contrast=.85, size=2048), face=dict(brow=('009', 2), blush=.2, browcol=(.035, .024, .019), lash=0, eye='eye', browtilt=-.03, teeth=-.01),
    hair=('short', dict(length=.1, top=.16, width=.075, n=1500, col=(.02, .0145, .011), spike=.75, swirl=.9, cap=.4, seed=7, sidelen=.6, line=[(0, 0.81), (28, 0.8), (44, 0.77), (56, .69), (66, .6), (75, .5), (84, .5), (98, .46), (112, .36), (126, .22), (142, .16), (180, .14)])), dress=O.kingger, after=[glasses])
CHARS['rickley'] = dict(
    soft=5, macro=dict(age=10, weight=.58, muscle=.5, race={'caucasian': .5, 'african': .2, 'asian': .3}), top=.965, height=1.37, armdown=68, stance=.045, legfwd=.09,
    warp=dict(head=1.14, neck=(.8, 1, 1), **both(dict(shin=(.94, 1, 1)))),
    morph={'eyes/~-eye-scale-incr': .3, U + 'caucasian/eyebrows-~-down': .45, U + 'caucasian/eye-~-slit': .2, 'mouth/mouth-upperlip-volume-incr': .25, 'mouth/mouth-lowerlip-volume-incr': .25, 'mouth/mouth-angles-down': .25, 'nose/nose-width3-incr': .15, 'head/head-oval': .7, 'mouth/mouth-scale-horiz-decr': .1},
    skin=dict(tex='young_caucasian_male_bare', tone=(.62, .4, .27), blur=.8, contrast=.9, size=2048), face=dict(brow=('009', 2), blush=.05, browcol=(.016, .011, .009), lash=0, browa=1, browt=.027),
    hair=('short', dict(length=.05, top=.115, width=.05, n=1700, col=(.0065, .006, .006), spike=.5, cap=.3, seed=8, sidelen=.7, line=[(0, 0.8), (28, 0.795), (44, 0.76), (56, .69), (66, .6), (75, .5), (84, .5), (98, .46), (112, .36), (126, .22), (142, .16), (180, .14)])), dress=O.rickley, after=[wheat])
CHARS['charig'] = dict(
    macro=dict(age=24, weight=.66, muscle=.55, height=.35, race={'caucasian': .6, 'african': .2, 'asian': .4}), top=.935, height=1.515, armdown=66, stance=.015, legfwd=.09,
    warp=dict(head=1.2, neck=(.7, 1.1, 1.1), **both(dict(thigh=(.95, 1, 1), shin=(.95, 1, 1)))), morph={'nose/nose-width3-incr': .4, 'nose/nose-scale-horiz-incr': .3},
    stretch=.8, extra={'curse': {U + 'caucasian/mouth-open': 1., U + 'caucasian/mouth-elevation': .3, U + 'caucasian/eyebrows-~-down': .6, 'mouth/mouth-scale-horiz-incr': .2}}, glow=1,
    skin=dict(tex='young_caucasian_male_bare', tone=(.68, .475, .345), contrast=1., size=2048), face=dict(brow=('009', 2), blush=.05, browcol=(.012, .009, .008), stubble=1., lash=0),
    hair=('afro', dict(length=.46, n=330, col=(.032, .018, .0125), seed=9)), dress=O.charig, after=[curse_tongue])
G = lambda **k: dict(macro=dict(age=28, weight=.55, muscle=.75, race={'caucasian': .7, 'african': .3}), height=1.8, armdown=54, skin=dict(tex='middleage_caucasian_male_bare', tone=(.66, .46, .345)), face=dict(brow=('009', 2)), lod=(1, .4, .12)) | k
CHARS['guard'] = G(dress=lambda d: O.soldier(d))

# proportions solved against the sheets (fit.py)
import json, os
_f = os.path.dirname(os.path.abspath(__file__)) + '/fitted.json'
if os.path.exists(_f):
    for _k, _w in json.load(open(_f)).items():
        if _k in CHARS: CHARS[_k]['warp'] = _w
        if _k == 'allen': CHARS['kebabking']['warp'] = _w
