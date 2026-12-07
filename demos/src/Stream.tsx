import { useCurrentFrame } from "remotion"
import data from "./data/frames.json"
import { Loop, THEMES, W, H, ramp, type Props } from "./shared"

// Uneven Cameras: a camera sends frames down a line in bursts (the real
// arrival times from the benchmark's WAIT run, one in four). Each frame
// carries the barcode that identifies it. Frames the model takes in come out
// lit and stack up; the ones it can't take fall away.
type Row = [number, boolean, number | null]
const FRAMES = (data.wait as Row[]).filter((_, i) => i % 4 === 0).map(([time, done], i) => ({ time, done, i }))
let n = 0
const SLOT = FRAMES.map((f) => (f.done ? n++ : -1))

const CAM = { x: 40, y: 236 }
const LINE_Y = 300
const BOX = { x: 400, y: 200, w: 200, h: 200 }
const START_X = 230
const SPEED = 12
const GRID = { x: 652, y: 92, cols: 7, size: 34, gap: 8 }

function Card({ x, y, fill, stroke, bars, opacity = 1, rot = 0 }: { x: number; y: number; fill: string; stroke: string; bars: string; opacity?: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(1.45)`} opacity={opacity}>
      <rect x={-24} y={-17} width={48} height={34} rx={6} fill={fill} stroke={stroke} strokeWidth={3} />
      {[0, 1, 2, 3, 4].map((k) => (
        <rect key={k} x={-16 + k * 7} y={-8} width={k % 2 ? 3 : 5} height={16} fill={bars} />
      ))}
    </g>
  )
}

export default function Stream({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const arrive = (BOX.x - START_X) / SPEED
  const busy = FRAMES.some((f) => {
    const at = 10 + f.time * 20 + arrive
    return f.done && frame >= at && frame < at + 8
  })
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        <g transform="translate(0 46)">
        {/* Camera. */}
        <g transform={`translate(${CAM.x} ${CAM.y - 40}) scale(1.5) translate(${-CAM.x} ${-CAM.y})`}>
        <rect x={CAM.x - 10} y={CAM.y + 14} width={108} height={72} rx={14} fill={t.bg} stroke={t.ink} strokeWidth={5} />
        <rect x={CAM.x + 14} y={CAM.y} width={34} height={18} rx={5} fill={t.bg} stroke={t.ink} strokeWidth={5} />
        <circle cx={CAM.x + 44} cy={CAM.y + 50} r={22} fill="none" stroke={t.ink} strokeWidth={5} />
        <circle cx={CAM.x + 44} cy={CAM.y + 50} r={8} fill={t.ink} />
        <circle cx={CAM.x + 84} cy={CAM.y + 30} r={6} fill={accent} opacity={frame % 30 < 18 ? 1 : 0.3} />
        </g>

        <line x1={START_X - 10} y1={LINE_Y + 40} x2={BOX.x} y2={LINE_Y + 40} stroke={t.line} strokeWidth={4} strokeLinecap="round" strokeDasharray="2 12" />

        {/* Frames in flight, and the dropped ones falling away. */}
        {FRAMES.map((f, i) => {
          const emit = 10 + f.time * 20
          if (frame < emit) return null
          const age = frame - emit
          const x = START_X + age * SPEED
          if (age < arrive) return <Card key={i} x={x} y={LINE_Y} fill={t.bg} stroke={t.ink} bars={t.ink} />
          if (f.done) return null
          const fall = age - arrive
          if (fall > 22) return null
          return (
            <Card key={i} x={BOX.x - 10 + fall * 2} y={LINE_Y + fall * fall * 0.6} fill={t.bg} stroke={t.muted} bars={t.muted} opacity={1 - fall / 22} rot={fall * 4} />
          )
        })}

        {/* The model. */}
        <rect x={BOX.x} y={BOX.y} width={BOX.w} height={BOX.h} rx={30} fill={t.bg} stroke={t.ink} strokeWidth={6} />
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => (
            <circle key={`${r}${c}`} cx={BOX.x + 56 + c * 44} cy={BOX.y + 56 + r * 44} r={busy && (r + c + Math.floor(frame / 3)) % 3 === 0 ? 13 : 9} fill={busy && (r + c + Math.floor(frame / 3)) % 3 === 0 ? accent : t.line} />
          )),
        )}

        {/* Inferred frames come out lit and stack up. */}
        {FRAMES.map((f, i) => {
          if (!f.done) return null
          const out = 10 + f.time * 20 + arrive + 8
          if (frame < out) return null
          const p = ramp(frame, out, out + 12)
          const slot = SLOT[i]
          const gx = GRID.x + (slot % GRID.cols) * (GRID.size + GRID.gap) + GRID.size / 2
          const gy = GRID.y + Math.floor(slot / GRID.cols) * (GRID.size + GRID.gap) + GRID.size / 2
          const x = BOX.x + BOX.w + (gx - BOX.x - BOX.w) * p
          const y = LINE_Y + (gy - LINE_Y) * p
          const s = 1
          return (
            <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
              <rect x={-17} y={-17} width={34} height={34} rx={7} fill={accent} />
            </g>
          )
        })}
        </g>
      </svg>
    </Loop>
  )
}
