"""scene.blend -> build/lm.blend (lightmap UVs), build/room_raw.glb, public/m/scene.json.  ./blender.sh -P export.py  [bake=1: put the tree's baked vertex colours in]"""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
A = args(); t0 = time.time(); os.makedirs(f'{ROOT}/public/m', exist_ok=True)
NOLM = {'tv_screen', 'window_view', 'mirror_glass', 'tree_needles'}
DENS = [('shell_floor', 1.), ('shell_rug', 1.15), ('shell_walls', .85), ('shell_sage', .85), ('shell_brick', 1.3), ('shell_soot', 1.3), ('shell_wood', .7), ('shell_ceiling', .5), ('shell_hall', .4), ('shell_panels', .75), ('shell_curtains', .7), ('shell_hole', .7), ('shell_brass', .6), ('shell_dark', .35), ('shell_trim', .6)]
def islands(me):
    """island number per polygon of the active LM set"""
    l = me.uv_layers['LM'].data; u = np.empty(len(l) * 2, 'f4'); l.foreach_get('uv', u); u = u.reshape(-1, 2); ed = {}; P = list(range(len(me.polygons)))
    def f(i):
        while P[i] != i: P[i] = P[P[i]]; i = P[i]
        return i
    q = np.round(u * 65536).astype('i8').tolist()
    for p in me.polygons:
        li = list(p.loop_indices); vi = list(p.vertices)
        for i in range(len(li)):
            j = (i + 1) % len(li); x, y = (vi[i], *q[li[i]]), (vi[j], *q[li[j]]); k = (x, y) if x < y else (y, x); o = ed.setdefault(k, p.index)
            if o != p.index: P[f(p.index)] = f(o)
    return np.array([f(i) for i in range(len(P))]), u
def pack(L, margin, shape):
    sel(L); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margin, shape_method=shape); bpy.ops.object.mode_set(mode='OBJECT')
def atlas(L, margin, shape='AABB'):
    for o in L:
        me = o.data; me.uv_layers.active = me.uv_layers['UVMap']                 # the new set starts as a copy of the model's own unwrap
        if 'LM' in me.uv_layers: me.uv_layers.remove(me.uv_layers['LM'])
        me.uv_layers.new(name='LM'); me.uv_layers.active = me.uv_layers['LM']; own = [m.name.startswith('ph_') for m in me.materials]
        for p in me.polygons: p.select = not own[p.material_index]                # only what was modelled here needs unwrapping
    sel(L); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in L:
        l = o.data.uv_layers['LM'].data; n = len(l); u = np.empty(n * 2, 'f4'); l.foreach_get('uv', u); u = u.reshape(-1, 2)
        k = next((d for p, d in DENS if o.name.startswith(p)), None)
        if k is None: k = (max(o.dimensions) + .05) ** -.42                      # small things get more texels per metre
        k = np.full(n, k, 'f4')
        if o.name.startswith('shell'):                                            # behind the camera: a coarse guess is enough
            for p in o.data.polygons:
                if p.center.y < -6.5: k[list(p.loop_indices)] *= .3
        u *= k[:, None]; l.foreach_set('uv', u.ravel())
    pack(L, margin, 'AABB'); px = 1 / 2048; thin = 0; tot = 0
    for o in L:         # slivers thinner than a texel would show their neighbour's light: at least 3 texels each way
        me = o.data; I, u = islands(me); li = np.empty(len(me.loops), 'i8')
        for p in me.polygons: li[list(p.loop_indices)] = I[p.index]
        _, c = np.unique(li, return_inverse=True); n = c.max() + 1; tot += n; N = np.bincount(c, minlength=n)[:, None]; mid = np.stack([np.bincount(c, u[:, i], n) for i in (0, 1)], -1) / N; w = u - mid[c]      # along each island's own long and short axis, whatever way it lies
        th = .5 * np.arctan2(2 * np.bincount(c, w[:, 0] * w[:, 1], n), np.bincount(c, w[:, 0] ** 2, n) - np.bincount(c, w[:, 1] ** 2, n)); cs, sn = np.cos(th)[c], np.sin(th)[c]; r = np.stack([w[:, 0] * cs + w[:, 1] * sn, -w[:, 0] * sn + w[:, 1] * cs], -1); mn = np.full((n, 2), 9.); mx = np.full((n, 2), -9.); np.minimum.at(mn, c, r); np.maximum.at(mx, c, r); d = mx - mn; g = np.maximum(1, 3.4 * px / np.maximum(d, px * .02)); thin += int((g > 1).any(1).sum()); r *= g[c]; u = mid[c] + np.stack([r[:, 0] * cs - r[:, 1] * sn, r[:, 0] * sn + r[:, 1] * cs], -1); me.uv_layers['LM'].data.foreach_set('uv', u.astype('f4').ravel())
    pack(L, margin, shape); ar = 0
    for o in L:
        l = o.data.uv_layers['LM'].data; o.data.uv_layers.active = o.data.uv_layers['UVMap']; u = np.empty(len(l) * 2, 'f4'); l.foreach_get('uv', u); u = u.reshape(-1, 2)
        for p in o.data.polygons: q = u[list(p.loop_indices)]; ar += abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1))) / 2
    print('atlas', L[0]['grp'], len(L), 'islands', tot, 'thin', thin, 'fill', round(float(ar), 3), round(time.time() - t0, 1), 's', flush=True)
if A.get('bake'): bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/lm.blend')
else:
    bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/scene.blend'); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in obs:       # joins the back of the box to the bounce geometry only
        if o.name == 'shell_ceiling':
            bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.y) > .9 and f.calc_center_median().y < -8.9], context='FACES'); bm.to_mesh(o.data); bm.free()
    SH = [o for o in obs if o.get('grp') == 'shell']; MV = [o for o in obs if o.get('grp') in ('mover', 'part') and o.name not in NOLM]
    atlas(SH, .0011); atlas(MV, .0011, 'CONCAVE'); bpy.ops.wm.save_as_mainfile(filepath=f'{BUILD}/lm.blend')
obs = [o for o in bpy.data.objects if o.type == 'MESH']; tree = bpy.data.objects['tree_needles']
if A.get('bake') and os.path.exists(f'{BUILD}/bake/tree.npy'):
    c = np.load(f'{BUILD}/bake/tree.npy'); [tree.data.color_attributes.remove(a) for a in list(tree.data.color_attributes)]; ca = tree.data.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', c.astype('f4').ravel()); tree.data.color_attributes.active_color = ca
elif not tree.data.color_attributes: ca = tree.data.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.tile([.5, .5, 0, 1], len(tree.data.vertices)).astype('f4')); tree.data.color_attributes.active_color = ca
bpy.context.view_layer.update(); EX = [o for o in bpy.data.objects if o.get('grp') in ('shell', 'mover', 'part', 'view', 'empty')]
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in EX]
bpy.ops.export_scene.gltf(filepath=f'{BUILD}/room_raw.glb', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_texcoords=True, export_normals=True, export_extras=False, export_materials='EXPORT', export_image_format='AUTO', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_cameras=False, export_lights=False)
# ---------------- scene.json
def size(o):
    P = [q @ Vector(c) for x in (o, *o.children) if x.type == 'MESH' for q in [Matrix.Identity(4) if x is o else x.matrix_basis] for c in x.bound_box]; a = [min(p[i] for p in P) for i in range(3)]; b = [max(p[i] for p in P) for i in range(3)]; return [round(b[0] - a[0], 3), round(b[2] - a[2], 3), round(b[1] - a[1], 3)], [round(a[0], 3), round(a[2], 3), round(-b[1], 3)]
def world(n): return three(bpy.data.objects[n].matrix_world.translation)
rg = json.load(open(f'{BUILD}/bake/ranges.json')) if os.path.exists(f'{BUILD}/bake/ranges.json') else {k: 1 for k in ('shell_a', 'shell_b', 'movers_a', 'movers_b')}
J = dict(lightmaps={o.name: dict(atlas='shell' if o['grp'] == 'shell' else 'movers', uv=1) for o in obs if o.get('grp') in ('shell', 'mover', 'part') and o.name not in NOLM}, ranges=rg, treeTint=dict(a=[1, .71, .44], b=[1, .62, .3]), movers={}, parts={},
    points=dict(fire_at=world('fire_at'), star_at=world('star_at'), bulbs=[world(f'bulb_{i:02d}') for i in range(60)], baubles=[world(f'bauble_{i:02d}') for i in range(16)], shades=[three(p) for p in bpy.context.scene['shades']], lamp=[-3.75, 1.09, 2.75]),
    window=dict(view=dict(x=-5., y=[.2, 3.2], z=[-3., .6]), opening=dict(x=-4.4, y=[.85, 2.35], z=[-1.35, -.05])), hole=dict(x=[1.36, 3.24], y=[0, 2.3], z=-3.4))
for o in obs:
    if o.get('grp') == 'mover':
        s, lo = size(o); e = o.matrix_basis.to_euler('YXZ') if False else None; q = o.matrix_basis.to_quaternion(); J['movers'][o.name] = dict(pos=three(o.matrix_basis.translation), quat=[round(v, 5) for v in (q.x, q.z, -q.y, q.w)], size=s, min=lo, tris=ntri(o))
    if o.get('grp') == 'part': J['parts'][o.name] = dict(of=o.parent.name, pos=three(o.matrix_basis.translation))
json.dump(J, open(f'{ROOT}/public/m/scene.json', 'w'), separators=(',', ':')); print('EXPORTED', len(EX), sum(ntri(o) for o in EX if o.type == 'MESH'), 'tris', round(time.time() - t0, 1), 's')
