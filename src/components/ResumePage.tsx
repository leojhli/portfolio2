import { Decrypt } from "./TextFx"
import { openAsciiMirror } from "../state/commands"
import DemoVideo from "./DemoVideo"
import { useEffect, useState, type CSSProperties } from "react"
import { getContent, type Experience } from "../content/data"
import Logo from "./Logo"
import NameScramble from "./NameScramble"
import FilmReel from "./FilmReel"
import ResumeLink from "./ResumeLink"
import ShortcutKeys from "./ShortcutKeys"
import ThemeToggle from "./ThemeToggle"
import QuickviewBackdrop from "./QuickviewBackdrop"
import QuickviewScroll from "./QuickviewScroll"
import Rich from "./Rich"
import ContactIcon from "./ContactIcon"
import PreviewLink from "./PreviewLink"
import ProjectDemo from "./ProjectDemo"
import ClickSounds from "./ClickSounds"
import VisitorCount from "./VisitorCount"
import Cursor from "./Cursor"
import { startSmoothScroll } from "../effects/smoothScroll"
import "../resume.css"
import "../cursor.css"

const c = getContent()
const filled = (value: string | undefined) =>
  !!value?.trim() && !value.trim().startsWith("[")
const contacts = c.contacts.filter((item) => item.href && item.id !== "resume")

const UW_GOLD = "#bc8c30"
const tint = (accent?: string) => (accent ? ({ "--accent": accent } as CSSProperties) : undefined)
const SKILL_COLOURS: Record<string, string> = { Languages: "#4e9cda", Frameworks: "#9b85d7", Platforms: "#45ac7b" }
// Each link gets a colour from the page palette.
const CONTACT_COLOURS: Record<string, string> = {
  email: "#bc8c30",
  linkedin: "#4e9cda",
  github: "#9b85d7",
  x: "var(--rs-fg)",
  instagram: "#ce7499",
}

function Org({ item }: { item: Pick<Experience, "organization" | "logo" | "url" | "accent" | "preview"> }) {
  const body = (
    <>
      {item.logo && <img src={item.logo} alt="" width="16" height="16" />}
      {item.organization}
    </>
  )
  return item.url ? (
    <PreviewLink className="rs-org" style={tint(item.accent)} href={item.url} preview={item.preview}>
      {body}
    </PreviewLink>
  ) : (
    <span className="rs-org" style={tint(item.accent)}>
      {body}
    </span>
  )
}

/** Quickview: everything on one quiet page, with no film or waiting. */
export default function ResumePage() {
  useEffect(() => {
    document.title = `${c.profile.displayName} — ${c.profile.chineseName}`
  }, [])
  useEffect(() => startSmoothScroll(), [])
  // The top edge only blurs once there is text scrolling under it.
  const [scrolled, setScrolled] = useState(false)
  // Non-technical experience starts folded away; its heading opens it.
  const [otherOpen, setOtherOpen] = useState(false)
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 24)
    check()
    window.addEventListener("scroll", check, { passive: true })
    return () => window.removeEventListener("scroll", check)
  }, [])
  const current = c.experience.filter((item) => /present/i.test(item.dates))

  return (
    <div className="rs-page">
      <QuickviewBackdrop />
      {/* Text softens as it scrolls under the window's top and bottom edges. */}
      <div className="rs-edge rs-edge-top" data-on={scrolled} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="rs-edge rs-edge-bottom" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <QuickviewScroll />
      <header className="rs-top rs-quickbar">
        <a className="rs-brand" href="/" aria-label="Leo Li, home">
          <Logo />
        </a>
        <nav aria-label="Main">
          <ResumeLink href={c.contacts.find((x) => x.id === "resume")?.href ?? "/Leo_Li_Resume.pdf"} />
          <ShortcutKeys />
          <ThemeToggle />
          <ClickSounds />
          <VisitorCount />
        </nav>
      </header>

      <main className="rs-main">
        <div className="rs-intro">
          <NameScramble />
          <FilmReel />
        </div>
        <p className="rs-lead">
          <PreviewLink className="rs-hl rs-hl-link" style={tint(UW_GOLD)} href={c.education.programUrl} preview={c.education.programPreview}>
            Computer Engineering
          </PreviewLink>{" "}
          @{" "}
          <Org
            item={{
              organization: "Waterloo",
              logo: c.education.logo,
              url: c.education.programUrl,
              accent: UW_GOLD,
              preview: c.education.programPreview,
            }}
          />
        </p>

        <section aria-labelledby="rs-now">
          <h2 id="rs-now">
            <Decrypt text="Currently" />
          </h2>
          <ul className="rs-dash">
            {current.map((item) => (
              <li key={item.id} style={tint(item.accent)}>
                {item.role.toLowerCase()} @ <Org item={item} />
                <span className="rs-muted">
                  , <Rich text={item.summary.charAt(0).toLowerCase() + item.summary.slice(1)} accent={item.accent} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="rs-experience">
          <h2 id="rs-experience">
            <Decrypt text="Experience" />
          </h2>
          <ol className="rs-entries">
            {c.experience.map((item) => (
              <li key={item.id} style={tint(item.accent)}>
                <div className="rs-entry-head">
                  <h3>
                    {item.role} @ <Org item={item} />
                  </h3>
                  <span className="rs-date">{item.dates}</span>
                </div>
                {(item.points.length ? item.points : [item.summary])
                  .filter(filled)
                  .map((point) => (
                    <p key={point}>
                      <Rich text={point} accent={item.accent} />
                    </p>
                  ))}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="rs-other-work">
          <h2 id="rs-other-work" data-index="off">
            <button
              type="button"
              className="rs-fold"
              aria-expanded={otherOpen}
              aria-controls="rs-other-work-list"
              onClick={() => setOtherOpen((open) => !open)}
            >
              <Decrypt text="Non-Technical Experience" />
              <svg className="rs-fold-chevron" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </h2>
          <div id="rs-other-work-list" className="rs-fold-body" data-open={otherOpen} inert={!otherOpen}>
            <ul className="rs-dash">
              {c.nonTechnical.map((item) => (
                <li key={item.id} className="rs-dated" style={tint(item.accent)}>
                  <span>
                    {item.role} @ <Org item={item} />
                  </span>
                  <span className="rs-date">{item.dates}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="rs-projects">
          <h2 id="rs-projects">
            <Decrypt text="Projects" />
          </h2>
          <ol className="rs-entries">
            {c.projects.map((item) => (
              <li key={item.id} style={tint(item.accent)}>
                <div className="rs-entry-head">
                  <h3>
                    {item.repoUrl ? (
                      <PreviewLink className="rs-org" style={tint(item.accent)} href={item.repoUrl} preview={item.preview}>
                        <ContactIcon id="github" />
                        {item.title}
                      </PreviewLink>
                    ) : (
                      item.title
                    )}
                    {item.event && <span className="rs-event">Built @ {item.event}</span>}
                  </h3>
                  <span className="rs-date rs-tech">
                    {item.technologies.join(" · ")}
                  </span>
                </div>
                {(item.points?.length ? item.points : [item.summary]).map((point) => (
                  <p key={point}>
                    <Rich text={point} accent={item.accent} />
                  </p>
                ))}
                {item.demo === "ascii" && (
                  <button type="button" className="rs-try" onClick={openAsciiMirror}>
                    Try it live on your camera →
                  </button>
                )}
                {item.demoVideo && <DemoVideo className="rs-try" video={item.demoVideo} title={item.title} />}
                {item.demoClip && <ProjectDemo id={item.id} clip={item.demoClip} />}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="rs-education">
          <h2 id="rs-education">
            <Decrypt text="Education" />
          </h2>
          <div className="rs-entry-head">
            <h3>
              <Org
                item={{
                  organization: c.education.school,
                  logo: c.education.logo,
                  url: "https://uwaterloo.ca/",
                  accent: UW_GOLD,
                }}
              />
            </h3>
            <span className="rs-date">{c.education.dates}</span>
          </div>
          <p>{c.education.degree}</p>
          <p className="rs-muted">
            Coursework: {c.education.coursework.join(", ")}
          </p>
        </section>

        <section aria-labelledby="rs-skills">
          <h2 id="rs-skills">
            <Decrypt text="Skills" />
          </h2>
          <dl className="rs-skills">
            {c.skills.map((group) => (
              <div key={group.label} style={tint(SKILL_COLOURS[group.label])}>
                <dt>{group.label}</dt>
                <dd>
                  {group.items.map((skill) => (
                    <span key={skill} className="rs-skill">
                      {skill}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="rs-contact">
          <h2 id="rs-contact">
            <Decrypt text="Contact" />
          </h2>
          <p className="rs-links">
            {contacts.map((item) => (
              <a
                key={item.id}
                style={tint(CONTACT_COLOURS[item.id])}
                href={item.href}
                {...(item.id === "email" ? {} : { target: "_blank", rel: "noreferrer" })}
              >
                <ContactIcon id={item.id} />
                {item.label}
              </a>
            ))}
          </p>
        </section>
      </main>

      <footer className="rs-foot">
        <span>© {new Date().getFullYear()} Leo Li</span>
        <a href="/film">Watch the film →</a>
      </footer>
      <Cursor />
    </div>
  )
}
