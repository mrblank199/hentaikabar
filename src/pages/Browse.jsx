import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { parseGenres } from '../lib/utils'
import MovieCard, { CardSkeleton } from '../components/MovieCard'

export default function Browse() {
  const [params, setParams] = useSearchParams()
  const [movies, setMovies] = useState(null)
  const genre = params.get('genre') || 'All'
  const type = params.get('type') || 'all'
  const sort = params.get('sort') || 'newest'
  const q = (params.get('q') || '').trim().toLowerCase()
  useEffect(() => {
    let active = true
    supabase.from('public_movies').select('*').then(({ data, error }) => { if (active) setMovies(error ? [] : data || []) })
    return () => { active = false }
  }, [])
  const genres = useMemo(() => Array.from(new Set((movies || []).flatMap(m => parseGenres(m.genre)))).sort(), [movies])
  const results = useMemo(() => {
    const list = (movies || []).filter(m =>
      (genre === 'All' || parseGenres(m.genre).some(g => g.toLowerCase() === genre.toLowerCase())) &&
      (type === 'all' || (type === 'series' ? m.content_type === 'SERIES' : m.content_type !== 'SERIES')) &&
      (!q || (m.title || '').toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q) || (m.genre || '').toLowerCase().includes(q))
    )
    return list.sort((a, b) => sort === 'trending' ? (b.views || 0) - (a.views || 0) : sort === 'az' ? (a.title || '').localeCompare(b.title || '') : new Date(b.created_at || 0) - new Date(a.created_at || 0))
  }, [movies, genre, type, sort, q])
  const update = (key, value) => {
    const next = new URLSearchParams(params)
    if (!value || (key === 'genre' && value === 'All') || (key === 'type' && value === 'all')) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  return <main className="max-w-7xl mx-auto px-3 py-6 space-y-5">
    <div className="flex items-end justify-between gap-3 flex-wrap">
      <div><p className="text-xs uppercase tracking-[.25em] text-pink font-bold">Discover</p><h1 className="text-2xl md:text-3xl font-extrabold">Browse Library</h1><p className="text-sm text-gray-400 mt-1">Find your next movie or series.</p></div>
      <span className="text-xs text-gray-400">{movies ? results.length : '…'} titles</span>
    </div>
    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
      {['All', ...genres].map(g => <button key={g} onClick={() => update('genre', g)} className={`pill border ${genre === g ? 'bg-pink border-pink text-white' : 'border-white/15 text-gray-300'}`}>{g}</button>)}
    </div>
    <div className="flex gap-2 flex-wrap">
      <div className="flex rounded-lg bg-card p-1">
        {[['all','All'],['movie','Movies'],['series','Series']].map(([v,label]) => <button key={v} onClick={() => update('type',v)} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${type === v ? 'bg-pink text-white' : 'text-gray-400'}`}>{label}</button>)}
      </div>
      <select aria-label="Sort titles" value={sort} onChange={e => update('sort',e.target.value)} className="rounded-lg bg-card border border-white/10 px-3 py-2 text-xs text-gray-200 outline-none">
        <option value="newest">Newest</option><option value="trending">Trending</option><option value="az">A–Z</option>
      </select>
      {q && <button onClick={() => update('q','')} className="text-xs text-pink px-2">Clear search ×</button>}
    </div>
    {!movies ? <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">{Array.from({length:10},(_,i)=><CardSkeleton key={i}/>)}</div>
      : results.length ? <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">{results.map(m=><MovieCard key={m.id} movie={m}/>)}</div>
      : <div className="rounded-2xl border border-white/10 bg-card p-10 text-center"><p className="text-3xl mb-2">🎞️</p><p className="font-semibold">No titles found</p><p className="text-sm text-gray-400 mt-1">Try another genre or search term.</p><Link to="/" className="inline-block text-pink text-sm mt-4">Back home</Link></div>}
  </main>
}
