import { interpolate, useCurrentFrame } from "remotion"
import { H, Loop, THEMES, W, type Props } from "./shared"

// A soft shape drifting behind a sweeping divider: smooth on one side, the
// same shape drawn in glyphs on the other.
const COLS = 40
const ROWS = 20
const RAMP = " .:-=+*#%@"

const field = (x: number, y: number, f: number) => {
  const a = Math.exp(-(((x - 0.38 - Math.sin(f / 40) * 0.12) / 0.2) ** 2 + ((y - 0.5 - Math.cos(f / 50) * 0.12) / 0.3) ** 2))
  const b = 0.8 * Math.exp(-(((x - 0.66 + Math.sin(f / 33) * 0.1) / 0.14) ** 2 + ((y - 0.45 + Math.sin(f / 45) * 0.15) / 0.2) ** 2))
  return Math.min(1, a + b)
}

export default function Glyphs({ theme, accent }: Props) {
  const t = THEMES[theme]
  const frame = useCurrentFrame()
  const split = interpolate(frame, [0, 120, 239], [0.75, 0.25, 0.75], { easing: (v) => 0.5 - Math.cos(v * Math.PI) / 2 })
  const sx = Math.round(split * W)
  const cw = W / COLS
  const ch = H / ROWS
  const rows = Array.from({ length: ROWS }, (_, j) =>
    Array.from({ length: COLS }, (_, i) => RAMP[Math.min(9, Math.floor(field((i + 0.5) / COLS, (j + 0.5) / ROWS, frame) * 10))]).join(""),
  )
  const blobs = [
    { x: 0.38 - Math.sin(frame / 40) * -0.12, y: 0.5 + Math.cos(frame / 50) * 0.12, rx: 0.2, ry: 0.3, o: 1 },
    { x: 0.66 - Math.sin(frame / 33) * 0.1, y: 0.45 - Math.sin(frame / 45) * 0.15, rx: 0.14, ry: 0.2, o: 0.8 },
  ]
  return (
    <Loop bg={t.bg}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="g">
            <stop offset="0" stopColor={t.ink} stopOpacity={0.9} />
            <stop offset="1" stopColor={t.ink} stopOpacity={0} />
          </radialGradient>
          <clipPath id="left">
            <rect x={0} y={0} width={sx} height={H} />
          </clipPath>
        </defs>
        <g clipPath="url(#left)">
          {blobs.map((b, i) => (
            <ellipse key={i} cx={b.x * W} cy={b.y * H} rx={b.rx * W * 1.15} ry={b.ry * H * 1.15} fill="url(#g)" opacity={b.o} />
          ))}
        </g>
      </svg>
      <div style={{ position: "absolute", left: sx, top: 0, right: 0, bottom: 0, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: -sx, top: 0, width: W }}>
          {rows.map((row, j) => (
            <div
              key={j}
              style={{
                display: "flex",
                height: ch,
                font: `600 ${Math.round(ch * 0.8)}px/${ch}px 'JetBrains Mono', monospace`,
                fontVariantLigatures: "none",
                color: accent,
              }}
            >
              {[...row].map((c, i) => (
                <span key={i} style={{ width: cw, textAlign: "center" }}>
                  {c}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: sx - 2, top: 0, width: 4, height: H, background: t.ink }} />
    </Loop>
  )
}
