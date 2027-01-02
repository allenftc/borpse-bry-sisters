"""Measurements from the reference sheets (silhouettes and proportions; photo.py also takes face textures from them)."""
import os, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd

REF = os.environ.get('RPG_CHARS_REF', '/tmp/claude-0/s/156566577954/scratchpad')
SHEET = {'allen': 1, 'charig': 2, 'kenji': 3, 'kingger': 4, 'rickley': 5}
YAWS = (0, np.pi / 2, np.pi, -np.pi / 2)


def masks(who):
    """[(mask, rgb, scale)] per view: front, left, back, right; cropped to the figure without the floor shadow."""
    im = np.asarray(Image.open(f'{REF}/{SHEET[who]}.webp').convert('RGB'), float) / 255; H, W = im.shape[:2]; out = []
    for r in range(2):
        for c in range(2):
            a = im[r * H // 2:(r + 1) * H // 2, c * W // 2:(c + 1) * W // 2]; h, w = a.shape[:2]
            # background: smooth plane fitted to the borders and refined on everything far from the figure
            yy, xx = np.mgrid[0:h, 0:w] / max(h, w); B = np.stack([np.ones_like(xx), xx, yy, xx * yy, xx ** 2, yy ** 2, yy ** 3], -1)
            sel = np.zeros((h, w), bool); sel[:, :w // 14] = sel[:, -w // 14:] = True; sel[:h // 40] = True
            for _ in range(4):
                k, *_r = np.linalg.lstsq(B[sel], a[sel], rcond=None); d = a - B @ k; e = np.abs(d).max(-1); sel = e < .035
            sat = a.max(-1) - a.min(-1); bsat = sat[sel].mean(); lum = a.mean(-1)
            g = np.full((h, w), cv2.GC_PR_BGD, np.uint8); g[sel] = cv2.GC_BGD
            g[(e > .05) & (np.abs(sat - bsat) > .03)] = cv2.GC_PR_FGD; g[lum < .6] = cv2.GC_PR_FGD; g[(lum < .5) | (sat > .14)] = cv2.GC_FGD
            low = yy > .84 * h / max(h, w); g[(g == cv2.GC_PR_BGD) & (e > .1) & ~low] = cv2.GC_PR_FGD; g[low & (sat < .05) & (lum > .5) & (lum < .8)] = cv2.GC_BGD
            if who in ('kenji', 'kingger'):  # pale clothes: closer threshold, the floor shadow is greyer than the cloth
                t = (e > (.035 if who == 'kenji' else .05)) & ~(low & (np.abs(sat - bsat) < (.03 if who == 'kenji' else .02)) & (lum > .55) & (lum < .93)); t = nd.binary_closing(t, iterations=4)
                l, n = nd.label(~t); q = nd.sum(~t, l, range(1, n + 1)); t |= np.isin(l, 1 + np.where(q < 2500)[0]); t = nd.binary_opening(t, iterations=2)
                core = nd.binary_erosion(t, iterations=5); g[:] = cv2.GC_BGD; g[nd.binary_dilation(t, iterations=4)] = cv2.GC_PR_BGD; g[t] = cv2.GC_PR_FGD; g[core] = cv2.GC_FGD; g[(lum < .5)] = cv2.GC_FGD
            box = nd.binary_dilation(nd.binary_opening(g == cv2.GC_FGD, iterations=2), iterations=26); g[~box] = cv2.GC_BGD
            cv2.grabCut((a * 255).astype(np.uint8), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK); m = (g & 1) == 1
            m = nd.binary_opening(m, iterations=1); m = nd.binary_closing(m, iterations=2); l, n = nd.label(m); q = nd.sum(m, l, range(1, n + 1)); m = l == (1 + np.argmax(q))
            l, n = nd.label(~m); q = nd.sum(~m, l, range(1, n + 1)); m |= np.isin(l, 1 + np.where(q < 900)[0])
            out.append((m, a))
    return out


def profile(m):
    ys = np.where(m.any(1))[0]; y0, y1 = ys[0], ys[-1]; h = y1 - y0
    return y0, y1, [(round(f, 2), round((lambda x: (x[-1] - x[0]) / h)(np.where(m[int(y0 + f * h)])[0]), 3) if m[int(y0 + f * h)].any() else 0) for f in np.arange(.02, 1, .05)]


if __name__ == '__main__':
    for w in SHEET:
        for i, (m, a) in enumerate(masks(w)): print(w, i, *profile(m)[:2], ' '.join(f'{x[1]:.2f}' for x in profile(m)[2]))
        Image.fromarray((np.concatenate([np.concatenate([np.where(m[..., None], a, .2) for m, a in masks(w)[k:k + 2]], 1) for k in (0, 2)], 0) * 255).astype(np.uint8)).resize((500, 800)).save(f'{REF}/chars/m_{w}.png')
