import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWatchlist, useLanguage } from '../context/AppContext'
import { parseGenres } from '../lib/utils'

export const CardSkeleton = () => (
  <div className="movie-card-skeleton">
    <div className="aspect-[2/3] rounded-2xl skeleton" />
    <div className="mt-2.5 h-3 w-4/5 rounded skeleton" />
    <div className="mt-2 h-2.5 w-2/5 rounded skeleton" />
  </div>
)

const toProxyUrl = (url) => url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

export default function MovieCard({ movie, progress }) {
  const { ids, toggle } = useWatchlist()
  const { t } = useLanguage()
  const [imgError, setImgError] = useState(false)
  const saved = ids.has(movie.id)
  const posterSrc = toProxyUrl(movie.poster_url)
  const genres = parseGenres(movie.genre).slice(0, 2)
  const isSeries = movie.content_type === 'SERIES'
  const views = Number(movie.views) || 0

  return (
    <article className="movie-card group">
      <div className="movie-card-art">
        <Link to={`/watch/${movie.id}`} className="movie-card-poster" aria-label={`Watch ${movie.title}`}>
          {posterSrc && !imgError
            ? <img src={posterSrc} alt={movie.title} loading="lazy" onError={() => setImgError(true)} />
            : <div className="poster-fallback"><span>HK</span><small>{t('Poster unavailable')}</small></div>}
          <div className="movie-card-topline">
            <span className={isSeries ? 'movie-card-type is-series' : 'movie-card-type'}>{isSeries ? t('SERIES') : t('FILM')}</span>
            {movie.has_1080p && <span className="movie-card-quality">1080P</span>}
          </div>
          {progress > 0 && <div className="movie-card-progress"><span style={{ width: `${Math.min(100, progress)}%` }} /></div>}
        </Link>
        <button
          type="button"
          onClick={() => toggle(movie.id)}
          className="movie-card-save"
          aria-label={saved ? t('Remove from watchlist') : t('Add to watchlist')}
          aria-pressed={saved}
        >{saved ? '♥' : '+'}</button>
      </div>

      <div className="movie-card-info">
        <Link to={`/watch/${movie.id}`} className="movie-card-title" title={movie.title}>{movie.title}</Link>
        <div className="movie-card-genres" aria-label={t('Genres')}>
          {genres.length
            ? genres.map((genre) => <span key={genre}>{genre}</span>)
            : <span className="is-muted">{isSeries ? t('Series') : t('Movie')}</span>}
        </div>
        <div className="movie-card-details">
          <span className="movie-card-views">{views.toLocaleString()} {t('views')}</span>
          <span className={`movie-card-access ${String(movie.access_type || (Number(movie.coin_cost) > 0 ? 'VIP' : 'FREE')).toUpperCase() === 'VIP' ? 'is-vip' : 'is-free'}`}>{String(movie.access_type || (Number(movie.coin_cost) > 0 ? 'VIP' : 'FREE')).toUpperCase() === 'VIP' ? 'VIP Exclusive' : 'Free'}</span>
        </div>
      </div>
    </article>
  )
}
