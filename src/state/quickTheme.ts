import { useEffect, useState } from "react"

// Quickview's light/dark choice. With no choice saved it follows the
// visitor's system; a choice from the top bar's toggle is saved and set as
// data-rs-theme on <html> (index.html sets it before first paint). The film
// keeps its own theme on data-theme, so the two never collide.
const KEY = "pf.theme"
const EVENT = "rs-theme:change"
const SYSTEM = "(prefers-color-scheme: dark)"

export type QuickTheme = "light" | "dark"

const saved = (): QuickTheme | null => {
  try {
    const value = localStorage.getItem(KEY)
    return value === "light" || value === "dark" ? value : null
  } catch {
    return null
  }
}

export const quickTheme = (): QuickTheme => {
  if (typeof window === "undefined") return "light"
  return saved() ?? (window.matchMedia?.(SYSTEM).matches ? "dark" : "light")
}

export const setQuickTheme = (theme: QuickTheme) => {
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* The choice still holds for this visit. */
  }
  document.documentElement.setAttribute("data-rs-theme", theme)
  window.dispatchEvent(new Event(EVENT))
}

/** Calls back whenever the theme in effect changes, from the toggle or the system. */
export const onQuickTheme = (callback: () => void) => {
  const system = window.matchMedia?.(SYSTEM)
  window.addEventListener(EVENT, callback)
  system?.addEventListener?.("change", callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    system?.removeEventListener?.("change", callback)
  }
}

export const useQuickDark = () => {
  const [dark, setDark] = useState(() => quickTheme() === "dark")
  useEffect(() => onQuickTheme(() => setDark(quickTheme() === "dark")), [])
  return dark
}
