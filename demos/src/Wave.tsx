import { useCurrentFrame } from "remotion"
import { H, Loop, THEMES, W, ramp, type Props } from "./shared"

// Did You Even Listen: a microphone picks up the lecture (rings in the
// accent, a level meter flowing out of it) while notes write themselves on
// a page; then a stretch of the notes gets marked, the way the plugin
// highlights what you missed.
const NOTE: number[][] = [
  [80, 50, 96],
  [60, 110, 44],
  [100, 40, 70],
  [46, 90, 64],
  [120, 56],
  [70, 44, 88],
]
const HOT = { line: 2, from: 1 }

export default function Wave({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const mic = { x: 170, y: 290 }
  const page = { x: 470, y: 70, w: 420, h: 460 }
  const mark = ramp(frame, 158, 180)
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        {/* Rings spreading from the mic while it records. */}
        {[0, 1, 2].map((k) => {
          const p = (((frame + k * 26) % 78) / 78)
          return <circle key={k} cx={mic.x} cy={mic.y} r={46 + p * 90} fill="none" stroke={accent} strokeWidth={4} opacity={(1 - p) * 0.7} />
        })}
        <rect x={mic.x - 26} y={mic.y - 58} width={52} height={92} rx={26} fill={t.bg} stroke={t.ink} strokeWidth={5} />
        {[0, 1, 2].map((k) => (
          <line key={k} x1={mic.x - 10} y1={mic.y - 30 + k * 16} x2={mic.x + 10} y2={mic.y - 30 + k * 16} stroke={t.line} strokeWidth={4} strokeLinecap="round" />
        ))}
        <path d={`M ${mic.x - 44} ${mic.y + 4} a 44 44 0 0 0 88 0`} fill="none" stroke={t.ink} strokeWidth={5} strokeLinecap="round" />
        <line x1={mic.x} y1={mic.y + 48} x2={mic.x} y2={mic.y + 82} stroke={t.ink} strokeWidth={5} strokeLinecap="round" />
        <line x1={mic.x - 28} y1={mic.y + 84} x2={mic.x + 28} y2={mic.y + 84} stroke={t.ink} strokeWidth={5} strokeLinecap="round" />

        {/* The level meter flowing from the mic to the page. */}
        {Array.from({ length: 18 }, (_, i) => {
          const x = 250 + i * 11.5
          const h = 10 + Math.abs(Math.sin(i * 0.8 - frame / 5) * Math.sin(i * 0.31 + frame / 13)) * 90
          return <rect key={i} x={x} y={mic.y - h / 2} width={6} height={h} rx={3} fill={t.ink} opacity={0.15 + (i / 18) * 0.65} />
        })}

        {/* The page of notes. */}
        <rect x={page.x} y={page.y} width={page.w} height={page.h} rx={18} fill={t.bg} stroke={t.ink} strokeWidth={4} />
        {[0, 1, 2].map((k) => (
          <circle key={k} cx={page.x + 30 + k * 22} cy={page.y + 30} r={6} fill={t.line} />
        ))}
        <line x1={page.x} y1={page.y + 58} x2={page.x + page.w} y2={page.y + 58} stroke={t.line} strokeWidth={3} />
        {NOTE.map((words, i) => {
          const y = page.y + 100 + i * 58
          const total = words.reduce((a, b) => a + b + 14, 0)
          let shown = total * ramp(frame, 20 + i * 20, 50 + i * 20)
          let x = page.x + 36
          return (
            <g key={i}>
              <circle cx={page.x + 22} cy={y + 7} r={4} fill={t.line} opacity={shown > 0 ? 1 : 0} />
              {words.map((w, k) => {
                const len = Math.max(0, Math.min(w, shown))
                shown -= w + 14
                const hot = i === HOT.line && k >= HOT.from
                const el = (
                  <g key={k}>
                    {hot && <rect x={x - 6} y={y - 9} width={(w + 12) * mark} height={32} rx={8} fill={accent} opacity={0.2} />}
                    {len > 0 && <rect x={x} y={y} width={len} height={14} rx={7} fill={hot && mark > 0.5 ? accent : t.line} />}
                    {hot && <rect x={x - 2} y={y + 22} width={(w + 4) * mark} height={4} rx={2} fill={accent} />}
                  </g>
                )
                x += w + 14
                return el
              })}
            </g>
          )
        })}
        {/* A margin note pops up beside the marked stretch. */}
        <g opacity={ramp(frame, 176, 190)} transform={`translate(${page.x + page.w - 12} ${page.y + 100 + HOT.line * 58 + 7})`}>
          <circle r={16 * ramp(frame, 176, 190)} fill={accent} />
          <circle r={5} fill={t.bg} />
        </g>
      </svg>
    </Loop>
  )
}
