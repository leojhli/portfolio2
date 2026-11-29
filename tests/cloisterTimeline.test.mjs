import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"

let server,
  CloisterTimeline,
  CLOISTER_SEGMENT_DURATIONS,
  CLOISTER_MAX_FRAME_DELTA
before(async () => {
  server = await createServer({
    server: { middlewareMode: true },
    logLevel: "silent",
  })
  ;({ CloisterTimeline, CLOISTER_SEGMENT_DURATIONS, CLOISTER_MAX_FRAME_DELTA } =
    await server.ssrLoadModule("/src/three/cloisterTimeline.ts"))
})
after(async () => server?.close())

const near = (actual, expected) =>
  assert.ok(
    Math.abs(actual - expected) < 1e-8,
    `${actual} should equal ${expected}`,
  )
const play = (timeline, seconds, fps = 60) => {
  const completions = []
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const completed = timeline.advance(1 / fps)
    if (completed !== null) completions.push(completed)
  }
  return completions
}

test("each shot completes once at its authored endpoint without advancing into a reading pause", () => {
  const timeline = new CloisterTimeline()
  assert.deepEqual(timeline.sample(), {
    segment: 0,
    time: 0,
    progress: 0,
    completed: false,
  })
  assert.equal(timeline.advance(0.05), null)
  assert.equal(timeline.time, 0, "loading does not spend cinematic time")
  for (const [segment, duration] of CLOISTER_SEGMENT_DURATIONS.entries()) {
    timeline.configure("playing", segment, 0)
    assert.deepEqual(play(timeline, duration + 1), [segment])
    assert.deepEqual(timeline.sample(), {
      segment,
      time: duration,
      progress: 1,
      completed: true,
    })
    timeline.configure("playing", segment, 0)
    assert.deepEqual(
      play(timeline, 1),
      [],
      "repeated configuration cannot re-emit completion",
    )
    timeline.configure("reading", segment, 0)
    assert.deepEqual(play(timeline, 10), [])
  }
})

test("pause, loading and fallback freeze the shot and repeated playing configuration preserves progress", () => {
  const timeline = new CloisterTimeline()
  timeline.configure("playing", 1, 0)
  for (let i = 0; i < 30; i++) {
    timeline.configure("playing", 1, 0)
    timeline.advance(1 / 30)
  }
  near(timeline.time, 1)
  const held = timeline.sample()
  for (const phase of ["paused", "loading", "fallback"]) {
    timeline.configure(phase, 1, 0)
    assert.deepEqual(play(timeline, 20), [])
    assert.deepEqual(timeline.sample(), held)
  }
  timeline.configure("playing", 1, 0)
  assert.deepEqual(play(timeline, 8), [1])
  assert.equal(timeline.time, CLOISTER_SEGMENT_DURATIONS[1])
})

test("direct chapter selection seeks the reading pose without leaking a prior shot completion", () => {
  const timeline = new CloisterTimeline()
  timeline.configure("playing", 0, 0)
  play(timeline, CLOISTER_SEGMENT_DURATIONS[0] - .05)
  timeline.configure("reading", 2, 0)
  assert.deepEqual(timeline.sample(), {
    segment: 2,
    time: CLOISTER_SEGMENT_DURATIONS[2],
    progress: 1,
    completed: true,
  })
  timeline.configure("playing", 2, 0)
  assert.equal(
    timeline.advance(0.05),
    null,
    "a seek is never a playback completion",
  )
  timeline.configure("playing", 3, 0)
  assert.equal(timeline.time, 0)
  assert.deepEqual(play(timeline, 12), [3])
  timeline.configure("aerial", 3, 1)
  assert.deepEqual(timeline.sample(), {
    segment: 3,
    time: CLOISTER_SEGMENT_DURATIONS[3],
    progress: 1,
    completed: true,
  })
  assert.deepEqual(play(timeline, 20), [])
})

test("replay revision resets the same shot and permits exactly one fresh completion", () => {
  const timeline = new CloisterTimeline()
  timeline.configure("playing", 0, 0)
  assert.deepEqual(play(timeline, 8), [0])
  timeline.configure("playing", 0, 1)
  assert.equal(timeline.time, 0)
  assert.equal(timeline.sample().completed, false)
  assert.deepEqual(play(timeline, 8), [0])
  timeline.configure("playing", 0, 1)
  assert.equal(timeline.advance(0.05), null)
})

test("frame-rate variations are deterministic and a background gap cannot consume an entire shot", () => {
  for (const fps of [30, 60, 120]) {
    const timeline = new CloisterTimeline()
    timeline.configure("playing", 2, 0)
    const half = CLOISTER_SEGMENT_DURATIONS[2] / 2
    assert.deepEqual(play(timeline, half, fps), [])
    near(timeline.time, half)
    assert.deepEqual(play(timeline, half + 1, fps), [2])
    assert.equal(timeline.time, CLOISTER_SEGMENT_DURATIONS[2])
  }
  const timeline = new CloisterTimeline()
  timeline.configure("playing", 0, 0)
  assert.equal(timeline.advance(3600), null)
  assert.equal(timeline.time, CLOISTER_MAX_FRAME_DELTA)
  const before = timeline.sample()
  for (const dt of [NaN, Infinity, -Infinity, -2, 0]) {
    assert.equal(timeline.advance(dt), null)
    assert.deepEqual(timeline.sample(), before)
  }
})

test("disposing mid-shot is inert even after replay or a pending completion frame", () => {
  const timeline = new CloisterTimeline()
  timeline.configure("playing", 0, 0)
  play(timeline, CLOISTER_SEGMENT_DURATIONS[0] - .05)
  const before = timeline.sample()
  timeline.dispose()
  timeline.dispose()
  assert.equal(timeline.advance(0.05), null)
  timeline.configure("playing", 0, 1)
  timeline.configure("reading", 2, 1)
  assert.deepEqual(play(timeline, 15), [])
  assert.deepEqual(timeline.sample(), before)
})

test("eased playback gathers speed, then glides into each stop and still arrives", async () => {
  const { easedStep, CLOISTER_EASE_IN, CLOISTER_EASE_OUT } = await server.ssrLoadModule("/src/three/cloisterTimeline.ts")
  const dt = 1 / 60
  assert.ok(easedStep(dt, 0, 3, 0) < dt * 0.25, "starts slowly")
  assert.equal(easedStep(dt, 1, 3, CLOISTER_EASE_IN + 0.1), dt, "full speed in the middle")
  assert.equal(easedStep(0, 1, 3, 1), 0)
  for (const duration of CLOISTER_SEGMENT_DURATIONS) {
    const timeline = new CloisterTimeline()
    timeline.configure("playing", CLOISTER_SEGMENT_DURATIONS.indexOf(duration), 0)
    let real = 0,
      last = Infinity,
      done = null
    while (done === null && real < duration + 2) {
      const before = timeline.time
      done = timeline.advance(easedStep(dt, timeline.time, duration, real))
      real += dt
      if (duration - before < CLOISTER_EASE_OUT * 0.9) {
        const speed = (timeline.time - before) / dt
        assert.ok(speed <= last + 1e-9, "never speeds up while stopping")
        last = speed
      }
    }
    assert.notEqual(done, null, `segment of ${duration}s completes`)
    assert.ok(real < duration + 0.8, "the glide adds well under a second")
    assert.ok(last < 0.3, "arrives nearly at rest")
  }
})
