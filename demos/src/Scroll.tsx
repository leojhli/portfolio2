import { interpolate, useCurrentFrame } from "remotion"
import { H, Loop, THEMES, W, ramp, type Props } from "./shared"

// Scriba: a video pauses, a paper scroll slides in over it and unrolls, the
// mascot's voice pulses, and the explanation writes itself line by line with
// the line just said lit. Scraps of paper drift up behind it, like the
// extension's paper field.
const LINES: number[][] = [
  [60, 38, 76, 30],
  [46, 70, 34, 56],
  [84, 28, 52],
  [54, 64, 42, 30],
  [40, 78, 56],
  [66, 36, 60, 20],
]
const HOT = 3
const SCRAPS = Array.from({ length: 9 }, (_, i) => ({ x: 520 + ((i * 137) % 380), y: 120 + ((i * 211) % 420), r: (i * 47) % 40 - 20, s: 0.6 + ((i * 29) % 10) / 20 }))

export default function Scroll({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const pausedAt = 38
  const drift = Math.min(frame, pausedAt)
  const pause = interpolate(frame, [pausedAt, pausedAt + 6, 62, 72], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  const slide = ramp(frame, 48, 74)
  const unroll = ramp(frame, 70, 112)

  const player = { x: 50, y: 110, w: 560, h: 340 }
  const sw = 330
  const sx = 580 + (1 - slide) * 420
  const top = 62
  const full = 456
  const bottom = top + 24 + full * unroll

  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H}>
        <defs>
          <radialGradient id="blob">
            <stop offset="0" stopColor={t.ink} stopOpacity={theme === "dark" ? 0.55 : 0.35} />
            <stop offset="1" stopColor={t.ink} stopOpacity={0} />
          </radialGradient>
          <clipPath id="player">
            <rect x={player.x} y={player.y} width={player.w} height={player.h} rx={18} />
          </clipPath>
          <clipPath id="sheet">
            <rect x={sx} y={top} width={sw} height={Math.max(0, bottom - top)} />
          </clipPath>
        </defs>

        {/* The paused video: soft shapes that stop drifting on pause. */}
        <g clipPath="url(#player)">
          <ellipse cx={210 + Math.sin(drift / 14) * 30} cy={260} rx={170} ry={150} fill="url(#blob)" />
          <ellipse cx={420 - Math.sin(drift / 18) * 24} cy={330} rx={150} ry={120} fill="url(#blob)" />
        </g>
        <rect x={player.x} y={player.y} width={player.w} height={player.h} rx={18} fill="none" stroke={t.line} strokeWidth={4} />
        <rect x={player.x + 24} y={player.y + player.h - 30} width={player.w - 48} height={6} rx={3} fill={t.line} />
        <rect x={player.x + 24} y={player.y + player.h - 30} width={(player.w - 48) * (0.3 + drift / 400)} height={6} rx={3} fill={accent} />
        <g opacity={pause}>
          <rect x={290} y={240} width={18} height={60} rx={5} fill={t.ink} />
          <rect x={322} y={240} width={18} height={60} rx={5} fill={t.ink} />
        </g>

        {/* Paper scraps drifting up behind the scroll. */}
        {SCRAPS.map((s, i) => {
          const y = s.y - ((frame * (0.6 + s.s)) % 520)
          return (
            <rect
              key={i}
              x={s.x}
              y={((y % 600) + 600) % 600}
              width={26 * s.s}
              height={18 * s.s}
              rx={3}
              fill="none"
              stroke={t.line}
              strokeWidth={3}
              transform={`rotate(${s.r + frame * 0.3} ${s.x} ${s.y})`}
              opacity={unroll * 0.9}
            />
          )
        })}

        {/* The scroll. */}
        <rect x={sx + 14} y={top + 10} width={sw - 28} height={Math.max(0, bottom - top - 10)} fill={t.bg} stroke={t.ink} strokeWidth={4} />
        <g clipPath="url(#sheet)">
          <circle cx={sx + 62} cy={top + 72} r={22} fill="none" stroke={accent} strokeWidth={4} />
          <circle cx={sx + 62} cy={top + 72} r={7} fill={accent} />
          {[0, 1, 2].map((k) => {
            const pulse = ((frame - 110 - k * 8) % 36) / 36
            return frame > 110 ? (
              <path
                key={k}
                d={`M ${sx + 96 + k * 14} ${top + 56} q 10 16 0 32`}
                fill="none"
                stroke={accent}
                strokeWidth={4}
                strokeLinecap="round"
                opacity={Math.max(0, 1 - pulse)}
              />
            ) : null
          })}
          {LINES.map((words, i) => {
            const y = top + 140 + i * 50
            const write = ramp(frame, 116 + i * 12, 140 + i * 12)
            let x = sx + 44
            const total = words.reduce((a, b) => a + b + 12, 0)
            let shown = total * write
            return (
              <g key={i}>
                {i === HOT && (
                  <rect x={sx + 34} y={y - 12} width={sw - 68} height={36} rx={10} fill={accent} opacity={0.16 * ramp(frame, 150, 164)} />
                )}
                {words.map((w, k) => {
                  const len = Math.max(0, Math.min(w, shown))
                  shown -= w + 12
                  const el = len > 0 ? <rect key={k} x={x} y={y} width={len} height={i === HOT ? 14 : 12} rx={6} fill={i === HOT ? accent : t.line} /> : null
                  x += w + 12
                  return el
                })}
              </g>
            )
          })}
        </g>
        {[top, bottom].map((y, i) => (
          <g key={i}>
            <rect x={sx} y={y - 13} width={sw} height={26} rx={13} fill={t.bg} stroke={t.ink} strokeWidth={4} />
            <circle cx={sx} cy={y} r={10} fill={t.bg} stroke={t.ink} strokeWidth={4} />
            <circle cx={sx + sw} cy={y} r={10} fill={t.bg} stroke={t.ink} strokeWidth={4} />
          </g>
        ))}
        <path d={`M ${sx + sw - 64} ${top + 10} v 56 l 10 -10 l 10 10 v -56`} fill={accent} opacity={unroll} />
      </svg>
    </Loop>
  )
}
