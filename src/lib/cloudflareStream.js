import { supabase } from './supabase'
const MAX_DIRECT_UPLOAD_BYTES = 200 * 1024 * 1024
export async function uploadCloudflareVideo(file) {
  if (!file || !file.type.startsWith('video/')) throw new Error('Choose a valid video file.')
  if (file.size > MAX_DIRECT_UPLOAD_BYTES) throw new Error('Website upload currently supports videos up to 200 MB. Larger files need resumable upload support.')
  const { data, error } = await supabase.functions.invoke('streaming', { body: { action: 'create-upload', max_duration_seconds: 7200 } })
  if (error || !data?.upload_url || !data?.uid) throw new Error(data?.error || error?.message || 'Could not start Cloudflare upload.')
  const form = new FormData()
  form.append('file', file, file.name)
  const response = await fetch(data.upload_url, { method: 'POST', body: form })
  if (!response.ok) throw new Error('Cloudflare upload failed (' + response.status + ').')
  return 'cfstream:' + data.uid
}
