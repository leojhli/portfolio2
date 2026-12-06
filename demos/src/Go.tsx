import { useCurrentFrame } from "remotion"
import { H, Loop, THEMES, W, ramp, type Props } from "./shared"

// A 9×9 board filling up: before each stone lands, a ring in the accent
// marks the point the search picked.
const MOVES: [number, number][] = [[4, 4], [2, 6], [6, 2], [2, 2], [6, 6], [3, 4], [5, 4], [4, 6], [4, 2], [6, 4], [2, 4], [5, 6]]
const STEP = 15
const START = 18

export default function Go({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const size = 500
  const gap = size / 8
  const x0 = (W - size) / 2
  const y0 = (H - size) / 2
  const at = (i: number) => i * gap
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        <g transform={`translate(${x0} ${y0})`}>
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} stroke={t.line} strokeWidth={3}>
              <line x1={0} y1={at(i)} x2={size} y2={at(i)} />
              <line x1={at(i)} y1={0} x2={at(i)} y2={size} />
            </g>
          ))}
          {MOVES.map(([a, b], i) => {
            const pick = START + i * STEP
            const ring = ramp(frame, pick, pick + 10)
            const fade = 1 - ramp(frame, pick + 8, pick + 16)
            const land = ramp(frame, pick + 8, pick + 14)
            if (frame < pick) return null
            const black = i % 2 === 0
            return (
              <g key={i}>
                <circle cx={at(a)} cy={at(b)} r={12 + ring * 24} fill="none" stroke={accent} strokeWidth={5} opacity={ring * fade} />
                <circle
                  cx={at(a)}
                  cy={at(b)}
                  r={27 * land}
                  fill={black ? t.ink : t.bg}
                  stroke={t.ink}
                  strokeWidth={4}
                />
              </g>
            )
          })}
        </g>
      </svg>
    </Loop>
  )
}
