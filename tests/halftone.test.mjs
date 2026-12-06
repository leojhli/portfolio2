import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"

let server, h
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  h = await server.ssrLoadModule("/src/effects/halftone.ts")
})
after(async () => server?.close())

test("coverRect crops like object-fit: cover, honouring the focus", () => {
  // A portrait 640 × 896 still in a 4:3 box keeps the full width.
  assert.deepEqual(h.coverRect(640, 896, 4 / 3), { x: 0, y: (896 - 480) / 2, w: 640, h: 480 })
  assert.equal(h.coverRect(640, 896, 4 / 3, [0.5, 0]).y, 0)
  // A wide still in a square box keeps the full height.
  assert.deepEqual(h.coverRect(400, 100, 1, [1, 0.5]), { x: 300, y: 0, w: 100, h: 100 })
})

const pixels = (tones) => tones.flatMap((v) => [v, v, v, 255])

test("halftone draws what stands out from the dominant tone", () => {
  // Mostly white: the dark cell gets the biggest dot, the white cells none.
  const light = h.halftone(pixels([255, 255, 0, 128]), 2, 2, 10)
  assert.deepEqual(light.map((d) => [d.x, d.y]), [[5, 15], [15, 15]])
  assert.equal(light[0].size, 1)
  // Mostly black: now the light cell is drawn.
  const dark = h.halftone(pixels([0, 0, 0, 255]), 2, 2, 10)
  assert.equal(dark.length, 1)
  assert.deepEqual([dark[0].x, dark[0].y, dark[0].size], [15, 15, 1])
  // A flat picture has nothing to draw.
  assert.equal(h.halftone(pixels([90, 90, 90, 90]), 2, 2, 10).length, 0)
})

test("revealAt is sharp inside the edge, dots outside, and graded across it", () => {
  assert.equal(h.revealAt(0, 100, 20), 1)
  assert.equal(h.revealAt(90, 100, 20), 0.5)
  assert.equal(h.revealAt(120, 100, 20), 0)
  assert.equal(h.revealAt(50, 100, 0), 1)
  assert.equal(h.farthestCorner(0, 0, 3, 4), 5)
  assert.equal(h.farthestCorner(2, 1, 3, 4), Math.hypot(2, 3))
})
