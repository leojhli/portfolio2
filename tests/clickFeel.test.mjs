import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import { JSDOM } from "jsdom"
import React, { act } from "react"
import { createRoot } from "react-dom/client"

let server, sounds, ClickSounds, Cursor

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  sounds = await server.ssrLoadModule("/src/effects/clickSounds.ts")
  ClickSounds = (await server.ssrLoadModule("/src/components/ClickSounds.tsx")).default
  Cursor = (await server.ssrLoadModule("/src/components/Cursor.tsx")).default
})
after(async () => server?.close())

// A stand-in AudioContext that counts the voices it is asked to start.
function fakeContext() {
  const node = () => {
    const n = {
      connect: (next) => next ?? n,
      disconnect() {},
      frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      Q: { value: 0 },
      gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      start: () => ctx.started++,
      stop() {},
    }
    return n
  }
  const ctx = {
    started: 0,
    state: "running",
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    createGain: node,
    createOscillator: node,
    createBiquadFilter: node,
    createBufferSource: node,
    createBuffer: (_c, length) => ({ getChannelData: () => new Float32Array(length) }),
    resume: async () => {},
    close: async () => {},
  }
  return ctx
}

test("a press and a release each start a short burst of voices", () => {
  const ctx = fakeContext()
  const engine = sounds.createClickSounds(() => ctx, () => 0.5)
  engine.play("press")
  const pressed = ctx.started
  assert.ok(pressed >= 2, "press layers a transient and a body")
  ctx.currentTime = 0.1
  engine.play("release")
  assert.ok(ctx.started > pressed, "release adds its own tick")
})

test("muted, nothing plays; and a drummed press is not doubled", () => {
  const ctx = fakeContext()
  const engine = sounds.createClickSounds(() => ctx, () => 0.5)
  engine.play("press")
  const once = ctx.started
  engine.play("press")
  assert.equal(ctx.started, once, "two presses 0 ms apart play once")
  engine.setEnabled(false)
  ctx.currentTime = 1
  engine.play("press")
  engine.play("release")
  assert.equal(ctx.started, once)
})

function page(html, { fine = true } = {}) {
  const dom = new JSDOM(`<!doctype html><body>${html}<div id="root"></div></body>`, { url: "http://localhost/" })
  const w = dom.window
  for (const name of ["window", "document", "HTMLElement", "Element", "Node", "Event", "MouseEvent", "localStorage"])
    globalThis[name] = name === "window" ? w : w[name]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  w.matchMedia = (q) => ({ matches: fine && q.includes("pointer: fine") })
  globalThis.requestAnimationFrame = () => 1
  globalThis.cancelAnimationFrame = () => {}
  const root = createRoot(w.document.getElementById("root"))
  return { w, root }
}

test("only pressable things count, and disabled ones do not", () => {
  const { w } = page('<button id="b">Go</button><button id="d" disabled>No</button><p id="t">Text <a id="a" href="/x">link</a></p>')
  const d = w.document
  assert.equal(sounds.pressable(d.getElementById("b")), d.getElementById("b"))
  assert.equal(sounds.pressable(d.getElementById("a")), d.getElementById("a"))
  assert.equal(sounds.pressable(d.getElementById("d")), null)
  assert.equal(sounds.pressable(d.getElementById("t")), null)
})

test("the speaker toggle remembers being muted", async () => {
  const { w, root } = page("")
  await act(async () => root.render(React.createElement(ClickSounds)))
  const button = w.document.querySelector(".rs-sound")
  assert.equal(button.getAttribute("aria-pressed"), "true")
  await act(async () => button.click())
  assert.equal(button.getAttribute("aria-pressed"), "false")
  assert.equal(w.localStorage.getItem("pf.clicks"), "off")
  await act(async () => root.unmount())
})

test("the cursor draws only for a mouse, and swells over buttons", async () => {
  const touch = page("", { fine: false })
  await act(async () => touch.root.render(React.createElement(Cursor)))
  assert.equal(touch.w.document.querySelector(".cx"), null, "touch screens keep their own")
  assert.equal(touch.w.document.documentElement.dataset.cursor, undefined)
  await act(async () => touch.root.unmount())

  const { w, root } = page('<button id="b">Go</button><p id="t">Words</p>')
  await act(async () => root.render(React.createElement(Cursor)))
  const cx = w.document.querySelector(".cx")
  assert.ok(cx)
  assert.equal(w.document.documentElement.dataset.cursor, "custom")
  const over = (id) => {
    const e = new w.Event("pointerover", { bubbles: true })
    e.pointerType = "mouse"
    w.document.getElementById(id).dispatchEvent(e)
  }
  over("b")
  assert.equal(cx.dataset.mode, "press")
  over("t")
  assert.equal(cx.dataset.mode, "text")
  await act(async () => root.unmount())
  assert.equal(w.document.documentElement.dataset.cursor, undefined, "the system cursor comes back")
})

test("a queued cursor frame is harmless after leaving Quickview", async () => {
  const { w, root } = page("")
  let draw
  globalThis.requestAnimationFrame = (callback) => {
    draw = callback
    return 1
  }
  await act(async () => root.render(React.createElement(Cursor)))
  w.document.dispatchEvent(new w.MouseEvent("pointermove", { clientX: 30, clientY: 10 }))
  await act(async () => root.unmount())
  assert.equal(typeof draw, "function")
  assert.doesNotThrow(() => draw(16))
})

test("a tap on empty space has its own lighter sound", () => {
  const ctx = fakeContext()
  const engine = sounds.createClickSounds(() => ctx, () => 0.5)
  engine.play("tap")
  const tapped = ctx.started
  assert.ok(tapped >= 3, "tap layers a droplet, a thud and an edge")
  engine.play("tap")
  assert.equal(ctx.started, tapped, "two taps 0 ms apart play once")
})

test("clicks on text and empty space tap; typing fields stay quiet", async () => {
  const { w, root } = page('<p id="t">Words</p><input id="i" /><button id="b">Go</button>')
  const ctx = fakeContext()
  w.AudioContext = function () { return ctx }
  globalThis.AudioContext = w.AudioContext
  Object.defineProperty(w.document.documentElement, "clientWidth", { value: 1000 })
  await act(async () => root.render(React.createElement(ClickSounds)))
  const press = (id) => {
    const e = new w.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 10, clientY: 10 })
    ;(id ? w.document.getElementById(id) : w.document.body).dispatchEvent(e)
    w.document.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }))
  }
  press("t")
  const afterText = ctx.started
  assert.ok(afterText > 0, "text taps")
  ctx.currentTime += 1
  press("i")
  assert.equal(ctx.started, afterText, "an input stays quiet")
  ctx.currentTime += 1
  press(null)
  assert.ok(ctx.started > afterText, "empty space taps")
  await act(async () => root.unmount())
  delete globalThis.AudioContext
})
