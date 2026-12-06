import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react"
import type { Project } from "../content/data"

/** How far the ring turns on its own, in degrees per second. */
const DRIFT = 7
/** Degrees the ring turns per pixel dragged. */
const DRAG = 0.35
/** Pixels a press may travel and still count as a click. */
const CLICK_SLOP = 6
/** Cover width plus the gap beside it, in pixels; sets the ring's radius. */
const COVER_SPAN = 190

const coverOf = (project: Project) => project.cover ?? project.poster ?? project.image

/**
 * A cover's picture. The cover ring and any other place that shows a project
 * thumbnail read the picture from `Project.cover` through this one slot, so a
 * different thumbnail treatment (a dot pattern, say) can replace it here.
 * Projects without a picture get a type-only cover in their accent colour.
 */
export function CoverMedia({ project }: { project: Project }) {
  const src = coverOf(project)
  return (
    <span className="pr-cover-media" data-project={project.id} data-src={src}>
      {src ? (
        <img src={src} alt="" loading="lazy" decoding="async" draggable={false} />
      ) : (
        <span className="pr-cover-type" aria-hidden="true">
          {project.title}
        </span>
      )}
    </span>
  )
}

/** Opens a project's entry in the list below: scrolls to it and lights it up. */
export function openProject(id: string) {
  const entry = document.getElementById(`project-${id}`)
  if (!entry) return
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  entry.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" })
  entry.removeAttribute("data-opened")
  // Restart the highlight even when the same cover is clicked twice.
  void entry.offsetWidth
  entry.setAttribute("data-opened", "")
  history.replaceState(null, "", `#project-${id}`)
}

/**
 * Projects as covers standing on a slowly turning ring. Drag to spin it,
 * point at it to hold it still, and click a cover to open that project.
 * Focusing a cover with the keyboard turns it to the front. Visitors who
 * prefer reduced motion get a ring that only turns when asked.
 */
export default function ProjectRing({ projects }: { projects: Project[] }) {
  const ring = useRef<HTMLDivElement>(null)
  const angle = useRef(0)
  const target = useRef<number | null>(null)
  const velocity = useRef(0)
  const held = useRef(false)
  const drag = useRef<{ id: number; x: number; last: number; time: number; moved: number } | null>(null)
  const suppressClick = useRef(false)
  /** After a drag, the ring settles on the nearest cover once it slows. */
  const settle = useRef(false)
  const step = 360 / Math.max(projects.length, 1)
  // Few covers still stand on a ring rather than a flat triangle.
  const radius = Math.max(200, Math.round(COVER_SPAN / (2 * Math.tan(Math.PI / Math.max(projects.length, 3)))))

  useEffect(() => {
    const element = ring.current
    if (!element) return
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const covers = Array.from(element.querySelectorAll<HTMLElement>(".pr-cover"))
    let raf = 0
    let then = performance.now()
    let visible = true

    const paint = () => {
      element.style.setProperty("--ring-turn", `${angle.current}deg`)
      // Each cover knows how squarely it faces the viewer, from 1 (front) to
      // -1 (back), so the styles can dim and blur the far side.
      covers.forEach((cover, index) => {
        const facing = Math.cos(((index * step + angle.current) * Math.PI) / 180)
        cover.style.setProperty("--facing", facing.toFixed(3))
        cover.toggleAttribute("data-front", facing > 0.94)
        // Past the side, a cover shows its plain back rather than a mirror image.
        const angleOnRing = ((((index * step + angle.current) % 360) + 360) % 360)
        cover.toggleAttribute("data-back", angleOnRing > 90 && angleOnRing < 270)
      })
    }

    const frame = (now: number) => {
      const dt = Math.min((now - then) / 1000, 0.05)
      then = now
      if (!drag.current) {
        if (target.current !== null) {
          const gap = target.current - angle.current
          angle.current += gap * Math.min(1, dt * 7)
          if (Math.abs(gap) < 0.05) {
            angle.current = target.current
            target.current = null
          }
        } else if (Math.abs(velocity.current) > 0.5) {
          angle.current += velocity.current * dt
          velocity.current *= Math.pow(0.04, dt)
        } else if (settle.current) {
          settle.current = false
          velocity.current = 0
          target.current = Math.round(angle.current / step) * step
        } else {
          velocity.current = 0
          if (!still && !held.current) angle.current -= DRIFT * dt
        }
      }
      paint()
      raf = visible ? requestAnimationFrame(frame) : 0
    }

    paint()
    // Without animation frames (a test page, say) the ring stands still.
    if (typeof requestAnimationFrame !== "function") return

    // Stop drawing while the ring is off screen.
    const watch =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            if (visible && !raf) {
              then = performance.now()
              raf = requestAnimationFrame(frame)
            }
          })
        : null
    watch?.observe(element)
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      watch?.disconnect()
    }
  }, [step])

  /** Turns the ring the short way round until cover `index` faces front. */
  const bringToFront = (index: number) => {
    const wanted = -index * step
    const turns = Math.round((angle.current - wanted) / 360)
    target.current = wanted + turns * 360
    velocity.current = 0
  }

  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    drag.current = { id: event.pointerId, x: event.clientX, last: event.clientX, time: performance.now(), moved: 0 }
    target.current = null
    velocity.current = 0
    suppressClick.current = false
  }
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.last
    const now = performance.now()
    d.moved += Math.abs(dx)
    if (d.moved > CLICK_SLOP && !event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId)
      suppressClick.current = true
    }
    angle.current += dx * DRAG
    const dt = Math.max((now - d.time) / 1000, 0.001)
    velocity.current = velocity.current * 0.6 + ((dx * DRAG) / dt) * 0.4
    d.last = event.clientX
    d.time = now
  }
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    // A press that rests before letting go should not fling the ring.
    if (performance.now() - d.time > 80) velocity.current = 0
    velocity.current = Math.max(-720, Math.min(720, velocity.current))
    settle.current = d.moved > CLICK_SLOP
    drag.current = null
    // The click that ends a drag fires right after this; later ones are real.
    setTimeout(() => (suppressClick.current = false), 0)
  }

  return (
    <div
      className="pr-stage"
      onPointerEnter={() => (held.current = true)}
      onPointerLeave={() => (held.current = false)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className="pr-ring" ref={ring} style={{ "--radius": `${radius}px` } as CSSProperties}>
        {projects.map((project, index) => (
          <a
            key={project.id}
            className="pr-cover"
            href={`#project-${project.id}`}
            style={{ "--accent": project.accent, "--slot": `${index * step}deg` } as CSSProperties}
            draggable={false}
            onFocus={(event) => {
              held.current = true
              // Only keyboard focus turns the ring; a press is a drag or a click.
              if (event.currentTarget.matches(":focus-visible")) bringToFront(index)
            }}
            onBlur={() => (held.current = false)}
            onClick={(event) => {
              event.preventDefault()
              if (suppressClick.current) {
                suppressClick.current = false
                return
              }
              bringToFront(index)
              openProject(project.id)
            }}
          >
            <CoverMedia project={project} />
            <span className="pr-cover-caption">
              <span className="pr-cover-title">{project.title}</span>
              <span className="pr-cover-tech">{project.technologies.slice(0, 3).join(" · ")}</span>
            </span>
          </a>
        ))}
      </div>
      <span className="pr-floor" aria-hidden="true" />
    </div>
  )
}
