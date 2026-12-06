import assert from "node:assert/strict"
import { before, after, test } from "node:test"
import { createServer } from "vite"

let server, scramble
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  scramble = await server.ssrLoadModule("/src/effects/scramble.ts")
})
after(async () => server?.close())

const pace = { lead: 100, step: 50 }
const text = (cells) => cells.map((cell) => cell.char).join("")

test("characters settle one by one from the left, and spaces never scramble", () => {
  assert.deepEqual(scramble.settleTimes("Leo Li", pace), [100, 150, 200, 0, 250, 300])
  assert.equal(scramble.scrambleDuration("Leo Li", pace), 300)
  const frame = scramble.scrambleFrame("Leo Li", 160, pace, () => 0.5)
  assert.deepEqual(frame.map((cell) => cell.settled), [true, true, false, true, false, false])
  assert.equal(text(frame).slice(0, 2), "Le")
  assert.equal(frame[3].char, " ")
})

test("the finished frame is the real text", () => {
  assert.equal(text(scramble.scrambleFrame("Leo Li", 300, pace)), "Leo Li")
  assert.equal(text(scramble.scrambleFrame("李嘉和", 200, pace)), "李嘉和")
})

test("unsettled glyphs come from the target's script and never show the answer early", () => {
  for (let i = 0; i < 50; i++) {
    const r = i / 50
    const han = scramble.scrambleFrame("李嘉和", 0, pace, () => r)
    han.forEach((cell, index) => {
      assert.ok(scramble.HAN_GLYPHS.includes(cell.char))
      assert.notEqual(cell.char, "李嘉和"[index])
    })
    const latin = scramble.scrambleFrame("Leo Li", 0, pace, () => r)
    latin.forEach((cell, index) => {
      if ("Leo Li"[index] === " ") return
      assert.ok(scramble.LATIN_GLYPHS.includes(cell.char))
      assert.notEqual(cell.char, "Leo Li"[index])
    })
  }
})
