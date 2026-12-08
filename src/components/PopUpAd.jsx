import { useEffect, useRef } from 'react'
import { useAuth, useSettings } from '../context/AppContext'

const KEY = 'sf_popad_last'
const INTERVAL = 10 * 60 * 1000

export default function PopUpAd() {
  const { vip, loading } = useAuth()
  const { settings, loaded } = useSettings()
  const url = (settings.popup_ad_url || '').trim()
  const injectedRef = useRef(false)

  useEffect(() => {
    // VIP ဖြစ်သွားရင် ကြော်ငြာ Script ကြိုဝင်ထားမိပါက Listener ပါ ပျောက်အောင် ရှင်းထုတ်မည်
    if (vip) {
      window.ad_idzone = null
      document.querySelectorAll('script[data-sf-ad="1"]').forEach((el) => el.remove())
      if (injectedRef.current) {
        injectedRef.current = false
        window.location.reload()
      }
      return
    }

    if (loading || !loaded || !/^https:\/\//i.test(url)) return

    const last = Number(localStorage.getItem(KEY) || 0)
    if (Date.now() - last < INTERVAL) return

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

    // Script အမှန်တကယ် Load ဖြစ်မှသာ 10 မိနစ် Timer စမှတ်မည်
    s.onload = () => {
      injectedRef.current = true
      localStorage.setItem(KEY, String(Date.now()))
    }

    s.onerror = () => {
      if (s.parentNode) s.remove()
    }

    document.body.appendChild(s)

    return () => {
      if (s.parentNode) s.remove()
    }
  }, [loading, loaded, vip, url])

  return null
}
