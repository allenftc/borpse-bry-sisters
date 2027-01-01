#!/usr/bin/env python3
"""Builds public/rpg/chars: python3 build.py [ids...] | anims. Needs numpy, scipy, numba, pillow and the CC0 sources (RPG_CHARS_DL)."""
import gzip, json, os, pickle, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
import mh, raster, hair as Hr, face as Fc, outfits as O, export as Ex
from build_body import make
from cloth import *
from wardrobe import Dresser
from parts import *
from specs import CHARS
U = 'expression/units/'
TMP = mh.CACHE + '/built'; os.makedirs(TMP, exist_ok=True)


def assemble(name):
    """Everything about one character as named parts (meshes + morphs), before export."""
    sp = CHARS[name]; race = max(sp['macro'].get('race', {'caucasian': 1}).items(), key=lambda x: x[1])[0]; race = race if race in ('african', 'asian') else 'caucasian'; e = U + race
    mor = {'blink': {e + '/eye-~-closure': 1.0 if not sp.get('squint') else .8}, 'open': {e + '/mouth-open': .55}}
    for k, t in sp.get('extra', {}).items(): mor[k] = t
    v, W, rig, D = make(sp, mor | ({'_o': {e + '/mouth-open': 1.}} if 'stretch' in sp else {})); stretch(sp, v, D) if 'stretch' in sp else 0; head = Hr.Head(v, W, rig); d = Dresser(v, W, rig, sp); sp['dress'](d)
    fp = Fc.face_parts(v, W, rig, D, sp); skin, sm = Fc.skin_mesh(v, W, D, d.hide); u = d.u; sk = sp['skin']
    img = Image.open(mh.ARA + f'textures/skin_{sk["tex"]}.jpg').convert('RGB'); img = Fc.grade(img, sk['tone'], sk.get('sat', 1), sk.get('blur', 0), sk.get('contrast', 1)); size = sk.get('size', 1024); im, uv = Fc.atlas(skin, img, size); skin.a['uv'] = uv; corner = np.array([1 - 8 / size, 8 / size]); hs = np.asarray(sk['tone'], float)
    im.paste(tuple(int(c * 255) for c in hs), (size - 20, size - 20, size, size)); tone = hs ** 2.2
    paint(skin, head, v, sp, tone); skin.a['rough'] = np.full(len(skin.v), .5)
    parts = []; hm = []
    if sp.get('hair'):
        kind, kw = sp['hair']; h, f = getattr(Hr, kind)(head, **kw); hm.append(h); ff = np.full(mh.NB, -1.); ff[head.m.a['id'].astype(int)] = f; q = np.clip(ff[skin.a['id'].astype(int)] / .035 + .35, 0, 1) * sp.get('scalp', .9); skin.a['col'] *= (1 - q + q * np.asarray(kw.get('col', (.012, .011, .011))) * 1.6 / tone.mean())[:, None] if 0 else 1; skin.a['col'] = skin.a['col'] * (1 - q[:, None]) + q[:, None] * np.asarray(kw.get('col', (.012, .011, .011))) * 1.5 / tone
    for fn in sp.get('after', []):
        for m, k in fn(d, rig, head, v, W, D, tone, corner): (hm if k == 'hair' else parts).append(m if k == 'hair' else (m, k))
    n = len(rig.names)
    def full(m):
        w = m.a['W']
        if w.shape[1] < n: m.a['W'] = np.pad(w, ((0, 0), (0, n - w.shape[1])))
        m.a.setdefault('nrm', Ex.weld_normals(m)); m.a.setdefault('ao', np.ones(len(m.v))); return m
    extra = [full(m) for m, k in parts if k == 'skin']; [m.a.setdefault('rough', np.full(len(m.v), .5)) for m in extra]
    S = join([skin] + extra) if 0 else None; keys = ('W', 'uv', 'nrm', 'col', 'ao', 'rough'); sel = lambda m: Mesh(m.v, m.t, {k: m.a[k] for k in keys if k in m.a})
    SK = join([sel(full(skin))] + [sel(m) for m in extra]); pad = len(SK.v) - len(skin.v); SM = {k: np.concatenate([x] + [getattr(m, 'morph', {}).get(k, np.zeros((len(m.v), 3))) for m in extra]) for k, x in sm.items()}
    cl = d.parts + [m for m, k in parts if k == 'cloth']; [full(m) for m in cl]; C = join([Mesh(m.v, m.t, {k: m.a[k] for k in ('W', 'uv', 'nrm', 'col', 'ao', 'mat')}) for m in cl])
    det = [m for m, _ in fp] + [m for m, k in parts if k == 'detail']; [full(m) for m in det]; [m.a.setdefault('rough', np.full(len(m.v), .4)) for m in det]; DT = join([sel(m) for m in det]); DM = {k: np.concatenate([x[k] for _, x in fp] + [getattr(m, 'morph', {}).get(k, np.zeros((len(m.v), 3))) for m, kk in parts if kk == 'detail']) for k in D}
    for M, t in ((SK, 'skin'), (DT, 'detail')): M.a['mat'] = np.stack([np.zeros(len(M.v)), M.a['rough'], np.zeros(len(M.v))], 1)
    out = {'skin': (SK, SM), 'cloth': (C, {}), 'detail': (DT, DM)}
    if hm: H = join([full(m) for m in hm]); out['hair'] = (H, {})
    occ = [SK, C] + ([hm_cap(H)] if hm else []); ao = Ex.ambient(occ, d.H); SK.a['ao'] = .35 + .65 * ao[0]; C.a['ao'] = .25 + .75 * ao[1]
    im.save(f'{Ex.OUT}/{name}.webp', quality=88, method=6); b = v[:mh.NB]; meta = dict(height=round(float(b[:, 1].max()), 4), leg=round(float(rig.J[rig.names.index('thighL')][1] - rig.J[rig.names.index('footL')][1]), 4), hip=round(float(rig.J[0][1]), 4), radius=round(float(min(.9, .13 * d.H + .12)), 3), armdown=sp.get('armdown', 56), head=[round(float(x), 4) for x in head.c], headh=round(float(head.h), 4), glow=sp.get('glow', 0))
    return out, rig, meta, d


def hm_cap(H): return Mesh(H.v, H.t, {'nrm': H.a['nrm']})


def stretch(sp, v, D):
    """Drag the open jaw far down for the cursed face."""
    d = D.pop('_o') - v; w = np.clip(-d[:, 1] / np.percentile(-d[:mh.NB, 1], 99.7), 0, 1); w[:mh.NB] = smooth(w[:mh.NB], raster.quads(mh.group('body')[0]), 3, .5); H = sp['stretch'] * .14 * sp['height']; c = D['curse']; c[:, 1] -= H * w; c[:, 2] += .1 * H * w; c[:, 0] *= 1 - .1 * w


def paint(skin, head, v, sp, tone):
    """Make-up in vertex colours: rosy cheeks, nose, ears, soft lips."""
    c = skin.a['col']; p = skin.v; b = v[:mh.NB]; f = sp.get('face', {}); blush = f.get('blush', .12); H = head.h
    for L, sg in (('l', 1), ('r', -1)):
        i, d = mh.tb(f'cheek/{L}-cheek-volume-incr'); w = np.linalg.norm(d, axis=1); cc = (b[i] * w[:, None]).sum(0) / w.sum(); k = np.exp(-(np.linalg.norm(p - cc, axis=1) / (.17 * H)) ** 2)[:, None] * blush; c *= 1 - k * np.array([-.1, .55, .45])
        i, d = mh.tb(f'ears/{L}-ear-scale-incr'); i = i[i < mh.NB]; e = b[i].mean(0); k = np.exp(-(np.linalg.norm(p - e, axis=1) / (.1 * H)) ** 2)[:, None] * blush * .8; c *= 1 - k * np.array([-.05, .4, .4])
    if 'stubble' in f:
        up, lo = (b[mh.tb(f'mouth/mouth-{k}lip-volume-incr')[0]] for k in ('upper', 'lower')); nz = b[mh.tb('nose/nose-point-up')[0]]; y0, y1 = up[:, 1].mean(), nz[:, 1].min(); mx = np.abs(up[:, 0]).max(); i = skin.a['id'].astype(int); zf = p[:, 2] > up[:, 2].mean() - .2 * H
        k = np.exp(-((p[:, 1] - (y0 + .055 * H)) / (.035 * H)) ** 2) * (np.abs(p[:, 0]) < mx * 1.05) * .8; k = np.maximum(k, np.clip((lo[:, 1].mean() - .05 * H - p[:, 1]) / (.06 * H), 0, 1) * (np.abs(p[:, 0]) < mx * 1.3) * .35 * (p[:, 1] > head.chin - .05 * H)); c *= 1 - (k * zf * f['stubble'])[:, None] * np.array([.85, .9, .9])
    skin.a['col'] = c


def run(name):
    out, rig, meta, d = assemble(name); Ex.write(name, rig, out, meta, CHARS[name].get('lod', (1, .42, .13))); pickle.dump((out, rig, meta), open(f'{TMP}/{name}.pkl', 'wb')); return name


def anims():
    import anims as A
    clips = A.build(); H, buf, o = {'bones': A.ANIM, 'clips': {}}, [], 0
    for n, (p, loop) in clips.items():
        Q, h = A.finish(p); q = np.round(Q * 32767).astype('<i2'); hh = np.round(h / 4 * 32767).astype('<i2'); b = q.tobytes() + hh.tobytes(); b += b'\0' * (-len(b) % 4); H['clips'][n] = dict(n=int(p.n), o=o, loop=int(loop), **({'stride': round(A.stride(p), 3)} if n in ('walk', 'run', 'sprint', 'walkBack', 'strafeL', 'strafeR', 'sneak') else {})); buf.append(b); o += len(b)
    j = json.dumps(H, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(len(j).to_bytes(4, 'little') + j + b''.join(buf), 9, mtime=0); open(Ex.OUT + '/anims.bin', 'wb').write(z); print('anims', {k: c['stride'] for k, c in H['clips'].items() if 'stride' in c}, len(clips), len(z) // 1024, 'KB')


if __name__ == '__main__':
    a = sys.argv[1:] or ['anims'] + list(CHARS)
    if 'anims' in a: anims(); a.remove('anims')
    if len(a) == 1: run(a[0])
    elif a:
        with ProcessPoolExecutor(3) as ex: list(ex.map(run, a))
