import { useEffect, useRef, useState, type CSSProperties } from "react"
import { getContent } from "../content/data"
import { monogramParts, monogramViewBox } from "../content/monogram"
import "../turntable.css"

const c = getContent()
const PLAYLIST = c.profile.playlist
const PLAYLIST_URL = PLAYLIST ? `https://open.spotify.com/${PLAYLIST.split(":").slice(1).join("/")}` : ""
const SPOTIFY_API = "https://open.spotify.com/embed/iframe-api/v1"

// One turn every 1.8 s at full speed: 33⅓ rpm.
const FULL = 360 / 1.8
// How quickly the platter reaches its speed, per second.
const SPIN_UP = 3.2
const SPIN_DOWN = 4.2
// The tonearm's angles, in degrees, about its pivot in the corner: resting
// off the record, then the needle on the outer groove and on the last one.
const REST = -8
const OUTER = 8
const INNER = 26
// Pressed, but Spotify never started (a browser that blocks the embed's
// sound, say): after this long the next press opens the playlist instead.
const GIVE_UP = 10000

const TINTS: Record<string, string> = { ink: "var(--rs-fg)", coral: "#ce395e", blue: "#176dc3" }
const [VX, VY, VW, VH] = monogramViewBox.split(" ").map(Number)

// The grooves wobble a little, like the contour lines behind the page, and
// the wobble lets the eye see the record turn.
const GROOVES = Array.from({ length: 7 }, (_, ring) => {
  const r = 11 + ring * 1.85
  const phase = ring * 1.7
  const points = Array.from({ length: 48 }, (_, i) => {
    const t = (i / 48) * Math.PI * 2
    const d = r + 0.45 * Math.sin(3 * t + phase) + 0.3 * Math.sin(5 * t - phase * 0.6)
    return `${(30 + d * Math.cos(t)).toFixed(2)} ${(30 + d * Math.sin(t)).toFixed(2)}`
  })
  return `M${points.join("L")}Z`
})
const RING = 2 * Math.PI * 27.5

type State = "idle" | "loading" | "playing" | "stopping" | "error"
type Playback = { isPaused: boolean; isBuffering: boolean; duration: number; position: number }
type Controller = {
  addListener(event: string, listener: (event: { data: Playback }) => void): void
  play(): void
  pause(): void
  resume(): void
  destroy(): void
}
type SpotifyApi = {
  createController(element: HTMLElement, options: { uri: string; width?: number; height?: number }, ready: (controller: Controller) => void): void
}
type SpotifyWindow = Window & { onSpotifyIframeApiReady?: (api: SpotifyApi) => void; __spotifyApi?: Promise<SpotifyApi> }

/** Loads Spotify's embed API once per page. */
function spotify(): Promise<SpotifyApi> {
  const w = window as SpotifyWindow
  if (!w.__spotifyApi) {
    w.__spotifyApi = new Promise<SpotifyApi>((resolve, reject) => {
      w.onSpotifyIframeApiReady = resolve
      const script = document.createElement("script")
      script.src = SPOTIFY_API
      script.async = true
      script.onerror = () => {
        w.__spotifyApi = undefined
        reject(new Error("Spotify did not load"))
      }
      document.head.appendChild(script)
    })
  }
  return w.__spotifyApi
}

/**
 * A record in the corner of Quickview that plays Leo's Spotify playlist. A
 * press drops the needle and the platter spins up; the tonearm creeps inward
 * and a ring around the record fills as each track plays; a second press
 * lifts the needle and the record winds down. Spotify's own player does the
 * playing, out of sight behind the record. Visitors who prefer reduced motion
 * get the music without the spinning.
 */
export default function Turntable() {
  const [state, setState] = useState<State>("idle")
  const [progress, setProgress] = useState(0)
  const latest = useRef(state)
  latest.current = state
  const record = useRef<SVGGElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const motor = useRef({ speed: 0, target: 0, angle: 0, raf: 0, last: 0 })
  const press = useRef<() => void>(() => {})
  const warm = useRef<() => void>(() => {})

  useEffect(() => {
    if (!PLAYLIST) return
    const still = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const m = motor.current
    let controller: Controller | undefined
    let creating: Promise<Controller> | undefined
    let started = false
    let playing = false
    let stuck = false
    let wait = 0
    let alive = true

    const tick = (now: number) => {
      m.raf = 0
      const dt = m.last ? Math.min(0.05, (now - m.last) / 1000) : 1 / 60
      m.last = now
      const k = m.target > m.speed ? SPIN_UP : SPIN_DOWN
      m.speed += (m.target - m.speed) * (1 - Math.exp(-k * dt))
      if (Math.abs(m.target - m.speed) < 0.004) m.speed = m.target
      m.angle = (m.angle + m.speed * FULL * dt) % 360
      record.current?.style.setProperty("--tt-turn", `${m.angle}deg`)
      if (m.target === 0 && m.speed < 0.02) {
        m.speed = 0
        setState((s) => (s === "stopping" ? "idle" : s))
      }
      if (m.speed > 0 || m.target > 0) m.raf = requestAnimationFrame(tick)
      else m.last = 0
    }
    const spin = (on: boolean) => {
      m.target = on ? 1 : 0
      // With reduced motion, or in a background tab where frames stall, the
      // record simply stops.
      if (still() || (!on && document.hidden)) {
        m.speed = m.target
        if (!on) setState((s) => (s === "stopping" ? "idle" : s))
        return
      }
      if (!m.raf) m.raf = requestAnimationFrame(tick)
    }

    const make = () => {
      if (!creating) {
        creating = spotify().then(
          (api) =>
            new Promise<Controller>((resolve, reject) => {
              if (!alive || !host.current) return reject(new Error("gone"))
              const slot = document.createElement("div")
              host.current.appendChild(slot)
              api.createController(slot, { uri: PLAYLIST, width: 300, height: 80 }, (made) => {
                controller = made
                made.addListener("playback_update", ({ data }) => {
                  if (data.duration) setProgress(Math.min(1, data.position / data.duration))
                  const now = !data.isPaused && !data.isBuffering
                  if (now === playing || (!now && !data.isPaused)) return
                  playing = now
                  if (now) {
                    window.clearTimeout(wait)
                    stuck = false
                    setState("playing")
                    spin(true)
                  } else {
                    setState((s) => (s === "playing" ? "stopping" : s))
                    spin(false)
                  }
                })
                made.addListener("ready", () => resolve(made))
              })
            }),
        )
        creating.catch(() => {
          if (!alive) return
          creating = undefined
          stuck = true
          setState("error")
        })
      }
      return creating
    }
    // Pointing at the record loads Spotify, so a press starts sooner.
    warm.current = () => void make().catch(() => {})

    press.current = () => {
      if (stuck) {
        // Spotify could not play here: open the playlist itself instead.
        window.open(PLAYLIST_URL, "_blank", "noopener")
        return
      }
      if (playing || latest.current === "loading") {
        controller?.pause()
        playing = false
        window.clearTimeout(wait)
        setState("stopping")
        spin(false)
        return
      }
      setState("loading")
      window.clearTimeout(wait)
      wait = window.setTimeout(() => {
        if (playing || latest.current !== "loading") return
        stuck = true
        setState("error")
      }, GIVE_UP)
      make()
        .then((made) => {
          if (!alive || latest.current !== "loading") return
          if (started) made.resume()
          else made.play()
          started = true
        })
        .catch(() => {})
    }

    return () => {
      alive = false
      if (m.raf) cancelAnimationFrame(m.raf)
      m.raf = 0
      window.clearTimeout(wait)
      controller?.pause()
      controller?.destroy()
    }
  }, [])

  if (!PLAYLIST) return null

  const on = state === "loading" || state === "playing"
  const arm = on ? OUTER + (INNER - OUTER) * progress : REST
  const label =
    state === "error" ? "Open Leo's playlist on Spotify" : on ? "Pause Leo's playlist" : "Play Leo's playlist, from Spotify"

  return (
    <div className="tt-dock">
      <button
        type="button"
        className="tt"
        data-state={state}
        aria-pressed={state === "error" ? undefined : on}
        aria-label={label}
        onClick={() => press.current()}
        onPointerEnter={() => warm.current()}
        onFocus={() => warm.current()}
        style={{ "--tt-arm": `${arm}deg`, "--tt-left": `${RING * (1 - progress)}` } as CSSProperties}
      >
        <svg className="tt-art" viewBox="0 0 60 60" aria-hidden="true">
          <circle className="tt-track" cx="30" cy="30" r="27.5" />
          <circle className="tt-ring" cx="30" cy="30" r="27.5" strokeDasharray={RING} />
          <circle className="tt-disc" cx="30" cy="30" r="24" />
          <g className="tt-record" ref={record}>
            {GROOVES.map((d, i) => (
              <path key={i} d={d} className="tt-groove" />
            ))}
            <circle className="tt-label" cx="30" cy="30" r="8.2" />
            <svg x="25.5" y="23" width="9" height="14" viewBox={`${VX} ${VY} ${VW} ${VH}`}>
              {monogramParts.map((part) => (
                <path key={part.id} d={part.d} fill={TINTS[part.tone] ?? TINTS.ink} fillRule="evenodd" />
              ))}
            </svg>
          </g>
          <g className="tt-arm">
            <line x1="54" y1="8" x2="54" y2="35" />
            <rect x="52.2" y="34" width="3.6" height="5" rx="1" />
          </g>
          <circle className="tt-pivot" cx="54" cy="8" r="2.6" />
        </svg>
      </button>
      {/* Spotify's player, out of sight; the record is its controls. */}
      <div className="tt-player" ref={host} aria-hidden="true" />
    </div>
  )
}
