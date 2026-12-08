import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AppContext'
export default function BottomNav() {
  const { isAdmin } = useAuth()
  const items = [['/', '⌂', 'Home'], ['/browse', '▦', 'Browse'], ['/watchlist', '♡', 'Saved'], ['/topup', '◈', 'Top-Up'], ['/request', '✉', 'Request'], ...(isAdmin ? [['/admin', '⚙', 'Admin']] : [])]
  return <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-black/90 backdrop-blur-xl border-t border-white/10 pb-[env(safe-area-inset-bottom)]"><div className="flex justify-around max-w-xl mx-auto">
    {items.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'} className={({isActive}) => `flex flex-col items-center justify-center gap-1 min-w-0 flex-1 py-2.5 text-[10px] font-medium transition ${isActive ? 'text-pink' : 'text-gray-400'}`}><span className="text-xl leading-none">{icon}</span>{label}</NavLink>)}
  </div></nav>
}
