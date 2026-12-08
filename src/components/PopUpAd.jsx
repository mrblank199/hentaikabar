import { useEffect, useRef } from 'react'
import { useAuth, useSettings } from '../context/AppContext'

const KEY = 'sf_popad_last'
const INTERVAL = 10 * 60 * 1000

// VPN ပိတ်ထားလို့ ExoClick Script Block ခံရရင် အစားထိုးပွင့်မည့် Adsterra Direct Link (Smartlink) ရှိရင် ဒီမှာထည့်ပါ
const FALLBACK_DIRECT_LINK = ''

export default function PopUpAd() {
  const { vip, loading, user, profile } = useAuth()
  const { settings, loaded } = useSettings()
  const url = (settings.popup_ad_url || '').trim()
  const injectedRef = useRef(false)
  const isCheckingVip = loading || Boolean(user && !profile)

  useEffect(() => {
    // 1. VIP ဖြစ်သွားရင် ကြော်ငြာ Script ကြိုဝင်ထားမိပါက Listener ပါ ပျောက်အောင် ရှင်းထုတ်မည်
    if (vip) {
      window.ad_idzone = null
      document.querySelectorAll('script[data-sf-ad="1"]').forEach((el) => el.remove())
      if (injectedRef.current) {
        injectedRef.current = false
        window.location.reload()
      }
      return
    }

    if (isCheckingVip || !loaded || !/^https:\/\//i.test(url)) return

    const last = Number(localStorage.getItem(KEY) || 0)
    if (Date.now() - last < INTERVAL) return

    let clickFallbackHandler = null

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

    // VPN ပိတ်ထားလို့ ISP က Script ကို Block ချလိုက်ရင် Click နှိပ်ချိန်မှာ Fallback Link ဖွင့်ပေးမည်
    s.onerror = () => {
      if (s.parentNode) s.remove()

      clickFallbackHandler = () => {
        if (vip) return
        const currentLast = Number(localStorage.getItem(KEY) || 0)
        if (Date.now() - currentLast < INTERVAL) return

        localStorage.setItem(KEY, String(Date.now()))
        document.removeEventListener('click', clickFallbackHandler)

        const targetUrl = /^https:\/\//i.test(FALLBACK_DIRECT_LINK) ? FALLBACK_DIRECT_LINK : '/topup'
        window.open(targetUrl, '_blank', 'noopener,noreferrer')
      }

      document.addEventListener('click', clickFallbackHandler, { once: true })
    }

    document.body.appendChild(s)

    return () => {
      if (s.parentNode) s.remove()
      if (clickFallbackHandler) {
        document.removeEventListener('click', clickFallbackHandler)
      }
    }
  }, [isCheckingVip, loaded, vip, url])

  return null
}
