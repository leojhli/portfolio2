import { useCurrentFrame } from "remotion"
import { Loop, THEMES, W, ramp, rng, type Props } from "./shared"

// Did You Even Listen: a lecture drawn as a halftone spectrogram while a pen
// takes notes under it. Where the notes skip a stretch of the lecture, that
// stretch lights up and gets a bracket, the way the plugin flags what you missed.
const COLS = 72
const ROWS = 22
const X0 = 60
const X1 = W - 60
const CW = (X1 - X0) / COLS
const TOP = 64
const CH = 13
const BASE = TOP + ROWS * CH // bottom of the spectrogram
const NOTE_Y = 482

// Syllables: start column, length, and three formant rows counted from the bottom.
type Syl = { a: number; b: number; f1: number; f2: number; f3: number; loud: number; hiss: boolean }
const SYL: Syl[] = []
{
  const r = rng(7)
  let c = 1
  while (c < COLS) {
    const len = 2 + Math.floor(r() * 3)
    SYL.push({ a: c, b: c + len, f1: 2 + r() * 3, f2: 8 + r() * 6, f3: 15 + r() * 4, loud: 0.65 + r() * 0.35, hiss: r() < 0.18 })
    c += len + (r() < 0.28 ? 2 : 0.6)
  }
}
const g = (d: number, w: number) => Math.exp(-((d / w) ** 2))

function energy(col: number, row: number) {
  const x = col + 0.5
  const s = SYL.find((v) => x >= v.a && x < v.b)
  if (!s) return 0.04 * g(row - 1, 2)
  const p = (x - s.a) / (s.b - s.a)
  const env = Math.sin(Math.PI * Math.min(1, p * 1.15 + 0.05)) * s.loud
  if (s.hiss) return env * (0.25 + 0.55 * g(row - 18, 4)) * 0.9
  const f2 = s.f2 + (p - 0.5) * 2.5
  return env * (g(row - s.f1, 1.8) + 0.8 * g(row - f2, 1.6) + 0.45 * g(row - s.f3, 1.4) + 0.2 * g(row, 2))
}

// Stretches of the lecture the notes leave out, in columns.
const GAPS = [
  [20, 29],
  [47, 53],
]
const missed = (c: number) => GAPS.some(([a, b]) => c >= a && c < b)

const START = 8
const END = 176
const head = (f: number) => ((f - START) / (END - START)) * COLS // playhead column

// Handwriting without letters: a looping pen line (a prolate cycloid with
// wobble), lifted over the gaps and between words.
function penPath(upTo: number) {
  const pts: string[] = []
  let down = false
  const r = rng(3)
  const wob = Array.from({ length: 40 }, () => r())
  for (let c = 0.5; c <= Math.min(upTo, COLS - 0.5); c += 0.08) {
    const word = SYL.find((v) => c >= v.a && c < v.b + 0.6)
    const ok = word && !missed(c)
    if (!ok) {
      down = false
      continue
    }
    const u = c * 2.6
    const k = wob[Math.floor(c / 2) % 40]
    const x = X0 + c * CW - 7 * Math.sin(u)
    const y = NOTE_Y - (9 + 9 * k) * Math.cos(u) + 4 * Math.sin(c * 0.9)
    pts.push(`${down ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    down = true
  }
  return pts.join("")
}

export default function Spectro({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const h = head(frame)
  const dots = []
  for (let c = 0; c < COLS; c++) {
    const shown = ramp(h, c, c + 1.5)
    if (shown <= 0) continue
    const lit = missed(c) ? ramp(frame, 182 + (c % 9), 198 + (c % 9)) : 0
    for (let j = 0; j < ROWS; j++) {
      const e = energy(c, j)
      if (e < 0.035) continue
      const r = Math.min(CH * 0.5, 1 + e * 9) * shown
      dots.push(
        <circle key={`${c}-${j}`} cx={X0 + (c + 0.5) * CW} cy={BASE - (j + 0.5) * CH} r={r} fill={lit > 0.5 ? accent : t.ink} opacity={0.88} />,
      )
    }
  }
  const px = X0 + Math.min(COLS, Math.max(0, h)) * CW
  const headOn = frame > START - 4 && frame < END + 10 ? 1 : 0
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={600}>
        {/* frequency graticule */}
        {[0, 1, 2, 3, 4].map((k) => (
          <line key={k} x1={X0} x2={X1} y1={BASE - k * CH * 5.5} y2={BASE - k * CH * 5.5} stroke={t.line} strokeWidth={1.5} strokeDasharray="2 8" />
        ))}
        {dots}
        {/* ruled note line and margin */}
        <line x1={X0 - 20} x2={X1 + 20} y1={NOTE_Y + 26} y2={NOTE_Y + 26} stroke={t.line} strokeWidth={2} />
        <path d={penPath(h)} fill="none" stroke={t.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        {GAPS.map(([a, b], i) => {
          const p = ramp(frame, 186 + i * 8, 206 + i * 8)
          const x0 = X0 + a * CW + 4
          const x1 = X0 + b * CW - 4
          const y = NOTE_Y - 6
          return (
            <g key={i} opacity={p}>
              <path
                d={`M${x0} ${y - 22}v${26 + 6 * p}h${(x1 - x0) * p}v${-(26 + 6 * p)}`}
                fill="none"
                stroke={accent}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={(x0 + x1) / 2} cy={y + 30} r={5 * p} fill={accent} />
            </g>
          )
        })}
        {/* playhead with the pen nib riding the note line */}
        <g opacity={headOn}>
          <line x1={px} x2={px} y1={TOP - 14} y2={BASE + 10} stroke={accent} strokeWidth={2} />
          <circle cx={px} cy={TOP - 14} r={5} fill={accent} />
        </g>
      </svg>
    </Loop>
  )
}
