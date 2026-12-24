// Browsers build a shader the first time something is drawn, and the game stops while they do. So one of everything is drawn behind the loading bar.
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Sprite, SpriteMaterial, type Object3D } from 'three'
import { X } from './ctx'
import { wrapTex } from './fx'
import { GIFTS, loadGift } from './gifts'
import { flatPaint } from './paint'

/** Draws o once, far below the floor. */
async function once(o: Object3D) {
  const g = new Group(); g.position.y = -40; g.add(o); o.traverse((m) => (m.frustumCulled = false)); await X.gl.compileAsync(g, X.cam, X.scene); X.scene.add(g); X.gl.render(X.scene, X.cam); g.removeFromParent()
}
/** Everything in the room and everything a party can throw at the screen. */
export async function warm() {
  const box = new BoxGeometry(0.1, 0.1, 0.1), ball = new SphereGeometry(0.1, 8, 6), c = document.createElement('canvas'); c.width = c.height = 4; const map = new CanvasTexture(c), all = new Group()
  for (const flatShading of [true, false]) all.add(new Mesh(box, new MeshStandardMaterial({ map: wrapTex.stars, side: 2, flatShading })))
  all.add(new Mesh(box, new MeshStandardMaterial()), new Mesh(ball, flatPaint('#ffffff')), new Mesh(ball, flatPaint('#ffffff', { outline: true })), new Mesh(ball, flatPaint('#ffffff', { side: 2 })))
  all.add(new Mesh(box, new MeshBasicMaterial({ map, transparent: true, side: 2, toneMapped: false })), new Mesh(box, new MeshBasicMaterial({ toneMapped: false })), new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })))
  for (const k of ['water', 'cream', 'soot', 'egg'] as const) X.fx.puddle(0, 60, 0.2, k, 0.3)
  // hidden and out-of-view things too, so turning the camera costs nothing
  const back: (() => void)[] = []; X.scene.traverse((o) => { const f = o.frustumCulled, v = o.visible; o.frustumCulled = false; o.visible = true; back.push(() => { o.frustumCulled = f; o.visible = v }) })
  await X.gl.compileAsync(X.scene, X.cam); await once(all); back.forEach((f) => f())
}
/** The other presents, one at a time while the title is up. */
export async function warmGifts(ids = Object.keys(GIFTS)) { for (const id of ids) { try { await once((await loadGift(id)).clone(true)) } catch { /* it loads again when somebody needs it */ } } }
