// Quickview's sections fold away. A jump to one (the side index, Ctrl K)
// opens it first, so the reader never lands on a closed heading.
export const OPEN_SECTION = "rs:open-section"

export function openSection(id: string) {
  window.dispatchEvent(new CustomEvent<string>(OPEN_SECTION, { detail: id }))
}
