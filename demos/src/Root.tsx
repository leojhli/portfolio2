import { Composition } from "remotion"
import Ascii from "./Ascii"
import BetaGo from "./BetaGo"
import Frames from "./Frames"
import Listen from "./Listen"
import Scriba from "./Scriba"
import { DURATION, FPS, H, W } from "./shared"

// One short, silent loop per project, named after the project id in
// src/content/data.ts. Render with `npm run render` (see render.mjs).
export const DEMOS = [
  { id: "betago", component: BetaGo },
  { id: "video-to-ascii", component: Ascii },
  { id: "did-you-even-listen", component: Listen },
  { id: "scriba", component: Scriba },
  { id: "roboflow-frame-timing", component: Frames },
]

export function Root() {
  return (
    <>
      {DEMOS.map(({ id, component }) => (
        <Composition key={id} id={id} component={component} durationInFrames={DURATION} fps={FPS} width={W} height={H} />
      ))}
    </>
  )
}
