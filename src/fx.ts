// Bits that fly about: torn paper, dust puffs, drawn stars / tears / notes, big words, soft shadows, puddles.
import { BufferAttribute, CanvasTexture, Color, DynamicDrawUsage, GLSL3, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, RepeatWrapping, Scene, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, Texture, TextureLoader, Vector3, Euler, CircleGeometry, type Camera } from 'three'
import { COMMON, G, rgb, WOB } from './paint'
import { rand, pick, clamp } from './animal'
const { sin, cos, PI, max, min } = Math
const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), Sc = new Vector3(), E = new Euler(), ZERO = new Matrix4().makeScale(0, 0, 0)

export const WRAPS = ['stars', 'trees', 'stripe', 'dots', 'fish', 'snow', 'peanut', 'holly'] as const
export type Wrap = (typeof WRAPS)[number]
export const wrapTex: Record<string, Texture> = {}
for (const w of WRAPS) { const t = wrapTex[w] = new TextureLoader().load(new URL(`art/wrap-${w}.webp`, document.baseURI).href); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = '' as any; t.anisotropy = 4 }

interface Bit { life: number; max: number; p: Vector3; v: Vector3; s: number; r: Euler; w: Vector3; drag: number; g: number; kind: number; land: boolean; grow: number }
const bit = (): Bit => ({ life: 0, max: 1, p: new Vector3(), v: new Vector3(), s: 0.1, r: new Euler(), w: new Vector3(), drag: 1, g: 9, kind: 0, land: false, grow: 0 })

// ── drawn symbols, one 4 × 4 sheet
export const SYM = { star: 0, tear: 1, note: 2, heart: 3, feather: 4, crumb: 5, zed: 6, anger: 7, popcorn: 8, flake: 9, spark: 10, stink: 11, drop: 12, foam: 13, question: 14, fly: 15 } as const
export type Sym = keyof typeof SYM
function sheet() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!, ink = '#2b2230'
  const cell = (i: number, f: () => void) => { x.save(); x.translate((i % 4) * 128 + 64, (i >> 2) * 128 + 64); x.lineWidth = 7; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = ink; f(); x.restore() }
  const both = (fill: string) => { x.fillStyle = fill; x.fill(); x.stroke() }
  cell(0, () => { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 21 : 48, a = i / 10 * PI * 2 - PI / 2 + (i % 3) * 0.05; x.lineTo(cos(a) * r, sin(a) * r) } x.closePath(); both('#ffd23f') })
  cell(1, () => { x.beginPath(); x.moveTo(0, -46); x.bezierCurveTo(12, -14, 30, 4, 28, 20); x.arc(0, 20, 28, 0, PI); x.bezierCurveTo(-30, 4, -12, -14, 0, -46); both('#8fd3ff') })
  cell(2, () => { x.beginPath(); x.ellipse(-20, 30, 17, 13, -0.4, 0, 7); both(ink); x.beginPath(); x.ellipse(24, 20, 17, 13, -0.4, 0, 7); both(ink); x.lineWidth = 10; x.beginPath(); x.moveTo(-6, 26); x.lineTo(-6, -34); x.lineTo(38, -44); x.lineTo(38, 16); x.stroke() })
  cell(3, () => { x.beginPath(); x.moveTo(0, 42); x.bezierCurveTo(-62, 0, -40, -50, 0, -18); x.bezierCurveTo(42, -52, 60, 0, 0, 42); both('#ff5f6d') })
  cell(4, () => { x.rotate(0.6); x.beginPath(); x.ellipse(0, -4, 15, 44, 0, 0, 7); both('#f08a4a'); x.beginPath(); x.moveTo(0, 54); x.lineTo(0, -34); x.stroke() })
  cell(5, () => { x.beginPath(); x.moveTo(-26, 10); x.lineTo(-10, -22); x.lineTo(24, -14); x.lineTo(28, 16); x.lineTo(-4, 28); x.closePath(); both('#d59a55') })
  cell(6, () => { x.font = '900 104px Grandstander, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 16; x.strokeText('z', 0, 0); x.fillStyle = '#fff'; x.fillText('z', 0, 0) })
  cell(7, () => { x.lineWidth = 13; x.strokeStyle = '#d92b2b'; for (let i = 0; i < 4; i++) { x.rotate(PI / 2); x.beginPath(); x.moveTo(12, -46); x.quadraticCurveTo(14, -14, 46, -12); x.stroke() } })
  cell(8, () => { x.beginPath(); for (const [a, b, r] of [[-16, -12, 22], [16, -14, 21], [20, 14, 20], [-6, 18, 23]]) { x.moveTo(a + r, b); x.arc(a, b, r, 0, 7) } x.stroke(); x.fillStyle = '#fff3cf'; x.fill(); x.fillStyle = '#e8b64c'; x.beginPath(); x.arc(2, 2, 9, 0, 7); x.fill() })
  cell(9, () => { x.strokeStyle = '#fff'; x.lineWidth = 9; for (let i = 0; i < 6; i++) { x.rotate(PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -46); x.moveTo(-13, -38); x.lineTo(0, -24); x.lineTo(13, -38); x.stroke() } })
  cell(10, () => { x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 46, a = i / 8 * PI * 2; x.lineTo(cos(a) * r, sin(a) * r) } x.closePath(); x.fillStyle = '#ffb02e'; x.fill() })
  cell(11, () => { x.strokeStyle = '#6f9a3c'; x.lineWidth = 12; for (const o of [-28, 0, 28]) { x.beginPath(); x.moveTo(o, 44); x.bezierCurveTo(o - 24, 16, o + 24, -8, o, -44); x.stroke() } })
  cell(12, () => { x.beginPath(); x.arc(0, 0, 24, 0, 7); both('#6fc0ee') })
  cell(13, () => { x.beginPath(); x.arc(0, 0, 44, 0, 7); x.fillStyle = '#ffffff'; x.fill(); x.strokeStyle = '#c9d6e2'; x.stroke() })
  cell(14, () => { x.font = '900 112px Grandstander, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 18; x.strokeText('?', 0, 4); x.fillStyle = '#ffd23f'; x.fillText('?', 0, 4) })
  cell(15, () => { x.fillStyle = ink; x.beginPath(); x.ellipse(0, 6, 9, 15, 0, 0, 7); x.fill(); x.fillStyle = '#ffffffaa'; x.beginPath(); x.ellipse(-16, -10, 15, 8, 0.5, 0, 7); x.ellipse(16, -10, 15, 8, -0.5, 0, 7); x.fill(); x.lineWidth = 3; x.stroke() })
  const t = new CanvasTexture(c); t.anisotropy = 4; return t
}

export class Fx {
  group = new Group()
  private paper: InstancedMesh; private pb: Bit[] = []; private sym: InstancedMesh; private sb: Bit[] = []; private puffs: InstancedMesh; private ub: Bit[] = []; private pi = 0; private si = 0; private ui = 0
  private words: { s: Sprite; t: number; d: number; b: number; v: number; text: string }[] = []; private puddles: { m: Mesh; t: number; r: number; x: number; z: number; kind: string }[] = []
  shadows: InstancedMesh; private sha: InstancedBufferAttribute; private shn = 0
  /** Sideways push on light things (sneezes, fans). */
  wind = new Vector3(); floorAt: (x: number, y: number, z: number) => number = () => 0
  constructor(scene: Scene, private cam: Camera) {
    scene.add(this.group)
    const N = 260, g = new PlaneGeometry(1, 0.62, 3, 1), pos = g.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.16 * sin(pos.getX(i) * 4.2))
    const uvr = new InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('iu', uvr)
    const tex: Record<string, { value: Texture }> = {}; WRAPS.forEach((w, i) => { tex['t' + i] = { value: wrapTex[w] } })
    this.paper = new InstancedMesh(g, new ShaderMaterial({ glslVersion: GLSL3, side: 2, toneMapped: false, uniforms: { ...G, ...tex },
      vertexShader: `in vec4 iu; out vec2 q; out vec3 vN,vP; flat out int k; void main(){ q=iu.xy+(uv-.5)*vec2(.34,.21); k=int(iu.z+.5); vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON} in vec2 q; in vec3 vN,vP; flat in int k; out vec4 o; uniform sampler2D ${WRAPS.map((_, i) => 't' + i).join()}; void main(){ vec3 c=vec3(.96,.93,.86); if(gl_FrontFacing){ ${WRAPS.map((_, i) => `${i ? 'else ' : ''}if(k==${i}) c=texture(t${i},q).rgb;`).join(' ')} } o=vec4(lightUp(c,gl_FrontFacing?vN:-vN,vP,vec2(.6)),1.); }` }), N)
    for (let i = 0; i < N; i++) this.pb.push(bit())
    const sg = new PlaneGeometry(1, 1), ik = new InstancedBufferAttribute(new Float32Array(220 * 2), 2); sg.setAttribute('ik', ik); const st = { value: null as Texture | null }; document.fonts.ready.then(() => { st.value = sheet() })
    this.sym = new InstancedMesh(sg, new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...G, t: st },
      vertexShader: `in vec2 ik; out vec2 q; out float a; void main(){ float k=ik.x; a=ik.y; q=(vec2(mod(k,4.),3.-floor(k/4.))+uv)/4.; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `${COMMON} uniform sampler2D t; in vec2 q; in float a; out vec4 o; void main(){ vec4 c=texture(t,q); if(c.a*a<.02) discard; o=vec4(c.rgb/max(c.a,.01)*mix(.6,1.,uA),c.a*a); }` }), 220)
    for (let i = 0; i < 220; i++) this.sb.push(bit())
    const ug = new IcosahedronGeometry(1, 2), uc = new InstancedBufferAttribute(new Float32Array(120 * 3), 3); ug.setAttribute('ic', uc)
    this.puffs = new InstancedMesh(ug, new ShaderMaterial({ glslVersion: GLSL3, toneMapped: false, uniforms: { ...G },
      vertexShader: `uniform float uBoil; in vec3 ic; out vec3 vR,vN,vP,vC; ${WOB} void main(){ vR=position*.3; vC=ic; vec3 p=position*(1.+.07*wob(position*.12).x); vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vN=normalize(mat3(instanceMatrix)*normal); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON} in vec3 vR,vN,vP,vC; out vec4 o; void main(){ vec3 V=normalize(cameraPosition-vP); vec2 g=grain(vR,vN); vec3 c=lightUp(vC,vN,vP,g); float e=dot(V,vN); c=mix(vC*.42,c,smoothstep(.2,.42,e)); o=vec4(c,1.); }` }), 120)
    for (let i = 0; i < 120; i++) this.ub.push(bit())
    // shadows: soft rounded rectangles lying on whatever is below
    const hg = new PlaneGeometry(2, 2).rotateX(-PI / 2); this.sha = new InstancedBufferAttribute(new Float32Array(140 * 4), 4); this.sha.setUsage(DynamicDrawUsage); hg.setAttribute('ih', this.sha)
    this.shadows = new InstancedMesh(hg, new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, uniforms: { ...G },
      vertexShader: `in vec4 ih; out vec2 q; out vec4 h; void main(){ h=ih; vec2 e=ih.xy+ih.z; q=position.xz*e; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position.x*e.x,0.,position.z*e.y,1.); }`,
      fragmentShader: `in vec2 q; in vec4 h; out vec4 o; void main(){ float r=min(h.x,h.y)*.55; vec2 d=abs(q)-h.xy+r; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-r; float a=1.-smoothstep(-h.z*.8,h.z,s); o=vec4(.05,.03,.08,a*a*h.w); }` }), 140)
    this.shadows.renderOrder = 1
    for (const m of [this.paper, this.sym, this.puffs, this.shadows]) { m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO); this.group.add(m) }
    this.sym.renderOrder = 6
  }
  // ── shadows, rebuilt every frame
  beginShadows() { this.shn = 0 }
  shadow(x: number, y: number, z: number, yaw: number, hx: number, hz: number, above: number, dark = 0.62) {
    if (this.shn >= 140 || above > 2.6) return; const i = this.shn++, soft = 0.05 + min(hx, hz) * 0.35 + above * 0.28
    M.compose(P.set(x, y + 0.006 + i * 0.00004, z), Q.setFromAxisAngle(Sc.set(0, 1, 0), yaw), Sc.set(1, 1, 1)); this.shadows.setMatrixAt(i, M); this.sha.setXYZW(i, max(0.01, hx * 0.94), max(0.01, hz * 0.94), soft, dark * (1 - above / 2.6))
  }
  endShadows() { this.shadows.count = this.shn; this.shadows.instanceMatrix.needsUpdate = true; this.sha.needsUpdate = true }
  // ── things to throw about
  scraps(at: Vector3, wrap: Wrap, n = 10, pow = 2.4) {
    const a = this.paper.geometry.attributes.iu as InstancedBufferAttribute, k = WRAPS.indexOf(wrap)
    for (let j = 0; j < n; j++) { const i = this.pi++ % this.pb.length, b = this.pb[i]; b.max = b.life = rand(5, 9); b.p.copy(at).add(P.set(rand(-0.15, 0.15), rand(-0.1, 0.15), rand(-0.15, 0.15))); b.v.set(rand(-1, 1), rand(0.5, 1.5), rand(-1, 1)).multiplyScalar(pow); b.s = rand(0.09, 0.2); b.r.set(rand(6), rand(6), rand(6)); b.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); b.land = false; a.setXYZW(i, Math.random(), Math.random(), k, 0) }
    a.needsUpdate = true
  }
  puff(at: Vector3, n = 6, size = 0.12, color = '#f3ead8', spread = 1.2, up = 0.7) {
    const a = this.puffs.geometry.attributes.ic as InstancedBufferAttribute, c = rgb(color)
    for (let j = 0; j < n; j++) { const i = this.ui++ % this.ub.length, b = this.ub[i], g = rand(PI * 2); b.max = b.life = rand(0.35, 0.75); b.p.copy(at).add(P.set(rand(-0.08, 0.08), rand(0, 0.08), rand(-0.08, 0.08))); b.v.set(cos(g) * spread * rand(0.4, 1), up * rand(0.3, 1.4), sin(g) * spread * rand(0.4, 1)); b.s = size * rand(0.6, 1.4); const m = rand(0.92, 1.05); a.setXYZ(i, c.r * m, c.g * m, c.b * m) }
    a.needsUpdate = true
  }
  spray(at: Vector3, sym: Sym, n = 6, o: { v?: number; up?: number; s?: number; life?: number; g?: number; dir?: Vector3; spread?: number; drag?: number } = {}) {
    for (let j = 0; j < n; j++) { const i = this.si++ % this.sb.length, b = this.sb[i], v = o.v ?? 1.6, sp = o.spread ?? 1; b.kind = SYM[sym]; b.max = b.life = (o.life ?? 0.9) * rand(0.7, 1.25); b.p.copy(at).add(P.set(rand(-0.06, 0.06), rand(-0.04, 0.06), rand(-0.06, 0.06))); b.v.set(rand(-1, 1) * v * sp, (o.up ?? 1.6) * rand(0.6, 1.3), rand(-1, 1) * v * sp); if (o.dir) b.v.addScaledVector(o.dir, v); b.s = (o.s ?? 0.15) * rand(0.75, 1.25); b.r.z = rand(-0.5, 0.5); b.w.z = sym === 'zed' || sym === 'stink' || sym === 'question' ? 0 : rand(-6, 6); b.g = o.g ?? 6; b.drag = o.drag ?? 0.8; b.grow = sym === 'zed' ? 0.12 : 0 }
  }
  /** A big hand-lettered noise. */
  word(text: string, at: Vector3, color = '#ffd23f', size = 0.55) {
    const same = this.words.find((q) => q.t > 0.25 && q.text === text && q.s.position.distanceTo(at) < 1.6); if (same) { same.t = same.d; return }
    let w = this.words.find((q) => q.t <= 0); if (!w) { if (this.words.length > 9) w = this.words[0]; else { const s = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.renderOrder = 10; this.group.add(s); w = { s, t: 0, d: 1, b: 1, v: 0, text }; this.words.push(w) } }
    const c = document.createElement('canvas'), x = c.getContext('2d')!; const f = '900 110px Grandstander, sans-serif'; x.font = f; const W2 = x.measureText(text).width + 64 + text.length * 7; c.width = W2; c.height = 170; x.font = f; x.textBaseline = 'middle'; x.lineJoin = 'round'
    const at2: [string, number, number][] = []; let px = 34; [...text].forEach((ch, i) => { at2.push([ch, px, i]); px += x.measureText(ch).width + 7 }); const each = (f: (ch: string) => void) => { for (const [ch, l, i] of at2) { x.save(); x.translate(l, 88 + sin(i * 2.4) * 9); x.rotate(sin(i * 5.1) * 0.09); f(ch); x.restore() } }
    x.lineWidth = 27; x.strokeStyle = '#2b2230'; each((ch) => x.strokeText(ch, 0, 0)); x.lineWidth = 12; x.strokeStyle = '#fffaf0'; each((ch) => x.strokeText(ch, 0, 0)); x.fillStyle = color; each((ch) => x.fillText(ch, 0, 0))
    const m = w.s.material; m.map?.dispose(); const t = m.map = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; m.needsUpdate = true; w.s.position.copy(at); w.d = w.t = 0.95; w.b = size; w.v = W2 / 170; w.text = text; m.rotation = rand(-0.16, 0.16)
  }
  puddle(x: number, z: number, r = 0.42, kind: 'water' | 'cream' | 'soot' | 'egg' = 'water', secs = 22) {
    const old = this.puddles.length > 13 ? this.puddles.shift() : undefined; if (old) old.m.removeFromParent()
    const g = new CircleGeometry(1, 40).rotateX(-PI / 2), p = g.attributes.position as BufferAttribute, a = rand(6), b = rand(6); for (let i = 1; i < p.count; i++) { const t = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.16 * sin(t * 3 + a) + 0.1 * sin(t * 5 + b); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) }
    const m = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, toneMapped: false, uniforms: { ...G, c: { value: rgb({ water: '#7fc3ea', cream: '#fff6e2', soot: '#2a2327', egg: '#ffce3a' }[kind]) }, f: { value: 1 } },
      vertexShader: `out vec2 q; out vec3 vP; void main(){ q=position.xz; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON} in vec2 q; in vec3 vP; out vec4 o; uniform vec3 c; uniform float f; void main(){ float r=length(q); float n=texture(tPaint,q*.4).r; vec3 k=lightUp(c,vec3(0.,1.,0.),vP,vec2(n)); k=mix(k,vec3(1.),smoothstep(.06,.02,abs(length(q-vec2(-.3,-.32))-.18))*.7*${kind === 'water' || kind === 'egg' ? '1.' : '0.'}); k=mix(k,c*.45,smoothstep(.82,.88,r)); o=vec4(k,${kind === 'water' ? '.72' : kind === 'soot' ? '.8*smoothstep(1.,.3,r)' : '.97'}*f); }` }))
    m.position.set(x, 0.022, z); m.scale.setScalar(0.01); m.renderOrder = 2; this.group.add(m); const q = { m, t: secs, r, x, z, kind }; this.puddles.push(q); return q
  }
  /** Slippery thing underfoot? */
  slippery(x: number, z: number) { return this.puddles.find((p) => p.t > 0.5 && p.kind !== 'soot' && Math.hypot(p.x - x, p.z - z) < p.r * 0.85) }
  dry() { for (const p of this.puddles) p.t = min(p.t, 0.4) }
  update(dt: number) {
    for (let i = 0; i < this.pb.length; i++) { const b = this.pb[i]; if (b.life <= 0) continue; b.life -= dt
      if (!b.land) { b.v.y -= 7 * dt; const k = Math.exp(-2.6 * dt); b.v.multiplyScalar(k); b.v.addScaledVector(this.wind, dt * 2.2); b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.p.x += sin(b.life * 7 + i) * dt * 0.25; const f = this.floorAt(b.p.x, b.p.y + 0.1, b.p.z) + 0.02; if (b.p.y < f) { b.p.y = f + i * 0.00006; b.land = true; b.r.set(-PI / 2 + rand(-0.12, 0.12), 0, b.r.z) } }
      else if (this.wind.lengthSq() > 4) { b.land = false; b.v.set(this.wind.x * 0.3, rand(1, 2.4), this.wind.z * 0.3) }
      const s = b.s * clamp(b.life * 2); this.paper.setMatrixAt(i, b.life <= 0 ? ZERO : M.compose(b.p, Q.setFromEuler(b.r), Sc.set(s, s, s))) }
    this.paper.instanceMatrix.needsUpdate = true
    const ik = this.sym.geometry.attributes.ik as InstancedBufferAttribute
    for (let i = 0; i < this.sb.length; i++) { const b = this.sb[i]; if (b.life <= 0) continue; b.life -= dt; b.v.y -= b.g * dt; b.v.multiplyScalar(Math.exp(-b.drag * dt)); b.v.addScaledVector(this.wind, dt); b.p.addScaledVector(b.v, dt); b.r.z += b.w.z * dt; const t = 1 - b.life / b.max, s = (b.s + b.grow * t) * min(1, t * 9 + 0.3); E.set(0, 0, b.r.z); this.sym.setMatrixAt(i, b.life <= 0 ? ZERO : M.compose(b.p, Q.copy(this.cam.quaternion).multiply(new Quaternion().setFromEuler(E)), Sc.set(s, s, s))); ik.setXY(i, b.kind, clamp(b.life * 4)) }
    ik.needsUpdate = this.sym.instanceMatrix.needsUpdate = true
    for (let i = 0; i < this.ub.length; i++) { const b = this.ub[i]; if (b.life <= 0) continue; b.life -= dt; b.v.multiplyScalar(Math.exp(-3.4 * dt)); b.p.addScaledVector(b.v, dt); b.p.addScaledVector(this.wind, dt * 0.25); const t = 1 - b.life / b.max, s = b.s * sin(min(1, t * 1.15 + 0.12) * PI) * 1.2; this.puffs.setMatrixAt(i, b.life <= 0 ? ZERO : M.compose(b.p, Q.identity(), Sc.set(s, s, s))) }
    this.puffs.instanceMatrix.needsUpdate = true
    for (const w of this.words) { if (w.t <= 0) { w.s.visible = false; continue } w.t -= dt; w.s.visible = true; const t = w.d - w.t, k = t < 0.12 ? t / 0.12 * 1.25 : t < 0.2 ? 1.25 - (t - 0.12) / 0.08 * 0.25 : 1; w.s.position.y += dt * 0.25; const near = min(1, w.s.position.distanceTo(this.cam.position) / 3.4), b = w.b * k * near; w.s.scale.set(b * w.v, b, 1); w.s.material.opacity = clamp(w.t * 6) }
    this.puddles = this.puddles.filter((p) => { p.t -= dt; const s = p.m.scale.x; p.m.scale.setScalar(s + (p.r - s) * (1 - Math.exp(-9 * dt))); (p.m.material as ShaderMaterial).uniforms.f.value = clamp(p.t); if (p.t <= 0) { p.m.removeFromParent(); (p.m.material as ShaderMaterial).dispose(); p.m.geometry.dispose(); return false } return true })
  }
  confetti(at: Vector3, n = 40) { for (let i = 0; i < n; i += 5) this.scraps(at, pick(WRAPS), 5, rand(3, 6)) }
}
void Color
