import { useEffect, useId, useRef, useState } from "react"
import { chineseCharacters, englishStrokes } from "../content/nameStrokes"
import {
  brushPace,
  inkTimeline,
  medianLength,
  strokeProgress,
} from "../effects/nameInk"

type Script = "english" | "chinese"

// The brush keeps one pace for all three characters, so 嘉 (14 strokes) takes
// longer than 李 (7), as it would by hand.
const chineseTiming = inkTimeline(
  chineseCharacters.map((character) => character.medians.map(medianLength)),
  brushPace,
)
// "Leo" is one stroke, then "Li" and the dot on the i.
const englishGroups = [[0], [1, 2]]
const englishDuration = 2200
const penEase = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2

const calm = () =>
  typeof requestAnimationFrame === "undefined" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

const medianPath = (points: number[][]) =>
  points.map(([x, y], index) => `${index ? "L" : "M"}${x} ${y}`).join(" ")

/**
 * Quickview's name. A pen signs "Leo Li" as the page opens; clicking it has a
 * brush write 李嘉和 stroke by stroke in standard stroke order, and clicking
 * again signs the English name.
 */
export default function NameSignature() {
  const id = useId().replace(/:/g, "")
  const art = useRef<HTMLSpanElement>(null)
  const [script, setScript] = useState<Script>("english")
  const [run, setRun] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const root = art.current
    if (!root) return
    const paths = [...root.querySelectorAll<SVGPathElement>("[data-ink]")]
    const nib = root.querySelector<SVGCircleElement>("[data-nib]")
    let timeline: ReturnType<typeof inkTimeline>
    if (script === "english") {
      const lengths = paths.map((path) => path.getTotalLength?.() || 1)
      const sum = lengths.reduce((a, b) => a + b, 0)
      timeline = inkTimeline(
        englishGroups.map((group) => group.map((index) => lengths[index])),
        { speed: englishDuration / sum, minimum: 90, lift: 140, rest: 120 },
      )
    } else {
      timeline = chineseTiming
    }

    const paint = (t: number) => {
      let active: { path: SVGPathElement; progress: number } | null = null
      paths.forEach((path, index) => {
        const stroke = timeline.strokes[index]
        const progress =
          script === "english"
            ? strokeProgress(stroke, t, penEase)
            : strokeProgress(stroke, t)
        path.style.strokeDashoffset = String(1 - progress)
        path.style.opacity = progress > 0 ? "1" : "0"
        if (progress > 0 && progress < 1) active = { path, progress }
        path.toggleAttribute("data-wet", progress > 0 && t < stroke.end + 260)
      })
      if (nib) {
        const current = active as {
          path: SVGPathElement
          progress: number
        } | null
        if (current && current.path.getPointAtLength) {
          const point = current.path.getPointAtLength(
            current.progress * current.path.getTotalLength(),
          )
          nib.setAttribute("cx", String(point.x))
          nib.setAttribute("cy", String(point.y))
          nib.style.opacity = "1"
        } else {
          nib.style.opacity = "0"
        }
      }
    }

    setDone(false)
    if (calm()) {
      paint(timeline.total + 1000)
      setDone(true)
      return
    }
    let raf = 0,
      last = 0,
      elapsed = 0
    const tick = (now: number) => {
      raf = 0
      if (document.hidden) {
        last = 0
        return
      }
      elapsed += last ? Math.min(64, now - last) : 0
      last = now
      paint(elapsed)
      if (elapsed < timeline.total + 300) raf = requestAnimationFrame(tick)
      else setDone(true)
    }
    const resume = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (!document.hidden && elapsed < timeline.total + 300)
        raf = requestAnimationFrame(tick)
    }
    paint(0)
    raf = requestAnimationFrame(tick)
    document.addEventListener("visibilitychange", resume)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener("visibilitychange", resume)
    }
  }, [script, run])

  const toggle = () => {
    setScript((value) => (value === "english" ? "chinese" : "english"))
    setRun((n) => n + 1)
  }

  return (
    <h1 className="rs-signature">
      <span className="sr-only">Leo Li 李嘉和</span>
      <button
        type="button"
        className="rs-signature-button"
        aria-label={
          script === "english"
            ? "Write my name in Chinese, 李嘉和"
            : "Sign my name in English, Leo Li"
        }
        data-script={script}
        data-done={done}
        onClick={toggle}
      >
        <span
          className="rs-signature-art"
          ref={art}
          key={`${script}-${run}`}
          aria-hidden="true"
        >
          {script === "english" ? (
            <svg className="rs-signature-pen" viewBox="15 15 525 200">
              {englishStrokes.map((d, index) => (
                <path key={index} d={d} data-ink pathLength="1" />
              ))}
              <circle data-nib r="4.2" cx="-20" cy="-20" />
            </svg>
          ) : (
            <span className="rs-signature-brush">
              <svg width="0" height="0" className="rs-signature-defs">
                {/* A little fibre in the ink's edge, so it reads as a brush. */}
                <filter
                  id={`${id}-fibre`}
                  x="-5%"
                  y="-5%"
                  width="110%"
                  height="110%"
                >
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.045"
                    numOctaves="2"
                    seed="7"
                  />
                  <feDisplacementMap in="SourceGraphic" scale="14" />
                </filter>
              </svg>
              {chineseCharacters.map((character, index) => (
                <svg
                  key={index}
                  viewBox="0 0 1024 1024"
                  data-character={"李嘉和"[index]}
                >
                  <g
                    transform="translate(0 900) scale(1 -1)"
                    filter={`url(#${id}-fibre)`}
                  >
                    {character.strokes.map((outline, stroke) => {
                      const clip = `${id}-${index}-${stroke}`
                      return (
                        <g key={stroke}>
                          <defs>
                            <clipPath id={clip}>
                              <path d={outline} />
                            </clipPath>
                          </defs>
                          <path
                            clipPath={`url(#${clip})`}
                            d={medianPath(character.medians[stroke])}
                            data-ink
                            pathLength="1"
                          />
                        </g>
                      )
                    })}
                  </g>
                </svg>
              ))}
            </span>
          )}
        </span>
        <span className="rs-signature-hint" aria-hidden="true">
          {script === "english"
            ? "click to brush 李嘉和"
            : "click to sign Leo Li"}
        </span>
      </button>
    </h1>
  )
}
