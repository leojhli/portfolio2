import { useId, useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react"
import { monogramParts, monogramViewBox } from "../content/monogram"
import { morphFrame } from "../effects/monogramMorph"
import { usePrefs } from "../state/preferences"

// The order 李 is written in (木: 横, 竖, 点, 撇, 捺; then 子), and the
// direction each piece of the logo is drawn in, in degrees (y points down).
const strokes: Record<string, number> = {
  "upper-left": -20,
  "upper-right": 70,
  dot: 110,
  "left-leg": 144,
  "right-leg": 36,
  "lower-hook": 80,
  counter: -14,
}
const order = ["upper-left", "upper-right", "dot", "left-leg", "right-leg", "lower-hook", "counter"]

function bounds(d: string) {
  const values = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [0, 0]
  const xs = values.filter((_, i) => i % 2 === 0)
  const ys = values.filter((_, i) => i % 2 === 1)
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  const y0 = Math.min(...ys), y1 = Math.max(...ys)
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, reach: Math.hypot(x1 - x0, y1 - y0) / 2 + 24 }
}

const MORPH_MS = 900
const INTRO_HOLD_MS = 1800

const calm = () =>
  typeof requestAnimationFrame === "undefined" ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * The pieces of 李 are the letters of "Leo Li". Pointing at (or focusing)
 * the link around the logo unfolds it into the word; leaving folds it back.
 * With `intro`, it opens as "Leo Li" and folds into 李 once.
 */
function useUnfold(svg: RefObject<SVGSVGElement | null>, on: boolean, intro: boolean) {
  useLayoutEffect(() => {
    const el = svg.current
    if (!on || !el) return
    const paths = new Map<string, SVGPathElement>()
    el.querySelectorAll<SVGPathElement>("path[data-part]").forEach((p) => paths.set(p.dataset.part!, p))
    let t = 0
    let goal = 0
    let raf = 0
    let last = 0
    let hold = 0

    const paint = () => {
      const f = morphFrame(t)
      for (const part of f.parts) {
        const p = paths.get(part.id)
        if (!p) continue
        p.setAttribute("d", part.d)
        p.style.opacity = part.opacity < 1 ? String(part.opacity) : ""
      }
      el.setAttribute("viewBox", f.viewBox)
      el.style.width = t > 0 ? "auto" : ""
      el.style.aspectRatio = t > 0 ? String(f.aspect) : ""
      el.dataset.unfolded = t > 0.5 ? "true" : "false"
    }
    const tick = (now: number) => {
      const dt = last ? now - last : 16
      last = now
      const step = dt / MORPH_MS
      t = goal > t ? Math.min(goal, t + step) : Math.max(goal, t - step)
      paint()
      raf = t === goal ? 0 : requestAnimationFrame(tick)
    }
    const go = (to: number) => {
      window.clearTimeout(hold)
      goal = to
      if (calm()) {
        t = to
        paint()
        return
      }
      if (!raf && t !== goal) {
        last = 0
        raf = requestAnimationFrame(tick)
      }
    }

    if (intro && !calm()) {
      t = goal = 1
      paint()
      hold = window.setTimeout(() => go(0), INTRO_HOLD_MS)
    }

    const host = el.closest<HTMLElement>("a, button") ?? el.parentElement!
    const enter = (e: PointerEvent) => e.pointerType !== "touch" && go(1)
    const leave = (e: PointerEvent) => e.pointerType !== "touch" && go(0)
    const focus = () => host.matches(":focus-visible") && go(1)
    const blur = () => go(0)
    host.addEventListener("pointerenter", enter)
    host.addEventListener("pointerleave", leave)
    host.addEventListener("focus", focus)
    host.addEventListener("blur", blur)
    return () => {
      window.clearTimeout(hold)
      if (raf) cancelAnimationFrame(raf)
      host.removeEventListener("pointerenter", enter)
      host.removeEventListener("pointerleave", leave)
      host.removeEventListener("focus", focus)
      host.removeEventListener("blur", blur)
      t = 0
      paint()
    }
  }, [svg, on, intro])
}

/**
 * The 李 monogram. With `write`, it is drawn stroke by stroke in the order
 * the character is written, like a brush, then holds. Otherwise it unfolds
 * into "Leo Li" when its link is pointed at (see useUnfold).
 */
export default function Logo({ write = false, pace = 1, intro = false }: { write?: boolean; pace?: number; intro?: boolean }) {
  const { mode } = usePrefs()
  const uid = useId().replace(/:/g, "")
  const ref = useRef<SVGSVGElement>(null)
  useUnfold(ref, mode !== "ascii" && !write, intro)
  if (mode === "ascii")
    return (
      <span aria-hidden="true" className="text-sm tracking-tight">
        [LL]
      </span>
    )
  return (
    <svg
      ref={ref}
      width="44"
      height="56"
      viewBox={monogramViewBox}
      className={write ? "surname-mark surname-mark-write" : "surname-mark"}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {write && (
        <defs>
          {monogramParts.map((part) => {
            const { cx, cy, reach } = bounds(part.d)
            const index = order.indexOf(part.id)
            const style = {
              "--from": `${-2 * reach}px`,
              animationDuration: `${0.36 * pace}s`,
              animationDelay: `${(0.12 + index * 0.3) * pace}s`,
            } as CSSProperties
            return (
              <mask key={part.id} id={`${uid}-${part.id}`} maskUnits="userSpaceOnUse" x="-400" y="-400" width="1800" height="2000">
                <g transform={`rotate(${strokes[part.id] ?? 0} ${cx} ${cy})`}>
                  <rect className="stroke-wipe" style={style} x={cx - reach} y={cy - reach} width={reach * 2} height={reach * 2} fill="#fff" />
                </g>
              </mask>
            )
          })}
        </defs>
      )}
      {monogramParts.map((part) => (
        <path
          key={part.id}
          data-part={part.id}
          className={`mark-${part.tone}`}
          fillRule="evenodd"
          d={part.d}
          mask={write ? `url(#${uid}-${part.id})` : undefined}
        />
      ))}
    </svg>
  )
}
