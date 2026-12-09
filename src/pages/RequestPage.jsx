import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, useToast } from '../context/AppContext'

const statusClass = { PENDING: 'request-status-pending', COMPLETED: 'request-status-completed', REJECTED: 'request-status-rejected' }

export default function RequestPage() {
  const { user, loading, openAuth } = useAuth()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)
  const [listLoading, setListLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const load = useCallback(async () => {
    if (!user) { setList([]); setListLoading(false); return }
    setListLoading(true)
    setLoadError('')
    try {
      const { data, error } = await supabase.from('movie_requests').select('*').eq('user_id', user.id).eq('status', 'PENDING').order('created_at', { ascending: false })
      if (error) throw error
      setList(data || [])
    } catch (error) {
      setLoadError(error.message || 'Could not load your requests.')
    } finally { setListLoading(false) }
  }, [user])

  useEffect(() => { load() }, [load])
  const pending = list.length

  const submit = async (e) => {
    e.preventDefault()
    if (!user || !title.trim()) return
    if (pending >= 3) return toast.error('You can have at most 3 pending requests')
    setBusy(true)
    const { error } = await supabase.from('movie_requests').insert({ user_id: user.id, title: title.trim(), note: note.trim() })
    setBusy(false)
    if (error) return toast.error(error.message.includes('REQUEST_LIMIT') ? 'Max 3 pending requests' : error.message)
    toast.success('Request submitted!')
    setTitle('')
    setNote('')
    await load()
  }

  if (loading) return <main className="premium-page request-page mx-auto max-w-3xl px-4 py-10"><div className="request-loading"><span className="request-spinner" /> Loading your account…</div></main>
  if (!user) return (
    <main className="premium-page request-page mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <section className="request-auth-panel"><span className="request-icon">＋</span><p className="premium-eyebrow">Community requests</p><h1>Suggest what we should add next</h1><p>Sign in to send a movie or series request and track its status.</p><button className="request-submit" onClick={() => openAuth('login')}>Sign in to continue</button></section>
    </main>
  )

  return (
    <main className="premium-page request-page mx-auto max-w-3xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
      <section className="request-hero"><div className="request-hero-glow" /><div className="relative"><p className="premium-eyebrow">Your watchlist starts here</p><h1>Request a title</h1><p>Can’t find what you want to watch? Send us a request and we’ll review it.</p><div className="request-counter"><strong>{pending}<span>/3</span></strong><small>Pending requests</small></div></div><span className="request-hero-symbol" aria-hidden="true">＋</span></section>
      <section className="request-form-panel">
        <div className="request-section-heading"><div><span className="request-step">01</span><div><h2>Tell us what to add</h2><p>Share the title and any helpful details</p></div></div><span className="request-private">MEMBER REQUEST</span></div>
        <form onSubmit={submit} className="space-y-4">
          <label className="request-field"><span>Movie or series title</span><input required maxLength={120} placeholder="Enter the exact title…" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="request-field"><span>Additional details <small>Optional</small></span><textarea rows={3} maxLength={500} placeholder="Release year, language, season, or a reference link…" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="request-form-footer"><p>{pending >= 3 ? 'You’ve reached the 3-request limit.' : 'Up to 3 pending requests at a time.'}</p><button className="request-submit" disabled={busy || pending >= 3 || !title.trim()}>{busy ? 'Sending…' : 'Send request →'}</button></div>
        </form>
      </section>
      <section className="request-list-section">
        <div className="request-section-heading"><div><span className="request-step">02</span><div><h2>Your pending requests</h2><p>Requests waiting for review</p></div></div><button className="request-refresh" onClick={load} disabled={listLoading}>↻ Refresh</button></div>
        {listLoading ? <div className="request-loading"><span className="request-spinner" /> Loading requests…</div> : loadError ? <div className="request-empty"><strong>Couldn’t load requests</strong><p>{loadError}</p><button onClick={load}>Try again</button></div> : list.length ? (
          <div className="request-list">{list.map((r) => <article key={r.id} className="request-list-item"><span className="request-list-poster">▶</span><div className="min-w-0 flex-1"><h3>{r.title}</h3><p>Submitted {new Date(r.created_at).toLocaleDateString()}</p></div><span className={`request-status ${statusClass[r.status] || ''}`}>{r.status}</span></article>)}</div>
        ) : <div className="request-empty"><span>▤</span><strong>No pending requests yet</strong><p>Your submitted titles will appear here while they’re being reviewed.</p></div>}
      </section>
    </main>
  )
}
