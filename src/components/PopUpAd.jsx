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

    if (url.includes('pemsrv.com') || url.includes('exoclick')) {
      window.ad_idzone = '6125788'
      window.ad_popup_fallback = false
      window.ad_popup_force = false
      window.ad_chrome_enabled = true
      window.ad_new_tab = false
      window.ad_frequency_period = 60
      window.ad_frequency_count = 1
      window.ad_trigger_method = 3
      window.ad_trigger_delay = 0
      window.ad_capping_enabled = true
    }

    const s = document.createElement('script')
    s.src = url
    s.async = true
    s.dataset.sfAd = '1'
    document.body.appendChild(s)

    return () => {
      if (s.parentNode) s.remove()
    }
  }, [loading, loaded, vip, url])

  return null
}
