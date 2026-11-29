// Three chapter runs, then the finale: the slow-motion wall jump and aerial pullback.
export const CLOISTER_SEGMENT_DURATIONS = [3.15, 2.3, 2.8, 8.55] as const
export const CLOISTER_FINALE = 3
export const CLOISTER_MAX_FRAME_DELTA = 0.05

export type CloisterPhase = "loading" | "playing" | "paused" | "reading" | "aerial" | "fallback"

export type CloisterTimelineSample = {
  segment: number
  time: number
  progress: number
  completed: boolean
}

/** A shot clock independent of renderer time, camera paths and animation assets. */
export class CloisterTimeline {
  private readonly durations: readonly number[]
  private phase: CloisterPhase = "loading"
  private segment = 0
  private revision = 0
  private elapsed = 0
  private completionEmitted = false
  private disposed = false

  constructor(durations: readonly number[] = CLOISTER_SEGMENT_DURATIONS) {
    if (
      durations.length !== CLOISTER_SEGMENT_DURATIONS.length ||
      durations.some((duration) => !Number.isFinite(duration) || duration <= 0)
    )
      throw new RangeError("The cloister requires four positive shot durations")
    this.durations = [...durations]
  }

  get time() {
    return this.elapsed
  }

  configure(phase: CloisterPhase, segment: number, revision: number) {
    if (this.disposed) return
    if (
      !Number.isInteger(segment) ||
      segment < 0 ||
      segment >= this.durations.length
    )
      throw new RangeError("Unknown cloister segment")
    if (!Number.isFinite(revision))
      throw new RangeError("A replay revision must be finite")

    if (segment !== this.segment || revision !== this.revision) {
      this.segment = segment
      this.revision = revision
      this.elapsed = 0
      this.completionEmitted = false
    }
    this.phase = phase
    // Chapter navigation is a seek to its composed reading pose, not playback.
    if (phase === "reading" || phase === "aerial") {
      this.elapsed = this.durations[this.segment]
      this.completionEmitted = true
    }
  }

  /** Returns the segment once on completion; the caller chooses the next state. */
  advance(dt: number): number | null {
    if (
      this.disposed ||
      this.phase !== "playing" ||
      this.completionEmitted ||
      !Number.isFinite(dt) ||
      dt <= 0
    )
      return null
    const duration = this.durations[this.segment]
    const next = this.elapsed + Math.min(dt, CLOISTER_MAX_FRAME_DELTA)
    // Snap accumulated floating-point error at the exact authored endpoint.
    this.elapsed = next >= duration - 1e-9 ? duration : next
    if (this.elapsed < duration) return null
    this.completionEmitted = true
    return this.segment
  }

  sample(): CloisterTimelineSample {
    const duration = this.durations[this.segment]
    return {
      segment: this.segment,
      time: this.elapsed,
      progress: this.elapsed / duration,
      completed: this.elapsed === duration,
    }
  }

  dispose() {
    this.disposed = true
  }
}

/** Seconds over which playback gathers speed after it starts or resumes. */
export const CLOISTER_EASE_IN = 0.4
/** Film seconds before a stop over which playback slows to rest. */
export const CLOISTER_EASE_OUT = 0.42

/**
 * How much film time a frame of real time should advance, so the camera and
 * the runner glide into each stop and gather speed when play resumes instead
 * of freezing and lurching. Near the end the speed is sqrt(remaining / span):
 * a constant deceleration that arrives at the authored pose with no velocity,
 * one span later than an unshaped stop would.
 */
export function easedStep(dt: number, elapsed: number, duration: number, sincePlay: number) {
  if (!(dt > 0)) return 0
  const start = Math.min(1, 0.18 + 0.82 * Math.max(0, sincePlay) / CLOISTER_EASE_IN)
  const remaining = duration - elapsed
  // A floor keeps the last hundredths moving so the stop always arrives.
  const stop = remaining < CLOISTER_EASE_OUT ? Math.max(0.06, Math.sqrt(Math.max(0, remaining) / CLOISTER_EASE_OUT)) : 1
  return dt * Math.min(start, stop)
}
