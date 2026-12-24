// Everything drawn in HTML: title, guests, buttons, narrator, photo.
import { Vector3 } from 'three'
import { love } from './ai'
import { CROWN } from './animal'
import { X } from './ctx'
import { GIFTS } from './gifts'
import { COOL, NAMES, type Guest } from './guest'
import { I, press, type Act } from './input'
import { myTurn, P, TURN, tell } from './party'
import type { Who } from './parts'
import { S } from './sound'
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const LINE: Record<Who, string> = { keith: 'Bites. Then asks.', brenda: 'Lays eggs at people.', paul: 'Long neck. Short temper.', norman: 'Runs into things on purpose.', susan: 'Rolls over everyone, politely.', doug: 'His tongue gets there first.' }
const MOVE: Record<Who, [string, string]> = {
  keith: ['Chomp', 'M3 8.500c5-5 13-5 18 0l-3 3-3-3-3 3-3-3-3 3zM3 15.500c5 5 13 5 18 0l-3-3-3 3-3-3-3 3-3-3z'], brenda: ['Eggs', 'M12 3.800c3.200 0 6 5.400 6 9.400a6 6 0 0 1-12 0c0-4 2.800-9.400 6-9.400zM8.800 13.500a3.200 3.200 0 0 0 2.600 3.200'], paul: ['Neck', 'M7 20.500V11a4 4 0 0 1 4-4h5.500l2.500 1.800-1.800 2.200H12v9.500M12.500 7V4M15 7V4.500'], norman: ['Charge', 'M12 20v-5M12 15c-4.500 0-7.500-2.500-8.500-7l3 2.500L6.500 5l3.300 4M12 15c4.500 0 7.500-2.500 8.500-7l-3 2.500.0-5.500-3.300 4'], susan: ['Roll', 'M19.500 12a7.500 7.500 0 1 1-2.600-5.700M17.500 3v3.800h-3.800M12 9a3 3 0 1 0 3 3'], doug: ['Tongue', 'M4 7.500c4.500 3.500 11.500 3.500 16 0M9 9.800V16a3 3 0 0 0 6 0V9.800M12 10.500v5'],
}
export const faces: Record<string, string> = {}, thumbs: Record<string, string> = Object.fromEntries(Object.keys(GIFTS).map((id) => [id, `art/gifts/${id}.webp`]))
export const UI = { onTutorial: () => {}, onPlay: () => {}, onHome: () => {}, onStay: () => {}, onPick: (_: number) => {} }
const B: Record<Act, HTMLButtonElement> = {} as any
let chips: { li: HTMLElement; em: HTMLElement; g: HTMLImageElement }[] = [], wants: HTMLElement[] = []
export function initUi() {
  chips = X.guests.map((g) => { const li = document.createElement('li'); li.style.setProperty('--c', CROWN[g.who]); li.innerHTML = '<img class="f" alt=""><em></em><img class="g" alt="">'; (li.children[0] as HTMLImageElement).src = faces[g.who]; $('chips').append(li); return { li, em: li.children[1] as HTMLElement, g: li.children[2] as HTMLImageElement } })
  for (let i = 0; i < 6; i++) { const e = document.createElement('i'); $('wants').append(e); wants.push(e) }
  for (const [a, id] of [['grab', 'aGrab'], ['use', 'aUse'], ['special', 'aSpecial'], ['jump', 'aJump']] as [Act, string][]) { const b = (B[a] = $<HTMLButtonElement>(id)); const up = () => { b.classList.remove('dn'); if (a === 'jump') I.jump = false }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('dn'); press(a) }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('click', (e) => { if (e.detail === 0) press(a) }) }
  const click = (id: string, f: () => void, snd = 'ui_tap') => $(id).addEventListener('click', () => { S.wake(); S.play(snd); f() })
  click('tut', () => UI.onTutorial(), 'ui_page'); click('play', () => UI.onPlay(), 'ui_page'); click('dPlay', () => UI.onPlay(), 'ui_page'); click('again', () => UI.onPlay(), 'ui_page'); click('home', () => UI.onHome(), 'ui_page'); click('stay', () => UI.onStay(), 'ui_page'); click('prev', () => UI.onPick(-1)); click('next', () => UI.onPick(1))
  const snd = $('snd'); let on = true; try { on = localStorage.getItem('sound') !== 'off' } catch { /* private window */ } const set = () => { snd.setAttribute('aria-pressed', String(on)); S.toggle(on) }; set(); snd.addEventListener('click', () => { on = !on; try { localStorage.setItem('sound', on ? 'on' : 'off') } catch { /* fine */ } set(); S.play('ui_tap') })
  const say = $('say'); tell.show = (s) => { if (s) say.textContent = s; say.classList.toggle('up', !!s) }
  const bang = $('bang'); P.big = (s, c = '#ffd23f') => { bang.textContent = s; bang.style.color = c; bang.classList.remove('go'); void bang.offsetWidth; bang.classList.add('go') }
  P.onOwners = owners; P.onTurn = turn; I.onKey = (k) => { const m = document.body.dataset.mode; if (k === 'Escape' && m !== 'title' && m !== 'load') UI.onHome(); else if (m === 'title' && k === 'ArrowLeft') UI.onPick(-1); else if (m === 'title' && k === 'ArrowRight') UI.onPick(1) }
}
export function me(g: Guest) { const w = $('whoText'); w.children[0].textContent = NAMES[g.who]; w.children[1].textContent = LINE[g.who]; const [n, d] = MOVE[g.who]; B.special.children[0].innerHTML = `<path d="${d}"/>`; B.special.children[1].textContent = n; chips.forEach((c, i) => c.li.classList.toggle('me', X.guests[i] === g)) }
export function mode(m: string) { document.body.dataset.mode = m === 'stay' ? 'stay' : m; $('done').hidden = !(m === 'tutorial' && P.step === 10); if (m !== 'photo') $('photo').hidden = true; if (m === 'title') { tell.show(''); $('say').textContent = '' } }
function owners() {
  const r = P.rules; X.guests.forEach((g, i) => { const c = chips[i], k = r ? r.order.indexOf(g.n) : -1, gi = r ? r.of(g.n) : -1, id = gi >= 0 ? r!.gifts[gi].id : ''; c.li.style.order = String(k); c.em.textContent = k >= 0 ? String(k + 1) : ''; const src = id ? thumbs[id] ?? '' : ''; if (src) { if (c.g.getAttribute('src') !== src) c.g.src = src } else c.g.removeAttribute('src'); const lock = gi >= 0 && r!.locked(gi); c.li.classList.toggle('lock', lock); c.li.setAttribute('aria-label', `${NAMES[g.who]}${k >= 0 ? `, number ${k + 1}` : ''}${id ? `, has ${GIFTS[id].name}${lock ? ', locked' : ''}` : ''}`) })
}
function turn() { const r = P.rules, t = r && r.phase !== 'done' && !P.between ? r.turn : -1; X.guests.forEach((g, i) => { chips[i].li.classList.toggle('now', g.n === t); if (g.n === t) chips[i].li.setAttribute('aria-current', 'true'); else chips[i].li.removeAttribute('aria-current') }) }
const text = (b: HTMLElement, s: string) => { const e = b.children[1]; if (e.textContent !== s) { e.textContent = s; b.setAttribute('aria-label', s) } }
const v = new Vector3()
/** Every frame. */
export function frame(target: { t?: any; g?: Guest } | null) {
  const g = X.me; if (!g) return; const r = P.rules, tug = !!g.tug, h = g.holding, tame = g.tum > 0 || g.lifted || g.inside
  text(B.grab, tug ? 'Pull!' : h ? 'Throw' : target?.g ? (target.g.holding ? 'Steal' : 'Shove') : 'Grab'); text(B.use, !h ? 'Use' : h.kind === 'wrapped' ? 'Rip' : h.useName); B.grab.classList.toggle('pull', tug); B.use.classList.toggle('dim', tame || !h || (!h.use && h.kind !== 'wrapped') || (h.data.cd ?? 0) > X.t); B.grab.classList.toggle('dim', !tug && (tame || (!h && !target))); B.special.classList.toggle('dim', tame || g.cool > 0); B.special.style.setProperty('--k', String(Math.max(0, g.cool / COOL)))
  const mine = myTurn(); let hint = P.hint as string; if (P.mode === 'party' && mine && !tug) hint = h?.kind === 'wrapped' ? 'use' : !h && target?.t?.kind === 'wrapped' ? 'grab' : !h && target?.g?.holding?.kind === 'gift' ? 'grab' : ''; for (const k of ['grab', 'use', 'special', 'jump'] as Act[]) B[k].classList.toggle('hint', hint === k && !tug)
  if (r) X.guests.forEach((q, i) => { if (q.n === r.turn) chips[i].li.style.setProperty('--k', String(Math.max(0, P.left / TURN))) })
  // what's worth having, on your turn
  const W = innerWidth, H = innerHeight; for (let i = 0; i < 6; i++) { const e = wants[i], t = P.things[i]; let show = false; if (mine && r && t && !t.dead && t.holder !== g) { v.copy(t.p); v.y += t.size[1] + 0.2; v.project(X.cam); if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) { show = true; const w = r.whyNot(i), open = r.gifts[i].opened; const s = !open ? '?' : w === 'locked' ? 'Locked' : w === 'back' ? 'Not yet' : Math.min(W, H) < 480 ? love(g, r.gifts[i].id) + '♥' : '♥'.repeat(love(g, r.gifts[i].id)); if (e.textContent !== s) e.textContent = s; e.className = !open ? 'q' : w ? 'no' : ''; const x = Math.round((v.x * 0.5 + 0.5) * W), y = Math.round((0.5 - v.y * 0.5) * H); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; if (!open && r.phase === 'last') show = false } } e.style.visibility = show ? 'visible' : 'hidden' }
}
export function showPhoto(src: string) {
  const res = P.result!; $<HTMLImageElement>('pic').src = src; $('cap').textContent = 'Linda’s, 2026. Nobody blinked.'; const ol = $('rank'); ol.innerHTML = ''; res.forEach((q, i) => { const li = document.createElement('li'); li.style.animationDelay = `${0.5 + i * 0.09}s`; li.style.setProperty('--c', CROWN[q.g.who]); const f = new Image(), t = new Image(); f.className = 'f'; f.src = faces[q.g.who]; f.alt = ''; t.src = thumbs[q.id] ?? ''; t.alt = ''; const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'), u = document.createElement('u'), n = document.createElement('span'); b.textContent = NAMES[q.g.who] + (q.g.me ? ' (you)' : '') + (i === 0 ? ', happiest' : ''); n.textContent = GIFTS[q.id].name; u.textContent = '♥'.repeat(q.love); u.setAttribute('aria-label', `${q.love} hearts`); s.append(n, u); d.append(b, s); li.append(f, t, d); ol.append(li) }); $('photo').hidden = false; $('again').focus({ preventScroll: true }) }
