# Project demo clips

Remotion source for the short silent loops beside each project on Quickview
(and in the film's Projects chapter). Separate from the site build.

```bash
cd demos
npm install
npm run studio          # preview and edit
npm run render          # all clips, or: npm run render -- scriba
```

`render.mjs` writes `public/projects/demos/<id>.mp4` (640×400, H.264, silent)
and `<id>.webp` (poster). Each composition id matches a project id in
`src/content/data.ts`. Data the clips use: `src/data/frames.json` (real runs
from roboflow-frame-timing's `results/runs_sleep.csv`) and `src/data/ascii.json`
(glyphs computed from `public/projects/cloister-clip.mp4`).
