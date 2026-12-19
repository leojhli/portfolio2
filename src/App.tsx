import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Logo from './components/Logo'
import CommandMenu from './components/CommandMenu'
import { ASCII_MIRROR_EVENT } from './state/commands'
import { getContent } from './content/data'
import { AudioProvider } from './state/audio'
import { PreferencesProvider } from './state/preferences'
import { introReady } from './state/intro'
import { smoothScrollTo } from './effects/smoothScroll'
import './modes.css'

// 'lost' is the 404 page, for any address the site does not have.
type Mode = 'film' | 'quick' | 'lost'
// Each mode loads only its own code: Quickview visitors never download the film.
const loaders = {
  film: () => import('./components/CinematicPortfolio'),
  quick: () => import('./components/ResumePage'),
  lost: () => import('./components/NotFound'),
}
const views = { film: lazy(loaders.film), quick: lazy(loaders.quick), lost: lazy(loaders.lost) }
// Start fetching a mode the moment a visitor shows intent (hover, focus,
// touch), so by the click it is already here and the switch is instant.
const fetched = new Map<Mode, Promise<unknown>>()
const prefetchMode = (mode: Mode) => {
  if (!fetched.has(mode)) fetched.set(mode, loaders[mode]().catch(() => fetched.delete(mode)))
  return fetched.get(mode)!
}
// The camera mirror loads only when someone opens it.
const AsciiMirror = lazy(() => import('./components/AsciiMirror'))
// Quickview is the site; the film is an extra at /film. The old Quickview
// addresses still open it.
const paths: Record<Exclude<Mode, 'lost'>, string> = { film: '/film', quick: '/' }
const pathOf = (mode: Mode) => (mode === 'lost' ? window.location.pathname : paths[mode])
const FILM_PATH = /^\/film\/?$/
const QUICK_PATH = /^\/(quickview|resume|index\.html)?\/?$/
const modeOf = (pathname: string): Mode =>
  FILM_PATH.test(pathname) ? 'film' : QUICK_PATH.test(pathname) ? 'quick' : 'lost'
const arriving: Record<Mode, string> = { film: 'Entering the film', quick: 'Opening Quickview', lost: 'Page not found' }
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
type ViewTransitionStart = (update: () => void) => {
  finished: Promise<void>
  ready?: Promise<void>
  skipTransition?: () => void
}
// Browsers with view transitions morph the 李 mark between the two headers
// and reveal the new mode in a widening circle from the click. Others, and
// visitors who prefer reduced motion, get the curtain.
const viewTransition = (): ViewTransitionStart | undefined => {
  if (typeof document === 'undefined') return undefined
  const start = (document as Document & { startViewTransition?: ViewTransitionStart }).startViewTransition
  if (typeof start !== 'function') return undefined
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
  return start.bind(document)
}

// Mounts with the first view, once its code has arrived, and lets the opening
// loader finish.
function IntroReady() {
  useEffect(() => introReady(), [])
  return null
}

export default function App() {
  const [mode, setMode] = useState<Mode>(() =>
    typeof window === 'undefined' ? 'quick' : modeOf(window.location.pathname),
  )
  // The curtain rises from below, holds while the other mode loads, then
  // leaves through the top.
  const [curtain, setCurtain] = useState<'idle' | 'in' | 'out'>('idle')
  const [heading, setHeading] = useState<Mode>(mode)
  const current = useRef(mode)
  const busy = useRef(false)
  // A navigation asked for mid-switch (a quick Back, say) runs right after it
  // instead of being dropped.
  const queued = useRef<{ target: Mode; push: boolean } | null>(null)
  const origin = useRef({ x: 0, y: 0 })
  const [mirror, setMirror] = useState(false)
  const closeMirror = useCallback(() => setMirror(false), [])

  const go = useCallback(async (target: Mode, push: boolean): Promise<void> => {
    if (busy.current) {
      queued.current = { target, push }
      return
    }
    if (target === current.current) return
    busy.current = true
    const settle = () => {
      busy.current = false
      const next = queued.current
      queued.current = null
      if (next) void go(next.target, next.push)
    }
    const morph = viewTransition()
    if (morph) {
      // Load first so the swap inside the transition is instant.
      await prefetchMode(target)
      const root = document.documentElement
      root.style.setProperty('--vt-x', `${origin.current.x}px`)
      root.style.setProperty('--vt-y', `${origin.current.y}px`)
      root.dataset.modeTransition = target
      try {
        const transition = morph(() => {
          flushSync(() => {
            if (push) window.history.pushState(null, '', pathOf(target))
            current.current = target
            setMode(target)
          })
          window.scrollTo?.(0, 0)
        })
        // An aborted transition (a hidden tab, say) still swaps the mode.
        transition.ready?.catch(() => {})
        transition.finished.catch(() => {})
        // A background tab can hold the animation; never leave navigation
        // locked. A transition still running holds every click, so end it.
        const done = await Promise.race([transition.finished.then(() => true, () => true), wait(1400).then(() => false)])
        if (!done) transition.skipTransition?.()
      } catch {
        // A skipped transition still swapped the mode.
      }
      delete root.dataset.modeTransition
      settle()
      return
    }
    setHeading(target)
    setCurtain('in')
    // Cover the page and fetch the other mode at the same time.
    await Promise.all([prefetchMode(target), wait(560)])
    if (push) window.history.pushState(null, '', pathOf(target))
    current.current = target
    setMode(target)
    window.scrollTo?.(0, 0)
    await wait(380)
    setCurtain('out')
    await wait(560)
    setCurtain('idle')
    settle()
  }, [])

  const navigate = useCallback((target: Mode) => {
    origin.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    void go(target, true)
  }, [go])

  useEffect(() => {
    // The old Quickview addresses settle on the home page's own address.
    const { pathname, search, hash } = window.location
    if (pathname !== '/' && QUICK_PATH.test(pathname)) window.history.replaceState(null, '', `/${search}${hash}`)
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin || url.hash) return
      if (!FILM_PATH.test(url.pathname) && !QUICK_PATH.test(url.pathname)) return
      event.preventDefault()
      // The home link on the home page goes back to the top.
      if (modeOf(url.pathname) === current.current) {
        smoothScrollTo(0)
        return
      }
      origin.current = { x: event.clientX, y: event.clientY }
      void go(modeOf(url.pathname), true)
    }
    const intent = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return
      const target = modeOf(url.pathname)
      if (target !== 'lost' && target !== current.current) void prefetchMode(target)
    }
    const showMirror = () => setMirror(true)
    window.addEventListener(ASCII_MIRROR_EVENT, showMirror)
    const back = () => {
      origin.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
      void go(modeOf(window.location.pathname), false)
    }
    document.addEventListener('click', click)
    for (const type of ['pointerover', 'focusin', 'touchstart'] as const)
      document.addEventListener(type, intent, { passive: true })
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener(ASCII_MIRROR_EVENT, showMirror)
      document.removeEventListener('click', click)
      for (const type of ['pointerover', 'focusin', 'touchstart'] as const) document.removeEventListener(type, intent)
      window.removeEventListener('popstate', back)
    }
  }, [go])

  const View = views[mode]
  return (
    <PreferencesProvider>
      <AudioProvider tracks={getContent().tracks}>
        <Suspense fallback={null}>
          <View />
          <IntroReady />
        </Suspense>
        <CommandMenu mode={mode} go={navigate} prefetch={prefetchMode} />
        {mirror && (
          <Suspense fallback={null}>
            <AsciiMirror onClose={closeMirror} />
          </Suspense>
        )}
        <div className="mode-curtain" data-state={curtain} aria-hidden={curtain === 'idle'}>
          {curtain !== 'idle' && <Logo write pace={0.55} />}
          <p role="status">
            {curtain === 'idle' ? '' : arriving[heading]}
          </p>
          <span className="mode-curtain-bar" />
        </div>
      </AudioProvider>
    </PreferencesProvider>
  )
}
