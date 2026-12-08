import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWatchlist } from '../context/AppContext'

export const CardSkeleton = () => <div className="aspect-[2/3] rounded-xl skeleton" />

const toProxyUrl = (url) =>
  url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

export default function MovieCard({ movie, progress }) {
  const { ids, toggle } = useWatchlist()
  const [imgError, setImgError] = useState(false)
  const saved = ids.has(movie.id)
  const posterSrc = toProxyUrl(movie.poster_url)

  return (
    <Link to={`/watch/${movie.id}`} className="group relative block rounded-xl overflow-hidden bg-card">
      <div className="aspect-[2/3] overflow-hidden bg-card">
        {posterSrc && !imgError
          ? <img src={posterSrc} alt={movie.title} loading="lazy" onError={() => setImgError(true)} className="h-full w-full object-cover transition duration-300 group-hover:scale-110" />
          : <div className="h-full w-full flex items-center justify-center text-4xl">🎬</div>}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/30" />
      <span className={`absolute top-2 left-2 pill !py-0.5 text-[10px] font-bold ${movie.content_type === 'SERIES' ? 'bg-blue-600' : 'bg-pink'}`}>{movie.content_type}</span>
      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(movie.id) }}
        className="absolute top-1.5 right-1.5 h-8 w-8 rounded-full bg-black/60 flex items-center justify-center text-base" aria-label="Watchlist">
        {saved ? '❤️' : '🤍'}
      </button>
      <div className="absolute bottom-0 inset-x-0 p-2">
        <p className="text-sm font-semibold line-clamp-2 leading-tight">{movie.title}</p>
        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-gray-300 flex-wrap">
          <span className="rounded bg-white/20 px-1">{movie.has_1080p ? '1080p' : '480p'}</span>
          <span>👁️ {movie.views ?? 0}</span>
          <span className="ml-auto rounded bg-gold/90 text-black font-bold px-1">🪙 {movie.coin_cost}</span>
        </div>
      </div>
      {progress > 0 && (
        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
          <div className="h-full bg-pink" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      )}
    </Link>
  )
}
