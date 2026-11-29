import {
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type Bone,
  type Object3D,
  type Skeleton,
  type SkinnedMesh,
} from 'three'
import type { BonePositions, Vec3 } from '~engine/domain/framing'
import { SHRUG_MAX_DEGREES } from '~engine/config/avatar'
import { handCurls, limbDirections } from '~engine/domain/limbs'
import { LIMB_SIDES, type LimbPose, type LimbPoses, type LimbSide } from '~engine/schemas/avatar'

export type FindBone = (name: string) => Object3D | undefined

export type RestPose = ReadonlyMap<string, Quaternion>

export interface QuaternionProp {
  x: number
  y: number
  z: number
  w: number
}

export type PoseTemplate = Record<string, GestureTemplate[string] | QuaternionProp>

interface Chain {
  prefix: 'Left' | 'Right'
  clavicle?: string
  upper: string
  lower: string
  end: string
  tip: string
  across: [string, string]
  up: string
}

const CHAINS: Record<LimbSide, Chain> = {
  left_arm: {
    prefix: 'Left',
    clavicle: 'LeftShoulder',
    upper: 'LeftArm',
    lower: 'LeftForeArm',
    end: 'LeftHand',
    tip: 'LeftHand',
    across: ['LeftShoulder', 'RightShoulder'],
    up: 'Neck',
  },
  right_arm: {
    prefix: 'Right',
    clavicle: 'RightShoulder',
    upper: 'RightArm',
    lower: 'RightForeArm',
    end: 'RightHand',
    tip: 'RightHand',
    across: ['LeftShoulder', 'RightShoulder'],
    up: 'Neck',
  },
  left_leg: {
    prefix: 'Left',
    upper: 'LeftUpLeg',
    lower: 'LeftLeg',
    end: 'LeftFoot',
    tip: 'LeftToeBase',
    across: ['LeftUpLeg', 'RightUpLeg'],
    up: 'Spine',
  },
  right_leg: {
    prefix: 'Right',
    upper: 'RightUpLeg',
    lower: 'RightLeg',
    end: 'RightFoot',
    tip: 'RightToeBase',
    across: ['LeftUpLeg', 'RightUpLeg'],
    up: 'Spine',
  },
}

const ARM_BONES = ['Shoulder', 'Arm', 'ForeArm', 'Hand']
const LEG_BONES = ['UpLeg', 'Leg', 'Foot', 'ToeBase']
const REST: LimbPose = { raise: 0, heading: 0, bend: 0 }
const DEGREE = Math.PI / 180
const STRAIGHT_TWIST = Math.cos((10 * Math.PI) / 180)
const HANG_UNTIL = 45
const CLAVICLE_FROM = 90

function mean(value: number | number[]): number {
  if (!Array.isArray(value)) return value
  const [min = 0, max = min] = value
  return (min + max) / 2
}

function rotationOf(props: GestureTemplate, bone: string): Quaternion {
  const rotation = props[`${bone}.rotation`]
  if (!rotation) return new Quaternion()
  return new Quaternion().setFromEuler(
    new Euler(mean(rotation.x), mean(rotation.y), mean(rotation.z), 'XYZ'),
  )
}

function quaternionProp(q: Quaternion): QuaternionProp {
  return { x: q.x, y: q.y, z: q.z, w: q.w }
}

function offset(trunk: Object3D, bone: Object3D): Vector3 {
  if (bone.parent === trunk) return bone.position.clone()
  return trunk.worldToLocal(bone.getWorldPosition(new Vector3()))
}

function bodyBasis(trunk: Object3D, chain: Chain, find: FindBone): ((v: Vec3) => Vector3) | null {
  const [leftBone, rightBone] = chain.across.map(find)
  const upBone = find(chain.up)
  if (!leftBone || !rightBone || !upBone) return null
  const left = offset(trunk, leftBone).sub(offset(trunk, rightBone)).normalize()
  const lift = offset(trunk, upBone)
  const up = lift.sub(left.clone().multiplyScalar(lift.dot(left))).normalize()
  const forward = new Vector3().crossVectors(left, up)
  return (v) =>
    left.clone().multiplyScalar(v.x).addScaledVector(up, v.y).addScaledVector(forward, v.z)
}

function frame(primary: Vector3, secondary: Vector3): Quaternion {
  const e1 = primary.clone().normalize()
  const e3 = new Vector3().crossVectors(e1, secondary).normalize()
  const e2 = new Vector3().crossVectors(e3, e1)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(e1, e2, e3))
}

function align(from: Vector3, fromHinge: Vector3, to: Vector3, toHinge: Vector3): Quaternion {
  return frame(to, toHinge).multiply(frame(from, fromHinge).invert())
}

function signedAngle(from: Vector3, to: Vector3, axis: Vector3): number {
  const a = from.clone().addScaledVector(axis, -from.dot(axis))
  const b = to.clone().addScaledVector(axis, -to.dot(axis))
  return Math.atan2(new Vector3().crossVectors(a, b).dot(axis), a.dot(b))
}

function palmNormal(chain: Chain, find: FindBone): Vector3 | null {
  const middle = find(`${chain.prefix}HandMiddle1`)
  const index = find(`${chain.prefix}HandIndex1`)
  const pinky = find(`${chain.prefix}HandPinky1`)
  if (!middle || !index || !pinky) return null
  const along = middle.position.clone().normalize()
  const across = index.position.clone().sub(pinky.position).normalize()
  const normal =
    chain.prefix === 'Left'
      ? new Vector3().crossVectors(along, across)
      : new Vector3().crossVectors(across, along)
  return normal.normalize()
}

const ELEVATED = withBothHands({ 'LeftShoulder.rotation': ELEVATED_SHOULDER })

function clavicleRotation(
  chain: Chain,
  pose: LimbPose,
  straight: GestureTemplate,
  forward: Vector3,
): Quaternion {
  const clavicle = chain.clavicle!
  const lift = Math.min(1, Math.max(0, (pose.raise - CLAVICLE_FROM) / (180 - CLAVICLE_FROM)))
  const rotation = rotationOf(straight, clavicle).slerp(rotationOf(ELEVATED, clavicle), lift)
  if (!pose.shrug) return rotation
  const side = chain.prefix === 'Left' ? 1 : -1
  const angle = side * (pose.shrug / 100) * SHRUG_MAX_DEGREES * DEGREE
  return new Quaternion().setFromAxisAngle(forward.normalize(), angle).multiply(rotation)
}

function wristRotation(chain: Chain, pose: LimbPose, find: FindBone, neutral: Quaternion) {
  const middle = find(`${chain.prefix}HandMiddle1`)
  const normal = palmNormal(chain, find)
  if (!pose.wrist || !middle || !normal) return neutral
  const along = middle.position.clone().normalize()
  const axis = new Vector3().crossVectors(normal, along).normalize()
  const bend = new Quaternion().setFromAxisAngle(axis, pose.wrist * DEGREE)
  return neutral.clone().multiply(bend)
}

function solveLimb(
  side: LimbSide,
  pose: LimbPose,
  find: FindBone,
  straight: GestureTemplate,
  bindPose: RestPose,
): PoseTemplate | null {
  const chain = CHAINS[side]
  const clavicle = chain.clavicle ? find(chain.clavicle) : undefined
  const upper = find(chain.upper)
  const lower = find(chain.lower)
  const end = find(chain.end)
  if (!upper || !lower || !end || lower.parent !== upper || end.parent !== lower) return null
  if (chain.clavicle && upper.parent !== clavicle) return null
  const trunk = (clavicle ?? upper).parent
  if (!trunk) return null
  const toTrunk = bodyBasis(trunk, chain, find)
  if (!toTrunk) return null

  const aim = limbDirections(side, pose)
  const rest = limbDirections(side, REST)
  const props: PoseTemplate = {}

  const parent = chain.clavicle
    ? clavicleRotation(chain, pose, straight, toTrunk({ x: 0, y: 0, z: 1 }))
    : new Quaternion()
  if (chain.clavicle) props[`${chain.clavicle}.quaternion`] = quaternionProp(parent)

  const upperRef = parent.clone().multiply(rotationOf(straight, chain.upper))
  const hanging = lower.position.clone().normalize().applyQuaternion(upperRef)
  const down = toTrunk(rest.upper)
  const restHinge = toTrunk(rest.hinge)
  const hang = new Quaternion().setFromUnitVectors(down, hanging)
  const hangShare = chain.clavicle ? Math.max(0, 1 - pose.raise / HANG_UNTIL) : 0
  const lean = new Quaternion().slerp(hang, hangShare)
  const reach = lean.multiply(align(hanging, restHinge, toTrunk(aim.upper), toTrunk(aim.hinge)))
  let upperQ = reach.multiply(upperRef)

  const lowerRef = upperQ.clone().multiply(rotationOf(straight, chain.lower))
  const lowerRest = end.position.clone().normalize().applyQuaternion(lowerRef)
  const lowerAim = toTrunk(aim.lower).normalize()
  let lowerQ = new Quaternion().setFromUnitVectors(lowerRest, lowerAim).multiply(lowerRef)

  const hand = chain.clavicle ? (bindPose.get(chain.end) ?? rotationOf(straight, chain.end)) : null
  const palm = aim.palm ? toTrunk(aim.palm) : null
  const normal = palm ? palmNormal(chain, find) : null
  if (hand && palm && normal) {
    const facing = normal.applyQuaternion(lowerQ.clone().multiply(hand))
    const straightArm =
      aim.upper.x * aim.lower.x + aim.upper.y * aim.lower.y + aim.upper.z * aim.lower.z
    const axis = straightArm > STRAIGHT_TWIST ? toTrunk(aim.upper).normalize() : lowerAim
    const twist = new Quaternion().setFromAxisAngle(axis, signedAngle(facing, palm, axis))
    if (straightArm > STRAIGHT_TWIST) upperQ = twist.clone().multiply(upperQ)
    lowerQ = twist.multiply(lowerQ)
  }

  props[`${chain.upper}.quaternion`] = quaternionProp(parent.clone().invert().multiply(upperQ))
  props[`${chain.lower}.quaternion`] = quaternionProp(upperQ.clone().invert().multiply(lowerQ))
  if (hand) {
    props[`${chain.end}.quaternion`] = quaternionProp(wristRotation(chain, pose, find, hand))
    return props
  }
  for (const bone of [chain.end, chain.tip]) {
    const rotation = straight[`${bone}.rotation`]
    if (rotation) props[`${bone}.rotation`] = rotation
  }
  return props
}

function handShape(side: LimbSide, pose: LimbPose): GestureTemplate {
  const curls = handCurls(pose)
  const shape = curls ? fingerTemplate(curls) : pose.hand ? HAND_SHAPES[pose.hand] : {}
  return CHAINS[side].prefix === 'Left' ? shape : mirrored(shape)
}

function straightLeg(prefix: 'Left' | 'Right', straight: GestureTemplate): GestureTemplate {
  const props: GestureTemplate = {}
  for (const bone of LEG_BONES) {
    const rotation = straight[`${prefix}${bone}.rotation`]
    if (rotation) props[`${prefix}${bone}.rotation`] = rotation
  }
  return props
}

export function restPose(root: Object3D): RestPose {
  const rest = new Map<string, Quaternion>()
  let skeleton: Skeleton | undefined
  root.traverse((node) => {
    if (!skeleton && (node as SkinnedMesh).isSkinnedMesh) skeleton = (node as SkinnedMesh).skeleton
  })
  if (!skeleton) return rest
  const { bones, boneInverses } = skeleton
  const unused = new Vector3()
  bones.forEach((bone, index) => {
    const parent = bone.parent ? bones.indexOf(bone.parent as Bone) : -1
    const own = boneInverses[index]
    const above = boneInverses[parent]
    if (!own || !above) return
    const local = above.clone().multiply(own.clone().invert())
    const rotation = new Quaternion()
    local.decompose(unused, rotation, new Vector3())
    rest.set(bone.name, rotation)
  })
  return rest
}

export function limbTemplate(
  limbs: LimbPoses,
  find: FindBone,
  straight: GestureTemplate,
  rest: RestPose = new Map(),
): PoseTemplate {
  const template: PoseTemplate = {}
  for (const side of LIMB_SIDES) {
    const pose = limbs[side]
    if (!pose) continue
    Object.assign(template, solveLimb(side, pose, find, straight, rest), handShape(side, pose))
  }
  if (limbs.left_leg && !limbs.right_leg) Object.assign(template, straightLeg('Right', straight))
  if (limbs.right_leg && !limbs.left_leg) Object.assign(template, straightLeg('Left', straight))
  return template
}

export function withoutPosedArms<T>(
  template: Record<string, T>,
  limbs: LimbPoses,
): Record<string, T> {
  const owned = (['left_arm', 'right_arm'] as const)
    .filter((side) => limbs[side])
    .flatMap((side) => ARM_BONES.map((bone) => `${CHAINS[side].prefix}${bone}`))
  return Object.fromEntries(
    Object.entries(template).filter(([key]) => !owned.some((bone) => key.startsWith(bone))),
  )
}

export function limbReach(
  template: PoseTemplate,
  find: FindBone,
  root: Object3D,
  names: readonly string[],
): BonePositions {
  const saved: [Object3D, Quaternion][] = []
  for (const [key, value] of Object.entries(template)) {
    const [name, kind] = key.split('.')
    const bone = name ? find(name) : undefined
    if (!bone || !value) continue
    saved.push([bone, bone.quaternion.clone()])
    if (kind === 'quaternion' && 'w' in value) {
      bone.quaternion.set(value.x, value.y, value.z, value.w)
    } else if (kind === 'rotation') {
      bone.quaternion.setFromEuler(new Euler(mean(value.x), mean(value.y), mean(value.z), 'XYZ'))
    }
  }
  root.updateMatrixWorld(true)
  const reach: BonePositions = {}
  const at = new Vector3()
  for (const name of names) {
    const bone = find(name)
    if (!bone) continue
    bone.getWorldPosition(at)
    reach[name] = { x: at.x, y: at.y, z: at.z }
  }
  for (const [bone, quaternion] of saved) bone.quaternion.copy(quaternion)
  root.updateMatrixWorld(true)
  return reach
}
