import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AppContext'

export default function BottomNav() {
  const { isAdmin } = useAuth()
  const items = [
    ['/','⌂','Home'], ['/browse','▦','Discover'], ['/watchlist','♡','My List'], ['/topup','♛','VIP'],
    ...(isAdmin ? [['/admin','⚙','Admin']] : [['/request','＋','Request']]),
  ]
  return (
    <nav className="premium-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-50 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-xl justify-around px-1">
        {items.map(([to, icon, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `bottom-nav-item ${isActive ? 'is-active' : ''}`}>
            <span className="bottom-nav-icon">{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
