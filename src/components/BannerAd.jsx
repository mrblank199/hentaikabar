import { useState } from 'react'
import { useAuth, useSettings } from '../context/AppContext'

export default function BannerAd() {
  const { vip, loading, user, profile } = useAuth()
  const { settings, loaded } = useSettings()
  const [imageFailed, setImageFailed] = useState(false)
  const checkingVip = loading || Boolean(user && !profile)

  // First-party sponsor banners do not depend on third-party ad scripts or VPN-only networks.
  const image = (settings.banner_ad_image || '').trim()
  const href = (settings.banner_ad_url || '').trim()
  const title = (settings.banner_ad_title || '').trim()

  if (checkingVip || vip || !loaded || (!image && !title) || (image && imageFailed)) return null

  const content = (
    <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-[#11111a]">
      <div className="flex items-center justify-between px-3 pt-2">
        <span className="text-[9px] font-bold uppercase tracking-[.18em] text-gray-500">Sponsored</span>
        <span className="text-[9px] text-gray-600">Advertisement</span>
      </div>
      {image && <img src={image} alt={title || 'Sponsored advertisement'} loading="lazy"
        onError={() => setImageFailed(true)} className="mt-2 block max-h-44 w-full object-contain" />}
      {title && <p className="px-3 py-2 text-sm font-semibold text-gray-200">{title}</p>}
    </div>
  )

  return (
    <aside className="my-4 flex justify-center px-3" aria-label="Advertisement">
      {/^https:\/\//i.test(href)
        ? <a href={href} target="_blank" rel="sponsored noopener noreferrer" className="block w-full max-w-3xl">{content}</a>
        : content}
    </aside>
  )
}
