import { useSettings } from '../context/AppContext'

export default function TelegramButton() {
  const { settings } = useSettings()
  const link = (settings.telegram_contact || '').trim()
  if (!link) return null
  const href = link.startsWith('http') ? link : `https://t.me/${link.replace(/^@/, '')}`
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Contact on Telegram"
      className="fixed right-4 bottom-20 md:bottom-6 z-40 h-12 w-12 rounded-full bg-[#229ED9] shadow-xl flex items-center justify-center text-2xl hover:scale-110 transition">
      ✈️
    </a>
  )
}
