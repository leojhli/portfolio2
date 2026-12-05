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

  return (
    <div className="rs-backdrop" aria-hidden="true">
      <Topography
        className="rs-topo"
        color={dark ? "#ecece6" : "#1b1b1b"}
        lightMode={!dark}
        lineCount={26}
        lineWidth={1}
        elevation={1.15}
        tilt={36}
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
