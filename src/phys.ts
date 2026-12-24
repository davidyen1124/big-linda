// Rapier: the world, collision groups, and a few helpers. Bodies of things sit at the middle of their base, like the models.
import RAPIER from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
export type Body = RAPIER.RigidBody
export type Col = RAPIER.Collider
export { RAPIER }
export let W: RAPIER.World
export const GR = 17
export const FIX = 1, PROP = 2, GUEST = 4, GHOST = 8
export const grp = (is: number, hits: number) => (is << 16) | hits
/** The room animals can use. */
export const ROOM = { x0: -4.4, x1: 4.4, z0: -3.4, z1: 3.15, h: 3.3 }
export async function initPhysics() {
  await RAPIER.init()
  W = new RAPIER.World({ x: 0, y: -GR, z: 0 }); W.timestep = 1 / 60; W.integrationParameters.numSolverIterations = 4
}
export function fixed(x: number, y: number, z: number, hx: number, hy: number, hz: number, o: { fr?: number; re?: number; ry?: number; rx?: number; tag?: string } = {}) {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), o.ry ?? 0); if (o.rx) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), o.rx))
  const c = W.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(q).setFriction(o.fr ?? 0.8).setRestitution(o.re ?? 0.1).setCollisionGroups(grp(FIX, PROP | GUEST)))
  tags.set(c.handle, o.tag ?? 'wall'); return c
}
/** What a fixed collider is (for knocking noises). */
export const tags = new Map<number, string>()
const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
/** Height of whatever is under (x, y, z), or null. */
export function under(x: number, y: number, z: number, max = 3, groups = grp(GUEST, FIX | PROP), not?: Body): { y: number; col: Col; ny: number } | null {
  ray.origin.x = x; ray.origin.y = y; ray.origin.z = z; ray.dir.x = 0; ray.dir.y = -1; ray.dir.z = 0
  const h = W.castRayAndGetNormal(ray, max, true, undefined, groups, undefined, not); return h ? { y: y - h.timeOfImpact, col: h.collider, ny: h.normal.y } : null
}
export function cast(o: Vector3, d: Vector3, max: number, groups: number, not?: Body) {
  Object.assign(ray.origin, { x: o.x, y: o.y, z: o.z }); Object.assign(ray.dir, { x: d.x, y: d.y, z: d.z })
  return W.castRay(ray, max, true, undefined, groups, undefined, not)
}
