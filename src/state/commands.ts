// Small window events so any part of the site can open the shared overlays
// without threading callbacks through both modes.
export const COMMAND_MENU_EVENT = "command-menu:open"
export const ASCII_MIRROR_EVENT = "ascii-mirror:open"

export const openCommandMenu = () => void window.dispatchEvent(new Event(COMMAND_MENU_EVENT))
export const openAsciiMirror = () => void window.dispatchEvent(new Event(ASCII_MIRROR_EVENT))

/** "⌘K" on Apple devices, "Ctrl K" elsewhere. */
export const commandShortcut = () => {
  if (typeof navigator === "undefined") return "Ctrl K"
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent
  return /mac|iphone|ipad|ipod/i.test(platform) ? "⌘K" : "Ctrl K"
}
