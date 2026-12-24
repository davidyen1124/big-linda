// Keys, thumbs and pokes → what the player wants.
import { Vector3 } from 'three'
import { clamp } from './animal'
import { X } from './ctx'
import { S } from './sound'
export const I = { x: 0, z: 0, jump: false, orbit: 0, pitch: 0, touch: false, onPoke: (_x: number, _y: number) => {}, onKey: (_: string) => {}, playing: () => false }
const down = new Set<string>(), move: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 }
export type Act = 'grab' | 'use' | 'special' | 'jump'
/** One press of an action button, from a key or a thumb. */
export function press(a: Act) {
  const g = X.me; if (!g || !I.playing()) return; S.wake()
  for (const k of ['sleep', 'freeze', 'sob', 'dance'] as const) if (g.st[k] > 0) g.st[k] = Math.max(0.01, g.st[k] - 0.3)
  if (g.tug) { g.tug.pull(g); return } if (a === 'jump') { g.jumpQ = 0.14; I.jump = true } else if (a === 'grab') g.act(); else if (a === 'use') g.useIt(); else g.special()
}
export function initInput(cv: HTMLCanvasElement, el: HTMLElement) {
  const knob = el.firstElementChild as HTMLElement
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const on = document.activeElement, btn = on instanceof HTMLButtonElement; if (I.playing() && (move[e.code] || e.code === 'Space')) { e.preventDefault(); if (btn) on.blur() } if (e.repeat) return; down.add(e.code)
    if (I.playing()) { if (e.code === 'Space') press('jump'); else if (e.code === 'KeyE' || (e.code === 'Enter' && !btn)) press('grab'); else if (e.code === 'KeyF') press('use'); else if (e.code === 'KeyQ') press('special') } I.onKey(e.code)
  }); addEventListener('keyup', (e) => { down.delete(e.code); if (e.code === 'Space') I.jump = false }); addEventListener('blur', () => { down.clear(); I.jump = false; end() })
  const end = () => { stick.id = -1; stick.x = stick.y = 0; el.classList.remove('on') }
  const ptr = new Map<number, { x: number; y: number; x0: number; y0: number; t: number; far: boolean }>()
  cv.addEventListener('pointerdown', (e) => { S.wake(); I.touch = e.pointerType === 'touch'; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: false }); if (I.touch && I.playing() && stick.id < 0 && e.clientX < innerWidth * 0.55) { stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY } if (X.me?.tug) X.me.tug.pull(X.me) })
  cv.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) p.far = true; if (!p.far) return
    if (e.pointerId === stick.id) { let x = p.x - stick.x0, y = p.y - stick.y0; const l = Math.hypot(x, y), m = 46; if (l > m) { stick.x0 += x * (1 - m / l); stick.y0 += y * (1 - m / l); x *= m / l; y *= m / l } stick.x = x / m; stick.y = y / m; el.classList.add('on'); el.style.left = stick.x0 + 'px'; el.style.top = stick.y0 + 'px'; knob.style.transform = `translate(${x}px,${y}px)` } else if (I.playing()) { I.orbit = clamp(I.orbit - dx * 0.0055, -1.25, 1.25); I.pitch = clamp(I.pitch + dy * 0.003, -0.2, 0.45) }
  })
  const up = (e: PointerEvent) => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (e.pointerId === stick.id) end(); if (p && !p.far && e.type === 'pointerup' && performance.now() - p.t < 500) I.onPoke(p.x, p.y) }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
  for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => e.preventDefault())
}
const d = new Vector3()
/** Direction on the floor, seen from the camera. */
export function wish(yaw: number) { let x = stick.x, z = stick.y; for (const k of down) if (move[k]) { x += move[k][0]; z += move[k][1] } const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l } if (l < 0.14) x = z = 0; const c = Math.cos(yaw), s = Math.sin(yaw); return d.set(x * c + z * s, 0, z * c - x * s) }
