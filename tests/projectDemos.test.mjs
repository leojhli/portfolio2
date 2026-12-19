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
    for (const src of [preview.src, preview.darkSrc].filter(Boolean)) {
      const video = statSync(`public${src}`)
      assert.ok(video.size < 4_000_000, `${src} is ${video.size} bytes`)
    }
    for (const poster of [preview.poster, preview.darkPoster].filter(Boolean))
      assert.ok(statSync(`public${poster}`).size < 150_000, `${poster} is too big`)
  }
})

test("the film (always dark) plays the same clip as the Quickview hover in dark mode", () => {
  for (const item of content.getContent().projects) {
    assert.equal(item.video, item.preview.darkSrc ?? item.preview.src, `${item.id} film clip differs from its hover clip`)
  }
})
