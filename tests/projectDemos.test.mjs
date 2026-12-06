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

test("every project has a demo clip and poster that exist and stay light", () => {
  for (const item of content.getContent().projects) {
    const clip = item.demoClip
    assert.ok(clip, `${item.id} has no demo clip`)
    assert.ok(clip.label && clip.caption, `${item.id} needs a label and caption`)
    const video = statSync(`public${clip.src}`)
    const poster = statSync(`public${clip.poster}`)
    assert.ok(video.size < 600_000, `${clip.src} is ${video.size} bytes`)
    assert.ok(poster.size < 80_000, `${clip.poster} is ${poster.size} bytes`)
  }
})
