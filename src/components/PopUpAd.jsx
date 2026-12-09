import { useEffect, useState } from 'react'
import { useAuth, useSettings } from '../context/AppContext'

const KEY = 'sf_popad_last'
const INTERVAL = 10 * 60 * 1000
const INITIAL_DELAY = 30 * 1000

export default function PopUpAd() {
  const { vip, loading, user, profile } = useAuth()
  const { settings, loaded } = useSettings()
  const [open, setOpen] = useState(false)
  const url = (settings.popup_ad_url || '').trim()
  const isCheckingVip = loading || Boolean(user && !profile)

  useEffect(() => {
    setOpen(false)

    if (isCheckingVip || vip || !loaded || !/^https:\/\//i.test(url)) return

    let lastShown = 0
    try {
      lastShown = Number(localStorage.getItem(KEY) || 0)
    } catch {
      // Storage may be unavailable; the popup still works for this page view.
    }

    if (Date.now() - lastShown < INTERVAL) return

    const timer = window.setTimeout(() => {
      if (vip) return
      setOpen(true)
      try {
        localStorage.setItem(KEY, String(Date.now()))
      } catch {
        // Do not block the ad when browser storage is disabled.
      }
    }, INITIAL_DELAY)

    return () => window.clearTimeout(timer)
  }, [isCheckingVip, loaded, vip, url])

  if (isCheckingVip || vip || !open || !/^https:\/\//i.test(url)) return null

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4"
      role="presentation"
      onClick={() => setOpen(false)}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sponsor-popup-title"
        className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#151520] p-5 text-center shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close advertisement"
          className="absolute right-3 top-3 rounded-full px-2 py-1 text-xl text-gray-400 hover:bg-white/10 hover:text-white"
        >
          ×
        </button>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-gray-500">
          Sponsored
        </p>
        <h2 id="sponsor-popup-title" className="mb-2 pr-5 text-lg font-bold text-white">
          Advertisement
        </h2>
        <p className="mb-5 text-sm text-gray-400">
          Support Hentai Kabar by visiting our sponsor.
        </p>
        <a
          href={url}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={() => setOpen(false)}
          className="block rounded-xl bg-pink px-4 py-3 text-sm font-bold text-white"
        >
          Visit Sponsor ↗
        </a>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mt-3 w-full rounded-xl px-4 py-2 text-sm text-gray-400 hover:bg-white/5"
        >
          Close
        </button>
      </section>
    </div>
  )
}
