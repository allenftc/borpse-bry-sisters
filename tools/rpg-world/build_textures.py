#!/usr/bin/env python3
"""Builds public/rpg/world textures from CC0/MIT sources plus procedural generators.

  python3 -I tools/rpg-world/build_textures.py <dl dir> <fitout webp dir> <out dir> [id ...]

<dl dir> holds the unpacked npm packages, <fitout webp dir> the images pulled out of the fitout GLBs.
Every material gives  <id>_c.webp (sRGB colour), <id>_n.webp (OpenGL normal), <id>_m.webp (R=AO G=roughness B=metalness or height).
"""
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

DL, FIT, OUT = sys.argv[1:4]
ONLY = set(sys.argv[4:])
ENV = f'{DL}/x_aframe-enviropacks-0.10.0/package/asset'
N2D = f'{DL}/x_nice2dev-assets-2d-1.2.0/package/files/textures'
EZ = f'{DL}/x_dgreenheck-ez-tree-1.1.0/package/src/lib/assets'
rng = np.random.default_rng(7)


def img(p, size=1024, mode='RGB'):
    return np.asarray(Image.open(p).convert(mode).resize((size, size), Image.LANCZOS)).astype(np.float32) / 255


def gray(a):
    return a @ np.array([0.3, 0.59, 0.11], np.float32) if a.ndim == 3 else a


def blur(a, s):
    if a.ndim == 3:
        return np.stack([nd.gaussian_filter(a[..., i], s, mode='wrap') for i in range(a.shape[2])], -1)
    return nd.gaussian_filter(a, s, mode='wrap')


def norm01(a):
    lo, hi = np.percentile(a, 0.5), np.percentile(a, 99.5)
    return np.clip((a - lo) / (hi - lo + 1e-6), 0, 1)


def noise(n, cells, octaves=5, gain=0.5, seed=0):
    """Tileable value-noise fbm in 0..1."""
    r = np.random.default_rng(seed)
    out = np.zeros((n, n), np.float32)
    amp = 1.0
    for _ in range(octaves):
        if cells > n:
            break
        g = r.random((cells, cells), np.float32)
        t = np.arange(n) * cells / n
        i = t.astype(int)
        f = (t - i) ** 2 * (3 - 2 * (t - i))
        j = (i + 1) % cells
        a = g[i][:, i] * (1 - f) + g[i][:, j] * f
        b = g[j][:, i] * (1 - f) + g[j][:, j] * f
        out += amp * (a * (1 - f[:, None]) + b * f[:, None])
        amp *= gain
        cells *= 2
    return norm01(out)


def normal_from(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-gx, gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def height_from_colour(c):
    """Cheap photo-to-height: band-passed luminance."""
    g = gray(c)
    return norm01(0.5 * (g - blur(g, 3)) + 0.8 * (blur(g, 1) - blur(g, 12)) + 0.5 * (blur(g, 4) - blur(g, 40)))


def ao_from(h, s=6, k=1.6):
    return np.clip(1 - k * np.clip(blur(h, s) - h, 0, 1), 0, 1)


def flip(n):
    n = n.copy()
    n[..., 1] = 1 - n[..., 1]
    return n


def grade(c, sat=1.0, gain=1.0, mean=None, gamma=1.0):
    c = np.clip(c, 0, 1) ** gamma
    g = gray(c)[..., None]
    c = g + (c - g) * sat
    if mean is not None:
        c = c * (np.array(mean, np.float32) / (c.mean((0, 1)) + 1e-5))
    return np.clip(c * gain, 0, 1)


def delight(c, s=90, k=0.7):
    """Flatten large-scale brightness so tiling shows less."""
    g = blur(gray(c), s)
    return np.clip(c * ((1 - k) + k * g.mean() / (g + 1e-3))[..., None], 0, 1)


def sv(a, name, q):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)


def save(id, c, n, ao, rough, b=None, size=None):
    sh = c.shape[:2]
    f = lambda v: np.broadcast_to(np.asarray(v, np.float32), sh)
    m = np.stack([f(ao), f(rough), f(0 if b is None else b)], -1)
    if size and size != sh[0]:
        rs = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)) / 255.0
        c, n, m = rs(c), rs(n), rs(m)
    sv(c, id + '_c', 82)
    sv(n, id + '_n', 84)
    sv(m, id + '_m', 74)
    print(id, c.shape[0], [round(float(x), 2) for x in c.reshape(-1, 3).mean(0)], sum(os.path.getsize(f'{OUT}/{id}_{k}.webp') for k in 'cnm') // 1024, 'KB')


TASKS = {}


def task(f):
    TASKS[f.__name__.lstrip('_')] = f
    return f


def env(folder, stem, ao='ao'):
    p = f'{ENV}/{folder}_2k_jpg/{stem}'
    return img(f'{p}_diff_2k.jpg'), img(f'{p}_nor_2k.jpg'), gray(img(f'{p}_{ao}_2k.jpg')), gray(img(f'{p}_rough_2k.jpg'))


def fit(id):
    m = img(f'{FIT}/{id}_2.webp', 512)
    return img(f'{FIT}/{id}_0.webp', 512), img(f'{FIT}/{id}_1.webp', 512), m


# ── terrain layers ──────────────────────────────────────────────────────────
@task
def grass():
    """Top-down turf: tens of thousands of painted blades over thatch."""
    S = 2048
    thatch = img(f'{N2D}/polyhaven/forrest_ground_01_diff_1k.jpg', S)
    base = Image.fromarray((np.clip(grade(thatch, 0.9, 1, (0.17, 0.16, 0.08)), 0, 1) * 255).astype(np.uint8))
    hgt = Image.new('L', (S, S), 20)
    d, dh = ImageDraw.Draw(base), ImageDraw.Draw(hgt)
    patch = noise(S, 5, 4, seed=3)
    tint = noise(S, 9, 4, seed=4)
    count = 52000
    for i in range(count):
        t = i / count
        x, y = rng.random(2) * S
        if patch[int(y), int(x)] < 0.18 and rng.random() < 0.6:
            continue
        a = rng.random() * 6.283
        L = (26 + rng.random() * 46) * (0.8 + patch[int(y), int(x)] * 0.5)
        w = 2.6 + rng.random() * 2.6
        bend = (rng.random() - 0.5) * 1.5
        pts = [(x + np.cos(a + bend * s) * L * s, y + np.sin(a + bend * s) * L * s) for s in (0, 0.35, 0.7, 1)]
        k = 0.45 + 0.55 * t
        dry = rng.random() < 0.10 + 0.16 * (tint[int(y), int(x)] > 0.6)
        col = np.array([0.52, 0.47, 0.25]) if dry else np.array([0.265 + 0.10 * tint[int(y), int(x)], 0.355 + 0.06 * rng.random(), 0.135])
        col = col * (k * (0.75 + 0.5 * rng.random()))
        left, right = [], []
        for j, (px, py) in enumerate(pts):
            ww = w * (1, 1.1, 0.75, 0.1)[j] / 2
            left.append((px - np.sin(a) * ww, py + np.cos(a) * ww))
            right.append((px + np.sin(a) * ww, py - np.cos(a) * ww))
        poly = left + right[::-1]
        c8 = tuple(int(255 * min(1, v)) for v in col)
        h8 = int(50 + 190 * t + 15 * rng.random())
        for ox in (-S, 0, S):
            if not (-90 < x + ox < S + 90):
                continue
            for oy in (-S, 0, S):
                if -90 < y + oy < S + 90:
                    q = [(px + ox, py + oy) for px, py in poly]
                    d.polygon(q, fill=c8)
                    dh.polygon(q, fill=h8)
    c = np.asarray(base.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
    h = np.asarray(hgt.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
    hh = blur(h, 0.7)
    ao = np.clip(0.45 + 0.75 * norm01(h - blur(h, 10) * 0.5), 0, 1)
    save('grass', c, normal_from(hh, 2.4), ao, 0.86 - 0.12 * h, norm01(h))


@task
def dirt():
    c = delight(img(f'{N2D}/polyhaven/grass_path_3_diff_1k.jpg'))
    h = height_from_colour(c)
    c = grade(c, 1.1, 1, (0.375, 0.295, 0.21))
    save('dirt', c, normal_from(blur(h, 0.8), 4), ao_from(h), 0.94 - 0.1 * h, h)


@task
def forest():
    c, n, ao, r = env('forrest_ground_03', 'forrest_ground_03', 'AO')
    moss = noise(1024, 4, 5, seed=11) ** 1.5
    c = grade(delight(c), 1.05, 1, (0.235, 0.17, 0.105))
    green = np.array([0.55, 0.95, 0.30])
    c = c * (1 - 0.55 * moss[..., None]) + c * green * 0.55 * moss[..., None] * 1.6
    save('forest', c, n, ao, np.clip(r, 0.6, 1), height_from_colour(c))


@task
def rock():
    c, n, ao, r = env('rock_05', 'rock_05')
    c = grade(delight(c), 0.42, 1, (0.36, 0.34, 0.315))
    d = gray(img(f'{ENV}/rock_05_2k_jpg/rock_05_disp_2k.jpg'))
    save('rock', c, n, ao, np.clip(r * 1.05, 0.5, 1), norm01(d))


@task
def mossrock():
    c, n, ao, r = env('mossy_rock', 'mossy_rock')
    save('mossrock', grade(delight(c), 0.85, 1, (0.27, 0.28, 0.17)), n, ao, r, norm01(gray(img(f'{ENV}/mossy_rock_2k_jpg/mossy_rock_disp_2k.jpg'))))


@task
def sand():
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    w = noise(n, 3, 4, seed=21) * 0.9 + noise(n, 7, 3, seed=22) * 0.25
    rip = np.sin(2 * np.pi * (y * 11 + w * 2.0)) * 0.5 + 0.5
    rip = rip ** 1.5 * (0.35 + 0.65 * noise(n, 4, 3, seed=23))
    grain = rng.random((n, n), np.float32)
    h = 0.55 * rip + 0.35 * noise(n, 16, 5, seed=24) + 0.06 * blur(grain, 0.7)
    photo = delight(img(f'{N2D}/polyhaven/sand_01_diff_1k.jpg'), 60, 0.9)
    k = gray(photo)
    c = np.array([0.70, 0.545, 0.37]) * (0.80 + 0.24 * norm01(h)[..., None] + 0.5 * (k - k.mean())[..., None] + 0.16 * (grain[..., None] - 0.5))
    save('sand', np.clip(c, 0, 1), normal_from(blur(h, 0.8), 6), ao_from(norm01(h), 8, 0.6), 0.93, norm01(h))


@task
def sandstone():
    c, n, ao, r = env('sandstone_cracks', 'sandstone_cracks', 'AO')
    save('sandstone', grade(delight(c), 0.85, 1, (0.62, 0.47, 0.32)), n, ao, r, norm01(ao + 0.4 * height_from_colour(c)))


def stones(n, cells, seed, round_=1.0):
    """Tileable voronoi pebbles: height, cell id noise, distance to the edge."""
    r = np.random.default_rng(seed)
    pts = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1).reshape(-1, 2) + r.random((cells * cells, 2)) * 0.95) / cells
    from scipy.spatial import cKDTree
    t = cKDTree(pts, boxsize=1.0)
    y, x = np.mgrid[0:n, 0:n] / n
    wob = np.stack([noise(n, 16, 3, seed=seed + 1), noise(n, 16, 3, seed=seed + 2)], -1).reshape(-1, 2) * 0.25 / cells
    q = (np.stack([x, y], -1).reshape(-1, 2) + wob) % 1.0
    d, i = t.query(q, k=2)
    e = (d[:, 1] - d[:, 0]).reshape(n, n) * cells
    ids = r.random((cells * cells, 4))[i[:, 0]].reshape(n, n, 4)
    h = np.clip(e * 1.6, 0, 1) ** (0.5 * round_)
    return h.astype(np.float32), ids.astype(np.float32), e


@task
def gravel():
    n = 1024
    h1, id1, _ = stones(n, 26, 5)
    h2, id2, _ = stones(n, 60, 6)
    a = h1 * (0.55 + 0.45 * id1[..., 0]) * (id1[..., 1] > 0.35)
    b = h2 * 0.45 * (0.5 + 0.5 * id2[..., 0])
    top = a > b
    h = np.maximum(a, b)
    idn = np.where(top[..., None], id1, id2)
    c = np.stack([0.40 + 0.20 * (idn[..., 2] - 0.5) + 0.07 * idn[..., 3], 0.375 + 0.20 * (idn[..., 2] - 0.5) + 0.02 * idn[..., 3], 0.345 + 0.19 * (idn[..., 2] - 0.5)], -1)
    c *= (0.35 + 0.7 * np.clip(h * 1.6, 0, 1))[..., None] * (0.85 + 0.3 * noise(n, 40, 4, seed=9))[..., None]
    save('gravel', c, normal_from(blur(h, 1.0), 9), np.clip(0.3 + h * 1.3, 0, 1), 0.88, norm01(h))


@task
def asphalt():
    n = 1024
    h1, id1, _ = stones(n, 130, 31)
    big = noise(n, 4, 5, seed=32)
    crack = np.abs(noise(n, 5, 6, 0.55, seed=33) - 0.5)
    crack = np.clip(1 - crack / 0.006, 0, 1) * (noise(n, 3, 3, seed=34) > 0.55)
    crack = np.clip(blur(crack, 0.8) * 1.6, 0, 1)
    v = 0.155 + 0.05 * (big - 0.5) + 0.11 * (id1[..., 0] - 0.5) * (id1[..., 1] > 0.3) + 0.05 * (h1 - 0.6)
    tar = noise(n, 3, 4, seed=35) > 0.74
    v = v * np.where(blur(tar.astype(np.float32), 3) > 0.5, 0.88, 1)
    v = v * (1 - 0.72 * crack)
    c = np.stack([v * 1.03, v, v * 0.96], -1)
    h = 0.5 * h1 * (0.4 + 0.6 * id1[..., 2]) + 0.3 - 0.6 * crack
    save('asphalt', c, normal_from(blur(h, 0.9), 3), 1 - 0.5 * crack, 0.82 + 0.1 * id1[..., 3], norm01(h))


@task
def snow():
    p = f'{ENV}/Snow004_2K-JPG/Snow004_2K'
    c = grade(img(p + '_Color.jpg'), 0.5, 1, (0.86, 0.89, 0.93))
    save('snow', c, flip(img(p + '_Normal.jpg')), 1, np.clip(gray(img(p + '_Roughness.jpg')), 0.55, 1), norm01(gray(img(p + '_Displacement.jpg'))), 512)


# ── building materials ─────────────────────────────────────────────────────
@task
def concrete():
    c = img(f'{N2D}/ambientcg/Concrete034_1K-JPG_Color.jpg')
    st = noise(1024, 3, 6, seed=41)
    h = height_from_colour(c)
    c = grade(c, 1, 1, (0.53, 0.52, 0.50)) * (0.82 + 0.3 * st[..., None])
    save('concrete', c, normal_from(blur(h, 1), 2.2), ao_from(h, 6, 0.7), 0.8 + 0.12 * st, None)


@task
def planks():
    c, n, ao, r = env('brown_planks_04', 'brown_planks_04')
    save('planks', grade(c, 1.15, 1, (0.40, 0.30, 0.215)), n, ao, r)


@task
def bark():
    c, n, ao, r = env('bark_brown_02', 'bark_brown_02')
    save('bark', grade(c, 0.8, 1, (0.30, 0.25, 0.185)), n, ao, r, None, 512)


@task
def wood():
    c, n, m = fit('wall.walnut')
    c = grade(c, 1.0, 1, (0.50, 0.34, 0.21))
    h = height_from_colour(c)
    save('wood', c, normal_from(blur(h, 0.7), 0.8), ao_from(h, 4, 0.5), 0.55 + 0.2 * (1 - h))


@task
def woodfloor():
    p = f'{ENV}/WoodFloor041_2K-JPG/WoodFloor041_2K'
    save('woodfloor', grade(img(p + '_Color.jpg'), 1.1, 1, (0.36, 0.25, 0.155)), flip(img(p + '_Normal.jpg')), gray(img(p + '_AmbientOcclusion.jpg')), np.clip(gray(img(p + '_Roughness.jpg')), 0.35, 1))


@task
def plaster():
    c, n, m = fit('wall.plaster-white')
    save('plaster', grade(delight(c, 50, 0.6), 0.9, 1, (0.78, 0.75, 0.69)), n, m[..., 0], np.clip(m[..., 1], 0.7, 1))


@task
def plasterclay():
    c, n, m = fit('wall.plaster-clay')
    st = noise(512, 3, 5, seed=51)[..., None]
    save('plasterclay', grade(c, 0.9, 1, (0.66, 0.485, 0.33)) * (0.86 + 0.26 * st), n, m[..., 0], np.clip(m[..., 1], 0.75, 1))


@task
def brickred():
    c, n, m = fit('wall.brick-red')
    save('brickred', grade(c, 0.85, 0.8), n, m[..., 0] * 0.5 + 0.5, np.clip(m[..., 1], 0.7, 1))


@task
def brickwhite():
    c, n, m = fit('wall.brick-white')
    save('brickwhite', grade(c, 0.8, 1.1), n, m[..., 0], np.clip(m[..., 1], 0.7, 1))


@task
def stone():
    c = img(f'{N2D}/polyhaven/stone_brick_wall_001_diff_1k.jpg')
    h = height_from_colour(blur(c, 1.0))
    c = grade(c, 0.45, 1, (0.40, 0.375, 0.335))
    save('stone', c, normal_from(blur(h, 1.2), 5), ao_from(h, 8, 1.2), 0.88)


@task
def tile():
    c, n, m = fit('floor.tile')
    save('tile', grade(c, 0.9, 1.05), n, m[..., 0], np.clip(m[..., 1] * 0.75, 0.25, 1))


@task
def metal():
    p = f'{ENV}/Metal009_2K-JPG/Metal009_2K'
    save('metal', grade(img(p + '_Color.jpg'), 1, 1, (0.56, 0.57, 0.58)), flip(img(p + '_Normal.jpg')), 1, np.clip(gray(img(p + '_Roughness.jpg')) * 0.8 + 0.12 * noise(1024, 5, 5, seed=61), 0.22, 0.7), 1, 512)


@task
def rust():
    n = 1024
    a = noise(n, 5, 7, 0.6, seed=71)
    b = noise(n, 24, 5, 0.6, seed=72)
    k = np.clip((a * 0.75 + b * 0.35 - 0.42) * 4, 0, 1)[..., None]
    deep, orange, dark = np.array([0.33, 0.15, 0.07]), np.array([0.56, 0.29, 0.12]), np.array([0.20, 0.115, 0.08])
    r = deep * (1 - b[..., None]) + orange * b[..., None]
    r = r * (1 - 0.5 * noise(n, 60, 3, seed=73)[..., None]) + dark * 0.2
    steel = np.array([0.38, 0.37, 0.36]) * (0.8 + 0.3 * noise(n, 8, 5, seed=74)[..., None])
    c = steel * (1 - k) + r * k
    h = k[..., 0] * (0.5 + 0.5 * b)
    save('rust', c, normal_from(blur(h, 0.8), 3), ao_from(h, 5, 0.6), 0.45 + 0.45 * k[..., 0], 1 - 0.85 * k[..., 0], 512)


@task
def gold():
    """Neutral beaten metal; gold and copper are tints of it."""
    n = 512
    h1, id1, e = stones(n, 14, 81, 2.0)
    bump = np.clip(e, 0, 1)
    bump = blur(1 - (1 - bump) ** 2, 3)
    sc = noise(n, 6, 6, seed=82)
    c = np.ones((n, n, 3)) * (0.88 + 0.12 * sc[..., None])
    save('gold', c, normal_from(blur(bump, 2), 2.2), 0.75 + 0.25 * bump, 0.22 + 0.22 * sc, 1)


@task
def fabric():
    c, n, m = fit('fabric.linen')
    g = gray(c)
    save('fabric', np.clip((g / g.mean())[..., None] * np.array([0.80, 0.79, 0.77]), 0, 1), n, m[..., 0], 0.92)


@task
def carpet():
    c, n, m = fit('floor.carpet-wool')
    g = gray(c)
    save('carpet', np.clip((g / g.mean())[..., None] * np.array([0.66, 0.65, 0.62]), 0, 1), n, m[..., 0], 0.97)


@task
def leather():
    c, n, m = fit('fabric.leather')
    save('leather', grade(c, 0.9, 1, (0.36, 0.20, 0.11)), n, m[..., 0], np.clip(m[..., 1] * 0.8, 0.35, 1))


@task
def hay():
    S = 1536
    base = Image.new('RGB', (S, S), (70, 48, 18))
    hgt = Image.new('L', (S, S), 10)
    d, dh = ImageDraw.Draw(base), ImageDraw.Draw(hgt)
    cnt = 17000
    for i in range(cnt):
        t = i / cnt
        x, y = rng.random(2) * S
        a = rng.normal(0, 0.5) + (np.pi / 2 if rng.random() < 0.12 else 0)
        L = 50 + rng.random() * 150
        w = int(3 + rng.random() * 4)
        k = (0.4 + 0.6 * t) * (0.75 + 0.4 * rng.random())
        col = np.array([0.80, 0.62, 0.30]) if rng.random() < 0.85 else np.array([0.66, 0.62, 0.32])
        c8 = tuple(int(min(255, 255 * v * k)) for v in col)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                X, Y = x + ox, y + oy
                if -210 < X < S + 210 and -210 < Y < S + 210:
                    q = [(X, Y), (X + np.cos(a) * L, Y + np.sin(a) * L)]
                    d.line(q, fill=c8, width=w)
                    dh.line(q, fill=int(40 + 200 * t), width=w)
    c = np.asarray(base.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
    h = np.asarray(hgt.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
    save('hay', c, normal_from(blur(h, 0.9), 3), np.clip(0.4 + 0.8 * h, 0, 1), 0.85)


@task
def rooftile():
    """Terracotta barrel tiles: 6 columns by 5 courses."""
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    cols, rows = 6, 5
    row = np.floor(y * rows)
    col = np.floor(x * cols)
    fx, fy = x * cols - col, y * rows - row
    barrel = np.sqrt(np.clip(1 - ((fx - 0.5) / 0.5) ** 2, 0, 1))
    valley = 1 - barrel
    lip = np.clip(fy, 0, 1)
    r = np.random.default_rng(91)
    idr = r.random((rows, cols, 3))[row.astype(int), col.astype(int)]
    edge = np.clip((fy - 0.0) / 0.06, 0, 1)
    h = 0.55 * barrel + 0.35 * lip * (0.4 + 0.6 * barrel)
    dirt = noise(n, 6, 6, seed=92)
    c = np.array([0.60, 0.285, 0.165]) * (0.72 + 0.5 * idr[..., :1]) + np.array([0.05, 0.06, 0.05]) * (idr[..., 1:2] - 0.5)
    c = c * (0.72 + 0.45 * dirt[..., None]) * (0.55 + 0.45 * np.clip(barrel * 1.8, 0, 1))[..., None] * (0.45 + 0.55 * edge)[..., None]
    save('rooftile', c, normal_from(blur(h + 0.02 * noise(n, 50, 4, seed=93), 1.2), 12), np.clip(0.35 + barrel, 0, 1) * (0.5 + 0.5 * edge), 0.8 + 0.1 * dirt)


@task
def shingle():
    """Weathered cedar shakes."""
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    rows = 6
    src = grade(img(f'{N2D}/polyhaven/weathered_brown_planks_diff_1k.jpg'), 0.5)
    grain = gray(np.rot90(src))
    c = np.zeros((n, n, 3), np.float32)
    h = np.zeros((n, n), np.float32)
    ao = np.ones((n, n), np.float32)
    r = np.random.default_rng(95)
    for j in range(rows):
        sel = np.floor(y * rows) == j
        w = r.random(11) + 0.55
        cuts = np.concatenate([[0], np.cumsum(w) / w.sum()])
        k = np.clip(np.searchsorted(cuts, (x + 0.07 * j) % 1.0, side='right') - 1, 0, 10)
        fx = ((x + 0.07 * j) % 1.0 - cuts[k])
        gap = np.minimum(fx, cuts[k + 1] - (x + 0.07 * j) % 1.0)
        tone, lift = (0.7 + 0.55 * r.random(11))[k], (r.random(11) * 0.25)[k]
        fy = y * rows - j
        g = np.clip(gap / 0.004, 0, 1)
        top = np.clip((fy - 0.02) / 0.05, 0, 1)
        col = np.array([0.36, 0.315, 0.265]) * tone[..., None] * (0.55 + 0.9 * grain[..., None])
        c[sel] = (col * (0.25 + 0.75 * (g * top)[..., None]))[sel]
        h[sel] = ((0.35 + 0.5 * fy + lift) * g + 0.10 * grain)[sel]
        ao[sel] = (0.35 + 0.65 * g * top)[sel]
    save('shingle', c, normal_from(blur(h, 1.0), 5), ao, 0.88)


@task
def marble():
    n = 1024
    warp = noise(n, 3, 5, seed=101)
    v = np.zeros((n, n), np.float32)
    for i, (cells, w, k) in enumerate([(3, 0.016, 1.0), (5, 0.010, 0.6), (9, 0.007, 0.35)]):
        f = np.roll(noise(n, cells, 6, 0.55, seed=102 + i), int(40 * i), 0) * 0.8 + 0.2 * warp
        v = np.maximum(v, k * np.exp(-np.abs(f - 0.5) / w))
    v *= 0.3 + 0.7 * noise(n, 3, 3, seed=108)
    cloud = noise(n, 4, 5, seed=107)
    c = np.array([0.87, 0.855, 0.83]) * (0.90 + 0.12 * cloud[..., None])
    c = c * (1 - 0.62 * v[..., None]) + np.array([0.34, 0.32, 0.31]) * 0.62 * v[..., None]
    save('marble', c, normal_from(blur(cloud, 2), 0.3), 1, 0.16 + 0.12 * v)


# ── vegetation cards ───────────────────────────────────────────────────────
def dilate_rgb(c, a, it=24):
    """Bleed leaf colour into the transparent area so mips don't get dark edges."""
    mask = a > 0.35
    idx = nd.distance_transform_edt(~mask, return_distances=False, return_indices=True)
    out = c[idx[0], idx[1]]
    avg = (c * a[..., None]).sum((0, 1)) / a.sum()
    dist = nd.distance_transform_edt(~mask)
    k = np.clip(dist / 60, 0, 1)[..., None]
    return out * (1 - k) + avg * k


def crop_card(p, size=512):
    """Crop to the leaf spray, keeping the stem at the bottom centre."""
    im = Image.open(p).convert('RGBA')
    bb = im.getbbox()
    a = np.asarray(im)[..., 3]
    rows = np.where(a.sum(1) > 0)[0]
    last = a[max(0, rows[-1] - 12):rows[-1] + 1]
    cx = float((last.sum(0) * np.arange(a.shape[1])).sum() / last.sum())
    half = max(cx - bb[0], bb[2] - cx)
    im = im.transform((1024, 1024), Image.EXTENT, (cx - half, bb[1], cx + half, bb[3]), Image.BICUBIC).resize((size, size), Image.LANCZOS)
    v = np.asarray(im).astype(np.float32) / 255
    return v[..., :3], v[..., 3]


def hue(c, m):
    return np.clip(c @ np.array(m, np.float32).T, 0, 1)


def card_canvas():
    return Image.new('RGBA', (1536, 1536), (0, 0, 0, 0))


def leafpoly(d, x, y, ang, L, w, col, vein=True):
    """A pointed leaf from (x,y) with two-tone halves."""
    ca, sa = np.cos(ang), np.sin(ang)
    prof = [(0, 0.05), (0.15, 0.6), (0.4, 1), (0.7, 0.72), (1, 0)]
    for side, k in ((1, 1.0), (-1, 0.82)):
        q = [(x + ca * L * t - sa * w * s * side, y + sa * L * t + ca * w * s * side) for t, s in prof] + [(x, y)]
        d.polygon(q, fill=tuple(int(255 * min(1, v * k)) for v in col) + (255,))
    if vein:
        d.line([(x, y), (x + ca * L, y + sa * L)], fill=tuple(int(255 * min(1, v * 1.35)) for v in col) + (255,), width=2)


def finish(im, size=512):
    v = np.asarray(im.resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
    return v[..., :3], v[..., 3]


def palm():
    im = card_canvas()
    d = ImageDraw.Draw(im)
    S = 1536
    for i in range(70):
        t = i / 70
        y = S * (0.97 - 0.93 * t)
        L = S * 0.47 * np.sin(np.pi * min(1, 0.12 + t * 0.88)) ** 0.6 * (1 - 0.35 * t)
        for s in (-1, 1):
            a = -np.pi / 2 + s * (1.25 - 0.85 * t + rng.normal(0, 0.05))
            k = 0.75 + 0.4 * rng.random()
            leafpoly(d, S / 2, y, a, L, 13, np.array([0.33, 0.42, 0.20]) * k)
    d.line([(S / 2, S), (S / 2, S * 0.05)], fill=(150, 135, 78, 255), width=16)
    return finish(im)


def cypress():
    im = card_canvas()
    d = ImageDraw.Draw(im)
    S = 1536
    r = np.random.default_rng(5)

    def spray(x, y, a, L, lev):
        n = 9 if lev else 15
        for i in range(n):
            t = i / n
            px, py = x + np.cos(a) * L * t, y + np.sin(a) * L * t
            for s in (-1, 1):
                b = a + s * (0.55 + 0.2 * r.random())
                ll = L * (0.42 if not lev else 0.34) * (1 - 0.7 * t)
                if lev < 2:
                    spray(px, py, b, ll, lev + 1)
                else:
                    k = 0.6 + 0.6 * r.random()
                    d.line([(px, py), (px + np.cos(b) * ll, py + np.sin(b) * ll)], fill=tuple(int(255 * v * k) for v in (0.20, 0.31, 0.15)) + (255,), width=9)
        d.line([(x, y), (x + np.cos(a) * L, y + np.sin(a) * L)], fill=(66, 84, 44, 255), width=9)

    spray(S / 2, S * 0.99, -np.pi / 2, S * 0.9, 0)
    return finish(im)


def fern():
    im = card_canvas()
    d = ImageDraw.Draw(im)
    S = 1536
    for i in range(34):
        t = i / 34
        y = S * (0.90 - 0.88 * t)
        L = S * 0.40 * (1 - t) ** 0.8 * min(1, 0.45 + t * 4)
        for s in (-1, 1):
            a = -np.pi / 2 + s * 1.18
            m = 15
            for j in range(m):
                u = j / m
                px, py = S / 2 + np.cos(a) * L * u, y + np.sin(a) * L * u
                ll = S * 0.050 * (1 - u) ** 0.7 * (1 - 0.6 * t) + 5
                k = 0.7 + 0.35 * u + 0.2 * rng.random()
                for q in (-1, 1):
                    leafpoly(d, px, py, a + q * 1.15, ll, 7, np.array([0.25, 0.42, 0.13]) * k, False)
            d.line([(S / 2, y), (S / 2 + np.cos(a) * L, y + np.sin(a) * L)], fill=(92, 120, 50, 255), width=5)
    d.line([(S / 2, S), (S / 2, S * 0.03)], fill=(110, 110, 52, 255), width=9)
    return finish(im)


def flowers():
    """2x2 atlas: daisies, buttercups, lupin, poppies (stem base at each cell's bottom centre)."""
    S = 1536
    C = S // 2
    im = card_canvas()
    d = ImageDraw.Draw(im)
    for cell, kind in enumerate(('daisy', 'butter', 'lupin', 'poppy')):
        ox, oy = (cell % 2) * C, (cell // 2) * C
        for _ in range(9 if kind != 'lupin' else 5):
            bx = ox + C * 0.5 + rng.normal(0, 24)
            tx = ox + C * (0.14 + 0.72 * rng.random())
            ty = oy + C * (0.10 + 0.42 * rng.random())
            by = oy + C - 3
            mx, my = (bx + tx) / 2 + (tx - bx) * 0.2, (by + ty) / 2
            g = np.array([0.24, 0.37, 0.13]) * (0.8 + 0.5 * rng.random())
            gc = tuple(int(255 * v) for v in g) + (255,)
            d.line([(bx, by), (mx, my), (tx, ty)], fill=gc, width=7)
            for q in (0.35, 0.6):
                leafpoly(d, bx + (mx - bx) * q * 1.4, by + (my - by) * q * 1.4, -np.pi / 2 + rng.normal(0, 0.9), 90, 11, g)
            R = C * (0.062 + 0.02 * rng.random())
            if kind == 'daisy':
                for p in range(15):
                    a = p / 15 * 6.283
                    k = 0.86 + 0.14 * rng.random()
                    leafpoly(d, tx, ty, a, R * 1.25, R * 0.19, np.array([0.95, 0.94, 0.90]) * k, False)
                d.ellipse([tx - R * 0.36, ty - R * 0.33, tx + R * 0.36, ty + R * 0.33], fill=(222, 166, 28, 255))
            elif kind == 'butter':
                for p in range(6):
                    a = p / 6 * 6.283
                    X, Y = tx + np.cos(a) * R * 0.4, ty + np.sin(a) * R * 0.34
                    k = int(215 + 35 * rng.random())
                    d.ellipse([X - R * 0.42, Y - R * 0.38, X + R * 0.42, Y + R * 0.38], fill=(k, int(k * 0.78), 24, 255))
                d.ellipse([tx - R * 0.2, ty - R * 0.18, tx + R * 0.2, ty + R * 0.18], fill=(165, 108, 14, 255))
            elif kind == 'lupin':
                for p in range(46):
                    u = p / 46
                    w = R * 0.75 * (1 - u) ** 0.7
                    X, Y = tx + rng.normal(0, 1) * w * 0.6, ty + C * 0.30 * (1 - u) - C * 0.07
                    r = R * (0.30 - 0.16 * u)
                    k = 0.7 + 0.5 * rng.random()
                    d.ellipse([X - r, Y - r, X + r, Y + r], fill=(int(108 * k), int(78 * k), int(176 * min(k, 1.4)), 255))
            else:
                for p in range(5):
                    a = p / 5 * 6.283 + 0.3
                    X, Y = tx + np.cos(a) * R * 0.45, ty + np.sin(a) * R * 0.36
                    k = 0.75 + 0.35 * rng.random()
                    d.ellipse([X - R * 0.6, Y - R * 0.5, X + R * 0.6, Y + R * 0.5], fill=(int(205 * k), int(52 * k), int(28 * k), 255))
                d.ellipse([tx - R * 0.22, ty - R * 0.2, tx + R * 0.22, ty + R * 0.2], fill=(38, 30, 26, 255))
    return finish(im)


def reeds():
    """Left half: cattails. Right half: tall dry grass with seed heads."""
    S = 1536
    im = card_canvas()
    d = ImageDraw.Draw(im)
    for i in range(44):
        x = S * (0.25 + rng.normal(0, 0.05))
        tx = S * (0.25 + np.clip(rng.normal(0, 0.10), -0.22, 0.22))
        ty = S * (0.06 + 0.5 * rng.random())
        k = 0.6 + 0.6 * rng.random()
        col = tuple(int(255 * v * k) for v in (0.34, 0.43, 0.19)) + (255,)
        m = (x * 0.6 + tx * 0.4, S * 0.5 + ty * 0.45)
        d.polygon([(x - 9, S), (m[0] - 8, m[1]), (tx, ty), (m[0] + 8, m[1]), (x + 9, S)], fill=col)
    for i in range(6):
        x = S * (0.25 + rng.normal(0, 0.03))
        tx = S * (0.25 + np.clip(rng.normal(0, 0.10), -0.19, 0.19))
        ty = S * (0.03 + 0.2 * rng.random())
        d.line([(x, S), (tx, ty)], fill=(128, 128, 66, 255), width=8)
        d.rounded_rectangle([tx - 17, ty + 40, tx + 17, ty + 215], 17, fill=(88, 52, 27, 255))
        d.rounded_rectangle([tx - 8, ty + 46, tx - 1, ty + 205], 4, fill=(122, 78, 42, 255))
    for i in range(60):
        x = S * (0.75 + rng.normal(0, 0.045))
        tx = S * (0.75 + np.clip(rng.normal(0, 0.12), -0.23, 0.23))
        ty = S * (0.05 + 0.6 * rng.random())
        k = 0.65 + 0.5 * rng.random()
        col = tuple(int(min(255, 255 * v * k)) for v in (0.66, 0.56, 0.31)) + (255,)
        m = (x * 0.65 + tx * 0.35, S * 0.5 + ty * 0.45)
        d.polygon([(x - 6, S), (m[0] - 5, m[1]), (tx, ty), (m[0] + 5, m[1]), (x + 6, S)], fill=col)
        if i % 3 == 0:
            for q in range(16):
                u = q / 16
                X, Y = tx + (m[0] - tx) * u * 0.45, ty + (m[1] - ty) * u * 0.45
                leafpoly(d, X, Y, -np.pi / 2 + (1 if q % 2 else -1) * 0.5, 34, 6, np.array([0.74, 0.62, 0.38]) * k, False)
    return finish(im)


VEG = ['bark_oak', 'bark_pine', 'bark_birch', 'bark_palm', 'leaf_oak', 'leaf_ash', 'leaf_gold', 'leaf_pine', 'palm', 'cypress', 'fern', 'flowers', 'reeds', 'white', 'leaf_autumn', 'leaf_birch']


@task
def veg():
    """All plant layers in one strip: veg_c (colour) and veg_d (R,G normal, B alpha)."""
    cs, ds = [], []

    def add(c, n, a):
        cs.append(c)
        ds.append(np.stack([n[..., 0], n[..., 1], np.broadcast_to(a, c.shape[:2])], -1))

    def barkl(name, mean, sat=0.9):
        c = grade(img(f'{EZ}/bark/{name}_color_1k.jpg', 512), sat, 1, mean)
        add(c * (0.45 + 0.55 * img(f'{EZ}/bark/{name}_ao_1k.jpg', 512)), img(f'{EZ}/bark/{name}_normal_1k.jpg', 512), 1.0)

    barkl('oak', (0.33, 0.285, 0.22), 0.7)
    barkl('pine', (0.34, 0.24, 0.175), 0.8)
    barkl('birch', (0.66, 0.65, 0.63), 0.5)
    n = 512
    y, x = np.mgrid[0:n, 0:n] / n
    ring = (y * 7 + 0.35 * np.abs(((x * 5 + np.floor(y * 7) * 0.5) % 1) - 0.5)) % 1
    h = blur(ring.astype(np.float32) ** 0.6, 1.5) + 0.25 * noise(n, 30, 4, seed=121)
    c = np.array([0.43, 0.34, 0.235]) * (0.45 + 0.6 * norm01(h)[..., None]) * (0.8 + 0.35 * noise(n, 9, 5, seed=122)[..., None])
    add(c, normal_from(h, 3), 1.0)

    def leafl(c, a, bump=1.3):
        add(dilate_rgb(c, a), normal_from(blur(gray(c) * a, 1.0), bump), a)

    oak = crop_card(f'{EZ}/leaves/oak_color.png')
    ash = crop_card(f'{EZ}/leaves/ash_color.png')
    asp = crop_card(f'{EZ}/leaves/aspen_color.png')
    pine = crop_card(f'{EZ}/leaves/pine_color.png')
    leafl(grade(oak[0], 0.82, 0.86), oak[1])
    leafl(grade(ash[0], 0.85, 1.0), ash[1])
    leafl(grade(asp[0], 0.9, 0.95), asp[1])
    leafl(grade(pine[0], 0.72, 0.80), pine[1])
    for f in (palm, cypress, fern, flowers, reeds):
        leafl(*f(), 1.0)
    w = np.ones((n, n, 3)) * (0.9 + 0.1 * noise(n, 8, 5, seed=123)[..., None])
    add(w, np.broadcast_to(np.array([0.5, 0.5, 1.0]), (n, n, 3)), 1.0)
    lum = gray(oak[0])[..., None]
    mix = noise(512, 5, 3, seed=124)[..., None]
    red, org = np.array([1.05, 0.27, 0.07]), np.array([1.25, 0.62, 0.10])
    leafl(np.clip(lum * 1.35 * (red * mix + org * (1 - mix)), 0, 1), oak[1])
    l2 = gray(asp[0])[..., None]
    leafl(np.clip(l2 * np.array([0.58, 0.72, 0.20]), 0, 1), asp[1])
    assert len(cs) == len(VEG)
    Image.fromarray((np.clip(np.concatenate(cs, 0), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/veg_c.webp', quality=86, method=6)
    Image.fromarray((np.clip(np.concatenate(ds, 0), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/veg_d.webp', quality=86, method=6)
    print('veg', len(cs), (os.path.getsize(f'{OUT}/veg_c.webp') + os.path.getsize(f'{OUT}/veg_d.webp')) // 1024, 'KB')


os.makedirs(OUT, exist_ok=True)
for k, f in TASKS.items():
    if not ONLY or k in ONLY:
        f()
