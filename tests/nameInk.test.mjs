import assert from "node:assert/strict"
import { before, after, test } from "node:test"
import { createServer } from "vite"

let server, ink, strokes
before(async () => {
  server = await createServer({
    server: { middlewareMode: true },
    logLevel: "silent",
  })
  ink = await server.ssrLoadModule("/src/effects/nameInk.ts")
  strokes = await server.ssrLoadModule("/src/content/nameStrokes.ts")
})
after(async () => server?.close())

// Direction of a stroke from its first to last median point, with y pointing up.
const heading = (median) => {
  const [x0, y0] = median[0]
  const [x1, y1] = median.at(-1)
  return (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
}
const kind = (median) => {
  const a = heading(median)
  if (Math.abs(a) < 15) return "一" // across, left to right
  if (a < -65 && a > -115) return "丨" // down
  if (a <= -115) return "丿" // down and to the left
  return "丶" // down and to the right (dots, turns and hooks start this way)
}

test("李嘉和 keep standard stroke counts and order", () => {
  const [li, jia, he] = strokes.chineseCharacters
  for (const c of [li, jia, he])
    assert.equal(c.strokes.length, c.medians.length)
  assert.equal(li.strokes.length, 7)
  assert.equal(jia.strokes.length, 14)
  assert.equal(he.strokes.length, 8)
  // 木 then 子: horizontal, vertical, left sweep, dot, ... final horizontal.
  assert.deepEqual(li.medians.slice(0, 4).map(kind), ["一", "丨", "丿", "丶"])
  assert.equal(kind(li.medians[6]), "一")
  // 士 starts 嘉: horizontal, vertical, horizontal.
  assert.deepEqual(jia.medians.slice(0, 3).map(kind), ["一", "丨", "一"])
  // 禾 then 口: left sweep, horizontal, vertical, left sweep, dot.
  assert.deepEqual(he.medians.slice(0, 5).map(kind), [
    "丿",
    "一",
    "丨",
    "丿",
    "丶",
  ])
})

test("ink timeline paces strokes by length, lifts between them, and rests between characters", () => {
  const pace = { speed: 1, minimum: 50, lift: 10, rest: 100 }
  const { strokes: s, total } = ink.inkTimeline([[200, 20], [300]], pace)
  assert.deepEqual(s, [
    { start: 0, end: 200, group: 0 },
    { start: 210, end: 260, group: 0 },
    { start: 360, end: 660, group: 1 },
  ])
  assert.equal(total, 660)
})

test("stroke progress is clamped and eased, and medians measure their length", () => {
  const stroke = { start: 100, end: 200, group: 0 }
  assert.equal(ink.strokeProgress(stroke, 50), 0)
  assert.equal(ink.strokeProgress(stroke, 150), 0.5)
  assert.equal(ink.strokeProgress(stroke, 250), 1)
  assert.ok(ink.strokeProgress(stroke, 120) < 0.2)
  assert.equal(
    ink.medianLength([
      [0, 0],
      [3, 4],
      [3, 10],
    ]),
    11,
  )
})

test("the whole Chinese name is written in a few seconds", () => {
  const timing = ink.inkTimeline(
    strokes.chineseCharacters.map((c) => c.medians.map(ink.medianLength)),
    ink.chinesePace,
  )
  assert.equal(timing.strokes.length, 29)
  assert.ok(
    timing.total > 3000 && timing.total < 6000,
    `took ${timing.total}ms`,
  )
})

test("a cut is hot while engraved and cools afterwards", () => {
  const stroke = { start: 100, end: 200, group: 0 }
  assert.equal(ink.strokeHeat(stroke, 50, 400), 0)
  assert.equal(ink.strokeHeat(stroke, 150, 400), 1)
  assert.equal(ink.strokeHeat(stroke, 400, 400), 0.5)
  assert.equal(ink.strokeHeat(stroke, 900, 400), 0)
})
