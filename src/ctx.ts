// The one shared bag everything reaches into, so modules don't import each other in circles.
import type { Object3D, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import type { Fx } from './fx'
import type { Guest } from './guest'
import type { Linda } from './linda'
import type { Thing } from './thing'
import type { Room } from './room'
import { Scripts } from './co'
export const X = {
  scene: null as unknown as Scene, cam: null as unknown as PerspectiveCamera, gl: null as unknown as WebGLRenderer, fx: null as unknown as Fx, linda: null as unknown as Linda, room: null as unknown as Room,
  guests: [] as Guest[], things: [] as Thing[], me: null as Guest | null, co: new Scripts(), t: 0,
  /** Camera shake, 0…1. */
  shake: 0,
  /** What plays when nothing louder does. */
  song: 'music_party',
  /** Sideways pull while the house tilts. */
  tilt: null as unknown as Vector3,
  say: (_: string) => {}, hush: () => {},
  /** Narrates now and then, not every time. */
  chatter: (_: string) => {},
  /** The party's rules. grab: may g pick this up now? steal: g reaches for what v is holding. */
  grab: (_g: Guest, _t: Thing): boolean => true, steal: (g: Guest, v: Guest) => { g.tugWith(v) }, rip: (_g: Guest, _t: Thing) => {},
  /** A present's model just arrived. */
  onGift: (_id: string, _o: Object3D) => {},
  onUse: (_g: Guest, _t: Thing) => {}, onHit: (_g: Guest, _by: Guest | null) => {}, onPoke: (_what: string) => {}, onMove: (_g: Guest) => {}, onThrow: (_g: Guest, _t: Thing) => {}, onTake: (_g: Guest, _t: Thing) => {},
}
