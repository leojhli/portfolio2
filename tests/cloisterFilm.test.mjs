import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import { Group, Line3, Matrix4, PerspectiveCamera, Vector3 } from "three"

let server, createFilm, contacts, lengths, runner, windowTimes
let createScreening, readingMarks, readingLengths, screenMarks, playbackClock, drop, stones, cloth
const stage = new Group()
const loosePanels = new Set()
const joint = name => runner.root.getObjectByName(name).getWorldPosition(new Vector3())
function pose(p) {
  stage.position.copy(p.position)
  stage.rotation.y = p.yaw
  runner.sample(p.action, p.actionTime, p.blend, p)
}
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  ;({ createFilm, createScreening, readingMarks, readingLengths, screenMarks, playbackClock,
    CLOISTER_JUMP_WINDOW: windowTimes } = await server.ssrLoadModule("/src/three/cloisterFilm.ts"))
  ;({ contacts, drop } = await server.ssrLoadModule("/src/three/cloisterCourse.ts"))
  ;({ CLOISTER_SEGMENT_DURATIONS: lengths } = await server.ssrLoadModule("/src/three/cloisterTimeline.ts"))
  const { loadCloisterRunner } = await server.ssrLoadModule("/src/three/cloisterRunner.ts")
  const file = await readFile(new URL("../public/models/cloister/altair.glb", import.meta.url))
  ;({ stones } = await server.ssrLoadModule("/src/three/cloisterSpace.ts"))
  const { decodeCloth, CLOTH_BYTES } = await server.ssrLoadModule("/src/three/cloisterCloth.ts")
  const motion = await readFile(new URL("../src/three/cloisterCloth.bin", import.meta.url))
  assert.equal(motion.byteLength, CLOTH_BYTES)
  cloth = await decodeCloth(motion.buffer.slice(motion.byteOffset, motion.byteOffset + motion.byteLength))
  const original = globalThis.fetch
  try {
    globalThis.fetch = async () => new Response(file)
    // Select the loose panels in the unmodified bind pose. The lining
    // and exterior share guides, and the waist seam stays on the pelvis.
    const originalRig = await loadCloisterRunner(new Group())
    const bind = originalRig.root.getObjectByName("Altair_Nexus321_2").geometry.attributes.position
    const height = new Map()
    for (let i = 0; cloth.links[i] === 2; i += 4)
      height.set(cloth.links[i + 3], bind.getY(cloth.links[i + 1]))
    for (const [id, y] of height) if (y < .84) loosePanels.add(id)
    originalRig.dispose()
    runner = await loadCloisterRunner(stage, undefined, undefined, Promise.resolve(cloth))
  } finally {
    globalThis.fetch = original
  }
})
after(async () => {
  runner?.dispose()
  await server?.close()
})

test("the six moving shots cover a continuous route in either playback mode", () => {
  const sample = createFilm()
  for (const continuous of [false, true]) {
    const cuts = new Set()
    let last, distance = 0
    for (const [segment, duration] of lengths.entries()) {
      for (let frame = 0; frame <= Math.round(duration * 120); frame++) {
        const t = frame / 120
        const p = sample(segment, t, 16 / 9, runner.actionDurations, continuous)
        cuts.add(p.shotId)
        if (last) {
          const step = p.position.distanceTo(last.position)
          distance += step
          const falling = segment === 0 && t > drop.launch && t <= drop.landing + 1 / 120
          assert.ok(step < (falling ? .132 : .083), `unexpected root travel at ${segment}/${t}`)
          if (segment < 3 && frame) assert.ok(step > .003, "no running in place")
          if (!frame) {
            assert.ok(step < 1e-8 && p.camera.distanceTo(last.camera) < 1e-8 && p.target.distanceTo(last.target) < 1e-8)
            for (const key of ["action", "actionTime", "bank", "yaw", "lean", "framing", "fov", "roll", "shotId"])
              assert.equal(p[key], last[key])
            assert.deepEqual(p.blend, last.blend)
            if (continuous) assert.equal(p.motionBlur, last.motionBlur)
            else assert.equal(last.motionBlur, 0)
          }
        }
        last = { ...p, camera: p.camera.clone(), position: p.position.clone(), target: p.target.clone() }
      }
    }
    assert.equal(cuts.size, 6)
    assert.ok(distance > 65)
    assert.equal(last.aerialProgress, 1)
    assert.equal(last.motionBlur, 0)
  }
})

test("the faster runs reach the original chapter poses without skipping or reversing time", () => {
  assert.deepEqual(screenMarks.map(playbackClock), readingMarks)
  for (const i of [1, 2]) {
    const ratio = readingLengths[i] / (readingMarks[i + 1] - readingMarks[i])
    assert.ok(ratio > .84 && ratio < .86)
  }
  let previous = 0
  for (let i = 1; i / 120 <= screenMarks.at(-1); i++) {
    const t = playbackClock(i / 120)
    assert.ok(t > previous && t - previous < 1.5 / 120)
    previous = t
  }
  assert.equal(playbackClock(100), readingMarks.at(-1))
})

test("the roof dive follows a gravity arc, opens, rotates and absorbs the landing", () => {
  const sample = createFilm()
  const at = t => sample(0, t, 16 / 9, runner.actionDurations)
  const roof = at(drop.launch).position.clone()
  const floor = at(drop.landing).position.clone()
  assert.equal(roof.y, stones.parapet.height)
  assert.ok(nearStone(roof, stones.parapet) && floor.y === 0)
  assert.ok(floor.z - roof.z > 10)
  const seconds = (drop.riseSpeed + Math.sqrt(drop.riseSpeed ** 2 + 2 * 9.81 * roof.y)) / 9.81
  for (let i = 1; i < 120; i++) {
    const u = i / 120, s = seconds * u
    const p = at(drop.launch + u * (drop.landing - drop.launch))
    const expected = roof.clone().lerp(floor, u)
    expected.y = roof.y + drop.riseSpeed * s - .5 * 9.81 * s * s
    assert.ok(p.position.distanceTo(expected) < 1e-6)
  }
  pose(at(1))
  const wrist = joint("hand_l")
  assert.ok(wrist.distanceTo(joint("hand_r")) > 1.25)
  pose(at(1.39))
  assert.ok(joint("pelvis").y - joint("Head").y > .4)
  pose(at(drop.landing + .08))
  assert.ok(joint("pelvis").y < .46 && Math.max(joint("ball_l").y, joint("ball_r").y) < .05)
  assert.equal(at(2.4).action, "run")
  pose(at(1))
  assert.ok(wrist.distanceTo(joint("hand_l")) < 1e-6)
})

test("the active rig plants the palm and boot, extends in flight and seeks without accumulating corrections", () => {
  const sample = createFilm()
  const seek = (segment, t) => pose(sample(segment, t, 1.6, runner.actionDurations))
  for (const t of [3.15, 3.18, 3.2]) {
    seek(1, t)
    const palm = joint("hand_r").lerp(joint("middle_01_r"), .5)
    // Verify both the joint inside the hand and the actual surface.
    assert.ok(Math.abs(palm.y - .915) < .012 && Math.abs(palm.z - 8.35) < .055)
    stage.updateMatrixWorld(true)
    let lowest = Infinity
    for (const id of [5, 10]) eachPoint(id, v => {
      if (nearStone(v, stones.bench)) lowest = Math.min(lowest, v.y)
    })
    assert.ok(Math.abs(lowest - stones.bench.height) < .012)
    assert.ok(Math.min(joint("ball_l").y, joint("ball_r").y) > .92)
  }
  for (const t of [2.09, 2.1, 2.11, 2.12]) {
    seek(2, t)
    stage.updateMatrixWorld(true)
    const wrist = joint("hand_l")
    assert.ok(wrist.distanceTo(new Vector3(9.96, 1.038, 1.91)) < .005, "support hand slides")
    let gap = Infinity
    eachPoint(10, v => {
      if (v.distanceTo(wrist) < .2 && nearStone(v, stones.walk))
        gap = Math.min(gap, v.y - stones.walk.height)
    })
    assert.ok(Math.abs(gap) < .006, "left hand should meet the platform")
  }
  for (const t of [0, .04, .08, .12]) {
    seek(3, t)
    const toe = joint("ball_r")
    assert.ok(Math.abs(toe.x - 9.94) < .05 && Math.abs(toe.y - 1.03) < .02)
  }
  const [takeoff, land] = windowTimes
  seek(3, (takeoff + land) / 2)
  const boot = joint("foot_r")
  const wrist = joint("hand_l")
  assert.ok(boot.x - joint("foot_l").x > .66, "trailing leg opens")
  assert.ok(wrist.distanceTo(joint("hand_r")) > 1, "arms counterbalance")
  seek(0, 2.51)
  const head = joint("Head")
  seek(3, land)
  seek(3, (takeoff + land) / 2)
  assert.ok(boot.distanceTo(joint("foot_r")) < 1e-6)
  assert.ok(wrist.distanceTo(joint("hand_l")) < 1e-6)
  seek(0, 2.51)
  assert.ok(head.distanceTo(joint("Head")) < 1e-6)
})

test("takeoffs load the boot, the vault wrist stays planted and the scabbard seeks cleanly", () => {
  const sample = createFilm()
  const seek = (segment, t) => {
    pose(sample(segment, t, 1.6, runner.actionDurations))
    stage.updateMatrixWorld(true)
  }
  for (const [segment, local, axis, target] of [[1, 2.925, "z", 9.025], [2, 1.82, "x", 10.435]]) {
    for (const dt of [0, .01, .02]) {
      seek(segment, local + dt)
      const foot = joint("ball_l")
      assert.ok(Math.abs(foot[axis] - target) < .004)
      let sole = Infinity
      eachPoint(13, v => { if (v.distanceTo(foot) < .20) sole = Math.min(sole, v.y) })
      assert.ok(Math.abs(sole) < .011, `takeoff sole at ${sole}`)
    }
  }
  for (const t of [3.15, 3.18, 3.20]) {
    seek(1, t)
    const wrist = joint("hand_r")
    assert.ok(wrist.distanceTo(new Vector3(14.31, .91, 8.35)) < .004)
  }
  function blade() {
    seek(2, .24)
    const points = []
    eachPoint(6, v => points.push(v.clone()))
    return points
  }
  const reference = blade()
  seek(0, 1.46)
  blade().forEach((v, i) => assert.ok(v.distanceTo(reference[i]) < 1e-6))
})

test("the moving camera keeps head, boots and hands inside the frame, including portrait", () => {
  const sample = createFilm()
  for (const aspect of [16 / 9, .39]) {
    const camera = new PerspectiveCamera(50, aspect, .07, 340)
    for (const [segment, duration] of lengths.entries()) {
      for (let frame = 0; frame < duration * 30; frame++) {
        const p = sample(segment, frame / 30, aspect, runner.actionDurations)
        if (p.aerialProgress > .21) break
        pose(p)
        camera.fov = p.fov
        camera.setViewOffset(aspect, 1, -aspect * p.framing, 0, aspect, 1)
        camera.position.copy(p.camera)
        camera.lookAt(p.target)
        camera.rotateZ(p.roll)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        for (const name of ["Head", "ball_l", "ball_r", "foot_l", "foot_r", "hand_l", "hand_r"]) {
          const { x, y, z } = joint(name).project(camera)
          assert.ok(Math.abs(x) < .94 && Math.abs(y) < .83 && Math.abs(z) < 1,
            `${name} outside safe frame on ${p.shotId} at ${segment}/${frame}`)
        }
      }
    }
  }
})

test("the complete diving silhouette fits narrow phones even beyond the wrist joints", () => {
  const screen = createScreening()
  const point = new Vector3()
  const view = new Matrix4()
  for (const [w, h] of [[320, 1000], [390, 844]]) {
    const camera = new PerspectiveCamera(50, w / h, .07, 340)
    for (let i = 12; i <= 40; i++) {
      const { pose: p, rise } = screen(i / 30, w, h, runner.actionDurations, false)
      pose(p)
      stage.updateMatrixWorld(true)
      camera.fov = p.fov
      camera.setViewOffset(w, h, -w * p.framing, h * rise, w, h)
      camera.position.copy(p.camera)
      camera.lookAt(p.target)
      camera.rotateZ(p.roll)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      runner.root.traverse(mesh => {
        if (!mesh.isSkinnedMesh) return
        for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
          mesh.getVertexPosition(j, point).applyMatrix4(mesh.matrixWorld).applyMatrix4(view)
          if (Math.max(Math.abs(point.x), Math.abs(point.y)) > .96)
            assert.fail(`${mesh.name} cropped on ${w} at frame ${i}`)
        }
      })
    }
  }
})

test("contact markers follow the stride and never fire steps while crossing the gap", () => {
  const events = contacts(runner.footfalls, runner.actionDurations.run)
  const start = lengths[0] + lengths[1] + lengths[2]
  const [launch, land] = windowTimes.map(t => t + start)
  assert.ok(events.filter(e => e.sound.kind === "step").length > 15)
  assert.deepEqual(events.filter(e => e.sound.kind !== "step").map(e => e.sound.kind),
    ["takeoff", "land", "vault", "land", "mount", "takeoff", "land"])
  assert.ok(events.every(({ time }, i) => !i || time > events[i - 1].time))
  assert.deepEqual(events.filter(e => e.time >= drop.launch && e.time <= drop.landing)
    .map(e => [e.time, e.sound.kind]), [[drop.launch, "takeoff"], [drop.landing, "land"]])
  assert.equal(events.filter(e => e.time > launch && e.time < land).length, 0)
  assert.equal(events.find(e => e.time === land).sound.weight, 1)
})

function eachPoint(id, visit) {
  const mesh = runner.root.getObjectByName("Altair_Nexus321_" + id)
  const v = new Vector3()
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
    visit(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld))
}
function nearStone(v, stone, margin = 0) {
  return Math.abs(v.x - stone.x) < stone.width / 2 - margin &&
    Math.abs(v.z - stone.z) < stone.depth / 2 - margin
}

test("the skinned outfit, boots and hands clear the roof, pavement, vault, step and landing", () => {
  const screen = createScreening()
  for (const [start, stop, stone] of [
    [0, .63, stones.parapet], [1.76, 2.18, stones.parapet],
    [6.98, 7.6, stones.bench], [9.1, 9.55, stones.walk], [12.85, 13.09, stones.landing],
  ]) {
    for (let k = Math.floor(start * 60); k <= stop * 60; k++) {
      const time = k / 60
      pose(screen(time, 1440, 900, runner.actionDurations, false).pose)
      stage.updateMatrixWorld(true)
      for (const id of [2, 5, 6, 7, 9, 10, 13]) eachPoint(id, v => {
        const floor = nearStone(v, stone, .006) ? stone.height : 0
        if (v.y < floor - .006) assert.fail(`mesh ${id} below ${floor} at ${time}`)
      })
    }
  }
})

test("the robe follows subframes and returns to the identical folds after a seek", () => {
  const screen = createScreening()
  const mesh = runner.root.getObjectByName("Altair_Nexus321_2")
  const clothFrame = t => {
    pose(screen(t, 390, 844, runner.actionDurations, false).pose)
    return mesh.geometry.attributes.position.array.slice()
  }
  const saved = clothFrame(7.432)
  assert.notDeepEqual(clothFrame(7.436), saved)
  clothFrame(12.08)
  clothFrame(2)
  assert.deepEqual(clothFrame(7.432), saved)
  assert.equal(cloth.curves.length, cloth.frames * cloth.count * 6)
  for (let i = 0; i < cloth.curves.length; i += 6) {
    const length = Math.hypot(...cloth.curves.subarray(i + 3, i + 6))
    assert.ok(Math.abs(length - 1) < .00001)
  }
})

test("chapter pauses compose the same stride on both sides of the cut and leave the column clear", () => {
  const screen = createScreening()
  for (const [w,h] of [[1440,900], [1024,768], [820,1180], [390,844], [330,900]]) {
    const camera = new PerspectiveCamera(50, w / h, .07, 340)
    for (const mark of readingMarks.slice(1,4)) {
      for (let i = -48; i <= 48; i++) {
        const t = mark + i / 60
        const {pose:p, rise} = screen(t,w,h,runner.actionDurations,false)
        pose(p)
        if (i === 0) {
          assert.equal(p.motionBlur, 0)
          assert.equal(p.action, mark === readingMarks[1] ? "run" :
            mark === readingMarks[2] ? "vault" : "ninjaStart")
        }
        camera.fov = p.fov
        camera.setViewOffset(w, h, -w * p.framing, h * rise, w, h)
        camera.position.copy(p.camera)
        camera.lookAt(p.target)
        camera.rotateZ(p.roll)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        for (const name of ["Head","ball_l","ball_r","foot_l","foot_r","hand_l","hand_r"]) {
          const v = joint(name).project(camera)
          assert.ok(Math.abs(v.x) < .91 && Math.abs(v.y) < .84, `${name} cropped at ${t} on ${w}`)
          if (w > 800 && i === 0) assert.ok(v.x > .04)
        }
      }
    }
  }
})

test("the robe stays outside both legs throughout the baked animation", () => {
  assert.ok(loosePanels.size > 180)
  const screen = createScreening()
  const inverse = new Matrix4()
  const rig = runner.root.getObjectByName("Rig")
  const point = new Vector3(), closest = new Vector3()
  const legs = ["l","r"].flatMap(side => [
    ["thigh","calf",.105], ["calf","foot",.087], ["foot","ball",.075],
  ].map(([a,b,r]) => ({
    a: a + "_" + side, b: b + "_" + side, radius: r, axis: new Line3(),
  })))
  for (let frame = 0; frame < cloth.frames; frame++) {
    const t = frame / cloth.hz
    pose(screen(t, 1440, 900, runner.actionDurations, false).pose)
    rig.updateWorldMatrix(true, false)
    inverse.copy(rig.matrixWorld).invert()
    for (const {a,b,axis} of legs) axis.set(joint(a).applyMatrix4(inverse), joint(b).applyMatrix4(inverse))
    for (const id of loosePanels) {
      point.fromArray(cloth.curves, 6 * (frame * cloth.count + id))
      for (const {a,axis,radius} of legs) {
        axis.closestPointToPoint(point, true, closest)
        if (closest.distanceTo(point) < radius - .003)
          assert.fail(`robe guide ${id} intersects ${a} at ${t} seconds`)
      }
    }
  }
})
