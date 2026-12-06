import { useCurrentFrame } from "remotion"
import data from "./data/frames.json"
import { H, Loop, THEMES, W, ramp, type Props } from "./shared"

// Frames from a bursty camera (the real arrival times from the benchmark's
// WAIT run) streaming in: the ones inferred stand up in the accent, the
// dropped ones fall short and fade.
type Row = [number, boolean, number | null]
const ROWS = (data.wait as Row[]).filter(([t]) => t < 7)

export default function Stream({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const left = 60
  const width = W - 120
  const base = 420
  const now = (frame - 10) / 30
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        <line x1={left} y1={base} x2={left + width} y2={base} stroke={t.line} strokeWidth={3} />
        {ROWS.map(([time, done, ms], i) => {
          if (time > now) return null
          const x = left + (time / 7) * width
          const age = ramp(frame, 10 + time * 30, 22 + time * 30)
          if (done) {
            const h = 90 + ((ms ?? 200) / 540) * 250
            return <line key={i} x1={x} y1={base} x2={x} y2={base - h * age} stroke={accent} strokeWidth={10} strokeLinecap="round" />
          }
          return (
            <line key={i} x1={x} y1={base + 14} x2={x} y2={base + 14 + 60 * age} stroke={t.muted} strokeWidth={10} strokeLinecap="round" opacity={1 - 0.6 * age} />
          )
        })}
      </svg>
    </Loop>
  )
}
