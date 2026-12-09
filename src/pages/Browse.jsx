import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { parseGenres } from '../lib/utils'
import MovieCard, { CardSkeleton } from '../components/MovieCard'
import BannerAd from '../components/BannerAd'
import { useLanguage } from '../context/AppContext'

export default function Browse() {
  const { t } = useLanguage()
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
  return (
    <main className="premium-page mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 md:px-7">
      <section className="page-intro-panel">
        <div>
          <p className="premium-eyebrow">{t('THE COLLECTION')}</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{t('Discover Stories.')}</h1>
          <p className="mt-2 max-w-xl text-sm text-gray-400">{t('Find your next favourite movie or series in the Hentai Kabar collection.')}</p>
        </div>
        <div className="intro-count"><strong>{movies ? results.length : '—'}</strong><span>{t('titles')}</span></div>
      </section>
      <section className="filter-panel space-y-4">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {['All', ...genres].map(g => <button key={g} onClick={() => update('genre', g)} className={`genre-chip rounded-full border px-4 py-2 text-[11px] font-bold whitespace-nowrap transition ${genre === g ? 'is-active border-pink bg-pink text-white shadow-[0_4px_18px_rgba(217,56,184,.22)]' : 'border-white/10 bg-white/[.04] text-white/60 hover:border-white/25 hover:text-white'}`}>{g}</button>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full border border-white/10 bg-black/25 p-1">
            {[['all',t('All')],['movie',t('Movies')],['series',t('Series')]].map(([v,label]) => <button key={v} onClick={() => update('type',v)} className={`rounded-full px-4 py-2 text-[11px] font-bold transition ${type === v ? 'bg-white text-black shadow' : 'text-gray-400 hover:text-white'}`}>{label}</button>)}
          </div>
          <div className="flex items-center gap-2">
            {q && <button onClick={() => update('q','')} className="text-xs text-pink px-2">{t('Clear search ×')}</button>}
            <select aria-label="Sort titles" value={sort} onChange={e => update('sort',e.target.value)} className="rounded-full border border-white/10 bg-[#171720] px-4 py-2.5 text-xs text-gray-200 outline-none focus:border-pink/50">
              <option value="newest">{t('Recently Added')}</option><option value="trending">{t('Most Watched')}</option><option value="az">A–Z</option>
            </select>
          </div>
        </div>
      </section>
      <BannerAd />
      <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-widest text-gray-500">{q ? `Results for “${q}”` : genre === 'All' ? 'All titles' : genre}</p><span className="text-xs text-gray-500">{movies ? results.length : '…'} results</span></div>
      {!movies ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">{Array.from({length:12},(_,i)=><CardSkeleton key={i}/>)}</div>
        : results.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">{results.map(m=><MovieCard key={m.id} movie={m}/>)}</div>
        : <div className="empty-premium"><p className="text-4xl mb-3">⌕</p><p className="font-bold text-white">{t('No titles found')}</p><p className="text-sm text-gray-500 mt-1">{t('Try another genre or search term.')}</p><Link to="/" className="inline-flex mt-4 text-pink text-sm font-bold">{t('Back to Home ↗').replace(' ↗', '')}</Link></div>}
    </main>
  )
}
