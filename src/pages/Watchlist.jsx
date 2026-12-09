import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth, useWatchlist } from '../context/AppContext'
import MovieCard, { CardSkeleton } from '../components/MovieCard'
import { useLanguage } from '../context/AppContext'

export default function Watchlist() {
  const { t } = useLanguage()
  const { user, loading, openAuth } = useAuth()
  const { ids } = useWatchlist()
  const [movies, setMovies] = useState(null)

  useEffect(() => {
    if (!user) return setMovies(null)
    const list = [...ids]
    if (!list.length) return setMovies([])
    supabase.from('public_movies').select('*').in('id', list).then(({ data }) => setMovies(data || []))
  }, [user, ids])

  if (!loading && !user) return (
    <div className="p-10 text-center">
      <p className="mb-3 text-gray-300">{t('Log in to see your watchlist.')}</p>
      <button className="btn-red" onClick={() => openAuth('login')}>{t('Login')}</button>
    </div>
  )
  return (
    <main className="max-w-7xl mx-auto px-3 py-4">
      <h1 className="text-xl font-bold mb-4">❤️ {t('My List')}</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {movies === null ? Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} />) : movies.map((m) => <MovieCard key={m.id} movie={m} />)}
      </div>
      {movies?.length === 0 && <p className="text-center text-gray-400 py-10">{t('Nothing saved yet.')}</p>}
    </main>
  )
}
