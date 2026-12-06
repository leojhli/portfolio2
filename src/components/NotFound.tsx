import { useEffect, useRef, useState } from "react"
import { getContent } from "../content/data"
import { monogramParts, monogramViewBox } from "../content/monogram"
import { commandShortcut, openCommandMenu } from "../state/commands"
import Logo from "./Logo"
import "../resume.css"

const c = getContent()

type Shape = "404" | "li"
// A spot in a shape, and which piece of the 李 mark it belongs to.
type Spot = { x: number; y: number; tone: number }
// Each dot has a spot in the 404 (home) and one in the mark, and eases
// toward whichever it is heading for (next) once its wait is over.
type Dot = Spot & { vx: number; vy: number; tx: number; ty: number; home: Spot; mark: Spot; next: Spot; wait: number; k: number; mix: number }

// The field keeps this shape whatever its width.
const ASPECT = 240 / 520
// 0 is ink (the page's text colour), 1 coral, 2 blue: the logo's own pieces.
const TONE_OF: Record<string, number> = { ink: 0, coral: 1, blue: 2 }
const TONES = {
  light: ["", "#ce395e", "#176dc3"],
  dark: ["", "#ff6b80", "#66dfff"],
}
const HOLD = 4200

/** Draws a shape off-screen and returns the grid spots it covers. */
function sample(width: number, height: number, step: number, draw: (g: CanvasRenderingContext2D) => void): Spot[] {
  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil(width)
  canvas.height = Math.ceil(height)
  const g = canvas.getContext("2d", { willReadFrequently: true })
  if (!g) return []
  draw(g)
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height)
  const spots: Spot[] = []
  for (let y = step / 2; y < height; y += step)
    for (let x = step / 2; x < width; x += step) {
      const i = (Math.floor(y) * canvas.width + Math.floor(x)) * 4
      if (data[i + 3] < 128) continue
      // Each piece was painted in a pure channel: red coral, green blue, blue ink.
      const tone = data[i] > 128 ? 1 : data[i + 1] > 128 ? 2 : 0
      spots.push({ x, y, tone })
    }
  return spots
}

function shapes(width: number, height: number, step: number) {
  const digits = sample(width, height, step, (g) => {
    let size = height * 0.98
    g.font = `800 ${size}px "Hanken Grotesk", "Noto Sans SC", sans-serif`
    const wide = g.measureText("404").width
    if (wide > width * 0.94) size *= (width * 0.94) / wide
    g.font = `800 ${size}px "Hanken Grotesk", "Noto Sans SC", sans-serif`
    const m = g.measureText("404")
    g.fillStyle = "#00f"
    g.textAlign = "center"
    g.textBaseline = "alphabetic"
    g.fillText("404", width / 2, height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  })
  // The mark's strokes are thin beside the digits, so it is sampled on a
  // finer grid; that also gives it about as many dots as the 404.
  const [vx, vy, vw, vh] = monogramViewBox.split(" ").map(Number)
  const mark = sample(width, height, step * 0.5, (g) => {
    const scale = (height * 0.96) / vh
    g.translate(width / 2 - (vx + vw / 2) * scale, height / 2 - (vy + vh / 2) * scale)
    g.scale(scale, scale)
    for (const part of monogramParts) {
      g.fillStyle = ["#00f", "#f00", "#0f0"][TONE_OF[part.tone] ?? 0]
      g.fill(new Path2D(part.d), "evenodd")
    }
  })
  return { "404": digits, li: mark } as Record<Shape, Spot[]>
}

/**
 * The 404 itself, spelled in dots. The dots shy away from the pointer, and
 * every few seconds, or on a press, they gather into the 李 mark and back.
 * Visitors who prefer reduced motion get the dots standing still, and a
 * press swaps the two at once.
 */
function DotField() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [shape, setShape] = useState<Shape>("404")
  const flip = useRef<() => void>(() => {})

  useEffect(() => {
    const element = canvas.current
    const g = element?.getContext("2d")
    if (!element || !g) return
    const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const scheme = window.matchMedia?.("(prefers-color-scheme: dark)")
    let width = 0
    let height = 0
    let step = 8
    let dots: Dot[] = []
    let current: Shape = "404"
    let raf = 0
    let timer = 0
    let last = 0
    const pointer = { x: 0, y: 0, on: false }
    let ink = "#141414"
    let tones = TONES.light

    const colours = () => {
      ink = getComputedStyle(element).color || ink
      tones = scheme?.matches ? TONES.dark : TONES.light
    }

    // Lays the two shapes out for the current size. The dots already on
    // screen keep their places and travel to their new spots.
    const build = (snap: boolean) => {
      width = element.clientWidth
      height = Math.round(width * ASPECT)
      if (!width) return
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      element.width = Math.round(width * ratio)
      element.height = Math.round(height * ratio)
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      step = Math.min(10, Math.max(6, width / 64))
      const laid = shapes(width, height, step)
      // Both shapes get the same number of dots: the smaller one doubles up
      // some of its spots. Matching them left to right, loosely, makes the
      // change sweep across rather than scramble.
      const count = Math.max(laid["404"].length, laid.li.length)
      const order = (spots: Spot[]) => {
        const all = [...spots]
        for (let i = 0; all.length < count && spots.length; i++) all.push(spots[(i * 7919) % spots.length])
        return all
          .map((spot) => ({ spot, key: spot.x + Math.random() * step * 6 }))
          .sort((a, b) => a.key - b.key)
          .map(({ spot }) => spot)
      }
      const digits = order(laid["404"])
      const mark = order(laid.li)
      const old = dots
      dots = digits.map((spot, i) => {
        const here = current === "404" ? spot : mark[i]
        const previous = old[i]
        const start = snap ? here : previous ?? { x: Math.random() * width, y: Math.random() * height }
        return {
          x: start.x,
          y: start.y,
          vx: 0,
          vy: 0,
          tx: here.x,
          ty: here.y,
          tone: mark[i].tone,
          home: spot,
          mark: mark[i],
          next: here,
          wait: snap ? 0 : (start.x / width) * 14 + Math.random() * 10,
          k: 0.75 + Math.random() * 0.5,
          mix: current === "li" ? 1 : 0,
        }
      })
    }

    const draw = () => {
      g.clearRect(0, 0, width, height)
      const radius = step * 0.34
      for (const dot of dots) {
        // Packed closer in the mark, the dots shrink a little there.
        let r = radius * (1 - 0.3 * dot.mix)
        if (pointer.on && !still) {
          const d = Math.hypot(dot.x - pointer.x, dot.y - pointer.y)
          if (d < step * 9) r *= 1 + 0.5 * (1 - d / (step * 9))
        }
        // Dots take the colour of their piece of the mark as they arrive in it.
        g.fillStyle = dot.mix > 0.5 && dot.tone ? tones[dot.tone] : ink
        g.beginPath()
        g.arc(dot.x, dot.y, r, 0, Math.PI * 2)
        g.fill()
      }
    }

    const tick = (time: number) => {
      raf = 0
      const dt = last ? Math.min(3, (time - last) / (1000 / 60)) : 1
      last = time
      const reach = step * 9
      let moving = pointer.on
      for (const dot of dots) {
        if (dot.wait > 0) {
          dot.wait -= dt
          moving = true
          if (dot.wait <= 0) {
            dot.tx = dot.next.x
            dot.ty = dot.next.y
          }
        }
        if (dot.wait <= 0) {
          const goal = current === "li" ? 1 : 0
          dot.mix += (goal - dot.mix) * 0.08 * dt
          if (Math.abs(goal - dot.mix) > 0.01) moving = true
        }
        dot.vx = (dot.vx + (dot.tx - dot.x) * 0.045 * dot.k * dt) * Math.pow(0.86, dt)
        dot.vy = (dot.vy + (dot.ty - dot.y) * 0.045 * dot.k * dt) * Math.pow(0.86, dt)
        if (pointer.on) {
          const dx = dot.x - pointer.x
          const dy = dot.y - pointer.y
          const d = Math.hypot(dx, dy) || 1
          if (d < reach) {
            const push = (1 - d / reach) * 2.2 * dt
            dot.vx += (dx / d) * push
            dot.vy += (dy / d) * push
          }
        }
        dot.x += dot.vx * dt
        dot.y += dot.vy * dt
        if (Math.abs(dot.vx) + Math.abs(dot.vy) > 0.02 || Math.abs(dot.tx - dot.x) + Math.abs(dot.ty - dot.y) > 0.3) moving = true
      }
      draw()
      if (moving) raf = requestAnimationFrame(tick)
      else {
        last = 0
        schedule()
      }
    }
    const wake = () => {
      if (still) return draw()
      if (!raf) raf = requestAnimationFrame(tick)
    }
    // Between changes the shape holds for a few seconds.
    const schedule = () => {
      if (still || timer) return
      timer = window.setTimeout(() => {
        timer = 0
        change()
      }, HOLD)
    }

    const change = () => {
      current = current === "404" ? "li" : "404"
      setShape(current)
      window.clearTimeout(timer)
      timer = 0
      for (const dot of dots) {
        const to = current === "404" ? dot.home : dot.mark
        if (still) {
          Object.assign(dot, { x: to.x, y: to.y, tx: to.x, ty: to.y, next: to, mix: current === "li" ? 1 : 0 })
          continue
        }
        dot.next = to
        // A wave: the dots set off one side first, the far side a moment later.
        dot.wait = (dot.x / width) * 16 + Math.random() * 8
      }
      wake()
    }
    flip.current = change

    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect()
      pointer.x = event.clientX - box.left
      pointer.y = event.clientY - box.top
      pointer.on = true
      wake()
    }
    const leave = () => {
      pointer.on = false
      wake()
    }
    const recolour = () => {
      colours()
      draw()
    }

    colours()
    build(still)
    wake()
    // Laid out again once the page's typeface arrives, and on resizing.
    void document.fonts?.ready.then(() => {
      build(false)
      wake()
    })
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => {
      if (Math.abs(element.clientWidth - width) < 1) return
      build(true)
      draw()
    })
    resize?.observe(element)
    if (!still) {
      element.addEventListener("pointermove", move)
      element.addEventListener("pointerdown", move)
      element.addEventListener("pointerleave", leave)
    }
    scheme?.addEventListener?.("change", recolour)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      resize?.disconnect()
      element.removeEventListener("pointermove", move)
      element.removeEventListener("pointerdown", move)
      element.removeEventListener("pointerleave", leave)
      scheme?.removeEventListener?.("change", recolour)
    }
  }, [])

  return (
    <button
      type="button"
      className="nf-field"
      onClick={() => flip.current()}
      aria-label={
        shape === "404"
          ? "404, in dots. Press to gather them into 李, the site's mark"
          : "李, the site's mark, in dots. Press to turn it back into 404"
      }
    >
      <canvas ref={canvas} />
    </button>
  )
}

const readable = (path: string) => {
  try {
    return decodeURI(path)
  } catch {
    return path
  }
}

/** Shown for any address the site does not have. */
export default function NotFound() {
  const path = typeof window === "undefined" ? "" : readable(window.location.pathname)

  useEffect(() => {
    document.title = `Not found — ${c.profile.displayName}`
  }, [])

  return (
    <div className="rs-page nf-page">
      <header className="rs-top">
        <a className="rs-brand" href="/" aria-label={`${c.profile.displayName}, home`}>
          <Logo />
        </a>
        <nav aria-label="Modes">
          <a href="/">Home</a>
          <a href="/film">Film</a>
          <button type="button" className="cmdk-hint" onClick={openCommandMenu} aria-label="Open the command menu">
            {commandShortcut()}
          </button>
        </nav>
      </header>

      <main className="rs-main nf-main">
        <DotField />
        <p className="nf-code">
          404 · <code>{path}</code>
        </p>
        <h1>This page wandered off.</h1>
        <p className="rs-lead">Nothing lives at this address. It may have been mistyped, or the page has moved.</p>
        <ul className="nf-ways">
          <li>
            <a href="/">
              Go to the home page <span aria-hidden="true">→</span>
            </a>
          </li>
          <li>
            <a href="/film">Watch the film</a>
          </li>
          <li>
            <button type="button" onClick={openCommandMenu}>
              Search the site <kbd>{commandShortcut()}</kbd>
            </button>
          </li>
        </ul>
      </main>
    </div>
  )
}
