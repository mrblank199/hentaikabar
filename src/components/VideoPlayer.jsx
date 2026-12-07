import { useEffect, useRef } from 'react'
import Hls from 'hls.js'
import { saveProgress, videoKind } from '../lib/utils'

/**
 * Props: src, movieId, epId, startTime
 * Supports mp4 / HLS / iframe embeds. Saves progress every 5s for direct videos.
 */
export default function VideoPlayer({ src, movieId, epId, startTime = 0 }) {
  const ref = useRef(null)
  const kind = videoKind(src)

  useEffect(() => {
    const v = ref.current
    if (!v || kind === 'iframe' || !src) return
    let hls
    const seek = () => { if (startTime > 0) v.currentTime = startTime }
    v.addEventListener('loadedmetadata', seek, { once: true })
    if (kind === 'hls' && Hls.isSupported()) {
      hls = new Hls()
      hls.loadSource(src)
      hls.attachMedia(v)
    } else {
      v.src = src // mp4 or native HLS (Safari)
    }
    const timer = setInterval(() => {
      if (!v.paused && v.duration) saveProgress(movieId, { time: v.currentTime, duration: v.duration, epId: epId || null })
    }, 5000)
    return () => {
      clearInterval(timer)
      if (v.duration) saveProgress(movieId, { time: v.currentTime, duration: v.duration, epId: epId || null })
      hls?.destroy()
      v.removeEventListener('loadedmetadata', seek)
    }
  }, [src, kind]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!src) return <div className="aspect-video bg-card flex items-center justify-center text-gray-400 rounded-xl">No video available</div>
  if (kind === 'iframe') {
    return (
      <div className="aspect-video bg-black rounded-xl overflow-hidden">
        <iframe src={src} title="player" className="h-full w-full" allowFullScreen
          allow="autoplay; fullscreen; picture-in-picture" referrerPolicy="no-referrer" />
      </div>
    )
  }
  return (
    <div className="aspect-video bg-black rounded-xl overflow-hidden">
      <video ref={ref} controls playsInline className="h-full w-full" controlsList="nodownload" />
    </div>
  )
}
