import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWatchlist } from '../context/AppContext'
import { parseGenres } from '../lib/utils'

export const CardSkeleton = () => <div className="aspect-[2/3] rounded-2xl skeleton" />

const toProxyUrl = (url) =>
  url ? url.replace(/^https:\/\/[^/]+\.supabase\.co\/storage\//, '/sb-storage/') : ''

export default function MovieCard({ movie, progress }) {
  const { ids, toggle } = useWatchlist()
  const [imgError, setImgError] = useState(false)
  const saved = ids.has(movie.id)
  const posterSrc = toProxyUrl(movie.poster_url)
  const genres = parseGenres(movie.genre).slice(0, 2)

  return (
    <article className="movie-card group relative min-w-0">
      <Link to={`/watch/${movie.id}`} className="poster-frame relative block aspect-[2/3] overflow-hidden rounded-2xl border border-white/[.09] bg-[#171720] shadow-[0_8px_24px_rgba(0,0,0,.22)] transition duration-300 group-hover:-translate-y-1 group-hover:border-pink/40 group-hover:shadow-[0_16px_38px_rgba(217,56,184,.14)]">
        {posterSrc && !imgError
          ? <img src={posterSrc} alt={movie.title} loading="lazy" onError={() => setImgError(true)} className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]" />
          : <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#292333] via-[#191721] to-[#101016] text-4xl">🎬</div>}
        <div className="poster-vignette absolute inset-0" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-1.5 p-2.5">
          <span className={`rounded-md px-2 py-1 text-[8px] font-black tracking-wider shadow-lg sm:text-[9px] ${movie.content_type === 'SERIES' ? 'bg-blue-500/90 text-white' : 'bg-pink/95 text-white'}`}>{movie.content_type === 'SERIES' ? 'SERIES' : 'MOVIE'}</span>
          {movie.has_1080p && <span className="rounded-md border border-gold/45 bg-black/60 px-2 py-1 text-[8px] font-black tracking-wide text-gold backdrop-blur">1080P ✦</span>}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
          {genres.length > 0 && <div className="mb-1.5 flex flex-wrap gap-1">{genres.map(g => <span key={g} className="rounded bg-black/40 px-1.5 py-0.5 text-[8px] font-semibold text-white/75 backdrop-blur">{g}</span>)}</div>}
          <p className="line-clamp-2 text-[12px] font-extrabold leading-snug text-white drop-shadow sm:text-sm">{movie.title}</p>
          <div className="mt-2 flex items-center justify-between gap-1 text-[9px] font-semibold text-white/65 sm:text-[10px]">
            <span className="truncate">◉ {(movie.views ?? 0).toLocaleString()}</span>
            <span className="shrink-0 rounded-md border border-gold/25 bg-black/45 px-1.5 py-0.5 text-gold">🪙 {movie.coin_cost ?? 0}</span>
          </div>
        </div>
        {progress > 0 && <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-pink shadow-[0_0_8px_#D938B8]" style={{ width: `${Math.min(100, progress)}%` }} /></div>}
      </Link>
      <button onClick={() => toggle(movie.id)} className="watchlist-float absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-sm backdrop-blur transition hover:scale-110 hover:border-pink/50 hover:bg-black/80" aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'}>
        {saved ? '♥' : '＋'}
      </button>
    </article>
  )
}
