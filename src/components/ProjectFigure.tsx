import { useEffect, useRef } from "react"
import { figureFor, project } from "../effects/projectFigures"

const reducedMotion = () =>
  typeof requestAnimationFrame === "undefined" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** A small rotating point figure beside a project. Decorative: the project's
 *  text says everything, so the canvas is hidden from assistive tech. It only
 *  animates while on screen, and it can be dragged sideways to turn it. */
export default function ProjectFigure({ id }: { id: string }) {
  const figure = figureFor(id)
  const wrap = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    const box = wrap.current
    const ctx = el?.getContext?.("2d")
    if (!figure || !el || !box || !ctx) return

    const still = reducedMotion()
    let yaw = -0.6
    let drift = 0
    let dragX: number | null = null
    let visible = false
    let raf = 0
    let last = 0
    let ink = "#141414"
    let accent = "#00aab8"

    const readColours = () => {
      const style = getComputedStyle(box)
      ink = style.getPropertyValue("--rs-fg").trim() || ink
      accent = style.getPropertyValue("--accent").trim() || accent
    }

    const size = () => {
      const rect = el.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      el.width = Math.max(1, Math.round(rect.width * dpr))
      el.height = Math.max(1, Math.round(rect.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      return rect
    }
    let rect = size()
    readColours()

    const draw = () => {
      const { width: w, height: h } = rect
      ctx.clearRect(0, 0, w, h)
      const dots = project(figure.points, yaw + Math.sin(drift) * 0.35, 0.42, w, h)
      for (const d of dots) {
        const near = Math.min(1, Math.max(0, 0.5 - d.depth * 0.45))
        ctx.globalAlpha = d.hot ? 0.55 + near * 0.45 : 0.18 + near * 0.4
        ctx.fillStyle = d.hot ? accent : ink
        const r = (d.hot ? 1.15 : 0.85) + near * 0.5
        ctx.fillRect(d.sx - r / 2, d.sy - r / 2, r, r)
      }
      ctx.globalAlpha = 1
    }

    const tick = (now: number) => {
      raf = 0
      const dt = last ? Math.min(64, now - last) : 16
      last = now
      if (dragX === null) drift += dt * 0.00045
      draw()
      if (visible && !still) raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (!raf && typeof requestAnimationFrame !== "undefined") {
        last = 0
        raf = requestAnimationFrame(tick)
      }
    }
    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    draw()

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            if (visible && !still) start()
            else stop()
          })
        : null
    io?.observe(el)

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            rect = size()
            draw()
          })
        : null
    ro?.observe(el)

    const scheme = window.matchMedia?.("(prefers-color-scheme: dark)")
    const onScheme = () => {
      readColours()
      draw()
    }
    scheme?.addEventListener?.("change", onScheme)

    const down = (e: PointerEvent) => {
      dragX = e.clientX
      el.setPointerCapture?.(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (dragX === null) return
      yaw += (e.clientX - dragX) * 0.012
      dragX = e.clientX
      if (still || !visible) draw()
    }
    const up = () => {
      dragX = null
    }
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)

    return () => {
      stop()
      io?.disconnect()
      ro?.disconnect()
      scheme?.removeEventListener?.("change", onScheme)
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
    }
  }, [figure])

  if (!figure) return null
  return (
    <figure ref={wrap} className="rs-figure">
      <canvas ref={canvas} aria-hidden="true" />
      <figcaption>{figure.caption}</figcaption>
    </figure>
  )
}
