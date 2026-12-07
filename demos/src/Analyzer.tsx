import { useCurrentFrame } from "remotion"
import data from "./data/frames.json"
import { Loop, THEMES, W, ramp, type Props } from "./shared"

// Uneven Cameras: the benchmark's own frame log, drawn like a logic analyzer.
// The camera fires bursts of ten frames (one column of dots per burst). Each
// frame the model takes in is tied to the moment its result comes out; the
// ones it drops stay hollow. Top: the default buffer. Bottom: with WAIT
// filling, the finding of the project. Same camera, many more ties.
type Row = [number, boolean, number | null]
const SPAN = 2.7 // seconds shown
const X0 = 70
const X1 = W - 50
const PX = (X1 - X0) / SPAN
const DOT = 8.5
const PANELS = [
  { rows: data.auto as Row[], y: 52 },
  { rows: data.wait as Row[], y: 322 },
]
const OUT = 190 // output lane offset inside a panel

const START = 10
const END = 186
const sweep = (f: number) => ((f - START) / (END - START)) * (SPAN + 0.55)

function bursts(rows: Row[]) {
  const out: { t: number; frames: { done: boolean; lat: number | null }[] }[] = []
  for (const [time, done, lat] of rows) {
    if (time > SPAN) break
    const last = out[out.length - 1]
    if (last && time - last.t < 0.05) last.frames.push({ done, lat })
    else out.push({ t: time, frames: [{ done, lat }] })
  }
  return out
}

export default function Analyzer({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const now = sweep(frame)
  const cx = X0 + Math.min(SPAN, Math.max(0, now)) * PX
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={600}>
        {/* graticule: one tick every 100 ms */}
        {Array.from({ length: Math.floor(SPAN * 10) + 1 }, (_, k) => (
          <line key={k} x1={X0 + k * 0.1 * PX} x2={X0 + k * 0.1 * PX} y1={40} y2={570} stroke={t.line} strokeWidth={k % 5 ? 1 : 2} strokeDasharray={k % 5 ? "1 7" : undefined} />
        ))}
        {PANELS.map(({ rows, y }, p) => (
          <g key={p}>
            <line x1={X0 - 24} x2={X1} y1={y + OUT} y2={y + OUT} stroke={t.line} strokeWidth={2} />
            {bursts(rows).map((b, k) =>
              b.frames.map((f, i) => {
                const bx = X0 + b.t * PX
                const by = y + 18 + i * (DOT * 1.6)
                const seen = ramp(now, b.t, b.t + 0.04)
                if (!seen) return null
                if (!f.done || f.lat == null)
                  return <circle key={`${k}-${i}`} cx={bx} cy={by} r={(DOT / 2) * seen} fill="none" stroke={t.muted} strokeWidth={2} />
                const ot = b.t + f.lat / 1000
                const ox = X0 + ot * PX
                const tied = ramp(now, ot - 0.02, ot + 0.06)
                return (
                  <g key={`${k}-${i}`}>
                    {tied > 0 && ox <= X1 + 4 && (
                      <>
                        <path
                          d={`M${bx} ${by} C${bx + (ox - bx) * 0.55} ${by}, ${ox} ${y + OUT - 60}, ${ox} ${y + OUT - 6}`}
                          fill="none"
                          stroke={accent}
                          strokeWidth={1.6}
                          opacity={0.7 * tied}
                        />
                        <line x1={ox} x2={ox} y1={y + OUT - 9} y2={y + OUT + 9} stroke={accent} strokeWidth={3} opacity={tied} />
                      </>
                    )}
                    <circle cx={bx} cy={by} r={(DOT / 2) * seen} fill={t.ink} />
                  </g>
                )
              }),
            )}
          </g>
        ))}
        {/* sweep cursor */}
        <line x1={cx} x2={cx} y1={32} y2={578} stroke={t.ink} strokeWidth={2} opacity={now > 0 && now < SPAN ? 0.5 : 0} />
      </svg>
    </Loop>
  )
}
