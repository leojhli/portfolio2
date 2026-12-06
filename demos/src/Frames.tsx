import { useCurrentFrame } from "remotion"
import data from "./data/frames.json"
import { Label, Loop, MONO, SANS, ramp } from "./shared"

// Real per-frame results from results/runs_sleep.csv in roboflow-frame-timing:
// the bursty camera through video_processing_mode=auto, without and with
// WAIT buffer filling. [emit time s, processed, latency ms]
type Row = [number, boolean, number | null]
const RUNS: { name: string; rows: Row[]; start: number }[] = [
  { name: "auto", rows: data.auto as Row[], start: 4 },
  { name: "auto + WAIT", rows: data.wait as Row[], start: 92 },
]

const BG = "#fbfbf9"
const INK = "#141414"
const MUTED = "#6b6b68"
const LINE = "#e4e4e0"
const DONE = "#2f7ed8"
const DROP = "#ef6c35"

const PLOT = { x: 48, w: 600, tickTop: 172, scatterTop: 290, scatterH: 260 }

export default function Frames() {
  const frame = useCurrentFrame()
  const run = frame < RUNS[1].start ? RUNS[0] : RUNS[1]
  const progress = ramp(frame, run.start, run.start + 62)
  const until = progress * 9.7
  const visible = run.rows.filter(([t]) => t <= until)
  const pct = Math.round((visible.filter(([, ok]) => ok).length / run.rows.length) * 100)
  const sx = (t: number) => PLOT.x + (t / 9.7) * PLOT.w
  const sy = (ms: number) => PLOT.scatterTop + PLOT.scatterH - (ms / 600) * PLOT.scatterH

  return (
    <Loop bg={BG}>
      <div style={{ position: "absolute", left: PLOT.x, top: 36, fontFamily: SANS, color: INK }}>
        <Label style={{ color: MUTED }}>bursty camera · 300 frames</Label>
        <div style={{ font: `700 44px/1.1 ${MONO}`, marginTop: 10 }}>{run.name}</div>
      </div>

      {[
        ["processed", DONE, true],
        ["dropped", DROP, false],
      ].map(([label, colour, ok], row) => (
        <div key={label as string}>
          <div style={{ position: "absolute", left: PLOT.x, top: PLOT.tickTop + row * 60 - 34, font: `500 18px/1 ${MONO}`, color: MUTED }}>
            {label as string}
          </div>
          {visible
            .filter(([, done]) => done === ok)
            .map(([t], i) => (
              <span
                key={i}
                style={{
                  position: "absolute",
                  left: sx(t),
                  top: PLOT.tickTop + row * 60 - 6,
                  width: 3,
                  height: 22,
                  background: colour as string,
                  opacity: 0.85,
                }}
              />
            ))}
        </div>
      ))}

      <div style={{ position: "absolute", left: PLOT.x, top: PLOT.scatterTop, width: PLOT.w, height: PLOT.scatterH, borderLeft: `2px solid ${LINE}`, borderBottom: `2px solid ${LINE}` }} />
      <div style={{ position: "absolute", left: PLOT.x + 8, top: PLOT.scatterTop - 2, font: `500 16px/1 ${MONO}`, color: MUTED }}>latency</div>
      {visible
        .filter(([, ok, ms]) => ok && ms != null)
        .map(([t, , ms], i) => (
          <span key={i} style={{ position: "absolute", left: sx(t) - 4, top: sy(ms as number) - 4, width: 8, height: 8, borderRadius: 4, background: DONE }} />
        ))}

      <div style={{ position: "absolute", left: 700, top: 210, width: 230, fontFamily: SANS, color: INK }}>
        <Label style={{ color: MUTED }}>frames inferred</Label>
        <div style={{ font: `700 104px/1 ${SANS}`, letterSpacing: "-.04em", marginTop: 12, color: run === RUNS[1] ? DONE : INK }}>{pct}%</div>
        <div style={{ font: `500 22px/1.35 ${SANS}`, color: MUTED, marginTop: 16, opacity: ramp(frame, 158, 170) }}>
          29% → 79% with WAIT filling
        </div>
      </div>
    </Loop>
  )
}
