import { OffthreadVideo, interpolate, staticFile, useCurrentFrame } from "remotion"
import frames from "./data/ascii.json"
import { H, Label, Loop, MONO, W } from "./shared"

const TEAL = "#00aab8"

/** The real clip on the left of a sweeping divider, its ASCII rendering on
 *  the right. The glyphs were computed from the same frames (80×30 cells,
 *  10-step brightness ramp) so the two halves line up. */
export default function Ascii() {
  const frame = useCurrentFrame()
  const split = interpolate(frame, [0, 90, 179], [0.78, 0.22, 0.78], { easing: (t) => 0.5 - Math.cos(t * Math.PI) / 2 })
  const x = Math.round(split * W)
  const text = (frames as string[])[Math.min(frame, frames.length - 1)]
  return (
    <Loop bg="#050505">
      <OffthreadVideo
        src={staticFile("projects/cloister-clip.mp4")}
        muted
        style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover" }}
      />
      <div style={{ position: "absolute", left: x, top: 0, right: 0, bottom: 0, overflow: "hidden", background: "#050505" }}>
        <pre
          style={{
            position: "absolute",
            left: -x,
            top: 0,
            margin: 0,
            width: W,
            font: `600 20px/20px ${MONO}`,
            letterSpacing: "0px",
            color: TEAL,
            whiteSpace: "pre",
            fontVariantLigatures: "none",
            fontFeatureSettings: "\"liga\" 0, \"calt\" 0",
            transform: `scaleX(${W / (80 * 12.04)})`,
            transformOrigin: "0 0",
          }}
        >
          {text}
        </pre>
      </div>
      <div style={{ position: "absolute", left: x - 2, top: 0, width: 4, height: H, background: "#f0f0ec" }} />
      <div
        style={{
          position: "absolute",
          left: 28,
          bottom: 28,
          padding: "10px 16px",
          borderRadius: 8,
          background: "rgba(5,5,5,.78)",
          color: "#f0f0ec",
        }}
      >
        <Label>WebGL2 · 500 cols · 30 fps</Label>
      </div>
    </Loop>
  )
}
