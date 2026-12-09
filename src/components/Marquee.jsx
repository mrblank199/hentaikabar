import { useSettings } from '../context/AppContext'

export default function Marquee() {
  const { settings } = useSettings()
  const text = (settings.marquee_text || '').trim()
  if (!text) return null
  return <aside className="announcement-bar" aria-label="Announcement"><span className="announcement-label">NOTICE</span><p>{text}</p></aside>
}
