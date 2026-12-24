"""build/bake/<x>.exr -> <x>_f.exr: every empty texel takes its nearest baked neighbour, out to the atlas border, BEFORE denoising (OIDN would smear the black gaps into the island edges -> dark lines at every seam)
uv run --with openexr --with numpy --with scipy python Tools/fill.py shell_a …   (needs blender/mask.py's <atlas>_mask.npy)"""
import sys, os, numpy as np, OpenEXR
from scipy import ndimage as nd
B = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'blender', 'build', 'bake')
for n in sys.argv[1:]:
    ch = OpenEXR.File(f'{B}/{n}.exr').channels(); k = [c for c in ch if c in ('RGB', 'RGBA')]; a = np.nan_to_num((ch[k[0]].pixels[..., :3] if k else np.stack([ch[c].pixels for c in 'RGB'], -1)).astype('f4')).clip(0); m = np.load(f"{B}/{n.split('_')[0]}_mask.npy"); e = ~m       # really black crevices stay black, only uncovered texels are filled
    i = nd.distance_transform_edt(e, return_distances=False, return_indices=True); a = a[i[0], i[1]]; OpenEXR.File({'compression': OpenEXR.ZIP_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'RGB': np.ascontiguousarray(a)}).write(f'{B}/{n}_f.exr'); print('filled', n, round(float(e.mean()), 3))
