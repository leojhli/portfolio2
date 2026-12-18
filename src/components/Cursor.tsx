import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { pressable } from "../effects/clickSounds"

type Mode = "default" | "press" | "text" | "native"

// Where the visitor is reading, the dot becomes a caret.
const TEXT = "p, li, h1, h2, h3, dd, dt, blockquote, figcaption"
// Where the visitor types, the system cursor comes back.
const NATIVE = 'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable=""], [contenteditable="true"]'

const modeOf = (target: EventTarget | null): Mode => {
  if (!(target instanceof Element)) return "default"
  if (target.closest(NATIVE)) return "native"
  if (pressable(target)) return "press"
  if (target.closest(TEXT)) return "text"
  return "default"
}

const fine = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches

/** A dot that sits on the pointer and a ring that follows it a beat
 *  behind. Over something pressable the ring swells into a lens that
 *  inverts what it covers; pressing squeezes it and sends out a ripple.
 *  Touch screens keep their own behaviour, and the cursor is drawn only
 *  for a mouse or trackpad. */
export default function Cursor() {
  const [enabled] = useState(fine)
  const root = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!enabled || !el || typeof requestAnimationFrame === "undefined") return
    const html = document.documentElement
    html.dataset.cursor = "custom"
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const target = { x: -100, y: -100 }
    const trail = { x: -100, y: -100 }
    let frame = 0
    let last = 0
    let seen = false

    const draw = (time: number) => {
      // A queued frame can run after the film switch detaches the cursor.
      if (!dot.current || !ring.current) return
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60
      last = time
      const k = still ? 1 : 1 - Math.exp(-dt * 20)
      trail.x += (target.x - trail.x) * k
      trail.y += (target.y - trail.y) * k
      dot.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`
      ring.current.style.transform = `translate3d(${trail.x}px, ${trail.y}px, 0)`
      if (Math.abs(target.x - trail.x) + Math.abs(target.y - trail.y) > 0.1) frame = requestAnimationFrame(draw)
      else {
        frame = 0
        last = 0
      }
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      target.x = event.clientX
      target.y = event.clientY
      if (!seen) {
        // Appear where the pointer is, not sliding in from a corner.
        seen = true
        trail.x = target.x
        trail.y = target.y
      }
      el.dataset.hidden = "false"
      wake()
    }
    const over = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      el.dataset.mode = modeOf(event.target)
    }
    // Leaving the window, or moving over the record player's embedded
    // player (another page, with its own cursor), hides this one.
    const out = (event: PointerEvent) => {
      if (!event.relatedTarget) el.dataset.hidden = "true"
    }
    const down = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.button !== 0) return
      el.dataset.down = "true"
      if (still) return
      const ripple = document.createElement("i")
      ripple.className = "cx-ripple"
      ripple.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`
      el.appendChild(ripple)
      ripple.addEventListener("animationend", () => ripple.remove())
    }
    const up = () => {
      el.dataset.down = "false"
    }
    document.addEventListener("pointermove", move, { passive: true })
    document.addEventListener("pointerover", over, { passive: true })
    document.addEventListener("pointerout", out, { passive: true })
    document.addEventListener("pointerdown", down, true)
    document.addEventListener("pointerup", up, true)
    window.addEventListener("blur", up)
    return () => {
      delete html.dataset.cursor
      if (frame) cancelAnimationFrame(frame)
      document.removeEventListener("pointermove", move)
      document.removeEventListener("pointerover", over)
      document.removeEventListener("pointerout", out)
      document.removeEventListener("pointerdown", down, true)
      document.removeEventListener("pointerup", up, true)
      window.removeEventListener("blur", up)
    }
  }, [enabled])

  if (!enabled) return null
  return createPortal(
    <div ref={root} className="cx" data-mode="default" data-hidden="true" data-down="false" aria-hidden="true">
      <div ref={ring} className="cx-ring">
        <span />
      </div>
      <div ref={dot} className="cx-dot">
        <span />
      </div>
    </div>,
    document.body,
  )
}
