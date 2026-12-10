// Single source of truth for VIP validation
export const isActiveVip = (profile) =>
  !!(profile?.is_vip === true && profile?.vip_expires_at && new Date(profile.vip_expires_at) > new Date())

export const vipDaysLeft = (profile) =>
  Math.max(0, Math.ceil((new Date(profile.vip_expires_at) - new Date()) / 86400000))

export const fmtDate = (d) => new Date(d).toISOString().slice(0, 10)

// Today's date in Myanmar time (matches server daily_checkin)
export const todayYangon = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(new Date())

export const parseGenres = (g) => {
  const values = Array.isArray(g) ? g : typeof g === 'string' ? g.split(',') : []
  return values.map((value) => String(value ?? '').trim()).filter(Boolean)
}

export const rpcMessage = (err) => (err?.message || 'Something went wrong').replace(/^.*?:\s*/, (m) => m)

// ---- playback progress (localStorage) ----
const KEY = 'sf_progress'
export const getProgressMap = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} }
}
export const saveProgress = (movieId, data) => {
  const map = getProgressMap()
  map[movieId] = { ...map[movieId], ...data, updated: Date.now() }
  localStorage.setItem(KEY, JSON.stringify(map))
}

export const videoKind = (url = '') => {
  // Player sources are null while movie/episode data is loading.
  // Treat missing or malformed values as an empty source instead of crashing React.
  const u = (typeof url === 'string' ? url : '').split('?')[0].toLowerCase()
  if (u.endsWith('.m3u8')) return 'hls'
  if (/\.(mp4|webm|mkv|mov)$/.test(u)) return 'video'
  return 'iframe'
}
