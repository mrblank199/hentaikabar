import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getProgressMap, parseGenres } from '../lib/utils'
import MovieCard, { CardSkeleton } from '../components/MovieCard'

const toProxyUrl = (url) =>
  url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

function Hero({ m }) {
  const posterSrc = toProxyUrl(m.poster_url)
  const genres = parseGenres(m.genre).slice(0, 3)

  return (
    <section className="home-hero relative isolate overflow-hidden rounded-[1.6rem] border border-white/10 bg-card shadow-2xl">
      {posterSrc && <img src={posterSrc} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#09090f] via-[#09090f]/90 to-[#09090f]/25" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#09090f] via-transparent to-black/20" />
      <div className="absolute -right-16 -top-20 -z-10 h-72 w-72 rounded-full bg-pink/20 blur-[100px]" />
      <div className="relative flex min-h-[330px] items-end px-5 py-7 sm:min-h-[390px] sm:px-8 sm:py-9 md:min-h-[460px] md:px-12">
        <div className="max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-pink/30 bg-black/45 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.22em] text-pink backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-pink shadow-[0_0_12px_#D938B8]" />
            Featured tonight
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-md px-2.5 py-1 text-[10px] font-black tracking-wider ${m.content_type === 'SERIES' ? 'bg-blue-500 text-white' : 'bg-pink text-white'}`}>{m.content_type || 'MOVIE'}</span>
            <span className="rounded-md border border-white/15 bg-black/35 px-2.5 py-1 text-[10px] font-semibold text-white/85">👁 {(m.views || 0).toLocaleString()}</span>
            {m.has_1080p && <span className="rounded-md border border-gold/40 bg-gold/15 px-2.5 py-1 text-[10px] font-bold text-gold">👑 VIP 1080P</span>}
            {genres.map(g => <span key={g} className="rounded-md border border-white/15 bg-black/30 px-2.5 py-1 text-[10px] text-white/75">{g}</span>)}
          </div>
          <h1 className="max-w-xl text-3xl font-black leading-[1.08] tracking-tight text-white drop-shadow-lg sm:text-4xl md:text-5xl">{m.title}</h1>
          {m.description && <p className="mt-3 max-w-lg text-xs leading-6 text-white/70 line-clamp-3 sm:text-sm">{m.description}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to={`/watch/${m.id}`} className="hero-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5">▶ <span>Watch Now</span></Link>
            {m.has_1080p && <Link to={`/watch/${m.id}?q=1080`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gold/50 bg-black/45 px-4 py-3 text-sm font-bold text-gold backdrop-blur transition hover:bg-gold hover:text-black">👑 1080p VIP</Link>}
          </div>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[.18em] text-white/35">Hentai Kabar · Your private cinema</p>
        </div>
      </div>
    </section>
  )
}

function SectionHeading({ eyebrow, title, to, link = 'View all', accent = 'pink' }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className={`mb-1 text-[9px] font-extrabold uppercase tracking-[.24em] ${accent === 'gold' ? 'text-gold' : accent === 'blue' ? 'text-blue-400' : 'text-pink'}`}>{eyebrow}</p>
        <h2 className="text-lg font-black tracking-tight text-white sm:text-xl">{title}</h2>
      </div>
      {to && <Link to={to} className="shrink-0 rounded-full border border-white/10 bg-white/[.04] px-3 py-1.5 text-[10px] font-bold text-white/65 transition hover:border-pink/40 hover:text-pink">{link} ↗</Link>}
    </div>
  )
}

export default function Home() {
  const [params] = useSearchParams()
  const q = (params.get('q') || '').trim().toLowerCase()
  const [movies, setMovies] = useState(null)
  const [genre, setGenre] = useState('All')

  useEffect(() => {
    let active = true
    supabase.from('public_movies').select('*').order('created_at', { ascending: false })
      .then(({ data }) => { if (active) setMovies(data || []) })
    return () => { active = false }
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
    <main className="home-shell mx-auto max-w-[1440px] space-y-8 px-3 pb-8 pt-4 sm:space-y-10 sm:px-5 md:px-7">
      {!movies ? <div className="h-[330px] rounded-[1.6rem] skeleton md:h-[460px]" /> : movies[0] && !q && <Hero m={movies[0]} />}

      {!q && <Link to="/topup" className="vip-home-strip group relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-gold/25 bg-gradient-to-r from-[#211b20] via-[#1a171d] to-[#211a13] px-4 py-4 transition hover:border-gold/50 sm:px-6">
        <div className="absolute -right-8 -top-16 h-40 w-40 rounded-full bg-gold/10 blur-3xl transition group-hover:bg-gold/20" />
        <div className="relative flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-2xl text-gold">♛</span>
          <span className="min-w-0"><span className="block text-[9px] font-black uppercase tracking-[.2em] text-gold">Premium Membership</span><span className="mt-0.5 block text-sm font-extrabold text-white sm:text-base">Make every watch feel premium.</span><span className="mt-0.5 block text-[10px] text-white/45">1080p Full HD · Ad-free experience · VIP badge</span></span>
        </div>
        <span className="relative shrink-0 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-4 py-2 text-[10px] font-black text-black shadow-lg shadow-gold/10 transition group-hover:scale-105">Explore VIP ↗</span>
      </Link>}

      {continueItems.length > 0 && !q && (
        <section>
          <SectionHeading eyebrow="Pick up where you left off" title="Continue Watching" />
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {continueItems.map(({ m, pct, ep }) => {
              const thumbSrc = toProxyUrl(m.poster_url)
              return (
                <Link key={m.id} to={`/watch/${m.id}${ep ? `?ep=${ep}` : ''}`} className="group w-[112px] shrink-0 sm:w-32 md:w-36">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-card shadow-lg">
                    {thumbSrc && <img src={thumbSrc} alt={m.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-pink shadow-[0_0_8px_#D938B8]" style={{ width: `${pct}%` }} /></div>
                    <span className="absolute bottom-2 right-2 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white">{Math.round(pct)}%</span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-[11px] font-semibold text-white/80 group-hover:text-pink">{m.title}</p>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-white/[.07] bg-gradient-to-r from-[#17111b] via-[#12121a] to-[#101018] p-4 sm:p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><p className="mb-1 text-[9px] font-extrabold uppercase tracking-[.24em] text-pink">Explore your taste</p><h2 className="text-base font-black text-white sm:text-lg">Browse by Genre</h2></div>
          <Link to="/genres" className="text-[10px] font-bold text-pink hover:text-white">All genres ↗</Link>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 touch-pan-x">
          {dynamicGenres.map((g) => (
            <button key={g} onClick={() => setGenre(g)} className={`genre-chip rounded-full border px-4 py-2 text-[11px] font-bold whitespace-nowrap transition ${genre === g ? 'is-active border-pink bg-pink text-white shadow-[0_4px_18px_rgba(217,56,184,.22)]' : 'border-white/10 bg-white/[.04] text-white/60 hover:border-white/25 hover:text-white'}`}>{g}</button>
          ))}
        </div>
      </section>

      {!q && <>
        <section>
          <SectionHeading eyebrow="Fresh from the collection" title="Latest Releases" to="/browse?sort=newest" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {!movies ? Array.from({length:6},(_,i)=><CardSkeleton key={i}/>) : latestItems.length ? latestItems.map(m=><MovieCard key={m.id} movie={m}/>) : <p className="col-span-full rounded-xl border border-white/10 bg-card p-6 text-center text-sm text-gray-500">No titles in this genre yet.</p>}
          </div>
        </section>
        <section>
          <SectionHeading eyebrow="The crowd is watching" title="Trending Now" to="/browse?sort=trending" accent="gold" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {!movies ? Array.from({length:6},(_,i)=><CardSkeleton key={i}/>) : trendingItems.length ? trendingItems.map(m=><MovieCard key={m.id} movie={m}/>) : <p className="col-span-full rounded-xl border border-white/10 bg-card p-6 text-center text-sm text-gray-500">No titles in this genre yet.</p>}
          </div>
        </section>
        {seriesItems.length > 0 && <section>
          <SectionHeading eyebrow="Long-form stories" title="Series Collection" to="/browse?type=series" accent="blue" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {seriesItems.map(m=><MovieCard key={m.id} movie={m}/>)}
          </div>
        </section>}
      </>}

      <section>
        <SectionHeading eyebrow={q ? 'Search results' : 'Explore everything'} title={q ? 'Matching Titles' : 'Browse All Titles'} to="/browse" link="Advanced filters" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {!movies ? Array.from({ length: 12 }).map((_, i) => <CardSkeleton key={i} />) : filtered.map((m) => <MovieCard key={m.id} movie={m} />)}
        </div>
        {movies && filtered.length === 0 && <div className="rounded-2xl border border-white/10 bg-card px-5 py-12 text-center"><p className="mb-2 text-3xl">🎞️</p><p className="font-bold text-white">No titles found</p><p className="mt-1 text-xs text-gray-500">Try another title or genre.</p></div>}
      </section>
    </main>
  )
}
