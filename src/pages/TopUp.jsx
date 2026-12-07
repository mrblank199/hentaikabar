import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, useSettings, useToast } from '../context/AppContext'

const stCls = { PENDING: 'bg-yellow-600', APPROVED: 'bg-green-600', REJECTED: 'bg-red-700' }

function CopyRow({ label, value }) {
  const toast = useToast()
  if (!value) return null
  const handleCopy = () => {
    const numOnly = value.match(/\d[\d\s-]*\d/)?.[0]?.replace(/[\s-]/g, '') || value
    navigator.clipboard.writeText(numOnly).then(() => toast.success(`Copied: ${numOnly}`))
  }
  return (
    <div className="flex items-center justify-between gap-2 bg-bg rounded-lg px-3 py-2">
      <div className="min-w-0"><p className="text-[11px] text-gray-400">{label}</p><p className="text-sm break-all">{value}</p></div>
      <button className="btn-ghost !py-1 text-xs" onClick={handleCopy}>Copy</button>
    </div>
  )
}

export default function TopUp() {
  const { user, loading, vip, openAuth } = useAuth()
  const { settings } = useSettings()
  const toast = useToast()
  const [pkg, setPkg] = useState(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState([])

  const VIP_PKGS = [
    { id: 'vip7', label: '7 Days VIP', kind: 'VIP', vip_days: 7, coins: 0, price: settings.vip7_price || '3,000 Ks' },
    { id: 'vip30', label: '30 Days VIP', kind: 'VIP', vip_days: 30, coins: 0, price: settings.vip30_price || '10,000 Ks' },
  ]
  const COIN_PKGS = [
    { id: 'c20', label: '20 Coins', kind: 'COIN', vip_days: 0, coins: 20, price: settings.coin20_price || '2,000 Ks' },
    { id: 'c50', label: '50 Coins', kind: 'COIN', vip_days: 0, coins: 50, price: settings.coin50_price || '4,500 Ks' },
    { id: 'c100', label: '100 Coins', kind: 'COIN', vip_days: 0, coins: 100, price: settings.coin100_price || '8,000 Ks' },
  ]

  const load = useCallback(async () => {
    if (!user) return
    const { data } = await supabase
      .from('topup_requests')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
    setHistory(data || [])
  }, [user])
  useEffect(() => { load() }, [load])

  const submit = async () => {
    if (!user) return openAuth('login')
    if (!pkg) return toast.error('Select a package first')
    if (!file) return toast.error('Upload your payment receipt')
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB')
    setBusy(true)
    const path = `${user.id}/${Date.now()}.jpg`
    const up = await supabase.storage.from('receipts').upload(path, file, { contentType: 'image/jpeg' })
    if (up.error) { setBusy(false); return toast.error(up.error.message) }
    const { error } = await supabase.from('topup_requests').insert({
      user_id: user.id, kind: pkg.kind, package_label: pkg.label, coins: pkg.coins, vip_days: pkg.vip_days, price: pkg.price, receipt_path: path,
    })
    setBusy(false)
    if (error) return toast.error(error.message)
    toast.success('Submitted! Admin will review shortly.')
    setFile(null); setPkg(null); load()
  }

  const Card = ({ p }) => (
    <button onClick={() => setPkg(p)} className={`rounded-xl p-3 text-left border transition ${pkg?.id === p.id ? 'border-gold bg-gold/10' : 'border-white/10 bg-card hover:border-white/30'}`}>
      <p className="font-bold">{p.kind === 'VIP' ? '👑' : '🪙'} {p.label}</p>
      <p className="text-gold text-sm">{p.price}</p>
    </button>
  )

  return (
    <main className="max-w-3xl mx-auto px-3 py-4 space-y-6">
      <h1 className="text-xl font-bold">🪙 Top-Up & VIP</h1>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="bg-card rounded-xl p-4">
          <p className="font-bold mb-2">Free</p>
          <ul className="space-y-1 text-gray-300"><li>✓ 480p streaming</li><li>✗ 1080p</li><li>✗ Ads shown</li></ul>
        </div>
        <div className="bg-gold/10 border border-gold/40 rounded-xl p-4">
          <p className="font-bold mb-2 text-gold">👑 VIP {vip && '(Active)'}</p>
          <ul className="space-y-1"><li>✓ 480p streaming</li><li>✓ 1080p Full HD</li><li>✓ Ad-free</li></ul>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">VIP Packages</h2>
        <div className="grid grid-cols-2 gap-3">{VIP_PKGS.map((p) => <Card key={p.id} p={p} />)}</div>
        <h2 className="font-semibold pt-2">Coin Bundles</h2>
        <div className="grid grid-cols-3 gap-3">{COIN_PKGS.map((p) => <Card key={p.id} p={p} />)}</div>
      </section>

      <section className="bg-card rounded-xl p-4 space-y-3">
        <h2 className="font-semibold">Payment Info</h2>
        <CopyRow label={settings.wave_info ? 'KPay' : 'KPay / Wave'} value={settings.kpay_info} />
        <CopyRow label="Wave" value={settings.wave_info} />
        {!settings.kpay_info && !settings.wave_info && <p className="text-sm text-gray-400">Payment info not set yet.</p>}
        <div>
          <label className="text-sm text-gray-300">Upload receipt screenshot</label>
          <input type="file" accept="image/*" className="input mt-1" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <button className="btn-gold w-full" disabled={busy} onClick={submit}>
          {busy ? 'Submitting…' : pkg ? `Submit Payment – ${pkg.label}` : 'Select a package'}
        </button>
        {!loading && !user && <p className="text-xs text-gray-400 text-center">You need to login first.</p>}
      </section>

      {user && history.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2">Pending Top-Ups</h2>
          <div className="overflow-x-auto bg-card rounded-xl">
            <table className="w-full text-sm">
              <thead className="text-gray-400 text-left"><tr><th className="p-3">Date</th><th>Package</th><th>Price</th><th>Status</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-t border-white/5">
                    <td className="p-3">{new Date(h.created_at).toLocaleDateString()}</td><td>{h.package_label}</td><td>{h.price}</td>
                    <td><span className={`pill ${stCls[h.status]}`}>{h.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  )
}
