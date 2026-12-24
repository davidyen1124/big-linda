"""build/bake/<atlas>_<g>_f_dn.exr -> public/l/<atlas>_<g>.webp (sRGB-coded light / range, 1-LSB dither) + ranges.json; tree_<g>.npy -> tree.npy (R = A, G = B, 0-1 linear)
uv run --with openexr --with numpy --with pillow python Tools/lm.py"""
import os, json, numpy as np, OpenEXR
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = f'{R}/blender/build/bake'; os.makedirs(f'{R}/public/l', exist_ok=True); rg = {}; rng = np.random.default_rng(1)
def rd(p):
    ch = OpenEXR.File(p).channels(); k = [c for c in ch if c in ('RGB', 'RGBA')]; return np.nan_to_num((ch[k[0]].pixels[..., :3] if k else np.stack([ch[c].pixels for c in 'RGB'], -1)).astype('f4')).clip(0)
for a in ('shell', 'movers'):
    for g in 'ab':
        p = f'{B}/{a}_{g}_f_dn.exr'
        if not os.path.exists(p): continue
        im = rd(p); l = im.max(-1); q = l[l > 1e-6]; r = float(min(np.percentile(q, 99.7), 2.5 * np.percentile(q, 98.5), {'shell_a': 2.2, 'shell_b': 5., 'movers_a': 2., 'movers_b': 3.}[f'{a}_{g}'])); x = im / np.maximum(r, l)[..., None]       # clip by scaling the whole pixel: per channel turns firelight green
        s = np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); s = s * 255 + (rng.random(s.shape[:2]) - .5)[..., None]
        o = f'{R}/public/l/{a}_{g}.webp'; Image.fromarray(np.clip(s + .5, 0, 255).astype('u1')).save(o, quality=88, method=6, use_sharp_yuv=True); rg[f'{a}_{g}'] = round(r, 4); print(a, g, im.shape, 'range', round(r, 3), 'mean', round(float(q.mean()), 4), 'median', round(float(np.median(q)), 4), os.path.getsize(o) >> 10, 'KB')
t = [f'{B}/tree_{g}.npy' for g in 'ab']
if all(map(os.path.exists, t)):
    c = [np.load(p).mean(-1) * k for p, k in zip(t, (1.3, 1.5))]; q = [max(float(np.percentile(x, 99.5)), 1e-3) for x in c]; rg['tree_a'], rg['tree_b'] = [round(v, 4) for v in q]; np.save(f'{B}/tree.npy', np.stack([np.clip(c[0] / q[0], 0, 1), np.clip(c[1] / q[1], 0, 1), np.zeros_like(c[0]), np.ones_like(c[0])], -1)); print('tree', q)
json.dump(rg, open(f'{B}/ranges.json', 'w')); print(rg)
