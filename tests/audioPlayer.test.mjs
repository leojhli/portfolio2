import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import { JSDOM } from "jsdom"
import React, { act } from "react"
import { createRoot } from "react-dom/client"

let server, MusicCorner

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  MusicCorner = (await server.ssrLoadModule("/src/components/MusicCorner.tsx")).default
})
after(async () => server?.close())

// The corner player on its own, with a stand-in for Spotify's embed API and
// its oEmbed endpoint.
async function mount({ spotifyFails = false } = {}) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true })
  const w = dom.window
  for (const name of ["window", "document", "HTMLElement", "SVGElement", "Element", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle"])
    globalThis[name] = name === "window" ? w : w[name]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
  globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w)
  globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w)
  const opened = []
  w.open = (url) => opened.push(url)
  const fetched = []
  globalThis.fetch = async (url) => {
    fetched.push(String(url))
    return { ok: true, json: async () => ({ title: "A Song", thumbnail_url: "https://i.scdn.co/image/song" }) }
  }

  const calls = []
  const listeners = {}
  const controller = {
    addListener: (event, listener) => (listeners[event] ??= []).push(listener),
    play: () => calls.push("play"),
    pause: () => calls.push("pause"),
    resume: () => calls.push("resume"),
    seek: (s) => calls.push(`seek ${s}`),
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
    act(async () =>
      listeners.playback_update?.forEach((l) =>
        l({ data: { isBuffering: false, duration: 200000, position: 0, playingURI: "spotify:track:abc", ...data } }),
      ),
    )

  const root = createRoot(w.document.getElementById("root"))
  await act(async () => root.render(React.createElement(MusicCorner)))
  const q = (s) => w.document.querySelector(s)
  const button = (label) => w.document.querySelector(`button[aria-label="${label}"]`)
  const click = (el) => act(async () => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })))
  return { w, q, button, click, calls, created, opened, fetched, emit, unmount: () => act(async () => root.unmount()) }
}

test("the player sits in the corner with the playlist's name and cover", async () => {
  const r = await mount()
  const corner = r.q('aside[aria-label="Music"]')
  assert.ok(corner, "the player is on the page")
  assert.match(corner.className, /\bfixed\b/, "it stays put while the page scrolls")
  assert.equal(r.q("aside p").textContent, "🫠")
  assert.match(r.q("aside img").src, /spotifycdn/)
  assert.ok(r.button("Play"))
  assert.equal(r.created.length, 0, "Spotify loads only once someone reaches for the player")
  await r.unmount()
})

test("play, pause, seek, skip, and the song's own name and cover", async () => {
  const r = await mount()
  await r.click(r.button("Play"))
  assert.equal(r.created[0].uri, "spotify:playlist:6EAI1oeyGFa18duBmOMnVx")
  assert.deepEqual(r.calls, ["play"])

  await r.emit({ isPaused: false, position: 50000 })
  assert.ok(r.button("Pause"), "the button turns to pause")
  assert.equal(r.q('[role="slider"]').getAttribute("aria-valuenow"), "25")
  assert.equal(r.q('[role="slider"]').getAttribute("aria-valuetext"), "0:50 of 3:20")
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  assert.equal(r.q("aside p").textContent, "A Song", "the title follows the song")
  assert.equal(r.q("aside img").src, "https://i.scdn.co/image/song")
  assert.match(r.fetched[0], /oembed\?url=https%3A%2F%2Fopen\.spotify\.com%2Ftrack%2Fabc/)

  await act(async () => r.q('[role="slider"]').dispatchEvent(new r.w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })))
  assert.equal(r.calls.at(-1), "seek 60", "arrow keys seek")

  await r.click(r.button("Next song"))
  assert.equal(r.calls.at(-1), "seek 199.6", "skipping runs the song to its end")
  await r.click(r.button("Start the song over"))
  assert.equal(r.calls.at(-1), "seek 0")

  await r.click(r.button("Pause"))
  assert.equal(r.calls.at(-1), "pause")
  assert.ok(r.button("Play"))
  await r.click(r.button("Play"))
  assert.equal(r.calls.at(-1), "resume", "a later press picks up where it left off")
  await r.unmount()
  assert.ok(r.calls.includes("destroy"), "leaving the page removes Spotify's player")
})

test("when Spotify can't load, the play button opens the playlist instead", async () => {
  const r = await mount({ spotifyFails: true })
  await r.click(r.button("Play"))
  assert.ok(r.button("Open on Spotify"))
  await r.click(r.button("Open on Spotify"))
  assert.deepEqual(r.opened, ["https://open.spotify.com/playlist/6EAI1oeyGFa18duBmOMnVx"])
  await r.unmount()
})
