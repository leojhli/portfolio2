import { Composition } from "remotion"
import Glyphs from "./Glyphs"
import Go from "./Go"
import Scroll from "./Scroll"
import Stream from "./Stream"
import Wave from "./Wave"
import { DURATION, FPS, H, W, type Props } from "./shared"

// One short, silent, text-free loop per project, named after the project id
// in src/content/data.ts, in the project's accent. Each renders as
// <id>-light and <id>-dark. Render with `npm run render` (see render.mjs).
export const DEMOS: { id: string; accent: string; component: (p: Props) => React.ReactNode }[] = [
  { id: "betago", accent: "#45ac7b", component: Go },
  { id: "video-to-ascii", accent: "#00aab8", component: Glyphs },
  { id: "did-you-even-listen", accent: "#ce7499", component: Wave },
  { id: "scriba", accent: "#d07e4e", component: Scroll },
  { id: "roboflow-frame-timing", accent: "#7991df", component: Stream },
]

export function Root() {
  return (
    <>
      {DEMOS.flatMap(({ id, accent, component }) =>
        (["light", "dark"] as const).map((theme) => (
          <Composition
            key={`${id}-${theme}`}
            id={`${id}-${theme}`}
            component={component}
            defaultProps={{ theme, accent }}
            durationInFrames={DURATION}
            fps={FPS}
            width={W}
            height={H}
          />
        )),
      )}
    </>
  )
}
