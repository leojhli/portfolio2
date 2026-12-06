// Renders every demo in src/Root.tsx and writes the web copies the site
// serves: public/projects/demos/<id>.mp4 (640×400 H.264, silent, fast start)
// and <id>.webp (poster from a late frame). Needs ffmpeg on PATH. Set
// BROWSER=/path/to/chrome to use a local Chrome instead of Remotion's own.
import { execFileSync } from "node:child_process"
import { mkdirSync } from "node:fs"

const ids = ["betago", "video-to-ascii", "did-you-even-listen", "scriba", "roboflow-frame-timing"]
// The ASCII clip is mostly fine glyph texture, which compresses badly; it gets
// a lower frame rate and a higher CRF to stay a few hundred KB.
const web = { "video-to-ascii": { crf: "36", fps: 24 } }
const only = process.argv.slice(2)
const site = "../public/projects/demos"
mkdirSync("out", { recursive: true })
mkdirSync(site, { recursive: true })
const browser = process.env.BROWSER ? ["--browser-executable", process.env.BROWSER] : []
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" })

for (const id of only.length ? only : ids) {
  const common = ["src/index.ts", id, "--public-dir", "../public", "--log", "error", ...browser]
  run("npx", ["remotion", "render", ...common.slice(0, 2), `out/${id}.mp4`, ...common.slice(2), "--codec", "h264", "--crf", "16"])
  run("npx", ["remotion", "still", ...common.slice(0, 2), `out/${id}.png`, ...common.slice(2), "--frame", "150"])
  run("ffmpeg", ["-v", "error", "-y", "-i", `out/${id}.mp4`, "-vf", `scale=640:400:flags=lanczos,fps=${web[id]?.fps ?? 30}`, "-c:v", "libx264", "-preset", "slow", "-crf", web[id]?.crf ?? "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", `${site}/${id}.mp4`])
  run("ffmpeg", ["-v", "error", "-y", "-i", `out/${id}.png`, "-vf", "scale=640:400:flags=lanczos", "-quality", "78", `${site}/${id}.webp`])
}
