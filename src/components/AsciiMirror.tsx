import { useEffect, useRef, useState } from "react"
import "../commands.css"

const RAMP = " .'`^,:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"
const WIDTH = 960

type Status = "idle" | "asking" | "live" | "denied" | "unavailable"

/**
 * The Video to ASCII idea on the visitor's own camera. Nothing starts until
 * they press the button; frames are turned into characters on this device and
 * never leave it. Closing the mirror stops the camera.
 */
export default function AsciiMirror({ onClose }: { onClose: () => void }) {
  const [status, setStatus] = useState<Status>(() =>
    typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function" ? "idle" : "unavailable",
  )
  const [columns, setColumns] = useState(120)
  const [colour, setColour] = useState(false)
  const [copied, setCopied] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const settings = useRef({ columns, colour })
  const text = useRef("")
  const start = useRef<HTMLButtonElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  settings.current = { columns, colour }

  const stop = () => {
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
  }

  useEffect(() => {
    ;(start.current ?? close.current)?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", key, true)
    return () => {
      window.removeEventListener("keydown", key, true)
      stop()
    }
  }, [onClose])

  const begin = async () => {
    setStatus("asking")
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      stream.current = media
      const source = video.current
      if (!source) return stop()
      source.srcObject = media
      await source.play().catch(() => {})
      setStatus("live")
    } catch (error) {
      setStatus((error as DOMException)?.name === "NotAllowedError" ? "denied" : "unavailable")
    }
  }

  useEffect(() => {
    if (status !== "live") return
    const source = video.current
    const surface = canvas.current
    const ink = surface?.getContext("2d")
    const grid = document.createElement("canvas")
    const sampler = grid.getContext("2d", { willReadFrequently: true })
    if (!source || !surface || !ink || !sampler) return
    let frame = 0,
      last = 0
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (now - last < 33 || source.readyState < 2 || !source.videoWidth) return
      last = now
      const { columns: cols, colour: tinted } = settings.current
      const height = Math.round((WIDTH * source.videoHeight) / source.videoWidth)
      if (surface.width !== WIDTH || surface.height !== height) {
        surface.width = WIDTH
        surface.height = height
      }
      const cell = WIDTH / cols
      const line = cell * 1.9
      const rows = Math.max(1, Math.floor(height / line))
      grid.width = cols
      grid.height = rows
      // Mirrored, like looking into a glass.
      sampler.setTransform(-1, 0, 0, 1, cols, 0)
      sampler.drawImage(source, 0, 0, cols, rows)
      const pixels = sampler.getImageData(0, 0, cols, rows).data
      ink.fillStyle = "#050505"
      ink.fillRect(0, 0, WIDTH, height)
      ink.font = `${line * 0.95}px "Geist Mono", ui-monospace, monospace`
      ink.textBaseline = "top"
      ink.fillStyle = "#f2f2ee"
      let lines = ""
      for (let row = 0; row < rows; row++) {
        let out = ""
        for (let col = 0; col < cols; col++) {
          const i = (row * cols + col) * 4
          const r = pixels[i],
            g = pixels[i + 1],
            b = pixels[i + 2]
          const light = (r * 0.299 + g * 0.587 + b * 0.114) / 255
          const glyph = RAMP[Math.min(RAMP.length - 1, Math.floor(light ** 1.2 * RAMP.length))]
          out += glyph
          if (glyph === " ") continue
          if (tinted) ink.fillStyle = `rgb(${r},${g},${b})`
          ink.fillText(glyph, col * cell, row * line)
        }
        lines += out.trimEnd() + "\n"
      }
      text.current = lines
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [status])

  // Say "copied" the moment it is pressed; take it back only if the copy fails.
  const copy = async () => {
    setCopied(true)
    const reset = window.setTimeout(() => setCopied(false), 1200)
    try {
      await navigator.clipboard.writeText(text.current)
    } catch {
      window.clearTimeout(reset)
      setCopied(false)
    }
  }

  return (
    <div className="mirror" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="mirror-panel" role="dialog" aria-modal="true" aria-labelledby="mirror-title">
        <header>
          <div>
            <h2 id="mirror-title">ASCII mirror</h2>
            <p>The Video to ASCII renderer, running on your camera. Everything stays on your device.</p>
          </div>
          <button ref={close} type="button" className="mirror-close" aria-label="Close the mirror" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="mirror-stage" data-status={status}>
          <video ref={video} muted playsInline aria-hidden="true" />
          <canvas
            ref={canvas}
            width={WIDTH}
            height={540}
            role="img"
            aria-label="Your camera image drawn in text characters"
          />
          {status !== "live" && (
            <div className="mirror-start">
              {status === "idle" && (
                <button ref={start} type="button" onClick={begin}>
                  Turn on camera
                </button>
              )}
              {status === "asking" && <p role="status">Waiting for camera permission…</p>}
              {status === "denied" && (
                <>
                  <p role="status">Camera access was blocked. Allow it in the address bar, then try again.</p>
                  <button type="button" onClick={begin}>
                    Try again
                  </button>
                </>
              )}
              {status === "unavailable" && <p role="status">No camera is available in this browser.</p>}
            </div>
          )}
        </div>
        <div className="mirror-controls">
          <label>
            Detail
            <input
              type="range"
              min={60}
              max={180}
              step={10}
              value={columns}
              onChange={(event) => setColumns(Number(event.target.value))}
            />
            <output>{columns} cols</output>
          </label>
          <button type="button" aria-pressed={colour} onClick={() => setColour((value) => !value)}>
            Colour
          </button>
          <button type="button" disabled={status !== "live"} onClick={copy}>
            {copied ? "Copied" : "Copy as text"}
          </button>
        </div>
      </div>
    </div>
  )
}
