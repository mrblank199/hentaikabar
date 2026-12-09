import { useSettings } from '../context/AppContext'

export default function Marquee() {
  const { settings } = useSettings()
  const text = (settings?.marquee_text || '').trim()
  if (!text) return null

  return (
    <aside className="announcement-bar" aria-label="Site announcement">
      <span className="announcement-label">NOTICE</span>
      <div className="announcement-viewport">
        <div className="announcement-track">
          <span className="announcement-message">{text}</span>
          <span className="announcement-message" aria-hidden="true">{text}</span>
        </div>
      </div>
    </aside>
  )
}
