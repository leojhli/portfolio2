import { useEffect, useRef, useState } from "react"
import { createClickSounds, pressable, type ClickSounds as Engine } from "../effects/clickSounds"

const KEY = "pf.clicks"
const QUIET = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-no-click-sound], [role="scrollbar"], :disabled, [aria-disabled="true"]'

const stored = () => {
  try {
    return localStorage.getItem(KEY) !== "off"
  } catch {
    return true
  }
}

/** Plays a key-switch click on every press of something pressable on the
 *  page, a lighter tap on a click anywhere else, and renders the little
 *  speaker that turns them off. */
export default function ClickSounds() {
  const [on, setOn] = useState(stored)
  const engine = useRef<Engine | null>(null)

  useEffect(() => {
    const sounds = createClickSounds()
    sounds.setEnabled(stored())
    engine.current = sounds
    let held: HTMLElement | null = null
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      held = pressable(event.target)
      if (held) return sounds.play("press")
      // Empty space, text, pictures: a lighter tap. Typing fields, the
      // page's scrollbar and anything marked quiet stay silent.
      const target = event.target instanceof Element ? event.target : null
      if (!target || target.closest(QUIET)) return
      if (event.clientX >= document.documentElement.clientWidth) return
      sounds.play("tap")
    }
    const up = () => {
      if (held) sounds.play("release")
      held = null
    }
    // Enter and Space press buttons and links from the keyboard too.
    const keyDown = (event: KeyboardEvent) => {
      if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return
      const el = pressable(event.target)
      if (!el || (event.key === " " && el.matches("a"))) return
      held = el
      sounds.play("press")
    }
    document.addEventListener("pointerdown", down, true)
    document.addEventListener("pointerup", up, true)
    document.addEventListener("pointercancel", up, true)
    document.addEventListener("keydown", keyDown, true)
    document.addEventListener("keyup", up, true)
    return () => {
      document.removeEventListener("pointerdown", down, true)
      document.removeEventListener("pointerup", up, true)
      document.removeEventListener("pointercancel", up, true)
      document.removeEventListener("keydown", keyDown, true)
      document.removeEventListener("keyup", up, true)
      sounds.dispose()
      engine.current = null
    }
  }, [])

  const toggle = () => {
    const next = !on
    setOn(next)
    // Turning sound on answers with a click; turning it off stays silent.
    engine.current?.setEnabled(next)
    if (next) engine.current?.play("release")
    try {
      localStorage.setItem(KEY, next ? "on" : "off")
    } catch {
      /* The choice still holds for this visit. */
    }
  }

  return (
    <button
      type="button"
      className="rs-sound"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Click sounds on" : "Click sounds off"}
      title={on ? "Mute click sounds" : "Turn click sounds on"}
      data-on={on}
    >
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="currentColor" />
        <path className="rs-sound-wave" d="M13 7.2a4 4 0 0 1 0 5.6M15.3 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path className="rs-sound-mute" d="M13 7.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  )
}
