# Project loops

Remotion source for the short, silent, text-free loops beside each project on
Quickview (and in the film's Projects chapter). Separate from the site build.

```bash
cd demos
npm install
npm run studio          # preview and edit
npm run render          # all loops, or: npm run render -- scriba
```

`render.mjs` writes `public/projects/demos/<id>-light.mp4` and `<id>-dark.mp4`
(640×400, H.264, silent) plus matching `.webp` posters. Compositions are named
`<project id>-<theme>`, using the ids in `src/content/data.ts`, and use each
project's accent. The Uneven Cameras loop uses the real frame arrival times in
`src/data/frames.json` (from roboflow-frame-timing's `results/runs_sleep.csv`).
