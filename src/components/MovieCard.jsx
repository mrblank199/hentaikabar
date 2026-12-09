import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWatchlist } from '../context/AppContext'

export const CardSkeleton = () => <div className="aspect-[2/3] rounded-2xl skeleton" />

const toProxyUrl = (url) =>
  url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

export default function MovieCard({ movie, progress }) {
  const { ids, toggle } = useWatchlist()
  const [imgError, setImgError] = useState(false)
  const saved = ids.has(movie.id)
  const posterSrc = toProxyUrl(movie.poster_url)

  return (
    <Link to={`/watch/${movie.id}`} className="movie-card group relative block min-w-0 overflow-hidden rounded-2xl border border-white/[.08] bg-[#12121A] shadow-lg transition duration-300 hover:-translate-y-1 hover:border-pink/40 hover:shadow-[0_12px_32px_rgba(217,56,184,.12)]">
      <div className="relative aspect-[2/3] overflow-hidden bg-[#171720]">
        {posterSrc && !imgError
          ? <img src={posterSrc} alt={movie.title} loading="lazy" onError={() => setImgError(true)} className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-110" />
          : <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#24202c] to-[#111118] text-4xl">🎬</div>}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/15 to-black/20 opacity-90" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-1.5 p-2">
          <span className={`rounded-md px-2 py-1 text-[8px] font-black tracking-wider shadow-lg sm:text-[9px] ${movie.content_type === 'SERIES' ? 'bg-blue-500 text-white' : 'bg-pink text-white'}`}>{movie.content_type === 'SERIES' ? 'SERIES' : 'MOVIE'}</span>
          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(movie.id) }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/55 text-sm backdrop-blur transition hover:scale-110 hover:bg-black/80" aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'}>
            {saved ? '❤️' : '🤍'}
          </button>
        </div>
        {movie.has_1080p && <span className="absolute right-2 top-12 rounded-md border border-gold/40 bg-black/65 px-2 py-1 text-[8px] font-black tracking-wide text-gold backdrop-blur">👑 1080P</span>}
        <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
          <p className="line-clamp-2 text-[12px] font-extrabold leading-snug text-white drop-shadow sm:text-sm">{movie.title}</p>
          <div className="mt-2 flex items-center justify-between gap-1 text-[9px] font-semibold text-white/65 sm:text-[10px]">
            <span className="truncate">👁 {(movie.views ?? 0).toLocaleString()} views</span>
            <span className="shrink-0 rounded-md border border-gold/25 bg-gold/15 px-1.5 py-0.5 text-gold">🪙 {movie.coin_cost ?? 0}</span>
          </div>
        </div>
        {progress > 0 && <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-pink shadow-[0_0_8px_#D938B8]" style={{ width: `${Math.min(100, progress)}%` }} /></div>}
        <div className="pointer-events-none absolute inset-0 border border-white/0 transition group-hover:border-pink/35" />
      </div>
    </Link>
  )
}
