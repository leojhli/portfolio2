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

test("every project has a hover clip that exists and stays light enough to loop", () => {
  for (const item of content.getContent().projects) {
    const preview = item.preview
    assert.ok(preview, `${item.id} has no preview`)
    assert.ok(["video", "demo", "ascii"].includes(preview.kind), `${item.id} preview is ${preview.kind}`)
    const video = statSync(`public${preview.src}`)
    assert.ok(video.size < 4_000_000, `${preview.src} is ${video.size} bytes`)
    if (preview.poster) assert.ok(statSync(`public${preview.poster}`).size < 150_000, `${preview.poster} is too big`)
  }
})

test("the film plays the same clip as the Quickview hover", () => {
  for (const item of content.getContent().projects) {
    assert.equal(item.video, item.preview.src, `${item.id} film clip differs from its hover clip`)
  }
})
