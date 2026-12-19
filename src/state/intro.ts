import { useEffect, useState } from "react"

// The opening loader lives in index.html so it shows from the first paint.
// Its script exposes window.__intro: the app says when it has mounted, and
// anything that should wait for the loader to clear (the name's scramble,
// the content rising in) subscribes to its exit. Without the loader (tests,
// an old cached page) everything runs at once.
type Intro = { leaving: boolean; ready: () => void; onLeave: (callback: () => void) => void }

const intro = (): Intro | undefined =>
  typeof window === "undefined" ? undefined : (window as Window & { __intro?: Intro }).__intro

/** Tells the loader the page has mounted and it may finish counting. */
export const introReady = () => intro()?.ready()

/**
 * Runs the callback once the loader starts to leave, plus an optional delay so
 * entrances can overlap the loader's exit. Runs at once when there is no loader.
 * Returns a cancel function.
 */
export const afterIntro = (callback: () => void, delay = 0) => {
  const loader = intro()
  if (!loader || (loader.leaving && !delay)) {
    callback()
    return () => {}
  }
  let live = true
  let timer: ReturnType<typeof setTimeout> | undefined
  loader.onLeave(() => {
    if (!live) return
    if (delay) timer = setTimeout(() => live && callback(), delay)
    else callback()
  })
  return () => {
    live = false
    if (timer) clearTimeout(timer)
  }
}

/** True once the loader has started leaving (or there is none). */
export const useIntroDone = (delay = 0) => {
  const [done, setDone] = useState(() => {
    const loader = intro()
    return !loader || (loader.leaving && !delay)
  })
  useEffect(() => (done ? undefined : afterIntro(() => setDone(true), delay)), [done, delay])
  return done
}
