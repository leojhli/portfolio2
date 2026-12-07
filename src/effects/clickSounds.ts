// Quickview's click sounds: a key-switch feel, synthesized on the fly.
// Pressing gives a soft "thock" (a short pitched body with a crisp
// noise edge); letting go gives a small high tick. A click on empty
// space gets its own lighter "tap": a round droplet pop with a little
// weight under it, so it reads as a different, smaller thing. Nothing is downloaded,
// and the context only starts after the visitor presses something.

export type ClickCue = "press" | "release" | "tap"

type Ctx = AudioContext

export type ClickSounds = {
  play(cue: ClickCue): void
  setEnabled(on: boolean): void
  dispose(): void
}

// Every press is a touch different, so a run of clicks never sounds like a loop.
const jitter = (amount: number, random: () => number) => 1 + (random() * 2 - 1) * amount

export function createClickSounds(
  factory: () => Ctx = () => new AudioContext(),
  random: () => number = Math.random,
): ClickSounds {
  let context: Ctx | null = null
  let master: GainNode | null = null
  let noise: AudioBuffer | null = null
  let enabled = true
  let disposed = false
  let lastPress = -Infinity
  let lastTap = -Infinity

  const setup = () => {
    if (context) return context
    context = factory()
    master = context.createGain()
    master.gain.value = 0.55
    master.connect(context.destination)
    // 80 ms of white noise, reused for every transient.
    const length = Math.ceil(context.sampleRate * 0.08)
    noise = context.createBuffer(1, length, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = random() * 2 - 1
    return context
  }

  const burst = (ctx: Ctx, at: number, type: BiquadFilterType, freq: number, q: number, volume: number, length: number) => {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(volume, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    source.connect(filter).connect(gain).connect(master!)
    source.start(at, random() * 0.05)
    source.stop(at + length + 0.01)
    source.onended = () => gain.disconnect()
  }

  const body = (ctx: Ctx, at: number, from: number, to: number, volume: number, length: number, wave: OscillatorType = "sine") => {
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + length)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(master!)
    osc.start(at)
    osc.stop(at + length + 0.01)
    osc.onended = () => gain.disconnect()
  }

  const sound = (cue: ClickCue) => {
    const ctx = context
    if (!ctx || !master || !enabled || disposed || ctx.state !== "running") return
    const now = ctx.currentTime
    if (cue === "press") {
      // A finger drumming on a button still sounds clean.
      if (now - lastPress < 0.03) return
      lastPress = now
      const pitch = jitter(0.05, random)
      burst(ctx, now, "bandpass", 3400 * pitch, 1.1, 0.5, 0.012)
      body(ctx, now, 260 * pitch, 120 * pitch, 0.55, 0.07)
      body(ctx, now, 1250 * pitch, 900 * pitch, 0.06, 0.03, "triangle")
    } else if (cue === "tap") {
      if (now - lastTap < 0.05) return
      lastTap = now
      const pitch = jitter(0.07, random)
      // The droplet: a sine that rises as it fades, like a bubble popping.
      body(ctx, now, 520 * pitch, 1150 * pitch, 0.32, 0.055)
      // A low, soft thud underneath gives it body.
      body(ctx, now, 150 * pitch, 85 * pitch, 0.3, 0.06)
      // A muffled edge so the start is crisp without being sharp.
      burst(ctx, now, "lowpass", 2400 * pitch, 0.8, 0.18, 0.01)
    } else {
      const pitch = jitter(0.04, random)
      burst(ctx, now, "highpass", 5200 * pitch, 0.7, 0.22, 0.008)
      body(ctx, now, 1900 * pitch, 1500 * pitch, 0.07, 0.022, "triangle")
    }
  }

  return {
    play(cue) {
      if (!enabled || disposed) return
      try {
        const ctx = setup()
        if (ctx.state === "suspended") {
          void ctx.resume().then(() => sound(cue)).catch(() => {})
          return
        }
        sound(cue)
      } catch {
        // No audio here: every click still works, silently.
      }
    },
    setEnabled(on) {
      enabled = on
    },
    dispose() {
      disposed = true
      if (context && context.state !== "closed") void context.close().catch(() => {})
    },
  }
}

// What counts as something to press.
export const PRESSABLE =
  'button, a[href], summary, label, [role="button"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"], [data-click-sound]'

export const pressable = (target: EventTarget | null): HTMLElement | null => {
  if (!(target instanceof Element)) return null
  const el = target.closest<HTMLElement>(PRESSABLE)
  if (!el || el.matches(':disabled, [aria-disabled="true"]') || el.closest("[data-no-click-sound]")) return null
  return el
}
