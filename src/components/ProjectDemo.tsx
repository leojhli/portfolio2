import { lazy, Suspense, useEffect, useRef, useState } from "react"
import type { Preview } from "../content/data"
import { useQuickDark } from "../state/quickTheme"
import { clipFor } from "./PreviewLink"

const AsciiPreview = lazy(() => import("./AsciiPreview"))

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * The project's clip beside its entry: the same video the title's hover card
 * plays. On wide screens it sits in the empty right margin and plays while
 * it's on screen; narrower, it stays folded behind a small button so the
 * bullets read first. Nothing but the poster loads until it's about to be seen.
 */
export default function ProjectDemo({ id, preview, label }: { id: string; preview: Preview; label?: string }) {
  const [open, setOpen] = useState(false)
  const [near, setNear] = useState(false)
  const dark = useQuickDark()
  const figure = useRef<HTMLElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const inView = useRef(false)
  const body = `rs-demo-${id}`
  const clip = preview.kind === "video" || preview.kind === "demo" ? clipFor(preview, dark) : null

  // In the right margin the clip spans exactly the entry's bullet points: it
  // starts level with the first bullet and is no taller than the list.
  useEffect(() => {
    const el = figure.current
    const entry = el?.parentElement
    if (!el || !entry || typeof ResizeObserver === "undefined") return
    const fit = () => {
      const points = [...entry.children].filter((child) => child.tagName === "P") as HTMLElement[]
      if (!points.length) return
      const first = points[0]
      const last = points[points.length - 1]
      el.style.setProperty("--demo-top", `${first.offsetTop}px`)
      el.style.setProperty("--demo-h", `${last.offsetTop + last.offsetHeight - first.offsetTop}px`)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(entry)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = frame.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      ([entry]) => {
        // The ASCII renderer draws every frame, so it only lives while near.
        if (entry.isIntersecting) setNear(true)
        else if (preview.kind === "ascii") setNear(false)
        inView.current = entry.intersectionRatio >= 0.4
        const v = video.current
        if (!v) return
        if (inView.current && !reducedMotion()) void v.play?.()?.catch?.(() => {})
        else v.pause?.()
      },
      { rootMargin: "200px 0px", threshold: [0, 0.4] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [preview.kind])

  // The source arrives after the clip is already in view, so start it then too.
  useEffect(() => {
    if (near && inView.current && !reducedMotion()) void video.current?.play?.()?.catch?.(() => {})
  }, [near, clip?.src])

  if (!clip && preview.kind !== "ascii") return null

  return (
    <figure ref={figure} className="rs-demo" data-open={open} data-kind={preview.kind}>
      <button type="button" className="rs-demo-toggle" aria-expanded={open} aria-controls={body} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide preview ↑" : "Preview ▶"}
      </button>
      <div id={body} className="rs-demo-body" inert={!open || undefined}>
        <div ref={frame}>
          {clip ? (
            <video
              ref={video}
              src={near ? clip.src : undefined}
              poster={clip.poster}
              muted
              loop
              playsInline
              preload="none"
              aria-label={label ?? preview.caption}
            />
          ) : (
            near && (
              <Suspense fallback={null}>
                <AsciiPreview src={preview.src} light={!dark} />
              </Suspense>
            )
          )}
        </div>
      </div>
    </figure>
  )
}
