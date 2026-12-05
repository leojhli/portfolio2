import { useEffect, useLayoutEffect, useRef, useState } from "react"

// Small text effects for Quickview, after React Bits' Decrypted Text, Count Up
// and Variable Proximity (https://reactbits.dev), written here without an
// animation library. Each one shows plain, final text when motion is reduced,
// when IntersectionObserver is missing, and before any script runs.

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/\\"
const calm = () =>
  typeof window === "undefined" ||
  typeof IntersectionObserver === "undefined" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
const useIsomorphicLayout = typeof window === "undefined" ? useEffect : useLayoutEffect

/** Runs once when the element is mostly in view. */
function whenSeen(element: Element, threshold: number, run: () => void) {
  const seen = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        seen.disconnect()
        run()
      }
    },
    { threshold },
  )
  seen.observe(element)
  return () => seen.disconnect()
}

/**
 * Text that arrives as random characters and resolves left to right when it
 * scrolls into view, and again whenever the pointer passes over it.
 */
export function Decrypt({ text }: { text: string }) {
  const host = useRef<HTMLSpanElement>(null)
  const play = useRef<() => void>(() => {})
  // null shows the real text; a string is a frame of the animation.
  const [frame, setFrame] = useState<string | null>(null)

  useIsomorphicLayout(() => {
    const element = host.current
    if (!element || calm()) return
    let raf = 0
    const scramble = (from: number) =>
      [...text].map((ch, i) => (i < from || ch === " " ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("")
    play.current = () => {
      cancelAnimationFrame(raf)
      const start = performance.now()
      const duration = 300 + text.length * 55
      let last = 0
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration)
        if (t >= 1) return setFrame(null)
        raf = requestAnimationFrame(tick)
        if (now - last < 40) return
        last = now
        setFrame(scramble(Math.floor(t * text.length)))
      }
      raf = requestAnimationFrame(tick)
    }
    setFrame(scramble(0))
    const stop = whenSeen(element, 0.6, () => play.current())
    return () => {
      stop()
      cancelAnimationFrame(raf)
    }
  }, [text])

  return (
    <span ref={host} className="fx-decrypt" onPointerEnter={() => frame === null && play.current()}>
      {frame === null ? (
        text
      ) : (
        <>
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">{frame}</span>
        </>
      )}
    </span>
  )
}

/**
 * A figure such as "210k views" or "(2.70×)" that counts up from zero the
 * first time it comes into view, keeping its units and decimal places.
 */
export function CountUp({ text }: { text: string }) {
  const host = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState<string | null>(null)

  useIsomorphicLayout(() => {
    const element = host.current
    const match = /\d[\d,]*(?:\.\d+)?/.exec(text)
    if (!element || !match || calm()) return
    const raw = match[0]
    const value = parseFloat(raw.replace(/,/g, ""))
    const decimals = raw.split(".")[1]?.length ?? 0
    const commas = raw.includes(",")
    const before = text.slice(0, match.index)
    const after = text.slice(match.index + raw.length)
    const format = (n: number) =>
      before +
      n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: commas }) +
      after
    let raf = 0
    setShown(format(0))
    const stop = whenSeen(element, 0.8, () => {
      const start = performance.now()
      const duration = 1100
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration)
        if (t >= 1) return setShown(null)
        // Fast at first, settling onto the final figure.
        setShown(format(value * (1 - 2 ** (-10 * t))))
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    return () => {
      stop()
      cancelAnimationFrame(raf)
    }
  }, [text])

  return (
    <span ref={host} className="fx-count">
      {shown === null ? (
        text
      ) : (
        <>
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">{shown}</span>
        </>
      )}
    </span>
  )
}

/**
 * Letters that grow heavier as the pointer comes near, using the variable
 * weight axis of the page's typeface.
 */
export function Proximity({ text, radius = 130, min = 480, max = 800 }: { text: string; radius?: number; min?: number; max?: number }) {
  const host = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = host.current
    if (!element || calm() || window.matchMedia?.("(hover: none)").matches) return
    const letters = [...element.querySelectorAll<HTMLElement>("[data-letter]")]
    let raf = 0,
      x = -1e4,
      y = -1e4
    const apply = () => {
      raf = 0
      for (const letter of letters) {
        const box = letter.getBoundingClientRect()
        const d = Math.hypot(box.left + box.width / 2 - x, box.top + box.height / 2 - y)
        const f = Math.max(0, 1 - d / radius)
        letter.style.fontVariationSettings = `"wght" ${Math.round(min + (max - min) * f * f * (3 - 2 * f))}`
      }
    }
    const move = (event: PointerEvent) => {
      x = event.clientX
      y = event.clientY
      if (!raf) raf = requestAnimationFrame(apply)
    }
    apply()
    window.addEventListener("pointermove", move, { passive: true })
    return () => {
      window.removeEventListener("pointermove", move)
      cancelAnimationFrame(raf)
    }
  }, [radius, min, max])

  return (
    <span ref={host} className="fx-proximity">
      {[...text].map((ch, i) => (
        <span key={i} data-letter="">
          {ch}
        </span>
      ))}
    </span>
  )
}
