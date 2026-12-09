import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useSettings, useToast } from '../context/AppContext'
import { fmtDate, todayYangon, vipDaysLeft } from '../lib/utils'

export default function Navbar() {
  const { user, profile, vip, isAdmin, openAuth, signOut, refreshProfile } = useAuth()
  const { settings } = useSettings()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [showProfile, setShowProfile] = useState(false)
  const [busy, setBusy] = useState(false)
  const menuRef = useRef(null)
  const q = params.get('q') || ''
  const checkedIn = profile?.last_checkin_date === todayYangon()
  const checkinReward = Number(settings?.checkin_coins) || 1

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowProfile(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const onSearch = (v) => {
    const next = v ? `/browse?q=${encodeURIComponent(v)}` : '/browse'
    if (location.pathname !== '/browse') navigate(next)
    else setParams(v ? { q: v } : {}, { replace: true })
  }

  const checkin = async () => {
    setBusy(true)
    const { data, error } = await supabase.rpc('daily_checkin')
    setBusy(false)
    if (error) toast.error(error.message.includes('ALREADY') ? 'Already checked in today' : error.message)
    else {
      const gained = data ?? checkinReward
      toast.success(`+${gained} Coin${gained > 1 ? 's' : ''}! See you tomorrow`)
    }
    refreshProfile()
  }

  const navClass = (path) => location.pathname === path
    ? 'premium-nav-link is-active'
    : 'premium-nav-link'

  return (
    <header className="premium-header sticky top-0 z-50">
      <div className="site-header-inner mx-auto max-w-[1440px] px-3 py-2.5 sm:px-5 md:px-7 items-center gap-x-4 gap-y-2">
        <Link to="/" className="site-brand flex items-center gap-2 text-lg sm:text-xl font-black tracking-tight">
          <span className="brand-mark">HK</span>
          <span><span className="text-pink">Hentai</span> Kabar</span>
        </Link>

        <nav className="site-desktop-nav hidden lg:flex items-center gap-1 text-xs font-bold">
          <Link to="/" className={navClass('/')}>Home</Link>
          <Link to="/browse" className={navClass('/browse')}>Discover</Link>
          <Link to="/genres" className={navClass('/genres')}>Genres</Link>
          <Link to="/watchlist" className={navClass('/watchlist')}>My List</Link>
        </nav>

        <div className="site-search min-w-0 w-full md:flex-1 md:max-w-md">
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true">⌕</span>
            <input value={q} onChange={(e) => onSearch(e.target.value)} placeholder="Search movies, series, genres…" aria-label="Search title or genre"
              className="site-search-input w-full rounded-full border border-white/10 bg-white/[.055] pl-10 pr-4 py-2.5 text-sm outline-none transition focus:border-pink/50 focus:bg-white/[.08] focus:ring-2 focus:ring-pink/10 placeholder-gray-500" />
          </div>
        </div>

        <div className="site-account ml-auto flex items-center gap-1.5 sm:gap-2 text-xs">
          {user ? (
            <>
              <button onClick={checkin} disabled={checkedIn || busy} className="header-action checkin-action disabled:opacity-60 disabled:cursor-default">
                {checkedIn ? '✓ Checked In' : `＋${checkinReward} Coin`}
              </button>
              {vip ? (
                <span className="header-action vip-status">👑 {vipDaysLeft(profile)}d</span>
              ) : (
                <Link to="/topup" className="header-action vip-cta">👑 VIP</Link>
              )}
              <Link to="/topup" className="header-action coin-status">🪙 {profile?.coins ?? 0}</Link>
              <div className="relative" ref={menuRef}>
                <button onClick={() => setShowProfile((s) => !s)} className="header-action profile-trigger">
                  <span className="profile-avatar">👤</span>
                  <span className="hidden sm:inline max-w-[100px] truncate">{user.email?.split('@')[0]}</span>
                  <span className="text-[9px] text-white/40">⌄</span>
                </button>
                {showProfile && (
                  <div className="absolute right-0 top-full mt-3 w-72 rounded-2xl border border-white/10 bg-[#15141d] p-4 text-xs shadow-[0_20px_70px_rgba(0,0,0,.65)] z-50 animate-fade">
                    <div className="border-b border-white/10 pb-3">
                      <p className="text-[10px] uppercase tracking-widest text-gray-500">Signed in as</p>
                      <p className="mt-1 truncate font-bold text-white">{user.email}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {isAdmin && <span className="rounded-full border border-pink/30 bg-pink/10 px-2 py-1 text-[9px] font-bold text-pink">ADMIN</span>}
                        <span className={vip ? 'rounded-full border border-gold/30 bg-gold/10 px-2 py-1 text-[9px] font-bold text-gold' : 'rounded-full bg-white/10 px-2 py-1 text-[9px] text-gray-300'}>{vip ? `👑 VIP · ${vipDaysLeft(profile)}d left` : 'Free Member'}</span>
                      </div>
                    </div>
                    <div className="space-y-2 py-3 text-gray-300">
                      <div className="flex justify-between"><span>🪙 Coins Balance</span><b className="text-gold">{profile?.coins ?? 0}</b></div>
                      {vip && profile?.vip_expires_at && <div className="flex justify-between"><span>VIP Expires</span><b className="text-white">{fmtDate(profile.vip_expires_at)}</b></div>}
                      <div className="flex justify-between"><span>Daily Check-in</span><b>{checkedIn ? 'Done ✓' : `+${checkinReward} Coin`}</b></div>
                    </div>
                    <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
                      <Link to="/topup" onClick={() => setShowProfile(false)} className="rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 px-3 py-2.5 text-center font-black text-black shadow-lg shadow-gold/10">{vip ? 'Extend VIP / Buy Coins' : 'Upgrade to VIP'}</Link>
                      <button onClick={() => { setShowProfile(false); checkin() }} disabled={checkedIn || busy} className="rounded-xl border border-white/10 bg-white/[.06] px-3 py-2.5 text-center font-bold text-white disabled:opacity-50">{checkedIn ? '✓ Checked in today' : `＋ Claim ${checkinReward} free coin`}</button>
                      <button onClick={() => { setShowProfile(false); signOut() }} className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-red-300 hover:bg-red-500/15">Logout</button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <button onClick={() => openAuth('login')} className="header-action login-action">Login</button>
              <button onClick={() => openAuth('signup')} className="header-action signup-action">Sign Up</button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
