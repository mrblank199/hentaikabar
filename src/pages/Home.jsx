import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getProgressMap, parseGenres } from '../lib/utils'
import MovieCard, { CardSkeleton } from '../components/MovieCard'
import BannerAd from '../components/BannerAd'
import { useLanguage } from '../context/AppContext'

const toProxyUrl = (url) => url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

function Hero({ movie }) {
  const { t } = useLanguage()
  const poster = toProxyUrl(movie.poster_url)
  const genres = parseGenres(movie.genre).slice(0, 3)
  return (
    <section className="editorial-hero">
      <div className="editorial-copy">
        <p className="editorial-kicker"><span /> {t('NOW SHOWING')}</p>
        <div className="editorial-meta">
          <span>{t(movie.content_type === 'SERIES' ? 'SERIES' : 'MOVIE')}</span>
          {movie.has_1080p && <span className="editorial-vip">{t('1080P AVAILABLE')}</span>}
          {genres.map((genre) => <span key={genre}>{genre}</span>)}
        </div>
        <h1>{movie.title}</h1>
        {movie.description && <p className="editorial-description">{movie.description}</p>}
        <div className="editorial-actions">
          <Link to={`/watch/${movie.id}`} className="editorial-watch">{t('Watch title')} <span>→</span></Link>
          {movie.has_1080p && <Link to={`/watch/${movie.id}?q=1080`} className="editorial-quality">1080p VIP</Link>}
        </div>
        <p className="editorial-footnote">HENTAI KABAR <span>·</span> {t('CURATED FOR YOUR NEXT WATCH')}</p>
      </div>
      {poster && <Link to={`/watch/${movie.id}`} className="editorial-poster" aria-label={`Watch ${movie.title}`}><img src={poster} alt={movie.title} fetchPriority="high" /><span className="editorial-poster-shade" /></Link>}
    </section>
  )
}

function SectionHeading({ eyebrow, title, to, link = 'View all' }) {
  const { t } = useLanguage()
  return (
    <div className="collection-heading">
      <div><p>{eyebrow}</p><h2>{title}</h2></div>
      {to && <Link to={to}>{link} <span>→</span></Link>}
    </div>
  )
}

export default function Home() {
  const { t } = useLanguage()
  const [params] = useSearchParams()
  const q = (params.get('q') || '').trim().toLowerCase()
  const [movies, setMovies] = useState(null)
  const [genre, setGenre] = useState('All')
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true
    supabase.from('public_movies').select('*').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return
        setMovies(data || [])
        setLoadError(Boolean(error))
      })
    return () => { active = false }
  }, [])

  const dynamicGenres = useMemo(() => {
    const set = new Set()
    ;(movies || []).forEach((movie) => parseGenres(movie.genre).forEach((g) => set.add(g)))
    return ['All', ...Array.from(set)]
  }, [movies])

  const filtered = useMemo(() => (movies || []).filter((movie) =>
    (genre === 'All' || parseGenres(movie.genre).some((g) => g.toLowerCase() === genre.toLowerCase())) &&
    (!q || (movie.title || '').toLowerCase().includes(q) || (movie.description || '').toLowerCase().includes(q) || (movie.genre || '').toLowerCase().includes(q))
  ), [movies, genre, q])

  const latestItems = useMemo(() => [...filtered].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, 10), [filtered])
  const trendingItems = useMemo(() => [...filtered].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10), [filtered])
  const seriesItems = useMemo(() => filtered.filter((movie) => movie.content_type === 'SERIES').slice(0, 10), [filtered])
  const continueItems = useMemo(() => {
    if (!movies) return []
    return Object.entries(getProgressMap())
      .filter(([, value]) => value.duration > 0 && value.time > 5 && value.time / value.duration < 0.95)
      .sort((a, b) => b[1].updated - a[1].updated)
      .map(([id, value]) => ({ movie: movies.find((item) => item.id === id), pct: (value.time / value.duration) * 100, ep: value.epId }))
      .filter((item) => item.movie).slice(0, 15)
  }, [movies])

  const grid = (items, skeletonCount = 6) => !movies
    ? Array.from({ length: skeletonCount }, (_, index) => <CardSkeleton key={index} />)
    : items.map((movie) => <MovieCard key={movie.id} movie={movie} />)

  return (
    <main className="home-shell editorial-home">
      {!movies ? <div className="editorial-hero-skeleton skeleton" /> : !q && movies[0] && <Hero movie={movies[0]} />}

      {!q && <Link to="/topup" className="membership-inline">
        <span className="membership-inline-label">MEMBERSHIP</span>
        <span className="membership-inline-copy"><strong>{t('Go further with VIP')}</strong><small>{t('1080p playback on supported titles and an ad-free experience.')}</small></span>
        <span className="membership-inline-link">{t('View plans')} →</span>
      </Link>}

      {!q && <BannerAd />}

      {continueItems.length > 0 && !q && <section className="collection-section">
        <SectionHeading eyebrow={t('RESUME')} title={t('Continue watching')} />
        <div className="continue-row">
          {continueItems.map(({ movie, pct, ep }) => {
            const poster = toProxyUrl(movie.poster_url)
            return <Link key={movie.id} to={`/watch/${movie.id}${ep ? `?ep=${ep}` : ''}`} className="continue-card">
              <div className="continue-poster">{poster && <img src={poster} alt={movie.title} loading="lazy" />}<span className="continue-progress"><i style={{ width: `${pct}%` }} /></span></div>
              <strong>{movie.title}</strong><small>{Math.round(pct)}% watched</small>
            </Link>
          })}
        </div>
      </section>}

      <section className="genre-section">
        <div className="genre-heading"><div><p>{t('FIND YOUR NEXT WATCH')}</p><h2>{t('Browse by genre')}</h2></div><Link to="/genres">{t('All genres')} →</Link></div>
        <div className="genre-row">
          {dynamicGenres.map((item) => <button key={item} onClick={() => setGenre(item)} className={genre === item ? 'genre-filter is-selected' : 'genre-filter'}>{item}</button>)}
        </div>
      </section>

      {!q && <>
        <section className="collection-section">
          <SectionHeading eyebrow={t('JUST ADDED')} title={t('Latest releases')} to="/browse?sort=newest" />
          <div className="editorial-grid">{!movies ? grid([], 6) : latestItems.length ? grid(latestItems) : <p className="collection-empty">No titles in this genre yet.</p>}</div>
        </section>
        <section className="collection-section">
          <SectionHeading eyebrow={t('POPULAR WITH MEMBERS')} title={t('Most watched')} to="/browse?sort=trending" />
          <div className="editorial-grid">{!movies ? grid([], 6) : trendingItems.length ? grid(trendingItems) : <p className="collection-empty">No titles available yet.</p>}</div>
        </section>
        {seriesItems.length > 0 && <section className="collection-section">
          <SectionHeading eyebrow={t('EPISODIC STORIES')} title={t('Series')} to="/browse?type=series" />
          <div className="editorial-grid">{grid(seriesItems)}</div>
        </section>}
      </>}

      <section className="collection-section">
        <SectionHeading eyebrow={t(q ? 'SEARCH' : 'THE LIBRARY')} title={t(q ? 'Search results' : 'Explore the collection')} to="/browse" link={t('All titles')} />
        <div className="editorial-grid">{!movies ? grid([], 12) : filtered.length ? grid(filtered) : <p className="collection-empty">{loadError ? 'Could not load titles. Please refresh and try again.' : 'No matching titles. Try a different search or genre.'}</p>}</div>
      </section>
    </main>
  )
}
