import { interpolate, useCurrentFrame } from "remotion"
import { Loop, THEMES, W, ramp, rng, type Props } from "./shared"

// Scriba's shadowing check: the speaker's pitch track and the learner's, as a
// pitch tracker plots them (dots where the voice is voiced), aligned with real
// dynamic time warping. The cost matrix fills in, the warping path steps
// through it, and each match is tied across the two takes.
const N = 30
const L = { x0: 70, x1: 520 }
const NATIVE_Y = 150
const LEARN_Y = 420
const AMP = 130
const M = { x: 590, y: 140, size: 320 }

const voiced = (t: number) => !((t > 0.3 && t < 0.37) || (t > 0.66 && t < 0.72))
// Three words: a rise, a rise-and-fall, then a fall that lifts into a question.
const pitch = (t: number) =>
  t < 0.33
    ? 0.2 + 0.5 * Math.sin((t / 0.33) * Math.PI * 0.5) ** 2
    : t < 0.69
      ? 0.35 + 0.55 * Math.sin(((t - 0.33) / 0.36) * Math.PI) - 0.1 * ((t - 0.33) / 0.36)
      : 0.55 - 0.45 * Math.sin(((t - 0.69) / 0.31) * Math.PI * 0.62) + 0.5 * Math.max(0, (t - 0.86) / 0.14) ** 2
const warp = (s: number) => s - 0.075 * Math.sin(2 * Math.PI * s) // the learner rushes, then drags
const noise = (() => {
  const r = rng(11)
  return Array.from({ length: 200 }, () => r() - 0.5)
})()
const learner = (s: number) => 0.9 * pitch(warp(s)) + 0.03 + 0.03 * noise[Math.floor(s * 199)]

const A = Array.from({ length: N }, (_, i) => pitch(i / (N - 1)))
const B = Array.from({ length: N }, (_, j) => learner(j / (N - 1)))
const COST = A.map((a) => B.map((b) => Math.abs(a - b)))
const PATH: [number, number][] = (() => {
  const D = COST.map((r) => r.map(() => Infinity))
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const prev = i === 0 && j === 0 ? 0 : Math.min(i ? D[i - 1][j] : Infinity, j ? D[i][j - 1] : Infinity, i && j ? D[i - 1][j - 1] : Infinity)
      D[i][j] = COST[i][j] + prev
    }
  const p: [number, number][] = [[N - 1, N - 1]]
  let i = N - 1
  let j = N - 1
  while (i || j) {
    const opts: [number, number][] = [
      [i - 1, j - 1],
      [i - 1, j],
      [i, j - 1],
    ]
    const [ni, nj] = opts.filter(([a, b]) => a >= 0 && b >= 0).sort((u, v) => D[u[0]][u[1]] - D[v[0]][v[1]])[0]
    i = ni
    j = nj
    p.push([i, j])
  }
  return p.reverse()
})()
const MAXC = Math.max(...COST.flat())

const xAt = (t: number) => L.x0 + t * (L.x1 - L.x0)
const yAt = (base: number, v: number) => base + AMP * 0.5 - v * AMP
const DENSE = 90
export default function Contour({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const drawA = interpolate(frame, [8, 64], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  const drawB = interpolate(frame, [26, 84], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  const steps = interpolate(frame, [104, 170], [0, PATH.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  const cell = M.size / N

  const track = (n: number, f: (s: number) => number, base: number, upTo: number, hollow: boolean) =>
    Array.from({ length: n }, (_, k) => {
      const s = k / (n - 1)
      if (s > upTo || !voiced(hollow ? warp(s) : s)) return null
      const cx = xAt(s)
      const cy = yAt(base, f(s))
      return hollow ? (
        <circle key={k} cx={cx} cy={cy} r={3.6} fill="none" stroke={t.ink} strokeWidth={2} />
      ) : (
        <circle key={k} cx={cx} cy={cy} r={4} fill={t.ink} />
      )
    })

  return (
    <Loop bg={t.bg}>
      <svg width={W} height={600}>
        {/* lane rules */}
        {[NATIVE_Y, LEARN_Y].map((y) => (
          <line key={y} x1={L.x0 - 20} x2={L.x1 + 20} y1={y + AMP * 0.5 + 18} y2={y + AMP * 0.5 + 18} stroke={t.line} strokeWidth={2} />
        ))}
        {/* the match ties, drawn as the path reaches them */}
        {PATH.slice(0, Math.floor(steps)).map(([i, j], k) => {
          if (!voiced(i / (N - 1)) || !voiced(warp(j / (N - 1)))) return null
          const sa = i / (N - 1)
          const sb = j / (N - 1)
          return (
            <line
              key={k}
              x1={xAt(sa)}
              y1={yAt(NATIVE_Y, A[i]) + 8}
              x2={xAt(sb)}
              y2={yAt(LEARN_Y, B[j]) - 8}
              stroke={accent}
              strokeWidth={1.6}
              opacity={0.75}
            />
          )
        })}
        {track(DENSE, pitch, NATIVE_Y, drawA, false)}
        {track(DENSE, learner, LEARN_Y, drawB, true)}
        {/* cost matrix */}
        {COST.map((row, i) =>
          row.map((c, j) => {
            const appear = ramp(frame, 56 + (i + j) * 0.9, 70 + (i + j) * 0.9)
            if (!appear) return null
            const r = (0.6 + 4.2 * (1 - c / MAXC) ** 2) * appear
            return <circle key={`${i}-${j}`} cx={M.x + (i + 0.5) * cell} cy={M.y + (j + 0.5) * cell} r={r} fill={t.ink} opacity={0.5} />
          }),
        )}
        <rect x={M.x - 6} y={M.y - 6} width={M.size + 12} height={M.size + 12} fill="none" stroke={t.line} strokeWidth={2} rx={4} />
        <polyline
          points={PATH.slice(0, Math.max(1, Math.ceil(steps)))
            .map(([i, j]) => `${M.x + (i + 0.5) * cell},${M.y + (j + 0.5) * cell}`)
            .join(" ")}
          fill="none"
          stroke={accent}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={steps > 0 ? 1 : 0}
        />
        {steps > 0 && steps < PATH.length && (
          <circle cx={M.x + (PATH[Math.floor(steps)][0] + 0.5) * cell} cy={M.y + (PATH[Math.floor(steps)][1] + 0.5) * cell} r={7} fill={accent} />
        )}
      </svg>
    </Loop>
  )
}
