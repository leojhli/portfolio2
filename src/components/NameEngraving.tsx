import { useEffect, useId, useRef, useState } from "react"
import { chineseCharacters, engravedLatin } from "../content/nameStrokes"
import { chinesePace, inkTimeline, medianLength, strokeHeat, strokeProgress } from "../effects/nameInk"

type Script = "latin" | "chinese"

// One pace for all three characters, so 嘉 (14 strokes) takes longer than 李 (7).
const chineseTiming = inkTimeline(
  chineseCharacters.map((character) => character.medians.map(medianLength)),
  chinesePace,
)
const latinDuration = 1900
const COOL = 1100 // ms for a cut to fade from hot orange to the text colour
const HOT = "#ff7a1a"
const steady = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2

const calm = () =>
  typeof requestAnimationFrame === "undefined" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

const medianPath = (points: number[][]) =>
  points.map(([x, y], index) => `${index ? "L" : "M"}${x} ${y}`).join(" ")

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number }

/**
 * Quickview's name. A laser point engraves "Leo Li" as the page opens: each
 * cut glows hot, throws a few sparks and cools to the text colour. Clicking
 * engraves 李嘉和 the same way, stroke by stroke in standard stroke order, and
 * clicking again goes back to "Leo Li".
 */
export default function NameEngraving() {
  const id = useId().replace(/:/g, "")
  const art = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [script, setScript] = useState<Script>("latin")
  const [run, setRun] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const root = art.current
    if (!root) return
    const paths = [...root.querySelectorAll<SVGPathElement>("[data-ink]")]
    let timeline: ReturnType<typeof inkTimeline>
    if (script === "latin") {
      const lengths = paths.map((path) => path.getTotalLength?.() || 1)
      const sum = lengths.reduce((a, b) => a + b, 0)
      let index = 0
      timeline = inkTimeline(
        engravedLatin.words.map((word) => word.map(() => lengths[index++])),
        { speed: latinDuration / sum, minimum: 60, lift: 110, rest: 160 },
      )
    } else {
      timeline = chineseTiming
    }

    const paintCuts = (t: number) => {
      let tip: { path: SVGPathElement; progress: number } | null = null
      paths.forEach((path, index) => {
        const stroke = timeline.strokes[index]
        const progress = strokeProgress(stroke, t, steady)
        const heat = strokeHeat(stroke, t, COOL)
        path.style.strokeDashoffset = String(1 - progress)
        path.style.opacity = progress > 0 ? "1" : "0"
        path.style.stroke = heat > 0 ? `color-mix(in srgb, ${HOT} ${Math.round(heat * 100)}%, currentColor)` : ""
        path.style.filter = heat > 0.05 ? `drop-shadow(0 0 ${(heat * 3).toFixed(2)}px ${HOT})` : ""
        if (progress > 0 && progress < 1) tip = { path, progress }
      })
      return tip as { path: SVGPathElement; progress: number } | null
    }

    setDone(false)
    if (calm()) {
      paintCuts(timeline.total + COOL + 1)
      setDone(true)
      return
    }

    // Sparks and the laser point live on one canvas laid over the lettering.
    const board = canvas.current
    const ctx = board?.getContext?.("2d") ?? null
    const sparks: Spark[] = []
    let box = board?.getBoundingClientRect()
    const fit = () => {
      if (!board) return
      box = board.getBoundingClientRect()
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      board.width = Math.round(box.width * ratio)
      board.height = Math.round(box.height * ratio)
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    fit()
    window.addEventListener("resize", fit)

    const drawLight = (tip: { path: SVGPathElement; progress: number } | null, dt: number) => {
      if (!ctx || !board || !box) return
      ctx.clearRect(0, 0, box.width, box.height)
      if (tip?.path.getPointAtLength && tip.path.getScreenCTM) {
        const matrix = tip.path.getScreenCTM()
        const local = tip.path.getPointAtLength(tip.progress * tip.path.getTotalLength())
        if (matrix) {
          const point = new DOMPoint(local.x, local.y).matrixTransform(matrix)
          const x = point.x - box.left
          const y = point.y - box.top
          for (let i = 0; i < 2; i++) {
            if (Math.random() < 0.85) {
              const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
              const speed = 60 + Math.random() * 150
              sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: 260 + Math.random() * 380 })
            }
          }
          const glow = ctx.createRadialGradient(x, y, 0, x, y, 14)
          glow.addColorStop(0, "rgba(255,255,255,1)")
          glow.addColorStop(0.25, "rgba(255,196,120,.95)")
          glow.addColorStop(1, "rgba(255,122,26,0)")
          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.arc(x, y, 14, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      const seconds = dt / 1000
      ctx.lineCap = "round"
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.age += dt
        if (s.age >= s.life) {
          sparks.splice(i, 1)
          continue
        }
        s.vy += 520 * seconds
        s.x += s.vx * seconds
        s.y += s.vy * seconds
        const fade = 1 - s.age / s.life
        ctx.strokeStyle = `rgba(255,${Math.round(150 + 80 * fade)},${Math.round(60 * fade)},${fade})`
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022)
        ctx.stroke()
      }
    }

    const end = timeline.total + COOL
    let raf = 0,
      last = 0,
      elapsed = 0
    const tick = (now: number) => {
      raf = 0
      if (document.hidden) {
        last = 0
        return
      }
      const dt = last ? Math.min(64, now - last) : 0
      elapsed += dt
      last = now
      drawLight(paintCuts(elapsed), dt)
      if (elapsed < end || sparks.length) raf = requestAnimationFrame(tick)
      else setDone(true)
    }
    const resume = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (!document.hidden && (elapsed < end || sparks.length)) raf = requestAnimationFrame(tick)
    }
    paintCuts(0)
    raf = requestAnimationFrame(tick)
    document.addEventListener("visibilitychange", resume)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", fit)
      document.removeEventListener("visibilitychange", resume)
    }
  }, [script, run])

  const toggle = () => {
    setScript((value) => (value === "latin" ? "chinese" : "latin"))
    setRun((n) => n + 1)
  }

  return (
    <h1 className="rs-engrave">
      <span className="sr-only">Leo Li 李嘉和</span>
      <button
        type="button"
        className="rs-engrave-button"
        aria-label={script === "latin" ? "Engrave my name in Chinese, 李嘉和" : "Engrave my name in English, Leo Li"}
        data-script={script}
        data-done={done}
        onClick={toggle}
      >
        <span className="rs-engrave-art" ref={art} key={`${script}-${run}`} aria-hidden="true">
          {script === "latin" ? (
            <svg className="rs-engrave-latin" viewBox={engravedLatin.viewBox}>
              {engravedLatin.words.flat().map((d, index) => (
                <path key={index} d={d} data-ink pathLength="1" />
              ))}
            </svg>
          ) : (
            <span className="rs-engrave-chinese">
              {chineseCharacters.map((character, index) => (
                <svg key={index} viewBox="0 0 1024 1024" data-character={"李嘉和"[index]}>
                  <g transform="translate(0 900) scale(1 -1)">
                    {character.strokes.map((outline, stroke) => {
                      const clip = `${id}-${index}-${stroke}`
                      return (
                        <g key={stroke}>
                          <defs>
                            <clipPath id={clip}>
                              <path d={outline} />
                            </clipPath>
                          </defs>
                          <path clipPath={`url(#${clip})`} d={medianPath(character.medians[stroke])} data-ink pathLength="1" />
                        </g>
                      )
                    })}
                  </g>
                </svg>
              ))}
            </span>
          )}
          <canvas ref={canvas} className="rs-engrave-light" />
        </span>
        <span className="rs-engrave-hint" aria-hidden="true">
          {script === "latin" ? "click to engrave 李嘉和" : "click for Leo Li"}
        </span>
      </button>
    </h1>
  )
}
