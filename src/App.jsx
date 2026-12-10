import { lazy, Suspense, useEffect } from 'react'
import RequestPage from './pages/RequestPage'
import LegalPage from './pages/LegalPage'
import { Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import BottomNav from './components/BottomNav'
import Marquee from './components/Marquee'
import TelegramButton from './components/TelegramButton'
import AuthModal from './components/AuthModal'
import PopUpAd from './components/PopUpAd'
import Home from './pages/Home'
import Browse from './pages/Browse'
import Genres from './pages/Genres'
import { useAuth } from './context/AppContext'
import WatchErrorBoundary from './components/WatchErrorBoundary'

const Watch = lazy(() => import('./pages/Watch'))
const Watchlist = lazy(() => import('./pages/Watchlist'))
const TopUp = lazy(() => import('./pages/TopUp'))
const Admin = lazy(() => import('./pages/Admin'))

function AdminRoute({ children }) {
  const { loading, profile } = useAuth()
  if (loading) return <div className="p-10 text-center text-gray-400">Loading…</div>
  if (profile?.is_admin !== true) return <Navigate to="/" replace />
  return children
}

export default function App() {
  useEffect(() => {
    const preventContextMenu = (event) => {
      event.preventDefault()
    }

    const preventDevToolsShortcuts = (event) => {
      const key = event.key.toLowerCase()
      const isF12 = key === 'f12'
      const isCtrlShiftShortcut =
        event.ctrlKey && event.shiftKey && ['i', 'j', 'c'].includes(key)
      const isMacOptionShortcut =
        event.metaKey && event.altKey && ['i', 'j', 'c', 'u'].includes(key)
      const isCtrlU = event.ctrlKey && key === 'u'

      if (isF12 || isCtrlShiftShortcut || isMacOptionShortcut || isCtrlU) {
        event.preventDefault()
        event.stopPropagation()
      }
    }

    document.addEventListener('contextmenu', preventContextMenu)
    document.addEventListener('keydown', preventDevToolsShortcuts)

    return () => {
      document.removeEventListener('contextmenu', preventContextMenu)
      document.removeEventListener('keydown', preventDevToolsShortcuts)
    }
  }, [])

  return <div className="min-h-screen bg-bg pb-24 md:pb-8">
    <Navbar /><Marquee />
    <Suspense fallback={<div className="p-10 text-center text-gray-400">Loading…</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/browse" element={<Browse />} />
        <Route path="/genres" element={<Genres />} />
        <Route path="/watch/:id" element={<WatchErrorBoundary><Watch /></WatchErrorBoundary>} />
        <Route path="/watchlist" element={<Watchlist />} />
        <Route path="/request" element={<RequestPage />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/topup" element={<TopUp />} />
        <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    <PopUpAd />
    <BottomNav /><TelegramButton />
    <AuthModal />
  </div>
}
