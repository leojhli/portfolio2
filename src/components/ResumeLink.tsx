/**
 * The résumé PDF, shown as a small stack of paper. Pointing at it lifts the
 * top sheet off the stack and writes its lines in, like a page coming out of
 * a printer.
 */
export default function ResumeLink({ href }: { href: string }) {
  return (
    <a className="rs-pdf" href={href} target="_blank" rel="noreferrer" aria-label="Résumé, PDF (opens in a new tab)">
      <svg className="rs-pdf-icon" viewBox="0 0 18 22" width="15" height="18" aria-hidden="true">
        <path className="rs-pdf-back" d="M4.5 3.5h9.5v15H4.5z" />
        <g className="rs-pdf-sheet">
          <path className="rs-pdf-page" d="M2.5 1.5h8l4 4v14h-12z" />
          <path className="rs-pdf-fold" d="M10.5 1.5v4h4" />
          <path className="rs-pdf-line" pathLength="1" d="M5 9.5h7" />
          <path className="rs-pdf-line" pathLength="1" d="M5 12.5h7" />
          <path className="rs-pdf-line" pathLength="1" d="M5 15.5h4.5" />
        </g>
      </svg>
      <span>Résumé</span>
    </a>
  )
}
