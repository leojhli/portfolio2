import { useEffect, useState } from "react"
import { commandShortcut, openCommandMenu } from "../state/commands"

/**
 * The command menu shortcut, drawn as two real keycaps. They sink when
 * pointed at or clicked, and also when the visitor presses the keys on their
 * own keyboard, so the button teaches the shortcut by echoing it.
 */
export default function ShortcutKeys() {
  const [shortcut] = useState(commandShortcut)
  const [modifier, key] = shortcut === "⌘K" ? ["⌘", "K"] : ["Ctrl", "K"]
  const [held, setHeld] = useState({ mod: false, k: false })

  useEffect(() => {
    const sync = (event: KeyboardEvent) => {
      const down = event.type === "keydown"
      const mod = event.metaKey || event.ctrlKey
      const isK = event.key?.toLowerCase() === "k"
      setHeld((now) => {
        const next = { mod, k: isK ? down && mod : now.k && mod }
        return next.mod === now.mod && next.k === now.k ? now : next
      })
    }
    const clear = () => setHeld({ mod: false, k: false })
    window.addEventListener("keydown", sync)
    window.addEventListener("keyup", sync)
    window.addEventListener("blur", clear)
    return () => {
      window.removeEventListener("keydown", sync)
      window.removeEventListener("keyup", sync)
      window.removeEventListener("blur", clear)
    }
  }, [])

  return (
    <button type="button" className="cmdk-hint" onClick={openCommandMenu} aria-label={`Open the command menu (${shortcut})`}>
      <kbd className="cmdk-cap" data-wide={modifier.length > 1 || undefined} data-held={held.mod || undefined}>
        {modifier}
      </kbd>
      <kbd className="cmdk-cap" data-held={held.k || undefined}>
        {key}
      </kbd>
    </button>
  )
}
