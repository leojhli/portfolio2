import { useEffect, useRef, useState } from "react"
import type { DemoClip } from "../content/data"

const darkQuery = "(prefers-color-scheme: dark)"
const isDark = () => typeof window !== "undefined" && !!window.matchMedia?.(darkQuery).matches
const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * A short, silent, text-free loop beside a project. On wide screens it sits
 * in the empty right margin and plays while it's on screen; narrower, it
 * stays folded behind a small button so the bullets read first. It follows
 * the visitor's colour scheme like Quickview does, and nothing but the poster
 * loads until the clip is about to be seen.
 */
export default function ProjectDemo({ id, clip }: { id: string; clip: DemoClip }) {
  const [open, setOpen] = useState(false)
  const [near, setNear] = useState(false)
  const [dark, setDark] = useState(isDark)
  const video = useRef<HTMLVideoElement>(null)
  const inView = useRef(false)
  const body = `rs-demo-${id}`
  const file = `${clip.base}-${dark ? "dark" : "light"}`

  useEffect(() => {
    const scheme = window.matchMedia?.(darkQuery)
    const onChange = () => setDark(isDark())
    scheme?.addEventListener?.("change", onChange)
    return () => scheme?.removeEventListener?.("change", onChange)
  }, [])

  useEffect(() => {
    const el = video.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true)
        inView.current = entry.intersectionRatio >= 0.4
        if (inView.current && !reducedMotion()) void el.play?.()?.catch?.(() => {})
        else el.pause?.()
      },
      { rootMargin: "200px 0px", threshold: [0, 0.4] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // The source arrives (or changes with the colour scheme) after the clip is
  // already in view, so start it then too.
  useEffect(() => {
    if (near && inView.current && !reducedMotion()) void video.current?.play?.()?.catch?.(() => {})
  }, [near, file])

  return (
    <figure className="rs-demo" data-open={open}>
      <button type="button" className="rs-demo-toggle" aria-expanded={open} aria-controls={body} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide preview ↑" : "Preview ▶"}
      </button>
      <div id={body} className="rs-demo-body" inert={!open || undefined}>
        <div>
          <video
            ref={video}
            src={near ? `${file}.mp4` : undefined}
            poster={`${file}.webp`}
            muted
            loop
            playsInline
            preload="none"
            aria-label={clip.label}
            width={640}
            height={400}
          />
        </div>
      </div>
    </figure>
  )
}
