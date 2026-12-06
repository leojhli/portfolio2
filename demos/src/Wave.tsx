import { useCurrentFrame } from "remotion"
import { H, Loop, THEMES, W, ramp, type Props } from "./shared"

// A lecture's waveform flowing past, notes writing themselves underneath,
// and one gap in them lighting up.
const NOTES = [0.82, 0.64, 0.9, 0.48]

export default function Wave({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const left = 70
  const width = W - 140
  const mid = 170
  const points = Array.from({ length: 121 }, (_, i) => {
    const u = i / 120
    const env = Math.sin(u * Math.PI) * (0.55 + 0.45 * Math.abs(Math.sin(u * 7 + frame / 18)))
    const y = mid + Math.sin(u * 46 - frame / 4) * Math.sin(u * 13 + frame / 9) * 95 * env
    return `${left + u * width},${y.toFixed(1)}`
  }).join(" ")
  const gap = ramp(frame, 150, 170)
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        <polyline points={points} fill="none" stroke={t.ink} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        {NOTES.map((len, i) => {
          const y = 330 + i * 66
          const grow = ramp(frame, 24 + i * 26, 60 + i * 26)
          const hot = i === 2
          return (
            <g key={i}>
              <rect x={left} y={y} width={width * len * grow} height={26} rx={13} fill={t.line} />
              {hot && (
                <rect
                  x={left + width * 0.42}
                  y={y - 11}
                  width={width * 0.26}
                  height={48}
                  rx={24}
                  fill="none"
                  stroke={accent}
                  strokeWidth={5}
                  strokeDasharray="10 8"
                  opacity={gap}
                />
              )}
            </g>
          )
        })}
      </svg>
    </Loop>
  )
}
