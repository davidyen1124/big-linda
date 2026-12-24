"""16 covers of decorative_book_set_01 -> build/books.blend (book_00..15, one material) + build/tex/books_diff.png (4x4 atlas). Run once."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; gpu(sc, 8, 0, False); p = f'{PH}/decorative_book_set_01/1k/decorative_book_set_01.blend'
IDS = '02 06 07 08 13 15 23 29 36 41 48 51 65 75 83 87'.split()
with bpy.data.libraries.load(p) as (a, b): b.objects = [n for n in a.objects if n.startswith('book_hardcover') and n[-2:] in IDS]
N = 1024; im = bpy.data.images.new('atl', N, N); L = []
for i, o in enumerate(sorted(b.objects, key=lambda o: o.name)):
    sc.collection.objects.link(o); o.modifiers.clear(); me = o.data; o.location = (0, 0, 0); print('UV', o.name, [u.name for u in me.uv_layers], ntri(o))
    u = me.uv_layers[0]; q = me.uv_layers.new(name='ATL'); A = np.empty(len(me.loops) * 2, 'f4'); u.data.foreach_get('uv', A); A = A.reshape(-1, 2); print('   range', A.min(0), A.max(0)); B = np.clip(A, .002, .998) * .25 + np.array([i % 4, i // 4]) * .25; q.data.foreach_set('uv', B.astype('f4').ravel())
    for s in o.material_slots:
        nt = s.material.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
    L.append(o)
sc.render.bake.margin = 3
for i, o in enumerate(L):
    sel([o]); o.data.uv_layers.active = o.data.uv_layers['ATL']; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_clear=i == 0, margin=3)
im.filepath_raw = f'{TEX}/books_diff.png'; im.file_format = 'PNG'; im.save()
m = bpy.data.materials.new('books'); m.use_nodes = True
for i, o in enumerate(L):
    me = o.data; [me.uv_layers.remove(me.uv_layers[n]) for n in [u.name for u in me.uv_layers if u.name != 'ATL']]; me.uv_layers[0].name = 'UVMap'; me.materials.clear(); me.materials.append(m); decimate(o, 260); weld(o, 40); o.name = o.data.name = f'book_{i:02d}'
bpy.data.libraries.write(f'{BUILD}/books.blend', set(L)); print('OK books')
