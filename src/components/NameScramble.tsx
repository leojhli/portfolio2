import { useLayoutEffect, useRef, useState, type PointerEvent } from "react"
import { scrambleDuration, scrambleFrame, type ScrambleCell, type ScramblePace } from "../effects/scramble"

const NAMES = { latin: "Leo Li", chinese: "李嘉和" } as const
type Script = keyof typeof NAMES

// The first arrival takes its time; later shuffles are quicker.
const ARRIVE: ScramblePace = { lead: 320, step: 120 }
const SHUFFLE: Record<Script, ScramblePace> = {
  latin: { lead: 90, step: 70 },
  chinese: { lead: 140, step: 150 },
}
const FRAME_MS = 45

const calm = () =>
  typeof requestAnimationFrame === "undefined" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * Quickview's name. Random letters flicker and settle into "Leo Li" as the
 * page opens. Hovering shuffles them into 李嘉和 and leaving shuffles back;
 * on touch screens and from the keyboard, a tap or Enter switches between them.
 */
export default function NameScramble() {
  const [script, setScript] = useState<Script>("latin")
  // null shows the real text; an array is a frame of the animation.
  const [frame, setFrame] = useState<ScrambleCell[] | null>(null)
  const first = useRef(true)
  const pointer = useRef("")

  useLayoutEffect(() => {
    const target = NAMES[script]
    const pace = first.current ? ARRIVE : SHUFFLE[script]
    first.current = false
    if (calm()) {
      setFrame(null)
      return
    }
    const duration = scrambleDuration(target, pace)
    let raf = 0,
      start = 0,
      last = -Infinity
    setFrame(scrambleFrame(target, 0, pace))
    const tick = (now: number) => {
      start ||= now
      const elapsed = now - start
      if (elapsed >= duration) return setFrame(null)
      raf = requestAnimationFrame(tick)
      if (now - last < FRAME_MS) return
      last = now
      setFrame(scrambleFrame(target, elapsed, pace))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [script])

  const mouse = (event: PointerEvent) => event.pointerType === "mouse"
  const cells = frame ?? [...NAMES[script]].map((char) => ({ char, settled: true }))

  return (
    <h1 className="rs-scramble">
      <span className="sr-only">Leo Li 李嘉和</span>
      <button
        type="button"
        className="rs-scramble-button"
        aria-label={script === "latin" ? "Show my name in Chinese, 李嘉和" : "Show my name in English, Leo Li"}
        data-script={script}
        onPointerDown={(event) => (pointer.current = event.pointerType)}
        onPointerEnter={(event) => mouse(event) && setScript("chinese")}
        onPointerLeave={(event) => mouse(event) && setScript("latin")}
        onClick={() => {
          // A mouse already switched on hover; touch and keyboard switch here.
          if (pointer.current !== "mouse") setScript((value) => (value === "latin" ? "chinese" : "latin"))
          pointer.current = ""
        }}
        onBlur={() => setScript("latin")}
      >
        <span className="rs-scramble-text" aria-hidden="true" lang={script === "chinese" ? "zh" : "en"}>
          {cells.map((cell, index) => (
            <span key={index} data-settling={cell.settled ? undefined : ""}>
              {cell.char}
            </span>
          ))}
        </span>
        <span className="rs-scramble-hint" aria-hidden="true">
          {script === "latin" ? "hover or tap for 李嘉和" : "Leo Li in Chinese"}
        </span>
      </button>
    </h1>
  )
}
