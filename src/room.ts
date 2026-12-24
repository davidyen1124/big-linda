// The living room: loads what Blender baked, mixes its two light sets, and makes every single thing in it do something.
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, EquirectangularReflectionMapping, ExtrudeGeometry, GLSL3, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, ShaderMaterial, Shape, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, Vector3, NoColorSpace, DirectionalLight, HemisphereLight, PointLight } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { clamp, damp, pick, rand, Spring } from './animal'
import { X } from './ctx'
import { G, NEAR, rgb } from './paint'
import { fixed, RAPIER, ROOM } from './phys'
import { S } from './sound'
import { Thing, type Mat, type ThingOpts } from './thing'
const { sin, cos, PI, abs, max } = Math
const url = (p: string) => new URL(p, document.baseURI).href
export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const tex = new TextureLoader()
const D = () => RAPIER.ColliderDesc
const q = new Quaternion(), v = new Vector3(), Y = new Vector3(0, 1, 0)

/** Something that swings from a hook. */
interface Swing { obj: Object3D; q0: Quaternion; a: Spring; b: Spring; axis: Vector3; axis2: Vector3 }
interface SceneInfo { lightmaps: Record<string, { atlas: string }>; ranges: Record<string, number>; treeTint?: { a: [number, number, number]; b: [number, number, number] }; points: { fire_at: number[]; star_at: number[]; bulbs: number[][]; baubles: number[][] } }

const DEFS: Record<string, ThingOpts & { boxes?: (w: number, h: number, d: number) => InstanceType<typeof RAPIER.ColliderDesc>[]; tramp?: number }> = {
  sofa: { mass: 46, mat: 'soft', name: 'the sofa', tramp: 8.4, boxes: (w, h, d) => [D().cuboid(w / 2, 0.22, d / 2).setTranslation(0, 0.22, 0), D().cuboid(w / 2, 0.24, 0.12).setTranslation(0, h - 0.26, -d / 2 + 0.12), D().cuboid(0.13, 0.13, d / 2).setTranslation(w / 2 - 0.14, 0.55, 0), D().cuboid(0.13, 0.13, d / 2).setTranslation(-w / 2 + 0.14, 0.55, 0)] },
  armchair: { mass: 20, mat: 'soft', name: 'an armchair', tramp: 7.6, boxes: (w, h, d) => [D().cuboid(w / 2, 0.21, d / 2).setTranslation(0, 0.21, 0), D().cuboid(w / 2, 0.27, 0.1).setTranslation(0, h - 0.3, -d / 2 + 0.12)] },
  rocker: { mass: 9, mat: 'wood', name: 'the rocking chair', boxes: (w, h, d) => [D().roundCuboid(w / 2 - 0.06, 0.16, d / 2 - 0.12, 0.05).setTranslation(0, 0.26, 0), D().cuboid(w / 2 - 0.05, 0.28, 0.05).setTranslation(0, h - 0.3, -d / 2 + 0.14)] },
  ottoman: { mass: 9, mat: 'soft', name: 'a footstool', tramp: 9 },
  table: { mass: 13, mat: 'stone', name: 'the coffee table', boxes: (w, h) => [D().cylinder(0.03, w / 2).setTranslation(0, h - 0.03, 0), D().cylinder(h / 2 - 0.04, w / 2 - 0.16).setTranslation(0, h / 2 - 0.03, 0)] },
  teapot: { mass: 1.2, mat: 'china', name: 'the teapot', shape: 'hull' }, cup_1: { mass: 0.4, mat: 'china', name: 'a teacup' }, cup_2: { mass: 0.4, mat: 'china', name: 'a teacup' }, plate: { mass: 0.5, mat: 'china', name: 'a plate', shape: 'cyl' },
  croissant_1: { mass: 0.3, mat: 'food', name: 'a croissant' }, croissant_2: { mass: 0.3, mat: 'food', name: 'a croissant' }, croissant_3: { mass: 0.3, mat: 'food', name: 'a croissant' },
  sidetable: { mass: 9, mat: 'wood', name: 'the side table' }, lamp: { mass: 2.4, mat: 'glass', name: 'the lamp', shape: 'cyl', low: 0.2 }, tv: { mass: 8, mat: 'plastic', name: 'the television' },
  drawers: { mass: 60, mat: 'wood', name: 'the drawers', lift: false }, clock: { mass: 32, mat: 'wood', name: 'the grandfather clock', low: 0.22 }, mantelclock: { mass: 2, mat: 'wood', name: 'the clock' },
  candle_1: { mass: 1, mat: 'metal', name: 'the candles' }, candle_2: { mass: 1, mat: 'metal', name: 'the candles' }, plant: { mass: 5, mat: 'china', name: 'the plant', shape: 'cyl', low: 0.2 }, potted: { mass: 1, mat: 'china', name: 'a small plant', shape: 'cyl' },
  basket: { mass: 3, mat: 'soft', name: 'the basket' }, pillow_1: { mass: 0.7, mat: 'soft', name: 'a cushion', damp: 1 }, pillow_2: { mass: 0.7, mat: 'soft', name: 'a cushion', damp: 1 },
}
const LIFT_NO = new Set(['drawers'])

export class Room {
  group = new Group(); node: Record<string, Object3D> = {}; info!: SceneInfo; lm = { uKA: { value: 1 }, uKB: { value: 1 }, uHueA: { value: new Color(1, 1, 1) } }
  /** Lamps on? The ceiling light and everything that hums. */
  power = true; private a = 1; fireLevel = 1; disco = 0; private swings: Record<string, Swing> = {}; thing: Record<string, Thing> = {}
  tvOn = false; private tvCh = 0; private tv!: CanvasTexture; private tvT = 0; private tvMat!: MeshBasicMaterial; private key!: DirectionalLight; private hemi!: HemisphereLight; private fireL!: PointLight
  lampOn = true; private bulbs!: InstancedMesh; private bulbP: Vector3[] = []; private star!: Mesh; bulbMode = 0; private glow: MeshBasicMaterial[] = []; private lampMat?: MeshBasicMaterial; private flames: Mesh[] = []; private candleOn = [true, true]; private candleF: Group[] = []
  tree = { lean: new Spring(0, 40, 3.2), side: new Spring(0, 40, 3.2), down: 0, goal: 0, dir: 0.75, shakes: 0 }; private treeCol: any; baubles: Thing[] = []; private baubleM: Mesh[] = []
  window = 0; private winOpen = 0; private view!: ShaderMaterial; private snowT = 0; private fires = 0; private gone = new Set<string>(); private env = 1; private clockT = 0; private chimeAt = 0
  private stock: Record<string, number> = {}

  async load(onP: (f: number) => void) {
    const scene = X.scene; scene.add(this.group)
    const [info, glb] = await Promise.all([fetch(url('m/scene.json')).then((r) => r.json()), gltf.loadAsync(url('m/room.glb'), (e) => onP(e.total ? e.loaded / e.total : 0.5))])
    this.info = info; const atlases = [...new Set(Object.values(this.info.lightmaps).map((l) => l.atlas))]
    const maps: Record<string, Texture | null> = {}
    await Promise.all(atlases.flatMap((n) => ['a', 'b'].map(async (k) => { try { const t = await tex.loadAsync(url(`l/${n}_${k}.webp`)); t.flipY = false; t.channel = 1; t.colorSpace = SRGBColorSpace; t.anisotropy = 4; maps[n + '_' + k] = t } catch { maps[n + '_' + k] = null } })))
    try { const h = await new HDRLoader().loadAsync(url('m/env.hdr')); h.mapping = EquirectangularReflectionMapping; const pm = new PMREMGenerator(X.gl); scene.environment = pm.fromEquirectangular(h).texture; h.dispose(); pm.dispose() } catch { /* lit by lamps only */ }
    // lights for things without a lightmap (gifts, loose bits)
    this.hemi = new HemisphereLight(0xffe2bd, 0x5a4334, 1.25); this.key = new DirectionalLight(0xffdcae, 2.1); this.key.position.set(-0.6, 3, 1.8); this.fireL = new PointLight(0xff7a2a, 5, 5, 1.6); this.fireL.position.set(-1.3, 0.55, -2.6); scene.add(this.hemi, this.key, this.fireL)
    glb.scene.updateMatrixWorld(true); this.group.add(glb.scene)
    glb.scene.traverse((o) => { if (o.name) this.node[o.name] = o })
    for (const [name, o] of Object.entries(this.node)) o.traverse((m) => { if (m instanceof Mesh && this.owner(m) === name) this.light(m, name, maps) })
    this.shell(); this.pictures(); this.fairy(); this.fire(); this.screens(); this.things(); this.hang(); this.collide()
  }
  private owner(m: Object3D): string { let o: Object3D | null = m; while (o) { if (this.node[o.name] === o) return o.name; o = o.parent } return '' }
  /** Baked light: colour × (lamps × uKA + fire × uKB). Three's own lights leave these surfaces alone. */
  private light(m: Mesh, name: string, maps: Record<string, Texture | null>) {
    const mat = (m.material = (m.material as MeshStandardMaterial).clone()) as MeshStandardMaterial; if (mat.map) mat.map.anisotropy = 4
    let L = this.info.lightmaps[name], up = m.parent; while (!L && up) { L = this.info.lightmaps[up.name]; up = up.parent } const A = L && maps[L.atlas + '_a'], B = L && maps[L.atlas + '_b']; const baked = A && B && m.geometry.attributes.uv1
    const vc = !baked && name.includes('needles') && m.geometry.attributes.color; mat.vertexColors = false
    if (!baked && !vc) return
    if (baked) { mat.lightMap = A; mat.lightMapIntensity = this.info.ranges[L.atlas + '_a'] * PI }
    const tint = this.info.treeTint ?? { a: [1, 0.8, 0.55], b: [1, 0.62, 0.36] }, uTA = { value: new Vector3(...tint.a).multiplyScalar((this.info.ranges.tree_a ?? 1) * PI) }, uTB = { value: new Vector3(...tint.b).multiplyScalar((this.info.ranges.tree_b ?? 1) * PI) }; const uB = { value: B ?? null }, uRB = { value: baked ? this.info.ranges[L.atlas + '_b'] * PI : 0 }
    const top = this.topOf(m), loose = top ? (this.loose[top] ??= { value: 0 }) : null, thin = !!loose || name.startsWith('tree')
    mat.customProgramCacheKey = () => `room${vc ? 'v' : ''}${loose ? 'l' : ''}${thin ? 't' : ''}`
    if (vc) mat.defines = { ...mat.defines, VC_LIGHT: '' }
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.lm, { tLmB: uB, uRB, uTA, uTB, ...(loose ? { uLoose: loose } : {}), ...(thin ? { uSee: G.uSee } : {}) })
      if (vc) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec4 vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=color;') }
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uKA,uKB,uRB; uniform vec3 uHueA; uniform sampler2D tLmB; ${loose ? 'uniform float uLoose;' : ''} ${thin ? NEAR : ''} ${vc ? 'varying vec4 vLit; uniform vec3 uTA,uTB;' : ''}`)
        .replace('#include <clipping_planes_fragment>', thin ? 'nearby(.62);' : '')
        .replace('#include <lights_fragment_begin>', 'vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.); vec3 irradiance=vec3(0.); vec3 iblIrradiance=vec3(0.); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);')
        .replace('#include <lights_fragment_maps>', `${vc ? 'vec3 lit=uTA*vLit.r*uKA*uHueA+uTB*vLit.g*uKB;' : 'vec3 lit=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity*uKA*uHueA+texture2D(tLmB,vLightMapUv).rgb*uRB*uKB;'}
          ${loose ? 'if(uLoose>0.){ vec3 nW=inverseTransformDirection(normal,viewMatrix); vec3 gen=vec3(1.,.8,.56)*(1.5+1.05*nW.y+.45*nW.z)*uKA*uHueA+vec3(1.,.55,.28)*(.42+.12*nW.y-.22*nW.z)*uKB; lit=mix(lit,gen,uLoose); }' : ''}
          irradiance+=lit;
          #ifdef USE_ENVMAP
          radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(lit,vec3(.33))*.42,0.,1.4);
          #endif`)
    }
  }
  /** The movable thing a mesh belongs to. */
  private topOf(m: Object3D) { let o: Object3D | null = m; while (o) { if (DEFS[o.name] || o.name.startsWith('book_') || o.name.startsWith('frame_') || o.name === 'mirror') return o.name; o = o.parent } return '' }
  /** 1 = moved from where its light was baked. */
  private loose: Record<string, { value: number }> = {}
  private shell() { for (const [n, o] of Object.entries(this.node)) if (n.startsWith('shell_')) o.userData.poke = n.slice(6); const vw = this.node.window_view as Mesh | undefined
    this.view = new ShaderMaterial({ glslVersion: GLSL3, uniforms: { ...G, uGust: { value: 0 } }, vertexShader: 'out vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `in vec2 q; out vec4 o; uniform float uTime,uGust; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
void main(){ vec3 c=mix(vec3(.10,.15,.30),vec3(.03,.05,.14),q.y); c+=vec3(.75,.8,1.)*smoothstep(.075,.07,length((q-vec2(.68,.74))*vec2(1.,1.1)))*.9; c+=vec3(.2,.26,.42)*exp(-length(q-vec2(.68,.74))*5.);
 float hill=.24+.05*sin(q.x*7.)+.02*sin(q.x*19.); c=mix(c,vec3(.36,.43,.62)*(.6+.4*q.y/hill),smoothstep(.006,-.006,q.y-hill)); float roof=.3+.0; vec2 w=q-vec2(.27,.25); if(abs(w.x)<.1&&w.y>-.02&&w.y<.13-abs(w.x)*.55) c=vec3(.05,.06,.12); if(abs(w.x-.02)<.02&&abs(w.y-.035)<.02) c=vec3(1.,.72,.3);
 for(int i=0;i<4;i++){ float f=float(i); vec2 p=q*(7.+f*4.)+vec2(uTime*(.25+uGust*2.)*(1.+f*.3)+sin(uTime*.5+f)*.3,uTime*(1.1+f*.35)); vec2 id=floor(p); vec2 r=fract(p)-.5; vec2 k=vec2(h(id+f),h(id+f+7.))-.5; c+=smoothstep(.10,.03,length(r-k*.7))*step(.45,h(id+f+3.))*vec3(.75,.8,.95)*(1.-f*.16); }
 o=vec4(pow(c,vec3(2.2)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`.replace('out vec4 o;', '').replace(/\bo=vec4/, 'gl_FragColor=vec4').replace('in vec2 q;', 'varying vec2 q;') }); this.view.glslVersion = null as any; this.view.vertexShader = 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'
    if (vw) vw.material = this.view }
  private pictures() { ['linda', 'toast', 'granny', 'moon'].forEach((n, i) => { const o = this.node['art_' + (i + 1)]; if (!o) return; const t = tex.load(url(`art/art-${n}.webp`)); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; o.traverse((m) => { if (m instanceof Mesh) { const k = m.material as MeshStandardMaterial; k.map = t; k.color.set(0xffffff); k.roughness = 0.85; k.metalness = 0; k.needsUpdate = true } }) }) }
  private fairy() {
    const T = this.node.tree, P = this.info.points; T.updateMatrixWorld(true); this.bulbP = P.bulbs.map((b) => T.worldToLocal(new Vector3(...(b as [number, number, number]))))
    this.bulbs = new InstancedMesh(new SphereGeometry(0.021, 8, 6), new MeshBasicMaterial({ toneMapped: false }), this.bulbP.length); const m = new Matrix4(); this.bulbP.forEach((p, i) => { this.bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)); this.bulbs.setColorAt(i, new Color(1, 0.8, 0.4)) }); this.bulbs.frustumCulled = false; T.add(this.bulbs)
    const sh = new Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI + PI / 2, r = i % 2 ? 0.066 : 0.15; sh[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r) } const sg = new ExtrudeGeometry(sh, { depth: 0.012, bevelThickness: 0.022, bevelSize: 0.014, bevelSegments: 1 }); this.star = new Mesh(sg, new MeshStandardMaterial({ color: 0xffc23a, emissive: 0xffa51f, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.3 })); this.star.position.copy(T.worldToLocal(new Vector3(...(P.star_at as [number, number, number])))); this.star.position.y += 0.05; T.add(this.star)
    const bg = new SphereGeometry(0.055, 18, 14), cols = ['#c8322d', '#e8b23a', '#2f7d6b', '#c94f7c', '#3b6fb5', '#e07a2f']; P.baubles.forEach((b, i) => { const x = new Mesh(bg, new MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.12, metalness: 0.65, envMapIntensity: 1.8 })); x.position.copy(T.worldToLocal(new Vector3(...(b as [number, number, number])))); T.add(x); this.baubleM.push(x) })
    T.userData.poke = 'tree'
  }
  private fire() {
    const at = new Vector3(...(this.info.points.fire_at as [number, number, number])), mat = (k: number) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { ...G, uK: { value: 1 }, uS: { value: k } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 q; uniform float uTime,uK,uS,uB; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=q*2.-1.; float t=uTime*1.5+uS*9.; float y=q.y; float w=n(vec2(p.x*2.2+uS*5.,y*2.4-t*1.6))*.6+n(vec2(p.x*5.+uS,y*5.-t*2.8))*.3+n(vec2(p.x*11.,y*9.-t*4.5))*.14; float shape=1.-smoothstep(.0,1.,abs(p.x)*(1.05+y*.9)); float f=smoothstep(.08,.75,w*1.25+shape*.72-y*(1.32-.25*uK))*smoothstep(0.,.07,y); f*=shape;
 vec3 c=mix(vec3(.9,.16,.02),vec3(1.,.55,.12),smoothstep(.15,.6,f)); c=mix(c,vec3(1.,.93,.62),smoothstep(.6,1.,f)); gl_FragColor=vec4(c*f*1.9*uK*uB,1.); }` })
    for (let i = 0; i < 3; i++) { const m = new Mesh(new PlaneGeometry(0.72, 0.68).translate(0, 0.3, 0), mat(i * 0.37)); m.position.copy(at); m.position.z += 0.06 - i * 0.06; m.position.y -= 0.06; m.scale.setScalar(1 - i * 0.13); m.position.x += (i - 1) * 0.06; m.renderOrder = 4; m.userData.poke = 'fire'; X.scene.add(m); this.flames.push(m) }
    for (const n of ['candle_1', 'candle_2']) { const g = new Group(); this.node[n]?.add(g); this.candleF.push(g) }
  }
  private screens() {
    const o = this.node.tv_screen; const c = document.createElement('canvas'); c.width = 256; c.height = 192; this.tv = new CanvasTexture(c); this.tv.colorSpace = SRGBColorSpace; this.tv.flipY = false; this.tvMat = new MeshBasicMaterial({ color: 0x0d1110, map: this.tv }); o?.traverse((m) => { if (m instanceof Mesh) m.material = this.tvMat })
    for (const n of ['chandelier_glow', 'lamp_glow']) this.node[n]?.traverse((m) => { if (m instanceof Mesh) { const old = m.material as MeshStandardMaterial, k = new MeshBasicMaterial({ map: old.map, color: 0xffd9a0, toneMapped: true, side: old.side }); m.material = k; if (n === 'lamp_glow') this.lampMat = k; else this.glow.push(k) } })
  }
  private things() {
    for (const [n, d] of Object.entries(DEFS).concat(Array.from({ length: 14 }, (_, i) => [`book_${String(i + 1).padStart(2, '0')}`, { mass: 1.6, mat: 'book' as Mat, name: 'some books' }]))) {
      const o = this.node[n]; if (!o) continue; X.scene.attach(o)
      const t = this.thing[n] = new Thing(o, { ...d, lift: d.lift ?? !LIFT_NO.has(n), shape: d.boxes ? undefined : d.shape })
      if (d.boxes) { const [w, h, dd] = t.size; for (const c of t.cols) t.body && RAPIERremove(c); t.cols = d.boxes(w, h, dd).map((x) => addCol(t, x)); } t.trampoline = d.tramp ?? 0
    }
    const T = this.thing
    if (T.lamp) { T.lamp.poke = () => { this.lampOn = !this.lampOn; S.play('switch', { x: T.lamp.p.x }) }; T.lamp.bump = (s) => { if (s > 4) { this.lampOn = false; S.play('bulb_off', { v: 0.4 }) } } }
    if (T.tv) { T.tv.poke = () => this.zap(); T.tv.use = () => this.zap(); T.tv.useName = 'Zap'; T.tv.bump = (s) => { if (s > 3) this.zap() } }
    if (T.clock) { T.clock.poke = () => { this.chimeAt = 1.6; S.play('clock_chime', { v: 0.8 }) }; T.clock.bump = (s) => { if (s > 3) S.play('clock_chime', { v: 0.6, r: rand(0.7, 1.3) }) } }
    if (T.mantelclock) T.mantelclock.poke = () => { S.play('cuckoo'); T.mantelclock.push(0, 2.4, 0.3, 0.4); X.fx.word('CUCKOO', T.mantelclock.center(v), '#8fd3ff', 0.34) }
    if (T.teapot) { T.teapot.useName = 'Pour'; T.teapot.use = (g) => { g.point(0.65, v); X.fx.puddle(v.x, v.z, 0.3); S.play('gulp'); X.fx.spray(T.teapot.center(new Vector3()), 'drop', 8, { v: 1 }) }; T.teapot.bump = (s) => { if (s > 4.5) X.fx.puddle(T.teapot.p.x, T.teapot.p.z, 0.3) } }
    for (const k of ['pillow_1', 'pillow_2']) if (T[k]) { T[k].useName = 'Swing'; T[k].use = (g) => g.swing(T[k]); T[k].poke = () => { T[k].wob = 1; S.play('pillow'); X.fx.spray(T[k].center(v), 'feather', 3, { g: 1, drag: 3 }) } }
    for (const k of ['croissant_1', 'croissant_2', 'croissant_3']) if (T[k]) this.food(T[k])
    for (const k of ['candle_1', 'candle_2']) if (T[k]) T[k].poke = () => { const i = k === 'candle_1' ? 0 : 1; this.candleOn[i] = !this.candleOn[i]; S.play(this.candleOn[i] ? 'fire_whoosh' : 'whoosh', { v: 0.3, r: 1.6 }); if (!this.candleOn[i]) X.fx.puff(T[k].center(v).setY(v.y + 0.25), 3, 0.05, '#cfcac2', 0.2, 1) }
    if (T.rocker) T.rocker.poke = () => { T.rocker.body.applyTorqueImpulse(v.set(1, 0, 0).applyQuaternion(T.rocker.obj.quaternion).multiplyScalar(2.6), true); S.play('creak') }
    if (T.drawers) T.drawers.poke = () => { T.drawers.wob = 0.6; S.play('furniture_scrape', { v: 0.6 }); X.fx.word('SOCKS', T.drawers.center(v).setY(1.2), '#ef6fae', 0.34); X.fx.scraps(v, 'dots', 5, 1.6) }
    if (T.basket) T.basket.poke = () => { T.basket.push(0, 2, 0.8, 0.6); S.play('wood_knock') }
    for (const n of Object.keys(T)) if (n.startsWith('book')) T[n].poke = () => { T[n].push(rand(-0.6, 0.6), 1, 2.4, 0.5); S.play('book') }
    for (const k of ['plant', 'potted']) if (T[k]) T[k].poke = () => { T[k].wob = 1; S.play('tree_shake', { v: 0.5, r: 1.4 }); X.fx.puff(T[k].center(v), 2, 0.05, '#7aa35a', 0.7) }
  }
  food(t: Thing) { t.useName = 'Eat'; t.use = (g) => g.eat(t) }
  private hang() {
    const add = (n: string, axis: Vector3, axis2: Vector3, k = 34, c = 1.5) => { const o = this.node[n]; if (o) { this.swings[n] = { obj: o, q0: o.quaternion.clone(), a: new Spring(0, k, c), b: new Spring(0, k, c), axis, axis2 }; o.traverse((m) => { m.userData.poke ??= n }) } }
    const x = new Vector3(1, 0, 0), z = new Vector3(0, 0, 1); add('chandelier', x, z, 16, 0.7); add('stocking_1', x, z); add('stocking_2', x, z); add('stocking_3', x, z); add('mirror', z, x, 40, 2); add('frame_1', x, z, 40, 1.8); add('frame_2', x, z, 40, 1.8); add('frame_3', z, x, 40, 1.8); add('frame_4', x, z, 40, 1.8); add('door_leaf', Y, z, 9, 0.8)
    for (const n of ['sash', 'switch', 'shelf', 'window_view']) this.node[n]?.traverse((m) => { m.userData.poke = n === 'window_view' ? 'sash' : n })
  }
  private collide() {
    const R = ROOM; fixed(0, -0.5, 1, 7, 0.5, 7, { fr: 0.9, tag: 'floor' }); fixed(0, 2, R.z0 - 0.5, 7, 4, 0.5, { tag: 'wall' }); fixed(R.x0 - 0.5, 2, 2, 0.5, 4, 7); fixed(R.x1 + 0.5, 2, 2, 0.5, 4, 7); fixed(0, 2, R.z1 + 0.5, 7, 4, 0.5, { tag: 'air', fr: 0, re: 0.4 }); fixed(0, R.h + 0.5, 1, 7, 0.5, 7, { tag: 'ceiling' })
    // fireplace: two cheeks, mantel, hearth back
    fixed(-2.0, 0.6, -3.18, 0.22, 0.6, 0.24); fixed(-0.6, 0.6, -3.18, 0.22, 0.6, 0.24); fixed(-1.3, 1.0, -3.18, 0.9, 0.23, 0.26); fixed(-1.3, 1.215, -3.1, 1.02, 0.03, 0.36, { tag: 'wood' })
    // shelf boards and sides
    const s = this.node.shelf; if (s) { const x = s.position.x, z = s.position.z; for (const y of [0.18, 0.37, 0.65, 0.94, 1.26, 1.6, 2.02]) fixed(x, y, z, 0.66, 0.018, 0.22, { tag: 'shelf' }); for (const k of [-0.66, 0.66]) fixed(x + k, 1, z, 0.03, 1.03, 0.25, { tag: 'shelf' }); fixed(x, 1, -3.36, 0.66, 1, 0.03, { tag: 'shelf' }) }
    fixed(-4.42, 0.8, -0.7, 0.14, 0.05, 0.7) // window sill
    // Linda
    fixed(2.3, 1, -3.1, 0.96, 1.1, 0.46, { tag: 'linda', re: 0.5 }); fixed(2.3, 1.5, -2.55, 0.46, 0.5, 0.3, { tag: 'linda', re: 0.5 }); for (const k of [-0.5, 0.5]) fixed(2.3 + k, 0.45, -2.72, 0.22, 0.45, 0.24, { tag: 'linda', re: 0.5 })
    fixed(-3.3 - 0.8 * Math.SQRT1_2, 2, -2.3 - 0.8 * Math.SQRT1_2, 1.56, 2, 0.8, { ry: PI / 4, tag: 'tree' }) // the corner behind the tree: nobody gets lost there
    this.treeCol = [fixed(-3.45, 0.2, -2.45, 0.2, 0.2, 0.2, { tag: 'tree' }), fixed(-3.45, 1.1, -2.45, 0.42, 0.72, 0.42, { tag: 'tree' })]
  }
  // ───────── doing things to the room
  /** What happens when a fixed thing is tapped. Returns its name for the tutorial. */
  poke(what: string, at: Vector3, dir = 1) {
    if (this.gone.has(what)) return; const w = this.node.switch; if (w && what !== 'switch' && at.distanceTo(w.getWorldPosition(v)) < 0.26) what = 'switch' // the switch is small, fingers are not
    const s = this.swings[what]
    if (what === 'chandelier') { s.a.v += 2.2 * dir; s.b.v += rand(-1.5, 1.5); S.play('chandelier'); X.fx.spray(at, 'spark', 4, { up: 0.2 }) }
    else if (what.startsWith('stocking')) { s.a.v -= 5; S.play('pillow', { r: 1.3 }); const n = (this.stock[what] = (this.stock[what] ?? 0) + 1); if (n <= 2) X.co.run(this.treat(at.clone())); else X.fx.spray(at, 'crumb', 4) }
    else if (what === 'mirror' || what.startsWith('frame')) { s.a.v += 4.5 * dir * pick([1, -1]); S.play('wood_knock', { r: 1.2 }); const n = (this.stock[what] = (this.stock[what] ?? 0) + 1); if (n >= 4 && !this.gone.has(what)) this.fall(what) }
    else if (what === 'door_leaf') { s.a.v += 1.8; S.play('creak') }
    else if (what === 'switch') { this.setPower(!this.power) }
    else if (what === 'sash') this.openWindow(this.winOpen < 0.5)
    else if (what === 'shelf') { S.play('wood_knock'); this.nudgeShelf(1) }
    else if (what === 'tree') this.shakeTree(1)
    else if (what === 'fire') { S.play('fire_whoosh'); this.fires = 1.4; X.fx.spray(at, 'spark', 8, { up: 2.4, s: 0.08 }) }
    else if (what === 'rug' || what === 'floor') { S.play(what === 'rug' ? 'step_rug' : 'wood_knock', { v: 0.6 }); X.fx.puff(at, 4, 0.06, '#d9cbb0', 0.8, 0.5) }
    else if (what === 'ceiling') { S.play('plaster', { v: 0.6 }); X.fx.puff(at, 5, 0.07, '#efe8da', 0.5, -0.8); this.swings.chandelier && (this.swings.chandelier.a.v += 0.8) }
    else if (what === 'hole') { S.play('plaster'); X.fx.puff(at, 5, 0.08, '#efe8da', 0.7, 0.2) }
    else if (what === 'curtains') { S.play('whoosh', { v: 0.4, r: 0.8 }); X.fx.puff(at, 3, 0.07, '#cbbfa8', 0.6, 0.2) }
    else { S.play(what === 'brick' || what === 'soot' ? 'stone_slam' : 'wood_knock', { v: 0.45 }); X.fx.puff(at, 2, 0.05, '#e9dfcc', 0.5, 0.3); for (const n of ['frame_1', 'frame_2', 'frame_3', 'frame_4', 'mirror']) if (this.swings[n] && !this.gone.has(n)) this.swings[n].a.v += rand(-1.4, 1.4) }
  }
  private *treat(at: Vector3) { yield 0.12; const src = this.thing.croissant_1; if (!src || X.things.filter((t) => t.name === 'a croissant').length > 9) return; const o = src.obj.clone(true); o.position.copy(at).add(v.set(0, 0.2, 0.25)); o.scale.setScalar(1); X.scene.add(o); const t = new Thing(o, { mass: 0.3, mat: 'food', name: 'a croissant' }); this.food(t); t.body.wakeUp(); t.setVel(rand(-0.8, 0.8), 3, 2.2); S.play('pop') }
  private fall(n: string) {
    const o = this.node[n]; this.gone.add(n); delete this.swings[n]; X.scene.attach(o); o.position.z += n === 'mirror' || n === 'frame_3' ? 0.12 : 0; o.position.x += n === 'frame_1' ? 0.14 : n === 'frame_2' || n === 'frame_4' ? -0.14 : 0
    o.traverse((m) => { delete m.userData.poke }) // from here on it is a thing like any other
    const g = new Group(); g.position.copy(o.position); g.quaternion.copy(o.quaternion); X.scene.add(g); g.attach(o); const t = new Thing(g, { mass: 4, mat: 'glass', name: n === 'mirror' ? 'the mirror' : 'a family portrait' }); const back = n === 'mirror' || n === 'frame_3', side = n === 'frame_1' ? 1 : -1; t.body.wakeUp(); t.setVel(back ? rand(-0.3, 0.3) : side * 1.1, 1.3, back ? 2.3 : 0); t.bump = (s) => { if (s > 4) S.play('glass_break', { v: 0.5 }) }; S.play('snap'); X.chatter(n === 'mirror' ? 'Seven years of bad luck, shared between six.' : 'The portrait had never liked that wall.')
  }
  nudgeShelf(n: number) { const b = Object.entries(this.thing).filter(([k, t]) => k.startsWith('book') && t.body.isSleeping() && t.p.y > 0.3); for (let i = 0; i < n && b.length; i++) { const [, t] = b.splice(Math.floor(rand(b.length)), 1)[0]; t.push(rand(-0.5, 0.5), 0.9, rand(1.8, 2.8), 0.4) } }
  setPower(on: boolean) { if (on === this.power) return; this.power = on; S.play('switch'); S.play(on ? 'power_on' : 'bulb_off'); if (!on) this.setTv(false); const t = this.node.switch_toggle; if (t) t.rotation.x = on ? 0 : 0.5; for (const g of X.guests) g.animal.face(on ? 'happy' : 'scared', 1.2) }
  zap() { if (!this.power) return; if (!this.tvOn) this.setTv(true); else { this.tvCh++; if (this.tvCh > 4) { this.tvCh = 0; this.setTv(false); return } S.play('tv_channel') } if (this.thing.tv) this.thing.tv.wob = 0.5 }
  setTv(on: boolean, ch = this.tvCh) { this.tvCh = ch; if (on === this.tvOn) return; this.tvOn = on; S.play(on ? 'tv_static' : 'switch', { v: 0.4, max: 0.5 }); this.tvMat.color.set(on ? 0xffffff : 0x0d1110); if (on) X.linda.away = 12 }
  openWindow(on: boolean) { if ((this.winOpen > 0.5) === on) return; this.winOpen = on ? 1 : 0; S.play('window'); if (on) { S.play('snow_gust'); this.snowT = 7; X.chatter('Somebody let the weather in.') } }
  shakeTree(k: number) { const T = this.tree; T.lean.v += rand(1.2, 2) * k; T.side.v += rand(-1.6, 1.6) * k; S.play('tree_shake'); this.bulbMode = (this.bulbMode + 1) % 4; T.shakes++; this.dropBaubles(Math.ceil(2 * k)); X.fx.spray(v.set(-3.45, 1.3, -2.2), 'crumb', 0) }
  dropBaubles(n: number) { for (let i = 0; i < n; i++) { const b = this.baubleM.find((m) => m.parent === this.node.tree); if (!b) return; const m = b; const g = new Group(); m.getWorldPosition(g.position); g.position.x += 0.12; g.position.z += 0.14; X.scene.add(g); g.add(m); m.position.set(0, 0.055, 0); const t = new Thing(g, { mass: 0.25, mat: 'glass', name: 'a bauble', shape: 'ball', bounce: 0.55, size: [0.11, 0.11, 0.11], damp: 0.5 }); t.data.b = m; t.poke = () => { t.push(rand(-3, 3), 3, rand(-3, 3)); S.play('baubles') }; t.body.wakeUp(); t.setVel(rand(0.5, 2.2), 1.2, rand(0.5, 2.2)); this.baubles.push(t) } }
  /** The tree goes over; knocks whoever is underneath. dirs: angle towards the room. */
  timber() { const T = this.tree; if (T.goal) return false; T.goal = 1; T.dir = rand(0.35, 1.15); S.play('tree_fall'); X.co.run(this.timbering()); return true }
  private *timbering() { yield 0.75; const d = this.tree.dir, ax = sin(d), az = cos(d); X.shake = 0.8; S.play('wood_crash'); this.dropBaubles(6); for (let r = 0.5; r < 2.4; r += 0.45) X.fx.puff(v.set(-3.45 + ax * r, 0.15, -2.45 + az * r), 3, 0.12, '#88a86a'); X.fx.word('TIMBER', v.set(-3.45 + ax * 1.4, 1, -2.45 + az * 1.4), '#7ec46a', 0.6)
    for (const g of X.guests) { const x = g.pos.x + 3.45, z = g.pos.z + 2.45, along = x * ax + z * az, off = abs(x * az - z * ax); if (along > 0.3 && along < 2.4 && off < 0.6) g.knock(v.set(az * (x * az - z * ax > 0 ? 1 : -1), 0.6, -ax * (x * az - z * ax > 0 ? 1 : -1)), 3.6, null, 1.4) } }
  treeUp() { this.tree.goal = 0; S.play('tree_shake') }
  get treeTip() { const T = this.tree, a = T.down * 1.42; return new Vector3(-3.45 + sin(T.dir) * sin(a) * 1.7, cos(a) * 1.7 + 0.15, -2.45 + cos(T.dir) * sin(a) * 1.7) }

  update(dt: number) {
    const t = X.t; // ── light
    const flick = 0.9 + 0.1 * sin(t * 9.3) * sin(t * 5.1) + 0.05 * sin(t * 23); this.a = damp(this.a, this.power ? (this.disco > 0 ? 0.55 : 1) : 0, this.power ? 9 : 26, dt); let A = this.a * (this.power ? 1 : 1); if (this.swings.chandelier) A *= 1 - min01(abs(this.swings.chandelier.a.v) * 0.012)
    this.fires = max(0, this.fires - dt); const B = this.fireLevel * flick * (1 + this.fires * 0.7); this.lm.uKA.value = A * (this.lampOn ? 1 : 0.93); const dark = 1 - this.a; this.lm.uKB.value = B * (1 + 1.1 * dark); G.uA.value = A; G.uB.value = B * (1 + 0.7 * dark)
    this.disco = max(0, this.disco - dt); const hc = this.lm.uHueA.value; if (this.disco > 0) { const h = Math.floor(t * 4.2) * 0.27 % 1; hc.setHSL(h, 1, 0.62); G.uTint.value.setHSL(h, 0.9, 0.78) } else { hc.setRGB(1, 1, 1); G.uTint.value.setRGB(1, 1, 1) }
    this.hemi.intensity = 1.25 * A + 0.28 + 0.25 * dark; this.key.intensity = 2.1 * A; this.fireL.intensity = 5 * B * (1.4 - 0.5 * this.a); X.scene.environmentIntensity = this.env * (0.3 + 0.7 * A); if (this.disco > 0) this.key.color.copy(hc); else this.key.color.set(0xffdcae)
    for (const m of this.glow) m.color.setRGB(1, 0.82, 0.55).multiplyScalar(0.06 + 1.5 * A).multiply(hc); this.lampMat?.color.setRGB(1, 0.8, 0.5).multiplyScalar(this.lampOn ? 0.1 + 1.4 * A : 0.12)
    for (const f of this.flames) { ((f.material as ShaderMaterial).uniforms.uK.value) = this.fireLevel * (1 + this.fires * 0.5); f.quaternion.setFromAxisAngle(Y, Math.atan2(X.cam.position.x - f.position.x, X.cam.position.z - f.position.z) * 0.6) }
    // ── fairy lights
    const C = this.bulbs.instanceColor!.array as Float32Array, mode = this.bulbMode; for (let i = 0; i < this.bulbP.length; i++) { const w = mode === 0 ? 0.75 + 0.25 * sin(t * 1.5 + i) : mode === 1 ? (sin(t * 6 + i * 2.1) > 0 ? 1.1 : 0.12) : mode === 2 ? (Math.floor(t * 7 + i * 0.35) % 5 === 0 ? 1.5 : 0.2) : 1; const p = mode === 0 ? [1, 0.72, 0.32] : HUES[(i + (mode === 3 ? Math.floor(t * 3) : 0)) % 5]; C[i * 3] = p[0] * w * 1.3; C[i * 3 + 1] = p[1] * w * 1.3; C[i * 3 + 2] = p[2] * w * 1.3 } this.bulbs.instanceColor!.needsUpdate = true; this.star.rotation.y = t * 0.6; this.star.scale.setScalar(1 + 0.06 * sin(t * 3))
    // ── swinging things
    for (const [n, s] of Object.entries(this.swings)) { s.a.to(X.tilt.x * 0.02 * (n === 'chandelier' ? 1 : 0.4), dt); s.b.to(0, dt); if (n === 'door_leaf') s.a.x = clamp(s.a.x, -0.5, 1.2); if (n.startsWith('stocking')) s.a.x = Math.min(0.05, s.a.x); q.setFromAxisAngle(s.axis, s.a.x); s.obj.quaternion.copy(s.q0).premultiply(q); q.setFromAxisAngle(s.axis2, s.b.x); s.obj.quaternion.premultiply(q) }
    const T = this.tree; T.lean.to(0, dt); T.side.to(0, dt); T.down = T.goal ? Math.min(1, T.down + dt * (0.15 + T.down * 3.2)) : damp(T.down, 0, 5, dt); const o = this.node.tree; q.setFromAxisAngle(v.set(cos(T.dir), 0, -sin(T.dir)), T.down * 1.42); o.quaternion.copy(q); q.setFromAxisAngle(v.set(1, 0, 0), T.lean.x * 0.09); o.quaternion.premultiply(q); q.setFromAxisAngle(v.set(0, 0, 1), T.side.x * 0.09); o.quaternion.premultiply(q); this.treeCol[1].setEnabled(T.down < 0.2)
    // ── window and weather
    this.window = damp(this.window, this.winOpen, 6, dt); const sash = this.node.sash; if (sash) { sash.userData.y ??= sash.position.y; sash.position.y = sash.userData.y + this.window * 0.62 } this.snowT = max(0, this.snowT - dt); this.view.uniforms.uGust.value = this.window
    if (this.window > 0.4) { if (Math.random() < dt * 26) X.fx.spray(v.set(-4.2, rand(0.95, 1.5), -0.7 + rand(-0.5, 0.5)), 'flake', 1, { dir: new Vector3(1, 0, 0.1), v: rand(1.6, 3), up: 0.2, g: 0.7, life: 2.6, s: 0.1, drag: 0.5, spread: 0.2 }); S.loop('wind_loop', 0.35); if (this.snowT > 0) for (const th of X.things) if (th.mass < 2 && th.p.x < -1.5 && Math.random() < dt * 2) th.push(1.4, 0.6, rand(-0.4, 0.4)) } else S.loop('wind_loop', 0)
    S.loop('fire_loop', 0.22)
    // ── clock
    this.clockT += dt * (this.chimeAt > 0 ? 60 : 1); this.chimeAt = max(0, this.chimeAt - dt); const pd = this.node.pendulum; if (pd) pd.rotation.z = 0.09 * sin(this.clockT * PI); const now = new Date(), mm = now.getMinutes() + now.getSeconds() / 60; const hm = this.node.hand_m, hh = this.node.hand_h; if (hm) hm.rotation.z = -mm / 60 * 2 * PI - (this.chimeAt > 0 ? this.chimeAt * 9 : 0); if (hh) hh.rotation.z = -((now.getHours() % 12) + mm / 60) / 12 * 2 * PI
    // ── candles, television
    this.candleF.forEach((g, i) => { if (!g.children.length && this.thing['candle_' + (i + 1)]) { const m = new Mesh(new SphereGeometry(0.014, 8, 8).scale(1, 2.1, 1), new MeshBasicMaterial({ color: 0xffc860, toneMapped: false })); m.position.set(0, this.thing['candle_' + (i + 1)].size[1] + 0.02, 0); g.add(m) } g.visible = this.candleOn[i]; g.children[0]?.scale.setScalar(1 + 0.2 * sin(t * 19 + i * 3)) })
    this.tvT -= dt; if (this.tvOn && this.tvT < 0) { this.tvT = 0.09; this.drawTv(t) }
    // ── baked light only fits where it was baked, with everything still standing on it
    for (const [n, l] of Object.entries(this.loose)) { const t = this.thing[n]; const off = this.gone.has(n) || (t && (this.off(t) || (ON[n]?.some((k) => this.thing[k] && this.off(this.thing[k])) ?? false))); l.value = damp(l.value, off ? 1 : 0, 9, dt); if (l.value < 0.002) l.value = 0 }
    // ── in the fire: nothing stays, everything comes back angry
    for (const th of X.things) if (!th.holder && th.p.z < -3.0 && th.p.y < 0.75 && abs(th.p.x + 1.3) < 0.44 && th.body.isEnabled()) { th.setVel(rand(-1.5, 1.5), 5.2, rand(5, 6.5)); th.push(0, 0, 0, 1); this.fires = 1.5; S.play('fire_whoosh'); S.play('pop'); X.fx.puff(th.p, 7, 0.12, '#4a4146'); X.fx.spray(th.p, 'spark', 10, { up: 3, s: 0.09 }); X.chatter(`The fire did not want ${th.name} either.`) }
  }
  private off(t: Thing) { return t.dead || !!t.holder || t.p.distanceToSquared(t.home) > 0.0016 || Math.abs(t.obj.quaternion.dot(t.homeQ)) < 0.9995 }
  private drawTv(t: number) {
    const c = this.tv.image as HTMLCanvasElement, x = c.getContext('2d')!, W2 = 256, H = 192, k = Math.floor(t * 11); x.save(); x.fillStyle = ['#e9dcc0', '#2a1712', '#c9d8dd', '#22345c', '#fff'][this.tvCh]; x.fillRect(0, 0, W2, H); x.lineWidth = 6; x.strokeStyle = '#2b2230'; x.lineCap = x.lineJoin = 'round'; const j = () => rand(-1.5, 1.5)
    if (this.tvCh === 0) { ['#d6352b', '#f6c944', '#4ca65a', '#4fb3e8', '#7a5bd0'].forEach((h, i) => { x.fillStyle = h; x.fillRect(i * 52, 0, 52, 60) }); x.beginPath(); x.ellipse(128 + j(), 122, 58, 46, 0, 0, 7); x.fillStyle = '#f4efe8'; x.fill(); x.stroke(); x.beginPath(); x.moveTo(128, 130); x.quadraticCurveTo(122 + 14 * sin(t * 4), 165, 150 + 16 * sin(t * 4), 176); x.lineWidth = 15; x.stroke(); x.fillStyle = '#2b2230'; x.beginPath(); x.arc(106, 112, 6, 0, 7); x.arc(150, 112, 6, 0, 7); x.fill() }
    else if (this.tvCh === 1) { for (let i = 0; i < 16; i++) { const a = i / 15; x.fillStyle = pick(['#ff7a1a', '#ffb02e', '#ffe07a']); x.beginPath(); x.moveTo(50 + a * 156, 150); x.lineTo(40 + a * 176 + rand(-12, 12), 150 - rand(30, 100) * sin(a * PI)); x.lineTo(64 + a * 156, 150); x.fill() } x.fillStyle = '#6b3f22'; x.fillRect(46, 146, 164, 22) }
    else if (this.tvCh === 2) { for (let i = 0; i < 260; i++) { const g = Math.floor(rand(255)); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(rand(W2), rand(H), rand(3, 12), 3) } }
    else if (this.tvCh === 3) { const d = k % 2 ? 9 : -9; x.translate(128, 100 + abs(sin(t * 6)) * -14); x.rotate(sin(t * 6) * 0.2); x.fillStyle = '#d6a052'; x.beginPath(); x.ellipse(0, -26, 30, 34, 0, 0, 7); x.ellipse(0, 26, 36, 38, 0, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-34, 10); x.lineTo(-62, -10 + d); x.moveTo(34, 10); x.lineTo(62, -10 - d); x.moveTo(-14, 62); x.lineTo(-18 + d, 88); x.moveTo(14, 62); x.lineTo(18 + d, 88); x.stroke(); x.fillStyle = '#2b2230'; x.beginPath(); x.arc(-10, -30, 5, 0, 7); x.arc(12, -30, 5, 0, 7); x.fill() }
    else { x.fillStyle = '#d6352b'; x.fillRect(0, 0, W2, H); x.fillStyle = '#fff'; x.font = '900 40px Grandstander, sans-serif'; x.textAlign = 'center'; x.fillText('BUY PEANUTS', 128 + j(), 80 + j()); x.fillText('NOW', 128 + j(), 130 + j()) }
    x.restore(); x.fillStyle = 'rgba(0,0,0,.09)'; for (let y = (k * 5) % 9; y < H; y += 9) x.fillRect(0, y, W2, 3); this.tv.needsUpdate = true
  }
  /** Puts the room back for a new party: everything home, lights on. */
  reset() {
    this.power = true; this.lampOn = true; this.tree.goal = 0; this.openWindow(false); this.setTv(false); this.disco = 0; this.fireLevel = 1; this.stock = {}; X.fx.dry()
    for (const b of this.baubles) { const m = b.data.b as Mesh, i = this.baubleM.indexOf(m); this.node.tree.add(m); m.position.copy(this.node.tree.worldToLocal(new Vector3(...(this.info.points.baubles[i] as [number, number, number])))); b.remove() } this.baubles = []
    for (const t of [...X.things]) { if (t.kind !== 'prop') continue; const mine = Object.values(this.thing).includes(t); if (t.name === 'a croissant' && !mine) { t.remove(); continue } if (t.holder) t.holder.release(); t.solid(true); t.baseScale = 1; t.obj.scale.setScalar(1); t.obj.visible = true; if (mine) { t.place(t.home, t.homeQ); t.body.sleep() } }
  }
}
/** What stands on what. */
const ON: Record<string, string[]> = { table: ['teapot', 'cup_1', 'cup_2', 'plate', 'croissant_1', 'croissant_2', 'croissant_3'], plate: ['croissant_1', 'croissant_2', 'croissant_3'], drawers: ['tv'], sidetable: ['lamp'], sofa: ['pillow_1', 'pillow_2'] }
const HUES = [[1, 0.25, 0.2], [0.3, 1, 0.35], [0.3, 0.55, 1], [1, 0.8, 0.2], [1, 0.35, 0.8]]
const min01 = (x: number) => Math.min(1, x)
import { W, grp, PROP, FIX, GUEST } from './phys'
const RAPIERremove = (c: any) => W.removeCollider(c, false)
const addCol = (t: Thing, d: any) => W.createCollider(d.setMass(t.mass / 4).setFriction(0.7).setRestitution(0.1).setCollisionGroups(grp(PROP, FIX | PROP | GUEST)), t.body)
void [NoColorSpace, RepeatWrapping, rgb]
