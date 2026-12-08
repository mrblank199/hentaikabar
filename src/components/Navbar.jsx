import { useState, useRef, useEffect } from 'react'
import { Link, NavLink, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useSettings, useToast } from '../context/AppContext'
import { fmtDate, todayYangon, vipDaysLeft } from '../lib/utils'
export default function Navbar() {
  const { user, profile, vip, isAdmin, openAuth, signOut, refreshProfile } = useAuth()
  const { settings } = useSettings(); const toast = useToast(); const navigate = useNavigate(); const location = useLocation()
  const [params,setParams] = useSearchParams(); const [showProfile,setShowProfile] = useState(false); const [busy,setBusy] = useState(false); const menuRef = useRef(null)
  const q = location.pathname === '/' || location.pathname === '/browse' ? params.get('q') || '' : ''
  const checkedIn = profile?.last_checkin_date === todayYangon(); const checkinReward = Number(settings?.checkin_coins) || 1
  useEffect(() => { const close = e => { if(menuRef.current && !menuRef.current.contains(e.target)) setShowProfile(false) }; document.addEventListener('mousedown',close); return () => document.removeEventListener('mousedown',close) },[])
  const onSearch = v => { const target = location.pathname === '/browse' ? '/browse' : '/'; if(location.pathname !== target) navigate(v ? `${target}?q=${encodeURIComponent(v)}` : target); else { const next=Object.fromEntries(params); if(v) next.q=v; else delete next.q; setParams(next,{replace:true}) } }
  const checkin = async () => { if(!user || busy || checkedIn) return; setBusy(true); const {data,error}=await supabase.rpc('daily_checkin'); setBusy(false); if(error) toast.error(error.message.includes('ALREADY')?'Already checked in today':error.message); else toast.success(`+${data ?? checkinReward} Coins! See you tomorrow`); refreshProfile() }
  const navClass = ({isActive}) => `px-3 py-2 rounded-lg text-xs font-semibold transition ${isActive?'text-pink bg-pink/10':'text-gray-300 hover:text-white hover:bg-white/5'}`
  return <header className="sticky top-0 z-50 bg-black/85 backdrop-blur-xl border-b border-white/5"><div className="max-w-7xl mx-auto px-3 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
    <Link to="/" className="text-xl font-black tracking-tight shrink-0"><span className="text-pink">HENTAI</span> KABAR</Link>
    <nav className="hidden lg:flex items-center gap-1"><NavLink to="/" end className={navClass}>Home</NavLink><NavLink to="/browse" className={navClass}>Browse</NavLink><NavLink to="/genres" className={navClass}>Genres</NavLink><NavLink to="/watchlist" className={navClass}>Watchlist</NavLink>{isAdmin&&<NavLink to="/admin" className={navClass}>Admin</NavLink>}</nav>
    <div className="order-3 md:order-none w-full md:w-auto md:flex-1 md:max-w-sm"><input value={q} onChange={e=>onSearch(e.target.value)} placeholder="⌕  Search movies, series, genres…" className="w-full rounded-full bg-white/[0.07] border border-white/10 px-4 py-2 text-sm outline-none focus:border-pink/60 placeholder-gray-500"/></div>
    <div className="ml-auto flex items-center gap-2 text-xs">{user ? <>
      <button onClick={checkin} disabled={checkedIn||busy} className="hidden sm:inline-flex pill bg-white/10 hover:bg-white/20 disabled:opacity-60">{checkedIn?'Checked ✓':`＋${checkinReward} Daily`}</button>
      {vip?<span className="pill bg-gold/20 text-gold border border-gold/40">♛ {vipDaysLeft(profile)}d</span>:<Link to="/topup" className="pill bg-gold text-black font-bold">VIP</Link>}
      <Link to="/topup" className="pill bg-gold/15 text-gold font-semibold">◈ {profile?.coins??0}</Link>
      <div className="relative" ref={menuRef}><button onClick={()=>setShowProfile(s=>!s)} className="pill bg-white/10 hover:bg-white/20">☻ <span className="hidden sm:inline">{user.email?.split('@')[0]}</span></button>
      {showProfile&&<div className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-zinc-900 border border-white/15 shadow-2xl p-4 text-xs space-y-3 z-50">
        <div className="border-b border-white/10 pb-2"><p className="text-gray-400">Signed in as</p><p className="font-semibold truncate">{user.email}</p><p className="text-gold mt-1">{vip?`VIP · ${vipDaysLeft(profile)} days left`:'Free Member'}{isAdmin?' · ADMIN':''}</p></div>
        <div className="flex justify-between"><span>Coins</span><b className="text-gold">{profile?.coins??0}</b></div>{vip&&profile?.vip_expires_at&&<div className="flex justify-between"><span>VIP Expires</span><span>{fmtDate(profile.vip_expires_at)}</span></div>}
        <button onClick={()=>{setShowProfile(false);checkin()}} disabled={checkedIn||busy} className="w-full py-2 rounded-lg bg-white/10">{checkedIn?'Already checked in':'Daily check-in'}</button>
        <Link to="/topup" onClick={()=>setShowProfile(false)} className="block text-center py-2 rounded-lg bg-gold/20 text-gold font-bold">Upgrade / Buy Coins</Link><button onClick={()=>{setShowProfile(false);signOut()}} className="w-full py-2 rounded-lg bg-red-500/15 text-red-300">Logout</button>
      </div>}</div>
    </> : <><button onClick={()=>openAuth('login')} className="btn-ghost !py-1.5 !px-3 text-xs">Login</button><button onClick={()=>openAuth('signup')} className="btn-red !py-1.5 !px-3 text-xs">Sign Up</button></>}</div>
  </div></header>
}
