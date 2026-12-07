import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AppContext'

export default function BottomNav() {
  const { isAdmin } = useAuth()
  const items = [
    ['/', '🏠', 'Home'], ['/watchlist', '❤️', 'Watchlist'], ['/request', '📩', 'Request'], ['/topup', '🪙', 'Top-Up'],
    ...(isAdmin ? [['/admin', '🛠️', 'Admin']] : []),
  ]
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-black/85 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
      <div className="flex justify-around">
        {items.map(([to, icon, label]) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => `flex flex-col items-center py-2 px-3 text-[11px] ${isActive ? 'text-pink' : 'text-gray-400'}`}>
            <span className="text-lg leading-none">{icon}</span>{label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
