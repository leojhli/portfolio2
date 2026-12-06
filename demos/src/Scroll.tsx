import { useCurrentFrame } from "remotion"
import { H, Loop, THEMES, W, ramp, type Props } from "./shared"

// A paper scroll unrolling, lines of writing on it, one of them lit.
const LINES = [0.78, 0.92, 0.6, 0.86, 0.7]

export default function Scroll({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const open = ramp(frame, 14, 64)
  const width = 560
  const x = (W - width) / 2
  const top = 46
  const full = 480
  const bottom = top + 22 + full * open
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        <defs>
          <clipPath id="sheet">
            <rect x={x} y={top} width={width} height={bottom - top} />
          </clipPath>
        </defs>
        <rect x={x + 14} y={top + 8} width={width - 28} height={bottom - top - 8} fill="none" stroke={t.ink} strokeWidth={4} />
        <g clipPath="url(#sheet)">
          {LINES.map((len, i) => {
            const y = top + 80 + i * 80
            const write = ramp(frame, 60 + i * 16, 90 + i * 16)
            const hot = i === 3
            return (
              <rect
                key={i}
                x={x + 70}
                y={y}
                width={(width - 140) * len * write}
                height={hot ? 30 : 24}
                rx={14}
                fill={hot ? accent : t.line}
              />
            )
          })}
        </g>
        {[top, bottom].map((y, i) => (
          <g key={i}>
            <rect x={x - 6} y={y - 12} width={width + 12} height={24} rx={12} fill={t.bg} stroke={t.ink} strokeWidth={4} />
            <circle cx={x - 6} cy={y} r={9} fill={t.bg} stroke={t.ink} strokeWidth={4} />
            <circle cx={x + width + 6} cy={y} r={9} fill={t.bg} stroke={t.ink} strokeWidth={4} />
          </g>
        ))}
      </svg>
    </Loop>
  )
}
