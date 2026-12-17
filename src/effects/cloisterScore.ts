export type ScoreFiles = { action: string; reading: string; foley: string }

// Start the downloads with the model. Decoding waits for the audio context
// unlocked by the visitor, and neither step holds up the loading screen.
export async function fetchScore(files: ScoreFiles, signal: AbortSignal) {
  const read = async (url: string) => {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error("Could not load the film score")
    return response.arrayBuffer()
  }
  return Promise.all([read(files.action), read(files.reading)])
}

// The action cue follows screen seconds. The strings underneath it run
// continuously so a chapter can stay open indefinitely without losing a beat.
export function createScore(
  c: AudioContext,
  output: AudioNode,
  action: AudioBuffer,
  reading: AudioBuffer,
) {
  const loop = c.createBufferSource()
  const room = c.createGain()
  loop.buffer = reading
  loop.loop = true
  room.gain.value = 0
  loop.connect(room)
  room.connect(output)
  loop.start()
  room.gain.setTargetAtTime(1, c.currentTime, .26)

  let voice: { source: AudioBufferSourceNode; level: GainNode; origin: number } | undefined
  function release(fade: number) {
    if (!voice) return
    const now = c.currentTime
    voice.level.gain.setTargetAtTime(0, now, fade)
    voice.source.stop(now + 6 * fade)
    voice = undefined
  }

  return {
    follow(seconds: number) {
      if (!Number.isFinite(seconds) || seconds < 0 || seconds >= action.duration) return
      const now = c.currentTime
      // Leave the performance at its recorded pitch through the short
      // ease at each stop. Only re-cue on a seek, replay or stalled frame.
      if (voice && Math.abs(now - voice.origin - seconds) < .24) return
      release(.014)
      const source = c.createBufferSource()
      const level = c.createGain()
      source.buffer = action
      source.connect(level)
      level.connect(output)
      level.gain.value = 0
      level.gain.setTargetAtTime(1, now, seconds < .01 ? .006 : .025)
      room.gain.setTargetAtTime(.045, now, .09)
      source.onended = () => {
        source.disconnect()
        level.disconnect()
      }
      // Include a little pickup as the camera accelerates from a stop.
      const offset = Math.max(0, seconds - .045)
      source.start(now, offset)
      voice = { source, level, origin: now - offset }
    },
    hold() {
      if (!voice) return
      release(.062)
      room.gain.setTargetAtTime(1, c.currentTime, .18)
    },
    dispose() {
      release(.01)
      loop.stop()
      loop.disconnect()
      room.disconnect()
    },
  }
}
