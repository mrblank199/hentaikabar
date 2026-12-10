import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useToast, useWatchlist } from '../context/AppContext'
import { getProgressMap, parseGenres } from '../lib/utils'
import VideoPlayer from '../components/VideoPlayer'
import BannerAd from '../components/BannerAd'
import Modal from '../components/Modal'
import { useLanguage } from '../context/AppContext'

const VIDEO_WORKER_URL = 'https://hkmm-api.pages.dev'

function toWorkerVideoUrl(value) {
  if (!value) return value
  try {
    const url = new URL(value)
    if (url.hostname.endsWith('.r2.dev') || (url.hostname.endsWith('.workers.dev') && url.pathname.startsWith('/video/'))) {
      const filename = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || '')
      return filename ? VIDEO_WORKER_URL + '/video/' + encodeURIComponent(filename) : value
    }
    return value
  } catch {
    return value
  }
}

function getWorkerObjectKey(value) {
  if (!value) return null
  try {
    const url = new URL(value, VIDEO_WORKER_URL)
    if (url.hostname.toLowerCase() !== 'hkmm-api.pages.dev') return null
    const match = url.pathname.match(/^\\/(?:video|download)\\/(.+)$/i)
    if (!match) return null
    const key = decodeURIComponent(match[1])
    return key && !key.split('/').some((part) => !part || part === '.' || part === '..') ? key : null
  } catch {
    return null
  }
}

async function requestSignedWorkerUrl(endpoint, key, accessToken) {
  const headers = { 'Content-Type': 'application/json' }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  const response = await fetch(VIDEO_WORKER_URL + endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ key }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data?.signedUrl) {
    const messages = {
      401: 'Please sign in again to download this video.',
      403: 'You do not have permission to download this video. Unlock it or check your VIP status.',
      404: 'The requested video file was not found.',
    }
    throw new Error(messages[response.status] || data?.error || 'Could not create a signed URL.')
  }
  return data.signedUrl
}

async function getSignedVideoUrl(fileKey) {
  if (!fileKey) return ''
  return requestSignedWorkerUrl('/sign-playback', fileKey)
}

function splitVocabularyExample(value) {
  const text = String(value || '').trim()
  const japanese = text.match(/[\u3040-\u30ff\u3400-\u9fff\u3000-\u303fー。、！？「」『』]+/u)?.[0] || ''
  const romaji = text.match(/[A-Za-z][A-Za-z\s'’-]*[A-Za-z.!?]?/u)?.[0]?.trim() || ''
  const myanmar = text.match(/[\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff][\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff\s၊။၊!?]*/u)?.[0]?.trim() || ''
  return japanese || romaji || myanmar ? { japanese, romaji, myanmar } : { raw: text }
}

export default function Watch() {
  const { t } = useLanguage()
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const { user, vip, openAuth, refreshProfile, profile } = useAuth()
  const toast = useToast()
  const { ids, toggle } = useWatchlist()
  const [movie, setMovie] = useState(null)
  const [episodes, setEpisodes] = useState([])
  const [vocabulary, setVocabulary] = useState([])
  const [epId, setEpId] = useState(params.get('ep'))
  const [quality, setQuality] = useState('480')
  const [url480, setUrl480] = useState(null)
  const [url1080, setUrl1080] = useState(null)
  const [modal, setModal] = useState(null)
  const [missing, setMissing] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const startRef = useRef(0)
  const viewRequestsRef = useRef(new Set())
  const isCheckingVip = Boolean(user && !profile)

  useEffect(() => {
    let active = true
    setMovie(null); setMissing(false); setQuality('480'); setUrl480(null); setUrl1080(null); setVocabulary([])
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
      const { data: words, error: wordsError } = await supabase.from('movie_vocabulary').select('id, japanese, reading, romaji, meaning_my, example').eq('movie_id', id).order('sort_order').order('created_at')
      if (!active) return
      if (wordsError) console.error('Failed to load Japanese vocabulary:', wordsError)
      setVocabulary(words || [])
      document.title = data.title + ' – Hentai Kabar'
      if (data.content_type === 'SERIES') {
        const { data: eps, error: episodeError } = await supabase.from('public_episodes').select('*').eq('series_id', id).order('episode_number')
        if (!active) return
        if (episodeError) console.error('Failed to load episodes:', episodeError)
        setEpisodes(eps || [])
        setEpId((cur) => (eps?.some((e) => e.id === cur) ? cur : getProgressMap()[id]?.epId || eps?.[0]?.id || null))
      } else setEpisodes([])

      const viewKey = 'sf_view_' + id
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
    load().catch((loadError) => {
      console.error('Unexpected watch page load failure:', loadError)
      if (active) setMissing(true)
    })
    return () => { active = false }
  }, [id])

  const isSeries = movie?.content_type === 'SERIES'
  const target = isSeries ? episodes.find((e) => e.id === epId) : movie

  useEffect(() => {
    let active = true
    const source = toWorkerVideoUrl(target?.url_480p)
    if (!source) { setUrl480(null); return }
    setUrl480(null)

    if (!source.startsWith('cfstream:')) {
      const loadSignedPlayback = async () => {
        try {
          const workerKey = getWorkerObjectKey(source)
          if (workerKey) {
            const signedUrl = await getSignedVideoUrl(workerKey)
            if (active) setUrl480(signedUrl)
          } else if (active) {
            setUrl480(source)
          }
        } catch (playbackError) {
          console.error('480p signed playback URL failed:', playbackError)
          if (active) setUrl480(null)
        }
      }
      loadSignedPlayback()
      return () => { active = false }
    }

    const loadPlayback = async () => {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const { data, error } = await supabase.functions.invoke('streaming', {
          body: { action: 'playback', target_id: target.id, is_episode: isSeries, quality: '480' },
        })
        if (!active) return
        if (!error && data?.stream_url) {
          setUrl480(data.stream_url)
          return
        }
        const processing = data?.error === 'VIDEO_PROCESSING' || error?.context?.status === 425
        if (!processing) {
          console.error('480p playback token failed:', error || data?.error)
          setUrl480(null)
          return
        }
        await new Promise((resolve) => window.setTimeout(resolve, 3000))
      }
      if (active) {
        console.warn('Cloudflare video is still processing.')
        setUrl480(null)
      }
    }
    loadPlayback()
    return () => { active = false }
  }, [target?.id, target?.url_480p, isSeries])

  useEffect(() => {
    const p = getProgressMap()[id]
    startRef.current = p && (!isSeries || p.epId === epId) ? p.time || 0 : 0
  }, [id, epId, isSeries])

  // One server-side coin unlock grants both 1080p streaming and download for this content.
  const unlock1080 = async () => {
    if (!user) {
      openAuth('login')
      return null
    }
    if (!target) return null

    let data = null
    let error = null
    let result = null
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const response = await supabase.functions.invoke('streaming', {
        body: { action: 'playback', target_id: target.id, is_episode: isSeries, quality: '1080' },
      })
      data = response.data
      error = response.error
      result = data
      if (error?.context && typeof error.context.clone === 'function') {
        try { result = await error.context.clone().json() } catch { /* use SDK error below */ }
      }
      const processing = result?.error === 'VIDEO_PROCESSING' || error?.context?.status === 425
      if (!processing) break
      await new Promise((resolve) => window.setTimeout(resolve, 3000))
    }
    if (error || result?.error || !result?.stream_url) {
      const message = result?.error || error?.message || 'Playback request failed'
      if (message.includes('NOT_AUTHENTICATED')) openAuth('login')
      else if (message.includes('COINS_INSUFFICIENT')) { await refreshProfile(); setModal('coins') }
      else if (message.includes('NO_1080P_AVAILABLE')) toast.info('1080p is not available for this title yet.')
      else if (message.includes('VIDEO_PROCESSING')) toast.info('Video is still processing. Please try again shortly.')
      else { console.error('1080p unlock failed:', error || message); toast.error('Could not unlock 1080p. Please try again.') }
      return null
    }
    if (Number(result?.coins_charged) > 0) {
      await refreshProfile()
      toast.success('1080p unlocked. ' + result.coins_charged + ' coin(s) used.')
    }
    return result
  }

  const selectQuality = async (q, silent = false) => {
    if (q === '480') {
      setQuality('480')
      return
    }
    if (unlocking || !target) return
    if (!target.has_1080p) {
      if (!silent) toast.info('1080p is not available for this title yet.')
      return
    }

    setUnlocking(true)
    try {
      const access = await unlock1080()
      if (!access?.stream_url) return
      setUrl1080(toWorkerVideoUrl(access.stream_url))
      setQuality('1080')
    } finally {
      setUnlocking(false)
    }
  }

  useEffect(() => {
    if (!target || !profile || unlocking || params.get('q') !== '1080') return
    selectQuality('1080', true)
    setParams({}, { replace: true })
  }, [target?.id, profile?.id]) // eslint-disable-line

  const changeEpisode = (e) => {
    setEpId(e.id)
    setQuality('480')
    setUrl1080(null)
    setUrl480(null)
  }

  const download = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!target || !target.has_download || unlocking) return

    // Open the tab synchronously from the click so mobile browsers do not block it
    // after the asynchronous coin/VIP authorization request completes.
    const downloadTab = window.open('about:blank', '_blank')
    setUnlocking(true)
    try {
      const access = await unlock1080()
      if (!access) {
        downloadTab?.close()
        return
      }
      if (!access.download_url) {
        downloadTab?.close()
        toast.info('1080p download is not available for this title yet.')
        return
      }

      const workerDownloadUrl = toWorkerVideoUrl(access.download_url)
      const workerKey = getWorkerObjectKey(workerDownloadUrl)
      let finalDownloadUrl = workerDownloadUrl

      if (workerKey) {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token) throw new Error('Please sign in again to download this video.')
        finalDownloadUrl = await requestSignedWorkerUrl('/sign-download', workerKey, session.access_token)
      }

      if (downloadTab) {
        downloadTab.opener = null
        downloadTab.location.href = finalDownloadUrl
      } else {
        window.location.href = finalDownloadUrl
      }
    } catch (downloadError) {
      downloadTab?.close()
      console.error('Signed download failed:', downloadError)
      toast.error(downloadError?.message || 'Could not start the download. Please try again.')
    } finally {
      setUnlocking(false)
    }
  }

  if (missing) return (
    <div className="max-w-xl mx-auto p-8 text-center space-y-3">
      <p className="text-gray-300">ဒီ Movie ကို ဖွင့်မရသေးပါ။ အင်တာနက်ချိတ်ဆက်မှု သို့မဟုတ် Server တုံ့ပြန်မှု ပြဿနာ ဖြစ်နိုင်ပါတယ်။</p>
      <div className="flex justify-center gap-3">
        <button onClick={() => window.location.reload()} className="pill bg-pink px-4 py-2">ပြန်စမ်းမယ်</button>
        <Link className="pill bg-white/10 px-4 py-2" to="/">Home ပြန်သွားမယ်</Link>
      </div>
    </div>
  )
  if (!movie) return <div className="max-w-5xl mx-auto p-3"><div className="aspect-video rounded-xl skeleton" /></div>

  const src = quality === '1080' ? url1080 : url480
  const has1080 = target?.has_1080p
  const coinCost = Math.max(0, Number(target?.coin_cost) || 0)

  return (
    <main className="w-full min-w-0 max-w-5xl mx-auto px-3 py-3 space-y-4 overflow-x-clip">
      <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl" onContextMenu={(e) => e.preventDefault()}>
        <VideoPlayer key={(target?.id || '') + '-' + quality} src={src} movieId={movie.id} epId={isSeries ? target?.id : null} startTime={startRef.current} />
      </div>

      <div className="flex gap-2 flex-wrap">
        <button onClick={() => selectQuality('480')} className={'pill !px-4 !py-1.5 ' + (quality === '480' ? 'bg-pink' : 'bg-white/10')}>{t('480p Free')}</button>
        <button
          onClick={() => selectQuality('1080')}
          disabled={!has1080 || unlocking}
          className={'pill !px-4 !py-1.5 ' + (quality === '1080' ? 'bg-gold text-black' : 'bg-gold/15 text-gold') + ' disabled:opacity-50'}
        >
          {unlocking ? t('Unlocking…') : vip ? '1080p VIP Free 👑' : '1080p • ' + coinCost + ' Coins'}
        </button>
      </div>

      {!vip && !isCheckingVip && <BannerAd isVip={vip} loading={isCheckingVip} />}

      {isSeries && (
        <div>
          <h3 className="font-semibold mb-2">{t('Episodes')}</h3>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
            {episodes.map((e) => (
              <button key={e.id} onClick={() => changeEpisode(e)}
                className={'rounded-lg py-2 text-sm font-medium ' + (e.id === epId ? 'bg-pink' : 'bg-card hover:bg-white/10')}>EP {e.episode_number}</button>
            ))}
            {episodes.length === 0 && <p className="text-gray-400 text-sm col-span-full">{t('No episodes yet.')}</p>}
          </div>
        </div>
      )}

      <section className="bg-card rounded-xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{movie.title}{isSeries && target ? ' – EP ' + target.episode_number : ''}</h1>
            <p className="text-xs text-gray-400">👁️ {movie.views} {t('views')}</p>
          </div>
          <span className={'pill font-bold ' + (isSeries ? 'bg-blue-600' : 'bg-pink')}>{movie.content_type}</span>
        </div>
        <div className="flex gap-2 flex-wrap">
          {parseGenres(movie.genre).map((g) => <Link key={g} to={'/browse?genre=' + encodeURIComponent(g)} className="pill bg-white/10 hover:bg-pink/20 hover:text-pink transition">{g}</Link>)}
        </div>
        <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line">{movie.description}</p>
        {vocabulary.length > 0 && <section className="rounded-xl border border-pink/20 bg-pink/5 p-3 space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-semibold">🇯🇵 Learn Japanese</h2><span className="text-xs text-gray-400">{vocabulary.length} words</span></div>
          <div className="space-y-2">{vocabulary.map((word) => <details key={word.id} className="rounded-lg bg-black/20 p-3">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-2"><span className="font-semibold text-lg text-pink-400">{word.japanese}</span>{word.reading && <span className="text-xs text-sky-300">{word.reading}</span>}</summary>
            {word.romaji && <p className="text-xs text-amber-300 mt-2">{word.romaji}</p>}
            <p className="text-sm mt-1 text-white">{word.meaning_my}</p>
            {word.example && <div className="mt-2 border-t border-white/10 pt-2 space-y-1.5 text-xs"><p className="font-semibold text-emerald-300">ဥပမာဝါကျ</p>{(() => { const example = splitVocabularyExample(word.example); return example.raw ? <p className="text-emerald-300 whitespace-pre-line">{example.raw}</p> : <div className="space-y-1.5">{example.japanese && <p className="text-emerald-300 break-words">{example.japanese}</p>}{example.romaji && <p className="text-amber-300 break-words">{example.romaji}</p>}{example.myanmar && <p className="text-white break-words">{example.myanmar}</p>}</div> })()}</div>}
          </details>)}</div>
        </section>}
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => toggle(movie.id)} className="btn-ghost">{ids.has(movie.id) ? '❤️ ' + t('Saved') : '🤍 ' + t('Save to Watchlist')}</button>
          {target?.has_download && (
            <button onClick={download} disabled={unlocking} className="btn-gold disabled:opacity-50">
              {unlocking ? 'Unlocking…' : vip ? '⬇ Download 1080p (VIP Free 👑)' : '⬇ Download 1080p (' + coinCost + ' Coins)'}
            </button>
          )}
        </div>
      </section>

      <Modal open={modal === 'coins'} onClose={() => setModal(null)} title={t('Not enough coins 🪙')}>
        <p className="text-sm text-gray-300 mb-2">
          1080p streaming and download share one unlock. This title needs {coinCost} coin(s); your current balance is {Number(profile?.coins) || 0}.
        </p>
        <p className="text-xs text-gray-400 mb-4">You only pay once for this movie or episode. After unlocking, both 1080p streaming and download are available without paying again.</p>
        <Link to="/topup" onClick={() => setModal(null)} className="btn-gold w-full">{t('Buy Coins')}</Link>
      </Modal>
    </main>
  )
}
