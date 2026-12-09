import { createClient } from '@supabase/supabase-js'

const directUrl = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!directUrl || !anon) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env')
}

// In production, route Supabase HTTP APIs through the site's own domain.
// This helps visitors whose networks block *.supabase.co while keeping
// the public anon key and Supabase RLS/auth checks unchanged.
const url = import.meta.env.PROD && typeof window !== 'undefined'
  ? `${window.location.origin}/sb-api`
  : directUrl

export const supabase = createClient(url || 'http://localhost', anon || 'anon', {
  auth: { persistSession: true, autoRefreshToken: true },
})
