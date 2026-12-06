import { useEffect, useRef, type CSSProperties } from "react"
import "../dotThumb.css"
import { coverRect, farthestCorner, halftone, revealAt, type HalftoneDot } from "../effects/halftone"

type Props = {
  /** The picture, from public/ or an imported asset. */
  src: string
  /** What the picture shows, read out in place of it. */
  alt: string
  /**
   * Leave unset to sharpen on hover or focus (or, on touch screens, once the
   * thumbnail is well in view). Set it to drive the picture from outside,
   * for example to sharpen the cover facing the visitor in a ring.
   */
  active?: boolean
  /** Where the crop sits, 0 to 1 on each axis, like `object-position`. */
  focus?: [number, number]
  className?: string
  style?: CSSProperties
}

/**
 * A project picture shown as a field of dots, in the ink of the 404 page's
 * dots, that sharpens into the real picture on hover. The sharp picture
 * spreads out from where the pointer came in, and the dots at its edge swell
 * and take on the picture's colours as it passes them; on leaving, it draws
 * back to where the pointer went out.
 *
 * Hovering anything inside the nearest `[data-dot-thumb]` ancestor counts,
 * so a whole card or list entry can sharpen its picture. The thumbnail takes
 * its size from CSS: give it a width and an aspect-ratio.
 *
 * Visitors who prefer reduced motion get the change at once.
 */
export default function DotThumbnail({ src, alt, active, focus, className = "", style }: Props) {
  const host = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // The latest `active`, read by the effect without restarting it.
  const drive = useRef<(on: boolean | undefined) => void>(() => {})
  const fx = focus?.[0] ?? 0.5
  const fy = focus?.[1] ?? 0.5

  useEffect(() => {
    const box = host.current
    const element = canvas.current
    const g = element?.getContext("2d")
    if (!box || !element || !g) return
    const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const touch = !!window.matchMedia?.("(hover: none)").matches
    const scheme = window.matchMedia?.("(prefers-color-scheme: dark)")
    const image = new Image()
    image.decoding = "async"
    // The sharp picture, cropped and scaled once per size, and a scratch
    // layer where it is masked to the reveal.
    const photo = document.createElement("canvas")
    const layer = document.createElement("canvas")
    let width = 0
    let height = 0
    let ratio = 1
    let step = 7
    let dots: HalftoneDot[] = []
    let ink = [20, 20, 20]
    let raf = 0
    let last = 0
    let reach = 0
    let goal = 0
    let ox = 0
    let oy = 0
    let controlled: boolean | undefined
    let hovered = false

    const band = () => step * 7
    const full = () => farthestCorner(ox, oy, width, height) + band()

    const readInk = () => {
      const match = getComputedStyle(box).color.match(/\d+(\.\d+)?/g)
      if (match) ink = match.slice(0, 3).map(Number)
    }

    // Lays out the dots and the sharp picture for the current size.
    const build = () => {
      width = box.clientWidth
      height = box.clientHeight
      if (!width || !height || !image.naturalWidth) return false
      ratio = Math.min(window.devicePixelRatio || 1, 2)
      for (const c of [element, photo, layer]) {
        c.width = Math.round(width * ratio)
        c.height = Math.round(height * ratio)
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      const crop = coverRect(image.naturalWidth, image.naturalHeight, width / height, [fx, fy])
      photo.getContext("2d")?.drawImage(image, crop.x, crop.y, crop.w, crop.h, 0, 0, photo.width, photo.height)
      // The same grid as the 404's dots, scaled for a small picture.
      step = Math.min(9, Math.max(5, width / 30))
      const cols = Math.ceil(width / step)
      const rows = Math.ceil(height / step)
      const small = document.createElement("canvas")
      small.width = cols
      small.height = rows
      const s = small.getContext("2d", { willReadFrequently: true })
      if (!s) return false
      s.imageSmoothingQuality = "high"
      s.drawImage(image, crop.x, crop.y, (cols * step * crop.w) / width, (rows * step * crop.h) / height, 0, 0, cols, rows)
      dots = halftone(s.getImageData(0, 0, cols, rows).data, cols, rows, step)
      if (reach > 0 && goal > 0) reach = goal = full()
      return true
    }

    const draw = () => {
      g.clearRect(0, 0, width, height)
      const edge = band()
      if (reach > 0) {
        const l = layer.getContext("2d")
        if (l) {
          l.globalCompositeOperation = "source-over"
          l.clearRect(0, 0, layer.width, layer.height)
          l.drawImage(photo, 0, 0)
          l.globalCompositeOperation = "destination-in"
          const fade = l.createRadialGradient(ox * ratio, oy * ratio, 0, ox * ratio, oy * ratio, reach * ratio)
          fade.addColorStop(Math.max(0, (reach - edge) / reach), "#000")
          fade.addColorStop(1, "rgba(0,0,0,0)")
          l.fillStyle = fade
          l.fillRect(0, 0, layer.width, layer.height)
          g.drawImage(layer, 0, 0, width, height)
        }
      }
      const radius = step * 0.46
      for (const dot of dots) {
        const t = reach > 0 ? revealAt(Math.hypot(dot.x - ox, dot.y - oy), reach, edge) : 0
        if (t >= 1) continue
        // At the edge of the reveal the dots swell, as the 404's do under
        // the pointer, and take the picture's own colour before fading.
        const r = radius * Math.sqrt(dot.size) * (1 + 0.7 * Math.sin(Math.PI * Math.min(1, t * 1.4)))
        const mix = Math.min(1, t * 2)
        const red = Math.round(ink[0] + (dot.r - ink[0]) * mix)
        const green = Math.round(ink[1] + (dot.g - ink[1]) * mix)
        const blue = Math.round(ink[2] + (dot.b - ink[2]) * mix)
        g.fillStyle = `rgba(${red},${green},${blue},${1 - t})`
        g.beginPath()
        g.arc(dot.x, dot.y, r, 0, Math.PI * 2)
        g.fill()
      }
    }

    const tick = (time: number) => {
      raf = 0
      const dt = last ? Math.min(3, (time - last) / (1000 / 60)) : 1
      last = time
      reach += (goal - reach) * (goal > reach ? 0.06 : 0.09) * dt
      if (Math.abs(goal - reach) < 0.5) reach = goal
      draw()
      if (reach !== goal) raf = requestAnimationFrame(tick)
      else last = 0
    }
    const wake = () => {
      if (still) {
        reach = goal
        return draw()
      }
      if (!raf) raf = requestAnimationFrame(tick)
    }

    // Sharpens from (x, y), or blurs back toward it.
    const aim = (on: boolean, x = width / 2, y = height / 2) => {
      if (on) {
        // A reveal already under way keeps its centre.
        if (reach <= 0) {
          ox = x
          oy = y
        }
        goal = full()
      } else {
        // A finished reveal draws back to where the pointer left.
        if (reach >= full() - 0.5) {
          ox = x
          oy = y
          reach = full()
        }
        goal = 0
      }
      wake()
    }
    drive.current = (on) => {
      controlled = on
      if (on !== undefined) aim(on)
      else aim(hovered)
    }

    const local = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect()
      return [
        Math.min(width, Math.max(0, event.clientX - rect.left)),
        Math.min(height, Math.max(0, event.clientY - rect.top)),
      ] as const
    }
    const trigger = (box.closest("[data-dot-thumb]") as HTMLElement | null) ?? box
    const enter = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      hovered = true
      if (controlled === undefined) aim(true, ...local(event))
    }
    const leave = (event: PointerEvent) => {
      if (event.pointerType === "touch") return
      hovered = false
      if (controlled === undefined) aim(false, ...local(event))
    }
    const focusIn = () => {
      hovered = true
      if (controlled === undefined) aim(true)
    }
    const focusOut = (event: FocusEvent) => {
      if (trigger.contains(event.relatedTarget as Node | null)) return
      hovered = false
      if (controlled === undefined) aim(false)
    }
    trigger.addEventListener("pointerenter", enter)
    trigger.addEventListener("pointerleave", leave)
    trigger.addEventListener("focusin", focusIn)
    trigger.addEventListener("focusout", focusOut)

    // With no pointer to hover, the picture sharpens once it is well in view.
    const seen =
      touch && typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            ([entry]) => {
              hovered = entry.isIntersecting
              if (controlled === undefined) aim(hovered)
            },
            { threshold: 0.75 },
          )
        : undefined
    seen?.observe(box)

    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            if (Math.abs(box.clientWidth - width) < 1 && Math.abs(box.clientHeight - height) < 1) return
            if (build()) draw()
          })
    resize?.observe(box)
    const recolour = () => {
      readInk()
      draw()
    }
    scheme?.addEventListener?.("change", recolour)

    image.onload = () => {
      readInk()
      if (!build()) return
      if (controlled) reach = goal = full()
      draw()
      box.dataset.ready = ""
    }
    image.src = src

    return () => {
      cancelAnimationFrame(raf)
      image.onload = null
      resize?.disconnect()
      seen?.disconnect()
      scheme?.removeEventListener?.("change", recolour)
      trigger.removeEventListener("pointerenter", enter)
      trigger.removeEventListener("pointerleave", leave)
      trigger.removeEventListener("focusin", focusIn)
      trigger.removeEventListener("focusout", focusOut)
      drive.current = () => {}
    }
  }, [src, fx, fy])

  useEffect(() => {
    drive.current(active)
  }, [active, src, fx, fy])

  return (
    <span ref={host} className={`dot-thumb ${className}`} style={style}>
      <canvas ref={canvas} role="img" aria-label={alt} />
    </span>
  )
}
