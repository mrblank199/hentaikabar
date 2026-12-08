import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AppContext'

export default function BannerAd({ zoneId }) {
  const { vip, loading } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    if (loading || vip || !zoneId) return

    const serveAd = () => {
      window.AdProvider = window.AdProvider || []
      window.AdProvider.push({ serve: {} })
    }

    let s = document.querySelector('script[src="https://a.magsrv.com/ad-provider.js"]')
    if (!s) {
      s = document.createElement('script')
      s.src = 'https://a.magsrv.com/ad-provider.js'
      s.async = true
      s.onload = serveAd
      document.body.appendChild(s)
    } else {
      const t = setTimeout(serveAd, 150)
      return () => clearTimeout(t)
    }
  }, [loading, vip, zoneId, pathname])

  if (loading || vip || !zoneId) return null

  return (
    <div className="w-full flex justify-center my-4">
      <ins
        key={`${zoneId}-${pathname}`}
        className="eas6a97888e2"
        data-zoneid={zoneId}
        style={{ display: 'inline-block', width: '300px', height: '250px' }}
      ></ins>
    </div>
  )
}
