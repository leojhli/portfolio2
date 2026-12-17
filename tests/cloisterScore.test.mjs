import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { after, before, test } from "node:test"
import { createServer } from "vite"

let server, createScore, createFoley, music, marks
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  ;({ createScore } = await server.ssrLoadModule("/src/effects/cloisterScore.ts"))
  ;({ createFoley } = await server.ssrLoadModule("/src/effects/cloisterFoley.ts"))
  const { getContent } = await server.ssrLoadModule("/src/content/data.ts")
  music = getContent().profile.music
  marks = (await server.ssrLoadModule("/src/three/cloisterFilm.ts")).screenMarks
})
after(async () => server?.close())

function mix() {
  const sources = []
  const c = {
    currentTime: 0,
    createBufferSource() {
      const voice = {
        connect() {}, disconnect() {},
        start(at, offset) { this.startTime = at; this.offset = offset },
        stop(at = c.currentTime) { this.endTime = at },
      }
      sources.push(voice)
      return voice
    },
    createGain() {
      return {
        gain: { value: 0, setTargetAtTime(value) { this.value = value } },
        connect() {}, disconnect() {},
      }
    },
  }
  const score = createScore(c, {}, { duration: 18.5 }, { duration: 24 })
  return { c, sources, score }
}

test("the film ships separate action, reading and foley recordings", async () => {
  assert.notEqual(music.action, music.reading)
  for (const url of [music.action, music.reading, music.foley]) {
    const file = await readFile(new URL("../public" + url, import.meta.url))
    assert.equal(file.toString("ascii", 0, 3), "ID3")
    assert.ok(file.length > 100000 && file.length < 750000)
  }
})

test("only the strings loop during a long stop, and the next cut resumes at its own beat", () => {
  const { c, sources, score } = mix()
  const room = sources[0]
  assert.equal(room.loop, true)
  for (let segment = 0; segment < 4; segment++) {
    for (let i = 0; i / 60 < marks[segment + 1] - marks[segment]; i++) {
      c.currentTime += 1 / 60
      score.follow(marks[segment] + i / 60)
    }
    assert.equal(sources.length, segment + 2)
    const phrase = sources.at(-1)
    assert.ok(Math.abs(phrase.offset - marks[segment]) < .05)
    score.hold()
    assert.ok(phrase.endTime > c.currentTime && phrase.endTime < c.currentTime + .4)
    c.currentTime += 120
    assert.equal(room.endTime, undefined)
  }
  score.dispose()
  assert.equal(room.endTime, c.currentTime)
})

test("late decode, pauses, stalls and replay rejoin the film without stacking chase tracks", () => {
  const { c, sources, score } = mix()
  c.currentTime = 2
  score.follow(1.9)
  c.currentTime += .08
  score.follow(1.94)
  assert.equal(sources.length, 2)
  assert.ok(Math.abs(sources[1].offset - 1.9) < .05)
  c.currentTime += 4
  score.follow(2)
  assert.ok(sources[1].endTime < c.currentTime + .1)
  score.hold()
  score.hold()
  c.currentTime += 9
  score.follow(2)
  assert.ok(Math.abs(sources[3].offset - 2) < .05)
  score.follow(0)
  assert.equal(sources[4].offset, 0)
  assert.ok(sources[3].endTime < c.currentTime + .1)
  score.dispose()
  assert.ok(sources.every(s => s.endTime !== undefined))
})

test("foley follows the stride, dive and landing, then settles at a chapter", () => {
  const hits = []
  const node = { connect(next) { return next }, disconnect() {} }
  const param = () => ({ value: 0, setTargetAtTime(n) { this.value = n } })
  const context = {
    currentTime: 0,
    createGain: () => ({ ...node, gain: param() }),
    createStereoPanner: () => ({ ...node, pan: param() }),
    createBufferSource() {
      return {
        ...node, playbackRate: param(),
        connect(level) {
          this.level = level.gain
          return { connect: stereo => { this.pan = stereo.pan; return stereo } }
        },
        start(at, offset) { this.offset = offset; hits.push(this) },
        stop() { this.stopped = true },
      }
    },
  }
  const fx = createFoley(context, {}, {})
  const wind = hits[0]
  assert.deepEqual([wind.loopStart, wind.loopEnd], [8, 13])
  fx.contact({ kind: "step", side: 0 })
  fx.contact({ kind: "step", side: 1 })
  assert.ok(hits[1].pan.value < 0 && hits.at(-1).pan.value > 0)
  assert.notEqual(hits[1].offset, hits.at(-1).offset)
  const air = dive => fx.move({ kind: "air", screenTime: 1 + dive, dive, level: 1, bank: 0 })
  air(0)
  const opening = wind.level.value
  air(.95)
  assert.ok(wind.level.value > 4 * opening)
  fx.contact({ kind: "land", weight: 1 })
  assert.equal(hits.at(-2).offset, 2.414)
  fx.hold()
  assert.ok(wind.level.value < .01)
  fx.dispose()
  assert.ok(wind.stopped)
})
