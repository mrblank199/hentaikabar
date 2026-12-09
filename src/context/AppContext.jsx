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
  const [theme, setThemeState] = useState(() => {
    try { return localStorage.getItem('hk_theme') === 'light' ? 'light' : 'dark' } catch { return 'dark' }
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
  const setTheme = useCallback(async (next) => {
    const safe = next === 'light' ? 'light' : 'dark'
    setThemeState(safe)
    try { localStorage.setItem('hk_theme', safe) } catch {}
    if (user) {
      const { error } = await supabase.auth.updateUser({ data: { theme: safe } })
      if (error) console.error('Could not sync theme preference:', error)
    }
  }, [user])
  useEffect(() => {
    const saved = user?.user_metadata?.language
    if (saved === 'mm' || saved === 'en') {
      setLanguageState(saved)
      try { localStorage.setItem('hk_language', saved) } catch {}
    }
    const savedTheme = user?.user_metadata?.theme
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setThemeState(savedTheme)
      try { localStorage.setItem('hk_theme', savedTheme) } catch {}
    }
  }, [user?.id])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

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
    language, setLanguage, theme, setTheme,
    t: (value) => language === 'mm' ? (MYANMAR_TRANSLATIONS[value] || value) : value,
    isAdmin: profile?.is_admin === true,
    refreshProfile: () => loadProfile(user?.id),
    signOut: () => supabase.auth.signOut(),
    authModal, openAuth: (m = 'login') => setAuthModal(m), closeAuth: () => setAuthModal(null),
  }), [user, profile, loading, authModal, loadProfile, vipClock, language, setLanguage, theme, setTheme])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

/* ---------------- Language ---------------- */
export const useLanguage = () => useContext(AuthCtx)

const MYANMAR_TRANSLATIONS = {
  'Home':'ပင်မစာမျက်နှာ','Discover':'ရှာဖွေရန်','Genres':'အမျိုးအစားများ','My List':'ကျွန်ုပ်စာရင်း','VIP':'VIP','Admin':'စီမံခန့်ခွဲမှု','Request':'တောင်းဆိုရန်',
  'Search movies, series, genres…':'ရုပ်ရှင်၊ ဇာတ်လမ်းတွဲ၊ အမျိုးအစား ရှာရန်…','Search title or genre':'ခေါင်းစဉ် သို့မဟုတ် အမျိုးအစား ရှာရန်',
  'Signed in as':'အကောင့်ဝင်ထားသူ','Free member':'အခမဲ့အသုံးပြုသူ','Coin balance':'Coin လက်ကျန်','VIP expires':'VIP သက်တမ်းကုန်ဆုံးမည့်ရက်','Daily check-in':'နေ့စဉ်ဝင်ရောက်ဆု','Done':'ပြီးပါပြီ',
  'Extend VIP / Buy coins':'VIP တိုးရန် / Coin ဝယ်ရန်','Upgrade membership':'အဖွဲ့ဝင်အဆင့်မြှင့်ရန်','Checked in today':'ယနေ့ ဝင်ရောက်ပြီးပါပြီ','Claim {n} free coin':'အခမဲ့ {n} Coin ရယူရန်','Admin dashboard':'Admin စီမံခန့်ခွဲမှု','Log out':'အကောင့်ထွက်ရန်','Log in':'အကောင့်ဝင်ရန်','Create account':'အကောင့်ဖွင့်ရန်','Get VIP':'VIP ရယူရန်','coins':'Coin','coin':'Coin',
  'Language':'ဘာသာစကား','English':'အင်္ဂလိပ်','မြန်မာ':'မြန်မာ','Language updated':'ဘာသာစကား ပြောင်းလဲပြီးပါပြီ','Settings':'ဆက်တင်များ','Appearance':'အသွင်အပြင်','Light':'အလင်းရောင်','Dark':'အမှောင်',
  'NOW SHOWING':'ယခုပြသနေသည်','MOVIE':'ရုပ်ရှင်','SERIES':'ဇာတ်လမ်းတွဲ','1080P AVAILABLE':'1080P ရရှိနိုင်သည်','Watch title':'ကြည့်ရှုရန်','CURATED FOR YOUR NEXT WATCH':'သင့်အတွက် ရွေးချယ်ထားသည်',
  'MEMBERSHIP':'အဖွဲ့ဝင်အစီအစဉ်','Go further with VIP':'VIP ဖြင့် ပိုမိုခံစားလိုက်ပါ','1080p playback on supported titles and an ad-free experience.':'ရရှိနိုင်သော ဇာတ်ကားများကို 1080p ဖြင့် ကြည့်ရှုနိုင်ပြီး ကြော်ငြာမပါဘဲ အသုံးပြုနိုင်သည်။','View plans':'အစီအစဉ်များကြည့်ရန်',
  'Continue watching':'ဆက်လက်ကြည့်ရှုရန်','FIND YOUR NEXT WATCH':'နောက်ထပ်ကြည့်ရှုရန် ရှာပါ','Browse by genre':'အမျိုးအစားအလိုက် ရှာရန်','All genres':'အမျိုးအစားအားလုံး','JUST ADDED':'အသစ်ထည့်သွင်းထားသည်','Latest releases':'နောက်ဆုံးထွက်','POPULAR WITH MEMBERS':'လူကြိုက်များသော','Most watched':'ကြည့်ရှုမှုအများဆုံး','EPISODIC STORIES':'ဇာတ်လမ်းတွဲများ','Search results':'ရှာဖွေမှုရလဒ်များ','Explore the collection':'ဇာတ်ကားများ လေ့လာရန်','All titles':'ဇာတ်ကားအားလုံး','View all':'အားလုံးကြည့်ရန်',
  'THE COLLECTION':'ဇာတ်ကားစုစည်းမှု','Discover Stories.':'ဇာတ်လမ်းများကို ရှာဖွေပါ။','Find your next favourite movie or series in the Hentai Kabar collection.':'Hentai Kabar မှာ သင်နှစ်သက်မယ့် ရုပ်ရှင်နဲ့ ဇာတ်လမ်းတွဲတွေကို ရှာဖွေလိုက်ပါ။','titles':'ဇာတ်ကား','All':'အားလုံး','Movies':'ရုပ်ရှင်','Series':'ဇာတ်လမ်းတွဲ','Clear search ×':'ရှာဖွေမှုဖျက်ရန် ×','Recently Added':'အသစ်ထည့်ထားသည်','Most Watched':'ကြည့်ရှုမှုအများဆုံး','No titles found':'ဇာတ်ကားမတွေ့ပါ','Try another genre or search term.':'အခြားအမျိုးအစား သို့မဟုတ် စာသားဖြင့် ရှာကြည့်ပါ။','Back to Home ↗':'ပင်မစာမျက်နှာသို့ ↗',
  'Explore by mood':'စိတ်ကြိုက်အမျိုးအစားရွေးပါ','Choose a category to explore the library.':'ဇာတ်ကားများရှာဖွေရန် အမျိုးအစားရွေးပါ။','Loading genres…':'အမျိုးအစားများ ဖွင့်နေသည်…','Explore collection →':'ဇာတ်ကားများကြည့်ရန် →','No genres available yet.':'အမျိုးအစား မရှိသေးပါ။',
  '480p Free':'480p အခမဲ့','Unlocking…':'ဖွင့်နေသည်…','Episodes':'အပိုင်းများ','No episodes yet.':'အပိုင်းမရှိသေးပါ။','views':'ကြည့်ရှုမှု','Saved':'သိမ်းထားသည်','Save to Watchlist':'စာရင်းထဲသိမ်းရန်','Not enough coins 🪙':'Coin မလုံလောက်ပါ 🪙','Buy Coins':'Coin ဝယ်ရန်',
  'Standard':'ပုံမှန်','Free Access':'အခမဲ့အသုံးပြုခွင့်','Browse movies and series':'ရုပ်ရှင်နှင့် ဇာတ်လမ်းတွဲများ ရှာဖွေရန်','Save your watchlist':'ကြည့်ရန်စာရင်း သိမ်းဆည်းရန်','Advertisements may appear':'ကြော်ငြာများ ပြသနိုင်သည်','Premium membership':'Premium အဖွဲ့ဝင်','VIP Access':'VIP အသုံးပြုခွင့်','CHOOSE YOUR PLAN':'အစီအစဉ်ရွေးချယ်ပါ','VIP Packages':'VIP အစီအစဉ်များ','Coin Bundles':'Coin အထုပ်များ','Complete Your Order':'ငွေပေးချေမှု ပြီးမြောက်ရန်','Select a package, transfer the amount, then upload your receipt.':'အစီအစဉ်ရွေးပြီး ငွေလွှဲကာ ပြေစာတင်ပါ။',
  'THE PREMIUM EXPERIENCE':'Premium အတွေ့အကြုံ','Unlock the VIP Experience.':'VIP အတွေ့အကြုံကို ရယူလိုက်ပါ။','Enjoy high-definition streaming and a cleaner viewing experience with Hentai Kabar VIP.':'Hentai Kabar VIP ဖြင့် အရည်အသွေးမြင့် ဗီဒီယိုများကို ကြော်ငြာမပါဘဲ ကြည့်ရှုခံစားပါ။','Your VIP membership is active':'သင်၏ VIP အဖွဲ့ဝင်မှု အသက်ဝင်နေပါသည်','Standard 480p streaming':'ပုံမှန် 480p ကြည့်ရှုမှု','Premium member badge':'Premium အဖွဲ့ဝင်တံဆိပ်','Priority viewing experience':'ဦးစားပေးကြည့်ရှုခွင့်','BEST VALUE':'တန်ဖိုးအကောင်းဆုံး','Selected':'ရွေးချယ်ပြီး','Select package':'အစီအစဉ်ရွေးရန်','7 Days VIP':'VIP ၇ ရက်','30 Days VIP':'VIP ရက် ၃၀','20 Coins':'Coin ၂၀','50 Coins':'Coin ၅၀','100 Coins':'Coin ၁၀၀','SECURE MANUAL PAYMENT':'လုံခြုံသော ငွေပေးချေမှု','Wave Money':'Wave Money','Payment info not set yet.':'ငွေပေးချေမှု အချက်အလက် မသတ်မှတ်ရသေးပါ။','Upload payment receipt (max 5MB)':'ငွေလွှဲပြေစာတင်ရန် (အများဆုံး 5MB)','Submitting…':'တင်သွင်းနေသည်…','Select a package first':'အစီအစဉ်အရင်ရွေးပါ','Please login before submitting your order.':'အော်ဒါမတင်မီ အကောင့်ဝင်ပါ။','Pending Top-Ups':'စစ်ဆေးရန် ကျန်ရှိသော ငွေဖြည့်မှုများ','Date':'ရက်စွဲ','Package':'အစီအစဉ်','Price':'စျေးနှုန်း','Status':'အခြေအနေ','Copy':'ကူးယူရန်','Upload your payment receipt':'ငွေလွှဲပြေစာ တင်ပါ','Image must be under 5MB':'ပုံဖိုင်သည် 5MB အောက် ဖြစ်ရပါမည်။','Submitted! Admin will review shortly.':'တင်သွင်းပြီးပါပြီ။ Admin မှ မကြာမီ စစ်ဆေးပေးပါမည်။','Community requests':'အသိုင်းအဝိုင်း တောင်းဆိုချက်များ','Suggest what we should add next':'နောက်ထပ် ထည့်သွင်းစေလိုသည်ကို အကြံပြုပါ','Sign in to send a movie or series request and track its status.':'ရုပ်ရှင် သို့မဟုတ် ဇာတ်လမ်းတွဲ တောင်းဆိုရန် အကောင့်ဝင်ပါ။','Sign in to continue':'ဆက်လုပ်ရန် အကောင့်ဝင်ပါ','Your watchlist starts here':'သင့်ကြည့်ရန်စာရင်းကို ဒီမှာစတင်ပါ','Request a title':'ဇာတ်ကားတောင်းဆိုရန်','Can’t find what you want to watch? Send us a request and we’ll review it.':'ကြည့်ချင်တဲ့ ဇာတ်ကားမတွေ့ဘူးလား။ တောင်းဆိုချက်ပေးပို့နိုင်ပါတယ်။','Tell us what to add':'ထည့်သွင်းစေလိုသည်ကို ပြောပြပါ','Share the title and any helpful details':'ခေါင်းစဉ်နှင့် အချက်အလက်များ ဖြည့်ပါ','MEMBER REQUEST':'အဖွဲ့ဝင်တောင်းဆိုချက်','Movie or series title':'ရုပ်ရှင် သို့မဟုတ် ဇာတ်လမ်းတွဲ ခေါင်းစဉ်','Enter the exact title…':'ခေါင်းစဉ်အတိအကျ ရိုက်ထည့်ပါ…','Additional details':'ထပ်ဆောင်းအချက်အလက်','Optional':'မဖြစ်မနေ မဟုတ်ပါ','Release year, language, season, or a reference link…':'ထွက်ရှိသည့်နှစ်၊ ဘာသာစကား၊ Season သို့မဟုတ် Link…','You’ve reached the 3-request limit.':'တောင်းဆိုချက် ၃ ခု ကန့်သတ်ချက် ပြည့်သွားပါပြီ။','Up to 3 pending requests at a time.':'တစ်ကြိမ်လျှင် စောင့်ဆိုင်းနေသော တောင်းဆိုချက် ၃ ခုအထိ။','Sending…':'ပေးပို့နေသည်…','Send request →':'တောင်းဆိုချက် ပေးပို့ရန် →','Your pending requests':'သင့်စောင့်ဆိုင်းနေသော တောင်းဆိုချက်များ','Requests waiting for review':'စစ်ဆေးရန် စောင့်ဆိုင်းနေသော တောင်းဆိုချက်များ','Refresh':'ပြန်လည်ဖွင့်ရန်','Loading requests…':'တောင်းဆိုချက်များ ဖွင့်နေသည်…','Couldn’t load requests':'တောင်းဆိုချက်များ ဖွင့်မရပါ','Try again':'ထပ်ကြိုးစားရန်','No pending requests yet':'တောင်းဆိုချက် မရှိသေးပါ','Your submitted titles will appear here while they’re being reviewed.':'စစ်ဆေးနေသော တောင်းဆိုထားသည့် ဇာတ်ကားများ ဒီမှာပေါ်လာပါမည်။',
  'Loading your account…':'အကောင့်ဖွင့်နေသည်…','Account menu':'အကောင့်မီနူး','results':'ရလဒ်များ','No titles in this genre yet.':'ဤအမျိုးအစားတွင် ဇာတ်ကားမရှိသေးပါ။','No titles available yet.':'ဇာတ်ကားမရှိသေးပါ။','Could not load titles. Please refresh and try again.':'ဇာတ်ကားများ ဖွင့်မရပါ။ ပြန်လည်ဖွင့်ကြည့်ပါ။','No matching titles. Try a different search or genre.':'ကိုက်ညီသော ဇာတ်ကားမတွေ့ပါ။ အခြားစာသားဖြင့် ရှာကြည့်ပါ။','All titles':'ဇာတ်ကားအားလုံး','Account':'အကောင့်','Already checked in today':'ယနေ့ ဝင်ရောက်ဆု ရယူပြီးပါပြီ','Come back tomorrow':'မနက်ဖြန် ပြန်လာခဲ့ပါ','Log in to see your watchlist.':'သိမ်းထားသောစာရင်းကို ကြည့်ရန် အကောင့်ဝင်ပါ။','Nothing saved yet.':'ဘာမှ မသိမ်းရသေးပါ။','Login':'အကောင့်ဝင်ရန်','Create Account':'အကောင့်ဖွင့်ရန်','Welcome Back':'ပြန်လည်ကြိုဆိုပါတယ်','Email':'အီးမေးလ်','Password (min 6)':'စကားဝှက် (အနည်းဆုံး ၆ လုံး)','Sign Up':'အကောင့်ဖွင့်ရန်','Already have an account?':'အကောင့်ရှိပြီးသားလား။','New here?':'အသစ်အသုံးပြုသူလား။','Could not load your requests.':'သင့်တောင်းဆိုချက်များ ဖွင့်မရပါ။'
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
