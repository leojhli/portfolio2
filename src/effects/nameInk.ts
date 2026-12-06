// Timing for the handwritten name: when each stroke starts and ends, so a pen
// or brush moves at a steady hand's pace instead of every stroke taking the
// same time. Kept free of the DOM so it can be tested on its own.

export type InkStroke = { start: number; end: number; group: number }

export type InkPace = {
  /** Milliseconds per unit of stroke length. */
  speed: number
  /** Shortest time a stroke may take, so dots and ticks still read. */
  minimum: number
  /** Pause while the pen or brush lifts between strokes. */
  lift: number
  /** Extra pause between groups (letters or characters). */
  rest: number
}

/** Lays strokes out on a timeline in the order given. */
export function inkTimeline(groups: number[][], pace: InkPace) {
  const strokes: InkStroke[] = []
  let t = 0
  groups.forEach((lengths, group) => {
    if (group > 0) t += pace.rest
    lengths.forEach((length, index) => {
      if (index > 0) t += pace.lift
      const duration = Math.max(pace.minimum, length * pace.speed)
      strokes.push({ start: t, end: t + duration, group })
      t += duration
    })
  })
  return { strokes, total: t }
}

/** Length of a brush median, a list of [x, y] points. */
export function medianLength(points: number[][]) {
  let length = 0
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(
      points[i][0] - points[i - 1][0],
      points[i][1] - points[i - 1][1],
    )
  return length
}

/** Eases in, travels, then eases off at the end of the stroke. */
export const brushEase = (x: number) =>
  x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2

/** How far along a stroke is at time t, from 0 to 1 and eased. */
export function strokeProgress(
  stroke: InkStroke,
  t: number,
  ease: (x: number) => number = brushEase,
) {
  if (t <= stroke.start) return 0
  if (t >= stroke.end) return 1
  return ease((t - stroke.start) / (stroke.end - stroke.start))
}

/** The pace for 李嘉和: about four and a half seconds for all 29 strokes. */
export const chinesePace: InkPace = {
  speed: 0.25,
  minimum: 90,
  lift: 45,
  rest: 200,
}

/** How hot a cut is: 1 while the laser is on it, cooling to 0 over `cool` ms. */
export function strokeHeat(stroke: InkStroke, t: number, cool: number) {
  if (t < stroke.start) return 0
  if (t <= stroke.end) return 1
  return Math.max(0, 1 - (t - stroke.end) / cool)
}
