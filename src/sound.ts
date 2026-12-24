// Plays the recordings in public/audio (all CC0 or public domain, see SOURCES.md). A name picks one of its takes.
interface Clip { file: string; dur: number; loop?: [number, number] }
interface PlayOpts { v?: number; r?: number; x?: number; delay?: number; max?: number }
type Loop = { src: AudioBufferSourceNode; g: GainNode; name: string }
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
/** Raise this when clips change, so no browser mixes old clips with new loop points. */
const VER = '?v=2'
export class Sound {
  ctx: AudioContext | null = null; on = true; private master!: GainNode; private fx!: GainNode; private mus!: GainNode
  private idx: Record<string, Clip> = {}; private takes = new Map<string, string[]>(); private buf = new Map<string, AudioBuffer>(); private last = new Map<string, number>(); private lastTake = new Map<string, number>()
  private loops = new Map<string, Loop>(); private music?: Loop; private wantMusic = ''; private suspect = 0; private rebuilt = 0; onState?: (playing: boolean) => void
  /** Where the camera looks, for left/right. */
  ear = 0
  constructor() {
    const act = () => this.wake(); for (const e of ['touchend', 'click', 'keydown', 'mousedown', 'pointerup']) window.addEventListener(e, act, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend().catch(() => {}); else { this.suspect = performance.now(); this.rebuilt = 0; if (this.on) void this.ctx?.resume().catch(() => {}) } })
    window.addEventListener('pagehide', () => void this.ctx?.suspend().catch(() => {}))
  }
  private at = 0
  wake() {
    if (!this.on) return
    try { (navigator as any).audioSession && ((navigator as any).audioSession.type = 'playback') } catch { /* older Safari */ }
    // after a tab switch iPhones can hand back a context whose clock no longer runs: make a new one
    if (this.ctx && this.suspect && performance.now() - this.suspect > 150 && this.rebuilt < 2 && (this.ctx.state !== 'running' || this.ctx.currentTime === this.at)) { this.rebuilt++; void this.ctx.close().catch(() => {}); this.ctx = null }
    if (!this.ctx) this.build()
    if (this.ctx!.state !== 'running') void this.ctx!.resume().then(() => this.onState?.(true)).catch(() => {})
    this.at = this.ctx!.currentTime; if (this.ctx!.state === 'running' && performance.now() - this.suspect > 600) this.suspect = 0
  }
  private build() {
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' }); this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16; const trim = c.createGain(); trim.gain.value = 0.72
    this.fx = c.createGain(); this.mus = c.createGain(); this.mus.gain.value = 0.42; this.fx.connect(comp); this.mus.connect(comp); comp.connect(trim); trim.connect(this.master); this.master.connect(c.destination)
    const old = [...this.loops.values()]; this.loops.clear(); this.music = undefined; for (const l of old) this.loop(l.name, l.g.gain.value); if (this.wantMusic) { const m = this.wantMusic; this.wantMusic = ''; this.song(m) }
    void this.load()
  }
  private data = new Map<string, ArrayBuffer>()
  /** Fetches the files; decoding waits for the first tap. */
  async fetchAll() {
    const base = new URL('audio/', document.baseURI)
    try { this.idx = await (await fetch(new URL('index.json' + VER, base))).json() } catch { return }
    for (const n of Object.keys(this.idx)) { const k = n.replace(/_\d+$/, ''); if (!this.takes.has(k)) this.takes.set(k, []); this.takes.get(k)!.push(n); if (k !== n && !this.takes.has(n)) this.takes.set(n, [n]) }
    const names = Object.keys(this.idx).sort((a, b) => +a.startsWith('music') - +b.startsWith('music')); let i = 0
    await Promise.all(Array.from({ length: 8 }, async () => { while (i < names.length) { const n = names[i++]; try { this.data.set(n, await (await fetch(new URL(this.idx[n].file + VER, base))).arrayBuffer()); if (this.ctx) await this.decode(n) } catch { /* a missing clip is silent */ } } }))
  }
  private async decode(n: string) { const d = this.data.get(n); if (!d || !this.ctx || this.buf.has(n)) return; try { this.buf.set(n, await this.ctx.decodeAudioData(d.slice(0))); if (this.wantMusic === n && !this.music) { this.wantMusic = ''; this.song(n) } } catch { this.data.delete(n) } }
  private async load() { for (const n of [...this.data.keys()]) await this.decode(n) }
  toggle(on: boolean) { this.on = on; if (on) this.wake(); if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.03) }
  private take(name: string) { const t = this.takes.get(name); if (!t) return; let i = Math.floor(Math.random() * t.length); if (t.length > 1 && i === this.lastTake.get(name)) i = (i + 1) % t.length; this.lastTake.set(name, i); return t[i] }
  play(name: string, o: PlayOpts = {}) {
    const c = this.ctx; if (!c || !this.on || c.state !== 'running') return 0
    const now = c.currentTime; if (now - (this.last.get(name) ?? -9) < 0.045) return 0; this.last.set(name, now)
    const n = this.take(name), b = n && this.buf.get(n); if (!b || !n) return 0
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.r ?? 1) * rnd(0.96, 1.04); g.gain.value = o.v ?? 1; p.pan.value = o.x === undefined ? 0 : Math.max(-0.7, Math.min(0.7, (o.x - this.ear) * 0.16))
    s.connect(g).connect(p).connect(this.fx); const at = now + (o.delay ?? 0); s.start(at); if (o.max) { g.gain.setValueAtTime(o.v ?? 1, at + o.max); g.gain.linearRampToValueAtTime(0, at + o.max + 0.12); s.stop(at + o.max + 0.15) }
    return b.duration
  }
  /** Starts, or changes the level of, a loop. v = 0 stops it. */
  loop(name: string, v: number, r = 1) {
    const c = this.ctx, l = this.loops.get(name); if (l) { if (!c) return; l.g.gain.setTargetAtTime(v, c.currentTime, 0.09); l.src.playbackRate.setTargetAtTime(r, c.currentTime, 0.1); if (v <= 0) { this.loops.delete(name); l.src.stop(c.currentTime + 0.5) } return }
    if (v <= 0 || !c) return; const n = this.take(name), b = n && this.buf.get(n); if (!b || !n) return
    const s = c.createBufferSource(), g = c.createGain(), q = this.idx[n].loop; s.buffer = b; s.loop = true; if (q) { s.loopStart = q[0]; s.loopEnd = q[1] } s.playbackRate.value = r; g.gain.value = 0; g.gain.setTargetAtTime(v, c.currentTime, 0.09); s.connect(g).connect(this.fx); s.start(0, q ? q[0] : 0); this.loops.set(name, { src: s, g, name })
  }
  stopLoops() { for (const n of [...this.loops.keys()]) this.loop(n, 0) }
  /** One piece of music at a time; the same name again changes nothing. */
  song(name: string, fade = 0.6) {
    if (this.wantMusic === name) return; this.wantMusic = name; const c = this.ctx; if (!c) return
    if (this.music) { const m = this.music; m.g.gain.setTargetAtTime(0, c.currentTime, fade / 3); m.src.stop(c.currentTime + fade * 2); this.music = undefined }
    const b = this.buf.get(name); if (!b || !name) return
    const s = c.createBufferSource(), g = c.createGain(), q = this.idx[name]?.loop; s.buffer = b; s.loop = true; if (q) { s.loopStart = q[0]; s.loopEnd = q[1] } g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime + 0.05, fade / 3); s.connect(g).connect(this.mus); s.start(); this.music = { src: s, g, name }
  }
  /** Turns the music down while something important makes a noise. */
  duck(secs = 1) { const c = this.ctx; if (!c) return; const g = this.mus.gain; g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(0.12, c.currentTime, 0.04); g.setTargetAtTime(0.42, c.currentTime + secs, 0.35) }
}
export const S = new Sound()
