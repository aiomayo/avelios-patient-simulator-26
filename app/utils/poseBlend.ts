import type { TalkingHead } from '@met4citizen/talkinghead'
import type { Quaternion, Vector3 } from 'three'

type PoseValue = Quaternion | Vector3
type Ease = (alpha: number) => number

interface Blend {
  at: number
  ms: number
  from: PoseValue
  to: PoseValue
}

function assign(into: PoseValue, from: PoseValue) {
  if ('isQuaternion' in into && 'isQuaternion' in from) into.copy(from)
  else if ('isVector3' in into && 'isVector3' in from) into.copy(from)
}

function same(a: PoseValue, b: PoseValue): boolean {
  if ('isQuaternion' in a && 'isQuaternion' in b) return a.equals(b)
  if ('isVector3' in a && 'isVector3' in b) return a.equals(b)
  return false
}

function mix(into: PoseValue, from: PoseValue, to: PoseValue, share: number) {
  assign(into, from)
  if ('isQuaternion' in into && 'isQuaternion' in to) into.slerp(to, share)
  else if ('isVector3' in into && 'isVector3' in to) into.lerp(to, share)
}

export interface PoseBlender {
  shape(ease: Ease): void
  release(ms: number): void
}

export function blendPoses(head: TalkingHead): PoseBlender {
  const blends = new Map<string, Blend>()
  const shapes = new Map<string, { at: number; ease: Ease }>()

  head.updatePoseBase = (now: number) => {
    for (const [key, target] of Object.entries(head.poseTarget.props)) {
      const shown = head.poseAvatar.props[key]
      const base = head.poseBase.props[key]
      if (!target || !shown) continue
      if (!base) {
        assign(shown, target)
        continue
      }
      let blend = blends.get(key)
      if (!blend || blend.at !== target.t || blend.ms !== target.d || !same(blend.to, target)) {
        blend = { at: target.t, ms: target.d, from: base.clone(), to: target.clone() }
        blends.set(key, blend)
      }
      const alpha = (now - target.t) / target.d
      if (!(alpha < 1)) {
        assign(base, target)
      } else {
        const shape = shapes.get(key)
        const ease = shape?.at === target.t ? shape.ease : head.easing
        mix(base, blend.from, blend.to, ease(Math.max(0, alpha)))
      }
      assign(shown, base)
    }
  }

  return {
    shape(ease) {
      for (const [key, target] of Object.entries(head.poseTarget.props)) {
        if (target?.t === head.animClock) shapes.set(key, { at: target.t, ease })
      }
    },
    release(ms) {
      const gesture = head.gesture
      if (!gesture) return
      head.gesture = null
      for (const key of Object.keys(gesture)) {
        const target = head.poseTarget.props[key]
        if (!target) continue
        assign(target, head.getPoseTemplateProp(key))
        target.t = head.animClock
        target.d = ms
      }
    },
  }
}
