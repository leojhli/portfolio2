// Letter scramble for Quickview's name: random glyphs that settle, one by
// one from the left, into the real text. Free of the DOM so it can be tested.

export const LATIN_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*+=<>/"
// Characters of a similar weight to 李嘉和, so the shuffle reads as Chinese.
export const HAN_GLYPHS = "木子士口力禾加吉喜林森永光明天地人山水火云雨月日星海江河中文书画心言青"

export type ScramblePace = {
  /** Milliseconds before the first character settles. */
  lead: number
  /** Milliseconds between one character settling and the next. */
  step: number
}

export type ScrambleCell = { char: string; settled: boolean }

const isHan = (char: string) => /\p{Script=Han}/u.test(char)

/** When each character of `target` settles. Spaces never scramble. */
export function settleTimes(target: string, pace: ScramblePace) {
  let index = 0
  return [...target].map((char) => (char === " " ? 0 : pace.lead + pace.step * index++))
}

/** Total time for `target` to settle completely. */
export function scrambleDuration(target: string, pace: ScramblePace) {
  return Math.max(0, ...settleTimes(target, pace))
}

/**
 * One frame of the scramble at `elapsed` ms: settled characters show the
 * target, the rest show a random glyph from the target character's own script.
 */
export function scrambleFrame(target: string, elapsed: number, pace: ScramblePace, random: () => number = Math.random) {
  const times = settleTimes(target, pace)
  return [...target].map((char, index): ScrambleCell => {
    if (char === " " || elapsed >= times[index]) return { char, settled: true }
    const pool = isHan(char) ? HAN_GLYPHS : LATIN_GLYPHS
    const glyphs = [...pool]
    let pick = glyphs[Math.floor(random() * glyphs.length) % glyphs.length]
    if (pick === char) pick = glyphs[(glyphs.indexOf(pick) + 1) % glyphs.length]
    return { char: pick, settled: false }
  })
}
