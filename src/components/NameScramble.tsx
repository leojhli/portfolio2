import { useLayoutEffect, useRef, useState, type PointerEvent } from "react"
import { useIntroDone } from "../state/intro"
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
 * page opens. Hovering shuffles them into 李嘉和 and leaving shuffles back.
 */
export default function NameScramble() {
  const [script, setScript] = useState<Script>("latin")
  // null shows the real text; an array is a frame of the animation.
  const [frame, setFrame] = useState<ScrambleCell[] | null>(null)
  const first = useRef(true)
  // The first arrival waits for the opening loader to clear.
  const ready = useIntroDone(260)

  useLayoutEffect(() => {
    const target = NAMES[script]
    if (!ready) {
      if (!calm()) setFrame(scrambleFrame(target, 0, ARRIVE))
      return
    }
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
  }, [script, ready])

  // Only a pointer that can hover switches the name; taps leave it alone.
  const hovers = (event: PointerEvent) => event.pointerType === "mouse" || event.pointerType === "pen"
  const cells = frame ?? [...NAMES[script]].map((char) => ({ char, settled: true }))

  return (
    <h1 className="rs-scramble">
      <span className="sr-only">Leo Li 李嘉和</span>
      <span
        className="rs-scramble-name"
        aria-hidden="true"
        data-script={script}
        onPointerEnter={(event) => hovers(event) && setScript("chinese")}
        onPointerLeave={(event) => hovers(event) && setScript("latin")}
      >
        <span className="rs-scramble-text" lang={script === "chinese" ? "zh" : "en"}>
          {cells.map((cell, index) => (
            <span key={index} data-settling={cell.settled ? undefined : ""}>
              {cell.char}
            </span>
          ))}
        </span>
      </span>
    </h1>
  )
}
