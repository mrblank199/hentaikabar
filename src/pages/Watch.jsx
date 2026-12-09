import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useToast, useWatchlist } from '../context/AppContext'
import { getProgressMap, parseGenres } from '../lib/utils'
import VideoPlayer from '../components/VideoPlayer'
import BannerAd from '../components/BannerAd'
import Modal from '../components/Modal'

export default function Watch() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const { user, vip, openAuth, refreshProfile, profile } = useAuth()
  const toast = useToast()
  const { ids, toggle } = useWatchlist()

  const [movie, setMovie] = useState(null)
  const [episodes, setEpisodes] = useState([])
  const [epId, setEpId] = useState(params.get('ep'))
  const [quality, setQuality] = useState('480')
  const [url1080, setUrl1080] = useState(null)
  const [modal, setModal] = useState(null) // 'vip'
  const [missing, setMissing] = useState(false)
  const startRef = useRef(0)
  const viewRequestsRef = useRef(new Set())

  const isCheckingVip = Boolean(user && !profile)

  // Load movie + episodes and record one view per browser session.
  useEffect(() => {
    let active = true
    setMovie(null); setMissing(false); setQuality('480'); setUrl1080(null)
    const load = async () => {
      const { data, error } = await supabase.from('public_movies').select('*').eq('id', id).maybeSingle()
      if (!active) return
      if (error) {
        console.error('Failed to load movie:', error)
        setMissing(true)
        return
      }
      if (!data) return setMissing(true)
      setMovie(data)
      document.title = `${data.title} – Hentai Kabar`
      if (data.content_type === 'SERIES') {
        const { data: eps, error: episodeError } = await supabase.from('public_episodes').select('*').eq('series_id', id).order('episode_number')
        if (!active) return
        if (episodeError) console.error('Failed to load episodes:', episodeError)
        setEpisodes(eps || [])
        setEpId((cur) => (eps?.some((e) => e.id === cur) ? cur : getProgressMap()[id]?.epId || eps?.[0]?.id || null))
      } else setEpisodes([])

      const viewKey = `sf_view_${id}`
      let alreadyCounted = false
      try {
        alreadyCounted = sessionStorage.getItem(viewKey) === '1'
      } catch (storageError) {
        console.warn('Session storage is unavailable; view count will be protected only while this page is mounted:', storageError)
      }

      if (!alreadyCounted && !viewRequestsRef.current.has(viewKey)) {
        viewRequestsRef.current.add(viewKey)
        try {
          const { error: viewError } = await supabase.rpc('increment_view_count', { p_movie_id: id })
          if (viewError) {
            console.error('Failed to increment movie view:', viewError)
          } else {
            try {
              sessionStorage.setItem(viewKey, '1')
            } catch (storageError) {
              console.warn('Could not persist the view-count session marker:', storageError)
            }
            if (active) setMovie((current) => current?.id === id
              ? { ...current, views: (Number(current.views) || 0) + 1 }
              : current)
          }
        } catch (viewError) {
          console.error('Movie view-count request failed unexpectedly:', viewError)
        } finally {
          viewRequestsRef.current.delete(viewKey)
        }
      }
    }
    load()
    return () => { active = false }
  }, [id])

  const isSeries = movie?.content_type === 'SERIES'
  const target = isSeries ? episodes.find((e) => e.id === epId) : movie

  // Resume time from saved progress (only if same episode)
  useEffect(() => {
    const p = getProgressMap()[id]
    startRef.current = p && (!isSeries || p.epId === epId) ? p.time || 0 : 0
  }, [id, epId, isSeries])

  const selectQuality = async (q, silent = false) => {
    if (q === '480') { setQuality('480'); return }
    if (!vip) { setModal('vip'); return }
    if (!target) return
    const { data, error } = await supabase.rpc('get_1080p_stream', { p_target_id: target.id, p_is_episode: isSeries })
    if (error) {
      if (error.message.includes('VIP_REQUIRED')) { setModal('vip'); refreshProfile() }
      else if (!silent) toast.error(error.message.includes('NO_1080P') ? '1080p not available yet' : error.message)
      return
    }
    setUrl1080(data); setQuality('1080')
  }

  // Auto-open 1080p for VIP or hero link
  useEffect(() => {
    if (!target) return
    if (params.get('q') === '1080' && profile) {
      selectQuality('1080', true)
      setParams({}, { replace: true })
    } else if (vip && target.has_1080p && quality !== '1080') {
      selectQuality('1080', true)
    }
  }, [target?.id, vip, profile?.id]) // eslint-disable-line

  const changeEpisode = (e) => {
    setEpId(e.id); setQuality('480'); setUrl1080(null)
  }

  const download = async () => {
    if (!user) { openAuth('login'); return }
    if (!vip) { setModal('vip'); return }

    const { data, error } = await supabase.rpc('unlock_download', { p_target_id: target.id, p_is_episode: isSeries })
    if (error) {
      if (error.message.includes('VIP_REQUIRED')) { setModal('vip'); refreshProfile() }
      else toast.error(error.message.includes('NO_DOWNLOAD') ? '1080p download not available yet' : error.message)
      return
    }
    window.open(data, '_blank', 'noopener')
  }

  if (missing) return <div className="p-10 text-center text-gray-400">Title not found. <Link className="text-pink" to="/">Go home</Link></div>
  if (!movie) return <div className="max-w-5xl mx-auto p-3"><div className="aspect-video rounded-xl skeleton" /></div>

  const src = quality === '1080' ? url1080 : target?.url_480p
  const has1080 = target?.has_1080p

  return (
    <main className="max-w-5xl mx-auto px-3 py-3 space-y-4">
      <VideoPlayer key={`${target?.id}-${quality}`} src={src} movieId={movie.id} epId={isSeries ? target?.id : null} startTime={startRef.current} />

      <div className="flex gap-2">
        <button onClick={() => selectQuality('480')} className={`pill !px-4 !py-1.5 ${quality === '480' ? 'bg-pink' : 'bg-white/10'}`}>480p Free</button>
        <button onClick={() => (has1080 ? selectQuality('1080') : toast.info('1080p not available for this title'))}
          className={`pill !px-4 !py-1.5 ${quality === '1080' ? 'bg-gold text-black' : 'bg-gold/15 text-gold'}`}>1080p VIP 👑</button>
      </div>

      {!vip && !isCheckingVip && <BannerAd isVip={vip} loading={isCheckingVip} />}

      {isSeries && (
        <div>
          <h3 className="font-semibold mb-2">Episodes</h3>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
            {episodes.map((e) => (
              <button key={e.id} onClick={() => changeEpisode(e)}
                className={`rounded-lg py-2 text-sm font-medium ${e.id === epId ? 'bg-pink' : 'bg-card hover:bg-white/10'}`}>EP {e.episode_number}</button>
            ))}
            {episodes.length === 0 && <p className="text-gray-400 text-sm col-span-full">No episodes yet.</p>}
          </div>
        </div>
      )}

      <section className="bg-card rounded-xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{movie.title}{isSeries && target ? ` – EP ${target.episode_number}` : ''}</h1>
            <p className="text-xs text-gray-400">👁️ {movie.views} views</p>
          </div>
          <span className={`pill font-bold ${isSeries ? 'bg-blue-600' : 'bg-pink'}`}>{movie.content_type}</span>
        </div>
        <div className="flex gap-2 flex-wrap">
          {parseGenres(movie.genre).map((g) => <Link key={g} to={`/browse?genre=${encodeURIComponent(g)}`} className="pill bg-white/10 hover:bg-pink/20 hover:text-pink transition">{g}</Link>)}
        </div>
        <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line">{movie.description}</p>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => toggle(movie.id)} className="btn-ghost">{ids.has(movie.id) ? '❤️ Saved' : '🤍 Save to Watchlist'}</button>
          {target?.has_download && (
            <button onClick={download} className="btn-gold">
              {vip ? '⬇ Download 1080p (VIP Free 👑)' : '⬇ Download 1080p (VIP Only 👑)'}
            </button>
          )}
        </div>
      </section>

      <Modal open={modal === 'vip'} onClose={() => setModal(null)} title="VIP Required for 1080p 👑">
        <p className="text-sm text-gray-300 mb-4">Upgrade to VIP to stream & download 1080p Full HD with an ad-free experience.</p>
        <Link to="/topup" className="btn-gold w-full">Go to Top-Up</Link>
      </Modal>
    </main>
  )
}
