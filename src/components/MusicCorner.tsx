import AudioPlayer from "@/components/ui/audio-player"
import { getContent } from "../content/data"

const c = getContent()

/** Leo's Spotify playlist, in a player pinned to the bottom-right corner. */
export default function MusicCorner() {
  const { playlist, playlistTitle, playlistCover } = c.profile
  if (!playlist) return null
  return (
    <aside
      aria-label="Music"
      className="fixed z-40 right-[max(18px,env(safe-area-inset-right))] bottom-[max(18px,env(safe-area-inset-bottom))] print:hidden"
    >
      <AudioPlayer src={playlist} title={playlistTitle} cover={playlistCover} className="max-sm:w-[240px]" />
    </aside>
  )
}
