import { useEffect } from 'react'
import { useAuth, useSettings } from '../context/AppContext'

const KEY = 'sf_popad_last'
const INTERVAL = 10 * 60 * 1000

export default function PopUpAd() {
  const { vip, loading } = useAuth()
  const { settings, loaded } = useSettings()
  const url = (settings.popup_ad_url || '').trim()

  useEffect(() => {
    if (loading || !loaded || vip || !/^https:\/\//i.test(url)) return
    const last = Number(localStorage.getItem(KEY) || 0)
    if (Date.now() - last < INTERVAL) return
    localStorage.setItem(KEY, String(Date.now()))
    const s = document.createElement('script')
    s.src = url
    s.async = true
    s.dataset.sfAd = '1'
    document.body.appendChild(s)
    return () => s.remove()
  }, [loading, loaded, vip, url])

  return null
}
