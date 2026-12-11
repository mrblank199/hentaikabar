import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSettings, useToast } from '../context/AppContext'
import { uploadCloudflareVideo } from '../lib/cloudflareStream'

const TABS = ['Manage Content', 'Top-up Requests', 'Movie Requests', 'Site & Ad Settings', 'Owner Panel']
const EMPTY = { title: '', description: '', poster_url: '', genre: '', content_type: 'MOVIE', access_type: 'FREE', url_480p: '', url_1080p: '', download_url: '' }
const EMPTY_EP = { episode_number: 1, title: '', url_480p: '', url_1080p: '', download_url: '' }

/* ---------------- Episodes manager ---------------- */
function Episodes({ series }) {
  const toast = useToast()
  const [eps, setEps] = useState([])
  const [form, setForm] = useState({ ...EMPTY_EP })
  const [editId, setEditId] = useState(null)
  const [video480File, setVideo480File] = useState(null)
  const [video1080File, setVideo1080File] = useState(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('episodes').select('*').eq('series_id', series.id).order('episode_number')
    setEps(data || [])
    setForm({ ...EMPTY_EP, episode_number: (data?.length ? Math.max(...data.map((e) => e.episode_number)) : 0) + 1 })
  }, [series.id])
  useEffect(() => { load() }, [load])

  const save = async (e) => {
    e.preventDefault()
    const payload = { ...form, series_id: series.id, episode_number: +form.episode_number }
    let episodeId = editId
    if (editId) {
      const { error } = await supabase.from('episodes').update(payload).eq('id', editId)
      if (error) return toast.error(error.message)
    } else {
      const { data, error } = await supabase.from('episodes').insert(payload).select('id').single()
      if (error) return toast.error(error.message)
      episodeId = data.id
    }
    try {
      const updates = {}
      if (video480File) updates.url_480p = await uploadCloudflareVideo(video480File)
      if (video1080File) updates.url_1080p = await uploadCloudflareVideo(video1080File)
      if (Object.keys(updates).length) {
        const { error } = await supabase.from('episodes').update(updates).eq('id', episodeId)
        if (error) throw error
      }
    } catch (error) {
      toast.error('Episode saved, but video upload failed: ' + error.message)
      return
    }
    toast.success('Episode saved')
    setEditId(null); setVideo480File(null); setVideo1080File(null); load()
  }
  const del = async (id) => {
    if (!confirm('Delete episode?')) return
    const { error } = await supabase.from('episodes').delete().eq('id', id)
    if (error) toast.error(error.message); else load()
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="mt-3 border-t border-white/10 pt-3 space-y-2">
      <p className="font-semibold text-sm">Episodes of “{series.title}”</p>
      {eps.map((ep) => (
        <div key={ep.id} className="flex items-center justify-between bg-bg rounded p-2 text-sm">
          <span>EP {ep.episode_number} {ep.title && `– ${ep.title}`}</span>
          <span className="space-x-2">
            <button className="text-blue-400" onClick={() => { setEditId(ep.id); setForm({ ...ep }); setVideo480File(null); setVideo1080File(null) }}>Edit</button>
            <button className="text-red-400" onClick={() => del(ep.id)}>Delete</button>
          </span>
        </div>
      ))}
      <form onSubmit={save} className="grid grid-cols-2 gap-2">
        <input className="input" type="number" min="1" required placeholder="Ep #" value={form.episode_number} onChange={set('episode_number')} />
        <input className="input" placeholder="Title" value={form.title || ''} onChange={set('title')} />
        <input className="input col-span-2" placeholder="480p URL or StreamTape / VOE Embed URL" value={form.url_480p || ''} onChange={set('url_480p')} />
        <label className="col-span-2 text-xs text-gray-400">Or upload 480p video to Cloudflare (max 200 MB)
          <input className="input mt-1" type="file" accept="video/*" onChange={(e) => setVideo480File(e.target.files?.[0] || null)} />
        </label>
        <input className="input col-span-2" placeholder="1080p URL or StreamTape / VOE Embed URL" value={form.url_1080p || ''} onChange={set('url_1080p')} />
        <label className="col-span-2 text-xs text-gray-400">Or upload 1080p video to Cloudflare (max 200 MB)
          <input className="input mt-1" type="file" accept="video/*" onChange={(e) => setVideo1080File(e.target.files?.[0] || null)} />
        </label>
        <input className="input" placeholder="Direct Download URL (optional)" value={form.download_url || ''} onChange={set('download_url')} />
        <button className="btn-red col-span-2">{editId ? 'Update Episode' : 'Add Episode'}</button>
      </form>
    </div>
  )
}


function VocabularyManager({ movie }) {
  const toast = useToast()
  const [words, setWords] = useState([])
  const [form, setForm] = useState({ japanese: '', reading: '', romaji: '', meaning_my: '', example: '' })
  const [editId, setEditId] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('movie_vocabulary').select('*').eq('movie_id', movie.id).order('sort_order').order('created_at')
    if (error) return toast.error(error.message)
    setWords(data || [])
  }, [movie.id])
  useEffect(() => { load() }, [load])
  const save = async (e) => {
    e.preventDefault()
    if (!form.japanese.trim() || !form.meaning_my.trim()) return toast.error('Japanese word and Myanmar meaning are required.')
    setBusy(true)
    const payload = { movie_id: movie.id, japanese: form.japanese.trim(), reading: form.reading.trim(), romaji: form.romaji.trim(), meaning_my: form.meaning_my.trim(), example: form.example.trim(), sort_order: editId ? (words.find((x) => x.id === editId)?.sort_order || 0) : words.length }
    const result = editId ? await supabase.from('movie_vocabulary').update(payload).eq('id', editId) : await supabase.from('movie_vocabulary').insert(payload)
    setBusy(false)
    if (result.error) return toast.error(result.error.message)
    toast.success(editId ? 'Vocabulary updated' : 'Vocabulary added')
    setEditId(null); setForm({ japanese: '', reading: '', romaji: '', meaning_my: '', example: '' }); load()
  }
  const remove = async (word) => {
    if (!confirm('Delete this vocabulary word?')) return
    const { error } = await supabase.from('movie_vocabulary').delete().eq('id', word.id)
    if (error) toast.error(error.message); else load()
  }
  return <div className="mt-3 border-t border-white/10 pt-3 space-y-3">
    <div className="flex justify-between"><p className="font-semibold text-sm">🇯🇵 Japanese Vocabulary · {movie.title}</p><span className="text-xs text-gray-400">{words.length} words</span></div>
    {words.map((word) => <div key={word.id} className="bg-bg rounded p-2 text-sm flex gap-2">
      <div className="flex-1 min-w-0"><p className="font-semibold">{word.japanese} <span className="text-xs text-gray-400">{word.reading}</span></p><p className="text-xs text-gray-400">{word.romaji}</p><p>{word.meaning_my}</p>{word.example && <p className="text-xs text-gray-400">{word.example}</p>}</div>
      <button type="button" className="text-blue-400" onClick={() => { setEditId(word.id); setForm({ japanese: word.japanese || '', reading: word.reading || '', romaji: word.romaji || '', meaning_my: word.meaning_my || '', example: word.example || '' }) }}>Edit</button>
      <button type="button" className="text-red-400" onClick={() => remove(word)}>Del</button>
    </div>)}
    {!words.length && <p className="text-xs text-gray-500">ဒီကားအတွက် စကားလုံး မထည့်ရသေးပါ။</p>}
    <form onSubmit={save} className="grid grid-cols-2 gap-2">
      <input className="input" required placeholder="Japanese (例: ありがとう)" value={form.japanese} onChange={(e) => setForm({ ...form, japanese: e.target.value })} />
      <input className="input" placeholder="Hiragana / Reading" value={form.reading} onChange={(e) => setForm({ ...form, reading: e.target.value })} />
      <input className="input col-span-2" placeholder="Romaji" value={form.romaji} onChange={(e) => setForm({ ...form, romaji: e.target.value })} />
      <input className="input col-span-2" required placeholder="မြန်မာအဓိပ္ပာယ်" value={form.meaning_my} onChange={(e) => setForm({ ...form, meaning_my: e.target.value })} />
      <textarea className="input col-span-2" rows={2} placeholder="ဥပမာဝါကျ (optional)" value={form.example} onChange={(e) => setForm({ ...form, example: e.target.value })} />
      <button disabled={busy} className="btn-red col-span-2">{busy ? 'Saving…' : editId ? 'Update Word' : 'Add Word'}</button>
      {editId && <button type="button" className="btn-ghost col-span-2" onClick={() => { setEditId(null); setForm({ japanese: '', reading: '', romaji: '', meaning_my: '', example: '' }) }}>Cancel Edit</button>}
    </form>
  </div>
}

/* ---------------- Content manager ---------------- */
function ContentTab() {
  const toast = useToast()
  const [list, setList] = useState([])
  const [form, setForm] = useState({ ...EMPTY })
  const [editId, setEditId] = useState(null)
  const [coverMode, setCoverMode] = useState('upload')
  const [file, setFile] = useState(null)
  const [video480File, setVideo480File] = useState(null)
  const [video1080File, setVideo1080File] = useState(null)
  const [preview, setPreview] = useState('')
  const [open, setOpen] = useState(null)
  const [vocabularyOpen, setVocabularyOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('movies').select('*').order('created_at', { ascending: false })
    setList(data || [])
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!file) return setPreview(coverMode === 'url' ? form.poster_url : '')
    const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u)
  }, [file, coverMode, form.poster_url])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    let poster_url = form.poster_url
    if (coverMode === 'upload' && file) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const up = await supabase.storage.from('posters').upload(path, file, { contentType: file.type })
      if (up.error) { setBusy(false); return toast.error(up.error.message) }
      poster_url = supabase.storage.from('posters').getPublicUrl(path).data.publicUrl
    }
    const { id, created_at, views, ...rest } = form
    const payload = { ...rest, poster_url }
    let movieId = editId
    if (editId) {
      const { error } = await supabase.from('movies').update(payload).eq('id', editId)
      if (error) { setBusy(false); return toast.error(error.message) }
    } else {
      const { data, error } = await supabase.from('movies').insert(payload).select('id').single()
      if (error) { setBusy(false); return toast.error(error.message) }
      movieId = data.id
    }
    try {
      const updates = {}
      if (video480File) updates.url_480p = await uploadCloudflareVideo(video480File)
      if (video1080File) updates.url_1080p = await uploadCloudflareVideo(video1080File)
      if (Object.keys(updates).length) {
        const { error } = await supabase.from('movies').update(updates).eq('id', movieId)
        if (error) throw error
      }
    } catch (error) {
      setBusy(false)
      return toast.error('Title saved, but video upload failed: ' + error.message)
    }
    setBusy(false)
    toast.success(editId ? 'Updated' : 'Created')
    setForm({ ...EMPTY }); setEditId(null); setFile(null); setVideo480File(null); setVideo1080File(null); load()
  }
  const del = async (m) => {
    if (!confirm(`Delete “${m.title}”?`)) return
    const { error } = await supabase.from('movies').delete().eq('id', m.id)
    if (error) toast.error(error.message); else load()
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="bg-card rounded-xl p-4 grid grid-cols-2 gap-2">
        <h3 className="col-span-2 font-semibold">{editId ? 'Edit' : 'Add'} Title</h3>
        <input className="input col-span-2" required placeholder="Title" value={form.title} onChange={set('title')} />
        <select className="input" value={form.content_type} onChange={set('content_type')}><option>MOVIE</option><option>SERIES</option></select>
        <select className="input" value={form.access_type || 'FREE'} onChange={set('access_type')} aria-label="Content access"><option value="FREE">Free</option><option value="VIP">VIP Exclusive</option></select>
        <input className="input col-span-2" placeholder="Genres (comma separated: Action, Drama)" value={form.genre || ''} onChange={set('genre')} />
        <textarea className="input col-span-2" rows={3} placeholder="Description" value={form.description || ''} onChange={set('description')} />
        <div className="col-span-2">
          <div className="flex gap-2 mb-2">
            {[['upload', 'Upload Image'], ['url', 'Paste URL']].map(([k, l]) => (
              <button type="button" key={k} onClick={() => setCoverMode(k)} className={`pill ${coverMode === k ? 'bg-pink' : 'bg-white/10'}`}>{l}</button>
            ))}
          </div>
          {coverMode === 'upload'
            ? <input type="file" accept="image/*" className="input" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            : <input className="input" placeholder="https://…/poster.jpg" value={form.poster_url || ''} onChange={set('poster_url')} />}
          {(preview || form.poster_url) && <img src={preview || form.poster_url} alt="preview" className="h-32 mt-2 rounded" />}
        </div>
        {form.content_type === 'MOVIE' && <>
          <input className="input col-span-2" placeholder="480p URL or StreamTape / VOE Embed URL" value={form.url_480p || ''} onChange={set('url_480p')} />
          <label className="col-span-2 text-xs text-gray-400">Or upload 480p video to Cloudflare (max 200 MB)
            <input className="input mt-1" type="file" accept="video/*" onChange={(e) => setVideo480File(e.target.files?.[0] || null)} />
          </label>
          <input className="input col-span-2" placeholder="1080p URL or StreamTape / VOE Embed URL" value={form.url_1080p || ''} onChange={set('url_1080p')} />
          <label className="col-span-2 text-xs text-gray-400">Or upload 1080p video to Cloudflare (max 200 MB)
            <input className="input mt-1" type="file" accept="video/*" onChange={(e) => setVideo1080File(e.target.files?.[0] || null)} />
          </label>
          <input className="input col-span-2" placeholder="Direct Download URL (optional)" value={form.download_url || ''} onChange={set('download_url')} />
        </>}
        <button disabled={busy} className="btn-red">{busy ? '…' : editId ? 'Update' : 'Create'}</button>
        {editId && <button type="button" className="btn-ghost" onClick={() => { setEditId(null); setForm({ ...EMPTY }); setFile(null); setVideo480File(null); setVideo1080File(null) }}>Cancel</button>}
      </form>

      <div className="space-y-2">
        <input
          className="input w-full"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ကားနာမည် ရှာရန်..."
          aria-label="Search movies and series"
        />
        {list.filter((m) => String(m.title || '').toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())).map((m) => (
          <div key={m.id} className="bg-card rounded-lg p-3">
            <div className="flex items-center gap-3">
              {m.poster_url && <img src={m.poster_url} alt="" className="h-14 w-10 object-cover rounded" />}
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate">{m.title}</p>
                <p className="text-xs text-gray-400">{m.content_type} • 👁️ {m.views} • <span className="select-all">{m.id}</span></p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3 text-sm shrink-0">
                {String(m.content_type || '').trim().toUpperCase() === 'SERIES' && <button type="button" className="text-gold whitespace-nowrap" onClick={() => setOpen(open === m.id ? null : m.id)}>{open === m.id ? 'Close Eps' : '＋ Add / View EP'}</button>}
                <button className="text-emerald-400 whitespace-nowrap" onClick={() => setVocabularyOpen(vocabularyOpen === m.id ? null : m.id)}>🇯🇵 Words</button>
                <button className="text-blue-400" onClick={() => { setEditId(m.id); setForm({ ...EMPTY, ...m }); setFile(null); setVideo480File(null); setVideo1080File(null); setCoverMode('url'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button>
                <button className="text-red-400" onClick={() => del(m)}>Del</button>
              </div>
            </div>
            {open === m.id && <Episodes series={m} />}
            {vocabularyOpen === m.id && <VocabularyManager movie={m} />}
          </div>
        ))}
        {searchQuery.trim() && !list.some((m) => String(m.title || '').toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())) && (
          <p className="text-sm text-gray-400 text-center py-4">ရှာတွေ့သောကား မရှိပါ။</p>
        )}
      </div>
    </div>
  )
}

/* ---------------- Top-ups ---------------- */
function TopupTab() {
  const toast = useToast()
  const [list, setList] = useState([])
  const [imgs, setImgs] = useState({})
  const load = useCallback(async () => {
    const { data } = await supabase.from('topup_requests').select('*, profiles(email)').eq('kind', 'VIP').order('created_at', { ascending: false }).limit(100)
    setList(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  const view = async (r) => {
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(r.receipt_path, 300)
    if (error) return toast.error(error.message)
    setImgs((s) => ({ ...s, [r.id]: data.signedUrl }))
  }
  const approve = async (r) => {
    const { error } = await supabase.rpc('approve_topup', { p_request_id: r.id })
    if (error) toast.error(error.message); else { toast.success('Approved'); load() }
  }
  const reject = async (r) => {
    const { error } = await supabase.rpc('reject_topup', { p_request_id: r.id })
    if (error) toast.error(error.message); else { toast.info('Rejected'); load() }
  }
  return (
    <div className="space-y-2">
      {list.map((r) => (
        <div key={r.id} className="bg-card rounded-lg p-3 text-sm">
          <div className="flex justify-between gap-2 flex-wrap">
            <div><p className="font-medium">{r.package_label} – {r.price}</p><p className="text-xs text-gray-400">{r.profiles?.email} • {new Date(r.created_at).toLocaleString()}</p></div>
            <span className={`pill h-fit ${r.status === 'PENDING' ? 'bg-yellow-600' : r.status === 'APPROVED' ? 'bg-green-600' : 'bg-red-700'}`}>{r.status}</span>
          </div>
          <div className="mt-2 flex gap-2">
            <button className="btn-ghost !py-1" onClick={() => view(r)}>View Receipt</button>
            {r.status === 'PENDING' && <>
              <button className="btn-red !py-1" onClick={() => approve(r)}>Approve</button>
              <button className="btn-ghost !py-1" onClick={() => reject(r)}>Reject</button>
            </>}
          </div>
          {imgs[r.id] && <img src={imgs[r.id]} alt="receipt" className="mt-2 max-h-96 rounded" />}
        </div>
      ))}
      {list.length === 0 && <p className="text-gray-400 text-center">No requests.</p>}
    </div>
  )
}

/* ---------------- Movie requests ---------------- */
function RequestsTab() {
  const toast = useToast()
  const [list, setList] = useState([])
  const load = useCallback(async () => {
    const { data } = await supabase.from('movie_requests').select('*, profiles(email)').order('created_at', { ascending: false }).limit(100)
    setList(data || [])
  }, [])
  useEffect(() => { load() }, [load])
  const mark = async (id, status) => {
    const { error } = await supabase.from('movie_requests').update({ status }).eq('id', id)
    if (error) toast.error(error.message); else load()
  }
  return (
    <div className="space-y-2">
      {list.map((r) => (
        <div key={r.id} className="bg-card rounded-lg p-3 text-sm">
          <div className="flex justify-between gap-2">
            <div><p className="font-medium">{r.title}</p><p className="text-xs text-gray-400">{r.profiles?.email}</p>{r.note && <p className="text-gray-300 mt-1">{r.note}</p>}</div>
            <span className="pill h-fit bg-white/10">{r.status}</span>
          </div>
          {r.status === 'PENDING' && (
            <div className="mt-2 flex gap-2">
              <button className="btn-red !py-1" onClick={() => mark(r.id, 'COMPLETED')}>Completed</button>
              <button className="btn-ghost !py-1" onClick={() => mark(r.id, 'REJECTED')}>Rejected</button>
            </div>
          )}
        </div>
      ))}
      {list.length === 0 && <p className="text-gray-400 text-center">No requests.</p>}
    </div>
  )
}

/* ---------------- Settings ---------------- */
const KEYS = ['marquee_text', 'banner_ad_title', 'banner_ad_image', 'banner_ad_url', 'telegram_contact', 'kpay_info', 'wave_info', 'vip7_price', 'vip30_price']
function SettingsTab() {
  const toast = useToast()
  const { settings, reloadSettings } = useSettings()
  const [vals, setVals] = useState({})
  useEffect(() => setVals(settings), [settings])
  const save = async (e) => {
    e.preventDefault()
    const rows = KEYS.map((key) => ({ key, value: (vals[key] || '').trim() }))
    const { error } = await supabase.from('site_settings').upsert(rows)
    if (error) return toast.error(error.message)
    toast.success('Settings saved'); reloadSettings()
  }
  return (
    <form onSubmit={save} className="bg-card rounded-xl p-4 space-y-3">
      {KEYS.map((k) => (
        <div key={k}>
          <label className="text-xs text-gray-400">{k}</label>
          <input className="input" value={vals[k] || ''} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />
        </div>
      ))}
      <p className="text-xs text-gray-500">Free members see this first-party banner. Set a title and/or HTTPS image URL; use your own Supabase Storage URL for best availability. The destination URL is optional. VIP members never see ads. Third-party pop-up scripts are disabled.</p>
      <button className="btn-red w-full">Save Settings</button>
    </form>
  )
}


/* ---------------- Owner user management ---------------- */
function OwnerUsersTab() {
  const toast = useToast()
  const [users, setUsers] = useState([])
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [allowed, setAllowed] = useState(false)
  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    const isOwner = user?.id === '5a798db8-3cbb-4d43-aa6e-f436818dd8a5'
    setAllowed(isOwner)
    if (!isOwner) return
    const { data, error } = await supabase.from('profiles')
      .select('id,email,is_admin,is_vip,vip_expires_at,created_at')
      .order('created_at', { ascending: false })
    if (error) return toast.error(error.message)
    setUsers(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  const setAdmin = async (u, value) => {
    if (!confirm(`${value ? 'Give admin access to' : 'Remove admin access from'} ${u.email || 'this user'}?`)) return
    setBusyId(u.id)
    const { error } = await supabase.rpc('owner_set_admin', { p_user_id: u.id, p_is_admin: value })
    setBusyId(null)
    if (error) return toast.error(error.message)
    toast.success(value ? 'Admin access granted' : 'Admin access removed')
    load()
  }
  const revokeVip = async (u) => {
    if (!confirm(`Remove VIP from ${u.email || 'this user'} now?`)) return
    setBusyId(u.id)
    const { error } = await supabase.rpc('owner_revoke_vip', { p_user_id: u.id })
    setBusyId(null)
    if (error) return toast.error(error.message)
    toast.success('VIP removed')
    load()
  }
  if (!allowed) return <p className="text-sm text-red-400">Owner access only.</p>
  const filtered = users.filter((u) => String(u.email || '').toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="space-y-3">
    <input className="input w-full" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="အသုံးပြုသူ Email ရှာရန်..." aria-label="Search users by email" />
    <p className="text-xs text-gray-400">အသုံးပြုသူ {filtered.length} / {users.length} ဦး</p>
    {filtered.map((u) => {
      const activeVip = u.is_vip === true && !!u.vip_expires_at && new Date(u.vip_expires_at).getTime() > Date.now()
      return <div key={u.id} className="bg-card rounded-lg p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-sm break-all flex-1">{u.email || 'No email'}</p>
          {activeVip
            ? <span className="pill bg-amber-500/20 text-amber-300">VIP</span>
            : <span className="pill bg-white/10 text-gray-400">FREE</span>}
          {u.is_admin && <span className="pill bg-blue-500/20 text-blue-300">ADMIN</span>}
        </div>
        <p className="text-xs text-gray-400">{activeVip ? `VIP ကုန်ဆုံးမည့်ရက်: ${new Date(u.vip_expires_at).toLocaleString()}` : 'VIP မရှိပါ / သက်တမ်းကုန်ပြီး'}</p>
        <div className="flex flex-wrap gap-2">
          {u.id !== '5a798db8-3cbb-4d43-aa6e-f436818dd8a5' && <button disabled={busyId === u.id} className="btn-ghost !py-1.5" onClick={() => setAdmin(u, !u.is_admin)}>{u.is_admin ? 'Admin ဖြုတ်ရန်' : 'Admin ပေးရန်'}</button>}
          {activeVip && u.id !== '5a798db8-3cbb-4d43-aa6e-f436818dd8a5' && <button disabled={busyId === u.id} className="btn-red !py-1.5" onClick={() => revokeVip(u)}>VIP ဖြုတ်ရန်</button>}
        </div>
      </div>
    })}
    {!filtered.length && <p className="text-sm text-gray-400 text-center py-4">ရှာမတွေ့ပါ။</p>}
  </div>
}

export default function Admin() {
  const [tab, setTab] = useState(0)
  return (
    <main className="admin-page w-full min-w-0 max-w-4xl mx-auto px-3 py-4 space-y-4">
      <h1 className="text-xl font-bold">🛠️ Admin Dashboard</h1>
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TABS.map((t, i) => (
          <button key={t} onClick={() => setTab(i)} className={`pill !py-1.5 ${tab === i ? 'bg-pink' : 'bg-white/10'}`}>{t}</button>
        ))}
      </div>
      {tab === 0 && <ContentTab />}
      {tab === 1 && <TopupTab />}
      {tab === 2 && <RequestsTab />}
      {tab === 3 && <SettingsTab />}
      {tab === 4 && <OwnerUsersTab />}
    </main>
  )
}
