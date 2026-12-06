import assert from "node:assert/strict"
import { before, after, test } from "node:test"
import { createServer } from "vite"

let server, figures, content
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  figures = await server.ssrLoadModule("/src/effects/projectFigures.ts")
  content = await server.ssrLoadModule("/src/content/data.ts")
})
after(async () => server?.close())

test("every listed project has a figure with a caption and a lit part", () => {
  for (const item of content.getContent().projects) {
    const figure = figures.figureFor(item.id)
    assert.ok(figure, `no figure for ${item.id}`)
    assert.ok(figure.caption.length > 0)
    assert.ok(figure.points.some((pt) => pt.hot), `${item.id} has nothing in its accent`)
    assert.ok(figure.points.length < 4000, `${item.id} is too heavy to draw each frame`)
  }
  assert.equal(figures.figureFor("not-a-project"), null)
})

test("figures are the same on every visit and stay inside their box", () => {
  for (const item of content.getContent().projects) {
    const a = figures.figureFor(item.id)
    for (const pt of a.points) for (const v of [pt.x, pt.y, pt.z]) assert.ok(Math.abs(v) <= 1.2)
    // Dragging can turn a figure to any angle; it must never leave its canvas.
    for (let yaw = -Math.PI; yaw < Math.PI; yaw += 0.1) {
      for (const d of figures.project(a.points, yaw, 0.42, 200, 160)) {
        assert.ok(d.sx >= -2 && d.sx <= 202 && d.sy >= -2 && d.sy <= 162, `${item.id} spills out`)
      }
    }
  }
  const r1 = figures.seeded(3)
  const r2 = figures.seeded(3)
  assert.deepEqual([r1(), r1(), r1()], [r2(), r2(), r2()])
})

test("projection draws far dots first so near ones sit on top", () => {
  const dots = figures.project([{ x: 0, y: 0, z: -1, hot: false }, { x: 0, y: 0, z: 1, hot: true }], 0, 0, 100, 100)
  assert.ok(dots[0].depth > dots[1].depth)
})
