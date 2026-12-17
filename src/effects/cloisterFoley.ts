import type { Contact } from "../three/cloisterCourse"

export type SceneSound = Contact["sound"] | {
  kind: "air"
  level: number
  screenTime: number
  dive: number
  bank: number
}

// One packed recording keeps the closely spaced impacts on a single clock.
// Seconds 0–2.4 hold six boot strikes, 2.4–5.4 three landings, 5.4 the
// palm hit, 6–7.8 three cloak movements and 8–13 the stereo wind loop.
export function createFoley(c: AudioContext, output: AudioNode, audio: AudioBuffer) {
  const draft = c.createBufferSource()
  const volume = c.createGain()
  const pan = c.createStereoPanner()
  volume.gain.value = 0
  draft.buffer = audio
  draft.loop = true
  draft.loopStart = 8
  draft.loopEnd = 13
  draft.connect(volume).connect(pan).connect(output)
  draft.start(c.currentTime, 8)

  function play(offset: number, length: number, gain: number, side = 0, speed = 1, delay = 0) {
    const hit = c.createBufferSource()
    const level = c.createGain()
    const stereo = c.createStereoPanner()
    hit.buffer = audio
    hit.playbackRate.value = speed
    level.gain.value = gain
    stereo.pan.value = side
    hit.connect(level).connect(stereo).connect(output)
    hit.start(c.currentTime + delay, offset, length)
    hit.onended = () => {
      hit.disconnect()
      level.disconnect()
      stereo.disconnect()
    }
  }

  let step = 0
  let last = -1
  const order = [0, 3, 2, 5, 4, 1]
  return {
    move({ screenTime, dive, level, bank }: Extract<SceneSound, {kind: "air"}>) {
      if (screenTime < last) step = 0
      last = screenTime
      const falling = dive >= 0
      const rush = falling ? .12 + .63 * Math.pow(dive, 1.35) : .012 + .106 * level * level
      volume.gain.setTargetAtTime(rush, c.currentTime, falling ? .067 : .044)
      pan.pan.setTargetAtTime(falling ? -.23 * Math.sin(dive * Math.PI * 2) : bank * 1.6, c.currentTime, .09)
    },
    contact(event: Contact["sound"]) {
      if (event.kind === "step") {
        const side = event.side === 0 ? -.22 : .22
        const index = order[step++ % order.length]
        play(.4 * index + .014, .37, .32, side, .96 + index * .019)
        if (step % 3 === 1) play(6.014, .52, .026, -side, .82, .08)
      } else if (event.kind === "land") {
        const index = event.weight < .8 ? 2 : last < 3 ? 0 : 1
        play(2.414 + index, .946, .57 * event.weight, 0, index === 0 ? .93 : 1.04)
        play(6.614, .52, .08 * event.weight, .18, .83, .06)
      } else if (event.kind === "takeoff") {
        play(.814, .37, .36, -.13)
        play(7.214, .52, .15, .26, .86, .055)
      } else if (event.kind === "vault") {
        play(6.614, .52, .12, -.3, .87)
        play(5.414, .44, .17, .23, .91, .2)
      } else {
        play(5.414, .44, .12, -.16, 1.06)
        play(1.614, .37, .34, .19, .88)
        play(6.014, .52, .1, -.14, .78, .04)
        play(.414, .37, .23, -.19, 1.08, .32)
      }
    },
    hold() {
      volume.gain.setTargetAtTime(.006, c.currentTime, .09)
    },
    dispose() {
      draft.stop()
      draft.disconnect()
      volume.disconnect()
      pan.disconnect()
    },
  }
}
