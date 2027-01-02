#!/usr/bin/env python3
"""Face likeness: landmarks read off the reference sheets by hand -> facial morph weights plus a smooth offset field. Writes landfit.json: python3 landfit.py [who...]
Pixel positions are in 760 px head crops (see crop()); the camera of each view (turn, tilt, scale) is solved together with the shape, so a tilted head in a sheet does not bend the model."""
import json, os, sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro
import mh
HERE = os.path.dirname(os.path.abspath(__file__)); NB = mh.NB; V0 = mh.V0[:NB]
near = lambda *p: int(np.argmin(np.linalg.norm(V0 - p, axis=1)))
ONE = dict(tip=5054, sub=317, ult=467, ulb=474, llt=494, llb=492, chf=5171, chb=732, nas=134, fh1=251, fh2=227, top=int(V0[:, 1].argmax()))
TWO = dict(eo=(.44, 7.28, 1.355), ei=(.18, 7.265, 1.385), eu=(.31, 7.37, 1.41), el=(.32, 7.17, 1.39), mc=(.27, 6.61, 1.425), wing=(.17, 6.9, 1.5), bi=(.09, 7.42, 1.5), bp=(.35, 7.48, 1.41), bo=(.57, 7.34, 1.22))
ID = dict(ONE)
for k, (x, y, z) in TWO.items(): ID[k + 'L'] = near(x, y, z); ID[k + 'R'] = near(-x, y, z)
_i, _d = mh.tb('ears/l-ear-scale-incr'); _e = _i[np.linalg.norm(_d, axis=1) > .3 * np.linalg.norm(_d, axis=1).max()]
for k, f in (('et', lambda p: p[:, 1]), ('eb', lambda p: -p[:, 1]), ('ex', lambda p: p[:, 0] - p[:, 2] * .3)): j = _e[f(V0[_e]).argmax()]; ID[k + 'L'] = int(j); ID[k + 'R'] = near(-V0[j, 0], V0[j, 1], V0[j, 2])
# F: front crop, S: side crop (facing image left, the model's left side), O: face outline in the front crop [(x, y)]. L is the model's left = image right.
_i, _d = mh.tb('ears/l-ear-lobe-incr'); j = _i[np.linalg.norm(_d, axis=1).argmax()]; ID['ebL'] = int(j); ID['ebR'] = near(-V0[j, 0], V0[j, 1], V0[j, 2])
CROP = dict(kenji=.46, allen=.3, kingger=.2, rickley=.24, charig=.4)  # share of the figure's height in a crop
LM = {
    'kenji': dict(F=dict(eoL=(523, 408), eiL=(424, 436), euL=(468, 396), elL=(470, 430), eoR=(203, 467), eiR=(303, 459), euR=(260, 431), elR=(258, 464), biL=(432, 345), bpL=(492, 318), boL=(543, 352), biR=(288, 372), bpR=(226, 366), boR=(178, 413),
                         tip=(377, 518), mcL=(490, 597), mcR=(313, 614), ult=(396, 590), ulb=(398, 604), llt=(400, 644), llb=(402, 666), chb=(405, 742), etL=(660, 378), ebL=(645, 520), top=(375, 62)),
                  S=dict(eoL=(172, 392), euL=(140, 374), elL=(140, 405), bpL=(132, 299), biL=(102, 310), boL=(196, 345), fh1=(112, 240), fh2=(100, 300), nas=(106, 372), sub=(82, 530), ult=(79, 546), ulb=(100, 558), llt=(108, 585), llb=(108, 608), mcL=(140, 560), chf=(121, 640), chb=(152, 668), etL=(425, 378), ebL=(390, 520), exL=(468, 430), top=(330, 55)),
                  O=[(165, 500), (180, 580), (230, 660), (290, 706), (636, 560), (602, 640), (560, 680), (515, 712)], lim={'~corner': (.95, 1.1), '~open': (.34, .5), '~slit': (0, .2), 'nose/nose-scale-vert-incr': (-.2, .2), 'nose/nose-scale-depth-incr': (-1, -.5)}),
    'allen': dict(round=.15, lim={'~corner': (.2, .4), '~open': (.15, .3), 'nose/nose-scale-vert-incr': (-.3, .1), 'mouth/mouth-lowerlip-volume-incr': (-.2, .15)}, F=dict(eiR=(310, 405), eoR=(220, 383), euR=(275, 380), elR=(272, 410), eiL=(432, 407), eoL=(522, 380), euL=(472, 377), elL=(475, 407), biR=(315, 333), bpR=(245, 306), boR=(200, 335), biL=(420, 330), bpL=(498, 313), boL=(550, 340), wingR=(311, 490), wingL=(434, 490),
                         tip=(370, 475), sub=(372, 520), mcR=(302, 598), mcL=(447, 598), ult=(378, 574), ulb=(378, 596), llt=(380, 606), llb=(380, 656), chb=(385, 728), etL=(612, 358), ebL=(588, 497), etR=(158, 360), ebR=(178, 495), top=(385, 50)),
                  S=dict(bpL=(155, 298), biL=(110, 318), boL=(215, 325), euL=(160, 360), elL=(160, 390), eoL=(195, 370), fh1=(118, 235), fh2=(108, 310), nas=(122, 365), tip=(88, 455), sub=(112, 505), ult=(108, 528), ulb=(135, 557), llb=(135, 610), mcL=(170, 560), chf=(164, 640), chb=(210, 680), etL=(447, 335), ebL=(400, 497), exL=(497, 390), top=(380, 48)),
                  O=[(190, 520), (205, 580), (245, 650), (300, 705), (580, 520), (565, 580), (530, 645), (470, 708)]),
    'kingger': dict(lim={'~corner': (.55, .9), '~open': (.22, .4)}, F=dict(eiR=(345, 370), eoR=(255, 366), euR=(300, 356), elR=(300, 379), eiL=(440, 361), eoL=(530, 351), euL=(482, 342), elL=(482, 368), biR=(357, 335), bpR=(290, 312), boR=(215, 335), biL=(420, 318), bpL=(500, 300), boL=(560, 318), wingR=(335, 438), wingL=(440, 433),
                           tip=(392, 425), sub=(395, 462), mcR=(328, 530), mcL=(475, 519), ult=(400, 504), ulb=(400, 519), llt=(405, 544), llb=(405, 582), chb=(400, 663), etL=(590, 348), ebL=(562, 480), ebR=(213, 505), top=(380, 65)),
                    S=dict(bpL=(155, 290), euL=(178, 335), elL=(175, 361), eoL=(206, 345), fh1=(142, 190), fh2=(135, 262), nas=(141, 338), tip=(92, 430), sub=(127, 460), ult=(130, 490), ulb=(150, 510), llb=(160, 550), mcL=(178, 515), chf=(168, 592), chb=(200, 625), etL=(390, 292), ebL=(348, 448), exL=(420, 350), top=(390, 62)),
                    O=[(230, 520), (255, 590), (310, 640), (345, 656), (550, 500), (525, 570), (480, 635), (445, 654)]),
    'rickley': dict(lim={'~corner': (.2, .5), '~open': (0, .02)}, F=dict(eiR=(327, 428), eoR=(238, 420), euR=(280, 403), elR=(278, 441), eiL=(423, 413), eoL=(508, 394), euL=(465, 386), elL=(465, 421), biR=(327, 402), bpR=(250, 384), boR=(205, 420), biL=(423, 387), bpL=(480, 362), boL=(532, 372), wingR=(327, 520), wingL=(437, 515),
                           tip=(378, 500), sub=(380, 548), mcR=(314, 586), mcL=(468, 563), ult=(375, 566), ulb=(378, 589), llt=(378, 591), llb=(370, 616), chb=(370, 662), etL=(598, 340), ebL=(553, 475), ebR=(185, 445), top=(370, 50)),
                    S=dict(fh1=(151, 265), fh2=(155, 318), biL=(168, 355), bpL=(215, 330), boL=(260, 345), euL=(224, 359), elL=(224, 394), eoL=(247, 375), nas=(170, 388), tip=(147, 475), sub=(186, 500), ult=(187, 520), ulb=(215, 539), llb=(232, 575), mcL=(240, 545), chf=(240, 600), chb=(275, 620), etL=(475, 320), ebL=(425, 452), exL=(510, 390), top=(420, 48)),
                    O=[(200, 480), (230, 570), (275, 630), (318, 653), (550, 480), (525, 560), (480, 630), (440, 653)], asym=('mc',)),
    # the open mouth is hidden behind the tongue from the front: lower lip from the side view
    'charig': dict(F=dict(eoR=(343, 200), eiR=(410, 202), eiL=(443, 205), eoL=(507, 206), wingR=(403, 236), wingL=(480, 236), sub=(442, 246), ulb=(442, 284), mcR=(376, 375), mcL=(504, 372), ebR=(272, 345)),
                   S=dict(tip=(193, 247), sub=(206, 268), ulb=(215, 298), eoL=(272, 208), mcL=(252, 385), llt=(222, 436), llb=(222, 452), chf=(232, 480), chb=(252, 497), ebL=(365, 343)),
                   O=[(296, 300), (300, 400), (330, 470), (530, 300)], on='curse')}
U = 'expression/units/'
MO = {'~open': (0, 1.), '~corner': (0, 1.1), '~slit': (0, .9), 'eyes/~-eye-height2-incr': (-.45, .5), 'mouth/mouth-scale-horiz-incr': (-1, 1), 'mouth/mouth-lowerlip-volume-incr': (-.4, .3), 'mouth/mouth-upperlip-volume-incr': (-.4, .25), 'nose/nose-scale-vert-incr': (-.5, .4), 'nose/nose-scale-horiz-incr': (-1, 1), 'nose/nose-scale-depth-incr': (-1, .3), 'eyes/~-eye-scale-incr': (-1, 1)}


def named(k, race): return {'~open': U + race + '/mouth-open', '~corner': U + race + '/mouth-corner-puller', '~slit': U + race + '/eye-~-slit'}.get(k, k)


def targets(m, race):
    """Signed weights -> the library's incr/decr pairs."""
    return {(named(k, race) if w >= 0 else named(k, race).replace('-incr', '-decr')): abs(w) for k, w in m.items() if abs(w) > 1e-3}


def proj(p, c, side): q = Ro.from_euler('yxz', c[:3]).apply(p - [0, .5, 0]); return np.c_[(-q[:, 2] if side else q[:, 0]) * c[3] + c[4], -q[:, 1] * c[3] + c[5]]


def field(P, src, off, smoothing=1.5e-2):
    from scipy.interpolate import RBFInterpolator
    return RBFInterpolator(src, off, kernel='thin_plate_spline', smoothing=smoothing)(P)


def frame(v, W, rig):
    """Head-local unit frame: chin at 0, crown at 1."""
    b = v[:NB]; ch = b[mh.tb('chin/chin-height-incr')[0], 1].min(); H = b[:, 1].max() - ch; return np.array([0, ch, rig.J[rig.names.index('head')][2]]), H


def solve(who):
    import build_body as B; from specs import CHARS
    L = LM[who]; sp = {k: x for k, x in CHARS[who].items() if k != 'land'}; sp['morph'] = dict(sp.get('morph0', sp.get('morph', {}))); race = 'asian' if who in ('kenji', 'allen') else 'caucasian'; cursed = 'on' in L
    for k in list(sp['morph']):  # solved here instead
        if any(k == n or k == n.replace('incr', 'decr') for n in [named(q, race) for q in MO]): sp['morph'].pop(k)
    if cursed:
        import build; ex = {k: dict(x) for k, x in sp['extra'].items()}; v0, W, rig, D = B.make(sp, ex | {'_o': {U + 'caucasian/mouth-open': 1.}}); build.stretch(sp, v0, D, W, rig); v = D['curse']; names = []; G = np.zeros((0, NB, 3)); o, H = frame(v0, W, rig)
    else:
        v, W, rig, _ = B.make(sp, {}); o, H = frame(v, W, rig); names = list(MO); G = []
        for k in names: x, *_r = B.make({**sp, 'morph': sp['morph'] | {named(k, race): .5 + sp['morph'].get(named(k, race), 0)}}, {}); G.append((x[:NB] - v[:NB]) / .5 / H)
        G = np.array(G)
    X = (v[:NB] - o) / H; hw = W[:NB, rig.names.index('head')]; n = len(names); fk, sk = list(L['F']), list(L['S']); ear = np.zeros(NB, bool); ear[mh.tb('ears/l-ear-scale-incr')[0]] = ear[mh.tb('ears/r-ear-scale-incr')[0]] = True
    strip = lambda k: k[:-1] if k[-1] in 'LR' and k not in ONE else k
    # features move as units (shift + stretch about their middle), so lids, lips and nostrils keep their modelled shape
    GR = dict(eye=('eo', 'ei', 'eu', 'el'), nose=('tip', 'sub', 'wing'), ear=('et', 'eb', 'ex'), brow=('bi', 'bp', 'bo')) | ({} if cursed else dict(mouth=('mc', 'ult', 'ulb', 'llt', 'llb')))
    for g in list(GR):
        if not any(strip(k) in GR[g] for k in fk + sk): GR.pop(g)
    gof = {k: g for g, ks in GR.items() for k in ks}; gi = {g: i for i, g in enumerate(GR)}; single = sorted({strip(k) for k in fk + sk if strip(k) not in gof and k != 'top'}); si = {k: i for i, k in enumerate(single)}; Ng, Ns, No = len(GR), len(single), len(L['O']); MID = {g: [ID[k + 'L'] if k not in ONE else ID[k] for k in ks] for g, ks in GR.items()}
    face = np.where((hw > .8) & ~ear)[0]; oid = None; lo = np.array([MO[k][0] for k in names]); hi = np.array([MO[k][1] for k in names]); px = 480.
    for k, r in L.get('lim', {}).items(): lo[names.index(k)], hi[names.index(k)] = r
    smirk = 'asym' in L
    def parts(x): i = n + 12; return x[:n], x[n:i].reshape(2, 6), x[i:i + 5 * Ng].reshape(-1, 5), x[i + 5 * Ng:i + 5 * Ng + 3 * Ns].reshape(-1, 3), x[i + 5 * Ng + 3 * Ns:-2], x[-2:]
    def shape(w): return X + np.tensordot(w, G, 1) if n else X
    def off(k, Y, gp, sg, ex):
        """Offset of a landmark; the right side mirrors the left."""
        b = strip(k); m = -1 if (k not in ONE and k[-1] == 'R') else 1; p = Y[ID[k]] * [m, 1, 1]
        if k == 'top': return np.array([0, ex[0], 0])
        if b in gof:
            g = gof[b]; q = gp[gi[g]]; c0 = Y[MID[g]].mean(0) * ([0, 1, 1] if g in ('nose', 'mouth') else 1); r = np.array([q[0] if g not in ('nose', 'mouth') else 0, q[1], q[2]]) + (p - c0) * [q[3], q[4], 0]
            if b == 'mc' and smirk: r[1] += m * ex[1]
        else: r = sg[si[b]] * ([0, 1, 1] if k in ONE else 1)
        return r * [m, 1, 1]
    T = {k: np.array(x, float) for k, x in L['F'].items()}; Sd = {k: np.array(x, float) for k, x in L['S'].items()}
    # the head must also end up at the right size and height on the body: scale and vertical position come from the whole figure
    total = sp['height'] / sp['top']; hp = 760 / CROP[who]; sc = H / total * hp; ty = 15 + (1 - (o[1] + .5 * H) / total) * hp
    for q in (T, Sd): q['top'] = np.array([q.get('top', [380, 0])[0], 15 + (1 - sp['top']) * hp])
    wt = [np.array([2. if k in ('ulb', 'llt') and not cursed else .8 if k == 'top' else .3 if strip(k) in GR.get('ear', ()) else 1. for k in kk])[:, None] * ([1, 1] if not q else [1, 1]) for q, kk in enumerate((fk, sk))]
    def pts(x): w, c, gp, sg, oo, ex = parts(x); Y = shape(w); return Y, [proj(np.array([Y[ID[k]] + off(k, Y, gp, sg, ex) for k in kk]), c[q], q) for q, kk in enumerate((fk, sk))]
    def res(x):
        w, c, gp, sg, oo, ex = parts(x); Y, (pf, ps) = pts(x); r = [(pf - [T[k] for k in fk]) * wt[0] / px, (ps - [Sd[k] for k in sk]) * wt[1] / px]
        if oid is not None: q = Y[oid].copy(); q[:, 0] += oo * np.sign(q[:, 0]); r.append((proj(q, c[0], 0) - L['O']) * [1, .1] / px)
        return np.concatenate([a.ravel() for a in r] + [.015 * w, (gp * [.1, .1, .25, .08, .08]).ravel(), (sg * [.2, .2, .35]).ravel(), L.get('round', .45) * oo, .03 * ex, (c[:, :3] * [[.03, .03, .03], [.2, .2, .04]]).ravel()])
    x = np.concatenate([np.zeros(n), [0, 0, 0, sc, 380, ty], [0, 0, 0, sc, 300, ty], np.zeros(5 * Ng + 3 * Ns + No + 2)])
    for it in range(4):
        b = np.full(len(x), np.inf); a = -b
        if n: a[:n], b[:n] = lo - 1e-6, hi
        for q in (n, n + 6): a[q + 3], b[q + 3], a[q + 5], b[q + 5] = sc * .97, sc * 1.03, ty - 10, ty + 10; a[q:q + 3], b[q:q + 3] = -.45, .45
        s = least_squares(res, np.clip(x, a, b), bounds=(a, b), x_scale=np.r_[np.ones(n), [1, 1, 1, 600, 400, 400] * 2, np.ones(len(x) - n - 12) * .1], max_nfev=40); x = s.x; w, c, gp, sg, oo, ex = parts(x); Y = shape(w); P = proj(Y[face], c[0], 0); front = Y[face, 2] > -.2; oid = []
        for u, y in L['O']: y = np.clip(y, P[front, 1].min(), P[front, 1].max() - 8); k = np.where((np.abs(P[:, 1] - y) < 16) & front)[0]; oid.append(int(face[k[(P[k, 0] * (1 if u > 380 else -1)).argmax()]]))
    w, c, gp, sg, oo, ex = parts(x); Y, (pf, ps) = pts(x); er = np.linalg.norm(pf - [T[k] for k in fk], axis=1); es = np.linalg.norm(ps - [Sd[k] for k in sk], axis=1)
    print(who, 'error px front', er.mean().round(1), 'side', es.mean().round(1), 'worst', [(k, int(q)) for q, k in sorted(zip(np.r_[er, es], fk + sk))[-4:]], '| angles', np.degrees(c[:, :3]).round(0).tolist(), '|', {k.split('/')[-1]: round(float(q), 2) for k, q in zip(names, w) if abs(q) > .05}, '| units', {g: gp[i].round(2).tolist() for g, i in gi.items()}, 'crown', ex.round(3).tolist())
    src, of = [], []
    def put(p, q): src.extend([[p[0], p[1], p[2]], [-p[0], p[1], p[2]]] if abs(p[0]) > 1e-3 else [p]); of.extend([[q[0], q[1], q[2]], [-q[0], q[1], q[2]]] if abs(p[0]) > 1e-3 else [q])
    for g, ks in GR.items():
        for k in ks:
            for kk in ((k,) if k in ONE else (k + 'L',)): put(Y[ID[kk]].tolist(), off(kk, Y, gp, sg, ex * [1, 0]).tolist())
    for k in single: kk = k if k in ONE else k + 'L'; put(Y[ID[kk]].tolist(), off(kk, Y, gp, sg, ex).tolist())
    if smirk:
        for kk in ('mcL', 'mcR'): src.append(Y[ID[kk]].tolist()); of.append(off(kk, Y, gp, sg, ex).tolist())
        src, of = zip(*[(s_, o_) for j, (s_, o_) in enumerate(zip(src, of)) if j >= len(src) - 2 or min(np.linalg.norm(Y[ID[k]] - s_) for k in ('mcL', 'mcR')) > .01]); src, of = list(src), list(of)
    lev = {}
    for i, q in zip(oid, oo): lev.setdefault(round(float(Y[i, 1]), 1), []).append((i, q))
    for g in lev.values(): p = Y[g[0][0]] * [np.sign(Y[g[0][0], 0]), 1, 1]; put(p.tolist(), [float(np.mean([q[1] for q in g])), 0, 0])
    # the skull grows with the crown, the neck stays
    rng = np.random.default_rng(0); q = np.where((hw > .9) & ~ear & ((Y[:, 2] < -.1) | (Y[:, 1] > .87)) & (Y[:, 1] > .3) & (Y[:, 0] >= 0))[0]
    for i in rng.choice(q, 50, replace=False): put(Y[i].tolist(), [0, float(ex[0] * np.clip((Y[i, 1] - .45) / .55, 0, 1)), 0])
    q = np.where((hw > .02) & (hw < .5) & (Y[:, 0] >= 0))[0]
    for i in rng.choice(q, 25, replace=False): put(Y[i].tolist(), [0, 0, 0])
    src, of = np.array(src, float), np.array(of, float); _, u = np.unique(src.round(3), axis=0, return_index=True)
    return dict(drop=sorted({q for k in names for q in (named(k, race), named(k, race).replace('incr', 'decr'))}), morph=targets(dict(zip(names, map(float, w))), race), src=src[u].round(4).tolist(), off=of[u].round(4).tolist(), on='curse' if cursed else None, cam=c.round(4).tolist())


def overlay(who, R):
    """Landmarks on the sheet crops (green) against the finished model's vertices (red)."""
    import build_body as B, build; from PIL import Image, ImageDraw; import importlib, specs; importlib.reload(specs); sp = specs.CHARS[who]; D = {}
    if R['on']: v, W, rig, D = B.make(sp, sp['extra'] | {'_o': {U + 'caucasian/mouth-open': 1.}}); o, H = rig.face; build.stretch(sp, v, D, W, rig); v = D['curse']
    else: v, W, rig, D = B.make(sp, {}); o, H = rig.face
    Y = (v[:NB] - o) / H; p = '/tmp/claude-0/s/156566577954/scratchpad/chars/lm/'; im = Image.open(p + who + '_raw.png'); g = ImageDraw.Draw(im); L = LM[who]; E = []
    for s, (K, c) in enumerate(((L['F'], R['cam'][0]), (L['S'], R['cam'][1]))):
        for k, t in K.items(): q = proj(Y[ID[k]][None], np.array(c), s)[0]; a, b = np.array(t) + [760 * s, 0], q + [760 * s, 0]; E.append(np.hypot(*(a - b))); g.ellipse([*(a - 4), *(a + 4)], outline=(0, 220, 0), width=2); g.ellipse([*(b - 3), *(b + 3)], fill=(230, 0, 0)); g.line([*a, *b], fill=(230, 0, 0))
    im.save(p + who + '_fit.png'); print(who, 'built model, mean landmark error', round(float(np.mean(E)), 1), 'px of a', round(float(R['cam'][0][3])), 'px head')


if __name__ == '__main__':
    J = HERE + '/landfit.json'; A = json.load(open(J)) if os.path.exists(J) else {}; A = {k: x for k, x in A.items() if k not in sys.argv[1:]}; json.dump(A, open(J, 'w'))
    for w in sys.argv[1:] or LM: A[w] = solve(w); json.dump(A, open(J, 'w')); overlay(w, A[w])
