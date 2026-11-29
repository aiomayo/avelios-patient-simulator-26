import { describe, expect, it } from 'vitest'
import {
  CAMERA_OFF_RESULT,
  describeSnapshot,
  dockSelfView,
  fitSelfView,
  keptSnapshotCalls,
  moveSelfView,
  nextSpeechWindow,
  parseSelfViewDock,
  pickSnapshotFrames,
  placeSelfView,
  resizeSelfView,
  shouldSample,
  snapshotEncoding,
  trimFrames,
} from '~engine/domain/camera'
import { CAMERA_DEFAULTS, SELF_VIEW } from '~engine/config/camera'

const limits = { maxPhotos: 3, freshMs: 2000 }

function framesEvery(intervalMs: number, from: number, to: number) {
  const frames = []
  for (let at = from; at <= to; at += intervalMs) frames.push({ at })
  return frames
}

describe('nextSpeechWindow', () => {
  it('opens on speaking and closes on the first pause', () => {
    const open = nextSpeechWindow(null, 'speaking', 1000)
    expect(open).toEqual({ start: 1000, end: null })
    const closed = nextSpeechWindow(open, 'listening', 3000)
    expect(closed).toEqual({ start: 1000, end: 3000 })
    expect(nextSpeechWindow(closed, 'away', 9000)).toBe(closed)
    expect(nextSpeechWindow(closed, 'speaking', 9000)).toEqual({ start: 9000, end: null })
  })

  it('never ends before it starts', () => {
    expect(nextSpeechWindow({ start: 5000, end: null }, 'listening', 4000)).toEqual({
      start: 5000,
      end: 5000,
    })
  })
})

describe('shouldSample', () => {
  it('samples the first frame and then once per interval', () => {
    expect(shouldSample(null, 0, 500)).toBe(true)
    expect(shouldSample(1000, 1499, 500)).toBe(false)
    expect(shouldSample(1000, 1500, 500)).toBe(true)
  })
})

describe('trimFrames', () => {
  it('drops frames older than the window', () => {
    expect(trimFrames([{ at: 0 }, { at: 5000 }, { at: 9000 }], 12_000, 8000)).toEqual([
      { at: 5000 },
      { at: 9000 },
    ])
  })
})

describe('pickSnapshotFrames', () => {
  const frames = framesEvery(500, 0, 10_000)

  it('picks the start and middle of the speech and the newest frame, oldest first', () => {
    const picks = pickSnapshotFrames(frames, { start: 4000, end: 8000 }, 10_100, limits)
    expect(picks.map((frame) => frame.at)).toEqual([4000, 6000, 10_000])
  })

  it('measures the middle up to now while the student is still speaking', () => {
    const picks = pickSnapshotFrames(frames, { start: 6000, end: null }, 10_000, limits)
    expect(picks.map((frame) => frame.at)).toEqual([6000, 8000, 10_000])
  })

  it('takes only the newest frame without a speech window', () => {
    expect(pickSnapshotFrames(frames, null, 10_000, limits)).toEqual([{ at: 10_000 }])
  })

  it('ignores speech that ended before the oldest kept frame', () => {
    const recent = framesEvery(500, 6000, 10_000)
    const picks = pickSnapshotFrames(recent, { start: 1000, end: 3000 }, 10_000, limits)
    expect(picks.map((frame) => frame.at)).toEqual([10_000])
  })

  it('does not repeat a frame when the speech was short', () => {
    const picks = pickSnapshotFrames(frames, { start: 9900, end: 10_000 }, 10_000, limits)
    expect(picks.map((frame) => frame.at)).toEqual([10_000])
  })

  it('keeps the newest frame first when fewer photos are allowed', () => {
    const picks = pickSnapshotFrames(frames, { start: 2000, end: 8000 }, 10_000, {
      ...limits,
      maxPhotos: 2,
    })
    expect(picks.map((frame) => frame.at)).toEqual([2000, 10_000])
  })

  it('returns nothing when the camera sent no recent frame', () => {
    expect(pickSnapshotFrames([], null, 10_000, limits)).toEqual([])
    expect(pickSnapshotFrames(frames, null, 13_000, limits)).toEqual([])
  })
})

describe('describeSnapshot', () => {
  it('says when each photo was taken and which ones show the student speaking', () => {
    const text = describeSnapshot(
      [{ at: 4000 }, { at: 6000 }, { at: 9900 }],
      { start: 3500, end: 8000 },
      10_000,
    )
    expect(text).toBe(
      '3 photos of the student from their webcam, oldest first. ' +
        'Photo 1: 6.0 s ago, while the student was speaking. ' +
        'Photo 2: 4.0 s ago, while the student was speaking. ' +
        'Photo 3: just now.',
    )
  })

  it('reports a closed camera', () => {
    expect(describeSnapshot([], null, 0)).toBe(CAMERA_OFF_RESULT)
  })
})

describe('keptSnapshotCalls', () => {
  it('keeps the photos of the latest calls only', () => {
    expect(keptSnapshotCalls(['a', 'b', 'c'], 2)).toEqual(new Set(['b', 'c']))
    expect(keptSnapshotCalls(['a'], 2)).toEqual(new Set(['a']))
    expect(keptSnapshotCalls(['a'], 0)).toEqual(new Set())
  })
})

describe('resizeSelfView', () => {
  it('grows when dragged right or up and keeps the larger pull', () => {
    expect(resizeSelfView(200, 60, 0, 1400)).toBe(260)
    expect(resizeSelfView(200, 0, -30, 1400)).toBe(240)
    expect(resizeSelfView(200, 10, -30, 1400)).toBe(240)
    expect(resizeSelfView(200, -50, 0, 1400)).toBe(150)
  })

  it('stays between the smallest size and the screen', () => {
    expect(resizeSelfView(200, -500, 0, 1400)).toBe(SELF_VIEW.minWidth)
    expect(resizeSelfView(200, 900, 0, 1400)).toBe(SELF_VIEW.maxWidth)
    expect(resizeSelfView(200, 900, 0, 360)).toBe(320)
  })

  it('shrinks a saved size that no longer fits the screen', () => {
    expect(fitSelfView(500, 300)).toBe(260)
    expect(fitSelfView(150, 1400)).toBe(150)
  })
})

describe('self view docking', () => {
  const wide = { width: 1400, height: 900 }
  const phone = { width: 360, height: 640 }

  it('starts in the bottom left corner, above the dock on small screens', () => {
    expect(placeSelfView(SELF_VIEW.defaultDock, 200, wide)).toEqual({ x: 32, y: 726 })
    expect(placeSelfView(SELF_VIEW.defaultDock, 160, phone)).toEqual({ x: 20, y: 408 })
  })

  it('keeps the camera inside the screen while dragging', () => {
    expect(moveSelfView({ x: -50, y: 2000 }, 200, wide)).toEqual({ x: 32, y: 726 })
    expect(moveSelfView({ x: 500, y: 300 }, 200, wide)).toEqual({ x: 500, y: 300 })
  })

  it('snaps to the nearest edge and remembers where along it', () => {
    expect(dockSelfView({ x: 600, y: 700 }, 200, wide)).toEqual({ edge: 'bottom', along: 0.5 })
    const right = dockSelfView({ x: 1100, y: 300 }, 200, wide)
    expect(right.edge).toBe('right')
    expect(placeSelfView(right, 200, wide)).toEqual({ x: 1168, y: 300 })
    expect(dockSelfView({ x: 700, y: 100 }, 200, wide).edge).toBe('top')
    expect(dockSelfView({ x: -50, y: -50 }, 200, wide)).toEqual({ edge: 'left', along: 0 })
  })

  it('keeps its edge when the screen or the camera changes size', () => {
    const dock = { edge: 'right', along: 0.5 } as const
    expect(placeSelfView(dock, 200, wide)).toEqual({ x: 1168, y: 403 })
    expect(placeSelfView(dock, 160, phone)).toEqual({ x: 180, y: 244 })
  })

  it('does not divide by zero when the camera fills the screen', () => {
    expect(dockSelfView({ x: 0, y: 0 }, 112, { width: 200, height: 150 }).along).toBe(0)
  })

  it('falls back to the default corner for a broken saved value', () => {
    expect(parseSelfViewDock('{"edge":"top","along":0.25}')).toEqual({ edge: 'top', along: 0.25 })
    expect(parseSelfViewDock(null)).toEqual(SELF_VIEW.defaultDock)
    expect(parseSelfViewDock('not json')).toEqual(SELF_VIEW.defaultDock)
    expect(parseSelfViewDock('{"edge":"top","along":3}')).toEqual(SELF_VIEW.defaultDock)
  })
})

describe('snapshotEncoding', () => {
  it('sends the newest photo sharper than the older ones', () => {
    expect(snapshotEncoding(2, 3)).toEqual({
      width: CAMERA_DEFAULTS.detailWidth,
      quality: CAMERA_DEFAULTS.detailQuality,
    })
    expect(snapshotEncoding(0, 3)).toEqual({
      width: CAMERA_DEFAULTS.maxWidth,
      quality: CAMERA_DEFAULTS.jpegQuality,
    })
    expect(snapshotEncoding(0, 1).width).toBe(CAMERA_DEFAULTS.detailWidth)
  })
})
