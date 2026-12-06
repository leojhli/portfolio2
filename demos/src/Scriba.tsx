import { Img, interpolate, useCurrentFrame } from "remotion"
import inu from "./assets/scriba-inu.png"
import { H, Loop, SANS, W, ramp } from "./shared"

const PAPER = "#f6f1e6"
const INK = "#2b2620"
const MUTED = "#8a8073"
const RED = "#d9452f"
const ORANGE = "#f2a03d"

/** A paused video, then the paper scroll sliding in and unrolling with
 *  Scriba's note, the line just said, and shadowing it. The "video" is an
 *  abstract stand-in, so no real footage is reproduced. */
export default function Scriba() {
  const frame = useCurrentFrame()
  const paused = frame >= 12
  const slide = ramp(frame, 16, 34)
  const unroll = ramp(frame, 30, 58)
  const note = Math.floor(Math.max(0, frame - 58) * 3.2)
  const holding = frame >= 118 && frame < 142
  const result = ramp(frame, 144, 154)
  const drift = paused ? 12 : frame
  const NOTE = "He's greeting a friend. «¿Qué onda?» is Mexican slang for “what's up”, and güey is a casual “dude”."

  const left = 452
  const width = 470
  const top = 34
  const full = H - 68
  const shown = 40 + (full - 40) * unroll

  return (
    <Loop bg="#111">
      {/* Stand-in video: soft shapes, a progress bar, a pause flash. */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(120deg, #2c3e50, #3d5a6c 45%, #b87b4b)" }} />
      {[
        [220, 260, 260, "#e8b07a"],
        [520, 180, 180, "#6d8fa3"],
        [320, 440, 220, "#1d2b36"],
      ].map(([x, y, r, c], i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: (x as number) + Math.sin(drift / 20 + i) * 18 - (r as number) / 2,
            top: (y as number) - (r as number) / 2,
            width: r as number,
            height: r as number,
            borderRadius: "50%",
            background: c as string,
            filter: "blur(40px)",
            opacity: 0.8,
          }}
        />
      ))}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 8, background: "rgba(255,255,255,.25)" }}>
        <div style={{ width: `${34 + Math.min(frame, 12) * 0.08}%`, height: "100%", background: "#ff0033" }} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 170,
          top: 250,
          width: 100,
          height: 100,
          borderRadius: 50,
          background: "rgba(0,0,0,.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          opacity: interpolate(frame, [12, 16, 30, 40], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        <span style={{ width: 14, height: 44, background: "#fff", borderRadius: 3 }} />
        <span style={{ width: 14, height: 44, background: "#fff", borderRadius: 3 }} />
      </div>

      {/* The scroll. */}
      <div style={{ position: "absolute", left: left + (1 - slide) * 520, top, width }}>
        <div
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            top: 8,
            height: shown,
            background: PAPER,
            borderRadius: "6px 9px 7px 8px",
            overflow: "hidden",
            boxShadow: "0 20px 50px rgba(0,0,0,.35)",
            border: "2px solid #3b342b",
          }}
        >
          <div style={{ padding: "26px 26px 0", fontFamily: SANS, color: INK }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Img src={inu} style={{ width: 52, height: 52, objectFit: "contain" }} />
              <span style={{ font: `700 28px/1 ${SANS}` }}>Scriba</span>
              <span style={{ font: `400 20px/1 ${SANS}`, color: MUTED }}>paused at 0:43</span>
            </div>
            <div style={{ marginTop: 16, font: `400 22px/1.4 ${SANS}`, minHeight: 124 }}>{NOTE.slice(0, note)}</div>
            <div style={{ height: 2, background: "#3b342b", opacity: 0.5, margin: "10px 0 14px", borderRadius: 2 }} />
            <div style={{ font: `700 18px/1 ${SANS}`, color: ORANGE, letterSpacing: ".02em" }}>Just said</div>
            <div style={{ marginTop: 10, font: `700 40px/1.1 ${SANS}` }}>
              {["¿Qué", "onda,", "güey?"].map((word, i) => (
                <span
                  key={word}
                  style={{
                    marginRight: 12,
                    boxShadow: result ? `inset 0 -4px 0 rgba(69,172,123,${result})` : "none",
                    opacity: holding ? (Math.floor((frame - 118) / 6) >= i ? 1 : 0.45) : 1,
                  }}
                >
                  {word}
                </span>
              ))}
            </div>
            <div style={{ marginTop: 8, font: `500 24px/1.3 ${SANS}`, color: RED }}>What's up, dude?</div>
            <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
              <span style={{ padding: "10px 16px", border: `2px solid ${INK}`, borderRadius: 999, font: `600 20px/1 ${SANS}` }}>Hear it clearly</span>
              <span
                style={{
                  padding: "10px 16px",
                  border: `2px solid ${INK}`,
                  borderRadius: 999,
                  font: `600 20px/1 ${SANS}`,
                  background: `repeating-linear-gradient(-45deg, ${ORANGE} 0 6px, #f7c27a 6px 12px)`,
                  transform: holding ? "scale(.95)" : "none",
                }}
              >
                {holding ? "Release" : "Hold to shadow"}
              </span>
            </div>
            <div style={{ marginTop: 16, font: `700 22px/1 ${SANS}`, color: "#2f8a5f", opacity: result }}>Clarity 100 · every word heard</div>
          </div>
        </div>
        {/* Rolls at the top and (moving) bottom, and the ribbon. */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 22, borderRadius: 11, background: "#e9e0cc", border: "2px solid #3b342b" }} />
        <div style={{ position: "absolute", right: 56, top: 10, width: 16, height: 54, background: RED, clipPath: "polygon(0 0,100% 0,100% 100%,50% 80%,0 100%)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: shown, height: 22, borderRadius: 11, background: "#e9e0cc", border: "2px solid #3b342b" }} />
      </div>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, pointerEvents: "none" }} />
    </Loop>
  )
}
