import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, useSettings, useToast, useLanguage } from '../context/AppContext'

const stCls = { PENDING: 'bg-yellow-600', APPROVED: 'bg-green-600', REJECTED: 'bg-red-700' }

function CopyRow({ label, value }) {
  const toast = useToast()
  const { t } = useLanguage()
  if (!value) return null
  const handleCopy = () => {
    const numOnly = value.match(/\d[\d\s-]*\d/)?.[0]?.replace(/[\s-]/g, '') || value
    navigator.clipboard.writeText(numOnly).then(() => toast.success(`Copied: ${numOnly}`))
  }
  return (
    <div className="payment-copy-row">
      <div className="min-w-0"><p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p><p className="mt-1 text-sm font-semibold text-white break-all">{value}</p></div>
      <button className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-bold text-white hover:border-gold/40 hover:text-gold" onClick={handleCopy}>{t('Copy')}</button>
    </div>
  )
}

export default function TopUp() {
  const { t } = useLanguage()
  const { user, loading, vip, openAuth } = useAuth()
  const { settings } = useSettings()
  const toast = useToast()
  const [pkg, setPkg] = useState(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState([])

  const VIP_PKGS = [
    { id: 'vip7', label: '7 Days VIP', kind: 'VIP', vip_days: 7, coins: 0, price: settings.vip7_price || '3,000 Ks', featured: false },
    { id: 'vip30', label: '30 Days VIP', kind: 'VIP', vip_days: 30, coins: 0, price: settings.vip30_price || '10,000 Ks', featured: true },
  ]
  const COIN_PKGS = [
    { id: 'c20', label: '20 Coins', kind: 'COIN', vip_days: 0, coins: 20, price: settings.coin20_price || '2,000 Ks' },
    { id: 'c50', label: '50 Coins', kind: 'COIN', vip_days: 0, coins: 50, price: settings.coin50_price || '4,500 Ks' },
    { id: 'c100', label: '100 Coins', kind: 'COIN', vip_days: 0, coins: 100, price: settings.coin100_price || '8,000 Ks' },
  ]

  const load = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from('topup_requests').select('*').eq('user_id', user.id).eq('status', 'PENDING').order('created_at', { ascending: false })
    setHistory(data || [])
  }, [user])
  useEffect(() => { load() }, [load])

  const submit = async () => {
    if (!user) return openAuth('login')
    if (!pkg) return toast.error('Select a package first')
    if (!file) return toast.error('Upload your payment receipt')
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB')

    const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
    const extension = extensions[file.type]
    if (!extension) return toast.error('Please upload a JPG, PNG, or WebP image.')

    setBusy(true)
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const path = `${user.id}/${uniqueName}.${extension}`

    try {
      const { error: uploadError } = await supabase.storage.from('receipts').upload(path, file, {
        contentType: file.type,
        upsert: false,
      })
      if (uploadError) {
        toast.error(uploadError.message)
        return
      }

      const { error: insertError } = await supabase.from('topup_requests').insert({
        user_id: user.id,
        kind: pkg.kind,
        package_label: pkg.label,
        coins: pkg.coins,
        vip_days: pkg.vip_days,
        price: pkg.price,
        receipt_path: path,
      })

      if (insertError) {
        await supabase.storage.from('receipts').remove([path])
        toast.error(insertError.message)
        return
      }

      toast.success('Submitted! Admin will review shortly.')
      setFile(null)
      setPkg(null)
      await load()
    } catch (error) {
      console.error('Top-up submission failed:', error)
      toast.error('Could not submit your payment. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const Card = ({ p }) => (
    <button onClick={() => setPkg(p)} className={`package-card ${pkg?.id === p.id ? 'is-selected' : ''} ${p.featured ? 'is-featured' : ''}`}>
      {p.featured && <span className="package-ribbon">BEST VALUE</span>}
      <span className="package-icon">{p.kind === 'VIP' ? '♛' : '◈'}</span>
      <span className="block text-sm font-black text-white">{t(p.label)}</span>
      <span className="mt-1 block text-sm font-bold text-gold">{p.price}</span>
      {p.kind === 'VIP' && <span className="mt-2 block text-[10px] text-white/45">Full access for {p.vip_days} days</span>}
      {p.kind === 'COIN' && <span className="mt-2 block text-[10px] text-white/45">For unlocking content</span>}
      <span className="package-select-indicator">{pkg?.id === p.id ? '✓ ' + t('Selected') : t('Select package')}</span>
    </button>
  )

  return (
    <main className="premium-page mx-auto max-w-5xl space-y-7 px-3 py-6 sm:px-5 md:px-7">
      <section className="vip-hero-panel">
        <div className="vip-hero-glow" />
        <div className="relative z-10 max-w-2xl">
          <p className="premium-eyebrow text-gold">{t('THE PREMIUM EXPERIENCE')}</p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-white sm:text-4xl">{t('Unlock the VIP Experience.')}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/60">{t('Enjoy high-definition streaming and a cleaner viewing experience with Hentai Kabar VIP.')}</p>
          {vip && <span className="mt-4 inline-flex rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold">👑 {t('Your VIP membership is active')}</span>}
        </div>
        <div className="vip-emblem" aria-hidden="true">♛</div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="membership-card free-membership">
          <span className="text-[10px] font-black uppercase tracking-[.2em] text-white/40">{t('Standard')}</span>
          <h2 className="mt-2 text-xl font-black text-white">{t('Free Access')}</h2>
          <ul className="mt-4 space-y-2 text-xs text-white/65"><li>✓ {t('Standard 480p streaming')}</li><li>✓ {t('Browse movies and series')}</li><li>✓ {t('Save your watchlist')}</li><li>• {t('Advertisements may appear')}</li></ul>
        </div>
        <div className="membership-card vip-membership">
          <span className="text-[10px] font-black uppercase tracking-[.2em] text-gold">{t('Premium membership')}</span>
          <h2 className="mt-2 text-xl font-black text-white">{t('VIP Access')} <span className="text-gold">♛</span></h2>
          <ul className="mt-4 space-y-2 text-xs text-white/80"><li>✦ 1080p Full HD where available</li><li>✦ Ad-free viewing experience</li><li>✦ Premium member badge</li><li>✦ Priority viewing experience</li></ul>
        </div>
      </section>

      <section className="space-y-3">
        <div><p className="premium-eyebrow">{t('CHOOSE YOUR PLAN')}</p><h2 className="mt-1 text-xl font-black text-white">{t('VIP Packages')}</h2></div>
        <div className="grid gap-3 sm:grid-cols-2">{VIP_PKGS.map(p => <Card key={p.id} p={p}/>)}</div>
        <div className="pt-3"><p className="premium-eyebrow">{t('ADD TO YOUR BALANCE')}</p><h2 className="mt-1 text-xl font-black text-white">{t('Coin Bundles')}</h2></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{COIN_PKGS.map(p => <Card key={p.id} p={p}/>)}</div>
      </section>

      <section className="payment-panel space-y-4">
        <div><p className="premium-eyebrow">{t('SECURE MANUAL PAYMENT')}</p><h2 className="text-xl font-black text-white">{t('Complete Your Order')}</h2><p className="mt-1 text-xs text-gray-500">{t('Select a package, transfer the amount, then upload your receipt.')}</p></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <CopyRow label={settings.kpay_info ? 'KBZPay' : 'KBZPay / Wave'} value={settings.kpay_info}/>
          <CopyRow label={t('Wave Money')} value={settings.wave_info}/>
        </div>
        {!settings.kpay_info && !settings.wave_info && <p className="text-sm text-gray-400">{t('Payment info not set yet.')}</p>}
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label className="mb-2 block text-xs font-semibold text-gray-300">{t('Upload payment receipt (max 5MB)')}</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="input" onChange={e => setFile(e.target.files?.[0] || null)}/>
            {file && <p className="mt-1 text-[10px] text-gold">Selected: {file.name}</p>}
          </div>
          <button className="btn-gold w-full sm:min-w-56" disabled={busy || loading} onClick={submit}>{busy ? t('Submitting…') : pkg ? `Submit · ${t(pkg.label)}` : t('Select a package first')}</button>
        </div>
        {!loading && !user && <p className="text-center text-xs text-gray-500">{t('Please login before submitting your order.')}</p>}
      </section>

      {user && history.length > 0 && <section className="payment-panel">
        <p className="premium-eyebrow">YOUR ACCOUNT</p><h2 className="mb-3 text-lg font-black text-white">{t('Pending Top-Ups')}</h2>
        <div className="overflow-x-auto rounded-xl border border-white/10"><table className="w-full text-sm"><thead className="bg-white/[.04] text-left text-gray-400"><tr><th className="p-3">Date</th><th>Package</th><th>Price</th><th>Status</th></tr></thead><tbody>{history.map(h => <tr key={h.id} className="border-t border-white/5"><td className="p-3">{new Date(h.created_at).toLocaleDateString()}</td><td>{h.package_label}</td><td>{h.price}</td><td><span className={`pill ${stCls[h.status]}`}>{h.status}</span></td></tr>)}</tbody></table></div>
      </section>}
    </main>
  )
}
