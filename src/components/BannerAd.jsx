import { useEffect, useRef } from 'react'

export default function BannerAd() {
  const adRef = useRef(null)

  useEffect(() => {
    if (!adRef.current) return
    adRef.current.innerHTML = ''

    const ins = document.createElement('ins')
    ins.className = 'eas6a97888e2'
    ins.setAttribute('data-zoneid', '6125902')
    adRef.current.appendChild(ins)

    const script = document.createElement('script')
    script.async = true
    script.type = 'application/javascript'
    script.src = 'https://a.magsrv.com/ad-provider.js'
    script.onload = () => {
      window.AdProvider = window.AdProvider || []
      window.AdProvider.push({ serve: {} })
    }
    adRef.current.appendChild(script)
  }, [])

  return (
    <div className="my-2 flex justify-center">
      <div
        ref={adRef}
        className="min-h-[50px] w-[300px] overflow-hidden rounded-lg flex items-center justify-center"
      />
    </div>
  )
}
