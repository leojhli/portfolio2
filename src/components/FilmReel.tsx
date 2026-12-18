import { useEffect, useRef } from "react"

const CRUISE = 1
const RUN = 4

/** The reel drifts by one full strip per loop, speeding up on hover or focus. */
export default function FilmReel() {
  const strip = useRef<HTMLSpanElement>(null)
  const target = useRef(CRUISE)

  useEffect(() => {
    const element = strip.current
    if (!element || typeof element.animate !== "function") return
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")
    const roll = element.animate([{ transform: "translateX(0)" }, { transform: "translateX(calc(-1 * var(--reel-length)))" }], {
      duration: 144000,
      iterations: Infinity,
    })
    const syncMotion = () => reduced?.matches ? roll.pause() : roll.play()
    syncMotion()
    reduced?.addEventListener?.("change", syncMotion)
    // The speed eases toward its target, like a motor spinning up.
    let raf = 0
    let rate = CRUISE
    const tick = () => {
      rate += (target.current - rate) * 0.06
      if (Math.abs(target.current - rate) < 0.01) rate = target.current
      roll.playbackRate = rate
      raf = rate === target.current ? 0 : requestAnimationFrame(tick)
    }
    const set = (value: number) => {
      target.current = value
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const link = element.closest("a")
    const run = () => set(RUN)
    const coast = () => set(CRUISE)
    link?.addEventListener("pointerenter", run)
    link?.addEventListener("pointerleave", coast)
    link?.addEventListener("focus", run)
    link?.addEventListener("blur", coast)
    return () => {
      cancelAnimationFrame(raf)
      reduced?.removeEventListener?.("change", syncMotion)
      roll.cancel()
      link?.removeEventListener("pointerenter", run)
      link?.removeEventListener("pointerleave", coast)
      link?.removeEventListener("focus", run)
      link?.removeEventListener("blur", coast)
    }
  }, [])

  return (
    <a className="rs-film" href="/film" aria-label="Make it cool — Watch my movie">
      <span className="rs-reel">
        <span className="rs-reel-strip" ref={strip} aria-hidden="true" />
        <span className="rs-film-cue">
          <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true">
            <path d="M0 0 8 5 0 10Z" fill="currentColor" />
          </svg>
          Make it cool
        </span>
      </span>
    </a>
  )
}
