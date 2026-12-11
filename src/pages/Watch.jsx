import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth, useToast, useWatchlist } from '../context/AppContext'
import { getProgressMap, parseGenres } from '../lib/utils'
import VideoPlayer from '../components/VideoPlayer'
import BannerAd from '../components/BannerAd'
import { useLanguage } from '../context/AppContext'

const VIDEO_WORKER_URL = 'https://hkmm-api.pages.dev'

function toWorkerVideoUrl(value) {
  if (!value) return value
  try {
    const url = new URL(value)
    if (url.hostname.endsWith('.r2.dev')) {
      const objectKey = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      return objectKey ? VIDEO_WORKER_URL + '/video/' + encodeURIComponent(objectKey) : value
    }
    if ((url.hostname.endsWith('.workers.dev') || url.hostname === 'hkmm-api.pages.dev') && url.pathname.startsWith('/video/')) {
      const objectKey = decodeURIComponent(url.pathname.slice('/video/'.length))
      return objectKey ? VIDEO_WORKER_URL + '/video/' + encodeURIComponent(objectKey) : value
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
    const match = url.pathname.match(/^\/(?:video|download)\/(.+)$/i)
    if (!match) return null
    const key = decodeURIComponent(match[1])
    return key && !key.split('/').some((part) => !part || part === '.' || part === '..') ? key : null
  } catch {
    return null
  }
}

async function requestSignedWorkerUrl(endpoint, key, accessToken, quality = '480') {
  const headers = { 'Content-Type': 'application/json' }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  const response = await fetch(VIDEO_WORKER_URL + endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ key, quality }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data?.signedUrl) {
    const messages = {
      401: 'Please sign in again to download this video.',
      403: 'Active VIP membership is required for this video or download.',
      404: 'The requested video file was not found.',
    }
    throw new Error(messages[response.status] || data?.error || 'Could not create a signed URL.')
  }
  return data.signedUrl
}

async function getSignedVideoUrl(fileKey, accessToken, quality = '480') {
  if (!fileKey) return ''
  return requestSignedWorkerUrl('/sign-playback', fileKey, accessToken, quality)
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
  const [params] = useSearchParams()
  const { user, vip, openAuth, profile } = useAuth()
  const toast = useToast()
  const { ids, toggle } = useWatchlist()
  const [movie, setMovie] = useState(null)
  const [episodes, setEpisodes] = useState([])
  const [vocabulary, setVocabulary] = useState([])
  const [epId, setEpId] = useState(params.get('ep'))
  const [quality, setQuality] = useState('480')
  const [url480, setUrl480] = useState(null)
  const [url1080, setUrl1080] = useState(null)
  const [missing, setMissing] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [vipAccess, setVipAccess] = useState(null)
  const [vipFallback, setVipFallback] = useState(false)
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

  const isVipContent = String(target?.access_type || movie?.access_type || 'FREE').toUpperCase() === 'VIP'

  useEffect(() => {
    let active = true
    const source = toWorkerVideoUrl(target?.url_480p)
    setUrl480(null)
    if (!source || (isVipContent && !vip)) return () => { active = false }

    if (!source.startsWith('cfstream:')) {
      const loadSignedPlayback = async () => {
        try {
          const workerKey = getWorkerObjectKey(source)
          if (workerKey) {
            let accessToken
            if (isVipContent) {
              const { data: { session } } = await supabase.auth.getSession()
              accessToken = session?.access_token
              if (!accessToken) throw new Error('Please sign in to watch this VIP title.')
            }
            const signedUrl = await getSignedVideoUrl(workerKey, accessToken, '480')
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
  }, [target?.id, target?.url_480p, target?.access_type, movie?.access_type, isSeries, vip])

  useEffect(() => {
    const p = getProgressMap()[id]
    startRef.current = p && (!isSeries || p.epId === epId) ? p.time || 0 : 0
  }, [id, epId, isSeries])

  const requestVip1080 = async () => {
    if (!user) {
      openAuth('login')
      return null
    }
    if (!vip) {
      toast.info('Upgrade to VIP to watch and download in 1080p.')
      return null
    }
    if (!target?.has_1080p) return null

    let result = null
    let error = null

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const response = await supabase.functions.invoke('streaming', {
        body: { action: 'playback', target_id: target.id, is_episode: isSeries, quality: '1080' },
      })
      result = response.data
      error = response.error

      if (error?.context && typeof error.context.clone === 'function') {
        try { result = await error.context.clone().json() } catch {
          // Use the SDK response when no JSON body is available.
        }
      }

      const processing = result?.error === 'VIDEO_PROCESSING' || error?.context?.status === 425
      if (!processing) break
      await new Promise((resolve) => window.setTimeout(resolve, 3000))
    }

    if (error || result?.error || !result?.stream_url) {
      const message = result?.error || error?.message || 'Playback request failed'
      if (message.includes('NOT_AUTHENTICATED')) openAuth('login')
      else if (message.includes('NO_1080P_AVAILABLE')) setVipFallback(true)
      else if (message.includes('VIDEO_PROCESSING')) toast.info('Video is still processing. Please try again shortly.')
      else {
        console.error('VIP 1080p access failed:', error || message)
        toast.error('Could not load VIP 1080p. Please try again.')
      }
      return null
    }
    return result
  }

  const selectQuality = async (q, silent = false) => {
    if (q === '480') {
      if (isVipContent && !vip) {
        if (!silent) toast.info('This title is VIP Exclusive. Upgrade to VIP to watch.')
        return
      }
      setQuality('480')
      return
    }
    if (!vip) {
      if (!silent) toast.info('Upgrade to VIP to watch 1080p.')
      return
    }
    if (unlocking || !target) return
    if (!target.has_1080p) {
      setQuality('480')
      setVipFallback(true)
      return
    }

    setUnlocking(true)
    try {
      const access = await requestVip1080()
      if (!access?.stream_url) {
        setQuality('480')
        setVipFallback(true)
        return
      }

      const workerVideoUrl = toWorkerVideoUrl(access.stream_url)
      const workerKey = getWorkerObjectKey(workerVideoUrl)
      let signedVideoUrl = workerVideoUrl

      if (workerKey) {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token) throw new Error('Please sign in again to watch VIP 1080p.')
        signedVideoUrl = await requestSignedWorkerUrl('/sign-playback', workerKey, session.access_token, '1080')
      }

      setVipAccess(access)
      setUrl1080(signedVideoUrl)
      setVipFallback(false)
      setQuality('1080')
    } catch (playbackError) {
      console.error('Signed VIP playback failed:', playbackError)
      toast.error(playbackError?.message || 'Could not load VIP 1080p.')
      setQuality('480')
      setVipFallback(true)
    } finally {
      setUnlocking(false)
    }
  }

  useEffect(() => {
    if (!target || isCheckingVip) return
    setVipFallback(false)
    setVipAccess(null)
    if (vip) {
      if (target.has_1080p) selectQuality('1080', true)
      else {
        setQuality('480')
        setVipFallback(true)
      }
    } else {
      setQuality('480')
      setUrl1080(null)
    }
  }, [target?.id, profile?.id, vip]) // eslint-disable-line

  const changeEpisode = (e) => {
    setEpId(e.id)
    setQuality(vip ? '1080' : '480')
    setUrl1080(null)
    setUrl480(null)
    setVipAccess(null)
    setVipFallback(false)
  }

  const download = async () => {
    if (!user) {
      openAuth('login')
      return
    }
    if (!vip) {
      toast.info('Upgrade to VIP to download 1080p.')
      return
    }
    if (!target || !target.has_download || unlocking) return

    const downloadTab = window.open('about:blank', '_blank')
    setUnlocking(true)
    try {
      const access = vipAccess || await requestVip1080()
      if (!access?.download_url) {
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
      console.error('Signed VIP download failed:', downloadError)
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
  const canWatch = !isVipContent || vip

  return (
    <main className="w-full min-w-0 max-w-5xl mx-auto px-3 py-3 space-y-4 overflow-x-clip">
      <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl" onContextMenu={(e) => e.preventDefault()}>
        {canWatch
          ? <VideoPlayer key={(target?.id || '') + '-' + quality} src={src} movieId={movie.id} epId={isSeries ? target?.id : null} startTime={startRef.current} />
          : <div className="aspect-video flex flex-col items-center justify-center gap-3 bg-black/40 text-center p-6">
              <p className="text-lg font-semibold text-gold">👑 VIP Exclusive</p>
              <p className="text-sm text-gray-300">ဒီကားကို Active VIP အဖွဲ့ဝင်များသာ ကြည့်ရှုနိုင်ပါတယ်။</p>
              <Link to="/topup" className="btn-gold">Upgrade to VIP</Link>
            </div>}
      </div>

      {canWatch && !isCheckingVip && (
        vip ? (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => selectQuality('1080')}
              disabled={!has1080 || unlocking}
              className={'pill !px-4 !py-1.5 ' + (quality === '1080' ? 'bg-gold text-black' : 'bg-gold/15 text-gold') + ' disabled:opacity-50'}
            >
              {unlocking ? t('Loading…') : '1080p VIP 👑'}
            </button>
            {vipFallback && <span className="text-xs text-gray-400">1080p unavailable for this title. Playing 480p fallback.</span>}
          </div>
        ) : (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="pill !px-4 !py-1.5 bg-pink">480p Free</span>
            <Link to="/topup" className="text-xs font-semibold text-gold hover:underline">Upgrade to VIP for 1080p</Link>
          </div>
        )
      )}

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
            vip ? (
              <button onClick={download} disabled={unlocking} className="btn-gold disabled:opacity-50">
                {unlocking ? 'Preparing…' : '⬇ Download 1080p (VIP 👑)'}
              </button>
            ) : (
              <Link to="/topup" className="btn-gold">⬇ Upgrade to VIP to Download</Link>
            )
          )}
        </div>
      </section>

    </main>
  )
}
