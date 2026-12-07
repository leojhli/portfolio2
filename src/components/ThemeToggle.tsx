import { setQuickTheme, useQuickDark } from "../state/quickTheme"

/**
 * Quickview's light/dark switch: a sun whose rays fold away as a shadow
 * slides across it into a crescent moon. The choice is remembered.
 */
export default function ThemeToggle() {
  const dark = useQuickDark()
  return (
    <button
      type="button"
      className="rs-theme"
      onClick={() => setQuickTheme(dark ? "light" : "dark")}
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
