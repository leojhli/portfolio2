import { OffthreadVideo, staticFile, useCurrentFrame } from "remotion"
import { H, Label, Loop, MONO, SANS, ramp } from "./shared"

const INK = "#f0f0ec"
const MUTED = "#9a9a96"
const GREEN = "#45ac7b"

/** The real Tk board timelapse, cropped to the board, beside the numbers the
 *  search produces: simulations per move and the speed-up from profiling. */
export default function BetaGo() {
  const frame = useCurrentFrame()
  const sims = Math.min(64, Math.floor(((frame % 24) / 20) * 64))
  const before = ramp(frame, 70, 110)
  const after = ramp(frame, 100, 125)
  const scale = H / 600
  return (
    <Loop bg="#1f2120">
      <div style={{ position: "absolute", left: 0, top: 0, width: 600, height: 600, overflow: "hidden" }}>
        <OffthreadVideo
          src={staticFile("projects/betago.mp4")}
          muted
          playbackRate={2}
          style={{ position: "absolute", width: 640 * scale, height: 896 * scale, left: -28 * scale, top: -92 * scale }}
        />
      </div>
      <div style={{ position: "absolute", left: 640, top: 40, width: 290, color: INK, fontFamily: SANS }}>
        <div style={{ fontSize: 54, fontWeight: 700, letterSpacing: "-.02em" }}>BetaGo</div>
        <Label style={{ color: MUTED, marginTop: 8 }}>9×9 · neural MCTS</Label>

        <Label style={{ color: MUTED, marginTop: 40 }}>simulations</Label>
        <div style={{ font: `600 64px/1 ${MONO}`, marginTop: 10, fontVariantNumeric: "tabular-nums" }}>
          {String(sims).padStart(2, "0")}
          <span style={{ color: MUTED, fontSize: 32 }}>/64</span>
        </div>
        <div style={{ height: 10, marginTop: 14, background: "#353836", borderRadius: 5 }}>
          <div style={{ width: `${(sims / 64) * 100}%`, height: "100%", background: GREEN, borderRadius: 5 }} />
        </div>

        <Label style={{ color: MUTED, marginTop: 36 }}>5 searches</Label>
        {[
          ["before", 312, before, "#6b6e6c"],
          ["after", 115, after, GREEN],
        ].map(([name, ms, t, colour]) => (
          <div key={name as string} style={{ marginTop: 14 }}>
            <div style={{ height: 30, width: `${((ms as number) / 312) * 100 * (t as number)}%`, background: colour as string, borderRadius: 4 }} />
            <div style={{ font: `500 24px/1.2 ${MONO}`, marginTop: 6, color: name === "after" ? INK : MUTED, opacity: t as number }}>
              {Math.round((ms as number) * (t as number))} ms
            </div>
          </div>
        ))}
        <div style={{ font: `700 40px/1 ${SANS}`, color: GREEN, marginTop: 18, opacity: ramp(frame, 125, 140) }}>2.7× faster</div>
      </div>
    </Loop>
  )
}
