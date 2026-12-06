import { useEffect, useRef, useState } from "react"
import type { DemoClip } from "../content/data"

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * A short, silent product demo beside a project. On wide screens it sits in
 * the empty right margin and plays while it's on screen; narrower, it stays
 * folded behind a "Watch demo" button so the bullets read first. Nothing is
 * downloaded until the clip is about to be seen (poster first, then video).
 */
export default function ProjectDemo({ id, clip }: { id: string; clip: DemoClip }) {
  const [open, setOpen] = useState(false)
  const [near, setNear] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const body = `rs-demo-${id}`

  useEffect(() => {
    const el = video.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true)
        if (entry.intersectionRatio >= 0.4 && !reducedMotion()) void el.play?.()?.catch?.(() => {})
        else el.pause?.()
      },
      { rootMargin: "200px 0px", threshold: [0, 0.4] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <figure className="rs-demo" data-open={open}>
      <button type="button" className="rs-demo-toggle" aria-expanded={open} aria-controls={body} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide demo" : "Watch demo"} {open ? "↑" : "▶"}
      </button>
      <div id={body} className="rs-demo-body" inert={!open || undefined}>
        <div>
          <video
            ref={video}
            src={near ? clip.src : undefined}
            poster={clip.poster}
            muted
            loop
            playsInline
            preload="none"
            controls={false}
            aria-label={clip.label}
            width={640}
            height={400}
          />
          <figcaption>{clip.caption}</figcaption>
        </div>
      </div>
    </figure>
  )
}
