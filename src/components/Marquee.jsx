import { useSettings } from '../context/AppContext'

export default function Marquee() {
  const { settings } = useSettings()
  const text = (settings.marquee_text || '').trim()
  if (!text) return null
  const item = <span className="px-8">📢 {text}</span>
  return (
    <div className="marquee overflow-hidden bg-gold/10 border-b border-gold/20 text-gold text-sm py-1.5">
      <div className="marquee-track">{item}{item}{item}{item}{item}{item}{item}{item}</div>
    </div>
  )
}
