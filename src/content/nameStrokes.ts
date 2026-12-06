import li from "../assets/name/li.json"
import jia from "../assets/name/jia.json"
import he from "../assets/name/he.json"

/**
 * Stroke data for 李嘉和. Each character lists its strokes in writing order:
 * `strokes` are the filled outlines and `medians` the centre line a brush
 * follows, both in a 1024 unit box with y pointing up (baseline at 900).
 */
export const chineseCharacters = [li, jia, he] as {
  strokes: string[]
  medians: number[][][]
}[]

/** Original cursive "Leo Li", drawn along the pen's path rather than glyph edges. */
export const englishStrokes = [
  "M75 122 C150 105 185 25 143 30 C110 33 107 137 67 177 C40 202 20 170 57 163 C96 153 126 185 164 169 C191 151 205 129 187 127 C157 126 151 179 183 178 C206 177 225 151 230 138 C209 125 199 169 222 176 C251 185 272 138 250 132 C234 122 226 142 238 148 C250 155 275 143 285 135",
  "M375 122 C450 105 485 25 443 30 C410 33 407 137 367 177 C340 202 320 170 357 163 C396 153 426 185 464 169 C480 159 490 135 494 127 L480 161 Q472 184 499 174 L526 151",
  "M502 102 L503 99",
]

/**
 * "Leo Li" as a geometric monoline, in the order a laser would cut it:
 * L, e (bar then bowl), o, L, the stem of the i, then its dot.
 * Cap height 100 and x-height 70 on a baseline at y = 110.
 */
export const engravedLatin = {
  viewBox: "-8 0 396 122",
  words: [
    [
      "M10 10 V110 H62",
      "M80 75 H150 A35 35 0 1 0 139.7 99.7",
      "M235 75 A35 35 0 1 0 165 75 A35 35 0 1 0 235 75",
    ],
    ["M298 10 V110 H350", "M374 40 V110", "M374 17 V18"],
  ],
}
