import { useState } from 'react'
import Modal from './Modal'
import { supabase } from '../lib/supabase'
import { useAuth, useToast } from '../context/AppContext'

export default function AuthModal() {
  const { authModal, openAuth, closeAuth } = useAuth()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const isSignup = authModal === 'signup'

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const fn = isSignup ? supabase.auth.signUp : supabase.auth.signInWithPassword
    const { data, error } = await fn.call(supabase.auth, { email, password })
    setBusy(false)
    if (error) return toast.error(error.message)
    if (isSignup && !data.session) toast.info('Account created. Please login.')
    else toast.success(isSignup ? 'Welcome to Hentai Kabar!' : 'Logged in')
    setPassword('')
    closeAuth()
  }

  return (
    <Modal open={!!authModal} onClose={closeAuth} title={isSignup ? 'Create Account' : 'Welcome Back'}>
      <form onSubmit={submit} className="space-y-3">
        <input className="input" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" required minLength={6} placeholder="Password (min 6)" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy} className="btn-red w-full">{busy ? '…' : isSignup ? 'Sign Up' : 'Login'}</button>
        <p className="text-xs text-center text-gray-400">
          {isSignup ? 'Already have an account?' : 'New here?'}{' '}
          <button type="button" className="text-gold underline" onClick={() => openAuth(isSignup ? 'login' : 'signup')}>
            {isSignup ? 'Login' : 'Sign Up'}
          </button>
        </p>
      </form>
    </Modal>
  )
}
