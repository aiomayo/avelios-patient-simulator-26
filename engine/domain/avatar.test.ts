import { describe, expect, it } from 'vitest'
import {
  BODY_MOMENT_SECONDS,
  GAZE_LIMITS,
  MOVE_STAGING,
  SPOTLIGHT_TIMING,
} from '~engine/config/avatar'
import {
  arrivalMs,
  chooseFrame,
  avatarCue,
  describeBody,
  gazeToward,
  moodFromExpression,
  moveBody,
  moveOrder,
  nextRelease,
  readyToMove,
  releaseBody,
  spotlightWait,
  spotlights,
  startBody,
  type BodyState,
} from '~engine/domain/avatar'
import {
  AVATAR_FACES,
  AVATAR_HANDS,
  AVATAR_MOODS,
  BodyCommandSchema,
  BodyMoveSchema,
  type BodyCommand,
} from '~engine/schemas/avatar'

function expression(mood: string) {
  return JSON.stringify({ expression: mood, mood })
}

describe('moodFromExpression', () => {
  it('maps livekit moods onto avatar moods', () => {
    expect(moodFromExpression(expression('anxious'), 'neutral')).toBe('fear')
    expect(moodFromExpression(expression('sad'), 'neutral')).toBe('sad')
    expect(moodFromExpression(expression('angry'), 'neutral')).toBe('angry')
    expect(moodFromExpression(expression('excited'), 'neutral')).toBe('happy')
    expect(moodFromExpression(expression('hopeful'), 'neutral')).toBe('happy')
    expect(moodFromExpression(expression('empathetic'), 'neutral')).toBe('love')
    expect(moodFromExpression(expression('curious'), 'fear')).toBe('neutral')
  })

  it('only ever returns a mood the avatar knows', () => {
    for (const mood of ['anxious', 'sad', 'angry', 'happy', 'playful', 'empathetic', 'curious']) {
      expect(AVATAR_MOODS).toContain(moodFromExpression(expression(mood), 'neutral'))
    }
  })

  it('keeps the fallback for calm, surprised and unknown moods', () => {
    expect(moodFromExpression(expression('calm'), 'fear')).toBe('fear')
    expect(moodFromExpression(expression('surprised'), 'sad')).toBe('sad')
    expect(moodFromExpression(expression('toString'), 'sad')).toBe('sad')
  })

  it('keeps the fallback for missing or malformed input', () => {
    expect(moodFromExpression(undefined, 'fear')).toBe('fear')
    expect(moodFromExpression('', 'fear')).toBe('fear')
    expect(moodFromExpression('not json', 'fear')).toBe('fear')
    expect(moodFromExpression('null', 'fear')).toBe('fear')
    expect(moodFromExpression('{"mood":3}', 'fear')).toBe('fear')
  })
})

describe('avatarCue', () => {
  it('rests while the interview is not live', () => {
    expect(avatarCue({ live: false, patientState: 'speaking', studentSpeaking: true })).toEqual({
      speaking: false,
      attention: 'rest',
    })
  })

  it('faces the student while speaking', () => {
    expect(avatarCue({ live: true, patientState: 'speaking', studentSpeaking: false })).toEqual({
      speaking: true,
      attention: 'student',
    })
  })

  it('looks away while thinking', () => {
    expect(avatarCue({ live: true, patientState: 'thinking', studentSpeaking: true })).toEqual({
      speaking: false,
      attention: 'away',
    })
  })

  it('attends to the student only while they talk', () => {
    expect(
      avatarCue({ live: true, patientState: 'listening', studentSpeaking: true }).attention,
    ).toBe('student')
    expect(
      avatarCue({ live: true, patientState: 'listening', studentSpeaking: false }).attention,
    ).toBe('rest')
  })
})

describe('gazeToward', () => {
  const origin = { x: 100, y: 100 }

  it('looks straight ahead when the pointer is on the origin', () => {
    expect(gazeToward(origin, origin, 300)).toEqual({ yaw: 0, pitch: 0 })
  })

  it('scales with distance inside the reach', () => {
    const gaze = gazeToward(origin, { x: 250, y: 100 }, 300)
    expect(gaze.yaw).toBeCloseTo(GAZE_LIMITS.yaw / 2)
    expect(gaze.pitch).toBeCloseTo(0)
  })

  it('turns left and up for a pointer above and to the left', () => {
    const gaze = gazeToward(origin, { x: 40, y: 40 }, 300)
    expect(gaze.yaw).toBeLessThan(0)
    expect(gaze.pitch).toBeLessThan(0)
  })

  it('clamps to the limits beyond the reach and keeps the direction', () => {
    const gaze = gazeToward(origin, { x: 5000, y: 100 }, 300)
    expect(gaze.yaw).toBeCloseTo(GAZE_LIMITS.yaw)
    const diagonal = gazeToward(origin, { x: 5000, y: 5000 }, 300)
    expect(diagonal.yaw / GAZE_LIMITS.yaw).toBeCloseTo(Math.SQRT1_2)
    expect(diagonal.pitch / GAZE_LIMITS.pitch).toBeCloseTo(Math.SQRT1_2)
  })

  it('looks straight ahead for a reach that is not positive', () => {
    expect(gazeToward(origin, { x: 300, y: 300 }, 0)).toEqual({ yaw: 0, pitch: 0 })
    expect(gazeToward(origin, { x: 300, y: 300 }, Number.NaN)).toEqual({ yaw: 0, pitch: 0 })
  })
})

describe('moveBody', () => {
  const start = startBody('sad')
  const rest = start.body
  const at = (state: BodyState, command: BodyCommand, now = 0) => moveBody(state, command, now)
  const held = (command: BodyCommand) => at(start, { ...command, hold: true }).state

  it('starts relaxed with open eyes, facing the student', () => {
    expect(start).toEqual({
      body: {
        mood: 'sad',
        face: 'relaxed',
        eyes: 'open',
        gaze: 'student',
        hands: 'rest',
        limbs: {},
        head_angle: null,
        torso: null,
        pace: 'normal',
      },
      releases: { limbs: {} },
    })
  })

  it('keeps the eyes closed until they are opened again', () => {
    const closed = at(start, { eyes: 'closed' })
    expect(closed.move).toEqual({ body: { ...rest, eyes: 'closed' }, moment: null })
    expect(nextRelease(closed.state)).toBeNull()
    const smiling = at(closed.state, { face: 'smile', hold: true })
    expect(smiling.state.body.eyes).toBe('closed')
    expect(at(smiling.state, { eyes: 'open' }).state.body.eyes).toBe('open')
  })

  it('holds a face, gaze and hands without a release when asked to', () => {
    const step = at(start, { face: 'smile', gaze: 'up', hands: 'show', hold: true })
    expect(step.move).toEqual({
      body: { ...rest, face: 'smile', gaze: 'up', hands: 'show' },
      moment: null,
    })
    expect(nextRelease(step.state)).toBeNull()
  })

  it('shows timed parts in the body and releases them after the seconds', () => {
    const step = at(start, { face: 'smile', gaze: 'left', hands: 'thumbs_up', seconds: 6 }, 1000)
    expect(step.move).toEqual({
      body: { ...rest, face: 'smile', gaze: 'left', hands: 'thumbs_up' },
      moment: null,
    })
    const due = nextRelease(step.state)
    expect(due).toBe(1000 + arrivalMs(rest, step.state.body) + 6000)
    expect(releaseBody(step.state, (due ?? 0) - 1)).toBeNull()
    const released = releaseBody(step.state, due ?? 0)
    expect(released?.move).toEqual({ body: rest, moment: null })
    expect(released && nextRelease(released.state)).toBeNull()
  })

  it('times the hold from when the limbs arrive, not from when they start', () => {
    const step = at(start, { limbs: [{ limb: 'both_arms', raise: 180 }], seconds: 10 })
    const travel = arrivalMs(rest, step.state.body)
    expect(travel).toBeGreaterThan(1000)
    expect(nextRelease(step.state)).toBe(travel + 10_000)
  })

  it('moves slower or quicker with the pace and relaxes at the same pace', () => {
    const limbs = [{ limb: 'both_arms', raise: 180 }] as const
    const slow = at(start, { limbs: [...limbs], pace: 'slow' })
    const quick = at(start, { limbs: [...limbs], pace: 'quick' })
    expect(slow.state.body.pace).toBe('slow')
    expect(arrivalMs(rest, slow.state.body)).toBeGreaterThan(arrivalMs(rest, quick.state.body))
    const released = releaseBody(slow.state, Number.POSITIVE_INFINITY)
    expect(released?.state.body.pace).toBe('slow')
    expect(released?.state.body.limbs).toEqual({})
  })

  it('ends a timed movement early when the part is relaxed again', () => {
    const lifted = at(start, { limbs: [{ limb: 'both_arms', raise: 180 }], seconds: 30 })
    const stopped = at(lifted.state, { limbs: [{ limb: 'both_arms', raise: 0 }] }, 2000)
    expect(stopped.state.body.limbs).toEqual({})
    expect(nextRelease(stopped.state)).toBeNull()
    const smiling = at(start, { face: 'smile', gaze: 'up', hands: 'wave', seconds: 30 })
    const relaxed = at(smiling.state, { face: 'relaxed', gaze: 'student', hands: 'rest' })
    expect(relaxed.state).toEqual(start)
  })

  it('keeps a timed movement running while other parts change', () => {
    const lifted = at(start, { limbs: [{ limb: 'both_arms', raise: 90 }], seconds: 20 })
    const due = nextRelease(lifted.state)
    const nodding = at(lifted.state, { head: 'nod', mood: 'happy' }, 3000)
    expect(nodding.state.body.limbs).toEqual(lifted.state.body.limbs)
    expect(nextRelease(nodding.state)).toBe(due)
  })

  it('restarts the timer when the same movement is asked for again', () => {
    const limbs = [{ limb: 'left_arm', raise: 90 }] as const
    const first = at(start, { limbs: [...limbs], seconds: 5 })
    const again = at(first.state, { limbs: [...limbs], seconds: 5 }, 4000)
    expect(nextRelease(again.state)).toBe(
      4000 + 5000 + arrivalMs(first.state.body, again.state.body),
    )
    expect(releaseBody(again.state, nextRelease(first.state) ?? 0)).toBeNull()
  })

  it('makes a timed movement held, and a held one timed', () => {
    const limbs = [{ limb: 'right_arm', raise: 90 }] as const
    const timed = at(start, { limbs: [...limbs] })
    expect(nextRelease(at(timed.state, { limbs: [...limbs], hold: true }).state)).toBeNull()
    const kept = held({ limbs: [...limbs] })
    expect(nextRelease(at(kept, { limbs: [...limbs], seconds: 3 }).state)).not.toBeNull()
  })

  it('releases only the parts that are due', () => {
    const arms = at(start, { limbs: [{ limb: 'both_arms', raise: 90 }], seconds: 20 })
    const leg = at(arms.state, { limbs: [{ limb: 'right_leg', raise: 30 }], seconds: 2 })
    const first = releaseBody(leg.state, nextRelease(leg.state) ?? 0)
    expect(Object.keys(first?.state.body.limbs ?? {})).toEqual(['left_arm', 'right_arm'])
    expect(first && nextRelease(first.state)).toBe(nextRelease(arms.state))
  })

  it('plays a laugh, a wink, an eye roll and a nod once', () => {
    const step = at(start, { face: 'laugh', head: 'nod', hold: true })
    expect(step.state).toEqual(start)
    expect(step.move.moment).toEqual({ face: 'laugh', head: 'nod', seconds: BODY_MOMENT_SECONDS })
    for (const face of ['wink', 'eye_roll'] as const) {
      expect(at(start, { face, hold: true }).move.moment?.face).toBe(face)
    }
  })

  it('waves only for a while, even when asked to hold it', () => {
    const step = at(start, { hands: 'wave', hold: true })
    expect(step.state.body.hands).toBe('wave')
    expect(nextRelease(step.state)).not.toBeNull()
  })

  it('releases held states with relaxed, rest and student', () => {
    const grin = held({ face: 'grin', gaze: 'down', hands: 'pray' })
    expect(at(grin, { face: 'relaxed', gaze: 'student', hands: 'rest' }).state).toEqual(start)
  })

  it('changes the mood and leaves the rest alone', () => {
    const showing = held({ hands: 'show' })
    expect(at(showing, { mood: 'happy' }).state.body).toEqual({ ...showing.body, mood: 'happy' })
    expect(at(showing, {}).move).toEqual({ body: showing.body, moment: null })
  })

  it('keeps the seconds between one and 120', () => {
    expect(at(start, { head: 'nod', seconds: 500 }).move.moment?.seconds).toBe(120)
    expect(at(start, { head: 'nod', seconds: 0 }).move.moment?.seconds).toBe(1)
    expect(at(start, { head: 'nod', seconds: Number.NaN }).move.moment?.seconds).toBe(
      BODY_MOMENT_SECONDS,
    )
  })

  const forward = { raise: 90, heading: 0, bend: 0 } as const

  it('holds both arms out in one command', () => {
    const step = at(start, { limbs: [{ limb: 'both_arms', raise: 90, palm: 'down' }], hold: true })
    expect(step.state.body.limbs).toEqual({
      left_arm: { ...forward, palm: 'down' },
      right_arm: { ...forward, palm: 'down' },
    })
    expect(nextRelease(step.state)).toBeNull()
  })

  it('changes one held limb and lowers another without touching the rest', () => {
    const both = held({
      limbs: [
        { limb: 'both_arms', raise: 90 },
        { limb: 'left_leg', raise: 90 },
      ],
    })
    const next = at(both, {
      limbs: [
        { limb: 'right_arm', raise: 180, direction: 'side' },
        { limb: 'left_leg', raise: 0 },
      ],
      hold: true,
    })
    expect(next.state.body.limbs).toEqual({
      left_arm: forward,
      right_arm: { raise: 180, heading: 90, bend: 0 },
    })
  })

  it('puts the other leg down before lifting one', () => {
    const left = at(start, { limbs: [{ limb: 'left_leg', raise: 45 }], seconds: 9 }).state
    const step = at(left, { limbs: [{ limb: 'right_leg', raise: 45 }], hold: true })
    expect(step.state.body.limbs).toEqual({ right_leg: { ...forward, raise: 45 } })
    expect(step.state.releases.limbs).toEqual({})
    expect(step.move.notes).toEqual(['You put your left leg down to stand on it.'])
  })

  it('reports limits and refusals as notes', () => {
    const step = at(start, { limbs: [{ limb: 'both_legs', raise: 30 }], hold: true })
    expect(step.state.body.limbs).toEqual({ left_leg: { ...forward, raise: 30 } })
    expect(step.move.notes).toHaveLength(1)
  })

  it('lets an arm pose take over from a held hand gesture', () => {
    const showing = held({ hands: 'show' })
    expect(
      at(showing, { limbs: [{ limb: 'left_arm', raise: 90 }], hold: true }).state.body,
    ).toEqual({ ...rest, limbs: { left_arm: forward } })
    const legs = at(showing, { limbs: [{ limb: 'left_leg', raise: 30 }], hold: true }).state
    expect(legs.body.hands).toBe('show')
  })

  it('lowers posed arms when the hands rest', () => {
    const posed = at(start, {
      limbs: [
        { limb: 'both_arms', raise: 90 },
        { limb: 'right_leg', raise: 20 },
      ],
    }).state
    const resting = at(posed, { hands: 'rest' }).state
    expect(resting.body.limbs).toEqual({ right_leg: { ...forward, raise: 20 } })
    expect(Object.keys(resting.releases.limbs)).toEqual(['right_leg'])
  })

  it('tilts the head and leans for a while, then straightens up', () => {
    const step = at(start, {
      head_angle: { tilt: 20, turn: -10 },
      torso: { lean: 15 },
      seconds: 4,
    })
    expect(step.state.body.head_angle).toEqual({ tilt: 20, turn: -10 })
    expect(step.state.body.torso).toEqual({ lean: 15 })
    const due = arrivalMs(rest, step.state.body) + 4000
    expect(nextRelease(step.state)).toBe(due)
    expect(releaseBody(step.state, due - 1)).toBeNull()
    const released = releaseBody(step.state, due)
    expect(released?.state.body.head_angle).toBeNull()
    expect(released?.state.body.torso).toBeNull()
    expect(describeBody(step, 0)).toContain(
      'head turned 10° to your right, tilted 20° to your left; upper body leaning 15° forward',
    )
    expect(describeBody(step, 0)).toContain('you straighten your head, straighten up on your own')
  })

  it('holds a head angle and straightens it again with zeros', () => {
    const tilted = held({ head_angle: { bow: 10 }, torso: { twist: 30 } })
    expect(nextRelease(tilted)).toBeNull()
    const straight = at(tilted, { head_angle: { bow: 0 }, torso: { twist: 0, lean: 0 } })
    expect(straight.state.body).toMatchObject({ head_angle: null, torso: null })
    expect(nextRelease(straight.state)).toBeNull()
  })

  it('stops the head and torso at what they can do and says so', () => {
    const step = at(start, { head_angle: { turn: 120 }, torso: { side: -30 }, hold: true })
    expect(step.state.body.head_angle).toEqual({ turn: 70 })
    expect(step.state.body.torso).toEqual({ side: -12 })
    expect(step.move.notes).toEqual([
      'Your head stopped turned 70° to your left, as far as it goes.',
      'Your upper body stopped bent 12° to your right, as far as it goes.',
    ])
  })

  it('produces moves the frontend schema accepts', () => {
    const limbs = [
      { limb: 'both_arms', raise: 250, direction: 'back', bend: 400, palm: 'up', hand: 'fist' },
      { limb: 'both_legs', raise: 45, bend: 30 },
    ] as const
    for (const hold of [true, false]) {
      const step = at(start, { limbs: [...limbs], hold, seconds: 12, pace: 'slow' })
      expect(BodyMoveSchema.safeParse(step.move).success).toBe(true)
      const released = releaseBody(step.state, Number.POSITIVE_INFINITY)
      if (released) expect(BodyMoveSchema.safeParse(released.move).success).toBe(true)
    }
    for (const face of AVATAR_FACES) {
      for (const hands of AVATAR_HANDS) {
        for (const hold of [true, false]) {
          const step = at(start, { face, hands, head: 'shake', gaze: 'right', hold })
          expect(BodyMoveSchema.safeParse(step.move).success).toBe(true)
        }
      }
    }
  })
})

describe('BodyCommandSchema', () => {
  it('accepts partial commands and rejects unknown values', () => {
    expect(BodyCommandSchema.safeParse({ eyes: 'closed' }).success).toBe(true)
    expect(BodyCommandSchema.safeParse({}).success).toBe(true)
    expect(BodyCommandSchema.safeParse({ pace: 'slow' }).success).toBe(true)
    expect(BodyCommandSchema.safeParse({ hands: 'juggle' }).success).toBe(false)
    expect(BodyCommandSchema.safeParse({ hold: 'yes' }).success).toBe(false)
    expect(BodyCommandSchema.safeParse({ pace: 'sprint' }).success).toBe(false)
  })
})

describe('describeBody', () => {
  const start = startBody('neutral')

  it('states every part of the current body', () => {
    const step = moveBody(startBody('sad'), { eyes: 'closed' }, 0)
    expect(describeBody(step, 0)).toBe(
      'Done. Your body now: mood sad; face relaxed; eyes closed; looking at the student; hands resting.',
    )
  })

  it('mentions what happens only once', () => {
    const step = moveBody(start, { face: 'laugh', head: 'nod' }, 0)
    const text = describeBody(step, 0)
    expect(text).toContain('face relaxed')
    expect(text).toContain(
      `For about ${BODY_MOMENT_SECONDS} seconds you are also laughing, nodding.`,
    )
  })

  it('says when timed limbs come down on their own and passes on the notes', () => {
    const lifted = moveBody(
      start,
      { limbs: [{ limb: 'both_arms', raise: 90, palm: 'down' }], hold: true },
      0,
    )
    const text = describeBody(lifted, 0)
    expect(text).toContain('both arms raised 90° to the front, palms down')
    expect(text).not.toContain('hands resting')
    expect(text).not.toContain('on your own')
    const legs = moveBody(
      lifted.state,
      { limbs: [{ limb: 'both_legs', raise: 45 }], seconds: 8 },
      0,
    )
    const seconds = Math.round(nextRelease(legs.state)! / 1000)
    expect(describeBody(legs, 0)).toContain(
      `left leg lifted 45° to the front. In about ${seconds} seconds you lower your left leg on your own, unless you move again first. You cannot lift both legs`,
    )
  })

  it('groups the parts that relax together', () => {
    const step = moveBody(start, { face: 'smile', limbs: [{ limb: 'both_arms', raise: 90 }] }, 0)
    expect(describeBody(step, 0)).toMatch(
      /In about \d+ seconds you relax your face, lower both arms on your own/,
    )
  })

  it('describes held hands and gaze', () => {
    const step = moveBody(start, { gaze: 'up', hands: 'show', hold: true }, 0)
    const text = describeBody(step, 0)
    expect(text).toContain('looking up')
    expect(text).toContain('both hands held up')
    expect(text).not.toContain('seconds')
  })
})

describe('chooseFrame', () => {
  const still = { hands: 'rest', face: 'relaxed', eyes: 'open' } as const

  it('frames head and shoulders when nothing needs more room', () => {
    expect(chooseFrame(still)).toBe('bust')
  })

  it('pulls back for gestures that need the hands in view', () => {
    expect(chooseFrame({ ...still, hands: 'raise' })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'show' })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'shrug' })).toBe('waist')
  })

  it('lets hands win over a close-up of the face', () => {
    expect(chooseFrame({ hands: 'thumbs_up', face: 'wink', eyes: 'closed' })).toBe('chest')
  })

  it('shows the whole body for a posed leg and the arms for posed arms', () => {
    const leg = { left_leg: { raise: 30, heading: 0, bend: 0 } } as const
    const arm = { right_arm: { raise: 30, heading: 90, bend: 0 } } as const
    expect(chooseFrame({ ...still, hands: 'point', limbs: leg })).toBe('full')
    expect(chooseFrame({ ...still, eyes: 'closed', limbs: arm })).toBe('raised')
    expect(chooseFrame({ ...still, hands: 'shrug', limbs: arm })).toBe('waist')
    expect(chooseFrame({ ...still, limbs: {} })).toBe('bust')
  })

  it('moves in for closed eyes and small facial gestures', () => {
    expect(chooseFrame({ ...still, eyes: 'closed' })).toBe('face')
    expect(chooseFrame({ ...still, face: 'wink' })).toBe('face')
    expect(chooseFrame({ ...still, face: 'smile' })).toBe('bust')
  })
})

describe('spotlights', () => {
  it('widens the stage for raised arms, shrugs and legs', () => {
    expect(spotlights('raised')).toBe(true)
    expect(spotlights('waist')).toBe(true)
    expect(spotlights('full')).toBe(true)
  })

  it('keeps the stage small for the face, bust and chest', () => {
    expect(spotlights('face')).toBe(false)
    expect(spotlights('bust')).toBe(false)
    expect(spotlights('chest')).toBe(false)
  })
})

describe('spotlightWait', () => {
  it('does nothing when the stage already matches', () => {
    expect(spotlightWait({ on: true, wanted: true, onSince: 0, now: 50 })).toBeNull()
    expect(spotlightWait({ on: false, wanted: false, onSince: 0, now: 50 })).toBeNull()
  })

  it('grows at once', () => {
    expect(spotlightWait({ on: false, wanted: true, onSince: 0, now: 50 })).toBe(0)
  })

  it('lingers before shrinking so a lowered arm stays in view', () => {
    const now = 10_000
    expect(spotlightWait({ on: true, wanted: false, onSince: 0, now })).toBe(
      SPOTLIGHT_TIMING.lingerMs,
    )
  })

  it('stays grown for the minimum time after a brief move', () => {
    expect(spotlightWait({ on: true, wanted: false, onSince: 1000, now: 1200 })).toBe(
      Math.max(SPOTLIGHT_TIMING.lingerMs, SPOTLIGHT_TIMING.minMs - 200),
    )
  })
})

describe('moveOrder', () => {
  it('widens the frame before the body moves', () => {
    expect(moveOrder('bust', 'raised')).toBe('frame_first')
    expect(moveOrder('raised', 'full')).toBe('frame_first')
    expect(moveOrder('face', 'chest')).toBe('frame_first')
  })

  it('finishes the move before the frame tightens', () => {
    expect(moveOrder('raised', 'bust')).toBe('move_first')
    expect(moveOrder('full', 'waist')).toBe('move_first')
  })

  it('moves and frames together when the reach stays the same', () => {
    expect(moveOrder('bust', 'bust')).toBe('together')
    expect(moveOrder('raised', 'waist')).toBe('together')
  })
})

describe('readyToMove', () => {
  const settled = {
    sinceStaged: MOVE_STAGING.minLeadMs,
    sinceResize: MOVE_STAGING.quietMs,
    cameraOnShot: true,
  }

  it('starts once the stage stopped resizing and the camera rests', () => {
    expect(readyToMove(settled)).toBe(true)
  })

  it('waits for the stage to start resizing', () => {
    expect(readyToMove({ ...settled, sinceStaged: MOVE_STAGING.minLeadMs - 1 })).toBe(false)
  })

  it('waits while the stage is still resizing', () => {
    expect(readyToMove({ ...settled, sinceResize: 0 })).toBe(false)
  })

  it('waits while the camera is still far from the new shot', () => {
    expect(readyToMove({ ...settled, cameraOnShot: false })).toBe(false)
  })

  it('gives up waiting after the longest lead', () => {
    expect(
      readyToMove({ sinceStaged: MOVE_STAGING.maxLeadMs, sinceResize: 0, cameraOnShot: false }),
    ).toBe(true)
  })
})
