// Small 3D point figures for the Quickview project list. Each project gets a
// shape drawn from what it actually does (a Go board with search visits, a
// frame quantised into glyph levels, a lecture's audio...). They are plain
// point clouds projected onto a 2D canvas, so no WebGL or three.js loads on
// the page that recruiters read.

/** One point: position in roughly [-1, 1] on each axis, and whether it
 *  carries the project's accent colour (the part of the figure that matters). */
export type FigurePoint = { x: number; y: number; z: number; hot: boolean }
export type Figure = { caption: string; points: FigurePoint[] }

/** Deterministic random numbers so a figure looks the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const p = (x: number, y: number, z: number, hot = false): FigurePoint => ({ x, y, z, hot })

/** BetaGo: the 9×9 board as dotted lines, stones on it, and columns rising
 *  from the points the tree search visited most. */
function betago(): Figure {
  const pts: FigurePoint[] = []
  const at = (i: number) => -0.78 + (i / 8) * 1.56
  for (let i = 0; i < 9; i++) {
    for (let t = 0; t <= 32; t++) {
      const u = -0.78 + (t / 32) * 1.56
      pts.push(p(at(i), -0.35, u), p(u, -0.35, at(i)))
    }
  }
  const stones: [number, number][] = [[2, 2], [6, 6], [2, 6], [5, 3], [3, 4], [6, 2], [4, 6], [7, 4]]
  for (const [a, b] of stones) {
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2
      pts.push(p(at(a) + Math.cos(ang) * 0.07, -0.31, at(b) + Math.sin(ang) * 0.07))
    }
  }
  const visits: [number, number, number][] = [[4, 4, 1], [3, 5, 0.62], [5, 5, 0.45], [4, 2, 0.34], [6, 4, 0.26], [2, 4, 0.2]]
  for (const [a, b, v] of visits) {
    const h = v * 0.9
    for (let k = 0; k <= Math.round(h * 26); k++) {
      const y = -0.35 + (k / 26)
      for (let r = 0; r < 4; r++) {
        const ang = (r / 4) * Math.PI * 2 + k * 0.4
        pts.push(p(at(a) + Math.cos(ang) * 0.035, y, at(b) + Math.sin(ang) * 0.035, v > 0.5))
      }
    }
  }
  return { caption: "9×9 board · MCTS visit counts", points: pts }
}

/** Video to ASCII: one frame as a height field, quantised into the few
 *  brightness steps a glyph ramp has, so it reads as terraces. */
function ascii(): Figure {
  const pts: FigurePoint[] = []
  const cols = 34
  const rows = 22
  const levels = 6
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = (i / (cols - 1)) * 2 - 1
      const v = (j / (rows - 1)) * 2 - 1
      const head = Math.exp(-((u + 0.15) ** 2 / 0.18 + (v + 0.05) ** 2 / 0.3))
      const glow = 0.35 * Math.exp(-((u - 0.6) ** 2 / 0.05 + (v - 0.5) ** 2 / 0.08))
      const lum = Math.min(1, head + glow)
      const step = Math.round(lum * (levels - 1)) / (levels - 1)
      pts.push(p(u * 0.95, -0.4 + step * 0.75, v * 0.62, step >= 0.8))
    }
  }
  return { caption: "a frame quantised to glyph levels", points: pts }
}

/** Did You Even Listen: a lecture's audio as a waveform ribbon that curves
 *  away into the distance, with the stretches your notes missed lit up. */
function listen(): Figure {
  const pts: FigurePoint[] = []
  const rand = seeded(7)
  const steps = 120
  const missed = [[0.2, 0.3], [0.56, 0.64], [0.8, 0.85]]
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    const pause = Math.sin(t * 9.5 + 0.6) > 0.82 ? 0.15 : 1
    const amp = pause * (0.22 + 0.5 * Math.abs(Math.sin(t * 31) * Math.sin(t * 7.1 + 1)) + rand() * 0.1)
    const hot = missed.some(([lo, hi]) => t >= lo && t <= hi)
    const x = t * 1.9 - 0.95
    const z = Math.sin(t * Math.PI * 1.5) * 0.35
    const n = Math.max(2, Math.round(amp * 16))
    for (let k = 0; k <= n; k++) pts.push(p(x, ((k / n) * 2 - 1) * amp * 0.55, z, hot))
  }
  return { caption: "lecture audio · what your notes missed", points: pts }
}

/** Scriba: a paper scroll standing upright, rolled at the left, with lines
 *  of text across the open sheet and the line being explained lit. */
function scroll(): Figure {
  const pts: FigurePoint[] = []
  const top = 0.55
  const sheet = (x: number) => Math.sin((x + 0.6) * 2.2) * 0.08
  for (let s = 0; s <= 70; s++) {
    const ang = (s / 70) * Math.PI * 4
    const r = 0.05 + (s / 70) * 0.11
    for (let k = 0; k <= 16; k++) {
      const y = -top + (k / 16) * top * 2
      pts.push(p(-0.68 + Math.cos(ang) * r, y, Math.sin(ang) * r))
    }
  }
  for (let e = 0; e <= 50; e++) {
    const x = -0.56 + (e / 50) * 1.46
    pts.push(p(x, top, sheet(x)), p(x, -top, sheet(x)))
    if (e === 50) for (let k = 0; k <= 16; k++) pts.push(p(x, -top + (k / 16) * top * 2, sheet(x)))
  }
  for (let line = 0; line < 8; line++) {
    const y = top - 0.15 - line * 0.13
    const len = line % 3 === 2 ? 0.7 : 1.15
    for (let e = 0; e <= 30 * len; e++) {
      const x = -0.44 + (e / 30) * 1.15
      pts.push(p(x, y, sheet(x), line === 3))
    }
  }
  return { caption: "the scroll that slides in on pause", points: pts }
}

/** Uneven cameras: every frame a bursty camera sent, one row per pipeline
 *  configuration. Inferred frames stand up by their latency; dropped ones
 *  lie flat. */
function frames(): Figure {
  const pts: FigurePoint[] = []
  const rand = seeded(52)
  const configs = 8
  for (let c = 0; c < configs; c++) {
    const keep = 0.3 + (c / (configs - 1)) * 0.5
    let t = 0
    while (t < 1) {
      const burst = rand() < 0.18
      t += burst ? 0.006 : 0.02 + rand() * 0.03
      if (t > 1) break
      const inferred = rand() < keep
      const x = t * 1.9 - 0.95
      const z = (c / (configs - 1)) * 1.3 - 0.65
      if (inferred) {
        const latency = 0.15 + rand() * 0.35 + (burst ? 0.3 : 0)
        for (let k = 0; k <= Math.round(latency * 14); k++) pts.push(p(x, -0.4 + k / 14 * 0.8, z, true))
      } else {
        pts.push(p(x, -0.4, z))
      }
    }
  }
  return { caption: "52 configs · inferred vs dropped frames", points: pts }
}

const builders: Record<string, () => Figure> = {
  betago,
  "video-to-ascii": ascii,
  "did-you-even-listen": listen,
  scriba: scroll,
  "roboflow-frame-timing": frames,
}

const cache = new Map<string, Figure>()
/** The figure for a project id, or null when the project has none. */
export function figureFor(id: string): Figure | null {
  if (!builders[id]) return null
  if (!cache.has(id)) cache.set(id, builders[id]())
  return cache.get(id)!
}

export type Projected = { sx: number; sy: number; depth: number; hot: boolean }

/** Rotate by yaw (around y) and a fixed pitch, then perspective-project into
 *  a w×h box. Returned far-to-near so nearer dots draw on top. */
export function project(points: FigurePoint[], yaw: number, pitch: number, w: number, h: number): Projected[] {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const scale = Math.min(w, h) * 0.46
  const out: Projected[] = new Array(points.length)
  for (let i = 0; i < points.length; i++) {
    const pt = points[i]
    const x1 = pt.x * cy + pt.z * sy
    const z1 = -pt.x * sy + pt.z * cy
    const y2 = pt.y * cp - z1 * sp
    const z2 = pt.y * sp + z1 * cp
    const persp = 3 / (3 + z2)
    out[i] = { sx: w / 2 + x1 * scale * persp, sy: h / 2 - y2 * scale * persp, depth: z2, hot: pt.hot }
  }
  return out.sort((a, b) => b.depth - a.depth)
}
