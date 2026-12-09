import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWatchlist } from '../context/AppContext'
import { parseGenres } from '../lib/utils'

export const CardSkeleton = () => <div className="aspect-[2/3] rounded-xl skeleton" />

const toProxyUrl = (url) => url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

export default function MovieCard({ movie, progress }) {
  const { ids, toggle } = useWatchlist()
  const [imgError, setImgError] = useState(false)
  const saved = ids.has(movie.id)
  const posterSrc = toProxyUrl(movie.poster_url)
  const genres = parseGenres(movie.genre).slice(0, 2)

  return <article className="movie-card group relative min-w-0">
    <Link to={`/watch/${movie.id}`} className="poster-frame relative block aspect-[2/3] overflow-hidden rounded-xl border border-white/[.09] bg-[#171720] transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25">
      {posterSrc && !imgError ? <img src={posterSrc} alt={movie.title} loading="lazy" onError={() => setImgError(true)} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]" /> : <div className="poster-fallback">HK</div>}
      <div className="poster-vignette absolute inset-0" />
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-1.5 p-2">
        <span className={`poster-type ${movie.content_type === 'SERIES' ? 'series' : ''}`}>{movie.content_type === 'SERIES' ? 'SERIES' : 'FILM'}</span>
        {movie.has_1080p && <span className="poster-quality">1080P</span>}
      </div>
      <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
        {genres.length > 0 && <div className="mb-1.5 flex flex-wrap gap-1">{genres.map((genre) => <span key={genre} className="poster-genre">{genre}</span>)}</div>}
        <p className="line-clamp-2 text-[12px] font-bold leading-snug text-white sm:text-sm">{movie.title}</p>
        <div className="mt-2 flex items-center justify-between gap-1 text-[9px] font-medium text-white/65 sm:text-[10px]">
          <span className="truncate">{(movie.views ?? 0).toLocaleString()} views</span>
          <span className="shrink-0 rounded border border-white/15 bg-black/55 px-1.5 py-0.5 text-white/80">{movie.coin_cost ?? 0} coins</span>
        </div>
      </div>
      {progress > 0 && <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-pink" style={{ width: `${Math.min(100, progress)}%` }} /></div>}
    </Link>
    <button onClick={() => toggle(movie.id)} className="watchlist-float absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-sm backdrop-blur transition hover:border-pink/60" aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'}>{saved ? '♥' : '+'}</button>
  </article>
}
