import { useState } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useToast } from '../context/AppContext'
import { fmtDate, todayYangon, vipDaysLeft } from '../lib/utils'

export default function Navbar() {
  const { user, profile, vip, openAuth, signOut, refreshProfile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [showExp, setShowExp] = useState(false)
  const [busy, setBusy] = useState(false)
  const q = location.pathname === '/' ? params.get('q') || '' : ''
  const checkedIn = profile?.last_checkin_date === todayYangon()

  const onSearch = (v) => {
    if (location.pathname !== '/') navigate(v ? `/?q=${encodeURIComponent(v)}` : '/')
    else setParams(v ? { q: v } : {}, { replace: true })
  }

  const checkin = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('daily_checkin')
    setBusy(false)
    if (error) toast.error(error.message.includes('ALREADY') ? 'Already checked in today' : error.message)
    else toast.success('+1 Coin! See you tomorrow')
    refreshProfile()
  }

  return (
    <header className="sticky top-0 z-50 bg-black/75 backdrop-blur-md border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link to="/" className="text-xl font-extrabold tracking-tight">
          <span className="text-pink">Hentai</span> Kabar
        </Link>

        <div className="order-3 md:order-none w-full md:w-auto md:flex-1 md:max-w-md">
          <input value={q} onChange={(e) => onSearch(e.target.value)} placeholder="🔍 Search title or genre…"
            className="w-full rounded-full bg-white/10 px-4 py-1.5 text-sm outline-none focus:ring-1 focus:ring-pink placeholder-gray-400" />
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs">
          {user ? (
            <>
              <button onClick={checkin} disabled={checkedIn || busy}
                className="pill bg-white/10 hover:bg-white/20 disabled:opacity-60 disabled:cursor-default">
                {checkedIn ? 'Checked In ✓' : '📅 +1 Coin'}
              </button>
              {vip ? (
                <button className="pill bg-gold/20 text-gold border border-gold/40 relative"
                  title={`Expires ${fmtDate(profile.vip_expires_at)}`}
                  onClick={() => setShowExp((s) => !s)} onMouseEnter={() => setShowExp(true)} onMouseLeave={() => setShowExp(false)}>
                  👑 VIP • {vipDaysLeft(profile)}d left
                  {showExp && (
                    <span className="absolute right-0 top-full mt-2 whitespace-nowrap rounded bg-card border border-gold/40 px-3 py-1 text-white">
                      Expires: {fmtDate(profile.vip_expires_at)}
                    </span>
                  )}
                </button>
              ) : (
                <Link to="/topup" className="pill bg-gold text-black font-bold">Upgrade VIP</Link>
              )}
              <Link to="/topup" className="pill bg-gold/15 text-gold font-semibold">🪙 {profile?.coins ?? 0}</Link>
              <button onClick={signOut} className="pill bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30">
                Logout
              </button>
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
