import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, useToast } from '../context/AppContext'

const badge = { PENDING: 'bg-yellow-600', COMPLETED: 'bg-green-600', REJECTED: 'bg-red-700' }

export default function RequestPage() {
  const { user, loading, openAuth } = useAuth()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    const { data } = await supabase
      .from('movie_requests')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
    setList(data || [])
  }, [user])
  useEffect(() => { load() }, [load])

  const pending = list.length

  const submit = async (e) => {
    e.preventDefault()
    if (pending >= 3) return toast.error('You can have at most 3 pending requests')
    setBusy(true)
    const { error } = await supabase.from('movie_requests').insert({ user_id: user.id, title: title.trim(), note: note.trim() })
    setBusy(false)
    if (error) return toast.error(error.message.includes('REQUEST_LIMIT') ? 'Max 3 pending requests' : error.message)
    toast.success('Request submitted!')
    setTitle(''); setNote(''); load()
  }

  if (!loading && !user) return (
    <div className="p-10 text-center">
      <p className="mb-3 text-gray-300">Login to request a movie or series.</p>
      <button className="btn-red" onClick={() => openAuth('login')}>Login</button>
    </div>
  )
  return (
    <main className="max-w-2xl mx-auto px-3 py-4 space-y-5">
      <h1 className="text-xl font-bold">📩 Request a Movie / Series</h1>
      <form onSubmit={submit} className="bg-card rounded-xl p-4 space-y-3">
        <input className="input" required maxLength={120} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" rows={3} maxLength={500} placeholder="Notes (year, language, link…)" value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-400">Pending: {pending}/3</span>
          <button className="btn-red" disabled={busy || pending >= 3}>{busy ? '…' : 'Submit Request'}</button>
        </div>
      </form>
      <div className="space-y-2">
        {list.map((r) => (
          <div key={r.id} className="bg-card rounded-lg p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium truncate">{r.title}</p>
              <p className="text-xs text-gray-400">{new Date(r.created_at).toLocaleDateString()}</p>
            </div>
            <span className={`pill ${badge[r.status]}`}>{r.status}</span>
          </div>
        ))}
        {list.length === 0 && <p className="text-center text-gray-400">No pending requests.</p>}
      </div>
    </main>
  )
}
