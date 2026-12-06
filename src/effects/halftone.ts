/**
 * Pure helpers for DotThumbnail: crop maths, turning a picture's pixels into
 * a field of dots, and how far the sharp picture has reached each dot.
 */

export type Rect = { x: number; y: number; w: number; h: number }
/** A dot of the field: its centre, its size from 0 to 1, and the picture's colour there. */
export type HalftoneDot = { x: number; y: number; size: number; r: number; g: number; b: number }

/**
 * The part of a picture (width × height) that fills a box of the given
 * aspect without stretching, like CSS `object-fit: cover`. `focus` says
 * where the crop sits, 0 to 1 on each axis, as `object-position` would.
 */
export function coverRect(width: number, height: number, aspect: number, focus: [number, number] = [0.5, 0.5]): Rect {
  if (width / height > aspect) {
    const w = height * aspect
    return { x: (width - w) * focus[0], y: 0, w, h: height }
  }
  const h = width / aspect
  return { x: 0, y: (height - h) * focus[1], w: width, h }
}

const luminance = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

/**
 * Turns RGBA pixels, one per grid cell (cols × rows), into dots `step` apart.
 * A dot grows with how far its cell stands out from the picture's dominant
 * tone, so a dark picture is drawn by its light lines and a light one by its
 * shadows. Sizes are stretched to fill 0 to 1, and cells that barely differ
 * get no dot at all.
 */
export function halftone(data: ArrayLike<number>, cols: number, rows: number, step: number): HalftoneDot[] {
  const cells = cols * rows
  const tones = new Float32Array(cells)
  let mean = 0
  for (let i = 0; i < cells; i++) {
    tones[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
    mean += tones[i]
  }
  mean /= cells || 1
  const dark = mean < 0.5
  let low = 1
  let high = 0
  for (let i = 0; i < cells; i++) {
    tones[i] = dark ? tones[i] : 1 - tones[i]
    low = Math.min(low, tones[i])
    high = Math.max(high, tones[i])
  }
  const span = high - low || 1
  const dots: HalftoneDot[] = []
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col
      const size = Math.pow((tones[i] - low) / span, 0.7)
      if (size < 0.08) continue
      dots.push({
        x: (col + 0.5) * step,
        y: (row + 0.5) * step,
        size,
        r: data[i * 4],
        g: data[i * 4 + 1],
        b: data[i * 4 + 2],
      })
    }
  return dots
}

/**
 * How sharp the picture is at a point `distance` from where the reveal
 * started, when the reveal's edge is `reach` out and `band` wide: 0 still
 * dots, 1 fully sharp.
 */
export function revealAt(distance: number, reach: number, band: number): number {
  if (band <= 0) return distance <= reach ? 1 : 0
  return Math.min(1, Math.max(0, (reach - distance) / band))
}

/** The distance from (x, y) to the farthest corner of a w × h box. */
export function farthestCorner(x: number, y: number, w: number, h: number): number {
  return Math.hypot(Math.max(x, w - x), Math.max(y, h - y))
}
