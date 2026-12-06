import type { CSSProperties, ReactNode } from "react"
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion"

export const W = 960
export const H = 600
export const FPS = 30
export const DURATION = 180

export const SANS = "Inter, sans-serif"
export const MONO = "'JetBrains Mono', monospace"

/** Fades the whole clip in and out so the loop on the site has no hard cut. */
export function Loop({ children, bg }: { children: ReactNode; bg: string }) {
  const frame = useCurrentFrame()
  const { durationInFrames } = useVideoConfig()
  const opacity = interpolate(frame, [0, 8, durationInFrames - 10, durationInFrames - 1], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  return (
    <AbsoluteFill style={{ background: bg }}>
      <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  )
}

/** 0 → 1 between two frames, eased. */
export function ramp(frame: number, from: number, to: number) {
  const t = interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  return 1 - Math.pow(1 - t, 3)
}

export function Label({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ font: `500 22px/1.2 ${MONO}`, letterSpacing: ".06em", textTransform: "uppercase", ...style }}>
      {children}
    </div>
  )
}
