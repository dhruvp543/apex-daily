'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth-context'

export default function AuthScreen() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    const { error } = mode === 'signin'
      ? await signIn(email, password)
      : await signUp(email, password)

    if (error) {
      setError(error.message)
    } else if (mode === 'signup') {
      setSuccess('Account created! Check your email to confirm, then sign in.')
      setMode('signin')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6" style={{ background: 'var(--bg)' }}>
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full opacity-10 blur-3xl gradient-accent" />
      </div>

      <div className="relative w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <div
            className="text-5xl font-bold text-gradient-accent mb-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            APEX
          </div>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Your daily command center
          </p>
        </div>

        {/* Card */}
        <div className="apex-card p-6">
          <h2
            className="text-xl font-bold mb-6 text-center"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}
          >
            {mode === 'signin' ? 'Welcome back' : 'Create account'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="apex-label">Email</label>
              <input
                type="email"
                className="apex-input"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div>
              <label className="apex-label">Password</label>
              <input
                type="password"
                className="apex-input"
                placeholder={mode === 'signup' ? 'Min 6 characters' : '••••••••'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              />
            </div>

            {error && (
              <div className="text-sm px-3 py-2 rounded-lg" style={{ background: 'rgba(255,77,109,0.1)', color: 'var(--red)', border: '1px solid rgba(255,77,109,0.2)' }}>
                {error}
              </div>
            )}

            {success && (
              <div className="text-sm px-3 py-2 rounded-lg" style={{ background: 'rgba(0,214,143,0.1)', color: 'var(--green)', border: '1px solid rgba(0,214,143,0.2)' }}>
                {success}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary w-full justify-center"
              disabled={loading}
            >
              {loading ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setSuccess('') }}
              className="text-sm"
              style={{ color: 'var(--accent)' }}
            >
              {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: 'var(--muted)' }}>
          Your data is securely stored and synced across all your devices.
        </p>
      </div>
    </div>
  )
}
