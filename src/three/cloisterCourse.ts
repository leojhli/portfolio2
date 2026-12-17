import { MathUtils, Vector3 } from "three"
import { along, stones, type Track } from "./cloisterSpace"
import { CLOISTER_SEGMENT_DURATIONS as lengths } from "./cloisterTimeline"

const { smoothstep, lerp, clamp } = MathUtils
export const chapters = [0, lengths[0], lengths[0] + lengths[1], lengths[0] + lengths[1] + lengths[2]]
export const CLOISTER_JUMP_WINDOW = [1.78, 3.5] as const
const launch = chapters[3] + CLOISTER_JUMP_WINDOW[0]
const land = chapters[3] + CLOISTER_JUMP_WINDOW[1]
export const crane = chapters[3] + 4.1
export const end = chapters[3] + lengths[3]
const takeoffX = stones.walk.x - stones.walk.width / 2 + .26
const landingX = stones.landing.x + stones.landing.width / 2 - 1.28
const flightSeconds = .66
const wall = stones.walk
const rail = stones.bench
const vault = chapters[2]
const mount = chapters[3]

// The open space between the west colonnade and the garden is tall enough
// to dive along the wall. Use one gravity arc from the lip to the pavement.
export const drop = { launch: .5, landing: 1.82, riseSpeed: 1.62 }
export function diveProgress(t: number) {
  return t >= drop.launch && t < drop.landing ? (t - drop.launch) / (drop.landing - drop.launch) : -1
}
const roof = stones.parapet
const fallTime = (drop.riseSpeed + Math.sqrt(drop.riseSpeed ** 2 + 19.62 * roof.height)) / 9.81
const lip = new Vector3(-13.52, roof.height, roof.z + roof.depth / 2 - .14)
const pavement = new Vector3(-12.56, 0, 8.95)

// Metres, Y up. Come south along the west arcade, lean into the two
// corners of the long gallery, then cut across the garden on the coping.
// The intermediate keys round the turns inside the narrow hedge openings.
const course: Track = [
  [0, -14.57, roof.height, -5.75], [.28, -13.83, roof.height, -3.56],
  [drop.launch, lip.x, lip.y, lip.z], [drop.landing, pavement.x, 0, pavement.z],
  // Absorb the descent with a planted lead foot before driving out of
  // the crouch. Stay inside the columns as the path turns into the sunken walk.
  [1.90, -12.55, 0, 9.075], [1.97, -12.56, 0, 9.31],
  [2.15, -12.67, 0, 10.67], [2.36, -12.78, 0, 12.14],
  [2.57, -12.51, 0, 13.22], [2.78, -11.69, 0, 13.73], [3, -10.4, 0, 13.9],
  [4, -3.18, 0, 13.74], [4.94, 4.57, 0, 13.96], [5.77, 10.93, 0, 13.98],
  [5.98, 12.25, 0, 13.78], [6.19, 13.26, 0, 13.16],
  [6.4, 13.78, 0, 12.22], [6.6, rail.x, 0, 11.07],
  [6.88, rail.x, 0, 9.53], [6.935, rail.x, 0, 9.29], [7.005, rail.x, .146, 9.05],
  [7.065, rail.x, .296, 8.91], [7.14, rail.x, .27, 8.63],
  [vault, rail.x, .292, 8.476], [7.26, rail.x, .3, 8.35],
  [7.36, rail.x, .265, 7.922], [7.45, rail.x, .055, 7.58],
  [7.5, rail.x, 0, 7.32], [7.68, 13.96, 0, 6.48], [8.04, 13.83, 0, 4.36],
  [8.27, 13.58, 0, 3.17], [8.47, 13.04, 0, 2.39], [8.67, 12.24, 0, 1.89],
  [8.88, 11.31, 0, 1.69], [9.04, 10.72, 0, wall.z],
  // Right toe takes the weight at the lip. Its height in the source
  // clip decreases as the hips rise, so this is not a linear elevator.
  [9.12, 10.59, .095, wall.z], [9.22, 10.404, .30, wall.z],
  [9.32, 10.141, .396, wall.z], [mount, 9.96, .495, wall.z],
  [9.5, 9.68, .665, wall.z], [9.6, 9.29, .85, wall.z],
  [9.707, 8.82, wall.height, wall.z],
  [10.32, 5.56, wall.height, 1.8], [10.85, 1.64, wall.height, 1.62],
  [launch, takeoffX, wall.height, wall.z],
]

// Concentrate the time stretch at the apex. The body follows gravity
// while the camera moves through the gap on the unwarped film clock.
const flightClock: Track = [
  [launch, 0, 0, 0], [launch + .13, .126, 0, 0],
  [launch + .36, .227, 0, 0], [launch + .86, .33, 0, 0],
  [land - .33, .448, 0, 0], [land - .12, .549, 0, 0], [land, flightSeconds, 0, 0],
]
const exit: Track = [
  [land, landingX, 1, wall.z], [land + .14, -4.8, 1, wall.z],
  [land + .4, -5.96, 1, 1.52], [crane, -6.69, 1, 1.51],
  [crane + .32, -7.39, 1, 1.57], [crane + .64, -7.57, 1, wall.z],
  [end, -7.57, 1, wall.z],
]
export function positionAt(t: number, out: Vector3) {
  if (t > drop.launch && t < drop.landing) {
    const u = (t - drop.launch) / (drop.landing - drop.launch)
    const seconds = u * fallTime
    out.lerpVectors(lip, pavement, u)
    out.y = roof.height + seconds * (drop.riseSpeed - 4.905 * seconds)
    return out
  }
  if (t <= launch) return along(course, t, out)
  if (t >= land) return along(exit, t, out)
  const seconds = along(flightClock, t, out).x
  return out.set(lerp(takeoffX, landingX, seconds / flightSeconds),
    wall.height + 4.905 * seconds * (flightSeconds - seconds), wall.z)
}

// Sample horizontal arc length once so feet maintain their stride through
// turns and speed changes. The stride is re-phased at each planted stunt.
const hz = 120
const speed = 8.8
function measure() {
  const distances = new Float64Array(Math.ceil(end * hz) + 1)
  const a = positionAt(0, new Vector3()), b = new Vector3()
  for (let i = 1; i < distances.length; i++) {
    positionAt(i / hz, b)
    distances[i] = distances[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)
    a.copy(b)
  }
  return distances
}
const distances = measure()

// Fold the knees on approach, hold the tuck until the heels clear the far edge.
const tuck: Track = [
  [6.83, 0, 0, 0], [6.94, .128, 0, 0], [7.01, .231, 0, 0],
  [7.078, .316, 0, 0], [7.113, .33, 0, 0], [7.14, .5 - .28 / 1.8, 0, 0],
]
const unfold: Track = [
  [7.26, .5, 0, 0], [7.34, .578, 0, 0], [7.44, .718, 0, 0], [7.52, .828, 0, 0], [7.68, 1, 0, 0],
]
// Leave time for the right leg to swing from behind the body to the ledge.
// Reach full clip speed again just before the boot bears weight.
const stepClock: Track = [
  [8.9, 0, 0, 0], [8.956, .014, 0, 0], [9.06, .073, 0, 0],
  [9.15, .12, 0, 0], [9.22, .18, 0, 0], [9.706667, 2 / 3, 0, 0],
]
const pushClock: Track = [
  [launch - .16, 0, 0, 0], [launch - .06, .033, 0, 0],
  [launch, .075, 0, 0], [launch + .09, .184, 0, 0],
  [launch + .21, .281, 0, 0], [launch + .36, .35, 0, 0],
]
function metres(t: number) {
  const index = clamp(t * hz, 0, distances.length - 1)
  const i = Math.floor(index)
  return lerp(distances[i], distances[Math.ceil(index)], index - i)
}

function strideAt(t: number) {
  const distance = metres(t)
  return t < drop.landing ? 1.13 + (distance - metres(drop.launch)) / speed :
    t < vault ? 2.7105959 + (distance - metres(3)) / speed :
    t < mount ? 2.69 + (distance - metres(9.04)) / speed :
    t < land ? 1.77 + (distance - metres(launch)) / speed :
    .024 + (distance - metres(land)) / speed
}

export type Contact = {
  time: number
  origin: Vector3
  strength: number
  sound: { kind: "step"; side: number } | { kind: "vault" | "mount" | "takeoff" } | { kind: "land"; weight: number }
}

// Audio and stone dust share one list of impacts. A seek only needs the
// film time, and an impact between two rendered frames still sounds once.
export function contacts(footfalls: number[], cycle: number) {
  const events: Contact[] = [
    { time: drop.launch, origin: lip.clone(), strength: .68, sound: { kind: "takeoff" } },
    { time: drop.landing, origin: pavement.clone(), strength: 1.25, sound: { kind: "land", weight: 1 } },
    { time: 7.125, origin: new Vector3(14.30, rail.height, rail.z), strength: .44, sound: { kind: "vault" } },
    { time: 7.54, origin: new Vector3(14.19, 0, 7.41), strength: .62, sound: { kind: "land", weight: .51 } },
    { time: 9.31, origin: new Vector3(9.94, 1, wall.z), strength: .53, sound: { kind: "mount" } },
    { time: launch, origin: new Vector3(takeoffX + .09, wall.height, wall.z - .18), strength: .76, sound: { kind: "takeoff" } },
    { time: land, origin: new Vector3(landingX - .21, wall.height, wall.z + .21), strength: 1, sound: { kind: "land", weight: 1 } },
  ]
  if (cycle > 0 && Number.isFinite(cycle)) {
    for (const [start, stop] of [[0, drop.launch - .09], [drop.landing + .19, 6.97], [7.66, 9.04], [9.69, launch - .15], [land + .19, crane + .32]]) {
      for (const [side, phase] of footfalls.entries()) {
        const first = Math.ceil((strideAt(start) - phase) / cycle)
        for (let stride = first * cycle + phase; stride < strideAt(stop); stride += cycle) {
          let lo = start, hi = stop
          for (let i = 0; i < 14; i++) {
            const mid = (lo + hi) * .5
            if (strideAt(mid) < stride) lo = mid
            else hi = mid
          }
          const origin = positionAt(hi, new Vector3())
          const tangent = positionAt(hi + .03, new Vector3()).sub(origin).normalize()
          // At the low point of the stride the body has already passed the boot.
          origin.addScaledVector(tangent, side ? -.24 : -.30)
          const sideOffset = side ? -.11 : .11
          origin.x += tangent.z * sideOffset
          origin.z -= tangent.x * sideOffset
          events.push({ time: hi, origin, strength: .24, sound: { kind: "step", side } })
        }
      }
    }
  }
  return events.sort((a, b) => a.time - b.time)
}

export type FilmPose = {
  clock: number; position: Vector3; yaw: number; action: string; actionTime: number
  blend?: { action: string; time: number; weight: number }
  bank: number; lean: number; flight: number; air: number
  camera: Vector3; target: Vector3; roll: number; fov: number; framing: number
  shotId: string; motionBlur: number; aerialProgress: number
}

export function createCourse() {
  const a = new Vector3(), b = new Vector3()
  function heading(t: number) {
    // Anticipation at the opening must use the entry tangent, never a
    // zero-length pair of samples before the path has started.
    t = Math.max(0, t)
    positionAt(t - .065, a)
    positionAt(t + .12, b)
    const angle = Math.atan2(a.x - b.x, a.z - b.z)
    return angle > 2.5 ? angle - Math.PI * 2 : angle
  }

  return (pose: FilmPose, t: number, durations: Record<string, number>) => {
    pose.clock = t
    positionAt(t, pose.position)
    pose.yaw = t >= launch - .08 ? Math.PI / 2 : heading(t)
    const bend = heading(t + .15) - heading(t - .15)
    const velocity = (metres(t + .06) - metres(t - .06)) / .12
    pose.bank = 0
    pose.lean = 0
    pose.flight = -1
    pose.air = clamp(.08 + velocity * .075 + Math.abs(bend) * .25, .1, .96)
    pose.blend = undefined
    const stride = strideAt(t)
    function runWeight(weight: number) {
      if (weight > 0) pose.blend = { action: "run", time: stride, weight }
    }
    if (t >= .43 && t < 2.12) {
      const open = smoothstep(t, .43, .78)
      pose.air = .80 - .32 * open + .52 * smoothstep(t, 1.04, 1.73)
        - .41 * smoothstep(t, drop.landing, 2.12)
      if (t < 1.16) {
        // Lift directly out of the last support stride and open the arms.
        pose.action = "leap"
        pose.actionTime = .53 + .77 * smoothstep(t, .43, 1.24)
        runWeight(1 - open)
      } else {
        pose.action = "ninjaLand"
        pose.actionTime = .094 * smoothstep(t, 1.65, drop.landing) + Math.max(0, t - drop.landing)
        const tuck = smoothstep(t, 1.16, 1.51)
        if (tuck < 1) pose.blend = { action: "leap", time: 1.30, weight: 1 - tuck }
        else runWeight(smoothstep(t, 1.89, 2.12))
      }
    } else if (t >= 6.83 && t < 7.7) {
      pose.action = "vault"
      // Hand speed matches 1.8m per clip second over the rail.
      pose.actionTime = t < 7.14 ? along(tuck, t, a).x :
        t <= 7.26 ? .5 + (rail.z - pose.position.z) / 1.8 :
        along(unfold, t, a).x
      runWeight(1 - smoothstep(t, 6.83, 7.02) + smoothstep(t, 7.49, 7.7))
    } else if (t >= 8.9 && t < 9.82) {
      pose.action = "climb"
      pose.actionTime = (durations.climb ?? 2 / 3) * 1.5 * along(stepClock, t, a).x
      runWeight(1 - smoothstep(t, 8.9, 9.13) + smoothstep(t, 9.65, 9.82))
    } else if (t >= launch - .16 && t < land + .18) {
      const u = clamp((takeoffX - pose.position.x) / (takeoffX - landingX), 0, 1)
      pose.flight = u
      pose.air = .86 - .66 * Math.sin(Math.PI * u)
      if (u < .72) {
        pose.action = "ninjaStart"
        pose.actionTime = lerp(along(pushClock, t, a).x, .075 + .87 * u / .72,
          smoothstep(t, launch + .18, launch + .36))
        runWeight(1 - smoothstep(t, launch - .16, launch + .125))
      } else {
        pose.action = "ninjaLand"
        pose.actionTime = .093 * smoothstep(u, .72, 1) + Math.max(0, t - land)
        const hold = 1 - smoothstep(u, .72, .82)
        if (hold) pose.blend = { action: "ninjaStart", time: .945, weight: hold }
        else runWeight(smoothstep(t, land, land + .18))
      }
    } else if (t >= crane) {
      pose.action = "idle"
      pose.actionTime = Math.min(t - crane, 1.97)
      runWeight(1 - smoothstep(t, crane, crane + .62))
    } else {
      pose.action = "run"
      pose.actionTime = stride
      // Ease the upper body into each rig transition.
      const fade = t < .43 ? 1 - smoothstep(t, .31, .43) :
        t < 6.83 ? smoothstep(Math.min(t - 2.12, 6.83 - t), 0, .12) :
        t < 8.9 ? smoothstep(Math.min(t - 7.7, 8.9 - t), 0, .12) :
        t < launch ? smoothstep(Math.min(t - 9.82, launch - .16 - t), 0, .12) :
        smoothstep(Math.min(t - land - .18, crane - t), 0, .12)
      pose.bank = -clamp(bend * .24, -.12, .12) * fade
      pose.lean = clamp((velocity - 3.5) * .013, 0, .045) * fade
    }
  }
}
