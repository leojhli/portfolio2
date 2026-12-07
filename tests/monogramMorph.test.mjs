import assert from "node:assert/strict"
import { before, after, test } from "node:test"
import { createServer } from "vite"

let server, morph, mono
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  morph = await server.ssrLoadModule("/src/effects/monogramMorph.ts")
  mono = await server.ssrLoadModule("/src/content/monogram.ts")
})
after(async () => server?.close())

const nums = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number)

test("at rest the logo is exactly 李", () => {
  const f = morph.morphFrame(0)
  assert.equal(f.viewBox, mono.monogramViewBox)
  for (const part of mono.monogramParts) {
    const drawn = f.parts.find((p) => p.id === part.id)
    assert.deepEqual(nums(drawn.d), nums(part.d))
    assert.equal(drawn.opacity, 1)
  }
})

test("unfolded, the letters spread into a wider word and the spare stroke is gone", () => {
  const f = morph.morphFrame(1)
  const width = Number(f.viewBox.split(" ")[2])
  assert.ok(width > 2 * Number(mono.monogramViewBox.split(" ")[2]))
  assert.equal(f.parts.find((p) => p.id === "right-leg").opacity, 0)
  const letters = f.parts.filter((p) => p.id !== "right-leg")
  assert.equal(letters.length, 6)
  for (const p of letters) assert.ok(nums(p.d).every((n) => Number.isFinite(n)))
})
