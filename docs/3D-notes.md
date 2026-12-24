# 3D notes

## Rebuild (repo root)
| Step | Command |
|---|---|
| Models, textures | `python3 Tools/fetch_phm.py 1k <ids>`, `python3 Tools/fetch_pht.py 1k <ids>`; fir twig colour + alpha at 2k go to `blender/build/fir/{d,a}.png` |
| Surfaces | `uv run --with pillow --with numpy --with scipy python Tools/tex.py` |
| Books (once) | `blender/blender.sh -P books.py` |
| Scene | `blender/blender.sh -P scene.py` (prints every node's size and anything that pokes out of the room) |
| Previews | `blender/blender.sh -P preview.py -- cams=wide,phone,tree,door g=ab,b spp=48` |
| Lightmap UVs + GLB | `blender/blender.sh -P export.py`, then `node blender/pack.mjs` |
| Bakes | `blender/bakes.sh 256` (about 8 min for all), then `uv run --with openexr --with numpy --with pillow python Tools/lm.py`, then `export.py -- bake=1` (tree colours, ranges) and `pack.mjs` again |
| Check | `node blender/open.mjs blender/build/ropen public/m/room.glb`, then `blender/blender.sh -P verify.py` (exported files only) |
| Reflections | `blender/blender.sh -P env.py` |
| Gifts | `blender/blender.sh -P gifts.py [-- only=a,b]`, then `node blender/packgifts.mjs [ids]`; `partcheck.py` shows the hinges moved |

Any change in `scene.py` moves the lightmap UVs: export and bake everything again.

## For the page
- Light: `texel x ranges[<atlas>_<a|b>] x albedo` is the outgoing light, so `lightMapIntensity = range x PI`. Lightmap UVs are the second set (`uv1`), `flipY = false`.
- `tree_needles`: vertex colour R x `ranges.tree_a`, G x `ranges.tree_b` (linear), each times its colour in `treeTint`. Not a tint: patch it out of the diffuse colour. Alpha test about .42, both sides.
- Not in `lightmaps`: `tv_screen`, `window_view`, `mirror_glass` (metal, reflection only), `tree_needles`. `lamp_glow` and `chandelier_glow` have no light A in their texels: draw them as glowing when A is on.
- `art_1..4` have UV 0-1 and a plain cream material; put the drawings on them. `art_3` is an oval.
- Nodes with two materials become a Group of meshes in three.js; the group carries the node name.
- Node origins are exact pivots (positions are not quantised).
- Opening: chest `lid`, mousetrap `bar`, cannon `barrel` up = negative `rotation.x`; microwave `door` = negative `rotation.y`; pump `handle` slides up in y (about .18); fan `blades` turn about y. `pendulum` swings about z.
- Shell lightmaps were baked without the movers (except the lamp's shade and the lower sash, which shape the light), so moving furniture leaves no ghost.

## Traps
- Vertex or texel baking on an alpha card is black where the card is transparent (its corners): the tree is baked on an opaque copy, 6 mm off each side, invisible to all other rays.
- Clipping a lightmap per channel turns firelight green. `lm.py` scales the whole pixel.
- The inside of a lit shade is hundreds of times brighter than the room and bleeds into neighbouring islands: shades are left out of light A.
- A plane outside the window blocks the moon: `window_view` casts no shadow.
- Fairy lights without the needles leave a hot spot each on floor and wall: softer and weaker in the shell bake.
- Poly Haven's clock, alarm clock and picture glass is opaque black in glTF (no transmission): dropped.
- `fir_sapling` needles are real geometry (150k triangles). The tree is built from `fir_sapling_medium`'s twig images on folded cards instead.
- gltf-transform skips UVs outside 0-1 when quantising, so tiling UVs stay float.
- Every lightmap is baked with margin 0. Blender's own margin is added per object and overwrites the edge texels of neighbouring islands (this was the slit on the armchair and the light lines on the mouldings). `mask.py` writes which texels are covered, `Tools/fill.py` fills all the others from the nearest baked texel out to the atlas border, and only then comes the denoiser. `bakes.sh` runs all three.
- A diffuse bake divides light by surface colour, and the TV came out completely black: `bake.py` floors the colour at 0.02 while baking.
- Floor, walls and ceiling are split at z = 6.4 (`ZN` in `scene.py`), behind the camera, never in view of it.
