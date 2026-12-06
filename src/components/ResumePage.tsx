import { Decrypt, Proximity } from "./TextFx"
import { commandShortcut, openAsciiMirror, openCommandMenu } from "../state/commands"
import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { getContent, type Experience } from "../content/data"
import Logo from "./Logo"
import FilmReel from "./FilmReel"
import QuickviewBackdrop from "./QuickviewBackdrop"
import QuickviewScroll from "./QuickviewScroll"
import Rich from "./Rich"
import ContactIcon from "./ContactIcon"
import PreviewLink from "./PreviewLink"
import "../resume.css"

const c = getContent()
const filled = (value: string | undefined) =>
  !!value?.trim() && !value.trim().startsWith("[")
const contacts = c.contacts.filter((item) => item.href && item.id !== "resume")

const UW_GOLD = "#d9a400"
const tint = (accent?: string) => (accent ? ({ "--accent": accent } as CSSProperties) : undefined)
const SKILL_COLOURS: Record<string, string> = { Languages: "#3d7bff", Frameworks: "#7c5cff", Platforms: "#1f9d6b" }
// Each link wears its own brand's colour.
const CONTACT_COLOURS: Record<string, string> = {
  email: "#d9a400",
  linkedin: "#0a66c2",
  github: "#6e5494",
  x: "var(--rs-fg)",
  instagram: "#e1306c",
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

/**
 * A section heading in two voices: the short mono label the side index
 * names, then a line in the page's sans with its accent words in a serif
 * italic (wrap them in <em>).
 */
function Heading({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <h2 id={id} data-label={label}>
      <span className="rs-kicker">
        <Decrypt text={label} />
      </span>
      <span className="rs-say">{children}</span>
    </h2>
  )
}

/** Quickview: everything on one quiet page, with no film, sound or waiting. */
export default function ResumePage() {
  useEffect(() => {
    document.title = `${c.profile.displayName} — ${c.profile.chineseName}`
  }, [])
  // The top edge only blurs once there is text scrolling under it.
  const [scrolled, setScrolled] = useState(false)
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
      <header className="rs-top">
        <a className="rs-brand" href="/" aria-label="Leo Li, home">
          <Logo />
        </a>
        <nav aria-label="Modes">
          <a href="/film">Film</a>
          <a href="/Leo_Li_Resume.pdf" target="_blank" rel="noreferrer">
            PDF ↗
          </a>
          <button type="button" className="cmdk-hint" onClick={openCommandMenu} aria-label="Open the command menu">
            {commandShortcut()}
          </button>
        </nav>
      </header>

      <main className="rs-main">
        <h1>
          <span className="rs-name">
            <Proximity text={c.profile.displayName} />
          </span> <span lang="zh">{c.profile.chineseName}</span>
        </h1>
        <p className="rs-lead">
          I study{" "}
          <PreviewLink className="rs-hl rs-hl-link" style={tint(UW_GOLD)} href={c.education.programUrl} preview={c.education.programPreview}>
            computer engineering
          </PreviewLink>{" "}
          at{" "}
          <Org
            item={{
              organization: c.education.school,
              logo: c.education.logo,
              url: c.education.programUrl,
              accent: UW_GOLD,
              preview: c.education.programPreview,
            }}
          />
          , and I like building things people can see and touch.
        </p>
        <FilmReel />

        <section aria-labelledby="rs-now">
          <Heading id="rs-now" label="Currently">
            What I&rsquo;m <em>working on</em>
          </Heading>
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
          <Heading id="rs-experience" label="Experience">
            Places I&rsquo;ve <em>learned from</em>
          </Heading>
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

        <section aria-labelledby="rs-projects">
          <Heading id="rs-projects" label="Projects">
            Built <em>by hand</em>
          </Heading>
          <ol className="rs-entries">
            {c.projects.map((item) => (
              <li key={item.id} style={tint(item.accent)}>
                <div className="rs-entry-head">
                  <h3>
                    {item.repoUrl ? (
                      <PreviewLink href={item.repoUrl} preview={item.preview}>
                        {item.title} ↗
                      </PreviewLink>
                    ) : (
                      item.title
                    )}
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
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="rs-education">
          <Heading id="rs-education" label="Education">
            Where I&rsquo;m <em>studying</em>
          </Heading>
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
          <Heading id="rs-skills" label="Skills">
            Tools I <em>reach for</em>
          </Heading>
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
          <Heading id="rs-contact" label="Contact">
            Come say <em>hello</em>
          </Heading>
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
    </div>
  )
}
