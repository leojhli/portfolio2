import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import { JSDOM } from "jsdom"
import React, { act } from "react"
import { createRoot } from "react-dom/client"

let server, Turntable

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  Turntable = (await server.ssrLoadModule("/src/components/Turntable.tsx")).default
})
after(async () => server?.close())

// The record player on its own, with a stand-in for Spotify's embed API and
// animation frames that only advance when the test says so.
async function mount({ reduced = false, spotifyFails = false } = {}) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://localhost/" })
  const w = dom.window
  for (const name of ["window", "document", "HTMLElement", "Element", "Node", "Event", "MouseEvent"])
    globalThis[name] = name === "window" ? w : w[name]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  w.matchMedia = () => ({ matches: reduced })
  // jsdom counts its page as a background tab; this one is in view.
  Object.defineProperty(w.document, "hidden", { value: false })
  let frames = []
  let now = 0
  globalThis.requestAnimationFrame = (callback) => frames.push(callback)
  globalThis.cancelAnimationFrame = () => {}
  const opened = []
  w.open = (url) => opened.push(url)

  const calls = []
  const listeners = {}
  const controller = {
    addListener: (event, listener) => (listeners[event] ??= []).push(listener),
    play: () => calls.push("play"),
    pause: () => calls.push("pause"),
    resume: () => calls.push("resume"),
    destroy: () => calls.push("destroy"),
  }
  const created = []
  w.__spotifyApi = spotifyFails
    ? Promise.reject(new Error("blocked"))
    : Promise.resolve({
        createController(element, options, ready) {
          created.push(options)
          ready(controller)
          queueMicrotask(() => listeners.ready?.forEach((l) => l({ data: {} })))
        },
      })
  w.__spotifyApi.catch(() => {})
  const emit = (data) =>
    act(async () => listeners.playback_update?.forEach((l) => l({ data: { isBuffering: false, duration: 200000, position: 0, ...data } })))

  const root = createRoot(w.document.getElementById("root"))
  await act(async () => root.render(React.createElement(Turntable)))
  const deck = () => w.document.querySelector("button.tt")
  return {
    w,
    deck,
    calls,
    created,
    opened,
    emit,
    press: () => act(async () => deck().dispatchEvent(new w.MouseEvent("click", { bubbles: true }))),
    // Runs the given number of animation frames, 1/60 s apart.
    async frames(count) {
      for (let i = 0; i < count && frames.length; i++) {
        const due = frames
        frames = []
        now += 1000 / 60
        await act(async () => due.forEach((callback) => callback(now)))
      }
    },
    unmount: () => act(async () => root.unmount()),
  }
}

test("the record sits in a fixed corner dock and shows no text", async () => {
  const r = await mount()
  const dock = r.w.document.querySelector(".tt-dock")
  assert.ok(dock, "the dock is on the page")
  assert.equal(dock.textContent.trim(), "", "no visible text")
  assert.equal(r.deck().getAttribute("aria-label"), "Play Leo's playlist, from Spotify")
  assert.equal(r.deck().getAttribute("aria-pressed"), "false")
  assert.equal(r.created.length, 0, "Spotify loads only once someone reaches for the record")
  await r.unmount()
})

test("a press plays the playlist, the record spins, and a second press winds it down", async () => {
  const r = await mount()
  await r.press()
  assert.equal(r.deck().dataset.state, "loading")
  assert.equal(r.created[0].uri, "spotify:playlist:6EAI1oeyGFa18duBmOMnVx")
  assert.deepEqual(r.calls, ["play"])

  await r.emit({ isPaused: false, position: 50000 })
  assert.equal(r.deck().dataset.state, "playing")
  assert.equal(r.deck().getAttribute("aria-pressed"), "true")
  assert.equal(r.deck().getAttribute("aria-label"), "Pause Leo's playlist")
  await r.frames(60)
  assert.match(r.deck().querySelector(".tt-record").style.getPropertyValue("--tt-turn"), /deg$/, "the record turns")
  assert.equal(r.deck().style.getPropertyValue("--tt-arm"), "12.5deg", "the arm follows the track's progress")

  await r.press()
  assert.equal(r.calls.at(-1), "pause")
  assert.equal(r.deck().dataset.state, "stopping")
  await r.frames(240)
  assert.equal(r.deck().dataset.state, "idle", "the record winds down, then stops")

  await r.press()
  assert.equal(r.calls.at(-1), "resume", "a later press picks up where it left off")
  await r.unmount()
  assert.ok(r.calls.includes("destroy"), "leaving the page removes Spotify's player")
})

test("with reduced motion the record stops at once", async () => {
  const r = await mount({ reduced: true })
  await r.press()
  await r.emit({ isPaused: false })
  assert.equal(r.deck().dataset.state, "playing")
  await r.press()
  assert.equal(r.deck().dataset.state, "idle")
  await r.unmount()
})

test("when Spotify can't load, the next press opens the playlist instead", async () => {
  const r = await mount({ spotifyFails: true })
  await r.press()
  assert.equal(r.deck().dataset.state, "error")
  assert.equal(r.deck().getAttribute("aria-label"), "Open Leo's playlist on Spotify")
  await r.press()
  assert.deepEqual(r.opened, ["https://open.spotify.com/playlist/6EAI1oeyGFa18duBmOMnVx"])
  await r.unmount()
})
