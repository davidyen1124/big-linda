import './style.css'
import { ACESFilmicToneMapping, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, Raycaster, RingGeometry, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, DirectionalLight, HemisphereLight } from 'three'
import { AI } from './ai'
import { clamp, CROWN, damp, pick, rand } from './animal'
import { X } from './ctx'
import { Fx } from './fx'
import { Guest } from './guest'
import { I, initInput, wish } from './input'
import { Linda, LINDA_AT } from './linda'
import { G, flatPaint, tickPaint } from './paint'
import { feedCheck, lights, lineUp, narrate, P, party, pokeLinda, preload, stay, title, tutorial } from './party'
import { loadAnimals, WHO } from './parts'
import { initPhysics, ROOM, under, W } from './phys'
import { Room } from './room'
import { S } from './sound'
import type { Thing } from './thing'
import * as ui from './ui'
const { sin, cos, min, max, hypot, PI } = Math
const cv = document.getElementById('c') as HTMLCanvasElement, bar = document.querySelector('#load i') as HTMLElement
const load: Record<string, number> = {}, prog = (k: string, f: number) => { load[k] = f; const s = (load.room ?? 0) * 0.7 + (load.animals ?? 0) * 0.15 + (load.gifts ?? 0) * 0.15; bar.style.width = Math.round(s * 100) + '%'; bar.parentElement!.setAttribute('aria-valuenow', String(Math.round(s * 100))) }

const gl = (X.gl = new WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' })); gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.outputColorSpace = SRGBColorSpace
const scene = (X.scene = new Scene()), cam = (X.cam = new PerspectiveCamera(46, 1, 0.1, 40)); scene.background = new Color(0x120c09); X.tilt = new Vector3()
let CW = 0, CH = 0
function size() { const w = cv.clientWidth, h = cv.clientHeight; if (w === CW && h === CH) return; CW = w; CH = h; gl.setPixelRatio(min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (P.mode === 'title' && X.guests.length) lineUp() }

/** Little portraits, taken before anyone is looking. */
function portraits() {
  const s = new Scene(), c = new PerspectiveCamera(24, 1, 0.1, 40), n = 192; gl.setPixelRatio(1); gl.setSize(n, n, false); const bg = gl.getClearColor(new Color()).clone(); gl.setClearColor(0, 0)
  for (const g of X.guests) { const a = g.animal, r = a.root; r.position.set(0, 0, 0); r.rotation.y = 0.32; s.add(r); a.face(g.who === 'paul' ? 'smug' : g.who === 'norman' ? 'o' : g.who === 'susan' ? 'eww' : 'happy', 9); for (let i = 0; i < 40; i++) a.update(1 / 60); a.settle(); const y = a.def.eyes[0][1] - 0.05; c.position.set(0, y + 0.12, 2.15); c.lookAt(0, y, 0); gl.render(s, c); const k = document.createElement('canvas'); k.width = k.height = 128; k.getContext('2d')!.drawImage(cv, 0, 0, 128, 128); ui.faces[g.who] = k.toDataURL('image/png'); X.scene.add(r); a.face('calm', 0) }
  gl.setClearColor(bg, 1); CW = 0
}
const thumbS = new Scene(), thumbC = new PerspectiveCamera(26, 1, 0.1, 20), thumbT = new WebGLRenderTarget(112, 112, { samples: 4 }); { const k = new DirectionalLight(0xfff4e6, 6); k.position.set(-1, 2, 2); thumbS.add(k, new HemisphereLight(0xffffff, 0xb8a698, 4.6)) }
/** Picture of a present for the guests' row. */
function thumb(id: string, o: Object3D) {
  if (ui.thumbs[id]) return; const k = o.clone(true), g = new Group(); g.add(k); thumbS.add(g); thumbS.environment = scene.environment; k.updateMatrixWorld(true); let r = 0.1; const m = new Vector3(), v = new Vector3(); let lo = new Vector3(9, 9, 9), hi = new Vector3(-9, -9, -9); k.traverse((q) => { if (q instanceof Mesh) { q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox!; for (const p of [b.min, b.max]) { v.copy(p).applyMatrix4(q.matrixWorld); lo.min(v); hi.max(v) } } }); m.addVectors(lo, hi).multiplyScalar(0.5); r = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) * 0.62; k.position.sub(m); g.rotation.set(0.3, -0.5, 0); thumbC.position.set(0, 0, r / Math.tan(13 * PI / 180)); thumbC.lookAt(0, 0, 0)
  const old = gl.getRenderTarget(), a = gl.getClearAlpha(); gl.setRenderTarget(thumbT); gl.setClearAlpha(0); const bg = thumbS.background; gl.clear(); gl.render(thumbS, thumbC); const n = 112, px = new Uint8Array(n * n * 4); gl.readRenderTargetPixels(thumbT, 0, 0, n, n, px); gl.setRenderTarget(old); gl.setClearAlpha(a); void bg; thumbS.remove(g)
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n); for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const s = ((n - 1 - y) * n + i) * 4, d = (y * n + i) * 4, al = px[s + 3]; for (let q = 0; q < 3; q++) im.data[d + q] = 255 * min(1, 1.12 * (px[s + q] / max(1, al)) ** (1 / 2.2)); im.data[d + 3] = al } x.putImageData(im, 0, 0); ui.thumbs[id] = c.toDataURL('image/png')
}
X.onGift = thumb

// ───────── who you are, what you're near
function dashes() { const g = new RingGeometry(0.86, 1, 64, 1).rotateX(-PI / 2), I = Array.from(g.index!.array).filter((_, i) => Math.floor(i / 6) % 8 < 5); g.setIndex(I); return g }
const ink = '#2b2230', ring = new Mesh(new RingGeometry(0.3, 0.37, 40).rotateX(-PI / 2), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })), aim = new Mesh(dashes(), new MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })), arrow = new Group(); { const c = new ConeGeometry(0.17, 0.24, 12).rotateX(PI).translate(0, 0.12, 0), s = new CylinderGeometry(0.07, 0.07, 0.2, 10).translate(0, 0.32, 0); for (const g of [c, s]) arrow.add(new Mesh(g, flatPaint('#ffd23f')), new Mesh(g, flatPaint(ink, { outline: true }))) } ring.renderOrder = aim.renderOrder = 1
const ray = new Raycaster(), ndc = new Vector2(), tmp = new Vector3(), tmp2 = new Vector3()
let target: ReturnType<Guest['find']> = null
function setMe(g: Guest) { for (const o of X.guests) o.me = o === g; X.me = g; (ring.material as MeshBasicMaterial).color.set(CROWN[g.who]); ui.me(g) }

/** Tap on anything. */
const cross = new Map<Guest, number>()
function poke(x: number, y: number) {
  const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); let best = 99, g: Guest | null = null
  for (const o of X.guests) { if (o.inside) continue; for (const [p, k] of [[o.chest(tmp), 0.34], [o.animal.headWorld(tmp2), 0.26]] as [Vector3, number][]) { const d = ray.ray.distanceToPoint(p), l = p.distanceTo(cam.position); if (d < k && l < best) { best = l; g = o } } } let linda = false
  for (const [p, k] of [[tmp.set(LINDA_AT.x, 1.55, LINDA_AT.z + 0.5), 0.72], [tmp2.copy(X.linda.tip), 0.25]] as [Vector3, number][]) if (ray.ray.distanceToPoint(p) < k && p.distanceTo(cam.position) < best) { best = p.distanceTo(cam.position); linda = true; g = null }
  const hit = ray.intersectObjects([X.room.group, ...X.things.filter((t) => !t.holder && t.obj.visible).map((t) => t.obj)], true).find((h) => { let o: Object3D | null = h.object; while (o) { if (!o.visible) return false; o = o.parent } return h.object.name !== 'window_glass' })
  if (hit && hit.distance < best - 0.1) { let o: Object3D | null = hit.object, t: Thing | undefined; while (o && !t && !o.userData.poke) { t = o.userData.thing; if (!t) o = o.parent } const at = hit.point.clone(); if (t) { if (t.poke) t.poke(); else { t.wob = 1; t.push(rand(-0.5, 0.5), 2, rand(-0.5, 0.5), 0.4); S.play('wood_knock') } X.onPoke('thing') } else X.room.poke(o?.userData.poke ?? 'walls', at.addScaledVector(ray.ray.direction, -0.06), pick([-1, 1])); return }
  if (linda) { pokeLinda(); return } if (!g) return; const q = g as Guest
  if (P.mode === 'title') { if (q !== X.me) { pickGuest(q); return } } q.animal.thump(4); q.animal.jiggle(rand(-2, 2), 1.4); q.cry(1.1); const n = (cross.get(q) ?? 0) + 1; cross.set(q, n); q.face(n > 2 ? 'angry' : pick(['shock', 'joy', 'eww', 'smug']), 1); if (n > 2 && !q.me) { cross.set(q, 0); X.fx.spray(q.animal.headWorld(tmp).clone(), 'anger', 2, { up: 1 }); if (X.me && P.mode !== 'title' && AI.mode !== 'tame') { q.faceTo(X.me.pos); q.special() } }
}
function pickGuest(g: Guest) { setMe(g); g.animal.wave = 1; g.jumpQ = 0.12; g.cry(); g.face('joy', 1.6); g.lookAt = cam.position; setTimeout(() => (g.animal.wave = 0), 1100) }

// ───────── camera
const cp = new Vector3(0, 1.5, 6), ct = new Vector3(0, 1, 0); let yaw = 0, roll = 0, cut = true, fovT = 46
function camera(dt: number) {
  const tall = CW / CH < 0.8, g = X.me!; let k = 7; const a = tmp, b = tmp2
  if (P.mode === 'title') { a.set(sin(X.t * 0.13) * 0.18, tall ? 2.45 : 1.55, tall ? 7.1 : 6.3); if (tall) a.x += 0.9; b.set(tall ? 0.9 : 0.15, tall ? 1.02 : 0.98, 0.4); fovT = tall ? 52 : clamp(74 - CW / CH * 18, 38, 52); k = 3 } else if (P.mode === 'photo') { a.set(1.0, 1.35, tall ? 7.2 : 4.9); b.set(1.05, 1.02, -0.5); fovT = tall ? 60 : 44; k = 5 }
  else { const lift = tall ? 0.38 : 0.3, D = tall ? 4.5 : 3.75, pit = clamp(lift + I.pitch, 0.12, 0.75); yaw = damp(yaw, I.orbit, 12, dt); const head = g.inside ? 0.6 : 0.8; b.set(g.pos.x * (tall ? 0.94 : 0.84), g.pos.y * 0.75 + head, g.pos.z); a.set(clamp(b.x, -3, 3) + sin(yaw) * cos(pit) * D, b.y + sin(pit) * D, b.z + cos(yaw) * cos(pit) * D); if (!tall) b.y += 0.12; else b.y -= 0.12; fovT = tall ? 54 : 47; if (g.tug) { fovT -= 6 } }
  a.x = clamp(a.x, ROOM.x0 + 0.6, ROOM.x1 - 0.6); a.y = clamp(a.y, 0.5, ROOM.h - 0.2); a.z = clamp(a.z, ROOM.z0 + 0.5, 8.6); if (cut) { cp.copy(a); ct.copy(b); cut = false } cp.lerp(a, 1 - Math.exp(-k * dt)); ct.lerp(b, 1 - Math.exp(-(k + 3) * dt)); X.shake = max(0, X.shake - dt * 1.7); const s = X.shake * X.shake * 0.09, t = X.t * 34; cam.position.set(cp.x + sin(t) * s, cp.y + sin(t * 1.27 + 2) * s, cp.z); cam.lookAt(ct); roll = damp(roll, -X.tilt.x * 0.019, 5, dt); cam.rotateZ(roll + sin(t * 0.8) * s * 0.3); if (Math.abs(cam.fov - fovT) > 0.02) { cam.fov = damp(cam.fov, fovT, 5, dt); cam.updateProjectionMatrix() }
}

/** Tells the shaders where the player is, so they can thin out whatever stands in front. */
function see(g: Guest | null) { const u = G.uSee.value; if (!g) { u.z = 0; return } cam.updateMatrixWorld(); g.chest(tmp); tmp2.copy(tmp).applyMatrix4(cam.matrixWorldInverse); const d = -tmp2.z; tmp.project(cam); u.set((tmp.x + 1) / 2 * cv.width, (tmp.y + 1) / 2 * cv.height, d - 0.75, 0.66 / (d * Math.tan(cam.fov * Math.PI / 360)) * cv.height / 2) }

// ───────── the loop
let last = 0, snap: null | (() => void) = null, dead = false
function frame(ms: number) {
  requestAnimationFrame(frame); if (dead) return; const dt = min(0.05, max(0.001, (ms - last) / 1000)); last = ms; size(); X.t += dt; tickPaint(X.t); const me = X.me!
  if (P.mode !== 'title' && P.mode !== 'photo') { const w = wish(yaw); if (!me.st.bitten) me.want.copy(w); me.jumpHeld = I.jump }
  const n = Math.ceil(dt / 0.0182), h = dt / n; for (let i = 0; i < n; i++) { for (const g of X.guests) g.step(h); W.timestep = h; W.step(); for (const g of X.guests) g.after() }
  X.co.update(dt); for (const g of X.guests) g.update(dt); for (const g of X.guests) if (g.tug && g.tug.a === g) g.tug.update(dt); for (const t of [...X.things]) if (!t.dead) t.update(dt); X.linda.update(dt); X.room.update(dt); feedCheck(); lights()
  if (X.linda.away > 0 && X.room.tvOn && !X.linda.reach) X.linda.look = X.room.thing.tv?.p ?? null; else if (!X.linda.reach && P.mode !== 'photo') X.linda.look = P.mode === 'title' ? cam.position : me.pos
  // soft shadows under everything
  const F = X.fx; F.beginShadows(); for (const g of X.guests) if (!g.inside) { const u = under(g.pos.x, g.pos.y + 0.3, g.pos.z, 3, undefined, g.body), y = u ? u.y : 0; F.shadow(g.pos.x, y + 0.012, g.pos.z, g.yaw, 0.3, 0.26, max(0, g.pos.y - y), 0.6) } for (const t of X.things) { if (t.holder || !t.obj.visible || t.data.worn) continue; const q = t.foot(), c = t.center(tmp); if (t.kind === 'prop' && t.body.isSleeping() && t.p.distanceTo(t.home) < 0.05) continue; F.shadow(c.x, 0.011, c.z, q.yaw, q.hx, q.hz, max(0, t.p.y), 0.66) } F.endShadows(); F.update(dt)
  // markers
  const play = I.playing(); ring.visible = play && !me.inside && !me.lifted; ring.position.set(me.pos.x, max(0.02, me.grounded ? me.pos.y + 0.02 : 0.02), me.pos.z); ring.scale.setScalar(1 + 0.04 * sin(X.t * 5)); target = play && me.can && !me.holding ? me.find() : null; aim.visible = !!target; if (target) { const p = target.t ? target.t.center(tmp) : target.g!.pos, r = target.t ? max(0.2, hypot(target.t.size[0], target.t.size[2]) * 0.52) : 0.4; aim.position.set(p.x, max(0.025, (target.t ? target.t.p.y : p.y) + 0.025), p.z); aim.scale.setScalar(r * (1.08 + 0.05 * sin(X.t * 9))); aim.rotation.y = X.t * 1.4 } const m = play && P.mark ? P.mark() : null; arrow.visible = !!m; if (m) { arrow.position.set(m.x, m.y + 0.12 + 0.09 * Math.abs(sin(X.t * 5)), m.z); arrow.rotation.y = X.t * 2 }
  camera(dt); see(play && !me.inside ? me : null); narrate(dt); S.ear = me.pos.x; if (P.mode !== 'title') ui.frame(target); gl.render(scene, cam); if (snap) { const f = snap; snap = null; f() }
}

async function start() {
  const fonts = Promise.all(['400 40px Kavoon', '700 20px Grandstander', '900 20px Grandstander'].map((f) => document.fonts.load(f))).catch(() => {})
  size(); await Promise.all([initPhysics(), loadAnimals().then(() => prog('animals', 1)), fonts]); X.fx = new Fx(scene, cam); X.room = new Room(); X.linda = new Linda(); scene.add(X.linda.root, ring, aim, arrow); X.guests = []; WHO.forEach((w, i) => { const g = new Guest(w); g.n = i })
  portraits(); await X.room.load((f) => prog('room', f)); prog('room', 1); void preload().then(() => prog('gifts', 1)); ui.initUi(); initInput(cv, document.getElementById('stick')!); let seat = 0; try { seat = Number(localStorage.getItem('guest') ?? 0) || 0 } catch { /* fine */ } setMe(X.guests[clamp(seat, 0, 5)])
  I.playing = () => P.mode === 'party' || P.mode === 'tutorial' || P.mode === 'stay'; I.onPoke = poke; P.onMode = () => { if (P.mode !== 'photo') cut = true; if (P.mode === 'photo' || P.mode === 'stay') cut = false; I.orbit = 0; I.pitch = 0; ui.mode(P.mode) }; P.onPhoto = (ok) => { snap = () => { const c = document.createElement('canvas'); c.width = 960; c.height = 720; const x = c.getContext('2d')!, W2 = cv.width, H2 = cv.height, a = W2 / H2, w = a > 4 / 3 ? H2 * 4 / 3 : W2, h = w * 3 / 4; x.filter = 'contrast(1.05) saturate(1.05)'; x.drawImage(cv, (W2 - w) / 2, (H2 - h) * 0.42, w, h, 0, 0, 960, 720); const s = c.toDataURL('image/jpeg', 0.86); ok(); setTimeout(() => { if (P.mode === 'photo' || P.mode === 'stay') ui.showPhoto(s) }, 900) } }
  let busy = false; const once = async (f: () => Promise<void>) => { if (busy) return; busy = true; try { await f() } finally { busy = false } }
  ui.UI.onPlay = () => void once(async () => { const m = X.me!; try { localStorage.setItem('guest', String(m.n)) } catch { /* fine */ } await party() }); ui.UI.onTutorial = () => void once(tutorial); ui.UI.onHome = () => { if (!busy) title() }; ui.UI.onStay = () => stay(); ui.UI.onPick = (d) => pickGuest(X.guests[(X.me!.n + d + 6) % 6])
  title(); size(); gl.compile(scene, cam); last = performance.now(); requestAnimationFrame(frame); void S.fetchAll()
}
cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true }); cv.addEventListener('webglcontextrestored', () => location.reload()); addEventListener('pageshow', (e) => { if (e.persisted) location.reload() })
void start()
