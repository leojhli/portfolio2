import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import { JSDOM } from "jsdom"
import React, { act } from "react"
import { createRoot } from "react-dom/client"

let server, CommandMenu

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, logLevel: "silent" })
  CommandMenu = (await server.ssrLoadModule("/src/components/CommandMenu.tsx")).default
})
after(async () => server?.close())

function setup() {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true })
  const w = dom.window
  for (const name of ["window", "document", "HTMLElement", "Element", "Node", "Event", "MouseEvent"])
    globalThis[name] = name === "window" ? w : w[name]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  w.HTMLElement.prototype.scrollIntoView = () => {}
  return w
}

test("copying the email says Copied before the clipboard answers", async () => {
  const w = setup()
  let finish
  Object.defineProperty(w.navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => new Promise((resolve) => (finish = resolve)) },
  })
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: w.navigator })
  const root = createRoot(w.document.getElementById("root"))
  await act(async () => root.render(React.createElement(CommandMenu, { mode: "quick", go() {} })))
  await act(async () => w.dispatchEvent(new w.Event("command-menu:open")))
  const item = w.document.getElementById("cmdk-copy-email")
  assert.ok(item, "menu opened with the copy command")
  await act(async () => item.dispatchEvent(new w.MouseEvent("click", { bubbles: true })))
  // The clipboard has not answered yet, but the note is already there.
  assert.match(w.document.querySelector(".cmdk-note")?.textContent ?? "", /^Copied /)
  await act(async () => finish())
  assert.match(w.document.querySelector(".cmdk-note")?.textContent ?? "", /^Copied /)
  await act(async () => root.unmount())
})

test("highlighting Watch the film starts loading it", async () => {
  const w = setup()
  const asked = []
  const root = createRoot(w.document.getElementById("root"))
  await act(async () =>
    root.render(React.createElement(CommandMenu, { mode: "quick", go() {}, prefetch: (m) => asked.push(m) })),
  )
  await act(async () => w.dispatchEvent(new w.Event("command-menu:open")))
  assert.deepEqual(asked, [])
  const item = w.document.getElementById("cmdk-film")
  await act(async () => item.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true })))
  assert.deepEqual(asked, ["film"])
  await act(async () => root.unmount())
})
