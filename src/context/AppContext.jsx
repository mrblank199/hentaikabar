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
    isAdmin: profile?.is_admin === true,
    refreshProfile: () => loadProfile(user?.id),
    signOut: () => supabase.auth.signOut(),
    authModal, openAuth: (m = 'login') => setAuthModal(m), closeAuth: () => setAuthModal(null),
  }), [user, profile, loading, authModal, loadProfile, vipClock])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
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
