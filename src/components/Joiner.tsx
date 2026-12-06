import { useEffect, useRef, useState, type CSSProperties } from "react"
import { joinerPhotos, type JoinerPhoto } from "../content/photos"

// How far each snapshot reaches past its share of the print, as a fraction
// of the print, so neighbours overlap like prints laid by hand.
const OVERLAP = 0.05

/** A small seeded generator, so the prints fall the same way on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hash = (text: string) =>
  [...text].reduce(
    (h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619),
    2166136261,
  )

type Tile = { key: string; style: CSSProperties }

/** Cuts one photograph into overlapping snapshots, each a little off. */
function tiles(photo: JoinerPhoto): Tile[] {
  const [cols, rows] = photo.grid
  const rand = seeded(hash(photo.name))
  const spread = (n: number) => (rand() * 2 - 1) * n
  const out: (Tile & { order: number })[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x0 = Math.max(0, c / cols - OVERLAP),
        x1 = Math.min(1, (c + 1) / cols + OVERLAP)
      const y0 = Math.max(0, r / rows - OVERLAP),
        y1 = Math.min(1, (r + 1) / rows + OVERLAP)
      const tw = x1 - x0,
        th = y1 - y0
      out.push({
        key: `${c}-${r}`,
        order: rand(),
        style: {
          left: `${x0 * 100}%`,
          top: `${y0 * 100}%`,
          width: `${tw * 100}%`,
          height: `${th * 100}%`,
          // The whole photograph sized to the print, shifted so this tile
          // shows its own part of it.
          backgroundSize: `${100 / tw}% ${100 / th}%`,
          backgroundPosition: `${tw < 1 ? (x0 / (1 - tw)) * 100 : 0}% ${
            th < 1 ? (y0 / (1 - th)) * 100 : 0
          }%`,
          // Resting: a print laid slightly crooked, exposed a little differently.
          "--r": `${spread(2.6).toFixed(2)}deg`,
          "--x": `${spread(3).toFixed(2)}%`,
          "--y": `${spread(3).toFixed(2)}%`,
          "--b": (1 + spread(0.07)).toFixed(3),
          // Arriving: thrown in from further off.
          "--r0": `${spread(16).toFixed(1)}deg`,
          "--x0": `${spread(60).toFixed(1)}%`,
          "--y0": `${(40 + rand() * 50).toFixed(1)}%`,
          "--d": `${Math.round(rand() * 380)}ms`,
        } as CSSProperties,
      })
    }
  // Prints are laid in no particular order, so overlaps vary.
  return out.sort((a, b) => a.order - b.order)
}

const layout = joinerPhotos.map((photo) => ({ photo, tiles: tiles(photo) }))
const depth = (spot: "at" | "small") =>
  Math.max(...joinerPhotos.map((p) => p[spot][1] + p[spot][2] / p.ratio)) + 2

/**
 * A joiner: each photograph is laid down as a dozen overlapping snapshots,
 * slightly crooked, and the prints overlap one another. Hovering, focusing or
 * tapping a print pulls its snapshots into line so the whole photograph shows.
 */
export default function Joiner() {
  const root = useRef<HTMLDivElement>(null)
  const [landed, setLanded] = useState(false)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === "undefined")
      return setLanded(true)
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setLanded(true)
        io.disconnect()
      },
      { threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      ref={root}
      className="jn"
      data-landed={landed}
      style={
        {
          "--jn-h": depth("at"),
          "--jn-h-small": depth("small"),
        } as CSSProperties
      }
    >
      {layout.map(({ photo, tiles }, i) => (
        <button
          key={photo.name}
          type="button"
          className="jn-print"
          aria-label={photo.alt}
          aria-pressed={open === photo.name}
          onClick={() =>
            setOpen((current) => (current === photo.name ? null : photo.name))
          }
          style={
            {
              "--px": photo.at[0],
              "--py": photo.at[1],
              "--pw": photo.at[2],
              "--sx": photo.small[0],
              "--sy": photo.small[1],
              "--sw": photo.small[2],
              "--ratio": photo.ratio,
              "--z": i + 1,
              "--src": `url(/photos/${photo.name}-640.webp)`,
              "--src2": `url(/photos/${photo.name}-1280.webp)`,
              "--pd": `${i * 140}ms`,
            } as CSSProperties
          }
        >
          {tiles.map((tile) => (
            <span
              key={tile.key}
              className="jn-tile"
              style={tile.style}
              aria-hidden="true"
            />
          ))}
          <span className="jn-caption" aria-hidden="true">
            {photo.caption}
          </span>
        </button>
      ))}
    </div>
  )
}
