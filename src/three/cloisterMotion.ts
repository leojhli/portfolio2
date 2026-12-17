import { AnimationClip, MathUtils } from "three"

// The source clips are sampled at 30 Hz. Straight lines between those poses
// change angular velocity at every key, most visibly at the trailing knee.
// Fit a uniform cubic B-spline to the samples once, before creating the actions.
// The mixer can then use its usual fast, random-access interpolants.
export function smoothMotion(clip: AnimationClip) {
  if (!["run", "climb", "vault", "ninjaStart", "ninjaLand", "idle"].includes(clip.name)) return
  const repeat = clip.name === "run" || clip.name === "idle"
  for (const track of clip.tracks) {
    const { times, values } = track
    const last = times.length - 1
    if (last < 3 || times[0] !== 0 || Math.abs(times[last] - clip.duration) > 1e-4) continue
    const n = track.getValueSize()
    const rotation = track.ValueTypeName === "quaternion"
    const count = last * 4
    const seconds = new Float32Array(count + 1)
    const samples = new Float32Array((count + 1) * n)
    const weight = new Float64Array(4)
    for (let i = 0; i <= count; i++) {
      const k = Math.floor(i / 4)
      const u = i / 4 - k
      seconds[i] = (i / count) * clip.duration
      weight[0] = (1 - u) ** 3 / 6
      weight[1] = (4 - 6 * u * u + 3 * u ** 3) / 6
      weight[2] = (4 - 6 * (1 - u) ** 2 + 3 * (1 - u) ** 3) / 6
      weight[3] = u ** 3 / 6
      const base = i * n
      for (let j = 0; j < 4; j++) {
        const key = k + j - 1
        const start = n * (repeat ? (key + last) % last : Math.max(0, Math.min(last, key)))
        // q and -q are the same pose. Average in one hemisphere.
        let sign = 1
        if (rotation) {
          let dot = 0
          for (let c = 0; c < n; c++) dot += values[k * n + c] * values[start + c]
          if (dot < 0) sign = -1
        }
        for (let c = 0; c < n; c++) samples[base + c] += sign * weight[j] * values[start + c]
      }
      if (rotation) {
        const length = Math.hypot(samples[base], samples[base + 1], samples[base + 2], samples[base + 3])
        for (let c = 0; c < n; c++) samples[base + c] /= length
      }
    }
    track.times = seconds
    track.values = clip.name === "vault" ? easeVault(seconds, samples, n, rotation) : samples
  }
}

// Soften the two very fast reversals in the captured vault. Use a symmetric
// kernel at load time so the hand plant and the landing keep their timing.
function easeVault(times: Float32Array, values: Float32Array, size: number, rotation: boolean) {
  const result = values.slice()
  const { smoothstep } = MathUtils
  const weights = [1, 6, 15, 20, 15, 6, 1]
  for (let i = 0; i < times.length; i++) {
    const t = times[i]
    const mix = smoothstep(t, .06, .16) * (1 - smoothstep(t, .26, .36))
      + smoothstep(t, .51, .61) * (1 - smoothstep(t, .74, .84))
    if (!mix) continue
    const base = i * size
    result.fill(0, base, base + size)
    for (let j = 0; j < weights.length; j++) {
      const index = MathUtils.clamp(i + (j - 3) * 3, 0, times.length - 1) * size
      let weight = weights[j] / 64
      if (rotation) {
        let dot = 0
        for (let k = 0; k < size; k++) dot += values[base + k] * values[index + k]
        if (dot < 0) weight *= -1
      }
      for (let k = 0; k < size; k++) result[base + k] += weight * values[index + k]
    }
    let squared = 0
    for (let k = base; k < base + size; k++) {
      result[k] = MathUtils.lerp(values[k], result[k], mix)
      squared += result[k] ** 2
    }
    if (rotation) {
      const length = Math.sqrt(squared)
      for (let k = base; k < base + size; k++) result[k] /= length
    }
  }
  return result
}
