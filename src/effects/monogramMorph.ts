// The 李 logo is built from the letters of "Leo Li": an L, an e and an o
// (blue in the original drawing) and an L and an i (coral). This module
// moves each piece between its place in 李 and its place in the word, so the
// logo can unfold into "Leo Li" and fold back. Free of the DOM so it can be
// tested.

import { monogramParts, monogramViewBox } from "../content/monogram"

type Point = readonly [number, number]
type Shape = Point[][]

const [VB_X, VB_Y, VB_W, VB_H] = monogramViewBox.split(" ").map(Number)

function parse(d: string): Shape {
  return d
    .split("Z")
    .map((sub) => sub.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [])
    .filter((n) => n.length)
    .map((n) => {
      const pts: Point[] = []
      for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]])
      return pts
    })
}

// The word, drawn in the logo's coordinates: cap top, x-height, baseline and
// stroke width, leaning a little like the logo's own strokes.
const CAP = 280
const XH = 460
const BASE = 900
const T = 80
const LEAN = 0.12
const lean = ([x, y]: Point): Point => [x + (BASE - y) * LEAN, y]

// Each list follows the point order of the matching logo piece, so every
// corner travels to the corner it becomes.
const word: Record<string, Shape> = {
  // L: stem top-left, stem top-right, inner corner, arm top, arm end, bottom-left
  "upper-right": [[[60, CAP], [60 + T, CAP], [60 + T, BASE - T], [390, BASE - T], [390, BASE], [60, BASE]]],
  // e: the outline, then in through a hairline seam to the eye
  "lower-hook": [[
    [440, XH], [760, XH], [760, 730], [440 + T, 730], [440 + T, BASE - T], [760, BASE - T], [760, BASE], [440, BASE],
    [440, XH], [440 + T, XH + T], [440 + T, 650], [760 - T, 650], [760 - T, XH + T], [440 + T, XH + T],
  ]],
  // o: outside, then the counter
  counter: [
    [[820, XH], [1150, XH], [1150, BASE], [820, BASE]],
    [[820 + T, XH + T], [1150 - T, XH + T], [1150 - T, BASE - T], [820 + T, BASE - T]],
  ],
  // L (the logo's Γ turned over): arm end, bottom-left, stem top-left, stem top-right, inner corner, arm top
  "upper-left": [[[1670, BASE], [1350, BASE], [1350, CAP], [1350 + T, CAP], [1350 + T, BASE - T], [1670, BASE - T]]],
  // i
  "left-leg": [[[1725, XH], [1725 + T, XH], [1725 + T, BASE], [1725, BASE]]],
  dot: [[[1725, CAP], [1725 + T, CAP], [1725 + T, CAP + T], [1725, CAP + T]]],
}

// The one piece that is not a letter (the right leg of 木) shrinks away.
function shrink(shape: Shape): Shape {
  const all = shape.flat()
  const cx = all.reduce((s, p) => s + p[0], 0) / all.length
  const cy = all.reduce((s, p) => s + p[1], 0) / all.length
  return shape.map((sub) => sub.map(() => [cx, cy] as Point))
}

export const WORD_WIDTH = 1895 - VB_X
/** Order the pieces settle in, left to right through the word. */
const ORDER = ["upper-right", "lower-hook", "counter", "upper-left", "left-leg", "dot", "right-leg"]
const STAGGER = 0.07
const SPAN = 1 - STAGGER * (ORDER.length - 2)

export const morphParts = monogramParts.map((part) => {
  const from = parse(part.d)
  const target = word[part.id]
  const to = target ? target.map((sub) => sub.map(lean)) : shrink(from)
  if (to.length !== from.length || to.some((sub, i) => sub.length !== from[i].length))
    throw new Error(`monogram morph: ${part.id} has a different number of points`)
  return { id: part.id, letter: !!target, from, to, rank: Math.max(0, ORDER.indexOf(part.id)) }
})

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const clamp = (t: number) => Math.min(1, Math.max(0, t))

const fmt = (n: number) => Math.round(n * 10) / 10

/**
 * One frame: `t` is 0 for 李 and 1 for "Leo Li". Returns each piece's path
 * and opacity, plus the viewBox for that frame.
 */
export function morphFrame(t: number) {
  const parts = morphParts.map((part) => {
    // Letters leave one after another; the right leg goes first.
    const local = ease(clamp((t - (part.letter ? part.rank * STAGGER : 0)) / SPAN))
    const d = part.from
      .map((sub, s) => {
        const pts = sub.map(([x, y], i) => {
          const [tx, ty] = part.to[s][i]
          return `${fmt(x + (tx - x) * local)} ${fmt(y + (ty - y) * local)}`
        })
        return `M${pts.join(" L")} Z`
      })
      .join(" ")
    return { id: part.id, d, opacity: part.letter ? 1 : 1 - local }
  })
  const width = VB_W + (WORD_WIDTH - VB_W) * ease(clamp(t))
  return { parts, viewBox: `${VB_X} ${VB_Y} ${fmt(width)} ${VB_H}`, aspect: width / VB_H }
}
