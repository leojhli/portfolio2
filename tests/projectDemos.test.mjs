import assert from "node:assert/strict"
import { statSync } from "node:fs"
import { before, after, test } from "node:test"
import { createServer } from "vite"

let server, content
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  content = await server.ssrLoadModule("/src/content/data.ts")
})
after(async () => server?.close())

test("every project has a light and a dark loop with posters, and they stay small", () => {
  for (const item of content.getContent().projects) {
    const clip = item.demoClip
    assert.ok(clip, `${item.id} has no demo clip`)
    assert.ok(clip.label, `${item.id} needs a label for screen readers`)
    for (const theme of ["light", "dark"]) {
      const video = statSync(`public${clip.base}-${theme}.mp4`)
      const poster = statSync(`public${clip.base}-${theme}.webp`)
      assert.ok(video.size < 250_000, `${clip.base}-${theme}.mp4 is ${video.size} bytes`)
      assert.ok(poster.size < 40_000, `${clip.base}-${theme}.webp is ${poster.size} bytes`)
    }
  }
})
