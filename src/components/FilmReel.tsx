import { useEffect, useRef } from "react"

// Eight frames from the film, 192×108 each, side by side in one image.
const FRAMES = 8
const CRUISE = 1
const RUN = 7

/**
 * The way into the film from Quickview's top bar: a short strip of celluloid
 * holding real frames from it, drifting through the gate, beside a softly
 * glowing "Watch my movie" cue whose arrow nudges toward it.
 * Pointing at it runs the projector up to speed; leaving lets it coast back
 * down. Visitors who prefer reduced motion get the strip standing still.
 */
export default function FilmReel() {
  const strip = useRef<HTMLSpanElement>(null)
  const target = useRef(CRUISE)

  useEffect(() => {
    const element = strip.current
    if (!element || typeof element.animate !== "function") return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const roll = element.animate([{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }], {
      duration: FRAMES * 4000,
      iterations: Infinity,
    })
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
      roll.cancel()
      link?.removeEventListener("pointerenter", run)
      link?.removeEventListener("pointerleave", coast)
      link?.removeEventListener("focus", run)
      link?.removeEventListener("blur", coast)
    }
  }, [])

  return (
    <a className="rs-film" href="/film" aria-label="Watch my movie">
      <span className="rs-film-cue" aria-hidden="true">
        Watch my movie
        <svg className="rs-film-arrow" viewBox="0 0 22 10" width="22" height="10">
          <path d="M1 5h19M15 1l5 4-5 4" />
        </svg>
      </span>
      <span className="rs-reel" aria-hidden="true">
        <span className="rs-reel-strip" ref={strip} />
        <span className="rs-reel-play">
          <svg viewBox="0 0 10 12" width="6" height="7">
            <path d="M0 0 10 6 0 12Z" fill="currentColor" />
          </svg>
        </span>
      </span>
    </a>
  )
}
