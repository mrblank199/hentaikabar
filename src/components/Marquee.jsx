import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../context/AppContext'

export default function Marquee() {
  const { settings } = useSettings()
  const text = (settings?.marquee_text || '').trim()
  const viewportRef = useRef(null)
  const messageRef = useRef(null)
  const [repeat, setRepeat] = useState(2)
  const [duration, setDuration] = useState(18)

  useEffect(() => {
    if (!text) return undefined
    const viewport = viewportRef.current
    const message = messageRef.current
    if (!viewport || !message) return undefined

    const measure = () => {
      const viewportWidth = viewport.clientWidth || 320
      const messageWidth = message.getBoundingClientRect().width || 80
      const itemWidth = messageWidth + 44
      const count = Math.max(2, Math.ceil((viewportWidth + itemWidth) / itemWidth))
      const travelWidth = count * itemWidth
      setRepeat(count)
      // Keep a calm, readable ticker speed regardless of announcement length.
      setDuration(Math.max(10, travelWidth / 38))
    }

    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(viewport)
    observer?.observe(message)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [text])

  if (!text) return null

  const sequence = (hidden = false) => (
    <div className="announcement-sequence" aria-hidden={hidden ? 'true' : undefined}>
      {Array.from({ length: repeat }, (_, index) => (
        <span className="announcement-message" key={index} ref={index === 0 && !hidden ? messageRef : undefined}>
          {text}
        </span>
      ))}
    </div>
  )

  return (
    <aside className="announcement-bar" aria-label="Site announcement">
      <span className="announcement-label">NOTICE</span>
      <div className="announcement-viewport" ref={viewportRef}>
        <div className="announcement-track" style={{ '--announcement-duration': `${duration}s` }}>
          {sequence()}
          {sequence(true)}
        </div>
      </div>
    </aside>
  )
}
