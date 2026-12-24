"""25 gifts -> build/gifts_raw/<id>.glb + index.json.  ./blender.sh -P gifts.py -- [only=a,b]   then: node blender/packgifts.mjs"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
A = args(); OUT = f'{BUILD}/gifts_raw'; os.makedirs(OUT, exist_ok=True); os.makedirs(f'{ROOT}/public/m/gifts', exist_ok=True)
M = lambda a, b, m, n: 'main'
def noglass(a, b, m, n): return None if 'glass' in m.lower() else 'main'
def boom(a, b, m, n): return 'ant' if b[2] > .4 and a[1] > .05 and b[0] > .3 else 'main'
def exting(a, b, m, n): return None if 'glass' in m or (b[2] < .13 and b[0] - a[0] > .2) else 'main'
def cannon(a, b, m, n): return None if 'ball' in n else ('barrel' if 'barrel' in n else 'main')
def pump(a, b, m, n): return 'handle' if b[2] > .57 else 'main'
def fan(a, b, m, n): return 'blades' if 'blades' in n else 'main'
def trap(a, b, m, n): return 'bar' if abs(a[1] + .044) < .001 and b[0] - a[0] > .045 else 'main'
def horse(a, b, m, n): return None if b[2] < .07 else 'main'
def chest(a, b, m, n): return 'lid' if 'lid' in n or 'lock' in n else 'main'
def hyd(a, b, m, n): return None if 'aged' in n or 'chain' in n else 'main'
def micro(a, b, m, n): return None if 'glass' in m and False else 'main'
# id: model, longest side, key, triangles, turn about y, pivots (model metres, three axes)
L = dict(megaphone=('Megaphone_01', .5, M, 4400, 90), duck=('rubber_duck_toy', .42, M, 4200, 0), gnome=('garden_gnome', .7, M, 4400, 0), boombox=('boombox', .6, boom, 4300, 0), plunger=('plunger', .62, M, 2400, 0), extinguisher=('korean_fire_extinguisher_01', .62, exting, 4300, 0),
    cannon=('cannon_01', .85, cannon, dict(main=3300, barrel=1200), 0, dict(barrel=(0, .585, .30))), cake=('strawberry_chocolate_cake', .46, M, 4450, 0), wetfloor=('WetFloorSign_01', .62, M, 228, 0), pump=('tire_pump', .66, pump, dict(main=3400, handle=900), 0, dict(handle=(0, .5, -.025))),
    fan=('ceiling_fan', .95, fan, dict(main=2500, blades=1900), 0, dict(blades=(0, -.4, 0))), onion=('yellow_onion', .4, M, 2600, 0), trash=('trashbag', .6, M, 4400, 0), cat=('concrete_cat_statue', .62, M, 4400, 0), mousetrap=('mousetrap', .5, trap, dict(main=3400, bar=700), 0, dict(bar=(0, .0065, -.0028))),
    ukulele=('Ukulele_01', .68, M, 4400, 0), alarm=('alarm_clock_01', .46, noglass, 4400, 0), horse=('horse_head', .62, horse, 4400, 0), chest=('treasure_chest', .68, chest, dict(main=2500, lid=1950), 0, dict(lid=(0, .415, -.255))), microwave=('vintage_microwave', .6, micro, 4300, 0),
    hydrant=('fire_hydrant', .72, hyd, 4400, 0), rat=('street_rat', .55, M, 4450, 0), tyre=('old_tyre', .62, M, 2880, 0), bust=('marble_bust_01', .62, M, 4400, 0), elephant=('carved_wooden_elephant', .5, M, 2752, 90))
ip = f'{ROOT}/public/m/gifts/index.json'; J = json.load(open(ip)) if os.path.exists(ip) else {}
for g in (A['only'].split(',') if 'only' in A else L):
    a, S, key, tr, ry, *pv = L[g]; pv = pv[0] if pv else {}; bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); P = ph(a, g, key=key, tris=tr, ang=60 if g in ('duck', 'onion', 'trash', 'cat', 'horse', 'bust', 'rat', 'cake', 'gnome', 'elephant') else 42)
    if g == 'boombox':          # push the aerial in
        o = P.pop('ant'); C = Vector((-.155, .057, .232)); xf(o, Matrix.Translation(C) @ Matrix.Scale(.30, 4) @ Matrix.Translation(-C)); P['main'] = join([P['main'], o]); tidy(P['main'])
    if g == 'microwave':        # the front left of the shell becomes a door on a left hinge, with a dark oven behind it
        o = P['main']; bm = bmesh.new(); bm.from_mesh(o.data); D = [f for f in bm.faces if all(v.co.y < -.31 for v in f.verts) and f.calc_center_median().x < .19 and max(v.co.x for v in f.verts) < .22 and f.calc_center_median().z > .03]; b2 = bm.copy(); ids = {f.index for f in D}
        bmesh.ops.delete(bm, geom=D, context='FACES'); b2.faces.ensure_lookup_table(); bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.index not in ids], context='FACES'); bm.to_mesh(o.data); m2 = bpy.data.meshes.new('door'); b2.to_mesh(m2); [m2.materials.append(m) for m in o.data.materials]; d = bpy.data.objects.new('door', m2); bpy.context.collection.objects.link(d); print('door faces', len(ids), bb(d))
        a0, b0 = bb(d); x0, x1, z0, z1, yf = a0[0] + .035, b0[0] - .015, a0[2] + .035, b0[2] - .035, -.318; surf('oven', 1, .6, col=(.022, .02, .018)); K = Geo()
        q = lambda x, z, y: (x, z, -y)
        for F, n in (([q(x0, z0, .2), q(x1, z0, .2), q(x1, z1, .2), q(x0, z1, .2)], (0, 0, 1)), ([q(x0, z0, yf), q(x1, z0, yf), q(x1, z0, .2), q(x0, z0, .2)], (0, 1, 0)), ([q(x0, z1, yf), q(x1, z1, yf), q(x1, z1, .2), q(x0, z1, .2)], (0, -1, 0)), ([q(x0, z0, yf), q(x0, z1, yf), q(x0, z1, .2), q(x0, z0, .2)], (1, 0, 0)), ([q(x1, z0, yf), q(x1, z1, yf), q(x1, z1, .2), q(x1, z0, .2)], (-1, 0, 0)),
            ([q(a0[0], a0[2], yf), q(b0[0], a0[2], yf), q(b0[0], z0, yf), q(a0[0], z0, yf)], (0, 0, 1)), ([q(a0[0], z1, yf), q(b0[0], z1, yf), q(b0[0], b0[2], yf), q(a0[0], b0[2], yf)], (0, 0, 1)), ([q(a0[0], z0, yf), q(x0, z0, yf), q(x0, z1, yf), q(a0[0], z1, yf)], (0, 0, 1)), ([q(x1, z0, yf), q(b0[0], z0, yf), q(b0[0], z1, yf), q(x1, z1, yf)], (0, 0, 1)),
            ([q(a0[0], a0[2], yf), q(b0[0], a0[2], yf), q(b0[0], b0[2], yf), q(a0[0], b0[2], yf)], (0, 0, -1))): K.poly(F, 'oven', n=n)
        # the door needs a back too
        back = Geo(); back.poly([q(a0[0], a0[2], -.322), q(b0[0], a0[2], -.322), q(b0[0], b0[2], -.322), q(a0[0], b0[2], -.322)], 'oven', n=(0, 0, -1)); bk = back.done('bk'); P['main'] = join([o, K.done('oven_')]); P['door'] = join([d, bk]); tidy(P['main']); tidy(P['door']); pv = dict(door=(a0[0] + .004, (a0[2] + b0[2]) / 2, .335))
    R = Matrix.Rotation(math.radians(ry), 4, 'Z'); pv = {k: (R @ V(p)) for k, p in pv.items()}
    for o in P.values(): xf(o, R)
    a0, b0 = bb(list(P.values())); s = S / float((b0 - a0).max()); c = Vector(((a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2, a0[2])); T = Matrix.Scale(s, 4) @ Matrix.Translation(-c)
    for o in P.values(): xf(o, T)
    r = P['main']; r.name = r.data.name = g; r.matrix_basis = Matrix()
    for k, o in P.items():
        if k != 'main': q = T @ pv[k]; xf(o, Matrix.Translation(-q)); o.name = o.data.name = k; o.parent = r; o.matrix_basis = Matrix.Translation(q)
    bpy.context.view_layer.update(); sz = (b0 - a0) * s; J[g] = dict(size=[round(float(sz[0]), 3), round(float(sz[2]), 3), round(float(sz[1]), 3)], tris=sum(ntri(o) for o in P.values()), parts=[k for k in P if k != 'main'])
    sel(list(P.values())); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{g}.glb', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO', export_vertex_color='NONE'); print('GIFT', g, J[g], [m.name for o in P.values() for m in o.data.materials], flush=True)
json.dump(J, open(ip, 'w'), separators=(',', ':'))
