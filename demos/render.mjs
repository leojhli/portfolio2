// Renders every clip in src/Root.tsx and writes the web copies the site
// serves: public/projects/demos/<id>-<light|dark>.mp4 (640×400 H.264,
// silent, fast start) and .webp posters. Needs ffmpeg on PATH. Set
// BROWSER=/path/to/chrome to use a local Chrome instead of Remotion's own.
import { execFileSync } from "node:child_process"
import { mkdirSync } from "node:fs"

const ids = ["betago", "video-to-ascii", "did-you-even-listen", "scriba", "roboflow-frame-timing"]
const only = process.argv.slice(2)
const site = "../public/projects/demos"
mkdirSync("out", { recursive: true })
mkdirSync(site, { recursive: true })
const browser = process.env.BROWSER ? ["--browser-executable", process.env.BROWSER] : []
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" })

for (const id of only.length ? only : ids) {
  for (const theme of ["light", "dark"]) {
    const name = `${id}-${theme}`
    const opts = ["--public-dir", "../public", "--log", "error", ...browser]
    run("npx", ["remotion", "render", "src/index.ts", name, `out/${name}.mp4`, ...opts, "--codec", "h264", "--crf", "16"])
    run("npx", ["remotion", "still", "src/index.ts", name, `out/${name}.png`, ...opts, "--frame", "170"])
    run("ffmpeg", ["-v", "error", "-y", "-i", `out/${name}.mp4`, "-vf", "scale=640:400:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", `${site}/${name}.mp4`])
    run("ffmpeg", ["-v", "error", "-y", "-i", `out/${name}.png`, "-vf", "scale=640:400:flags=lanczos", "-quality", "80", `${site}/${name}.webp`])
  }
}
