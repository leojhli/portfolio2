import { MathUtils, Vector3 } from "three"
// Retained as the previous edit; its authored timing is independent of V6.
export const CLOISTER_LEGACY_SEGMENT_DURATIONS = [3.15, 2.3, 2.8, 4.7, 6] as const
const CLOISTER_SEGMENT_DURATIONS = CLOISTER_LEGACY_SEGMENT_DURATIONS

// All measurements are in the drawing's world coordinates (metres, Y up).
// These same stone edges determine both the rendered scenery and the foot path.
export const stones = {
  bench: { x: 13.95, z: 8.35, width: 1.7, depth: 0.46, height: 0.87 },
  walk: { x: 4.55, z: 1.6, width: 11.1, depth: 1.34, height: 1 },
  landing: { x: -5.5, z: 1.6, width: 5.3, depth: 1.34, height: 1 },
}

type Key = readonly [second: number, x: number, y: number, z: number]
type Track = readonly Key[]
const clamp = MathUtils.clamp
const smooth = (from: number, to: number, t: number) =>
  MathUtils.smoothstep(t, from, to)

// A monotonic cubic: a curve may turn a corner, but never overshoots a key
// into a column, down through a stone, or past a planted hand.
function along(keys: Track, t: number, out: Vector3) {
  if (t <= keys[0][0]) return out.set(keys[0][1], keys[0][2], keys[0][3])
  const last = keys[keys.length - 1]
  if (t >= last[0]) return out.set(last[1], last[2], last[3])
  let i = 0
  while (i + 1 < keys.length - 1 && t > keys[i + 1][0]) i++
  const a = keys[i],
    b = keys[i + 1],
    dt = b[0] - a[0],
    u = (t - a[0]) / dt
  const slope = (j: number, d: 1 | 2 | 3) => {
    if (j === 0) return (keys[1][d] - keys[0][d]) / (keys[1][0] - keys[0][0])
    if (j === keys.length - 1)
      return (last[d] - keys[j - 1][d]) / (last[0] - keys[j - 1][0])
    const l = (keys[j][d] - keys[j - 1][d]) / (keys[j][0] - keys[j - 1][0])
    const r = (keys[j + 1][d] - keys[j][d]) / (keys[j + 1][0] - keys[j][0])
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r)
  }
  const value = (d: 1 | 2 | 3) =>
    (1 - u) ** 2 * ((1 + 2 * u) * a[d] + u * dt * slope(i, d)) +
    u * u * ((3 - 2 * u) * b[d] + (u - 1) * dt * slope(i + 1, d))
  return out.set(value(1), value(2), value(3))
}

const path: Track[] = [
  [
    [0, -12.9, 0, 14],
    [2, -6.55, 0, 14],
    [5, 3.25, 0, 14],
    [7.35, 10.3, 0, 14],
    [7.85, 10.8, 0, 14],
    [8, 10.8, 0, 14],
  ],
  [
    [0, 10.8, 0, 14],
    [0.4, 10.92, 0, 14],
    [1.9, 13.45, 0, 13.65],
    [3.55, 13.95, 0, 10.35],
    [4.15, 13.95, 0, 9.25],
    [5.15, 13.95, 0, 7.45],
    [7.45, 13.95, 0, 2.8],
    [8.55, 13.65, 0, 1.6],
    [9, 13.65, 0, 1.6],
  ],
  [
    [0, 13.65, 0, 1.6],
    [0.4, 13.55, 0, 1.6],
    [2.6, 11.1, 0, 1.6],
    [3.1, 10.7, 0, 1.6],
    [3.4, 10.128571, 0.357143, 1.6],
    [3.55, 9.842857, 0.535714, 1.6],
    [3.94, 9.1, 1, 1.6],
    [5, 8.4, 1, 1.6],
    [7.5, 4.15, 1, 1.6],
    [9.35, 1.04, 1, 1.6],
    [9.85, 0.8, 1, 1.6],
    [10, 0.8, 1, 1.6],
  ],
  [
    [0, 0.8, 1, 1.6],
    [0.5, 0.7, 1, 1.6],
    [1.5, -0.55, 1, 1.6],
    [1.82, -0.95, 1, 1.6],
    [2.13, -1.72, 1.51, 1.6],
    [2.33, -2.21, 1.57, 1.6],
    [2.67, -3.04, 1.03, 1.6],
    [2.82, -3.24, 1, 1.6],
    [3.5, -3.88, 1, 1.6],
    [5.65, -7.45, 1, 1.6],
    [6.3, -7.78, 1, 1.6],
    [8, -7.78, 1, 1.6],
  ],
  [
    [0, -7.78, 1, 1.6],
    [6, -7.78, 1, 1.6],
  ],
]

// The original route remains the physical source of truth. Editing its clock
// changes the pace without changing a planted hand, a step, or a jump arc.
const SOURCE_STARTS = [0, 8, 17, 27] as const
const SOURCE_LENGTHS = [8, 9, 10, 8] as const
type TimeKey = readonly [edit: number, source: number]
const editClocks: readonly (readonly TimeKey[])[] = [
  [[0, 0], [.6, 1.28], [1.5, 3.3], [3.15, 7]],
  [[0, 7], [.2, 7.5], [.3, 8.5], [.82, 9.6], [1.45, 11.55], [1.9, 12.15], [2.3, 12.55]],
  [[0, 12.55], [.6, 13.15], [1.06, 14.9], [1.75, 17.55], [2.35, 20.1], [2.8, 20.55]],
  [[0, 20.55], [.39, 20.94], [.56, 22], [1.53, 26.3], [1.65, 27.45], [1.82, 28.42], [2.22, 28.82], [2.93, 29.65], [3.1, 29.82]],
]
const editTracks: Track[] = editClocks.map((keys) => keys.map(([edit, source]) => [edit, source, 0, 0]))
const clockSample = new Vector3()
function editedTime(segment: number, seconds: number) {
  return along(editTracks[segment], seconds, clockSample).x
}
function sourceAt(time: number) {
  let segment = 0
  while (segment < 3 && time >= SOURCE_STARTS[segment + 1]) segment++
  return { segment, time: clamp(time - SOURCE_STARTS[segment], 0, SOURCE_LENGTHS[segment]) }
}
function sourcePosition(segment: number, time: number, out: Vector3) {
  along(path[segment], time, out)
  if (segment === 1 && time >= 4.15 && time <= 5.15) {
    const crossing = time - 4.15
    out.z = stones.bench.z + .9 - 1.8 * crossing
    out.y = .3 * Math.sin(Math.PI * crossing)
  }
  if (segment === 2 && time >= 3.1 && time <= 3.94) {
    const climb = (time - 3.1) / .84
    out.x = MathUtils.lerp(10.7, 9.1, climb)
    out.y = climb
  }
  return out
}
function routePosition(time: number, out: Vector3) {
  const source = sourceAt(time)
  return sourcePosition(source.segment, source.time, out)
}

// The camera operator. The lens is carried, not bolted to the runner: it
// follows a slightly delayed average of his path, so he pulls ahead in the
// frame as he sprints and the vault and climb lift him within the shot rather
// than lifting the whole picture. Everything is a function of edit time, so a
// seek, a pause or a chapter join gives exactly the same frame.
const FOLLOW_STEP = .03
const FOLLOW_TAPS = 10
const followSample = new Vector3()
const CHAPTER_STARTS = CLOISTER_SEGMENT_DURATIONS.map((_, i) =>
  CLOISTER_SEGMENT_DURATIONS.slice(0, i).reduce((sum: number, d) => sum + d, 0))
function runnerAt(segment: number, time: number, out: Vector3) {
  while (time < 0 && segment > 0) time += CLOISTER_SEGMENT_DURATIONS[--segment]
  const source = sourceAt(editedTime(segment, Math.max(0, time)))
  return sourcePosition(source.segment, source.time, out)
}
function follow(segment: number, time: number, lag: number, out: Vector3) {
  out.set(0, 0, 0)
  let total = 0
  for (let k = 0; k < FOLLOW_TAPS; k++) {
    const weight = Math.exp(-k * FOLLOW_STEP / lag)
    out.addScaledVector(runnerAt(segment, time - k * FOLLOW_STEP, followSample), weight)
    total += weight
  }
  return out.multiplyScalar(1 / total)
}
/** A slow, breathing drift, continuous across cuts and chapter joins. */
const drift = (clock: number, a: number, b: number) => Math.sin(clock * a) * .6 + Math.sin(clock * b + 1.7) * .4
function handheld(pose: { camera: Vector3; target: Vector3; roll: number }, clock: number, amount = 1) {
  pose.camera.x += .02 * amount * drift(clock, 2.1, 5.3)
  pose.camera.y += .015 * amount * drift(clock, 1.7, 4.1)
  pose.camera.z += .02 * amount * drift(clock, 2.6, 6.2)
  pose.target.y += .01 * amount * drift(clock, 1.9, 4.7)
  pose.roll += .004 * amount * drift(clock, 1.3, 3.7)
}

// Integrating the authored path once gives a phase based on metres travelled.
// A sprint therefore keeps its stride length through speed ramps and corners.
const DISTANCE_STEP = .025
const distanceTables: number[][] = []
const routeDistances: number[] = []
const routePoints: Vector3[] = []
let totalDistance = 0
for (let segment = 0; segment < 4; segment++) {
  const table: number[] = []
  const previous = sourcePosition(segment, 0, new Vector3())
  const point = new Vector3()
  for (let i = 0; i <= SOURCE_LENGTHS[segment] / DISTANCE_STEP; i++) {
    sourcePosition(segment, i * DISTANCE_STEP, point)
    if (i) totalDistance += Math.hypot(point.x - previous.x, point.z - previous.z)
    table.push(totalDistance)
    if (!routeDistances.length || totalDistance > routeDistances[routeDistances.length - 1] + 1e-7) {
      routeDistances.push(totalDistance)
      routePoints.push(point.clone())
    }
    previous.copy(point)
  }
  distanceTables.push(table)
}
function distanceAt(segment: number, time: number) {
  const table = distanceTables[segment]
  const sample = clamp(time / DISTANCE_STEP, 0, table.length - 1)
  const left = Math.floor(sample)
  return MathUtils.lerp(table[left], table[Math.min(left + 1, table.length - 1)], sample - left)
}

// A spatial look-ahead keeps heading stable through the old route's brief
// stationary keys. Time derivatives there collapse to zero and snap the torso.
function pointAtDistance(distance: number, out: Vector3) {
  const d = clamp(distance, 0, routeDistances[routeDistances.length - 1])
  let low = 0, high = routeDistances.length - 1
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (routeDistances[middle] < d) low = middle + 1
    else high = middle
  }
  if (low === 0) return out.copy(routePoints[0])
  const before = low - 1
  return out.lerpVectors(routePoints[before], routePoints[low],
    (d - routeDistances[before]) / (routeDistances[low] - routeDistances[before]))
}

type Cue = { at: number; action: string; stretchTo?: number; rate?: number; offset?: number; blend: number }
const cues: Cue[][] = [
  [{ at: 0, action: "run", blend: 0 }],
  [{ at: 0, action: "run", blend: 0 }, { at: 4.15, action: "vault", blend: .08 }, { at: 5.15, action: "run", blend: .16 }],
  [{ at: 0, action: "run", blend: 0 }, { at: 3.1, action: "climb", stretchTo: .84, blend: .09 }, { at: 3.94, action: "run", blend: .18 }],
  [{ at: 0, action: "run", blend: 0 }, { at: 1.42, action: "takeoff", rate: .8, blend: .18 }, { at: 1.82, action: "jump", blend: .12 }, { at: 2.65, action: "land", blend: .08 }, { at: 3.48, action: "run", blend: .18 }],
]

type Point = readonly [x: number, y: number, z: number]
type Shot = {
  at: number
  from: Point
  to: Point
  aim: Point
  endAim: Point
  fov: readonly [number, number]
  roll: readonly [number, number]
  frame: readonly [number, number]
}
function shot(at: number, from: Point, to: Point, fov: readonly [number, number], aim: Point = [0, 1.02, 0], roll: readonly [number, number] = [0, 0], frame: readonly [number, number] = [.055, .055]): Shot {
  return { at, from, to, aim, endAim: aim, fov, roll, frame }
}
const shots: Shot[][] = [
  [
    shot(0, [2.3, .7, -2.65], [1.4, .8, -2.45], [55, 60], [.1, .93, 0], [-.018, -.035]),
    shot(.7, [-1.65, 1.65, -1.25], [-1.2, 1.45, -1.45], [62, 58], [.38, 1.12, 0], [.03, .012]),
    // Overhead, but near enough that he still reads as a figure, not a mark.
    shot(1.42, [1.8, 3.7, -2.8], [.9, 3.1, -2.7], [48, 51], [.1, .8, 0], [-.02, .015]),
    shot(2.2, [1.45, 1.08, -3.1], [1.05, 1.13, -3.4], [48, 46], [.12, 1.02, 0], [.025, .008], [.07, .235]),
  ],
  [
    shot(0, [1.05, 1.13, -3.4], [.8, 1.07, -3.1], [46, 49], [.12, 1.02, 0], [.008, .018], [.235, .16]),
    shot(.24, [2.1, .65, -2.35], [1.4, .78, -2.65], [58, 61], [0, .86, 0], [-.025, -.012]),
    shot(.85, [-2.7, 3.6, -1.4], [-2.5, 2.6, -1.1], [54, 58], [0, .8, -.15], [.035, .015]),
    shot(1.45, [-1.9, 1.42, 2.6], [-2.35, 1.18, 1.8], [59, 54], [0, .94, -.1], [-.018, -.032]),
    shot(1.9, [-3.05, 1.05, -.55], [-3.4, 1.2, -.7], [50, 48], [0, .86, -.1], [.016, .008], [.08, .235]),
  ],
  [
    shot(0, [-3.4, 1.2, -.7], [-3.15, 1.13, -.42], [48, 51], [0, .86, -.1], [.008, -.012], [.235, .1]),
    shot(.6, [1.4, .78, -2.5], [1.95, .91, -2.65], [59, 57], [0, .96, -.1], [.03, .012]),
    shot(1.1, [-3.4, 3.7, .8], [-2.7, 3.2, 1.4], [51, 55], [-.1, .83, 0], [-.025, -.012]),
    shot(1.43, [-1.8, 1.23, 2.1], [-1.5, 1.42, 2.55], [60, 56], [-.18, .96, 0], [.02, -.015]),
    shot(2.35, [.4, 1.6, 3.2], [.2, 1.55, 3.55], [49, 47], [-.15, .87, 0], [-.02, -.006], [.08, .235]),
  ],
  [
    shot(0, [.2, 1.55, 3.55], [.05, 1.48, 3.3], [47, 50], [-.15, .87, 0], [-.006, .012], [.235, .1]),
    shot(.56, [2.2, .73, 2.6], [1.65, .9, 2.4], [60, 63], [-.28, .91, 0], [.025, -.018]),
    shot(1.65, [-1.75, 3.8, 3.15], [-1.1, 3.3, 3.3], [51, 56], [-.25, .85, 0], [-.025, .014]),
    shot(2.25, [.25, 1.15, 3.55], [-.5, 1.22, 3.95], [53, 51], [-.15, .72, 0], [.03, .01]),
    // These last two offsets are in leap-local right/up/forward coordinates.
    shot(3.1, [.4, 2.7, -3.15], [.15, 2.25, -2.7], [58, 61], [0, .95, .15], [-.02, -.008]),
    shot(3.8, [-.8, 4.8, -1.9], [-1.4, 5.1, -2.3], [48, 47], [0, .85, .4], [.018, .006], [.08, .235]),
  ],
]

export const CLOISTER_SHOT_CUTS = shots.map((sequence) => sequence.map(({ at }) => at))
export const CLOISTER_LEAP_START_TIME = 3.1
export const CLOISTER_LEAP_FREEZE_TIME = 1.25
// The body and gravity share a speed ramp; the camera keeps its own edit clock.
// Launch at full speed, linger as the arms open, then accelerate into the drop.
const leapClock: Track = [
  [0, 0, 0, 0],
  [.42, .48, 0, 0],
  [.65, .65, 0, 0],
  [1.28, .88, 0, 0],
  [CLOISTER_SEGMENT_DURATIONS[3] - CLOISTER_LEAP_START_TIME, CLOISTER_LEAP_FREEZE_TIME, 0, 0],
]
// The placement is a single authorable anchor; the leap clip owns pose only.
export const LEAP_START = new Vector3(15.1, 6.65, 7)
export const LEAP_FORWARD = new Vector3(-1, 0, 0)
export const AERIAL_TARGET = new Vector3(.7, 3.8, 5.4)
const AERIAL_DIRECTION = new Vector3(.82, .84, 1.06).normalize()
const END = new Vector3(10.52, 0, 7)
const AERIAL_CUT = .55

export function createChoreography() {
  const position = new Vector3(), camera = new Vector3(), target = new Vector3()
  const sampleA = new Vector3(), sampleB = new Vector3(), offset = new Vector3(), aim = new Vector3()
  const leapRight = new Vector3(LEAP_FORWARD.z, 0, -LEAP_FORWARD.x)
  const pose = {
    position, camera, target, yaw: 0, action: "run", actionTime: 0,
    blend: undefined as { action: string; time: number; weight: number } | undefined,
    framing: 0, fov: 48, shotId: "", roll: 0, bank: 0, lean: 0, motionBlur: 0, aerialProgress: 0,
  }
  function setLeap(time: number) {
    const flight = Math.max(0, time - .6)
    position.copy(LEAP_START).addScaledVector(LEAP_FORWARD, flight * 3.6)
    position.y += flight - 4.905 * flight * flight
    pose.yaw = Math.atan2(-LEAP_FORWARD.x, -LEAP_FORWARD.z)
    pose.action = "leap"
    pose.actionTime = time
    pose.blend = undefined
    pose.bank = 0
    pose.lean = 0
  }
  function localLeapVector(point: Vector3) {
    const x = point.x, z = point.z
    point.x = leapRight.x * x + LEAP_FORWARD.x * z
    point.z = leapRight.z * x + LEAP_FORWARD.z * z
    return point
  }
  function sampleCamera(segment: number, seconds: number, widthFactor: number) {
    const track = shots[segment]
    let index = track.length - 1
    while (index > 0 && track[index].at > seconds) index--
    const lens = track[index]
    const until = track[index + 1]?.at ?? CLOISTER_SEGMENT_DURATIONS[segment]
    const progress = clamp((seconds - lens.at) / (until - lens.at), 0, 1)
    offset.fromArray(lens.from).lerp(sampleA.fromArray(lens.to), progress)
    aim.fromArray(lens.aim).lerp(sampleA.fromArray(lens.endAim), progress)
    if (segment === 3 && seconds >= CLOISTER_LEAP_START_TIME) {
      localLeapVector(offset)
      localLeapVector(aim)
    }
    // Moving closer in portrait would crop the extended arms in the leap.
    // Widen the camera distance and the vertical FOV instead.
    offset.multiplyScalar(1 + .48 * (1 - widthFactor))
    if (segment < 3 || (segment === 3 && seconds < CLOISTER_LEAP_START_TIME)) {
      // The lens trails a little further behind than the aim point, so it pans
      // after him instead of sliding along beside him.
      camera.copy(follow(segment, seconds, .07, sampleA)).add(offset)
      target.copy(follow(segment, seconds, .03, sampleA)).add(aim)
    } else {
      camera.copy(position).add(offset)
      target.copy(position).add(aim)
    }
    pose.fov = MathUtils.lerp(lens.fov[0], lens.fov[1], progress) + 5 * (1 - widthFactor)
    pose.framing = MathUtils.lerp(lens.frame[0], lens.frame[1], progress) * widthFactor
    pose.roll = MathUtils.lerp(lens.roll[0], lens.roll[1], progress)
    pose.shotId = `${segment}/${index}`
    handheld(pose, CHAPTER_STARTS[segment] + seconds)
  }
  return (segment: number, seconds: number, aspect: number, durations: Record<string, number> = {}) => {
    const safeSegment = clamp(Math.floor(segment), 0, 4)
    const time = clamp(Number.isFinite(seconds) ? seconds : 0, 0, CLOISTER_SEGMENT_DURATIONS[safeSegment])
    const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    const widthFactor = clamp((safeAspect - .68) / .82, 0, 1)
    pose.blend = undefined
    pose.aerialProgress = 0
    pose.bank = 0
    pose.lean = 0
    pose.motionBlur = time < CLOISTER_SEGMENT_DURATIONS[safeSegment] ? .75 : 0
    if (safeSegment === 4) {
      if (time < AERIAL_CUT) {
        setLeap(CLOISTER_LEAP_FREEZE_TIME + Math.min(time, .49))
        // The first resumed frame is exactly the frozen Contact frame.
        sampleCamera(3, CLOISTER_SEGMENT_DURATIONS[3], widthFactor)
        const travel = time / AERIAL_CUT
        camera.addScaledVector(LEAP_FORWARD, -.35 * travel)
        camera.y += .25 * travel
        pose.shotId = "3/5"
      } else {
        const progress = smooth(AERIAL_CUT, CLOISTER_SEGMENT_DURATIONS[4], time)
        pose.aerialProgress = progress
        position.copy(END)
        pose.yaw = Math.PI / 2
        pose.action = "idle"
        pose.actionTime = 1.97
        sampleA.set(11, 14, 18)
        sampleB.copy(AERIAL_DIRECTION).multiplyScalar(Math.max(63, 59 / safeAspect)).add(AERIAL_TARGET)
        camera.lerpVectors(sampleA, sampleB, progress)
        camera.x -= Math.sin(progress * Math.PI) * 6
        camera.y += Math.sin(progress * Math.PI) * 4
        target.copy(AERIAL_TARGET)
        pose.fov = MathUtils.lerp(53, 44, progress)
        pose.framing = 0
        pose.roll = .015 * (1 - progress)
        pose.shotId = "4/aerial"
        pose.motionBlur = .3 * (1 - progress)
      }
      return pose
    }
    if (safeSegment === 3 && time >= CLOISTER_LEAP_START_TIME) {
      setLeap(along(leapClock, time - CLOISTER_LEAP_START_TIME, sampleA).x)
    } else {
      const routeTime = editedTime(safeSegment, time)
      const source = sourceAt(routeTime)
      sourcePosition(source.segment, source.time, position)
      const travelled = distanceAt(source.segment, source.time)
      // Anticipate turns by distance, even while a planted foot is momentarily
      // stationary. This also avoids pivoting in place at old chapter joins.
      pointAtDistance(travelled - .4, sampleA)
      pointAtDistance(travelled + 1.4, sampleB)
      pose.yaw = Math.atan2(sampleA.x - sampleB.x, sampleA.z - sampleB.z)
      const track = cues[source.segment]
      let index = track.length - 1
      while (index > 0 && track[index].at > source.time) index--
      const cue = track[index]
      const sprintTime = travelled / 8.8
      const localTime = (c: Cue) => c.action === "run" ? sprintTime :
        (c.offset ?? 0) + (source.time - c.at) * (c.stretchTo ? (durations[c.action] ?? c.stretchTo) / c.stretchTo : c.rate ?? 1)
      pose.action = cue.action
      pose.actionTime = localTime(cue)
      if (index && source.time < cue.at + cue.blend) {
        const previous = track[index - 1]
        pose.blend = { action: previous.action, time: localTime(previous), weight: 1 - smooth(cue.at, cue.at + cue.blend, source.time) }
      }
      if (pose.action === "run") {
        const heading = pose.yaw
        pointAtDistance(travelled + .1, sampleA)
        pointAtDistance(travelled + 1.9, sampleB)
        const upcoming = Math.atan2(sampleA.x - sampleB.x, sampleA.z - sampleB.z)
        const turn = Math.atan2(Math.sin(upcoming - heading), Math.cos(upcoming - heading))
        pose.bank = clamp(-turn * .16, -.12, .12)
        const a = time < .01 && safeSegment > 0
          ? editedTime(safeSegment - 1, CLOISTER_SEGMENT_DURATIONS[safeSegment - 1] + time - .01)
          : editedTime(safeSegment, Math.max(0, time - .01))
        const b = time > CLOISTER_SEGMENT_DURATIONS[safeSegment] - .01 && safeSegment < 3
          ? editedTime(safeSegment + 1, time + .01 - CLOISTER_SEGMENT_DURATIONS[safeSegment])
          : editedTime(safeSegment, time + .01)
        routePosition(a, sampleA)
        routePosition(b, sampleB)
        const speed = Math.hypot(sampleB.x - sampleA.x, sampleB.z - sampleA.z) / .02
        pose.lean = clamp((speed - 4) * .01, 0, .045)
      }
    }
    sampleCamera(safeSegment, time, widthFactor)
    return pose
  }
}

// ---------------------------------------------------------------------------
// The three-chapter film. Its finale is one take: the sprint along the garden
// wall, a running jump across the gap shown in slow motion, then the pullback.

/** Finale seconds played from the previous edit before the new jump begins. */
const JUMP_SHOT_START = 1.5
const RUN_UP = .28
const TAKEOFF_X = -.72
const LAND_X = -4.35
const FLIGHT = .58
const APEX = .56
const RUN_OUT_SPEED = 5.4
// He brakes through the run-out instead of sprinting into the lens.
const RUN_OUT_END_SPEED = 2
const runOut = (after: number) => {
  const t = Math.min(after, RUN_OUT)
  return RUN_OUT_SPEED * t - .5 * ((RUN_OUT_SPEED - RUN_OUT_END_SPEED) / RUN_OUT) * t * t
}
const SLOW_MOTION = 1.72
// The running leap, from Quaternius's ninja jump: clip seconds at the
// push-off, fully airborne, and boots meeting stone.
const LAUNCH = .06
const AIRBORNE = .95
const CONTACT = .08
/** How much of the crouch the run-up has gathered by the moment of takeoff. */
const GATHER = .6
/** Flight fraction at which he starts reaching for the landing. */
const REACH = .78
const RUN_OUT = .6
const AERIAL_LENGTH = CLOISTER_SEGMENT_DURATIONS[4] - AERIAL_CUT
const JUMP_LENGTH = RUN_UP + SLOW_MOTION + RUN_OUT
const WALL_END = new Vector3(-7.6, 1, 1.6)
export const CLOISTER_FINALE_DURATION = JUMP_SHOT_START + JUMP_LENGTH + AERIAL_LENGTH
/** Edit seconds after the jump shot begins, for [takeoff, touchdown]. */
export const CLOISTER_JUMP_WINDOW = [
  JUMP_SHOT_START + RUN_UP,
  JUMP_SHOT_START + RUN_UP + SLOW_MOTION,
] as const

// Edit seconds to physical seconds. The launch and the touchdown play at full
// speed; the middle of the flight runs at roughly a quarter speed.
const jumpClock: Track = [
  [0, 0, 0, 0],
  [RUN_UP, RUN_UP, 0, 0],
  [RUN_UP + .11, RUN_UP + .19 * FLIGHT, 0, 0],
  [RUN_UP + SLOW_MOTION - .12, RUN_UP + .8 * FLIGHT, 0, 0],
  [RUN_UP + SLOW_MOTION, RUN_UP + FLIGHT, 0, 0],
  [JUMP_LENGTH, RUN_UP + FLIGHT + RUN_OUT, 0, 0],
]

export function createFilm() {
  const sample = createChoreography()
  const start = sample(3, JUMP_SHOT_START, 16 / 9)
  const startX = start.position.x, wallY = start.position.y, wallZ = start.position.z
  const startYaw = start.yaw, startStride = start.actionTime
  const speed = (startX - TAKEOFF_X) / RUN_UP
  const clock = new Vector3(), from = new Vector3(), to = new Vector3()
  const runOutStride = startStride + (startX - TAKEOFF_X) / 8.8 + .12

  return (segment: number, seconds: number, aspect: number, durations?: Record<string, number>) => {
    if (segment < 3 || seconds < JUMP_SHOT_START)
      return sample(segment, seconds, aspect, durations)
    const time = Math.min(seconds, CLOISTER_FINALE_DURATION)
    const edit = time - JUMP_SHOT_START
    if (edit >= JUMP_LENGTH) return crane(edit - JUMP_LENGTH, aspect, durations)
    const pose = sample(3, JUMP_SHOT_START, aspect, durations)
    const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    const narrow = 1 - clamp((safeAspect - .68) / .82, 0, 1)
    const physical = along(jumpClock, edit, clock).x
    const flight = physical - RUN_UP
    const position = pose.position
    pose.yaw = startYaw
    pose.blend = undefined
    pose.bank = 0
    pose.lean = 0
    pose.framing = 0
    pose.aerialProgress = 0
    if (flight < 0) {
      position.set(startX - speed * physical, wallY, wallZ)
      pose.action = "run"
      pose.actionTime = startStride + (startX - position.x) / 8.8
      pose.lean = .045
      // The last strides gather into the crouch he springs from.
      const gather = GATHER * smooth(RUN_UP - .12, RUN_UP, physical)
      if (gather > 0) pose.blend = { action: "ninjaStart", time: LAUNCH * gather / GATHER, weight: gather }
    } else if (flight < FLIGHT) {
      const u = flight / FLIGHT
      position.set(MathUtils.lerp(TAKEOFF_X, LAND_X, u), wallY + 4 * APEX * u * (1 - u), wallZ)
      if (u < REACH) {
        // He leaves the wall mid-stride and opens into the leap: leading
        // knee tucked, arms thrown forward, the body pitched over the gap.
        pose.action = "ninjaStart"
        pose.actionTime = LAUNCH + (AIRBORNE - LAUNCH) * u / REACH
        const stride = (1 - GATHER) * (1 - smooth(0, .25, u))
        if (stride > 0)
          pose.blend = {
            action: "run",
            time: startStride + (startX - TAKEOFF_X) / 8.8 + flight * .35,
            weight: stride,
          }
      } else {
        // Reach for the stone; the boots meet it as the knees begin to give.
        pose.action = "ninjaLand"
        pose.actionTime = CONTACT * smooth(REACH, 1, u)
        pose.blend = { action: "ninjaStart", time: AIRBORNE, weight: 1 - smooth(REACH, .92, u) }
      }
    } else {
      const after = flight - FLIGHT
      position.set(Math.max(WALL_END.x, LAND_X - runOut(after)), wallY, wallZ)
      const stride = runOutStride + (LAND_X - position.x) / 8.8
      // The crouch soaks up the drop, then he is running again.
      const recover = smooth(.16, .4, after)
      if (recover < 1) {
        pose.action = "ninjaLand"
        pose.actionTime = CONTACT + after
        if (recover > 0) pose.blend = { action: "run", time: stride, weight: recover }
      } else {
        pose.action = "run"
        pose.actionTime = stride
      }
    }

    const [takeoff, touchdown] = [RUN_UP, RUN_UP + SLOW_MOTION]
    const mix = (a: number, b: number, at: number) => MathUtils.lerp(a, b, at)
    if (edit < takeoff + .5) {
      // Low in the gap: he sprints at the lens and launches over it.
      const at = edit / (takeoff + .5)
      pose.camera.set(mix(-2.25, -2.05, at), .42, wallZ + 2.35 + 1.4 * narrow)
      pose.target.copy(position)
      pose.target.y += mix(.95, .8, at)
      pose.fov = mix(57, 61, at) + 7 * narrow
      pose.roll = mix(-.03, .02, at)
      pose.shotId = "3/jump-low"
    } else if (edit < touchdown - .22) {
      // Below and ahead of him while the flight hangs, so the open sky and
      // not the arcade sits behind the silhouette.
      const at = (edit - takeoff - .5) / (touchdown - .22 - takeoff - .5)
      from.set(-2.5, -.95, -1.7)
      to.set(-1.6, -.8, -2.4)
      from.lerp(to, at).multiplyScalar(1 + .48 * narrow)
      pose.camera.copy(position).add(from)
      pose.camera.y = Math.max(.22, pose.camera.y)
      pose.target.copy(position)
      pose.target.y += .95
      pose.fov = mix(50, 46, at) + 5 * narrow
      pose.roll = mix(.03, -.02, at)
      pose.shotId = "3/jump-profile"
    } else {
      // From the far end of the landing wall: touchdown, then the run-out.
      const at = (edit - touchdown + .22) / (JUMP_LENGTH - touchdown + .22)
      pose.camera.set(mix(-8.6, -8.9, at), mix(1.55, 1.7, at), wallZ + .95 + .5 * narrow)
      pose.target.copy(position)
      pose.target.y += .92
      pose.fov = mix(44, 48, at) + 7 * narrow
      pose.roll = mix(.02, -.01, at)
      pose.shotId = "3/jump-landing"
    }
    if (edit > touchdown) {
      // The impact jolts the lens, then settles well before the crane.
      const k = edit - touchdown
      const jolt = .05 * Math.exp(-9 * k) * (1 - smooth(.3, .45, k))
      pose.camera.y -= jolt * Math.sin(k * 52)
      pose.target.y -= jolt * .6 * Math.sin(k * 44)
      pose.roll += jolt * .25 * Math.sin(k * 41)
    }
    const hang = smooth(takeoff + .05, takeoff + .3, edit) * (1 - smooth(touchdown - .25, touchdown - .05, edit))
    pose.motionBlur = mix(.75, .3, hang)
    handheld(pose, FINALE_CLOCK + edit, pose.shotId === "3/jump-profile" ? .5 : 1)
    return pose
  }

  /**
   * One take from the landing to the aerial: the lens rises off the wall
   * with the runner still in frame as he slows to a stop, then sweeps up and
   * back until the whole cloister lies below. The last frame is the orbit's
   * starting view.
   */
  function crane(after: number, aspect: number, durations?: Record<string, number>) {
    const pose = sample(4, CLOISTER_SEGMENT_DURATIONS[4], aspect, durations)
    const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    const narrow = 1 - clamp((safeAspect - .68) / .82, 0, 1)
    const s = clamp(after / AERIAL_LENGTH, 0, 1)
    // Gentle at both ends, but quick enough off the wall that he never
    // looms in the lens.
    const q = s * s * (3 - 2 * s)
    // He coasts to a stop at the end of the wall and settles into stillness.
    const settle = Math.min(1, after / SETTLE)
    const coast = SETTLE_DISTANCE * (1 - (1 - settle) ** 2)
    const stopX = LAND_X - runOut(RUN_OUT)
    pose.position.set(stopX - coast, wallY, wallZ)
    pose.yaw = startYaw
    pose.bank = 0
    pose.lean = .045 * (1 - settle)
    pose.action = "idle"
    pose.actionTime = Math.max(0, 1.97 - (AERIAL_LENGTH - after))
    const running = 1 - smooth(0, SETTLE, after)
    pose.blend = running > 0
      ? { action: "run", time: runOutStride + (LAND_X - pose.position.x) / 8.8, weight: running }
      : undefined
    // The landing shot's last frame, then a curve that rises before it travels.
    from.set(-8.9, 1.7, wallZ + .95 + .5 * narrow)
    to.copy(pose.camera)
    // Up and out over the garden first, opening the distance to him.
    const lift = clock.set(from.x - 1, from.y + 16, from.z + 11)
    const sweep = sweepPoint.lerpVectors(from, to, .55)
    sweep.y += 6
    bezier(from, lift, sweep, to, q, pose.camera)
    // The aim stays on him through the rise, then settles on the courtyard.
    const look = smoother(clamp((s - .12) / .7, 0, 1))
    pose.target.set(pose.position.x, wallY + .92, wallZ).lerp(AERIAL_TARGET, look)
    pose.fov = MathUtils.lerp(48 + 7 * narrow, 44, q)
    pose.roll = MathUtils.lerp(-.01, 0, q)
    pose.framing = 0
    pose.aerialProgress = q
    pose.motionBlur = .75 * (1 - smooth(0, .6, s))
    pose.shotId = "3/crane"
    handheld(pose, FINALE_CLOCK + JUMP_LENGTH + after, 1 - q)
    return pose
  }
}

const SETTLE = .55
// The coast continues the run-out's closing speed and eases it to zero.
const SETTLE_DISTANCE = RUN_OUT_END_SPEED * SETTLE / 2
/** The finale's place on the handheld clock, after the three chapters. */
const FINALE_CLOCK = 3.15 + 2.3 + 2.8 + JUMP_SHOT_START
const sweepPoint = new Vector3()
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
function bezier(a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number, out: Vector3) {
  const u = 1 - t
  return out.set(
    u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    u * u * u * a.z + 3 * u * u * t * b.z + 3 * u * t * t * c.z + t * t * t * d.z,
  )
}
