import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { isActiveVip } from '../lib/utils'

/* ---------------- Toast ---------------- */
const ToastCtx = createContext(null)
export const useToast = () => useContext(ToastCtx)

function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2)
    setItems((l) => [...l, { id, message, type }])
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 3500)
  }, [])
  const toast = useMemo(() => ({
    success: (m) => push(m, 'success'),
    error: (m) => push(m, 'error'),
    info: (m) => push(m, 'info'),
  }), [push])
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-[92vw] max-w-sm pointer-events-none">
        {items.map((t) => (
          <div key={t.id} className={`pointer-events-auto rounded-lg px-4 py-3 text-sm shadow-xl border animate-fade ${
            t.type === 'success' ? 'bg-green-900/90 border-green-600' : t.type === 'error' ? 'bg-red-900/90 border-red-600' : 'bg-card border-white/10'}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------------- Auth ---------------- */
const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authModal, setAuthModal] = useState(null) // 'login' | 'signup' | null
  const [vipClock, setVipClock] = useState(() => Date.now())
  const [language, setLanguageState] = useState(() => {
    try { return localStorage.getItem('hk_language') === 'mm' ? 'mm' : 'en' } catch { return 'en' }
  })
  const setLanguage = useCallback(async (next) => {
    const safe = next === 'mm' ? 'mm' : 'en'
    setLanguageState(safe)
    try { localStorage.setItem('hk_language', safe) } catch {}
    if (user) {
      const { error } = await supabase.auth.updateUser({ data: { language: safe } })
      if (error) console.error('Could not sync language preference:', error)
    }
  }, [user])
  useEffect(() => {
    const saved = user?.user_metadata?.language
    if (saved === 'mm' || saved === 'en') {
      setLanguageState(saved)
      try { localStorage.setItem('hk_language', saved) } catch {}
    }
  }, [user?.id])

  // Re-evaluate VIP status while the app remains open, even if the profile is unchanged.
  useEffect(() => {
    const timer = setInterval(() => setVipClock(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const loadProfile = useCallback(async (uid) => {
    if (!uid) return setProfile(null)
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    setProfile(data || null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user ?? null
      setUser(u)
      await loadProfile(u?.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null
      setUser(u)
      setTimeout(() => loadProfile(u?.id), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const value = useMemo(() => ({
    user, profile, loading,
    vip: isActiveVip(profile),
    language, setLanguage,
    t: (value) => language === 'mm' ? (MYANMAR_TRANSLATIONS[value] || value) : value,
    isAdmin: profile?.is_admin === true,
    refreshProfile: () => loadProfile(user?.id),
    signOut: () => supabase.auth.signOut(),
    authModal, openAuth: (m = 'login') => setAuthModal(m), closeAuth: () => setAuthModal(null),
  }), [user, profile, loading, authModal, loadProfile, vipClock, language, setLanguage])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

/* ---------------- Language ---------------- */
const LanguageCtx = createContext(null)
export const useLanguage = () => useContext(LanguageCtx)

const MYANMAR_TRANSLATIONS = {
  'Home':'ပင်မစာမျက်နှာ','Discover':'ရှာဖွေရန်','Genres':'အမျိုးအစားများ','My List':'ကျွန်ုပ်စာရင်း','Saved':'သိမ်းထားသည်','VIP':'VIP','Admin':'စီမံခန့်ခွဲမှု','Request':'တောင်းဆိုရန်',
  'Search movies, series, genres…':'ရုပ်ရှင်၊ ဇာတ်လမ်းတွဲ၊ အမျိုးအစား ရှာရန်…','Search title or genre':'ခေါင်းစဉ် သို့မဟုတ် အမျိုးအစား ရှာရန်',
  'Signed in as':'အကောင့်ဝင်ထားသူ','Free member':'အခမဲ့အသုံးပြုသူ','Coin balance':'Coin လက်ကျန်','VIP expires':'VIP သက်တမ်းကုန်ဆုံးမည့်ရက်','Daily check-in':'နေ့စဉ်ဝင်ရောက်ဆု','Done':'ပြီးပါပြီ',
  'Extend VIP / Buy coins':'VIP တိုးရန် / Coin ဝယ်ရန်','Upgrade membership':'အဖွဲ့ဝင်အဆင့်မြှင့်ရန်','Checked in today':'ယနေ့ ဝင်ရောက်ပြီးပါပြီ','Claim {n} free coin':'အခမဲ့ {n} Coin ရယူရန်','Admin dashboard':'Admin စီမံခန့်ခွဲမှု','Log out':'အကောင့်ထွက်ရန်','Log in':'အကောင့်ဝင်ရန်','Create account':'အကောင့်ဖွင့်ရန်','Get VIP':'VIP ရယူရန်','coins':'Coin','coin':'Coin',
  'Language':'ဘာသာစကား','English':'အင်္ဂလိပ်','မြန်မာ':'မြန်မာ','Language updated':'ဘာသာစကား ပြောင်းလဲပြီးပါပြီ',
  'NOW SHOWING':'ယခုပြသနေသည်','MOVIE':'ရုပ်ရှင်','SERIES':'ဇာတ်လမ်းတွဲ','1080P AVAILABLE':'1080P ရရှိနိုင်သည်','Watch title':'ကြည့်ရှုရန်','CURATED FOR YOUR NEXT WATCH':'သင့်အတွက် ရွေးချယ်ထားသည်',
  'MEMBERSHIP':'အဖွဲ့ဝင်အစီအစဉ်','Go further with VIP':'VIP ဖြင့် ပိုမိုခံစားလိုက်ပါ','1080p playback on supported titles and an ad-free experience.':'ရရှိနိုင်သော ဇာတ်ကားများကို 1080p ဖြင့် ကြည့်ရှုနိုင်ပြီး ကြော်ငြာမပါဘဲ အသုံးပြုနိုင်သည်။','View plans':'အစီအစဉ်များကြည့်ရန်',
  'Continue watching':'ဆက်လက်ကြည့်ရှုရန်','FIND YOUR NEXT WATCH':'နောက်ထပ်ကြည့်ရှုရန် ရှာပါ','Browse by genre':'အမျိုးအစားအလိုက် ရှာရန်','All genres':'အမျိုးအစားအားလုံး','JUST ADDED':'အသစ်ထည့်သွင်းထားသည်','Latest releases':'နောက်ဆုံးထွက်','POPULAR WITH MEMBERS':'လူကြိုက်များသော','Most watched':'ကြည့်ရှုမှုအများဆုံး','EPISODIC STORIES':'ဇာတ်လမ်းတွဲများ','Search results':'ရှာဖွေမှုရလဒ်များ','Explore the collection':'ဇာတ်ကားများ လေ့လာရန်','All titles':'ဇာတ်ကားအားလုံး','View all':'အားလုံးကြည့်ရန်',
  'THE COLLECTION':'ဇာတ်ကားစုစည်းမှု','Discover Stories.':'ဇာတ်လမ်းများကို ရှာဖွေပါ။','Find your next favourite movie or series in the Hentai Kabar collection.':'Hentai Kabar မှာ သင်နှစ်သက်မယ့် ရုပ်ရှင်နဲ့ ဇာတ်လမ်းတွဲတွေကို ရှာဖွေလိုက်ပါ။','titles':'ဇာတ်ကား','All':'အားလုံး','Movies':'ရုပ်ရှင်','Series':'ဇာတ်လမ်းတွဲ','Clear search ×':'ရှာဖွေမှုဖျက်ရန် ×','Recently Added':'အသစ်ထည့်ထားသည်','Most Watched':'ကြည့်ရှုမှုအများဆုံး','No titles found':'ဇာတ်ကားမတွေ့ပါ','Try another genre or search term.':'အခြားအမျိုးအစား သို့မဟုတ် စာသားဖြင့် ရှာကြည့်ပါ။','Back to Home ↗':'ပင်မစာမျက်နှာသို့ ↗',
  'Explore by mood':'စိတ်ကြိုက်အမျိုးအစားရွေးပါ','Choose a category to explore the library.':'ဇာတ်ကားများရှာဖွေရန် အမျိုးအစားရွေးပါ။','Loading genres…':'အမျိုးအစားများ ဖွင့်နေသည်…','Explore collection →':'ဇာတ်ကားများကြည့်ရန် →','No genres available yet.':'အမျိုးအစား မရှိသေးပါ။',
  '480p Free':'480p အခမဲ့','Unlocking…':'ဖွင့်နေသည်…','Episodes':'အပိုင်းများ','No episodes yet.':'အပိုင်းမရှိသေးပါ။','views':'ကြည့်ရှုမှု','Saved':'သိမ်းပြီး','Save to Watchlist':'စာရင်းထဲသိမ်းရန်','Not enough coins 🪙':'Coin မလုံလောက်ပါ 🪙','Buy Coins':'Coin ဝယ်ရန်',
  'Standard':'ပုံမှန်','Free Access':'အခမဲ့အသုံးပြုခွင့်','Browse movies and series':'ရုပ်ရှင်နှင့် ဇာတ်လမ်းတွဲများ ရှာဖွေရန်','Save your watchlist':'ကြည့်ရန်စာရင်း သိမ်းဆည်းရန်','Advertisements may appear':'ကြော်ငြာများ ပြသနိုင်သည်','Premium membership':'Premium အဖွဲ့ဝင်','VIP Access':'VIP အသုံးပြုခွင့်','CHOOSE YOUR PLAN':'အစီအစဉ်ရွေးချယ်ပါ','VIP Packages':'VIP အစီအစဉ်များ','Coin Bundles':'Coin အထုပ်များ','Complete Your Order':'ငွေပေးချေမှု ပြီးမြောက်ရန်','Select a package, transfer the amount, then upload your receipt.':'အစီအစဉ်ရွေးပြီး ငွေလွှဲကာ ပြေစာတင်ပါ။'
}

/* ---------------- Site settings ---------------- */
const SettingsCtx = createContext({})
export const useSettings = () => useContext(SettingsCtx)

function SettingsProvider({ children }) {
  const [state, setState] = useState({ settings: {}, loaded: false })
  const load = useCallback(async () => {
    const { data } = await supabase.from('site_settings').select('key,value')
    const settings = Object.fromEntries((data || []).map((r) => [r.key, r.value]))
    setState({ settings, loaded: true })
  }, [])
  useEffect(() => { load() }, [load])
  return <SettingsCtx.Provider value={{ ...state, reloadSettings: load }}>{children}</SettingsCtx.Provider>
}

/* ---------------- Watchlist ---------------- */
const WatchCtx = createContext(null)
export const useWatchlist = () => useContext(WatchCtx)

function WatchlistProvider({ children }) {
  const { user, openAuth } = useAuth()
  const toast = useToast()
  const [ids, setIds] = useState(new Set())

  useEffect(() => {
    if (!user) return setIds(new Set())
    supabase.from('watchlist').select('movie_id').then(({ data }) =>
      setIds(new Set((data || []).map((r) => r.movie_id))))
  }, [user])

  const toggle = useCallback(async (movieId) => {
    if (!user) { toast.info('Please login to use your watchlist'); openAuth('login'); return }
    if (ids.has(movieId)) {
      const { error } = await supabase.from('watchlist').delete().eq('movie_id', movieId).eq('user_id', user.id)
      if (error) return toast.error(error.message)
      setIds((s) => { const n = new Set(s); n.delete(movieId); return n })
      toast.info('Removed from watchlist')
    } else {
      const { error } = await supabase.from('watchlist').insert({ user_id: user.id, movie_id: movieId })
      if (error) return toast.error(error.message)
      setIds((s) => new Set(s).add(movieId))
      toast.success('Saved to watchlist')
    }
  }, [user, ids, toast, openAuth])

  return <WatchCtx.Provider value={{ ids, toggle }}>{children}</WatchCtx.Provider>
}

export default function AppProviders({ children }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <SettingsProvider>
          <WatchlistProvider>{children}</WatchlistProvider>
        </SettingsProvider>
      </AuthProvider>
    </ToastProvider>
  )
}
