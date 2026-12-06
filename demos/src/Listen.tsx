import { useCurrentFrame } from "remotion"
import { Label, Loop, MONO, SANS, ramp } from "./shared"

// Colours from the plugin's own dark theme (styles.css .theme-dark).
const BG = "#1e1e1e"
const PANEL = "#262626"
const INK = "#dcddde"
const MUTED = "#8a8a8a"
const INCORRECT = "#e76f51"
const INCOMPLETE = "#e9c46a"
const MISSING = "#97D8B2"
const REC = "#dc2626"

type Line = { text: string; mark?: { from: string; colour: string } }
const NOTES: Line[] = [
  { text: "Alkanes: only C + H, single bonds", mark: { from: "single bonds", colour: MISSING } },
  { text: "General formula CnH2n", mark: { from: "CnH2n", colour: INCORRECT } },
  { text: "Longest chain = parent name" },
  { text: "Number from either end", mark: { from: "either end", colour: INCOMPLETE } },
]

/** Recording a lecture while you write your own notes, then Get Feedback
 *  marks what is wrong or missing and asks a question instead of answering. */
export default function Listen() {
  const frame = useCurrentFrame()
  const typed = Math.floor(Math.max(0, frame - 6) * 2.1)
  const recording = frame < 66
  const pressed = frame >= 66 && frame < 74
  const marks = ramp(frame, 78, 100)
  const card = ramp(frame, 104, 118)
  const roast = ramp(frame, 140, 152)

  let left = typed
  return (
    <Loop bg={BG}>
      <div style={{ position: "absolute", left: 40, top: 32, right: 40, display: "flex", alignItems: "center", gap: 18, fontFamily: SANS }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 18px",
            borderRadius: 10,
            background: recording ? REC : "#3a3a3a",
            color: "#fff",
            font: `600 24px/1 ${SANS}`,
          }}
        >
          <span style={{ width: 14, height: 14, borderRadius: recording ? 7 : 2, background: "#fff" }} />
          {recording ? "Recording" : "Stopped"}
        </div>
        <div style={{ display: "flex", gap: 4, alignItems: "center", height: 44, flex: 1 }}>
          {Array.from({ length: 46 }, (_, i) => {
            const h = recording ? 8 + Math.abs(Math.sin(i * 0.9 + frame * 0.45) * Math.sin(i * 0.31 + frame * 0.13)) * 36 : 4
            return <span key={i} style={{ width: 5, height: h, borderRadius: 3, background: recording ? "#f87171" : "#4a4a4a" }} />
          })}
        </div>
        <div
          style={{
            padding: "10px 18px",
            borderRadius: 10,
            background: frame >= 66 ? "#4f46e5" : "#33334d",
            color: "#fff",
            font: `600 24px/1 ${SANS}`,
            transform: pressed ? "scale(.94)" : "none",
          }}
        >
          Get Feedback
        </div>
      </div>

      <div style={{ position: "absolute", left: 40, top: 112, right: 40, bottom: 36, background: PANEL, borderRadius: 14, padding: "26px 32px" }}>
        <Label style={{ color: MUTED }}>Your notes</Label>
        <div style={{ marginTop: 18, font: `400 32px/1.5 ${SANS}`, color: INK }}>
          {NOTES.map((line) => {
            const shown = line.text.slice(0, Math.max(0, left))
            left -= line.text.length + 4
            if (!shown) return <div key={line.text} style={{ height: 48 }} />
            const at = line.mark ? line.text.indexOf(line.mark.from) : -1
            const head = at >= 0 ? shown.slice(0, at) : shown
            const tail = at >= 0 ? shown.slice(at) : ""
            return (
              <div key={line.text}>
                – {head}
                {tail && (
                  <span
                    style={{
                      backgroundImage: `linear-gradient(${line.mark!.colour}, ${line.mark!.colour})`,
                      backgroundSize: `${marks * 100}% 3px`,
                      backgroundPosition: "0 100%",
                      backgroundRepeat: "no-repeat",
                      backgroundColor: marks ? `${line.mark!.colour}22` : "transparent",
                      borderRadius: 3,
                    }}
                  >
                    {tail}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        <div
          style={{
            position: "absolute",
            left: 32,
            top: 262,
            width: 640,
            padding: "18px 20px",
            borderRadius: 12,
            background: "#303030",
            border: `1px solid ${INCORRECT}66`,
            opacity: card,
            transform: `translateY(${(1 - card) * 16}px)`,
            boxShadow: "0 18px 40px rgba(0,0,0,.4)",
          }}
        >
          <span style={{ padding: "4px 10px", borderRadius: 6, background: `${INCORRECT}22`, color: INCORRECT, font: `700 18px/1 ${MONO}` }}>INCORRECT</span>
          <div style={{ marginTop: 14, font: `500 26px/1.3 ${SANS}`, color: INK }}>
            Methane is CH₄. Does CnH2n give that?
          </div>
        </div>

        <div style={{ position: "absolute", left: 32, bottom: 20, font: `italic 400 26px/1.2 ${SANS}`, color: MUTED, opacity: roast }}>
          “My context window outlasted your focus.”
        </div>
      </div>
    </Loop>
  )
}
