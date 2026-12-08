import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AppContext'

export default function BottomNav() {
  const { isAdmin } = useAuth()
  const items = [
    ['/','⌂','Home'], ['/browse','▦','Browse'], ['/watchlist','♡','Saved'], ['/topup','♛','VIP'],
    ...(isAdmin ? [['/admin','⚙','Admin']] : [['/request','＋','Request']]),
  ]
  return <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-black/90 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
    <div className="flex justify-around">
      {items.map(([to,icon,label]) => <NavLink key={to} to={to} end={to === '/'} className={({isActive}) => `flex min-w-0 flex-1 flex-col items-center py-2 px-1 text-[10px] ${isActive ? 'text-pink' : 'text-gray-400'}`}>
        <span className="text-xl leading-none mb-0.5">{icon}</span>{label}
      </NavLink>)}
    </div>
  </nav>
}
