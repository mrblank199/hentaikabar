import { useEffect, useRef } from 'react'
import { useAuth } from '../context/AppContext'

export default function BannerAd({ zoneId }) {
  const { vip, loading } = useAuth()
  const pushed = useRef(false)

  useEffect(() => {
    if (loading || vip || !zoneId || pushed.current) return
    pushed.current = true

    if (!document.querySelector('script[src="https://a.magsrv.com/ad-provider.js"]')) {
      const s = document.createElement('script')
      s.src = 'https://a.magsrv.com/ad-provider.js'
      s.async = true
      document.body.appendChild(s)
    }

    window.AdProvider = window.AdProvider || []
    window.AdProvider.push({ serve: {} })
  }, [loading, vip, zoneId])

  if (loading || vip || !zoneId) return null

  return (
    <div className="w-full flex justify-center my-4 overflow-hidden">
      <ins className="eas6a97888e2" data-zoneid={zoneId}></ins>
    </div>
  )
}
