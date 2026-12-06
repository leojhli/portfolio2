// Spotify's embed player, driven from script. Spotify does not hand out
// audio files, so a page that plays Spotify music runs Spotify's own player
// out of sight and works its controls through this API.
// https://developer.spotify.com/documentation/embeds/references/iframe-api

const SPOTIFY_API = "https://open.spotify.com/embed/iframe-api/v1"

export type Playback = { playingURI?: string; isPaused: boolean; isBuffering: boolean; duration: number; position: number }
export type Controller = {
  addListener(event: string, listener: (event: { data: Playback }) => void): void
  play(): void
  pause(): void
  resume(): void
  seek(seconds: number): void
  destroy(): void
}
export type SpotifyApi = {
  createController(element: HTMLElement, options: { uri: string; width?: number; height?: number }, ready: (controller: Controller) => void): void
}
type SpotifyWindow = Window & { onSpotifyIframeApiReady?: (api: SpotifyApi) => void; __spotifyApi?: Promise<SpotifyApi> }

/** Loads Spotify's embed API once per page. */
export function spotify(): Promise<SpotifyApi> {
  const w = window as SpotifyWindow
  if (!w.__spotifyApi) {
    w.__spotifyApi = new Promise<SpotifyApi>((resolve, reject) => {
      w.onSpotifyIframeApiReady = resolve
      const script = document.createElement("script")
      script.src = SPOTIFY_API
      script.async = true
      script.onerror = () => {
        w.__spotifyApi = undefined
        reject(new Error("Spotify did not load"))
      }
      document.head.appendChild(script)
    })
  }
  return w.__spotifyApi
}

/** "spotify:track:abc" → "https://open.spotify.com/track/abc" */
export const spotifyUrl = (uri: string) => `https://open.spotify.com/${uri.split(":").slice(1).join("/")}`

/** The name and artwork of a track, from Spotify's public oEmbed endpoint. */
export async function spotifyMeta(uri: string): Promise<{ title?: string; cover?: string }> {
  const response = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl(uri))}`)
  if (!response.ok) throw new Error(`oEmbed ${response.status}`)
  const json = (await response.json()) as { title?: string; thumbnail_url?: string }
  return { title: json.title, cover: json.thumbnail_url }
}
