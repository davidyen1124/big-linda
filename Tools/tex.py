"""Surfaces for the room, from the Poly Haven sets in blender/build/pht: tinted, resized -> blender/build/tex/<name>_{diff,nor,arm}.png|jpg
uv run --with pillow --with numpy --with scipy python Tools/tex.py"""
import os, numpy as np
from PIL import Image
from scipy import ndimage as nd
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = f'{R}/blender/build/pht'; O = f'{R}/blender/build/tex'; os.makedirs(O, exist_ok=True)
def lin(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def enc(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
def sv(a, p): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(p, quality=93)
def rd(p, n): return np.asarray(Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS)) / 255.
def surf(name, src, n=1024, tint=None, keep=1., gain=1., maps='na', sat=1.):
    """tint: target mean colour (sRGB 0-255); keep: how much of the original contrast survives"""
    d = lin(rd(f'{P}/{src}/1k/diff.jpg', n)); g = d.mean(-1, keepdims=True)
    if tint: t = lin(np.array(tint) / 255.); d = t * (1 + (g / g.mean() - 1) * keep)
    else: d = (g + (d - g) * sat) * gain
    sv(enc(d), f'{O}/{name}_diff.jpg')
    for k, f in (('n', 'nor'), ('a', 'arm')):
        if k in maps: Image.open(f'{P}/{src}/1k/{f}.jpg').convert('RGB').resize((n, n), Image.LANCZOS).save(f'{O}/{name}_{f}.jpg', quality=93)
surf('floor', 'herringbone_parquet', 1024, gain=.92, sat=1.05)
surf('sage', 'white_plaster_02', 512, tint=(84, 98, 80), keep=.55)
surf('trim', 'white_plaster_02', 256, tint=(196, 186, 164), keep=.6, maps='')
surf('ceiling', 'white_plaster_02', 512, tint=(170, 160, 140), keep=.8, maps='')
surf('plaster', 'damaged_plaster', 512, tint=(178, 166, 146), keep=.5, maps='n')
surf('brick', 'red_brick_03', 1024, gain=.8, sat=.95)
surf('brick_soot', 'red_brick_03', 512, tint=(34, 30, 28), keep=.9)
surf('beam', 'wood_planks', 512, tint=(92, 66, 46), keep=1.1)
surf('wood', 'oak_wood_planks', 512, tint=(98, 62, 38), keep=1.3)
surf('lath', 'wood_planks', 256, tint=(150, 116, 78), keep=1.2, maps='')
surf('bark', 'bark_brown_02', 512, tint=(74, 58, 46), keep=1.1, maps='n')
surf('curtain', 'velour_velvet', 256, tint=(104, 34, 36), keep=1., maps='n')
surf('hall', 'white_plaster_02', 256, tint=(98, 88, 74), keep=.5, maps='')
for n, t in (('knit_red', (150, 30, 28)), ('knit_green', (48, 84, 58)), ('knit_cream', (214, 200, 172))): surf(n, 'knitted_fleece', 256, tint=t, keep=1.6, maps='n' if n == 'knit_red' else '')
surf('shade', 'rough_linen', 256, tint=(226, 208, 172), keep=.7, maps='')
w = f'{R}/art/tex/wallpaper.png'
if os.path.exists(w): sv(rd(w, 1024), f'{O}/paper_diff.jpg')
else: surf('paper', 'rough_linen', 512, tint=(150, 122, 78), keep=.6)
r = f'{R}/art/tex/rug.png'
if os.path.exists(r): Image.open(r).convert('RGB').resize((1024, 728), Image.LANCZOS).save(f'{O}/rug_diff.jpg', quality=94)
else: surf('rug', 'poly_wool_herringbone', 1024, tint=(110, 40, 36), keep=.8, maps='')
# fir twigs: the two big fans of the atlas (2k) side by side, colour pushed out under the transparent texels
D, A = np.asarray(Image.open(f'{R}/blender/build/fir/d.png').convert('RGB')) / 255., np.asarray(Image.open(f'{R}/blender/build/fir/a.png').convert('L')) / 255.
k = D.shape[0] / 700; T = []
for (x0, y0, x1, y1) in ((210, 280, 455, 548), (442, 316, 674, 588)):
    x0, y0, x1, y1 = [int(v * k) for v in (x0, y0 - 6, x1, y1 - 2)]; d, a = D[y0:y1, x0:x1], A[y0:y1, x0:x1]; s = max(d.shape[:2]); q = np.zeros((s, s, 4)); oy, ox = s - d.shape[0], (s - d.shape[1]) // 2; q[oy:, ox:ox + d.shape[1]] = np.dstack([d, a]); T.append(q)
    print('twig', d.shape)
o = []
for q in T:
    im = Image.fromarray((q * 255).astype('u1'), 'RGBA'); a = np.asarray(im.split()[3].resize((512, 512), Image.BOX)) / 255.
    pre = np.dstack([np.asarray(Image.fromarray((q[..., i] * q[..., 3]).astype('f4')).resize((512, 512), Image.BOX)) for i in range(3)]); c = pre / np.maximum(a, 1e-3)[..., None]; idx = nd.distance_transform_edt(a < .25, return_indices=True, return_distances=False); c = c[idx[0], idx[1]]
    c = enc(lin(np.clip(c, 0, 1)) * np.array([.62, .92, .72])); a = np.clip(a * 1.7, 0, 1); a[:3] = 0; a[:, :3] = 0; a[:, -3:] = 0; o.append(np.dstack([c, a]))
Image.fromarray((np.hstack(o) * 255 + .5).astype('u1'), 'RGBA').save(f'{O}/fir_diff.png')
