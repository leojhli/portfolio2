import { useEffect, useState } from "react"
import "../visits.css"

const SEEN = "pf.counted"
let pending: Promise<number | null> | null = null

/** Counts this browser once, then reads the total. Shared by Quickview and the film. */
function loadCount(): Promise<number | null> {
  if (pending) return pending
  let counted = false
  try {
    counted = localStorage.getItem(SEEN) === "1"
  } catch {}
  pending = fetch("/api/visits", { method: counted ? "GET" : "POST" })
    .then((res) => (res.ok ? res.json() : null))
    .then((body: { visitors?: number } | null) => {
      const n = body && typeof body.visitors === "number" ? body.visitors : null
      if (n !== null && !counted) {
        try {
          localStorage.setItem(SEEN, "1")
        } catch {}
      }
      return n
    })
    .catch(() => null)
  return pending
}

/**
 * The number of people who have visited the site, shown small in the top
 * right. It stays hidden until a number arrives, so a missing backend (or
 * local dev) shows nothing rather than a zero.
 */
export default function VisitorCount({ className = "rs-visits" }: { className?: string }) {
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    let live = true
    try {
      loadCount().then((n) => live && setCount(n))
    } catch {}
    return () => {
      live = false
    }
  }, [])
  if (count === null || count < 1) return null
  const label = `${count.toLocaleString("en-US")} ${count === 1 ? "visitor" : "visitors"}`
  return (
    <span className={className} title="People who have visited this site" aria-label={label}>
      <span className="rs-visits-dot" aria-hidden="true" />
      <span aria-hidden="true">{label}</span>
    </span>
  )
}
