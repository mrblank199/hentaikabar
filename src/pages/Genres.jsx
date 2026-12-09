import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { parseGenres } from '../lib/utils'
import { useLanguage } from '../context/AppContext'

export default function Genres() {
  const { t } = useLanguage()
  const [movies, setMovies] = useState(null)
  useEffect(() => {
    let active = true
    supabase.from('public_movies').select('genre').then(({ data }) => { if (active) setMovies(data || []) })
    return () => { active = false }
  }, [])
  const items = useMemo(() => {
    const counts = new Map()
    ;(movies || []).forEach(m => parseGenres(m.genre).forEach(g => counts.set(g, (counts.get(g) || 0) + 1)))
    return Array.from(counts, ([name,count]) => ({name,count})).sort((a,b) => a.name.localeCompare(b.name))
  }, [movies])
  return <main className="max-w-7xl mx-auto px-3 py-6 space-y-5">
    <div><p className="text-xs uppercase tracking-[.25em] text-pink font-bold">{t('Explore by mood')}</p><h1 className="text-2xl md:text-3xl font-extrabold">{t('Genres')}</h1><p className="text-sm text-gray-400 mt-1">{t('Choose a category to explore the library.')}</p></div>
    {!movies ? <div className="text-sm text-gray-400 py-10 text-center">{t('Loading genres…')}</div> : items.length ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {items.map(({name,count},i) => <Link key={name} to={`/browse?genre=${encodeURIComponent(name)}`} className="group rounded-xl border border-white/10 bg-card p-4 hover:border-pink/60 hover:bg-pink/5 transition">
        <div className="flex items-center justify-between"><span className="text-2xl">{['🎬','🌙','🔥','💫','🎭','💎'][i%6]}</span><span className="text-[11px] text-gray-500">{count} titles</span></div>
        <h2 className="font-bold mt-3 group-hover:text-pink">{name}</h2><p className="text-xs text-gray-500 mt-1">{t('Explore collection →').replace(' →', '')}</p>
      </Link>)}
    </div> : <p className="text-center text-gray-400 py-10">{t('No genres available yet.')}</p>}
  </main>
}
