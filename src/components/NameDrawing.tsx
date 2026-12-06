import { useEffect, useId, useRef, useState } from "react"
import { chineseCharacters as characters, englishStrokes } from "../content/nameStrokes"
import { usePrefs } from "../state/preferences"

const strokeCount = characters.reduce((total, character) => total + character.strokes.length, 0)
const strokeOffsets = characters.map((_, index) =>
  characters.slice(0, index).reduce((total, character) => total + character.strokes.length, 0),
)

export default function NameDrawing() {
  const id = useId().replace(/:/g, "")
  const { mode } = usePrefs()
  const host = useRef<HTMLButtonElement>(null)
  const pointerFocus = useRef(false)
  const [chinese, setChinese] = useState(false)
  const [replay, setReplay] = useState(0)
  useEffect(() => {
    const el = host.current
    if (!el || mode === "ascii") return
    const strokes = [...el.querySelectorAll<SVGPathElement>("[data-ink-start]")]
    let raf = 0, last = 0, elapsed = 0
    let replaying = true
    const paint = (progress: number) => {
      el.style.setProperty("--signature-progress", String(progress))
      el.dataset.started = String(progress > 0)
      el.dataset.complete = String(progress >= 1)
      strokes.forEach(stroke => {
        const start = Number(stroke.dataset.inkStart)
        const end = Number(stroke.dataset.inkEnd)
        const local = Math.max(0, Math.min(1, (progress - start) / (end - start)))
        stroke.style.strokeDashoffset = String(1 - local)
        stroke.style.opacity = local > 0 ? "1" : "0"
      })
    }
    const tick = (now: number) => {
      raf = 0
      if (document.hidden) { last = 0; return }
      elapsed += last ? Math.min(64, now - last) : 0
      last = now
      const progress = Math.min(1, elapsed / 3000)
      paint(progress)
      if (progress < 1) raf = requestAnimationFrame(tick)
      else replaying = false
    }
    const visibility = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (!document.hidden && replaying) raf = requestAnimationFrame(tick)
    }
    paint(0)
    if (replaying) raf = requestAnimationFrame(tick)
    document.addEventListener("visibilitychange", visibility)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener("visibilitychange", visibility)
    }
  }, [chinese, replay, mode])
  if (mode === "ascii") return <>Leo Li<span className="hero-period">.</span><span className="sr-only"> / 李嘉和</span></>
  const show = (value: boolean) => {
    setChinese(value)
    setReplay(n => n + 1)
  }
  return (
    <>
    <button
      ref={host}
      type="button"
      className="name-drawing"
      aria-label="Leo Li — show or replay handwritten Chinese name"
      aria-pressed={chinese}
      aria-describedby={`${id}-hint`}
      data-language={chinese ? "chinese" : "english"}
      onPointerEnter={event => { if (event.pointerType === "mouse") show(true) }}
      onPointerLeave={event => { if (event.pointerType === "mouse" && document.activeElement !== event.currentTarget) show(false) }}
      onPointerDown={() => { pointerFocus.current = true }}
      onFocus={() => { if (!pointerFocus.current) show(true) }}
      onBlur={() => { pointerFocus.current = false; show(false) }}
      onClick={() => { pointerFocus.current = false; show(!chinese) }}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); show(false) } }}
    >
      <span className="sr-only">Leo Li / 李嘉和</span>
      <span className="name-drawing-art" key={`${chinese}-${replay}`} aria-hidden="true">
        {chinese ? (
          <span className="chinese-name-lettering">
            {characters.map((character, index) => (
              <svg key={index} viewBox="0 0 1024 1024" data-character={"李嘉和"[index]}>
                <g transform="translate(0 900) scale(1 -1)">
                  {character.strokes.map((outline, stroke) => {
                    const clip = `${id}-${index}-${stroke}`
                    return (
                      <g key={stroke}>
                        <defs><clipPath id={clip}><path d={outline} /></clipPath></defs>
                        <path
                          className="name-pen-stroke"
                          clipPath={`url(#${clip})`}
                          d={character.medians[stroke].map(([x, y], point) => `${point ? "L" : "M"}${x} ${y}`).join(" ")}
                          pathLength="1"
                          data-ink-start={(strokeOffsets[index] + stroke) / strokeCount}
                          data-ink-end={(strokeOffsets[index] + stroke + 1) / strokeCount}
                        />
                      </g>
                    )
                  })}
                </g>
              </svg>
            ))}
          </span>
        ) : (
          <svg className="english-name-lettering" viewBox="0 0 560 230">
            {englishStrokes.map((d, index) => (
              <path key={index} d={d} className="english-pen-stroke" pathLength="1"
                data-ink-start={[0, .52, .95][index]} data-ink-end={[.52, .95, 1][index]} />
            ))}
          </svg>
        )}
      </span>
      <span className="name-drawing-hint" id={`${id}-hint`} aria-hidden="true">
        {chinese ? "Tap to write in English" : "Hover or tap to write in Chinese"}
      </span>
    </button>
    <button type="button" className="name-replay" onClick={() => setReplay(n => n + 1)}>Replay writing</button>
    </>
  )
}
