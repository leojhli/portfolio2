import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { useQuickDark } from "../state/quickTheme"

const AsciiPreview = lazy(() => import("./AsciiPreview"))

/** A clip's file for the colour scheme in effect: its dark copy on a dark page, when it has one. */
export const clipFor = (preview: PreviewSpec, dark: boolean) =>
  preview.kind === "video" || preview.kind === "demo"
    ? { src: (dark && preview.darkSrc) || preview.src, poster: (dark && preview.darkPoster) || preview.poster }
    : { src: preview.src, poster: undefined }

export type PreviewSpec =
  | { kind: "image"; src: string; caption?: string }
  | { kind: "logo"; src: string; caption?: string }
  | { kind: "video"; src: string; poster?: string; darkSrc?: string; darkPoster?: string; caption?: string }
  | { kind: "demo"; src: string; poster?: string; darkSrc?: string; darkPoster?: string; caption?: string }
  | { kind: "ascii"; src: string; caption?: string }

const SIZE: Record<PreviewSpec["kind"], [number, number]> = {
  image: [248, 155],
  logo: [150, 150],
  video: [240, 240],
  demo: [320, 200],
  ascii: [288, 162],
}

/**
 * A link that shows a small preview card while the pointer rests on it: a
 * screenshot of the page, a logo, or a clip. The card sits above the link
 * (below when there is no room) and leans toward the pointer.
 */
export default function PreviewLink({
  href,
  preview,
  className,
  style,
  children,
}: {
  href: string
  preview?: PreviewSpec
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const anchor = useRef<HTMLAnchorElement>(null)
  const dark = useQuickDark()
  const clip = preview ? clipFor(preview, dark) : null
  const [card, setCard] = useState<{ x: number; y: number; below: boolean; lean: number } | null>(null)
  const external = /^https?:/.test(href)
  // Load the picture ahead of time so the card is never empty when it opens.
  useEffect(() => {
    if (preview && (preview.kind === "image" || preview.kind === "logo")) new Image().src = preview.src
    if (clip?.poster) new Image().src = clip.poster
  }, [preview, clip?.poster])
  // Clips and the ASCII renderer start loading as the pointer arrives, so the
  // card opens already playing.
  const warm = useRef(false)
  const warmUp = () => {
    if (warm.current || !preview) return
    warm.current = true
    if (preview.kind === "ascii") void import("./AsciiPreview")
    else if (preview.kind === "video" || preview.kind === "demo")
      void fetch(clipFor(preview, dark).src, { priority: "low" } as RequestInit).catch(() => {})
  }
  const link = (
    <a
      ref={anchor}
      className={className}
      style={style}
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      onPointerEnter={(event) => event.pointerType === "mouse" && warmUp()}
      onMouseEnter={(event) => place(event.clientX)}
      onMouseMove={(event) => place(event.clientX)}
      onMouseLeave={() => setCard(null)}
      onFocus={() => (warmUp(), place())}
      onBlur={() => setCard(null)}
    >
      {children}
    </a>
  )
  if (!preview) return link
  const [width, height] = SIZE[preview.kind]
  const total = height + (preview.caption ? 26 : 0) + 10

  function place(pointerX?: number) {
    const element = anchor.current
    if (!element || !preview) return
    // Touch screens have no hover; the link simply opens.
    if (pointerX !== undefined && window.matchMedia?.("(hover: none)").matches) return
    const box = element.getBoundingClientRect()
    const centre = box.left + box.width / 2
    const below = box.top < total + 20
    const x = Math.min(window.innerWidth - width / 2 - 12, Math.max(width / 2 + 12, centre))
    // Half the pointer's offset from the link's centre, as on the reference site.
    const lean = pointerX === undefined ? 0 : Math.max(-60, Math.min(60, (pointerX - centre) / 2))
    setCard({ x, y: below ? box.bottom + 10 : box.top - 10, below, lean })
  }

  return (
    <span className="pv-wrap">
      {link}
      {card &&
        createPortal(
        <span
          className="pv-card"
          data-kind={preview.kind}
          data-below={card.below}
          aria-hidden="true"
          style={
            {
              left: card.x,
              top: card.y,
              width,
              "--lean": `${card.lean}px`,
            } as CSSProperties
          }
        >
          <span className="pv-frame" style={{ height }}>
            {preview.kind === "image" && <img src={preview.src} alt="" width={width} height={height} />}
            {preview.kind === "logo" && <img src={preview.src} alt="" width={width} height={height} />}
            {(preview.kind === "video" || preview.kind === "demo") && (
              <video src={clip!.src} poster={clip!.poster} muted loop playsInline autoPlay />
            )}
            {preview.kind === "ascii" && (
              <Suspense fallback={null}>
                <AsciiPreview src={preview.src} light={!dark} />
              </Suspense>
            )}
          </span>
          {preview.caption && <span className="pv-caption">{preview.caption}</span>}
        </span>,
          // At the page root: a moving or scaled ancestor would otherwise
          // become the frame the card's window coordinates are measured in.
          anchor.current?.closest(".rs-page") ?? document.body,
        )}
    </span>
  )
}
