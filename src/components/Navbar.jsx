import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useSettings, useToast, useLanguage } from '../context/AppContext'
import { fmtDate, todayYangon, vipDaysLeft } from '../lib/utils'

export default function Navbar() {
  const { user, profile, vip, isAdmin, openAuth, signOut, refreshProfile } = useAuth()
  const { settings } = useSettings()
  const { language, setLanguage, t } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [showProfile, setShowProfile] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [busy, setBusy] = useState(false)
  const menuRef = useRef(null)
  const q = params.get('q') || ''
  const checkedIn = profile?.last_checkin_date === todayYangon()
  const checkinReward = Number(settings?.checkin_coins) || 1

  useEffect(() => {
    const close = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setShowProfile(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
    }
  }, [])

  const onSearch = (value) => {
    const next = value ? `/browse?q=${encodeURIComponent(value)}` : '/browse'
    if (location.pathname !== '/browse') navigate(next)
    else setParams(value ? { q: value } : {}, { replace: true })
  }

  const checkin = async () => {
    if (busy || checkedIn) return
    setBusy(true)
    const { data, error } = await supabase.rpc('daily_checkin')
    setBusy(false)
    if (error) toast.error(error.message.includes('ALREADY') ? 'Already checked in today' : error.message)
    else toast.success(`+${data ?? checkinReward} Coin · Come back tomorrow`)
    await refreshProfile()
  }

  const navClass = (path) => location.pathname === path ? 'premium-nav-link is-active' : 'premium-nav-link'

  return (
    <header className="premium-header sticky top-0 z-50">
      <div className="site-header-inner mx-auto max-w-[1440px] px-4 py-3 sm:px-6 md:px-8">
        <Link to="/" className="site-brand" aria-label="Hentai Kabar home"><span><b>Hentai</b> Kabar</span></Link>
        <nav className="site-desktop-nav hidden lg:flex items-center gap-1" aria-label="Main navigation">
          <Link to="/" className={navClass('/')}>{t('Home')}</Link>
          <Link to="/browse" className={navClass('/browse')}>{t('Discover')}</Link>
          <Link to="/genres" className={navClass('/genres')}>{t('Genres')}</Link>
          <Link to="/watchlist" className={navClass('/watchlist')}>{t('My List')}</Link>
        </nav>
        <div className="site-search min-w-0 w-full md:flex-1 md:max-w-md">
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true">⌕</span>
            <input value={q} onChange={(event) => onSearch(event.target.value)} placeholder={t("Search movies, series, genres…")} aria-label={t("Search title or genre")} className="site-search-input w-full rounded-full border border-white/10 bg-white/[.055] pl-10 pr-4 py-2.5 text-sm outline-none transition focus:border-pink/50 focus:bg-white/[.08] placeholder-gray-500" />
          </div>
        </div>
        <div className="site-account ml-auto flex items-center gap-1.5 sm:gap-2 text-xs">
          {user ? <>
            <button onClick={checkin} disabled={checkedIn || busy} className="header-action checkin-action disabled:opacity-60">{checkedIn ? t('Checked in today') : `+${checkinReward} coin`}</button>
            {vip ? <span className="header-action vip-status">VIP · {vipDaysLeft(profile)}d</span> : <Link to="/topup" className="header-action vip-cta">{t('Get VIP')}</Link>}
            <Link to="/topup" className="header-action coin-status">{profile?.coins ?? 0} coins</Link>
            <div className="relative" ref={menuRef}>
              <button onClick={() => { setShowProfile((value) => !value); setShowSettings(false) }} className="header-action profile-trigger" aria-expanded={showProfile} aria-label={t('Account menu')}>
                <span className="profile-avatar">{user.email?.slice(0, 1).toUpperCase()}</span><span className="hidden sm:inline max-w-[100px] truncate">{user.email?.split('@')[0]}</span><span className="text-[9px] text-white/40">⌄</span>
              </button>
              {showProfile && <div className="profile-menu absolute right-0 top-full mt-3 w-72 max-h-[min(78vh,620px)] overflow-y-auto rounded-2xl border border-white/10 p-4 text-xs shadow-2xl z-50 animate-fade">
                <div className="border-b border-white/10 pb-3"><p className="text-[10px] uppercase tracking-widest text-gray-500">{t('Signed in as')}</p><p className="mt-1 truncate font-bold text-white">{user.email}</p><div className="mt-2 flex flex-wrap gap-1.5">
                  {isAdmin && <span className="rounded-full border border-pink/30 bg-pink/10 px-2 py-1 text-[9px] font-bold text-pink">ADMIN</span>}
                  <span className={vip ? 'rounded-full border border-gold/30 bg-gold/10 px-2 py-1 text-[9px] font-bold text-gold' : 'rounded-full bg-white/10 px-2 py-1 text-[9px] text-gray-300'}>{vip ? `VIP · ${vipDaysLeft(profile)}d left` : t('Free member')}</span>
                </div></div>
                <div className="border-b border-white/10 py-3">
                  <button type="button" onClick={() => setShowSettings((value) => !value)} className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[.045] px-3 py-3 text-left font-bold text-white transition hover:bg-white/[.08]" aria-expanded={showSettings}>
                    <span className="flex items-center gap-2"><span aria-hidden="true">⚙</span>{t('Settings')}</span>
                    <span className="text-gray-400">{showSettings ? '−' : '＋'}</span>
                  </button>
                  {showSettings && <div className="mt-3 space-y-4 rounded-xl border border-white/10 bg-black/10 p-3">
                    <section>
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-gray-500">{t('Language')}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={async () => { await setLanguage('en'); toast.success('Language updated'); }} className={`rounded-lg border px-3 py-2.5 font-bold transition ${language === 'en' ? 'border-pink bg-pink/15 text-white' : 'border-white/10 bg-white/[.04] text-gray-400'}`}>English · EN</button>
                        <button type="button" onClick={async () => { await setLanguage('mm'); toast.success('ဘာသာစကား ပြောင်းလဲပြီးပါပြီ'); }} className={`rounded-lg border px-3 py-2.5 font-bold transition ${language === 'mm' ? 'border-pink bg-pink/15 text-white' : 'border-white/10 bg-white/[.04] text-gray-400'}`}>မြန်မာ · MM</button>
                      </div>
                    </section>
                    <section className="border-t border-white/10 pt-3">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-gray-500">{language === 'mm' ? 'ဥပဒေနှင့် ကိုယ်ရေးလုံခြုံမှု' : 'LEGAL & PRIVACY'}</p>
                      <div className="grid gap-2">
                        <Link to="/terms" onClick={() => setShowProfile(false)} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[.04] px-3 py-2.5 text-left font-semibold text-gray-200 hover:bg-white/[.08]">
                          <span>{language === 'mm' ? 'အသုံးပြုမှု စည်းမျဉ်းများ' : 'Terms of Service'}</span><span aria-hidden="true">›</span>
                        </Link>
                        <Link to="/privacy" onClick={() => setShowProfile(false)} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[.04] px-3 py-2.5 text-left font-semibold text-gray-200 hover:bg-white/[.08]">
                          <span>{language === 'mm' ? 'ကိုယ်ရေးအချက်အလက် မူဝါဒ' : 'Privacy Policy'}</span><span aria-hidden="true">›</span>
                        </Link>
                      </div>
                    </section>
                  </div>}
                </div>
                <div className="space-y-2 py-3 text-gray-300">
                  <div className="flex justify-between"><span>{t('Coin balance')}</span><b className="text-gold">{profile?.coins ?? 0}</b></div>
                  {vip && profile?.vip_expires_at && <div className="flex justify-between"><span>{t('VIP expires')}</span><b className="text-white">{fmtDate(profile.vip_expires_at)}</b></div>}
                  <div className="flex justify-between"><span>{t('Daily check-in')}</span><b>{checkedIn ? t('Done') : `+${checkinReward} coin`}</b></div>
                </div>
                <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
                  <Link to="/topup" onClick={() => setShowProfile(false)} className="profile-menu-primary">{vip ? t('Extend VIP / Buy coins') : t('Upgrade membership')}</Link>
                  <button onClick={() => { setShowProfile(false); checkin() }} disabled={checkedIn || busy} className="rounded-xl border border-white/10 bg-white/[.06] px-3 py-2.5 text-center font-bold text-white disabled:opacity-50">{checkedIn ? 'Checked in today' : `Claim ${checkinReward} free coin`}</button>
                  {isAdmin && <Link to="/admin" onClick={() => setShowProfile(false)} className="rounded-xl border border-white/10 bg-white/[.06] px-3 py-2.5 text-center font-bold text-white">{t('Admin dashboard')}</Link>}
                  <button onClick={() => { setShowProfile(false); signOut() }} className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-red-300">{t('Log out')}</button>
                </div>
              </div>}
            </div>
          </> : <>
            <button onClick={() => openAuth('login')} className="header-action login-action">{t('Log in')}</button>
            <button onClick={() => openAuth('signup')} className="header-action signup-action">{t('Create account')}</button>
          </>}
        </div>
      </div>
    </header>
  )
}
