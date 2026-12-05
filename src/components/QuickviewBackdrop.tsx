import { useEffect, useState } from "react"
import Topography from "./reactbits/Topography"

const darkQuery = "(prefers-color-scheme: dark)"
const isDark = () => typeof window !== "undefined" && !!window.matchMedia?.(darkQuery).matches

/**
 * Quickview's background: a contour-line landscape in the page's ink that
 * rises under the pointer and sends a ripple out from each click. A wash
 * behind the reading column keeps the text clear. Without WebGL2 the page
 * simply shows its plain background.
 */
export default function QuickviewBackdrop() {
  const [dark, setDark] = useState(isDark)

  useEffect(() => {
    const scheme = window.matchMedia?.(darkQuery)
    const change = () => setDark(!!scheme?.matches)
    scheme?.addEventListener?.("change", change)
    return () => scheme?.removeEventListener?.("change", change)
  }, [])

  // Scrolling swings the camera from a low view of the hills toward a map
  // seen from above, and the hills swell midway. Still with reduced motion.
  const [view, setView] = useState({ tilt: 30, lift: 1.15 })
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    let raf = 0
    const update = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const t = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      setView({ tilt: Math.round(30 + 34 * t), lift: +(1.15 + 0.5 * Math.sin(t * Math.PI)).toFixed(2) })
    }
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", schedule, { passive: true })
    return () => {
      window.removeEventListener("scroll", schedule)
      window.cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="rs-backdrop" aria-hidden="true">
      <Topography
        className="rs-topo"
        color={dark ? "#ecece6" : "#1b1b1b"}
        lightMode={!dark}
        lineCount={26}
        lineWidth={1}
        elevation={view.lift}
        tilt={view.tilt}
        speed={0.12}
        glow={dark ? 0.35 : 0}
        fog={0.45}
        opacity={dark ? 0.5 : 0.42}
        mouseStrength={0.75}
        mouseRadius={1.1}
        trail={0.4}
        parallax={0.35}
        clickEffect="pulse"
        markers="plus"
        dpr={1.5}
      />
      <div className="rs-wash" />
    </div>
  )
}
