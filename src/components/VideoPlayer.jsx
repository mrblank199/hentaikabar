import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import { saveProgress, videoKind } from '../lib/utils'

/** Direct MP4/HLS player with resume, seek shortcuts, speed and fullscreen. */
export default function VideoPlayer({ src, movieId, epId, startTime = 0 }) {
  const ref = useRef(null)
  const lastTap = useRef({ side: '', at: 0 })
  const [speed, setSpeed] = useState(1)
  const kind = videoKind(src)

  useEffect(() => {
    const v = ref.current
    if (!v || kind === 'iframe' || !src) return
    let hls
    const seek = () => { if (startTime > 0 && Number.isFinite(v.duration)) v.currentTime = Math.min(startTime, v.duration - 1) }
    v.addEventListener('loadedmetadata', seek, { once: true })
    if (kind === 'hls' && Hls.isSupported()) {
      hls = new Hls()
      hls.loadSource(src)
      hls.attachMedia(v)
    } else {
      v.src = src
    }
    const timer = window.setInterval(() => {
      if (!v.paused && v.duration) saveProgress(movieId, { time: v.currentTime, duration: v.duration, epId: epId || null })
    }, 5000)
    return () => {
      window.clearInterval(timer)
      if (v.duration) saveProgress(movieId, { time: v.currentTime, duration: v.duration, epId: epId || null })
      hls?.destroy()
      v.removeEventListener('loadedmetadata', seek)
    }
  }, [src, kind, movieId, epId, startTime])

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed
  }, [speed, src])

  const seek = (seconds) => {
    const v = ref.current
    if (v && Number.isFinite(v.duration)) v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + seconds))
  }
  const toggleFullscreen = () => {
    const el = ref.current?.parentElement
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen?.()
    else el.requestFullscreen?.()
  }
  const handleTouch = (side) => {
    const now = Date.now()
    if (lastTap.current.side === side && now - lastTap.current.at < 320) {
      seek(side === 'left' ? -10 : 10)
      lastTap.current = { side: '', at: 0 }
    } else lastTap.current = { side, at: now }
  }

  if (!src) return <div className="aspect-video bg-card flex items-center justify-center text-gray-400 rounded-xl">No video available</div>
  if (kind === 'iframe') {
    return <div className="aspect-video bg-black rounded-xl overflow-hidden"><iframe src={src} title="player" className="h-full w-full" allowFullScreen allow="autoplay; fullscreen; picture-in-picture" referrerPolicy="no-referrer" /></div>
  }
  return (
    <div className="relative aspect-video bg-black rounded-xl overflow-hidden group">
      <video ref={ref} controls playsInline className="h-full w-full" controlsList="nodownload" onTouchStart={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        handleTouch(e.touches[0].clientX < rect.left + rect.width / 2 ? 'left' : 'right')
      }} />
      <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
        <button onClick={() => setSpeed(s => s >= 2 ? 0.5 : Math.round((s + 0.25) * 100) / 100)} className="rounded-lg bg-black/75 border border-white/15 px-2.5 py-1.5 text-xs font-semibold" aria-label="Change playback speed">{speed}×</button>
        <button onClick={toggleFullscreen} className="rounded-lg bg-black/75 border border-white/15 px-2.5 py-1.5 text-xs font-semibold" aria-label="Toggle fullscreen">⛶</button>
      </div>
      <div className="absolute bottom-12 left-2 flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
        <button onClick={() => seek(-10)} className="rounded-lg bg-black/75 border border-white/15 px-2 py-1 text-xs">↶ 10s</button>
        <button onClick={() => seek(10)} className="rounded-lg bg-black/75 border border-white/15 px-2 py-1 text-xs">10s ↷</button>
      </div>
    </div>
  )
}
