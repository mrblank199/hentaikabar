import { NavLink } from 'react-router-dom'
import { useAuth, useLanguage } from '../context/AppContext'

export default function BottomNav() {
  const { isAdmin } = useAuth()
  const { t } = useLanguage()
  const items = [
    ['/','⌂',t('Home')], ['/browse','▦',t('Discover')], ['/watchlist','♡',t('Saved')], ['/topup','♛',t('VIP')],
    ...(isAdmin ? [['/admin','⚙',t('Admin')]] : [['/request','＋',t('Request')]]),
  ]
  return <nav className="premium-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-50 pb-[env(safe-area-inset-bottom)]" aria-label="Mobile navigation">
    <div className="mx-auto flex max-w-xl justify-around px-1">
      {items.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `bottom-nav-item ${isActive ? 'is-active' : ''}`}>
        <span className="bottom-nav-icon" aria-hidden="true">{icon}</span><span>{label}</span>
      </NavLink>)}
    </div>
  </nav>
}
