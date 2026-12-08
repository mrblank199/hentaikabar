import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

export default function BannerAd({ isVip = false, loading = false }) {
  const adRef = useRef(null)
  const location = useLocation()
  const [showFallback, setShowFallback] = useState(false)

  useEffect(() => {
    const container = adRef.current

    if (loading || isVip) {
      if (container) container.innerHTML = ''
      return
    }

    if (!container) return
    setShowFallback(false)
    container.innerHTML = ''

    // Adsterra Anti-Adblock Key ရလာရင် ဒီနေရာမှာ ထည့်ပါ (VPN မလိုဘဲ မြန်မာပြည်မှာ တက်ပါမည်)
    const ADSTERRA_KEY = 'ဒီမှာ_ADSTERRA_KEY_ထည့်ပါ'

    if (ADSTERRA_KEY !== 'ဒီမှာ_ADSTERRA_KEY_ထည့်ပါ') {
      window.atOptions = {
        key: ADSTERRA_KEY,
        format: 'iframe',
        height: 50,
        width: 320,
        params: {},
      }
      const script = document.createElement('script')
      script.type = 'text/javascript'
      script.src = `//www.topcreativeformat.com/${ADSTERRA_KEY}/invoke.js`
      script.async = true
      script.onerror = () => setShowFallback(true)
      container.appendChild(script)
    } else {
      // ExoClick (VPN ဖွင့်ထားသူများအတွက်)
      const ins = document.createElement('ins')
      ins.className = 'eas6a97888e2'
      ins.setAttribute('data-zoneid', '6125902')
      container.appendChild(ins)

      const runExo = () => {
        try {
          window.AdProvider = window.AdProvider || []
          window.AdProvider.push({ serve: {} })
        } catch {
          setShowFallback(true)
        }
      }

      const existing = document.querySelector('script[src="https://a.magsrv.com/ad-provider.js"]')
      if (existing) {
        runExo()
      } else {
        const script = document.createElement('script')
        script.async = true
        script.type = 'application/javascript'
        script.src = 'https://a.magsrv.com/ad-provider.js'
        script.onload = runExo
        script.onerror = () => setShowFallback(true) // VPN ပိတ်ထားရင် Fallback တန်းပြမည်
        document.body.appendChild(script)
      }
    }

    // ၃.၅ စက္ကန့်အတွင်း ပြင်ပကြော်ငြာ iframe မပေါ်ရင် နေရာအလွတ် မဖြစ်ဘဲ Top-Up VIP ကြော်ငြာပြမည်
    const timer = setTimeout(() => {
      if (container && !container.querySelector('iframe')) {
        setShowFallback(true)
      }
    }, 3500)

    return () => {
      clearTimeout(timer)
      if (container) container.innerHTML = ''
    }
  }, [isVip, loading, location.pathname])

  if (loading || isVip) return null

  return (
    <div className="my-2 flex justify-center px-2">
      {!showFallback ? (
        <div
          ref={adRef}
          className="min-h-[50px] w-[320px] overflow-hidden rounded-lg flex items-center justify-center"
        />
      ) : (
        <Link
          to="/topup"
          className="flex items-center justify-between w-[320px] min-h-[50px] px-3 py-2 rounded-lg bg-gradient-to-r from-amber-500/20 to-pink-500/20 border border-amber-500/40 text-xs text-amber-200 hover:border-amber-400 transition"
        >
          <span>👑 ကြော်ငြာမပါ 1080p Full HD ကြည့်ရန်</span>
          <span className="font-bold text-amber-400">VIP ဝယ်မည် →</span>
        </Link>
      )}
    </div>
  )
}
