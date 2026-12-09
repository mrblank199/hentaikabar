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

  return (
    <header className="sticky top-0 z-50 bg-black/75 backdrop-blur-md border-b border-white/5">
      <div className="site-header-inner max-w-7xl mx-auto px-3 py-2 items-center gap-x-3 gap-y-2">
        <Link to="/" className="site-brand text-lg sm:text-xl font-extrabold tracking-tight">
          <span className="text-pink">Hentai</span> Kabar
        </Link>

        <nav className="site-desktop-nav hidden lg:flex items-center gap-4 text-xs font-semibold text-gray-400">
          <Link to="/" className={location.pathname === '/' ? 'text-pink' : 'hover:text-white'}>Home</Link>
          <Link to="/browse" className={location.pathname === '/browse' ? 'text-pink' : 'hover:text-white'}>Browse</Link>
          <Link to="/genres" className={location.pathname === '/genres' ? 'text-pink' : 'hover:text-white'}>Genres</Link>
          <Link to="/watchlist" className={location.pathname === '/watchlist' ? 'text-pink' : 'hover:text-white'}>Watchlist</Link>
        </nav>

        <div className="site-search min-w-0 w-full md:flex-1 md:max-w-md">
          <div className="relative"><span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true">⌕</span><input value={q} onChange={(e) => onSearch(e.target.value)} placeholder="Search title or genre…"
            aria-label="Search title or genre" className="site-search-input w-full rounded-full bg-white/10 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-pink placeholder-gray-400" /></div>
        </div>

        <div className="site-account ml-auto flex items-center gap-1.5 sm:gap-2 text-xs">
          {user ? (
            <>
              <button onClick={checkin} disabled={checkedIn || busy}
                className="pill bg-white/10 hover:bg-white/20 disabled:opacity-60 disabled:cursor-default">
                {checkedIn ? 'Checked In ✓' : `📅 +${checkinReward} Coin${checkinReward > 1 ? 's' : ''}`}
              </button>

              {vip ? (
                <span className="pill bg-gold/20 text-gold border border-gold/40">
                  👑 {vipDaysLeft(profile)}d
                </span>
              ) : (
                <Link to="/topup" className="pill bg-gold text-black font-bold">VIP</Link>
              )}

              <Link to="/topup" className="pill bg-gold/15 text-gold font-semibold">
                🪙 {profile?.coins ?? 0}
              </Link>

              {/* Profile Dropdown */}
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setShowProfile((s) => !s)}
                  className="pill bg-white/10 hover:bg-white/20 flex items-center gap-1.5 font-medium"
                >
                  <span>👤</span>
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {user.email?.split('@')[0]}
                  </span>
                </button>

                {showProfile && (
                  <div className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-zinc-900 border border-white/15 shadow-2xl p-4 text-xs space-y-3 z-50">
                    <div className="border-b border-white/10 pb-2.5">
                      <p className="text-gray-400 text-[11px]">Signed in as</p>
                      <p className="font-semibold text-white truncate mt-0.5">{user.email}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {isAdmin && (
                          <span className="px-2 py-0.5 rounded bg-pink/20 text-pink border border-pink/40 text-[10px] font-bold">
                            🛠️ ADMIN
                          </span>
                        )}
                        {vip ? (
                          <span className="px-2 py-0.5 rounded bg-gold/20 text-gold border border-gold/40 text-[10px] font-bold">
                            👑 VIP ({vipDaysLeft(profile)}d left)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-white/10 text-gray-300 text-[10px]">
                            Free Member
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-gray-300">
                      <div className="flex justify-between">
                        <span>🪙 Coins Balance:</span>
                        <span className="font-bold text-gold">{profile?.coins ?? 0}</span>
                      </div>
                      {vip && profile?.vip_expires_at && (
                        <div className="flex justify-between">
                          <span>📅 VIP Expires:</span>
                          <span className="text-white">{fmtDate(profile.vip_expires_at)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>✅ Daily Check-in:</span>
                        <span>{checkedIn ? 'Done' : `+${checkinReward} Coin${checkinReward > 1 ? 's' : ''}`}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                      <Link
                        to="/topup"
                        onClick={() => setShowProfile(false)}
                        className="w-full py-1.5 rounded-lg bg-gold/20 text-gold hover:bg-gold/30 text-center font-semibold"
                      >
                        {vip ? 'Extend VIP / Buy Coins' : 'Upgrade VIP / Buy Coins'}
                      </Link>
                      <button
                        onClick={() => {
                          setShowProfile(false)
                          signOut()
                        }}
                        className="w-full py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 font-semibold"
                      >
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <button onClick={() => openAuth('login')} className="btn-ghost !py-1 !px-3 text-xs">Login</button>
              <button onClick={() => openAuth('signup')} className="btn-red !py-1 !px-3 text-xs">Sign Up</button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
