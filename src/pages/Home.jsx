import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getProgressMap, parseGenres } from '../lib/utils'
import MovieCard, { CardSkeleton } from '../components/MovieCard'

const toProxyUrl = (url) =>
  url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

function Hero({ m }) {
  const posterSrc = toProxyUrl(m.poster_url)
  return (
    <div className="relative rounded-2xl overflow-hidden min-h-[250px] md:min-h-[420px] flex items-end bg-card">
      {posterSrc && <img src={posterSrc} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-bg/90 via-transparent to-transparent" />
      <div className="relative p-4 md:p-8 max-w-xl">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span className={`pill font-bold ${m.content_type === 'SERIES' ? 'bg-blue-600' : 'bg-pink'}`}>{m.content_type}</span>
          <span className="pill bg-white/15">👁 {m.views}</span>
          {parseGenres(m.genre).slice(0, 3).map((g) => <span key={g} className="pill bg-white/10">{g}</span>)}
        </div>
        <h1 className="text-2xl md:text-4xl font-extrabold mb-2">{m.title}</h1>
        <p className="text-sm text-gray-300 line-clamp-2 mb-4 leading-relaxed">{m.description}</p>
        <div className="flex gap-2 flex-wrap">
          <Link to={`/watch/${m.id}`} className="btn-red">▶ Watch Free (480p)</Link>
          {m.has_1080p && <Link to={`/watch/${m.id}?q=1080`} className="btn-gold">👑 1080p VIP</Link>}
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const [params] = useSearchParams()
  const q = (params.get('q') || '').trim().toLowerCase()
  const [movies, setMovies] = useState(null)
  const [genre, setGenre] = useState('All')

  useEffect(() => {
    supabase.from('public_movies').select('*').order('created_at', { ascending: false })
      .then(({ data }) => setMovies(data || []))
  }, [])

  const dynamicGenres = useMemo(() => {
    const set = new Set()
    ;(movies || []).forEach((m) => parseGenres(m.genre).forEach((g) => set.add(g)))
    return ['All', ...Array.from(set)]
  }, [movies])

  const filtered = useMemo(() => (movies || []).filter((m) =>
    (genre === 'All' || parseGenres(m.genre).some((g) => g.toLowerCase() === genre.toLowerCase())) &&
    (!q || (m.title || '').toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q) || (m.genre || '').toLowerCase().includes(q))
  ), [movies, genre, q])

  const latestItems = useMemo(() => [...filtered].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, 10), [filtered])
  const trendingItems = useMemo(() => [...filtered].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10), [filtered])
  const seriesItems = useMemo(() => filtered.filter((m) => m.content_type === 'SERIES').slice(0, 10), [filtered])

  const continueItems = useMemo(() => {
    if (!movies) return []
    const map = getProgressMap()
    return Object.entries(map)
      .filter(([, v]) => v.duration > 0 && v.time > 5 && v.time / v.duration < 0.95)
      .sort((a, b) => b[1].updated - a[1].updated)
      .map(([id, v]) => ({ m: movies.find((x) => x.id === id), pct: (v.time / v.duration) * 100, ep: v.epId }))
      .filter((x) => x.m).slice(0, 15)
  }, [movies])

  return (
    <main className="max-w-7xl mx-auto px-3 py-4 space-y-6">
      {!movies ? <div className="h-[250px] md:h-[420px] rounded-2xl skeleton" /> : movies[0] && !q && <Hero m={movies[0]} /> }

      {continueItems.length > 0 && !q && (
        <section>
          <h2 className="font-bold mb-2">▶ Continue Watching</h2>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {continueItems.map(({ m, pct, ep }) => {
              const thumbSrc = toProxyUrl(m.poster_url)
              return (
                <Link key={m.id} to={`/watch/${m.id}${ep ? `?ep=${ep}` : ''}`} className="shrink-0 w-28 md:w-36">
                  <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-card">
                    {thumbSrc && <img src={thumbSrc} alt={m.title} className="h-full w-full object-cover" loading="lazy" />}
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-white/25"><div className="h-full bg-pink" style={{ width: `${pct}%` }} /></div>
                  </div>
                  <p className="text-xs mt-1 line-clamp-1">{m.title}</p>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-[10px] uppercase tracking-[.22em] text-pink font-bold">Find your vibe</p><h2 className="font-bold text-lg">Browse by Genre</h2></div>
          <Link to="/genres" className="text-xs text-pink hover:text-white">All genres →</Link>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 touch-pan-x">
          {dynamicGenres.map((g) => (
            <button key={g} onClick={() => setGenre(g)} className={`pill border ${genre === g ? 'bg-pink text-white border-pink' : 'border-white/15 text-gray-300'}`}>{g}</button>
          ))}
        </div>
      </section>

      {!q && <>
        <section className="space-y-3">
          <div className="flex items-end justify-between"><div><p className="text-[10px] uppercase tracking-[.22em] text-pink font-bold">Fresh drops</p><h2 className="text-lg font-bold">Latest Releases</h2></div><Link to="/browse?sort=newest" className="text-xs text-pink">See all →</Link></div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {!movies ? Array.from({length:4},(_,i)=><CardSkeleton key={i}/>) : latestItems.length ? latestItems.map(m=><MovieCard key={m.id} movie={m}/>) : <p className="col-span-full text-sm text-gray-500 py-5">No titles in this genre yet.</p>}
          </div>
        </section>
        <section className="space-y-3">
          <div className="flex items-end justify-between"><div><p className="text-[10px] uppercase tracking-[.22em] text-gold font-bold">Most watched</p><h2 className="text-lg font-bold">Trending Now</h2></div><Link to="/browse?sort=trending" className="text-xs text-pink">See all →</Link></div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {!movies ? Array.from({length:4},(_,i)=><CardSkeleton key={i}/>) : trendingItems.length ? trendingItems.map(m=><MovieCard key={m.id} movie={m}/>) : <p className="col-span-full text-sm text-gray-500 py-5">No titles in this genre yet.</p>}
          </div>
        </section>
        {seriesItems.length > 0 && <section className="space-y-3">
          <div className="flex items-end justify-between"><div><p className="text-[10px] uppercase tracking-[.22em] text-blue-400 font-bold">Long-form stories</p><h2 className="text-lg font-bold">Series</h2></div><Link to="/browse?type=series" className="text-xs text-pink">See all →</Link></div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {seriesItems.map(m=><MovieCard key={m.id} movie={m}/>)}
          </div>
        </section>}
      </>}

      <section className="space-y-3">
        <div className="flex items-end justify-between"><div><p className="text-[10px] uppercase tracking-[.22em] text-pink font-bold">{q ? 'Search results' : 'Full collection'}</p><h2 className="text-lg font-bold">{q ? 'Matching Titles' : 'Browse All Titles'}</h2></div><Link to="/browse" className="text-xs text-pink">Advanced filters →</Link></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {!movies ? Array.from({ length: 10 }).map((_, i) => <CardSkeleton key={i} />) : filtered.map((m) => <MovieCard key={m.id} movie={m} />)}
        </div>
        {movies && filtered.length === 0 && <p className="text-center text-gray-400 py-10">No results found.</p>}
      </section>
    </main>
  )
}
