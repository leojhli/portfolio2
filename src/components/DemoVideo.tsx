import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { DemoVideo as DemoVideoData } from "../content/data"
import "./demo-video.css"

/**
 * A "Watch the demo" button that opens the full demo video, with sound and
 * controls, in an overlay. Nothing is downloaded until it is opened.
 */
export default function DemoVideo({
  video,
  title,
  className,
  label = "Watch the demo ▶",
}: {
  video: DemoVideoData
  title: string
  className?: string
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      openerRef.current?.focus()
    }
  }, [open])

  return (
    <>
      <button ref={openerRef} type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open &&
        createPortal(
          <div
            className="demo-video-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={`${title} demo video`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false)
            }}
          >
            <div className="demo-video-frame">
              <video src={video.src} poster={video.poster} controls autoPlay playsInline preload="auto" />
              <button ref={closeRef} type="button" className="demo-video-close" onClick={() => setOpen(false)}>
                Close ✕
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
