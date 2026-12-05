import { useEffect, useLayoutEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import type { CloisterSceneProps } from "../components/CinematicPortfolio"
import { CLOISTER_BYTES, loadCloisterEnvironment } from "./cloisterEnvironment"
import { loadCloisterRunner, RUNNER_BYTES } from "./cloisterRunner"
import { buildCloisterStones } from "./cloisterStones"
import { createCloisterInk } from "./cloisterInk"
import { createFilm, AERIAL_TARGET } from "./cloisterChoreography"
import {
  CloisterTimeline,
  CLOISTER_FINALE,
  CLOISTER_SEGMENT_DURATIONS,
  easedStep,
} from "./cloisterTimeline"

const SOUND_OF: Record<string, string> = { ninjaStart: "jump", ninjaAir: "jump", ninjaLand: "land" }

/** One renderer throughout the film. Reading poses are still images on the GPU:
 * no render loop runs until playback, resize, or an actual orbit gesture. */
export default function CloisterView(props: CloisterSceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const sync = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    latest.current = props
    sync.current?.()
  }, [props])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const abort = new AbortController()
    let disposed = false
    let clean = () => {}
    // StrictMode mounts twice in development; don't allocate the discarded GPU
    // context or start two large downloads.
    queueMicrotask(() => {
      if (disposed) return
      try {
        const canvas = document.createElement("canvas")
        canvas.style.cssText =
          "width:100%;height:100%;display:block;outline-offset:-3px"
        const renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        })
        clean = () => renderer.dispose()
        element.append(canvas)
        const scene = new THREE.Scene()
        scene.background = new THREE.Color(0x000000)
        const fog = new THREE.Fog(0x000000, 9, 83)
        scene.fog = fog
        const camera = new THREE.PerspectiveCamera(44, 1, 0.07, 340)
        const controls = new OrbitControls(camera, canvas)
        controls.enabled = controls.enablePan = controls.enableDamping = false
        controls.rotateSpeed = 0.72
        controls.zoomSpeed = 0.8
        controls.minDistance = 18
        controls.minPolarAngle = 0.1
        controls.maxPolarAngle = Math.PI * 0.485
        const actor = new THREE.Group()
        scene.add(actor)
        const stones = buildCloisterStones(scene)
        const ink = createCloisterInk(renderer)
        let setting: Awaited<ReturnType<typeof loadCloisterEnvironment>> | undefined
        let runner: Awaited<ReturnType<typeof loadCloisterRunner>> | undefined
        const timeline = new CloisterTimeline()
        const sampleShot = createFilm()
        let ready = false,
          frame = 0,
          previous = 0,
          width = 1,
          height = 1,
          orbit = false
        let stateKey = "",
          orbitRevision = -1,
          wasHidden = document.hidden
        // What the body did on the previous frame, for sound cues.
        let heard:
          | { action: string; strides: number; y: number; falling: boolean; airborne: boolean }
          | undefined
        // Eagle Vision eases in and out; the pulse starts each time it opens.
        let vision = 0,
          visionAt = -1e9,
          visionOn = false
        let previousShot = "",
          resetBlur = true
        // Real seconds since playback last started, for the eased start.
        let sincePlay = 0
        // Adaptive resolution: a slow GPU renders fewer pixels rather than
        // dropping frames. Frame times are averaged while the film plays; the
        // scale steps down when frames run long and creeps back up when there
        // is headroom, never above the last scale that proved too slow.
        let quality = 1,
          ceiling = 1,
          frameAverage = 1 / 60,
          frameCount = 0,
          lastChange = 0
        const tune = (now: number, dt: number) => {
          if (!(dt > 0) || dt > 0.25) return
          frameAverage += (dt - frameAverage) * 0.08
          frameCount++
          if (frameCount < 20 || now - lastChange < 1500) return
          let next = quality
          if (frameAverage > 1 / 42 && quality > 0.5) {
            ceiling = quality
            next = Math.max(0.5, quality * 0.82)
          } else if (frameAverage < 1 / 57 && quality < ceiling - 0.01 && now - lastChange > 4000)
            next = Math.min(ceiling - 0.01, quality * 1.08)
          if (next === quality) return
          quality = next
          lastChange = now
          frameCount = 0
          frameAverage = 1 / 60
          applyPixelRatio()
        }
        const draw = (now: number) => {
          frame = 0
          if (
            !ready ||
            disposed ||
            abort.signal.aborted ||
            document.hidden ||
            !runner
          )
            return
          const { phase, segment } = latest.current
          const dt = previous ? (now - previous) / 1000 : 0
          previous = now
          if (phase === "playing") {
            tune(now, dt)
            sincePlay += dt
          }
          const done = timeline.advance(
            easedStep(dt, timeline.time, CLOISTER_SEGMENT_DURATIONS[segment] ?? 1, sincePlay),
          )
          const seek = import.meta.env.DEV
            ? (window as { __cloisterSeek?: [number, number] }).__cloisterSeek
            : undefined
          const p = sampleShot(
            seek?.[0] ?? segment,
            seek?.[1] ?? timeline.time,
            width / height,
            runner.actionDurations,
          )
          if (!orbit) {
            actor.position.copy(p.position)
            actor.rotation.y = p.yaw
            runner.sample(p.action, p.actionTime, p.blend, {
              bank: p.bank, lean: p.lean,
            })
            const rawPose = import.meta.env.DEV
              ? (window as { __cloisterPose?: [string, number] }).__cloisterPose
              : undefined
            if (rawPose) runner.sample(rawPose[0], rawPose[1])
            const say = latest.current.onSound
            if (say && phase === "playing" && !seek) {
              // The ninja leap is heard as the jump and landing it replaced.
              const action = SOUND_OF[p.action] ?? p.action
              const cycle = runner.actionDurations.run || 1
              const strides =
                action === "run"
                  ? runner.footfalls.reduce(
                      (sum, at) => sum + Math.floor((p.actionTime - at) / cycle),
                      0,
                    )
                  : 0
              const y = p.position.y
              if (heard) {
                // The second test catches a touchdown that fell between two
                // frames on a slow device.
                const landed =
                  (heard.falling && y >= heard.y - 1e-5) ||
                  (heard.airborne && action === "run")
                if (action !== heard.action) {
                  if (action === "vault") say({ kind: "vault" })
                  else if (action === "climb") say({ kind: "mount" })
                  else if (
                    action === "takeoff" ||
                    (action === "jump" && heard.action === "run")
                  )
                    say({ kind: "takeoff" })
                }
                if (heard.airborne && landed)
                  say({ kind: "land", weight: heard.action === "vault" ? .45 : 1 })
                else if (
                  action === "run" &&
                  heard.action === "run" &&
                  strides > heard.strides &&
                  strides - heard.strides < 3
                )
                  say({ kind: "step" })
                heard = {
                  action: action,
                  strides,
                  y,
                  falling: y < heard.y - 1e-5,
                  airborne:
                    action === "jump" || action === "vault" || action === "land"
                      ? !(heard.airborne && landed) && (heard.airborne || action !== "land")
                      : false,
                }
              } else
                // A chapter can stop the film mid-vault; it resumes in the air.
                heard = {
                  action: action,
                  strides,
                  y,
                  falling: false,
                  airborne: action === "vault" || action === "jump",
                }
              say({
                kind: "air",
                level: Math.min(1, .28 + .72 * p.aerialProgress + (p.shotId === "3/jump-profile" ? .45 : 0)),
              })
            } else heard = undefined
            camera.position.copy(p.camera)
            camera.fov = p.fov
            if (p.framing > 0)
              camera.setViewOffset(
                width,
                height,
                -p.framing * width,
                0,
                width,
                height,
              )
            else camera.clearViewOffset()
            camera.lookAt(p.target)
            camera.rotateZ(p.roll)
            camera.updateProjectionMatrix()
          }
          // Keep the ink at its full brightness when viewing the entire drawing.
          const pullback = orbit ? 1 : p.aerialProgress
          fog.near = 9 + 170 * pullback
          fog.far = 83 + 170 * pullback
          stones.setDistanceFade(pullback)
          const wantVision = !!latest.current.vision
          if (wantVision && !visionOn) visionAt = now
          visionOn = wantVision
          const step = Math.min(dt || 1 / 60, 0.05)
          vision += ((wantVision ? 1 : 0) - vision) * Math.min(1, step * (wantVision ? 7 : 5))
          if (Math.abs(vision - (wantVision ? 1 : 0)) < 0.002) vision = wantVision ? 1 : 0
          const pulse = (now - visionAt) / 1000
          stones.setVision(vision)
          runner.setVision(vision)
          ink.render(scene, camera, pullback, {
            vision,
            pulse,
            motionBlur: phase === "playing" && done === null ? p.motionBlur : 0,
            deltaSeconds: dt,
            reset: resetBlur || previousShot !== p.shotId,
          })
          previousShot = p.shotId
          resetBlur = false
          if (done !== null) latest.current.onComplete(done)
          else if (phase === "playing") invalidate()
          // Keep drawing while the sense fades or its pulse is still moving.
          else if ((vision > 0 && vision < 1) || (wantVision && pulse < 1.2)) invalidate()
        }
        const paint = (now: number) => {
          try {
            draw(now)
          } catch {
            fail()
          }
        }
        const invalidate = () => {
          if (
            !frame &&
            !disposed &&
            ready &&
            !abort.signal.aborted &&
            !document.hidden
          )
            frame = requestAnimationFrame(paint)
        }
        const setAerial = () => {
          const p = sampleShot(
            CLOISTER_FINALE, CLOISTER_SEGMENT_DURATIONS[CLOISTER_FINALE],
            width / height, runner?.actionDurations,
          )
          camera.position.copy(p.camera)
          camera.clearViewOffset()
          camera.fov = p.fov
          camera.updateProjectionMatrix()
          controls.target.copy(AERIAL_TARGET)
          camera.lookAt(controls.target)
          controls.maxDistance = Math.max(
            117,
            p.camera.distanceTo(p.target) * 1.25,
          )
          controls.update()
          actor.position.copy(p.position)
          actor.rotation.y = p.yaw
          runner?.sample(p.action, p.actionTime, p.blend)
        }
        const configure = () => {
          const { phase, segment, revision } = latest.current
          const id = [phase, segment, revision].join("/")
          if (id === stateKey) {
            // Eagle Vision changes the image without changing the shot.
            if (!!latest.current.vision !== visionOn) invalidate()
            return
          }
          stateKey = id
          previous = 0
          sincePlay = 0
          resetBlur = true
          timeline.configure(phase, segment, revision)
          const nextOrbit = phase === "aerial"
          if (nextOrbit && (!orbit || orbitRevision !== revision)) {
            setAerial()
            orbitRevision = revision
          }
          orbit = controls.enabled = nextOrbit
          if (orbit) {
            canvas.tabIndex = 0
            canvas.removeAttribute("aria-hidden")
            canvas.setAttribute("role", "group")
            canvas.setAttribute(
              "aria-label",
              "Aerial view of Santes Creus. Drag or use arrow keys to orbit. Scroll, pinch, or use plus and minus to zoom.",
            )
            canvas.style.cursor = "grab"
          } else {
            canvas.tabIndex = -1
            canvas.setAttribute("aria-hidden", "true")
            canvas.removeAttribute("role")
            canvas.removeAttribute("aria-label")
            canvas.style.cursor = ""
          }
          invalidate()
        }
        const applyPixelRatio = () => {
          const base = Math.min(window.devicePixelRatio || 1, width < 800 ? 1.4 : 1.6)
          renderer.setPixelRatio(Math.max(0.5, base * quality))
          renderer.setSize(width, height, false)
          resetBlur = true
        }
        const resize = () => {
          if (disposed) return
          resetBlur = true
          width = Math.max(1, element.clientWidth)
          height = Math.max(1, element.clientHeight)
          applyPixelRatio()
          camera.aspect = width / height
          camera.updateProjectionMatrix()
          if (orbit)
            controls.maxDistance = Math.max(117, (59 / camera.aspect) * 1.25)
          invalidate()
        }
        const keydown = (e: KeyboardEvent) => {
          if (!orbit) return
          switch (e.key) {
            case "ArrowLeft":
              controls.rotateLeft(0.1)
              break
            case "ArrowRight":
              controls.rotateLeft(-0.1)
              break
            case "ArrowUp":
              controls.rotateUp(0.085)
              break
            case "ArrowDown":
              controls.rotateUp(-0.085)
              break
            case "+":
            case "=":
              controls.dollyIn(1 / 1.12)
              break
            case "-":
              controls.dollyOut(1 / 1.12)
              break
            default:
              return
          }
          e.preventDefault()
          controls.update()
          invalidate()
        }
        const visibility = () => {
          if (document.hidden) {
            cancelAnimationFrame(frame)
            frame = 0
          } else if (wasHidden) {
            previous = 0
            resetBlur = true
            invalidate()
          }
          wasHidden = document.hidden
        }
        const fail = () => {
          if (disposed || abort.signal.aborted) return
          abort.abort()
          cancelAnimationFrame(frame)
          latest.current.onFailure("The film could not be displayed.")
        }
        const lost = (event: Event) => {
          event.preventDefault()
          fail()
        }
        controls.addEventListener("change", invalidate)
        canvas.addEventListener("keydown", keydown)
        canvas.addEventListener("webglcontextlost", lost)
        document.addEventListener("visibilitychange", visibility)
        const observe = new ResizeObserver(resize)
        observe.observe(element)
        resize()
        sync.current = configure
        configure()
        // Development aid: window.__cloisterSeek = [segment, seconds], then call this.
        if (import.meta.env.DEV)
          Object.assign(window, {
            __cloisterDraw: invalidate,
            __cloisterQuality: () => ({ quality, ceiling, frameAverage }),
          })
        clean = () => {
          ready = false
          sync.current = null
          cancelAnimationFrame(frame)
          observe.disconnect()
          document.removeEventListener("visibilitychange", visibility)
          canvas.removeEventListener("keydown", keydown)
          canvas.removeEventListener("webglcontextlost", lost)
          controls.removeEventListener("change", invalidate)
          controls.dispose()
          timeline.dispose()
          runner?.dispose()
          setting?.dispose()
          stones.dispose()
          ink.dispose()
          renderer.dispose()
          renderer.forceContextLoss()
          canvas.remove()
        }
        const loaded = [0, 0]
        const report = (index: number) => (fraction: number) => {
          loaded[index] = fraction
          if (!disposed)
            latest.current.onProgress?.(
              (loaded[0] * CLOISTER_BYTES + loaded[1] * RUNNER_BYTES) /
                (CLOISTER_BYTES + RUNNER_BYTES),
            )
        }
        Promise.all([
          loadCloisterEnvironment(scene, abort.signal, report(0)).then((value) => {
            if (disposed || abort.signal.aborted) value.dispose()
            else setting = value
          }),
          loadCloisterRunner(actor, abort.signal, report(1)).then((value) => {
            if (disposed || abort.signal.aborted) value.dispose()
            else runner = value
          }),
        ])
          .then(() => {
            if (disposed || abort.signal.aborted) return
            ready = true
            stateKey = ""
            orbitRevision = -1
            configure()
            latest.current.onReady()
          })
          .catch(fail)
      } catch {
        clean()
        clean = () => {}
        if (!disposed) latest.current.onFailure("3D graphics are unavailable.")
      }
    })
    return () => {
      disposed = true
      abort.abort()
      clean()
    }
  }, [])

  return <div ref={host} className="cloister-stage" />
}
