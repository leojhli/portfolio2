import type { MouseEvent } from "react"
import { flushSync } from "react-dom"
import { setQuickTheme, useQuickDark, type QuickTheme } from "../state/quickTheme"

type ViewTransitionStart = (update: () => void) => { finished: Promise<void>; ready?: Promise<void> }

// Where the browser can, the new theme spreads in a circle from the switch.
// Elsewhere, and with reduced motion, the colours simply change.
function switchTheme(theme: QuickTheme, event: MouseEvent<HTMLButtonElement>) {
  const start = (document as Document & { startViewTransition?: ViewTransitionStart }).startViewTransition
  const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  const root = document.documentElement
  if (typeof start !== "function" || still || root.dataset.modeTransition !== undefined) return setQuickTheme(theme)
  const box = event.currentTarget.getBoundingClientRect()
  root.style.setProperty("--vt-x", `${box.left + box.width / 2}px`)
  root.style.setProperty("--vt-y", `${box.top + box.height / 2}px`)
  root.dataset.themeTransition = ""
  try {
    const transition = start.call(document, () => flushSync(() => setQuickTheme(theme)))
    transition.ready?.catch(() => {})
    const end = () => delete root.dataset.themeTransition
    transition.finished.then(end, end)
    // A background tab can hold a transition; never leave the flag behind.
    setTimeout(end, 1200)
  } catch {
    delete root.dataset.themeTransition
    setQuickTheme(theme)
  }
}

/**
 * Quickview's light/dark switch: a sun whose rays fold away as a shadow
 * slides across it into a crescent moon. The choice is remembered.
 * The new colours spread from the switch in a widening circle.
 */
export default function ThemeToggle() {
  const dark = useQuickDark()
  return (
    <button
      type="button"
      className="rs-theme"
      onClick={(event) => switchTheme(dark ? "light" : "dark", event)}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      data-dark={dark}
    >
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <mask id="rs-theme-cut">
          <rect width="20" height="20" fill="#fff" />
          <circle className="rs-theme-shadow" cx="14" cy="6.6" r="4.8" fill="#000" />
        </mask>
        <circle className="rs-theme-body" cx="10" cy="10" r="5.6" fill="currentColor" mask="url(#rs-theme-cut)" />
        <g className="rs-theme-rays" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M10 1.8v1.6M10 16.6v1.6M1.8 10h1.6M16.6 10h1.6M4.2 4.2l1.1 1.1M14.7 14.7l1.1 1.1M4.2 15.8l1.1-1.1M14.7 5.3l1.1-1.1" />
        </g>
      </svg>
    </button>
  )
}
