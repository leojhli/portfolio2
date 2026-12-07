import type { ReactNode } from "react"
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion"

export const W = 960
export const H = 600
export const FPS = 30
export const DURATION = 240

/** Quickview's own tokens (src/resume.css), so a clip sits on the page like
 *  part of it. Each clip is rendered once per theme. */
export type Theme = "light" | "dark"
export const THEMES: Record<Theme, { bg: string; ink: string; line: string; muted: string }> = {
  light: { bg: "#fbfbf9", ink: "#141414", line: "#dcdcd6", muted: "#9a9a96" },
  dark: { bg: "#0b0b0b", ink: "#f0f0ec", line: "#2c2c2a", muted: "#6b6b68" },
}
export type Props = { theme: Theme; accent: string }

/** Fades in and out so the loop on the site has no hard cut. */
export function Loop({ children, bg }: { children: ReactNode; bg: string }) {
  const frame = useCurrentFrame()
  const { durationInFrames } = useVideoConfig()
  const opacity = interpolate(frame, [0, 12, durationInFrames - 16, durationInFrames - 1], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  return (
    <AbsoluteFill style={{ background: bg }}>
      <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  )
}

/** 0 → 1 between two frames, eased out. */
export function ramp(frame: number, from: number, to: number) {
  const t = interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  return 1 - Math.pow(1 - t, 3)
}

/** Repeatable pseudo-random numbers, so every render draws the same scene. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
