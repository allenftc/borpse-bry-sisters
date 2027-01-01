"""Procedural fabric array, hair strands and the shared eye/brow/teeth atlas."""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
import mh
from wardrobe import LAYERS

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/rpg/chars'); N = 512
r = np.random.default_rng(7); Yg, Xg = np.mgrid[0:N, 0:N] / N
def noise(beta=1., lo=0, hi=1e9, ax=(1, 1), seed=0):
    """Tileable filtered noise, unit variance."""
    q = np.random.default_rng(seed); f = np.fft.fft2(q.normal(size=(N, N))); k = np.hypot(np.fft.fftfreq(N)[:, None] * N * ax[1], np.fft.fftfreq(N)[None] * N * ax[0]); k[0, 0] = 1; a = np.real(np.fft.ifft2(f * k ** -beta * (k >= lo) * (k <= hi))); return a / a.std()
def tri(x): return np.abs((x % 1) * 2 - 1)
def bump(x): return np.sqrt(np.clip(1 - (2 * (x % 1) - 1) ** 2, 0, 1))
def fabric(name):
    """-> albedo (N,N,3) in 0..1, height (in texels), roughness"""
    f = noise(.6, 4, seed=1); g = noise(0, 60, seed=2); big = noise(1.6, 1, 8, seed=3); al = np.ones((N, N, 3)) * .9; ro = np.full((N, N), .88); h = g * .15
    def weave(n, twill=0):
        x, y = Xg * n, Yg * n; i, j = np.floor(x), np.floor(y); over = ((i + j) % 2 == 0) if not twill else ((i - j) % 4 < 2); return np.where(over, bump(x) * (.55 + .45 * bump(y * 1.)), bump(y) * (.55 + .45 * bump(x)) * .82), over
    if name in ('cotton', 'linen', 'plaid', 'stripe'):
        w, o = weave(64 if name != 'linen' else 48); w = w * (1 + .12 * noise(0, 20, ax=(.1, 1), seed=5)) + noise(.3, 8, ax=(.06, 1), seed=6) * (.1 if name != 'linen' else .24) + noise(.3, 8, ax=(1, .06), seed=8) * (.1 if name != 'linen' else .24); h = w * 1.5; al *= (.82 + .16 * np.clip(w, 0, 1.3) + .012 * f)[..., None]
        if name == 'plaid':
            def band(c, w): return np.clip((w - np.abs((Xg - c + .5) % 1 - .5)) * N / 2, 0, 1)
            a = np.maximum(band(.25, .125), 0); thin = np.maximum(band(.68, .016), band(.82, .016)); fine = band(.75, .004); red, blk, ol = np.array([.34, .045, .035]), np.array([.02, .018, .018]), np.array([.36, .22, .12]); cx = red + (blk - red) * (a * .92)[..., None]; cx = cx + (blk - cx) * (thin * .8)[..., None]; cx = cx + (ol - cx) * (fine * .75)[..., None]; cy = cx.transpose(1, 0, 2); tw = ((np.floor(Xg * 128) + np.floor(Yg * 128)) % 4 < 2)[..., None]; c = np.where(tw, cx, cy) * .55 + (cx + cy) * .225; al = c / .36 * al; al = np.clip(al, 0, 1)
        if name == 'stripe': al *= np.where((Xg * 4) % 1 < .5, 1, .55)[..., None]
    elif name in ('twill', 'denim'):
        n = 40; d = (Xg + Yg) * n * 2; line = bump(d + .12 * noise(.5, 20, seed=9)); cross = bump(Yg * n * 4); w = line * (.75 + .25 * cross); h = w * 1.8 + noise(.3, 10, ax=(1, .05), seed=6) * .25; slub = noise(.4, 6, ax=(1, .04), seed=10)
        al *= (.78 + .2 * w + .03 * slub + .02 * big)[..., None]
        if name == 'denim': k = np.clip(.5 + .5 * (1 - w) * 1.3 + .09 * slub, 0, 1.3)[..., None]; al = np.array([1., 1, 1]) * (1 - k * .62); al = al / al.max()
    elif name == 'fleece':
        h = noise(.25, 30, 170, seed=11) * .7 + noise(.6, 4, 40, seed=12) * .6; al *= (.9 + .03 * h + .02 * big)[..., None]; fl = noise(0, 90, seed=13); al *= (1 - .18 * np.clip(fl - 1.9, 0, 1))[..., None]; ro[:] = .96
    elif name == 'rib':
        x = bump(Xg * 24); h = x * 4 + bump(Yg * 70 + .5 * np.floor(Xg * 48)) * .6; al *= (.6 + .36 * x)[..., None]
    elif name in ('leather', 'suede'):
        # cell-like grain from distance to scattered points
        from scipy.spatial import cKDTree
        P = r.random((2600, 2)); Q = np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d, _ = cKDTree(Q).query(np.stack([Xg, Yg], -1).reshape(-1, 2), k=2); c = np.clip((d[:, 1] - d[:, 0]).reshape(N, N) * 60, 0, 1); cr = noise(1.3, 3, 60, seed=14); h = c * 1.5 + cr * .5 + np.clip(-np.abs(noise(1.4, 2, 30, seed=15)) + .08, 0, 1) * -14
        al *= (.72 + .2 * c + .05 * big + .03 * cr)[..., None]; ro = .55 - .12 * c + .05 * big
        if name == 'suede': h = h * .35 + g * .5; al = np.ones((N, N, 3)) * (.86 + .05 * big + .04 * f + .03 * g)[..., None]; ro[:] = .93
    elif name == 'quilt':
        n = 2; a, b = (Xg + Yg) * n, (Xg - Yg) * n; da, db = tri(a + .5), tri(b + .5); da, db = 1 - da, 1 - db; e = np.minimum(da, db); puff = 1 - (1 - np.clip(e * 1.6, 0, 1)) ** 2.2; pu = noise(1., 6, 50, seed=16) * np.exp(-e * 5); w, _ = weave(96); st = np.clip(1 - e * 26, 0, 1); dash = (bump(np.where(da < db, b, a) * 9) > .55); h = puff * 20 + pu * 1.6 + w * .5 - st * 3 + st * dash * 3; al *= (.78 + .13 * puff + .04 * big + .035 * f - .2 * st * ~dash + .12 * st * dash + .03 * pu)[..., None]; ro[:] = .85
    elif name == 'rubber': h = noise(.3, 30, seed=17) * .3; al *= (.94 + .02 * big)[..., None]; ro = .62 + .05 * f
    elif name == 'metal': b = noise(.2, 10, ax=(.02, 1), seed=18); h = b * .35 + noise(1.2, 2, 20, seed=19) * .8; al *= (.92 + .03 * b + .02 * big)[..., None]; ro = np.clip(.32 + .06 * b + .07 * noise(1, 2, 60, seed=20), .15, .8)
    elif name == 'scale':
        n = 6; best = np.full((N, N), -1e9); al1 = np.ones((N, N))
        for row in range(-1, 2 * n + 2):
            cy = row / (2 * n); off = (row % 2) * .5; x = ((Xg * n + off) % 1 - .5) * 2; y = ((Yg - cy + .5) % 1 - .5) * n; k = (y > -.1) & (y < 1) & (np.abs(x) < np.sqrt(np.clip(1 - np.clip(y - .25, 0, 1) ** 2 / .5625, 0, 1))); z = y * 14 + 6 * (1 - x ** 2); up = k & (z > best * 0 + np.where(best < -1e8, -1e9, best - 1e9 * 0)); m = k & ((z > best) | (best < -1e8)); best = np.where(m, z, best); al1 = np.where(m, .7 + .3 * np.clip(1 - np.abs(x), 0, 1) ** .5, al1)
        h = np.where(best < -1e8, 0, best); al *= al1[..., None]; ro[:] = .38
    elif name == 'brocade':
        a = np.arctan2(tri(Yg * 2) - .5, tri(Xg * 2) - .5); q = np.hypot(tri(Yg * 2) - .5, tri(Xg * 2) - .5); pet = q < .2 + .13 * np.cos(a * 6); ring = np.abs(q - .42) < .022; dot = np.hypot(tri(Yg * 2 + .5) - .5, tri(Xg * 2 + .5) - .5) < .1; m = np.asarray(Image.fromarray(((pet & (q > .07)) | ring | dot).astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(1)), float) / 255; w, _ = weave(96); h = m * 5 + w * .8; gold = np.array([1., .72, .28]); base = np.array([.5, .5, .5]); al = (base + (gold - base) * m[..., None]) * (.85 + .12 * w)[..., None]; ro = .85 - .45 * m
    return np.clip(al, 0, 1), h, np.clip(ro, .05, 1)


def fabrics():
    A, B = [], []
    for n in LAYERS:
        a, h, ro = fabric(n); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; l = np.sqrt(dx * dx + dy * dy + 1); A.append(a ** (1 / 2.2)); B.append(np.stack([.5 - dx / l / 2, .5 + dy / l / 2, ro], -1))
    for f, x, q in (('fabric.webp', A, 84), ('fabric_n.webp', B, 86)): Image.fromarray((np.concatenate(x) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{f}', quality=q, method=6)


def hair():
    """Column 0-2: fine, medium, spiky tufts; 3: one dense lock for curls. RGB = strand light/dark, A = coverage."""
    S = 2; W, H = 512, 512; a = np.zeros((H * S, W * S)); c = np.ones((H * S, W * S)) * .5; q = np.random.default_rng(4)
    for col, (cnt, wd, sp) in enumerate([(70, 2.6, .42), (46, 3.4, .44), (26, 5.5, .4), (60, 4, .46)]):
        x0 = (col + .5) * 128 * S
        for _ in range(cnt):
            b = q.uniform(-1, 1) * sp * 128 * S; tip = b * q.uniform(.45, .95) + q.normal() * 8 * S; ln = q.uniform(.62, 1) if col < 3 else 1; w = wd * S * q.uniform(.6, 1.2); k = q.uniform(.35, 1); wob = q.normal() * 5 * S
            for y in range(int(H * S * ln)):
                t = y / (H * S * ln); x = x0 + b * (1 - t) + tip * t + wob * np.sin(t * 3); ww = w * (1 - t ** 2.2) if col < 3 else w; i = np.arange(int(x - ww), int(x + ww) + 1); i = i[(i >= col * 128 * S + 2) & (i < (col + 1) * 128 * S - 2)]
                a[y, i] = 1; c[y, i] = k * (1 - .5 * (np.abs(i - x) / (ww + 1)) ** 2)
    im = np.stack([c, c, c, a], -1); im = im.reshape(H, S, W, S, 4).mean((1, 3)); A = im[..., 3]; rgb = Image.fromarray((im[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.5))
    Image.merge('RGBA', [rgb] * 3 + [Image.fromarray((A * 255).astype(np.uint8))]).transpose(Image.FLIP_TOP_BOTTOM).save(f'{OUT}/hair.webp', quality=82, alpha_quality=90, method=6, exact=True)


# detail atlas: eyes on the left half, face bits on the right
RECT = {'eye': (0, 0, .5, .5), 'eye2': (0, .5, .5, .5), 'teeth': (.5, 0, .25, .25), 'tongue': (.75, 0, .25, .25), 'brow0': (.5, .25, .25, .125), 'brow1': (.75, .25, .25, .125), 'brow2': (.5, .375, .25, .125), 'brow3': (.75, .375, .25, .125), 'lash': (.5, .5, .25, .125), 'eye3': (.5, .75, .25, .25), 'plain': (.97, .97, .02, .02), 'glow': (.9, .97, .02, .02)}
def detail():
    S = 1024; im = Image.new('RGBA', (S, S), (255, 255, 255, 255)); T = mh.ARA + 'textures/'
    def put(k, img, bg=None):
        x, y, w, h = (int(v * S) for v in RECT[k]); img = img.convert('RGBA').resize((w, h), Image.LANCZOS)
        if bg: b = Image.new('RGBA', (w, h), bg); b.alpha_composite(img); img = b
        im.paste(img, (x, y))
    put('eye', Image.open(T + 'eyes_blackbrown.png'), (190, 180, 175, 255)); put('eye2', Image.open(T + 'eyes_brown.png'), (190, 180, 175, 255)); put('eye3', Image.open(T + 'eyes_grey.png'), (190, 180, 175, 255)); put('teeth', Image.open(T + 'teeth_teeth_base.png'), (200, 120, 110, 255)); put('tongue', Image.new('RGBA', (8, 8), (205, 95, 95, 255)))
    for i, n in enumerate(('003', '008', '009', '001')): put(f'brow{i}', Image.open(T + f'eyebrows_eyebrow{n}.png'))
    put('lash', Image.open(T + 'eyelashes_eyelashes02.png')); im.save(f'{OUT}/detail.webp', quality=88, method=6, exact=True)


if __name__ == '__main__':
    for f in sys.argv[1:] or ['fabrics', 'hair', 'detail']: globals()[f]()
