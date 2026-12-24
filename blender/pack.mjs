// build/room_raw.glb -> public/m/room.glb: textures cut down per material, WebP inside, meshopt. node blender/pack.mjs   (from the repo root)
import { createRequire } from 'node:module'
import { statSync } from 'node:fs'
const need = createRequire(new URL('./node/', import.meta.url)); const imp = (m) => import(need.resolve(m))
const { NodeIO, Logger } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS, EXTTextureWebP, EXTMeshoptCompression } = await imp('@gltf-transform/extensions'); const { dedup, prune, quantize, reorder, weld } = await imp('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'); const sharp = (await imp('sharp')).default
await MeshoptEncoder.ready
// [colour px, normal px, orm px, roughness, metalness] - 0 = no map, the constant is used
const T = { floor: [1024, 1024, 512], paper: [1024, 0, 0, .85, 0], brick: [1024, 512, 0, .88, 0], ph_sofa_03: [1024, 512, 512], ph_Armchair_01: [1024, 512, 512], rug: [1024, 0, 0, .95, 0], books: [1024, 0, 0, .6, 0],
  ph_Rockingchair_01: [512, 0, 0, .45, 0], ph_Ottoman_01: [512, 512, 0, .42, 0], ph_coffee_table_round_01: [512, 0, 512], ph_vintage_wooden_drawer_01: [1024, 512, 0, .5, 0], ph_Television_01: [512, 0, 0, .45, 0], ph_vintage_grandfather_clock_01: [1024, 0, 0, .45, 0], ph_wooden_bookshelf_worn: [512, 512, 0, .8, 0],
  ph_mantel_clock_01: [512, 0, 256], ph_brass_candleholders_02: [512, 0, 256], ph_brass_candleholders_01: [512, 0, 256], ph_ornate_mirror_01: [512, 0, 256], ph_fancy_picture_frame_02: [512, 0, 256], ph_fancy_picture_frame_01: [512, 0, 256], ph_Chandelier_02: [512, 0, 256], ph_vintage_oil_lamp: [512, 0, 256],
  ph_tea_set_01: [512, 0, 0, .25, 0], fir: [1024, 0, 0, .85, 0], beam: [512, 0, 0, .7, 0], wood: [512, 0, 0, .45, 0], bark: [512, 0, 0, .95, 0], ph_wooden_bucket_01: [512, 0, 0, .8, 0], ph_wicker_basket_01: [512, 0, 0, .8, 0], ph_potted_plant_02_leaves: [512, 0, 0, .55, 0] }
const DEF = [512, 0, 0, .7, 0], CONST = { ph_side_table_01: .5, ph_potted_plant_04: .5, ph_potted_plant_02_pot: .85, ph_croissant: .55, ph_throw_pillows_01: .95, ph_hanging_picture_frame_01: .5, ph_hanging_picture_frame_03: .4, sage: .5, trim: .5, curtain: .9, ceiling: .92, plaster: .95, soot: .97, hall: .95 }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const d = await io.read('blender/build/room_raw.glb'); d.createExtension(EXTTextureWebP).setRequired(true); const done = new Map()
const shrink = async (t, px, q) => { const k = t.getName() + t.getURI() + px + q; if (done.has(t)) return; const im = sharp(Buffer.from(t.getImage())); const m = await im.metadata(); const s = Math.min(1, px / Math.max(m.width, m.height)); t.setImage(new Uint8Array(await im.resize(Math.round(m.width * s), Math.round(m.height * s)).webp({ quality: q, alphaQuality: 90, effort: 5, smartSubsample: true }).toBuffer())).setMimeType('image/webp'); t.setURI(''); done.set(t, 1) }
for (const m of d.getRoot().listMaterials()) {
  const n = m.getName().replace(/\.\d+$/, ''); const p = T[n] ?? [DEF[0], 0, 0, CONST[n] ?? DEF[3], 0]; const c = m.getBaseColorTexture(), nn = m.getNormalTexture(), o = m.getMetallicRoughnessTexture()
  if (n.startsWith('art_')) { m.setBaseColorTexture(null); m.setBaseColorFactor([.8, .78, .7, 1]) } else if (c) await shrink(c, p[0], n === 'paper' || n === 'rug' || n === 'floor' ? 86 : 80)
  if (nn) { if (p[1]) await shrink(nn, p[1], 84); else m.setNormalTexture(null) }
  if (o) { if (p[2]) await shrink(o, p[2], 78); else m.setMetallicRoughnessTexture(null).setRoughnessFactor(p[3]).setMetallicFactor(p[4]) }
  m.setOcclusionTexture(null); m.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]); m.setDoubleSided(['fir', 'ph_potted_plant_02_leaves', 'ph_potted_plant_04', 'shade', 'curtain', 'ph_sofa_03_fringe'].includes(n)); if (['fir', 'ph_potted_plant_02_leaves', 'ph_sofa_03_fringe'].includes(n)) m.setAlphaMode('MASK').setAlphaCutoff(.42); else m.setAlphaMode('OPAQUE')
}
d.setLogger(new Logger(Logger.Verbosity.ERROR)); await d.transform(dedup(), weld(), prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }))
for (const me of d.getRoot().listMeshes()) for (const p of me.listPrimitives()) { const a = p.getAttribute('POSITION'), v = a.getArray(); for (let i = 0; i < v.length; i++) v[i] = Math.round(v[i] * 8192) / 8192 }        // positions stay float so every node keeps its pivot
await d.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD|COLOR)/, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8 }))
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: 'filter' in EXTMeshoptCompression.EncoderMethod ? EXTMeshoptCompression.EncoderMethod.FILTER : 'quantize' })
await io.write('public/m/room.glb', d)
let tr = 0, tx = 0; for (const n of d.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) tr += p.getIndices().getCount() / 3
const L = d.getRoot().listTextures().map((t) => [t.getImage().byteLength, t.getName()]).sort((a, b) => b[0] - a[0]); for (const l of L) tx += l[0]
console.log('room.glb', (statSync('public/m/room.glb').size / 1e6).toFixed(2), 'MB', tr, 'tris', d.getRoot().listTextures().length, 'textures', (tx / 1e6).toFixed(2), 'MB', L.slice(0, 8).map((l) => l[1] + ' ' + (l[0] >> 10)).join(', '))
console.log('materials', d.getRoot().listMaterials().map((m) => m.getName()).join(' '))
