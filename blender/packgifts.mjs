// build/gifts_raw/*.glb -> public/m/gifts/*.glb (512 px WebP colour + normal + ORM, meshopt). node blender/packgifts.mjs [id…]
import { createRequire } from 'node:module'
import { readdirSync, statSync } from 'node:fs'
const need = createRequire(new URL('./node/', import.meta.url)); const imp = (m) => import(need.resolve(m))
const { NodeIO, Logger } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS, EXTTextureWebP, EXTMeshoptCompression } = await imp('@gltf-transform/extensions'); const { dedup, prune, quantize, reorder, weld } = await imp('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'); const sharp = (await imp('sharp')).default; await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const HERO = { wetfloor: 1024, extinguisher: 1024, boombox: 1024, microwave: 1024, alarm: 1024, gnome: 1024 }, MASK = /paper|speakers/
const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('blender/build/gifts_raw').map((f) => f.slice(0, -4)); let all = 0
await Promise.all(ids.map(async (g) => {
  const d = await io.read(`blender/build/gifts_raw/${g}.glb`); d.setLogger(new Logger(Logger.Verbosity.ERROR)); d.createExtension(EXTTextureWebP).setRequired(true); const seen = new Set()
  const cut = async (t, px, q) => { if (!t || seen.has(t)) return; seen.add(t); t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).resize(px, px, { fit: 'inside', withoutEnlargement: true }).webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer())).setMimeType('image/webp').setURI('') }
  for (const m of d.getRoot().listMaterials()) { const n = m.getName(), sub = /cap|paper|speakers|clamp/.test(n) ? .5 : 1; m.setOcclusionTexture(null).setDoubleSided(g === 'trash'); await cut(m.getBaseColorTexture(), (HERO[g] ?? 512) * (MASK.test(n) ? .5 : 1), 80); await cut(m.getNormalTexture(), 512 * sub, 80); await cut(m.getMetallicRoughnessTexture(), 512 * sub, 72); await cut(m.getEmissiveTexture(), 256, 70); m.setAlphaMode(MASK.test(n) ? 'MASK' : 'OPAQUE'); if (MASK.test(n)) m.setAlphaCutoff(.5) }
  await d.transform(dedup(), weld(), prune({ keepLeaves: true, keepAttributes: false }))
  for (const me of d.getRoot().listMeshes()) for (const p of me.listPrimitives()) { const v = p.getAttribute('POSITION').getArray(); for (let i = 0; i < v.length; i++) v[i] = Math.round(v[i] * 16384) / 16384 }
  await d.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD)/, quantizeNormal: 10, quantizeTexcoord: 14 })); d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  await io.write(`public/m/gifts/${g}.glb`, d); const s = statSync(`public/m/gifts/${g}.glb`).size; all += s; let t = 0; for (const n of d.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) t += p.getIndices().getCount() / 3
  console.log(g.padEnd(13), (s >> 10) + ' KB', t + ' tris', d.getRoot().listNodes().map((n) => n.getName()).join('>'), s > 3e5 ? '<-- over 300 KB' : '')
})); console.log('total', (all / 1e6).toFixed(2), 'MB')
