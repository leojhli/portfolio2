import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { Button } from "@/components/ui/button"
import { Play, Pause, SkipBack, SkipForward, LoaderCircle } from "lucide-react"
import { motion, AnimatePresence, MotionConfig } from "framer-motion"
import { cn } from "@/lib/utils"
import { spotify, spotifyMeta, spotifyUrl, type Controller } from "@/lib/spotify"

const formatTime = (seconds: number = 0) => {
  if (!isFinite(seconds) || seconds < 0) seconds = 0
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`
}

// Pressed, but Spotify never started (a browser that blocks the embed, say):
// after this long the next press opens the music on Spotify instead.
const GIVE_UP = 10000

const CustomSlider = ({
  value,
  onChange,
  className,
  label,
  valueText,
}: {
  value: number
  onChange: (value: number) => void
  className?: string
  label: string
  valueText: string
}) => {
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]
    if (step !== undefined) onChange(Math.min(Math.max(value + step, 0), 100))
    else if (e.key === "Home") onChange(0)
    else return
    e.preventDefault()
  }
  return (
    <motion.div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      aria-valuetext={valueText}
      onKeyDown={keys}
      className={cn(
        "relative w-full h-1 rounded-full cursor-pointer bg-[color-mix(in_srgb,var(--rs-fg,#fff)_18%,transparent)]",
        "before:absolute before:-inset-y-2 before:inset-x-0 before:content-['']",
        className,
      )}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const x = e.clientX - rect.left
        const percentage = (x / rect.width) * 100
        onChange(Math.min(Math.max(percentage, 0), 100))
      }}
    >
      <motion.div
        className="absolute top-0 left-0 h-full rounded-full bg-[var(--rs-fg,#fff)]"
        style={{ width: `${value}%` }}
        initial={{ width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      />
    </motion.div>
  )
}

type Source = {
  play(): void
  pause(): void
  seek(seconds: number): void
  restart(): void
  next?: () => void
  warm?: () => void
}

/**
 * A small music player. `src` is an audio file, or a Spotify URI
 * ("spotify:playlist:…", "spotify:album:…", "spotify:track:…"), which plays
 * through Spotify's own player, kept out of sight. Spotify's player has no
 * skip-back or shuffle, so with Spotify the back button starts the song
 * over, and the forward button runs the song to its end so the playlist
 * moves on. The title and cover follow the song that's playing.
 */
const AudioPlayer = ({ src, cover, title, className }: { src: string; cover?: string; title?: string; className?: string }) => {
  const audioRef = useRef<HTMLAudioElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const source = useRef<Source | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [now, setNow] = useState<{ title?: string; cover?: string }>({})
  const [brokenCover, setBrokenCover] = useState("")
  const isSpotify = src?.startsWith("spotify:")

  const update = (time: number, length: number) => {
    const progress = (time / length) * 100
    setProgress(isFinite(progress) ? Math.min(100, progress) : 0)
    setCurrentTime(time)
    setDuration(isFinite(length) ? length : 0)
  }

  // An audio file plays in the page's own <audio> element.
  useEffect(() => {
    if (!src || isSpotify) return
    const audio = audioRef.current
    if (!audio) return
    source.current = {
      play: () => void audio.play().catch(() => setIsPlaying(false)),
      pause: () => audio.pause(),
      seek: (seconds) => (audio.currentTime = seconds),
      restart: () => (audio.currentTime = 0),
    }
    return () => {
      audio.pause()
      source.current = null
    }
  }, [src, isSpotify])

  // A Spotify URI plays in Spotify's embed, made on first use.
  useEffect(() => {
    if (!src || !isSpotify) return
    let controller: Controller | undefined
    let creating: Promise<Controller> | undefined
    let started = false
    let playing = false
    let length = 0
    let uri = ""
    let wait = 0
    let alive = true

    const make = () => {
      if (!creating) {
        creating = spotify().then(
          (api) =>
            new Promise<Controller>((resolve, reject) => {
              if (!alive || !hostRef.current) return reject(new Error("gone"))
              const slot = document.createElement("div")
              hostRef.current.appendChild(slot)
              api.createController(slot, { uri: src, width: 300, height: 80 }, (made) => {
                controller = made
                made.addListener("playback_update", ({ data }) => {
                  if (!alive) return
                  length = (data.duration || 0) / 1000
                  update((data.position || 0) / 1000, length)
                  const on = !data.isPaused
                  if (on && !data.isBuffering) {
                    window.clearTimeout(wait)
                    setIsLoading(false)
                  }
                  if (on !== playing) {
                    playing = on
                    setIsPlaying(on)
                  }
                  if (data.playingURI && data.playingURI !== uri) {
                    uri = data.playingURI
                    spotifyMeta(uri)
                      .then((meta) => alive && uri === data.playingURI && setNow(meta))
                      .catch(() => {})
                  }
                })
                made.addListener("ready", () => resolve(made))
              })
            }),
        )
        creating.catch(() => {
          if (!alive) return
          creating = undefined
          setIsLoading(false)
          setFailed(true)
        })
      }
      return creating
    }

    source.current = {
      warm: () => void make().catch(() => {}),
      play: () => {
        setIsLoading(true)
        setIsPlaying(true)
        window.clearTimeout(wait)
        wait = window.setTimeout(() => {
          if (!alive || playing) return
          setIsLoading(false)
          setIsPlaying(false)
          setFailed(true)
        }, GIVE_UP)
        make()
          .then((made) => {
            if (!alive) return
            if (started) made.resume()
            else made.play()
            started = true
          })
          .catch(() => {})
      },
      pause: () => {
        window.clearTimeout(wait)
        setIsLoading(false)
        setIsPlaying(false)
        controller?.pause()
      },
      seek: (seconds) => controller?.seek(seconds),
      restart: () => controller?.seek(0),
      // Spotify's player has no skip: run the song to its end instead, and a
      // playlist or album moves on to the next one by itself.
      next: () => length > 1 && controller?.seek(length - 0.4),
    }

    return () => {
      alive = false
      window.clearTimeout(wait)
      source.current = null
      controller?.pause()
      controller?.destroy()
    }
  }, [src, isSpotify])

  const togglePlay = () => {
    if (failed && isSpotify) {
      window.open(spotifyUrl(src), "_blank", "noopener")
      return
    }
    if (isPlaying) source.current?.pause()
    else source.current?.play()
    if (!isSpotify) setIsPlaying(!isPlaying)
  }

  const handleTimeUpdate = () => {
    if (audioRef.current) update(audioRef.current.currentTime, audioRef.current.duration)
  }

  const handleSeek = (value: number) => {
    if (!duration) return
    const time = (value / 100) * duration
    if (isFinite(time)) {
      source.current?.seek(time)
      setProgress(value)
      setCurrentTime(time)
    }
  }

  if (!src) return null

  const shownCover = now.cover ?? cover
  const shownTitle = now.title ?? title
  const control = "h-8 w-8 rounded-full text-[var(--rs-fg,#fff)] hover:bg-[color-mix(in_srgb,var(--rs-fg,#fff)_10%,transparent)] hover:text-[var(--rs-fg,#fff)] focus-visible:ring-0"

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <motion.div
          className={cn(
            "relative flex flex-col mx-auto rounded-3xl overflow-hidden p-3 w-[280px] h-auto backdrop-blur-md",
            "bg-[color-mix(in_srgb,var(--rs-bg,#111)_80%,transparent)] text-[var(--rs-fg,#fff)]",
            "border border-[var(--rs-line,#ffffff22)] shadow-[0_14px_40px_rgb(0_0_0/18%),0_2px_8px_rgb(0_0_0/10%)]",
            className,
          )}
          initial={{ opacity: 0, filter: "blur(10px)" }}
          animate={{ opacity: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, filter: "blur(10px)" }}
          transition={{ duration: 0.3, ease: "easeInOut", delay: 0.1, type: "spring" }}
          onPointerEnter={() => source.current?.warm?.()}
          onFocus={() => source.current?.warm?.()}
          layout
        >
          {!isSpotify && <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onEnded={() => setIsPlaying(false)} src={src} className="hidden" />}

          <motion.div className="flex flex-col relative" layout animate={{ opacity: 1 }} transition={{ duration: 0.3, ease: "easeInOut" }}>
            {/* Cover */}
            {shownCover && shownCover !== brokenCover && (
              <motion.div className="overflow-hidden rounded-[16px] h-[180px] w-full relative bg-[var(--rs-chip,#ffffff33)] max-sm:hidden">
                <img src={shownCover} alt="" onError={() => setBrokenCover(shownCover)} className="block object-cover w-full h-full m-0 p-0 border-none" />
              </motion.div>
            )}

            <motion.div className="flex flex-col w-full gap-y-2">
              {/* Title */}
              {shownTitle && <p className="m-0 mt-1 truncate text-center text-base font-bold" title={shownTitle}>{shownTitle}</p>}

              {/* Slider */}
              <motion.div className="flex flex-col gap-y-1">
                <CustomSlider
                  value={progress}
                  onChange={handleSeek}
                  className="w-full"
                  label="Seek"
                  valueText={`${formatTime(currentTime)} of ${formatTime(duration)}`}
                />
                <div className="flex items-center justify-between text-sm tabular-nums text-[var(--rs-muted,#ffffffaa)]">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </motion.div>

              {/* Controls */}
              <motion.div className="flex items-center justify-center w-full">
                <div className="flex items-center gap-2 w-fit rounded-[16px] p-2 bg-[color-mix(in_srgb,var(--rs-fg,#fff)_6%,transparent)]">
                  <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Start the song over"
                      onClick={(e) => {
                        e.stopPropagation()
                        source.current?.restart()
                      }}
                      className={control}
                    >
                      <SkipBack className="h-5 w-5" />
                    </Button>
                  </motion.div>
                  <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                    <Button
                      onClick={(e) => {
                        e.stopPropagation()
                        togglePlay()
                      }}
                      variant="ghost"
                      size="icon"
                      aria-label={failed && isSpotify ? "Open on Spotify" : isPlaying ? "Pause" : "Play"}
                      aria-pressed={failed && isSpotify ? undefined : isPlaying}
                      data-state={failed ? "error" : isLoading ? "loading" : isPlaying ? "playing" : "paused"}
                      className={control}
                    >
                      {isLoading ? (
                        <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />
                      ) : isPlaying ? (
                        <Pause className="h-5 w-5" />
                      ) : (
                        <Play className="h-5 w-5" />
                      )}
                    </Button>
                  </motion.div>
                  <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Next song"
                      disabled={!isSpotify}
                      onClick={(e) => {
                        e.stopPropagation()
                        source.current?.next?.()
                      }}
                      className={control}
                    >
                      <SkipForward className="h-5 w-5" />
                    </Button>
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Spotify's player, out of sight; these controls drive it. */}
          {isSpotify && <div ref={hostRef} aria-hidden="true" className="absolute right-0 bottom-0 w-px h-px overflow-hidden opacity-0 pointer-events-none" />}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  )
}

export default AudioPlayer
