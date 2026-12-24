// art/raw → public/art (WebP). `npm run art`
import sharp from 'sharp'
import fs from 'node:fs'
fs.mkdirSync('public/art', { recursive: true })
for (const f of fs.readdirSync('art/raw').filter((f) => f.endsWith('.png'))) {
  const n = f.slice(0, -4), src = sharp('art/raw/' + f)
  if (n.startsWith('wrap-')) await src.resize(512, 512).webp({ quality: 82 }).toFile(`public/art/${n}.webp`)
  else if (n.startsWith('art-')) await src.resize(512, 768, { fit: 'cover' }).webp({ quality: 82 }).toFile(`public/art/${n}.webp`)
}
// crayon in R, gouache in G, each stretched to the full range
const S = 512, ch = async (n) => sharp(`art/raw/${n}.png`).resize(S, S).greyscale().normalise({ lower: 1, upper: 99 }).extractChannel(0).raw().toBuffer()
const [r, g] = await Promise.all([ch('tex-crayon'), ch('tex-gouache')]), b = Buffer.alloc(S * S * 3)
for (let i = 0; i < S * S; i++) { b[i * 3] = r[i]; b[i * 3 + 1] = g[i]; b[i * 3 + 2] = (r[i] + g[i]) >> 1 }
await sharp(b, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 88 }).toFile('public/art/paint.webp')
console.log(fs.readdirSync('public/art').map((f) => f + ' ' + (fs.statSync('public/art/' + f).size >> 10) + 'K').join(' · '))
