import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import BottomNav from './components/BottomNav'
import Marquee from './components/Marquee'
import PopUpAd from './components/PopUpAd'
import TelegramButton from './components/TelegramButton'
import AuthModal from './components/AuthModal'
import Home from './pages/Home'
import Browse from './pages/Browse'
import Genres from './pages/Genres'
import { useAuth } from './context/AppContext'

const Watch = lazy(() => import('./pages/Watch'))
const Watchlist = lazy(() => import('./pages/Watchlist'))
const RequestPage = lazy(() => import('./pages/RequestPage'))
const TopUp = lazy(() => import('./pages/TopUp'))
const Admin = lazy(() => import('./pages/Admin'))

function AdminRoute({ children }) {
  const { loading, profile } = useAuth()
  if (loading) return <div className="p-10 text-center text-gray-400">Loading…</div>
  if (profile?.is_admin !== true) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { vip, loading, user, profile } = useAuth()
  const isCheckingVip = loading || Boolean(user && !profile)
  return <div className="min-h-screen bg-bg pb-24 md:pb-8">
    <Navbar /><Marquee />
    <Suspense fallback={<div className="p-10 text-center text-gray-400">Loading…</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/browse" element={<Browse />} />
        <Route path="/genres" element={<Genres />} />
        <Route path="/watch/:id" element={<Watch />} />
        <Route path="/watchlist" element={<Watchlist />} />
        <Route path="/request" element={<RequestPage />} />
        <Route path="/topup" element={<TopUp />} />
        <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    <BottomNav /><TelegramButton />
    {!isCheckingVip && !vip && <PopUpAd isVip={vip} loading={isCheckingVip} />}
    <AuthModal />
  </div>
}
