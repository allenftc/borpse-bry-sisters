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
    pink = np.array([.82, .33, .29]); r = .076 * head.h; M, c = Fc.snout(rig, np.array([0, tip[1] + .009 * u, z + .004 * u]), r, None); wv = np.zeros(n); wv[hi] = 1; M.a = Fc.plain(len(M.v), corner, wv, pink / tone); M.a['col'] *= c[:, None]; M.a['rough'] = np.full(len(M.v), .38); out.append((M, 'skin'))
    for sg, L in ((1, 'L'), (-1, 'R')):
        m, ins = Fc.pig_ear(.2 * head.h, sg); el = np.radians(31); p = head.c + np.array([np.cos(el) * np.abs(b[(b[:, 1] > head.chin + .8 * head.h), 0]).max() * 1.0 * sg, head.h * .29, -.02 * head.h]); y = np.array([.5 * sg, .86, -.05]); y /= np.linalg.norm(y); zz = np.array([.5 * sg, -.05, .85]); zz -= y * (zz @ y); zz /= np.linalg.norm(zz); x = np.cross(y, zz); k = rig.add('ear' + L, 'head', p); n = len(rig.names); wv = np.zeros(n); wv[k] = 1
        q = place(m, p, x, y, zz, wv); col = np.where(ins[:, None] < .5, np.array([.78, .30, .27]), np.array([.85, .42, .36])); q.a = Fc.plain(len(q.v), corner, wv, (1, 1, 1)); q.a['col'] = col / tone; q.a['rough'] = np.full(len(q.v), .6); out.append((q, 'skin'))
    J = d.J; base = np.array([0, J['hips'][1] + .075 * u, 0]); s = Surface(*d.parts[:1]); p, nn, WW = s.ray([base + [0, 0, -.8]], [0, 0, 1.], -.004 * u); P, rad = Fc.tail(p[0], .085 * u); k = rig.add('tail', 'hips', p[0]); wv = np.zeros(len(rig.names)); wv[k] = 1; t = tube(P, rad, wv[None].repeat(len(P), 0), 9); t.a = Fc.plain(len(t.v), corner, wv, pink * .95 / tone); t.a['rough'] = np.full(len(t.v), .45); out.append((t, 'skin')); return out


def glasses(d, rig, head, v, W, mor, tone, corner):
    u = d.u; w = d.w('head'); J = [rig.J[rig.names.index('eye' + L)] for L in 'LR']; y = (J[0][1] + J[1][1]) / 2 - .002 * u; b = v[:mh.NB]; nose = b[(np.abs(b[:, 0]) < .006 * u) & (np.abs(b[:, 1] - y) < .006 * u)][:, 2].max(); z = max(nose + .004 * u, J[0][2] + .022 * u); ex = abs(J[0][0]); hw, hh = .86 * ex, .56 * ex; ear = np.abs(b[mh.tb('ears/l-ear-scale-incr')[0]]); ex_, ez = ear[:, 0].max() * .93, b[mh.tb('ears/l-ear-scale-incr')[0], 2].mean(); ey = y + .004 * u
    for sg in (1, -1):
        c = np.array([sg * ex * 1.12, y - .1 * ex, z]); a = np.linspace(0, 2 * np.pi, 33); e = .58; P = c + np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e * hw, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e * hh, -np.abs(np.cos(a)) * 0 - .12 * (np.cos(a) * hw * sg + hw) * .5], 1); d.add(tube(P, .001 * u, np.tile(w, (33, 1)), 6, cap=False), 'metal', '#3a3c42', metal=.7, rough=.35)
        up = P[:17]; d.add(tube(up + [0, .0006 * u, 0], .0016 * u, np.tile(w, (len(up), 1)), 7), 'plain', '#101114', rough=.3); h = c + np.array([sg * hw, hh * .45, -.12 * hw]); T = np.array([h, [sg * (ex_ * .97), h[1], h[2] - .014 * u], [sg * ex_, ey, ez], [sg * ex_ * .985, ey - .022 * u, ez - .016 * u]]); d.add(tube(T, .0014 * u, np.tile(w, (4, 1)), 7), 'plain', '#101114', rough=.3)
    a = np.linspace(-1, 1, 9); d.add(tube(np.stack([a * (ex * 1.12 - hw), y + hh * .35 + .003 * u * (1 - a * a), z + .002 * u * (1 - a * a)], 1), .0015 * u, np.tile(w, (9, 1)), 6), 'metal', '#3a3c42', metal=.7, rough=.35); return []


def wheat(d, rig, head, v, W, mor, tone, corner):
    u = d.u; w = d.w('head'); b = v[:mh.NB]; i = mh.tb('mouth/mouth-lowerlip-volume-incr')[0]; i = i[i < mh.NB]; m = b[i]; c = np.array([-.008 * u * -1, m[:, 1].max() + .002 * u, m[:, 2].max() - .008 * u]); dr = np.array([.28, -.72, .62]); dr /= np.linalg.norm(dr); t = np.linspace(0, 1, 8); d.add(tube(c + dr * (t * .05 * u)[:, None], .0017 * u, np.tile(w, (8, 1)), 6), 'plain', '#b98a35', rough=.6); a, e = np.cross(dr, [1, 0, 0]), np.cross(dr, [0, 1, .3]); a /= np.linalg.norm(a); e /= np.linalg.norm(e); g = lathe([(.0001, 0), (.0034, .003), (.0046, .0075), (.0034, .013), (.0001, .0175)], 8); g.v *= u
    for k in range(20):
        q = k * 2.4; o = a * np.cos(q) + e * np.sin(q); y = dr * .9 + o * .5; y /= np.linalg.norm(y); x = np.cross(y, o); x /= np.linalg.norm(x); p = c + dr * (.036 + .0033 * k) * u + o * .0036 * u * (1 - k / 32); d.add(place(g, p, x, y, np.cross(x, y), w), 'plain', '#c99738' if k % 3 else '#a87424', rough=.6); d.add(tube(np.array([p + y * .012 * u, p + y * .03 * u + dr * .012 * u]), np.array([.0006, .0002]) * u, np.tile(w, (2, 1)), 4, cap=False), 'plain', '#d8ac52', rough=.6)
    return []


def curse_tongue(d, rig, head, v, W, mor, tone, corner):
    """The colossal tongue: folded away to nothing at rest, unrolled by the 'curse' morph."""
    u = d.u; H = head.h; k = rig.add('tongue', 'head', head.c); n = len(rig.names); hi = np.zeros(n); hi[k] = 1; vv = mor['curse'][:mh.NB]; i = mh.tb('mouth/mouth-lowerlip-volume-incr')[0]; i = i[i < mh.NB]; lip = vv[i]; ly = lip[:, 1].mean(); lz = lip[:, 2].max(); t = np.linspace(0, 1, 34); S = 26
    path = np.array([[0, ly + .14 * H, lz - .5 * H], [0, ly + .14 * H, lz - .2 * H], [.02 * H, ly + .15 * H, lz + .05 * H], [.05 * H, ly + .03 * H, lz + .2 * H], [.09 * H, ly - .2 * H, lz + .31 * H], [.11 * H, ly - .48 * H, lz + .29 * H], [.12 * H, ly - .7 * H, lz + .23 * H]]); from scipy.interpolate import CubicSpline; s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; P = CubicSpline(s0 / s0[-1], path)(t); tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); x = np.array([1., 0, 0]); w = np.interp(t, [0, .22, .4, .6, .78, .92, .98, 1], [.13, .19, .25, .32, .35, .25, .12, .02]) * H; th = np.interp(t, [0, .22, .5, .75, .93, 1], [.08, .12, .2, .2, .12, .015]) * H; V, C = [], []
    for j in range(34):
        nn = np.cross(x, tg[j]); nn /= np.linalg.norm(nn); nn = -nn
        for q in range(S): a = 2 * np.pi * q / S; c, s = np.cos(a), np.sin(a); gv = -.3 * np.exp(-(c / .16) ** 2) * (s > 0) * np.clip(1.1 - t[j], 0, 1); V.append(P[j] + x * np.sign(c) * abs(c) ** .8 * w[j] + nn * (np.sign(s) * abs(s) ** .8 + gv) * th[j]); C.append(np.array([.43, .105, .11]) * (1 + .25 * (s > 0)) * (1 - .45 * np.exp(-(c / .09) ** 2) * (s > .2)) * (.6 + .4 * min(1, t[j] * 2.5)))
    V = np.array(V); T = [[a, b, c] for j in range(33) for q in range(S) for a, b, c in ((j * S + q, j * S + (q + 1) % S, (j + 1) * S + (q + 1) % S), (j * S + q, (j + 1) * S + (q + 1) % S, (j + 1) * S + q))]; M = Mesh(V, T, {})
    if np.einsum('ij,ij->i', M.n(), V - np.repeat(P, S, 0)).sum() < 0: M.flip()
    import photo; aq = np.tile(2 * np.pi * np.arange(S) / S, 34); tt = np.repeat(np.clip((t - .3) / .7, 0, 1), S); uv = photo.tongue_uv(tt, .5 + .5 * np.sign(np.cos(aq)) * np.abs(np.cos(aq)) ** .8 * .98); nb = M.n(); M.a = {'W': np.tile(hi, (len(V), 1)), 'uv': uv, 'nrm': nb, 'col': np.repeat(.55 + .45 * np.clip(t * 4, 0, 1), S)[:, None] * np.ones(3), 'ao': np.ones(len(V)), 'rough': np.full(len(V), .2)}; rest = np.tile([0, ly + .22 * H, lz - .3 * H], (len(V), 1)) * 1.; M.morph = {'curse': V - rest}; M.v = rest.copy(); M.v += (V - V.mean(0)) * 1e-4; M.morph['curse'] = V - M.v; return [(M, 'skin')]


def held(D, L, size, col, screen='#9fd4ff', out=.0):
    """Slab (phone, tablet) lying in a hand."""
    J = D.J; sg = 1 if L == 'L' else -1; y = J['hand' + L] - J['fore' + L]; y /= np.linalg.norm(y); z = np.array([0, 0, 1.]); x = np.cross(y, z); x /= np.linalg.norm(x); z = np.cross(x, y); n = np.array([-sg * x[0] * sg, 0, 0]); inn = -x if x[0] * sg > 0 else x; p = J['hand' + L] + y * (.075 * D.u + out) + inn * .03 * D.u + z * .012 * D.u; w, h, d = (np.array(size) * D.u); W = D.w('hand' + L)
    D.add(place(box(w, h, d), p, z, y, np.cross(z, y), W), 'plain', col, rough=.35); f = np.cross(z, y); f = f if f @ inn > 0 else -f; D.add(place(box(w * .9, h * .9, d * .3), p + f * d * .42, z, y, np.cross(z, y), W), 'plain', screen, rough=.12)


def headphones(d, rig, head, v, W, mor, tone, corner):
    u = d.u; w = d.w('head'); a = np.linspace(0, np.pi, 25); R = head.xr + .018 * u; c = head.c + [0, .02 * u, 0]; ht = head.top - c[1] + .03 * u; P = c + np.stack([np.cos(a) * R, np.sin(a) * ht, 0 * a], 1); d.add(tube(P, .01 * u, np.tile(w, (25, 1)), 8, flat=.6), 'plain', '#1d1d22', rough=.45)
    for sg in (1, -1): cup = lathe([(.0001, -.016), (.03, -.016), (.037, -.008), (.037, .006), (.03, .016), (.0001, .018)], 20); cup.v *= u; d.add(place(cup, c + [sg * (R - .004 * u), -.015 * u, 0], np.array([0, 0, 1.]), np.array([sg, 0, 0.]), np.array([0, 1., 0]), w), 'plain', '#6a35b0' , rough=.4)
    return []


def raised_hood(col):
    def f(d, rig, head, v, W, mor, tone, corner):
        u = d.u; m = head.m.copy(); az, h = head.polar(m.v); n = smooth(m.n(), m.t, 12); n /= np.linalg.norm(n, axis=1, keepdims=True); q = np.maximum(az - 52, (h - .93) * 300); m.v = smooth(m.v + n * .045 * u, m.t, 25, .6); m.v[:, 2] += .012 * u; m.a = {'W': m.a['W'], 'q': q, 'y': m.v[:, 1]}; m = clip(m, q); m.a['at'] = np.full(len(m.v), -1.); d.add(hem(m, .012 * u, .02 * u), 'linen', col); return []
    return f


def mustache(col, size=1.):
    """Theatrical curled moustache."""
    def f(d, rig, head, v, W, mor, tone, corner):
        u = d.u; w = d.w('head'); b = v[:mh.NB]; i = mh.tb('mouth/mouth-upperlip-volume-incr')[0]; m = b[i]; y = np.percentile(m[:, 1], 75) + .035 * head.h; z = m[:, 2].max()
        for sg in (1, -1): t = np.linspace(0, 1, 14); H = head.h * size; P = np.stack([sg * (.01 + .33 * t) * H, y + (-.05 * np.sin(t * 2.6) + .16 * np.clip(t - .62, 0, 1) ** 1.2) * H, z + (.02 - .16 * t ** 2) * H], 1); d.add(tube(P, .042 * H * np.interp(t, [0, .25, .6, 1], [.75, 1, .55, .1]), np.tile(w, (14, 1)), 10), 'plain', col, rough=.7)
        return []
    return f


def tank(D):
    u = D.u; J = D.J; w = D.w('chest'); c = np.array([0, J['chest'][1] + .0 * u, 0]); s = Surface(*D.parts[-1:]); b = D.v[:mh.NB]; z = b[(np.abs(b[:, 1] - c[1]) < .05 * u) & (np.abs(b[:, 0]) < .1 * u)][:, 2].min() - .16 * u
    for x in (-.1, .1): t = lathe([(.0001, -.24), (.06, -.235), (.09, -.2), (.095, -.15), (.095, .15), (.09, .2), (.06, .24), (.03, .25), (.028, .28), (.0001, .285)], 24); t.v *= u * 1.15; D.add(place(t, c + [x * u * 1.15, 0, z], *np.eye(3), w), 'metal', '#efe6d0', metal=.35, rough=.3)
    for y in (-.13, .13): D.add(place(box(.42 * u, .035 * u, .2 * u), c + [0, y * u, z + .02 * u], *np.eye(3), w), 'metal', '#8c8f96', metal=.9, rough=.4)



def edge(c, temple, burn, ear, nape):
    """Hairline as (azimuth, height): forehead, corner, sideburn in front of the ear, round the ear, nape."""
    return [(0, c), (28, c - .005), (44, c - .02), (54, temple), (62, (temple + burn) / 2), (72, burn), (84, burn), (98, ear), (112, (ear + nape) / 2 + .03), (128, nape + .03), (180, nape)]


CHARS['kenji'] = dict(
    soft=26, macro=dict(age=3.6, weight=.95, muscle=.45, race=AS), top=.955, height=1.1, unit=.85, armdown=62, stance=.05, legfwd=.07,
    warp=dict(head=1.72, neck=(.42, 1.2, 1.2), hips=(1, 1.1, 1.2), spine=(.92, 1.2, 1.36), spine2=(.92, 1.08, 1.12), chest=(.9, .9, .95), **both(dict(clav=(.92, 1, 1), arm=(.84, 1.1, 1.1), fore=(.84, 1.08, 1.08), twist=(.84, 1.08, 1.08), hand=1.08, thigh=(.64, 1.12, 1.12), shin=(.66, 1.15, 1.15), foot=1.12))),
    cloth=.015, shape=dict(back=.14, chin=.05, head=[(.8, .3, .13, .05), (.15, .2, .0, 0)]),
    morph={'ears/~-ear-scale-decr': .5, 'cheek/~-cheek-volume-incr': .6, 'head/head-fat-incr': .15, 'head/head-round': .7, 'nose/nose-scale-depth-decr': 1, 'nose/nose-volume-decr': .8, 'head/head-scale-vert-decr': .25,
           'chin/chin-prominent-decr': .3, 'forehead/forehead-scale-vert-incr': .3, U + 'asian/mouth-corner-puller': .75, U + 'asian/mouth-open': .3, U + 'asian/mouth-elevation': .2, U + 'asian/eye-~-slit': .2, 'mouth/mouth-scale-horiz-incr': .45, 'eyebrows/eyebrows-trans-up': .5, 'eyes/~-eye-scale-incr': .6},
    skin=dict(tex='young_asian_female_bare', tone=(.925, .705, .58), blur=2.6, contrast=.75, size=2048), face=dict(brow=('008', 1), blush=.38, browcol=(.035, .017, .01), lash=0, browup=.03, browtilt=-.05, browa=.95, browt=.02, eyesize=.78, teeth=-.055, lower=0),
    hair=('short', dict(length=0.085, top=0.15, width=0.024, n=5200, col=BLACK, spike=0.75, cap=.3, seed=5, sidelen=.35, line=edge(.82, .74, .57, .47, .32))), dress=O.kenji, after=[pig])
CHARS['allen'] = dict(
    soft=12, macro=dict(age=4.5, weight=.95, muscle=.5, race=AS), top=.965, height=1.275, unit=.95, armdown=60, stance=.14, legfwd=.1,
    warp=dict(head=1.24, neck=(.5, 1.15, 1.15), hips=(1, 1.16, 1.16), spine=(1, 1.26, 1.25), spine2=(1, 1.2, 1.15), chest=(1, 1.1, 1.08), **both(dict(arm=(.88, 1.2, 1.2), fore=(.86, 1.2, 1.2), twist=(.86, 1.2, 1.2), hand=1.12, thigh=(.8, 1.2, 1.2), shin=(.82, 1.25, 1.25), foot=1.1))),
    shape=dict(back=.16, head=[(.8, .3, .13, .04), (.12, .22, -.02, 0)]),
    morph={'cheek/~-cheek-volume-incr': 1., 'head/head-fat-incr': .1, 'neck/neck-double-incr': .1, 'nose/nose-scale-horiz-decr': .3, 'nose/nose-volume-decr': .3, 'nose/nose-scale-vert-decr': .3, 'mouth/mouth-lowerlip-volume-incr': .1, 'eyes/~-eye-scale-incr': .2, U + 'asian/mouth-open': .12, U + 'asian/mouth-corner-puller': .2, 'nose/nose-scale-depth-decr': .5, 'head/head-rectangular': .5, 'chin/chin-width-incr': 1., 'head/head-square': .3, 'mouth/mouth-scale-horiz-decr': .2},
    skin=dict(tex='young_asian_male_bare', tone=(.87, .665, .54), blur=1.6, contrast=.85, size=2048), face=dict(tongue=1, brow=('008', 1), blush=.2, browcol=(.035, .017, .01), lash=0, browa=.75, browt=.018, eyesize=.48, browup=.015, browtilt=-.035, teeth=.09, lower=0),
    hair=('short', dict(length=.05, top=.06, width=.02, n=5200, col=BLACK, spike=.5, cap=.28, seed=6, sidelen=.6, inset=.02, line=edge(.87, .77, .58, .52, .34))), dress=O.allen)
CHARS['kebabking'] = {**CHARS['allen'], 'dress': O.kebabking}
CHARS['kingger'] = dict(
    macro=dict(age=15, weight=.55, muscle=.45, race=EU), top=.965, height=1.585, cloth=.02, shape=dict(back=.1, head=[(.8, .3, .06, .02), (.15, .22, -.05, 0)]), armdown=68, stance=.01, legfwd=.09,
    warp=dict(head=1.12, neck=(.85, 1, 1), chest=(1, 1.03, 1)),
    morph={'head/head-oval': .15, 'head/head-rectangular': .35, 'chin/chin-width-incr': .7, 'nose/nose-scale-vert-incr': .15, U + 'caucasian/mouth-corner-puller': .75, U + 'caucasian/mouth-open': .25, 'eyebrows/eyebrows-trans-up': .2, 'eyes/~-eye-height2-incr': .4},
    skin=dict(tex='young_caucasian_male_bare', tone=(.875, .675, .55), blur=.6, contrast=.85, size=2048), face=dict(lower=0, brow=('009', 2), blush=.1, browcol=(.035, .024, .019), lash=0, browa=1.1, browt=.03, eye='eye', browtilt=-.03, teeth=-.01),
    hair=('short', dict(length=.06, top=.085, width=.03, n=4200, col=(.034, .023, .017), spike=.3, swirl=1.2, cap=.4, seed=7, sidelen=.6, sweep=.2, inset=.02, line=edge(.9, .81, .64, .53, .41))), dress=O.kingger, after=[glasses])
CHARS['rickley'] = dict(
    soft=5, macro=dict(age=10, weight=.58, muscle=.5, race={'caucasian': .5, 'african': .2, 'asian': .3}), top=.965, height=1.37, cloth=.021, shape=dict(back=.1, head=[(.8, .3, .12, .04), (.15, .22, -.11, 0)]), armdown=68, stance=.07, legfwd=.09,
    warp=dict(head=1.14, neck=(.8, 1, 1), **both(dict(shin=(.94, 1, 1)))),
    morph={'eyes/~-eye-scale-incr': .5, U + 'caucasian/eyebrows-~-down': .45, U + 'caucasian/eye-~-slit': .35, 'mouth/mouth-upperlip-volume-incr': .25, 'mouth/mouth-lowerlip-volume-incr': .25, U + 'caucasian/mouth-corner-puller': .25, 'nose/nose-width3-incr': .15, 'head/head-oval': 1., 'mouth/mouth-scale-horiz-decr': .1},
    skin=dict(tex='young_caucasian_male_bare', tone=(.62, .4, .27), blur=1.2, contrast=.9, size=2048), face=dict(lower=0, brow=('009', 2), blush=.05, browcol=(.016, .011, .009), lash=0, browa=1, browt=.027, eyesize=.57, teeth=.06, mouthlight=.2, browup=-.022, browtilt=.075),
    hair=('short', dict(length=.05, top=.08, width=.022, n=5000, col=(.0065, .006, .006), spike=.14, cap=.3, seed=8, sidelen=.6, inset=.008, line=edge(.81, .71, .58, .55, .4))), dress=O.rickley, after=[wheat])
CHARS['charig'] = dict(
    macro=dict(age=24, weight=.66, muscle=.55, height=.35, race={'caucasian': .6, 'african': .2, 'asian': .4}), top=.935, height=1.515, armdown=66, stance=.035, legfwd=.09,
    warp=dict(head=1.2, neck=(.7, 1.1, 1.1), **both(dict(thigh=(.95, 1, 1), shin=(.95, 1, 1)))), morph={'nose/nose-width3-incr': .4, 'nose/nose-scale-horiz-incr': .3},
    stretch=.95, extra={'curse': {U + 'caucasian/mouth-open': 1., U + 'caucasian/mouth-elevation': .3, U + 'caucasian/eyebrows-~-down': .3, 'eyes/~-eye-scale-incr': .6, 'mouth/mouth-scale-horiz-incr': .8}}, glow=1,
    skin=dict(tex='young_caucasian_male_bare', tone=(.68, .475, .345), contrast=1., size=2048), face=dict(brow=('009', 2), blush=.05, browcol=(.012, .009, .008), stubble=1., lash=0, teeth=-.05, lower=0),
    hair=('afro', dict(line=[(0, .95), (26, .93), (44, .84), (60, .72), (74, .56), (90, .36), (110, .14), (180, .05)], length=.3, rad=.055, n=340, width=.019, seg=19, col=(.06, .034, .023), seed=9)), dress=lambda D: (O.charig(D), held(D, 'R', (.072, .145, .009), '#15161a', '#bfe6ff')), after=[curse_tongue])
def G(sex='male', age=30, old='middleage', eth='caucasian', tone=(.72, .53, .42), **k):
    """Economical adult: shared recipe for everyone who is not on a sheet."""
    d = dict(macro=dict(age=age, weight=.55, muscle=.6, race={eth: 1}, male=1. if sex == 'male' else 0.), height=1.76, armdown=62, stance=.04, skin=dict(tex=f'{old}_{eth}_{sex}_bare', tone=tone), face=dict(brow=('009', 2), lash=.3 if sex == 'female' else 0, browcol=(.02, .014, .011), blush=.1), lod=(.5, .2, .065)); m = k.pop('macro', {}); f = k.pop('face', {}); d['macro'] |= m; d['face'] |= f; return d | k


HL = [(0, .8), (28, .795), (44, .765), (56, .69), (66, .6), (75, .5), (84, .5), (98, .46), (112, .36), (126, .22), (142, .16), (180, .14)]
def crop(col=(.02, .014, .011), **k): return ('short', dict(length=.06, top=.12, width=.055, n=650, col=col, spike=.6, cap=.35, sidelen=.7, line=HL) | k)
def bob(col=(.03, .018, .012), **k): return ('short', dict(length=.3, top=.14, width=.09, n=900, col=col, spike=.12, cap=.5, sidelen=1., swirl=.1, line=HL) | k)
GREY = (.32, .31, .3)
CHARS['kebabking'] |= dict(after=[mustache('#1a0d08')], lod=(1, .42, .13))
CHARS['kioff'] = G(age=17, old='young', eth='asian', tone=(.84, .645, .52), height=1.66, macro=dict(weight=.45, muscle=.45), morph={U + 'asian/mouth-corner-puller': .3}, hair=crop(length=.12, top=.2, spike=.4, n=1000), dress=lambda D: (O.villager(D, top='#5b2d9a', legs='#23252c', kind='hoodie'), held(D, 'L', (.15, .22, .012), '#26262b', '#b58cff', .06)), after=[headphones], lod=(.7, .3, .09))
CHARS['earwhen'] = G(hat=0.76, age=24, old='young', tone=(.87, .67, .56), height=2.25, macro=dict(weight=1., muscle=.55), morph={'stomach/stomach-pregnant-incr': .9, 'cheek/~-cheek-volume-incr': .8, 'neck/neck-double-incr': .7, 'head/head-fat-incr': .7, U + 'caucasian/mouth-corner-puller': .5, U + 'caucasian/mouth-open': .2}, face=dict(blush=.3), warp=dict(hips=(1, 1.15, 1.15), spine=(1, 1.3, 1.3), spine2=(1, 1.25, 1.2), chest=(1, 1.15, 1.1), **both(dict(arm=(.95, 1.2, 1.2), thigh=(.88, 1.15, 1.15), shin=(.88, 1.1, 1.1)))), armdown=56, stance=.1, hair=crop((.05, .03, .018)), dress=lambda D: (O.villager(D, top='#7cc4ee', legs='#4a5568', kind='hoodie'), tank(D), O.cap_(D, '#c01f22', back=True)), lod=(.75, .3, .09))
CHARS['guard'] = G(age=30, tone=(.68, .48, .36), height=1.8, face=dict(stubble=.5), dress=lambda D: O.soldier(D))
CHARS['guardArcher'] = G(age=25, old='young', tone=(.74, .54, .42), height=1.76, face=dict(stubble=.25), dress=lambda D: O.soldier(D, archer=True))
CHARS['guardCaptain'] = G(age=42, tone=(.64, .45, .34), height=1.92, macro=dict(muscle=.9), face=dict(stubble=1.), dress=lambda D: O.soldier(D, rank=2))
CHARS['shawarma'] = G(age=40, tone=(.62, .43, .32), height=1.86, macro=dict(muscle=.85), face=dict(stubble=1.15), hair=crop((.012, .009, .008), top=.07, length=.04), dress=lambda D: O.soldier(D, rank=1, red='#1f4a3c'))
CHARS['babaganoush'] = G('female', 66, 'old', tone=(.7, .51, .4), height=1.58, macro=dict(weight=.7, muscle=.35), morph={U + 'caucasian/mouth-corner-puller': .35}, hair=crop(GREY, length=.1, top=.1, spike=.15), dress=lambda D: O.robe(D, '#5a2a52', '#c9973c', vest='#7a1f2c'), after=[raised_hood('#8a4a78')])
CHARS['falafelphil'] = G(hat=0.76, age=45, tone=(.76, .56, .44), height=1.74, macro=dict(weight=.9), morph={U + 'caucasian/mouth-corner-puller': .6}, face=dict(stubble=.9), hair=crop((.015, .011, .009)), dress=lambda D: O.villager(D, top='#e8e0cc', legs='#4a4f3a', apron='#6f8f3a', sleeve=1.2, cap='#6f8f3a'))
CHARS['tzatziki'] = G('female', 27, 'young', tone=(.74, .54, .43), height=1.7, macro=dict(weight=.45), hair=crop((.012, .009, .008), spike=.1), dress=lambda D: O.robe(D, '#39424a', '#5e6b70', inner='#9fb0ae', sash='#4f7f7a', hem_=.32), after=[raised_hood('#2c343b')])
CHARS['mayorapple'] = G(age=56, old='old', tone=(.87, .66, .56), height=1.7, macro=dict(weight=.95), morph={U + 'caucasian/mouth-corner-puller': .5, 'cheek/~-cheek-volume-incr': .6}, face=dict(stubble=0., blush=.4, browcol=(.2, .19, .18)), hair=crop(GREY), dress=lambda D: O.villager(D, top='#f0ead8', legs='#2c3a2c', kind='neat', vest='#a3231f'), after=[mustache('#c9c5bd', .75)])
CHARS['grannysmith'] = G('female', 72, 'old', tone=(.87, .68, .59), height=1.56, macro=dict(weight=.65, muscle=.35), morph={U + 'caucasian/mouth-corner-puller': .45}, hair=('short', dict(length=.1, top=.14, width=.06, n=420, col=(.45, .44, .43), curly=.03, cap=.6, line=HL)), dress=lambda D: O.robe(D, '#7fa04a', '#f0ead8', layer='cotton', sash='#f0ead8', hem_=.16), after=[glasses])
CHARS['ciderpete'] = G(hat=0.8, age=48, tone=(.8, .58, .47), height=1.82, macro=dict(weight=.7, muscle=.8), face=dict(stubble=1.2, browcol=(.09, .045, .02)), hair=crop((.1, .045, .02)), dress=lambda D: (O.villager(D, top='#b05a48', legs='#39465c', tl='denim', layer='plaid', straps='#5a3a22', sleeve=1.25), O.straw_hat(D)))
CHARS['villagerM1'] = G(age=34, tone=(.84, .63, .52), height=1.78, hair=crop((.06, .035, .02)), dress=lambda D: O.villager(D, top='#8fa0b0', legs='#4a3d30', layer='plaid', vest='#5a4630'))
CHARS['villagerM2'] = G(hat=0.76, age=52, eth='african', tone=(.42, .28, .2), height=1.72, macro=dict(weight=.75), face=dict(stubble=.8), hair=crop((.02, .018, .017), top=.05, length=.04), dress=lambda D: O.villager(D, top='#c9b78f', legs='#38506a', tl='denim', straps='#6a4528', cap='#5a5040'))
CHARS['villagerF1'] = G('female', 30, 'young', tone=(.88, .68, .58), height=1.66, hair=bob((.09, .045, .02)), dress=lambda D: O.villager(D, top='#b8433a', legs='#3d4f6a', tl='denim', layer='plaid', apron='#e0d6bf'))
CHARS['villagerF2'] = G('female', 45, hat=.8, eth='asian', tone=(.83, .64, .52), height=1.62, macro=dict(weight=.65), hair=bob((.012, .01, .009)), dress=lambda D: (O.robe(D, '#4f6f8a', '#e0d6bf', layer='cotton', sash='#a8572c', hem_=.18), O.straw_hat(D, band_='#4f6f8a')))
CHARS['kebabM1'] = G(age=36, tone=(.68, .48, .36), height=1.76, face=dict(stubble=.9), hair=crop((.012, .009, .008)), dress=lambda D: O.robe(D, '#c98a3a', '#7a1f1a', sash='#7a1f1a', hem_=.34))
CHARS['kebabM2'] = G(age=58, old='old', tone=(.62, .43, .33), height=1.8, macro=dict(weight=.75), face=dict(stubble=.7, browcol=(.1, .09, .085)), hair=crop((.12, .115, .11)), dress=lambda D: O.robe(D, '#3f6a62', '#d9b25a', sash='#d9b25a', vest='#5a2a1a', hem_=.14))
CHARS['kebabF1'] = G('female', 28, 'young', tone=(.72, .52, .4), height=1.64, hair=bob((.012, .009, .008)), dress=lambda D: O.robe(D, '#b0486a', '#e0b050', sash='#3a5a7a', hem_=.14))
CHARS['kebabF2'] = G('female', 50, tone=(.66, .47, .36), height=1.68, macro=dict(weight=.75), hair=crop((.012, .009, .008), spike=.1), dress=lambda D: O.robe(D, '#3f5f9a', '#d9d0b8', sash='#b5742a', hem_=.1), after=[raised_hood('#d8c8a4')])

# scale, plates and helmet need more triangles to survive at a distance
for k in ('guard', 'guardArcher', 'guardCaptain', 'shawarma'): CHARS[k]['lod'] = (.5, .28, .14)

# heads coloured from the sheets themselves (photo.py)
for k in ('kenji', 'allen', 'rickley', 'kingger', 'charig'): CHARS[k]['photo'] = k
CHARS['kebabking']['photo'] = 'allen'

# silhouette curves and proportions solved against the sheets (fit.py)
import json, os
_f = os.path.dirname(os.path.abspath(__file__)) + '/fitted.json'
if os.path.exists(_f):
    for _k, _w in json.load(open(_f.replace('fitted', 'profiles'))).items() if os.path.exists(_f.replace('fitted', 'profiles')) else ():
        for _q in (_k, 'kebabking') if _k == 'allen' else (_k,): CHARS[_q]['prof'] = _w
    for _k, _w in json.load(open(_f)).items():
        if _k in CHARS: CHARS[_k]['warp'] = _w
        if _k == 'allen': CHARS['kebabking']['warp'] = _w
# likeness solved from the sheets' facial landmarks (landfit.py)
_l = _f.replace('fitted', 'landfit')
for _k, _w in json.load(open(_l)).items() if os.path.exists(_l) else ():
    for _c in (_k, 'kebabking') if _k == 'allen' else (_k,): CHARS[_c]['land'] = _w; CHARS[_c]['morph'] = {a: b for a, b in CHARS[_c].get('morph', {}).items() if a not in _w['drop']} | _w['morph']
